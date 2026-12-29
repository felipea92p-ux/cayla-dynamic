-- ============================================================================
-- 0653 — El contrato dice desde y hasta cuándo va cada quien en Horarios
-- ============================================================================
--
-- QUÉ PROMETE
--   Que Horarios sepa, de cada persona de una sede, desde qué día y hasta qué día
--   trabaja, sin que nadie lo escriba dos veces. Sale de lo que Desarrollo
--   Organizacional ya registró en Contratos: el pase a planilla (0639), la fecha
--   de fin, la decisión de renovar o no (0633) y el contrato que sigue.
--
--   · fn_horarios_ventanas — nueva, de solo lectura. Una fila por persona.
--   · fn_copiar_semana_anterior (0439) — se reescribe para que no le copie turnos
--     a nadie fuera de esas fechas.
--
-- QUÉ PASABA (medido en producción el 2026-12-28, solo lectura)
--   1. Horarios elige a quién mostrar por el vínculo de HOY (planilla o práctica).
--      Tres personas de Tienda TRU que cobran por honorarios tenían su pase a
--      planilla programado para el 1 de enero: no salían en enero, ni se les podía
--      poner turno. Y el pase se aplica recién cuando diciembre está pagado del
--      todo, así que tampoco saldrían el 1: por eso aquí manda la FECHA del pase,
--      no si ya se aplicó.
--   2. Quien no continúa salía igual con su horario base después de su último día,
--      y contaba en el mapa como si fuera a estar. En TRU eran dos líderes.
--
-- LA REGLA, EN ORDEN (la primera que se cumple)
--   hasta cuándo:
--     a. DO decidió «no continúa» esa fecha de fin .... esa fecha      no_continua
--     b. ya hay un contrato que sigue (nuevo, renovación,
--        convenio o indefinido) ....................... su fecha de fin
--                                  firmado: contrato · sin firmar: sin_firmar
--     c. DO decidió renovar y falta el contrato ....... el plazo decidido  renovar
--     d. no hay fecha de fin .......................... sin fin        sin_fecha
--                       o sin_contrato, si pasó a planilla y falta hacérselo
--     e. la fecha ya pasó y sigue de alta ............. sin fin        vencido
--     f. termina a más de 60 días ..................... esa fecha      contrato
--     g. termina en 60 días o menos y nadie decidió ... esa fecha      por_decidir
--   desde cuándo: el día del pase a planilla; si no hay pase y su ingreso todavía
--   no llega, su ingreso; si no, vacío.
--
-- POR QUÉ ASÍ
--   · En (e) NO se le pone fin. Si nadie decidió y sigue viniendo, está trabajando
--     de verdad: borrarla del horario la escondería justo cuando corre el art. 77.
--   · En (g) SÍ: sin contrato no hay turno. Es lo que pidió Felipe («que su propio
--     contrato delimite los horarios») y empuja la decisión antes de la fecha.
--   · Los 60 días son la ventana de Contratos («Vence en los próximos 60 días»).
--   · No hay una fecha aparte para Horarios. Sería una segunda verdad: la persona
--     terminaría un día para el horario y otro para su contrato y su pago.
--
-- QUÉ VE CADA QUIEN
--   La líder de equipo ve las fechas de SU sede y nada más: `situacion` le llega
--   siempre «contrato» o «sin_fecha», y `puede_decidir` en false. Que alguien no
--   continúa, o que le falta firmar, lo ve solo DO, que es lo que ya hacía la 0633
--   (la líder propone «sin ver sueldos ni contratos»). Importa también porque una
--   líder puede ser ella misma quien no continúa.
--
-- QUÉ ASUME
--   · Que `personas.fecha_fin_contrato` es el vencimiento vigente (0287/0312/0633).
--   · Que un contrato que sigue empieza al día siguiente del que vence. Si hubiera
--     un hueco en medio, esos días se muestran como trabajables.
--   · Un adendum no cuenta como contrato que sigue: cambia uno que ya existe.
--
-- PLATA
--   Ninguna. No toca marcajes, jornadas, turnos ni pago. Los turnos que alguien
--   tenga puestos fuera de sus fechas se quedan en la tabla, sin mostrarse: si se
--   renueva, vuelven a verse.
--
-- MD5 DE PARTIDA de fn_copiar_semana_anterior (0439), medido en PRODUCCIÓN el
-- 2026-12-28: ecc751ab836022cecbdf95e8c15e8814 · 2187 caracteres, el mismo del
-- repositorio. El bloque 0 lo comprueba y se niega si allá hay otra versión.
--
-- CÓMO SE REVIERTE
--   Volver a pegar fn_copiar_semana_anterior de la 0439 (misma firma), y después
--   drop function if exists fn_horarios_ventanas(uuid);
--   delete from migraciones_aplicadas where numero = 653;
--   La pantalla aguanta sin la función: vuelve a mostrar a todos sin fechas.
--
-- CÓMO SE COMPRUEBA
--   La consulta del final devuelve una fila con todo en true.
-- ============================================================================


