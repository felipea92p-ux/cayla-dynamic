-- ============================================================================
-- 0658 · Un día lleva una sola entrada, y la salida de madrugada no rompe el día siguiente
-- ============================================================================
--
-- QUÉ PROMETE
--   1. Nadie agrega, repone ni devuelve una entrada a un día que ya tiene una activa: se rechaza y se dice a qué hora es la que hay.
--      Se corrige esa, o se anula y se vuelve a intentar.
--   2. Quien cierra tienda a las 00:20 ya no deja «imposible» el día SIGUIENTE. Si un día está roto se decide con las marcas de su
--      jornada, la misma regla con la que se cuentan sus horas (0240, 0446) y con la que se frena el cierre de la planilla (0326).
--   3. La cola de Correcciones (`fn_dias_por_revisar`) agrupa por jornada. Mismas columnas, mismos permisos.
--
-- LOS DEFECTOS, medidos el 2026-12-29 contra una base con las 657 migraciones
--   · Entrada repetida: a una jornada de 8.58 h con 25 min de tardanza (entró 08:25, le tocaba 08:00) se le agregó otra entrada a las
--     08:00. Quedó en 9.00 h y 0 min: `fn_recalcular_jornada` usa la PRIMERA entrada. El día salía «por revisar», pero ya pagaba de más.
--   · Madrugada: entrada 15:00, salida 00:20, y al día siguiente entrada 14:10. Al marcar esa entrada, `fn_registrar_marcaje` sellaba
--     el segundo día `pendiente_revision`, porque `fn_dia_incoherente` (0082) miraba el calendario y veía una salida antes de la
--     entrada. Nada desde Correcciones levanta ese sello, y con él puesto la planilla no se puede cerrar.
--
-- QUÉ NO CAMBIA, A PROPÓSITO
--   · El TERMINAL. `fn_registrar_marcaje` no se toca: una entrada atrasada que llega de la cola sin conexión se acepta siempre, aunque
--     el día ya tenga otra. Rechazarla sería perder el registro de alguien que sí estuvo (0068). Queda «por revisar», como hoy.
--     Por eso tampoco es un índice único sobre `marcajes`: ese rechazaría también al terminal.
--   · Los días que ya quedaron con dos entradas o con un sello de más. Esta migración no los toca: se listan con
--     `scripts/sql-manual/entradas_repetidas_y_sellos_de_madrugada.sql`, y DO decide.
--   · Los candados de periodo pagado (0327) y de expediente formal (0437).
--
-- LO QUE SÍ SE VA A NOTAR
--   Un día que cierra de madrugada y al que le falta un regreso ahora sale «por revisar» en SU día. Antes no se veía: por calendario,
--   ese día no tenía salida y la secuencia parecía posible.
--
-- POR QUÉ ASÍ
--   · Reponer una marca del terminal cuando ya hay una entrada a mano se RECHAZA en vez de reemplazar. Es el criterio de la 0605: lo que
--     puso una persona no se deshace solo; tiene que ser otra decisión, a la vista.
--   · `fn_corregir_marca` y `fn_anular_marcaje` no se reescriben. Llaman a los sellos con el día del RELOJ de la marca; los sellos ahora
--     miran también la jornada que esa marca cierra (`fn_jornadas_que_toca`), así que corregir la salida de las 00:20 revisa los dos días.
--
-- QUÉ ASUME
--   · Que en producción las siete funciones que reescribe son las vigentes de main. Se comprueba AL PEGAR, con md5 tal cual y sin
--     comentarios, sobre el cuerpo sin \r: si una no coincide, PARA sin aplicar nada.
--
-- CÓMO SE REVIERTE
--   Volver a pegar los cuerpos de: fn_dia_incoherente (0082), fn_resellar_dia (0188), fn_levantar_sello_si_el_dia_cuadra (0084),
--   fn_dias_por_revisar (0547), fn_agregar_marcaje (0605), fn_marca_apartada_resolver (0376) y fn_reactivar_marcaje (0437). Después:
--   `drop function fn_exigir_una_sola_entrada(uuid, date); drop function fn_jornadas_que_toca(uuid, date);`. No hay datos que deshacer.
-- ============================================================================

-- ── 1 · Guarda: producción tiene que tener las versiones de partida ──────────
do $$
declare
  r record;
  -- Por función: [tal cual, sin comentarios], sobre el cuerpo SIN \r: el mismo código pegado desde Windows (0401) coincide igual.
  v_esperado jsonb := '{
    "fn_agregar_marcaje":                 ["76219a0ec6a3fb45d7235c50d9f1edd5", "cd0aa4560f857ec46f2a6a944e853578"],
    "fn_dia_incoherente":                 ["e76cd69c17717e50498c3e89f93ffe96", "0924bb4f7b51a8a74ee9fd4a8ebf1b0a"],
    "fn_dias_por_revisar":                ["ddf5c2cf4bde8b4b4823513bcd45b57c", "0d6e93e064a4d5f5e138e8a56f1eb4b7"],
    "fn_levantar_sello_si_el_dia_cuadra": ["cd483362942e8747ad01037a6740c60e", "ae5befeff4a1235bf01d7c14f55032c9"],
    "fn_marca_apartada_resolver":         ["dd8400ac81f001c27f87718ee1b2f384", "311321f7d83827698f79d97ca5b3daaf"],
    "fn_reactivar_marcaje":               ["0e220be4efbb7721cb78daa1f3e0546e", "56d391a0b4b7dae2e49c53c9d484cc83"],
    "fn_resellar_dia":                    ["ba93483fe205b7dfa41e1bb86933f236", "ba93483fe205b7dfa41e1bb86933f236"]
  }'::jsonb;
begin
  if to_regprocedure('public.fn_exigir_una_sola_entrada(uuid, date)') is not null then
    raise notice '0658 · ya estaba aplicada: se vuelve a pegar sin comprobar las versiones de partida.';
    return;
  end if;

  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and v_esperado ? p.proname) <> 7 then
    raise exception '0658 · PARA. Esperaba exactamente una de cada una de las siete funciones (sin sobrecargas). No se aplicó nada.';
  end if;

  for r in
    select q.proname, q.largo, md5(q.cuerpo) as tal_cual,
           md5(array_to_string(array(
             select regexp_replace(l, '[[:space:]]*--.*$', '')
               from unnest(string_to_array(q.cuerpo, chr(10))) as l
              where btrim(l) not like '--%'), chr(10))) as sin_comentarios
      from (select p.proname, replace(p.prosrc, chr(13), '') as cuerpo, length(p.prosrc) as largo
              from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and v_esperado ? p.proname) q
  loop
    if r.tal_cual <> (v_esperado -> r.proname ->> 0) and r.sin_comentarios <> (v_esperado -> r.proname ->> 1) then
      raise exception '0658 · PARA. % en esta base es % (% caracteres; sin comentarios %) y no es la versión de partida. No se aplicó nada. Compruébalo con ./scripts/donde-vive.sh %.',
        r.proname, r.tal_cual, r.largo, r.sin_comentarios, r.proname;
    end if;
  end loop;
end
$$;

-- ── 2 · Qué jornadas toca una marca que cae en ese día de reloj ──────────────
-- La del propio día y, si en su madrugada alguien cerró el turno anterior, también esa. La de un periodo ya pagado no: su sello dice
-- que llegó una marca después de pagar (0207), y tocar el día siguiente no es motivo para levantarlo.
create or replace function public.fn_jornadas_que_toca(p_persona_id uuid, p_fecha date)
 returns setof date
 language sql
 stable security definer
 set search_path to 'public'
as $fn$
  select p_fecha
  union
  select m.fecha_jornada
    from marcajes m
   where m.persona_id = p_persona_id
     and m.fecha_jornada is not null
     and (m.timestamp_marca at time zone 'America/Lima')::date = p_fecha
     and not fn_fecha_en_periodo_pagado(m.fecha_jornada, p_persona_id);