-- ── 0 · Lo que tiene que estar antes ─────────────────────────────────────────
do $$
begin
  if to_regclass('public.pases_a_planilla') is null or to_regclass('public.renovaciones_decision') is null then
    raise exception '0653 · PARA. Falta la 0633 (renovaciones) o la 0639 (pase a planilla). No se aplicó nada.';
  end if;
  if exists (select 1 from migraciones_aplicadas
              where numero = 653 and nombre = 'el_contrato_dice_desde_y_hasta_cuando_va_en_horarios') then
    return; -- se está repegando: el cuerpo de partida ya no es el de la 0439
  end if;
  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'fn_copiar_semana_anterior'
       and md5(replace(p.prosrc, chr(13), '')) = 'ecc751ab836022cecbdf95e8c15e8814')
  then
    raise exception E'0653 · PARA. Producción no tiene el cuerpo de fn_copiar_semana_anterior del que se copió esta migración (0439).\nCorre ./scripts/donde-vive.sh fn_copiar_semana_anterior. (Nada se ha modificado.)';
  end if;
end
$$;


-- ── 1 · Desde y hasta cuándo ─────────────────────────────────────────────────
-- Contrato: una fila por persona activa que lleva o va a llevar horario (planilla,
-- preselección, práctica, o por honorarios con un pase abierto). `desde` y `hasta`
-- vacíos = sin límite de ese lado. DO pide una sede o todas; la líder recibe la suya.
create or replace function fn_horarios_ventanas(p_sede_id uuid default null)
returns table (persona_id uuid, desde date, hasta date, entra_por text, situacion text, vence date, puede_decidir boolean)
language plpgsql stable security definer set search_path = public
as $fn$
declare
  v_do   boolean := fn_es_admin_o_lider() is true;
  v_sede uuid    := p_sede_id;
  v_hoy  date    := fn_hoy_lima();