$fn$;

comment on function public.fn_jornadas_que_toca(uuid, date) is
  '0658 — Las jornadas que hay que volver a mirar cuando cambia una marca de ese día de reloj: la suya y la que cerró de madrugada. Interna.';
revoke all on function public.fn_jornadas_que_toca(uuid, date) from public, anon, authenticated;

-- ── 3 · Un día lleva una sola entrada ────────────────────────────────────────
-- La regla en UN sitio, para las tres puertas por las que una persona mete una entrada. El candado es el mismo de
-- fn_registrar_marcaje (0366): dos personas corrigiendo a la vez, o el terminal en ese momento, se ponen en fila.
create or replace function public.fn_exigir_una_sola_entrada(p_persona_id uuid, p_fecha date)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $fn$
declare v_ya timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('fn_registrar_marcaje:' || p_persona_id::text));

  select min(m.timestamp_marca) into v_ya
    from marcajes m
   where m.persona_id = p_persona_id
     and m.tipo = 'entrada'
     and m.anulada_at is null
     and fn_fecha_de_jornada(m.timestamp_marca, m.fecha_jornada) = p_fecha;

  if v_ya is not null then
    raise exception 'Ese día ya tiene una entrada a las %, y un día lleva una sola: con dos se pagaría desde la primera. Corrige esa, o anúlala y vuelve a intentarlo.',
      to_char(v_ya at time zone 'America/Lima', 'HH24:MI');
  end if;
end;
$fn$;

comment on function public.fn_exigir_una_sola_entrada(uuid, date) is
  '0658 — Lanza si esa jornada ya tiene una entrada activa, y dice a qué hora. La usan fn_agregar_marcaje, fn_marca_apartada_resolver y fn_reactivar_marcaje; el terminal no, a propósito. Interna.';
revoke all on function public.fn_exigir_una_sola_entrada(uuid, date) from public, anon, authenticated;

-- ── 4 · ¿El día está roto? Por jornada ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_dia_incoherente(p_persona_id uuid, p_fecha date)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  r record;
  v_estado text := 'sin_entrada';  -- sin_entrada | adentro | fuera | cerrado
  v_esperado text := null;         -- retorno que toca cuando está 'fuera'
  v_pares jsonb := '{
    "salida_almuerzo": "retorno_almuerzo",
    "salida_personal": "retorno_personal",
    "salida_tramite": "retorno_tramite",
    "salida_medico": "retorno_medico",
    "salida_otro": "retorno_otro"
  }'::jsonb;
begin
  for r in
    select tipo
    from marcajes
    where persona_id = p_persona_id
      -- CAMBIO 0658: la jornada, no el calendario. La salida de las 00:20 lleva la fecha del turno que cierra (0240): contada por
      -- calendario abría el día siguiente con una salida, y ese día, que estaba bien, salía imposible.
      and fn_fecha_de_jornada(timestamp_marca, fecha_jornada) = p_fecha
      and anulada_at is null
    order by timestamp_marca, id
  loop
    if v_estado = 'sin_entrada' then
      -- El día tiene que empezar por una entrada.
      if r.tipo <> 'entrada' then return true; end if;
      v_estado := 'adentro';

    elsif v_estado = 'cerrado' then
      -- Ya marcó salida final: cualquier cosa después es imposible.
      return true;

    elsif v_estado = 'fuera' then
      -- Salió temporalmente: lo único válido es SU retorno.
      if r.tipo::text <> v_esperado then return true; end if;
      v_estado := 'adentro';
      v_esperado := null;

    else -- 'adentro'
      if r.tipo = 'salida_final' then
        v_estado := 'cerrado';
      elsif v_pares ? r.tipo::text then
        v_estado := 'fuera';
        v_esperado := v_pares ->> r.tipo::text;
      else
        -- Entrada repetida, o un retorno sin salida previa.
        return true;
      end if;
    end if;
  end loop;

  return false;