begin
  if not v_do then
    if fn_rol_actual() is distinct from 'supervisor_sede' then
      raise exception 'Solo la líder de equipo, DO o un administrador ven hasta cuándo trabaja cada quien.';
    end if;
    v_sede := fn_sede_actual_persona();
    if v_sede is null or (p_sede_id is not null and p_sede_id is distinct from v_sede) then
      raise exception 'Solo puedes ver el equipo de tu sede.';
    end if;
  end if;

  return query
  with equipo as (
    select p.id, p.fecha_ingreso, x.desde as pase,
           -- La fecha de fin de su etapa por honorarios no es la de su contrato de trabajo.
           case when p.tipo_vinculo = 'rxh' and p.fecha_fin_contrato < x.desde then null
                else p.fecha_fin_contrato end as fin
      from personas p
      -- Por honorarios cuenta el pase abierto; ya en planilla, el que la trajo.
      left join lateral (
        select pp.desde from pases_a_planilla pp
         where pp.persona_id = p.id and pp.cancelado_at is null
           and (pp.aplicado_at is null) = (p.tipo_vinculo = 'rxh')
         order by pp.desde desc, pp.id desc limit 1) x on true
     where p.estado = 'activo' and not p.cuenta_de_servicio
       and (v_sede is null or p.sede_base_id = v_sede)
       and (p.en_planilla or p.tipo_vinculo = 'practicante' or (p.tipo_vinculo = 'rxh' and x.desde is not null))
  ), con_todo as (
    select e.*, d.decision, d.meses, c.id as sigue_id, c.fecha_fin as sigue_fin, c.fecha_firma is not null as sigue_firmado
      from equipo e
      left join renovaciones_decision d on d.persona_id = e.id and d.vence = e.fin
      left join lateral (
        select g.id, g.fecha_fin, g.fecha_firma from contratos_generados g
         where g.persona_id = e.id and g.anulado_at is null and g.tipo <> 'adendum'
           and (e.fin is null or g.fecha_inicio > e.fin)
           and (e.pase is null or g.fecha_inicio >= e.pase)
           and (g.fecha_fin is null or g.fecha_fin >= v_hoy)
         order by g.fecha_inicio desc, g.id desc limit 1) c on true
  ), dicho as (
    select t.*,
           case
             when t.decision = 'no_renovar'                      then 'no_continua'
             when t.sigue_id is not null and t.sigue_firmado     then 'contrato'
             when t.sigue_id is not null                         then 'sin_firmar'
             when t.decision = 'renovar'                         then 'renovar'
             when t.fin is null and t.pase is not null           then 'sin_contrato'
             when t.fin is null                                  then 'sin_fecha'
             when t.fin < v_hoy                                  then 'vencido'
             when t.fin > v_hoy + 60                             then 'contrato'
             else 'por_decidir'
           end as sit
      from con_todo t
  ), medido as (
    select k.*,
           case
             when k.sit in ('sin_fecha', 'sin_contrato', 'vencido') then null
             when k.sit = 'renovar'                              then ((k.fin + 1) + make_interval(months => k.meses))::date - 1
             when k.sit <> 'no_continua' and k.sigue_id is not null then k.sigue_fin
             else k.fin
           end as h
      from dicho k
  )
  select m.id,
         coalesce(m.pase, case when m.fecha_ingreso > v_hoy then m.fecha_ingreso end),
         m.h,
         case when m.pase is not null then 'pase' when m.fecha_ingreso > v_hoy then 'ingreso' end,
         case when v_do then m.sit when m.h is null then 'sin_fecha' else 'contrato' end,
         case when v_do then m.fin end,
         -- Con un contrato que ya sigue no hay nada que decidir aquí: se firma o se anula en Contratos. Y uno vencido se
         -- revisa allá, a mano (art. 77).
         coalesce(v_do and m.fin >= v_hoy and (m.sigue_id is null or m.sit = 'no_continua'), false)
    from medido m
   order by m.id;
end;
$fn$;

comment on function fn_horarios_ventanas(uuid) is
  'Desde y hasta qué día trabaja cada persona, para Horarios: sale del pase a planilla (0639), la fecha de fin, la decisión de renovación '
  '(0633) y el contrato que sigue. La líder de equipo recibe solo su sede y solo las fechas. 0653.';

revoke all on function fn_horarios_ventanas(uuid) from public, anon;
grant execute on function fn_horarios_ventanas(uuid) to authenticated;


-- ── 2 · Copiar la semana no pasa de esas fechas ──────────────────────────────
-- El cuerpo es el de la 0439; lo que cambia va marcado «CAMBIO 0653».
create or replace function fn_copiar_semana_anterior(p_sede_id uuid, p_lunes_destino date)
returns table(persona_id uuid, fecha date, resultado text)
language plpgsql
security definer
set search_path = public
as $function$
declare
  r record;