end;
$function$;

-- ── 5 · Los dos sellos, por jornada ───────────────────────────────────────────
create or replace function public.fn_resellar_dia(p_persona_id uuid, p_fecha date)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_dia date;
begin
  -- CAMBIO 0658: cada jornada con SUS marcas. `p_fecha` puede ser el día de reloj de una salida de madrugada: ahí se miran las dos.
  for v_dia in select fn_jornadas_que_toca(p_persona_id, p_fecha) loop
    if fn_dia_incoherente(p_persona_id, v_dia) then
      update marcajes set estado_revision = 'pendiente_revision'
      where persona_id = p_persona_id
        and fn_fecha_de_jornada(timestamp_marca, fecha_jornada) = v_dia
        and estado_revision = 'normal';
    else
      update marcajes set estado_revision = 'normal'
      where persona_id = p_persona_id
        and fn_fecha_de_jornada(timestamp_marca, fecha_jornada) = v_dia
        and estado_revision = 'pendiente_revision'
        and origen <> 'auto_cierre';
    end if;
  end loop;
end;
$function$;

create or replace function public.fn_levantar_sello_si_el_dia_cuadra(p_persona_id uuid, p_fecha date)
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_n int := 0; v_k int; v_dia date;
begin
  -- CAMBIO 0658: igual que fn_resellar_dia. fn_corregir_marca y fn_anular_marcaje llaman con el día de reloj de la marca.
  for v_dia in select fn_jornadas_que_toca(p_persona_id, p_fecha) loop
    -- Sigue roto: el sello se queda donde está.
    continue when fn_dia_incoherente(p_persona_id, v_dia);

    update marcajes
       set estado_revision = 'revisada'
     where persona_id = p_persona_id
       and fn_fecha_de_jornada(timestamp_marca, fecha_jornada) = v_dia
       and anulada_at is null
       and estado_revision = 'pendiente_revision'
       -- El auto-cierre conserva el suyo: es un sello por otro motivo.
       and origen <> 'auto_cierre';

    get diagnostics v_k = row_count;
    v_n := v_n + v_k;
  end loop;
  return v_n;
end;
$function$;