begin
  -- Permiso de sede: no hay un único "dueño" del dato para atarle
  -- fn_verificar_corrector (esto toca varias personas a la vez), así que se
  -- valida aparte, con el mismo criterio que ya usa el resto de la pantalla
  -- (permisos.ts: DO_Y_ENCARGADA). fn_set_turno/fn_set_descanso vuelven a
  -- validar por su cuenta persona por persona más abajo — esto solo evita
  -- que alguien sin ningún permiso reciba una tabla llena de "error: no
  -- autorizada" en vez de un rechazo limpio.
  if fn_es_admin_o_lider() is not true then
    if fn_rol_actual() is distinct from 'supervisor_sede'
       or fn_sede_actual_persona() is distinct from p_sede_id then
      raise exception 'No autorizada para copiar turnos de esta sede.';
    end if;
  end if;

  for r in
    select p.id as pid, t.fecha as fecha_origen, (t.fecha + 7) as fecha_destino,
           t.hora_entrada, t.hora_salida, t.es_descanso,
           exists (
             select 1 from turnos t2
              where t2.persona_id = p.id and t2.fecha = t.fecha + 7
           ) as ya_tiene,
           -- CAMBIO 0653 — ese día todavía no entra, o ya terminó su contrato.
           coalesce(t.fecha + 7 < v.desde or t.fecha + 7 > v.hasta, false) as fuera
      from personas p
      join turnos t on t.persona_id = p.id
      left join fn_horarios_ventanas(p_sede_id) v on v.persona_id = p.id
     where p.sede_base_id = p_sede_id
       and p.estado = 'activo'
       and t.fecha between p_lunes_destino - 7 and p_lunes_destino - 1
     order by p.nombres, t.fecha
  loop
    -- CAMBIO 0653 — va antes que «ya tenía turno»: es la razón que explica el día.
    if r.fuera then
      persona_id := r.pid; fecha := r.fecha_destino;
      resultado := 'fuera: ese día no está en su contrato';
      return next;
      continue;
    end if;

    if r.ya_tiene then
      persona_id := r.pid; fecha := r.fecha_destino;
      resultado := 'saltado: ya tenía turno propio ese día';
      return next;
      continue;
    end if;

    -- Cada copia va en su propio begin/exception: si una persona choca con
    -- el candado de periodo pagado (una semana que ya se pagó parcialmente),
    -- eso no debe tumbar la copia de las otras 29.
    begin
      if r.es_descanso then
        perform fn_set_descanso(r.pid, r.fecha_destino);
      else
        perform fn_set_turno(r.pid, r.fecha_destino, r.hora_entrada, r.hora_salida);
      end if;
      persona_id := r.pid; fecha := r.fecha_destino; resultado := 'copiado';
      return next;
    exception when others then
      persona_id := r.pid; fecha := r.fecha_destino;
      resultado := 'error: ' || sqlerrm;
      return next;
    end;
  end loop;
end;
$function$;

comment on function fn_copiar_semana_anterior(uuid, date) is
  'Copia los turnos puntuales de la semana anterior (mismos 7 días de calendario, una semana atrás) a la semana que empieza en p_lunes_destino, para cada persona activa de p_sede_id — salvo los días donde el destino YA tiene un turno puntual propio, y los que caen fuera de las fechas de su contrato (fn_horarios_ventanas, 0653). Reusa fn_set_turno/fn_set_descanso, así que cada copia queda en correcciones_auditoria igual que una edición manual (0439).';

grant execute on function fn_copiar_semana_anterior(uuid, date) to authenticated;
revoke execute on function fn_copiar_semana_anterior(uuid, date) from public, anon;


-- ── 3 · De qué módulo es cada una (0652) ─────────────────────────────────────
-- La 0652 cierra en la base los módulos que un rol tiene apagados, y para eso cada función que usa una pantalla se anota en su
-- módulo. Horarios usa ahora estas tres; las dos de renovar siguen siendo también de Contratos. Viaja en otro PR el mismo día:
-- si todavía no está pegada, aquí no pasa nada y DESPUÉS de pegarla se corre este insert (o se repega esta migración).
do $$
begin
  if to_regclass('public.modulos_panel_recursos') is not null then
    insert into modulos_panel_recursos (modulo, recurso) values
      ('horarios', 'rpc/fn_horarios_ventanas'),
      ('horarios', 'rpc/fn_renovacion_decidir'),
      ('horarios', 'rpc/fn_renovacion_deshacer')
    on conflict do nothing;
  end if;
end
$$;


-- ── 4 · Registro ─────────────────────────────────────────────────────────────
insert into migraciones_aplicadas (numero, nombre) values (653, 'el_contrato_dice_desde_y_hasta_cuando_va_en_horarios')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

select
  has_function_privilege('authenticated', 'fn_horarios_ventanas(uuid)', 'EXECUTE')                     as el_panel_la_lee,
  not has_function_privilege('anon', 'fn_horarios_ventanas(uuid)', 'EXECUTE')                          as anon_no,
  (select prosrc like '%CAMBIO 0653%' from pg_proc where proname = 'fn_copiar_semana_anterior')        as copiar_respeta_las_fechas,
  (select count(*) from pg_proc where proname in ('fn_horarios_ventanas', 'fn_copiar_semana_anterior')) = 2 as una_sola_version_de_cada_una,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 653)                     as registro;