-- ── 6 · La cola de Correcciones, con el día de la jornada ─────────────────────
CREATE OR REPLACE FUNCTION public.fn_dias_por_revisar(p_limite integer DEFAULT 50)
 RETURNS TABLE(persona_id uuid, nombre text, sede text, fecha date, marcas integer, periodo_pagado boolean, motivo text, grupo_pagado text, grupo_pagado_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with dias as (
    select m.persona_id,
           (p.nombres || ' ' || p.apellidos) as nombre,
           s.codigo as sede,
           -- CAMBIO 0658: el día es el de la jornada, como en el cálculo de horas y en el freno del cierre (0326).
           fn_fecha_de_jornada(m.timestamp_marca, m.fecha_jornada) as fecha,
           count(*)::int as marcas,
           bool_or(m.origen = 'auto_cierre') as hay_auto_cierre
    from marcajes m
    join personas p on p.id = m.persona_id
    join sedes s on s.id = p.sede_base_id
    where m.estado_revision = 'pendiente_revision'
      and m.anulada_at is null
      -- 0422: quien ya cobró su liquidación deja de aparecer para siempre en esta
      -- cola. Mientras no se le liquide, sigue viéndose.
      and not fn_persona_liquidada(p.id)
      and (fn_es_admin_o_lider()
           or (fn_rol_actual() = 'supervisor_sede' and p.sede_base_id = fn_sede_actual_persona()))
    group by m.persona_id, p.nombres, p.apellidos, s.codigo,
             fn_fecha_de_jornada(m.timestamp_marca, m.fecha_jornada)
    order by fn_fecha_de_jornada(m.timestamp_marca, m.fecha_jornada) desc,
             (p.nombres || ' ' || p.apellidos)
    limit greatest(p_limite, 1)
  )
  select d.persona_id, d.nombre, d.sede, d.fecha, d.marcas,
         exists (
           select 1 from periodos_planilla pp
           where pp.estado = 'pagado' and d.fecha between pp.fecha_ini and pp.fecha_fin
         ) as periodo_pagado,
         case
           when fn_dia_incoherente(d.persona_id, d.fecha) then 'secuencia_imposible'
           when d.hay_auto_cierre                         then 'auto_cierre_sin_confirmar'
           -- ⇩ CAMBIO 0547: lo último que se evalúa. Un día roto o un auto-cierre
           -- sin confirmar siguen mandando; esto solo parte en dos el cajón de
           -- sastre que era 'sello_sin_levantar'.
           when gp.grupo is not null                      then 'grupo_pagado_periodo_abierto'
           else 'sello_sin_levantar'
         end as motivo,
         gp.grupo     as grupo_pagado,
         gp.pagado_at as grupo_pagado_at
  from dias d
  -- ⇩ CAMBIO 0547: ¿el GRUPO de esta persona se pagó en un periodo que sigue
  -- abierto? Es la pregunta que `periodo_pagado` no puede contestar: solo se
  -- enciende cuando TODOS los grupos con gente se pagaron. `pp.estado <> 'pagado'`
  -- es exactamente la negación de `periodo_pagado`, así que las dos columnas no
  -- pueden decirse a la vez. El orden del `limit 1` es un ancla: la clave primaria
  -- ya garantiza una sola fila, pero un `limit 1` sin orden no es un orden.
  left join lateral (
    select g.grupo, g.pagado_at
      from periodos_planilla pp
      join periodo_grupo_pago g on g.periodo_id = pp.id and g.estado = 'pagado'
      join personas pe on pe.id = d.persona_id and pe.tipo_vinculo = g.grupo
     where d.fecha between pp.fecha_ini and pp.fecha_fin
       and pp.estado <> 'pagado'
     order by pp.fecha_ini desc, pp.id
     limit 1
  ) gp on true
  order by d.fecha desc, d.nombre;
$function$;

-- ── 7 · Las tres puertas por las que una persona mete una entrada ─────────────
CREATE OR REPLACE FUNCTION public.fn_agregar_marcaje(p_persona_id uuid, p_tipo tipo_marca, p_ts timestamp with time zone, p_motivo text, p_motivo_otro text DEFAULT NULL::text)
 RETURNS marcajes
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_sede uuid; v_nuevo marcajes; v_corr uuid; v_fecha date;
begin
  if p_motivo is null or length(trim(p_motivo)) < 3 then
    raise exception 'El motivo de la corrección es obligatorio.';
  end if;

  v_fecha := (p_ts at time zone 'America/Lima')::date;

  if fn_fecha_en_periodo_pagado(v_fecha, p_persona_id) then
    raise exception 'Esa fecha cae en un periodo ya PAGADO: agregar un marcaje ahí alteraría una planilla ya pagada. Reabre el periodo primero.';
  end if;

  -- ⇩⇩⇩ CAMBIO 0437 ⇩⇩⇩ NO SE TOCA UN DÍA CON UN EXPEDIENTE YA FORMAL.
  if fn_dia_con_expediente_formal(p_persona_id, v_fecha) then
    raise exception 'Ese día ya tiene un expediente disciplinario firmado o entregado construido sobre él: agregar un marcaje ahí cambiaría el hecho que ese expediente ya documentó. Resuelve o anula el expediente en Disciplina antes de agregar este marcaje.';
  end if;

  v_corr := fn_verificar_corrector(p_persona_id);

  -- ⇩⇩⇩ CAMBIO 0658 ⇩⇩⇩ UN DÍA LLEVA UNA SOLA ENTRADA.
  if p_tipo = 'entrada' then
    perform fn_exigir_una_sola_entrada(p_persona_id, v_fecha);
  end if;

  -- La sede la manda el DÍA, no el escritorio: si la persona ya marcó ese día
  -- (por ejemplo, de visita en otra tienda), la corrección se graba en esa misma
  -- sede. Solo si el día está vacío cae a su sede base. Sin esto, la jornada
  -- queda partida entre dos sedes y el terminal ve media verdad.
  select m.sede_id into v_sede
  from marcajes m
  where m.persona_id = p_persona_id
    and (m.timestamp_marca at time zone 'America/Lima')::date = v_fecha
    and m.sede_id is not null
  order by m.timestamp_marca, m.id
  limit 1;

  if v_sede is null then
    select sede_base_id into v_sede from personas where id = p_persona_id;
  end if;
  if v_sede is null then raise exception 'Persona no encontrada.'; end if;

  -- ⇩⇩⇩ CAMBIO 0605 ⇩⇩⇩ LA SALIDA REAL GANA TAMBIÉN DESDE EL PANEL.
  -- Si el día lo cerró el sistema, su salida_final sintética seguía viva al
  -- agregar la real, y fn_recalcular_jornada se queda con la más tardía: quien
  -- salió antes de su hora programada cobraba horas que no trabajó. El terminal
  -- ya lo resolvía desde la 0320; aquí se aplica la misma regla, que ahora vive
  -- en fn_retirar_salida_del_robot.
  --
  -- Con una diferencia, decidida por Felipe el 2026-11-08: si DO ya CONFIRMÓ la
  -- salida del sistema, no se reemplaza sola. Esa confirmación fue una decisión
  -- de una persona; deshacerla tiene que ser otra decisión, a la vista.
  if p_tipo = 'salida_final' then
    if exists (
      select 1 from marcajes m
       where m.persona_id = p_persona_id
         and m.tipo = 'salida_final'
         and m.origen = 'auto_cierre'
         and m.anulada_at is null
         and m.estado_revision = 'revisada'
         and fn_fecha_de_jornada(m.timestamp_marca, m.fecha_jornada) = v_fecha
    ) then
      raise exception 'Este día ya tiene una salida final que puso el sistema y que se CONFIRMÓ como buena. Si estaba mal, corrige su hora o anúlala primero: así queda claro quién deshizo esa confirmación.';
    end if;

    perform fn_retirar_salida_del_robot(p_persona_id, v_fecha, p_ts, v_corr, trim(p_motivo));
  end if;

  insert into marcajes (client_uuid, persona_id, sede_id, tipo, motivo_otro, timestamp_marca, origen, estado_revision)
  values (gen_random_uuid(), p_persona_id, v_sede, p_tipo, p_motivo_otro, p_ts, 'admin_correccion', 'revisada')
  returning * into v_nuevo;

  insert into correcciones_auditoria (marcaje_id, persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
  values (v_nuevo.id, p_persona_id, 'marcaje_agregado', null, p_tipo::text || ' @ ' || p_ts::text, v_corr, trim(p_motivo));

  perform fn_resellar_dia(p_persona_id, v_fecha);

  return v_nuevo;
end;
$function$;

CREATE OR REPLACE FUNCTION public.fn_marca_apartada_resolver(p_id uuid, p_resolucion text, p_motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_m   marcas_apartadas%rowtype;
  v_p   personas%rowtype;
  v_yo  uuid := fn_persona_actual_id();
begin
  select * into v_m from marcas_apartadas where id = p_id;
  if not found then raise exception 'Esa marca apartada no existe.'; end if;

  select * into v_p from personas where id = v_m.persona_id;

  -- CAMBIO 0376 — mismo arreglo que fn_vacaciones_saldo arriba: el OR
  -- completo envuelto en un único "is not true".
  if (
    fn_es_admin_o_lider()
    or (fn_rol_actual() = 'supervisor_sede'::rol_usuario
        and v_p.sede_base_id = fn_sede_actual_persona())
  ) is not true then
    raise exception 'No puedes resolver una marca apartada de otra sede.';
  end if;

  if v_m.resuelta_at is not null then
    raise exception 'Esa marca ya se resolvió el % como «%».',
      to_char(v_m.resuelta_at, 'DD/MM/YYYY'), v_m.resolucion;
  end if;

  if p_resolucion not in ('repuesta', 'improcedente') then
    raise exception 'La resolución es «repuesta» o «improcedente» (llegó «%»).', p_resolucion;
  end if;

  if p_motivo is null or length(trim(p_motivo)) < 3 then
    raise exception 'Escribe por qué. Esto decide si un día de trabajo queda registrado o no.';
  end if;

  if p_resolucion = 'repuesta' then
    -- ⇩⇩⇩ CAMBIO 0658 ⇩⇩⇩ UN DÍA LLEVA UNA SOLA ENTRADA. Si alguien ya puso a mano la entrada de ese día, reponer la del terminal
    -- la dejaría repetida. Cuál es la buena lo decide una persona: descartar esta, o anular la otra y volver a registrarla.
    -- Si es la MISMA marca, que el terminal al final sí logró enviar, no hay choque: fn_registrar_marcaje la reconoce.
    if v_m.tipo = 'entrada' and not exists (select 1 from marcajes where client_uuid = v_m.client_uuid) then
      perform fn_exigir_una_sola_entrada(v_m.persona_id, (v_m.timestamp_cliente at time zone 'America/Lima')::date);
    end if;

    perform fn_registrar_marcaje(
      v_m.persona_id, v_m.tipo, v_m.timestamp_cliente, v_m.client_uuid,
      'admin_correccion'::origen_marca, null, v_p.sede_base_id, v_m.motivo_otro);
  end if;

  update marcas_apartadas
     set resuelta_at  = now(),
         resuelta_por = v_yo,
         resolucion   = p_resolucion,
         motivo       = trim(p_motivo)
   where id = p_id;

  insert into correcciones_auditoria
    (persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
  values
    (v_m.persona_id, 'marca_apartada',
     v_m.tipo::text || ' del ' || to_char(v_m.timestamp_cliente, 'DD/MM/YYYY HH24:MI')
       || coalesce(' · ' || v_m.ultimo_error, ''),
     p_resolucion, coalesce(v_yo, v_m.persona_id), trim(p_motivo));

  return jsonb_build_object(
    'resolucion', p_resolucion,
    'persona', v_p.nombres || ' ' || v_p.apellidos,
    'marca', to_char(v_m.timestamp_cliente, 'DD/MM/YYYY HH24:MI'));
end;
$function$;

CREATE OR REPLACE FUNCTION public.fn_reactivar_marcaje(p_marcaje_id uuid, p_motivo text)
 RETURNS marcajes
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_ant marcajes; v_nuevo marcajes; v_corr uuid; v_fecha date; v_fecha_jornada date;
begin
  if p_motivo is null or length(trim(p_motivo)) < 3 then
    raise exception 'El motivo de la reactivación es obligatorio.';
  end if;
  -- CAMBIO 0658: el candado de la persona va ANTES que el de la fila, en el mismo orden que fn_registrar_marcaje. Al revés, las dos
  -- podrían esperarse mutuamente.
  perform pg_advisory_xact_lock(hashtext('fn_registrar_marcaje:' || persona_id::text)) from marcajes where id = p_marcaje_id;
  select * into v_ant from marcajes where id = p_marcaje_id for update;
  if not found then raise exception 'Marcaje no encontrado.'; end if;

  -- Autorización primero: los mensajes de estado de abajo cuentan cosas de una
  -- marca que quien pregunta puede no tener derecho a conocer.
  v_corr := fn_verificar_corrector(v_ant.persona_id);

  if v_ant.anulada_at is null then
    raise exception 'Esa marca no está anulada.';
  end if;

  v_fecha := (v_ant.timestamp_marca at time zone 'America/Lima')::date;
  -- CAMBIO 0307 · El candado del mes pagado se mide contra la JORNADA, no
  -- contra el reloj. Una salida a las 00:30 del 29 que cierra el turno del 28
  -- pertenece —para la planilla— al 28. `v_fecha` sigue siendo el día del
  -- reloj porque de eso dependen el resellado y los mensajes de esta función;
  -- lo único que cambia de vara es el candado.
  v_fecha_jornada := fn_fecha_de_jornada(v_ant.timestamp_marca, v_ant.fecha_jornada);

  perform 1 from periodos_planilla
   where v_fecha_jornada between fecha_ini and fecha_fin for share;   -- CAMBIO 0307
  if fn_fecha_en_periodo_pagado(v_fecha_jornada, v_ant.persona_id) then
    raise exception 'Esa marca cae en un periodo ya PAGADO: reactivarla alteraría una planilla ya pagada. Reabre el periodo primero.';
  end if;

  -- ⇩⇩⇩ CAMBIO 0437 ⇩⇩⇩ NO SE TOCA UN DÍA CON UN EXPEDIENTE YA FORMAL.
  if fn_dia_con_expediente_formal(v_ant.persona_id, v_fecha_jornada) then
    raise exception 'Ese día ya tiene un expediente disciplinario firmado o entregado construido sobre este marcaje: reactivarlo cambiaría el hecho sobre el que ya se construyó ese expediente. Resuelve o anula el expediente en Disciplina antes de tocar este marcaje.';
  end if;

  if v_ant.tipo = 'salida_final' and exists (
    select 1 from marcajes
    where persona_id = v_ant.persona_id
      and tipo = 'salida_final'
      -- CAMBIO 0658: la jornada. Por calendario, la salida de las 00:20 no se podía devolver si el día siguiente ya tenía la suya.
      and fn_fecha_de_jornada(timestamp_marca, fecha_jornada) = v_fecha_jornada
      and anulada_at is null
      and id <> p_marcaje_id
  ) then
    raise exception 'Ese día ya tiene otra salida final activa. Anula primero la que sobra: dos salidas finales el mismo día dejan el cálculo al azar.';
  end if;

  -- ⇩⇩⇩ CAMBIO 0658 ⇩⇩⇩ UN DÍA LLEVA UNA SOLA ENTRADA, tampoco devolviendo una anulada.
  if v_ant.tipo = 'entrada' then
    perform fn_exigir_una_sola_entrada(v_ant.persona_id, v_fecha_jornada);
  end if;

  update marcajes
     set anulada_at = null, anulada_por = null, anulada_motivo = null
   where id = p_marcaje_id
  returning * into v_nuevo;

  insert into correcciones_auditoria (marcaje_id, persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
  values (p_marcaje_id, v_ant.persona_id, 'marcaje_reactivado',
          'anulada: ' || coalesce(v_ant.anulada_motivo, ''), v_ant.tipo::text, v_corr, trim(p_motivo));

  perform fn_levantar_sello_si_el_dia_cuadra(v_ant.persona_id, v_fecha);
  return v_nuevo;
end;
$function$;

-- ── 8 · Registro ─────────────────────────────────────────────────────────────
insert into migraciones_aplicadas (numero, nombre) values (658, 'un_dia_lleva_una_sola_entrada')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

-- Lo que se ve en el SQL Editor al terminar: todo en true.
select
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosrc like '%CAMBIO 0658%') = 7                                     as siete_funciones_al_dia,
  not has_function_privilege('authenticated', 'fn_exigir_una_sola_entrada(uuid,date)', 'EXECUTE')          as la_regla_es_interna,
  has_function_privilege('authenticated', 'fn_dias_por_revisar(integer)', 'EXECUTE')                       as correcciones_la_lee,
  (select numero || ', ' || nombre from migraciones_aplicadas where numero = 658)                          as registro;
