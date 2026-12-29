-- ============================================================================
-- 0656 — La disponibilidad es solo límites con sustento
-- ============================================================================
--
-- QUÉ PROMETE
--   Desde aquí la disponibilidad guarda una sola cosa: lo que alguien NO puede,
--   por un motivo que se puede sustentar y con fecha de fin.
--     1. Los motivos son cuatro: estudios, salud, carga familiar y otro trabajo.
--        «Otro» y «Solo preferencias» ya no se aceptan.
--     2. Solo «no puedo». «Prefiero no» y «Prefiero trabajar» ya no se aceptan,
--        y lo guardado antes con ellos deja de contar para la sugerencia.
--     3. Todo límite termina: 6 meses como máximo, y se renueva. El número se
--        cambia en Parámetros («Duración máxima de un límite de horario»).
--     4. Quien aprueba dice si vio la constancia o si no hace falta, y queda
--        escrito (`disponibilidades.sustento`, junto a quién y cuándo).
--     5. Las que esperan respuesta sin un motivo de esos cuatro se cierran, con
--        una explicación que cada persona lee en «Mi disponibilidad».
--
-- POR QUÉ
--   Felipe (2026-12-29): algunas personas marcaban lo que les convenía y no lo
--   que no podían. Medido ese día en producción, en conteos: de 11 personas con
--   algo marcado, 5 eligieron «Otro» y ninguna de ellas bloqueaba más de un día;
--   6 marcaron horas que «prefieren trabajar». De 29 envíos, 4 tenían respuesta.
--   Y desde el 7-dic, 11 turnos se pusieron más de dos horas encima de un «No
--   puedo» ya aprobado, sin que la pantalla dijera nada. Una lista de deseos no se responde; un límite, sí.
--   La decisión y lo que reemplaza del horario del mes: docs/adr/0011.
--
-- QUÉ ASUME
--   · La 0584, la 0589, la 0591 y la 0648 pegadas. Parámetros (0552) y los
--     módulos de cada rol (0652).
--   · Que solo las funciones escriben `disponibilidades` (0584).
--
-- DECIDÍ
--   · No guardar el papel. Un horario de clases o una constancia médica son
--     datos personales (Ley 29733); basta con que quien aprueba diga que lo vio.
--   · Que «no hace falta» exista: a quien cuida a su familia no se le pide un
--     papel que no existe. Lo decide quien aprueba y queda con su nombre.
--   · Un estado nuevo, `cerrada`, para las que se cierran aquí. «Retirada» diría
--     que la retiró ella, y «reemplazada» que mandó otra: ninguna es cierta.
--   · Lo que se quedó esperando sin fecha de fin recibe el máximo al aprobarse:
--     la persona no tiene que mandarlo otra vez solo por la fecha.
--   · «Puedo cualquier día» solo se envía para quitar un límite aprobado. Sin
--     ninguno no dice nada nuevo, y dos de las que esperaban eran eso.
--
-- DESCARTÉ
--   · Un CHECK que exija la fecha de fin o prohíba los estados viejos: las filas
--     de antes no lo cumplen, y aunque fuera NOT VALID, reemplazar o recortar
--     una de ellas fallaría. Lo exigen las funciones, que son la única puerta.
--   · Tocar los límites ya aprobados. Siguen valiendo como se aprobaron, también
--     los que no tienen fin; llevarán fecha cuando se cambien.
--   · Borrar los bloques de preferencias: son lo que cada quien mandó, y el
--     historial los muestra. Solo dejan de contar.
--
-- ESTADOS QUE NUNCA DEBEN EXISTIR (y quién lo impide)
--   · Un límite nuevo sin motivo de los cuatro, sin fin o de más del máximo →
--     fn_disponibilidad_guardar_interno, por donde pasan enviar y registrar.
--   · Un límite aprobado desde hoy sin decir si se vio la constancia →
--     fn_disponibilidad_resolver y fn_disponibilidad_registrar.
--   · Una cerrada sin explicación → CHECK disponibilidad_cerrada_con_respuesta.
--
-- SE ROMPE SI
--   · Se pega y no se fusiona pronto: la pantalla de antes no pregunta por la
--     constancia, así que aprobar y registrar un límite se niegan (y dicen que
--     se actualice la página) hasta que salga la nueva. Nada se pierde.
--   · Se fusiona sin pegar: la pantalla nueva manda `p_sustento` y la función de
--     antes no lo conoce. Por eso va antes, como toda migración.
--
-- NO TOCA
--   Turnos, horarios, jornadas (ni la pactada ni la de referencia), horas
--   autorizadas, tardanzas ni pago. Tampoco los pedidos ni los cambios de turno.
--
-- md5 de partida (PRODUCCIÓN, 2026-12-29) — iguales a los del repositorio:
--   fn_disponibilidad_guardar_interno  0b15d4128e169baeb8f7fb5362c49861 · 3446  (0584)
--   fn_disponibilidad_enviar           1d6fa9643af5dedbbe25697df916fa16 ·  478  (0584)
--   fn_disponibilidad_resolver         e007139092b746591b123974af3783ee · 1402  (0584)
--   fn_disponibilidad_registrar        e9f7c9c0efc2c258275046f473e3a202 · 1609  (0589)
--   fn_disponibilidad_vigente          8778438f2335a48cf17ac8364278a5f1 · 1381  (0584)
--
-- CÓMO SE REVIERTE
--   drop function if exists fn_disponibilidad_resolver(uuid, text, text, boolean, text);
--   drop function if exists fn_disponibilidad_registrar(uuid, text, text, date, date, jsonb, boolean, text, text, text, text);
--   y volver a pegar guardar_interno, enviar, resolver y vigente de la 0584, y
--   registrar de la 0589, con sus permisos. La columna `sustento` puede quedarse.
--   Las cerradas vuelven a esperar con: update disponibilidades set estado =
--   'enviada', respuesta = null, resuelta_at = null where estado = 'cerrada'
--   (falla si esa persona ya mandó otra: esa manda).
--   delete from migraciones_aplicadas where numero = 656;
--
-- CÓMO SE COMPRUEBA
--   La consulta del final: todo en true, cuántas se cerraron y cuántas siguen
--   esperando, y «656 · la_disponibilidad_es_solo_limites_con_sustento».
--
-- Se pega de una vez: altera UNA sola tabla.
-- ============================================================================

set local lock_timeout = '3s';

do $guardia$
begin
  if to_regprocedure('public.fn_disponibilidad_registrar(uuid,text,text,date,date,jsonb,boolean,text,text,text)') is null
     and to_regprocedure('public.fn_disponibilidad_registrar(uuid,text,text,date,date,jsonb,boolean,text,text,text,text)') is null then
    raise exception 'PARA. Falta la 0589 (fn_disponibilidad_registrar con el motivo del registro).';
  end if;
  if to_regclass('public.parametros_catalogo') is null or to_regclass('public.modulos_panel_recursos') is null then
    raise exception 'PARA. Falta la 0552 (Parámetros) o la 0652 (los módulos de cada rol).';
  end if;
end;
$guardia$;

-- ── 1 · La tabla: la constancia y el estado «cerrada» ────────────────────────

alter table disponibilidades add column if not exists sustento text;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.disponibilidades'::regclass
                  and conname = 'disponibilidad_sustento_valido') then
    alter table disponibilidades add constraint disponibilidad_sustento_valido
      check (sustento is null or sustento in ('visto', 'no_hace_falta'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.disponibilidades'::regclass
                  and conname = 'disponibilidad_estado_valido') then
    alter table disponibilidades drop constraint if exists disponibilidades_estado_check;
    alter table disponibilidades add constraint disponibilidad_estado_valido
      check (estado in ('enviada', 'aprobada', 'conversar', 'reemplazada', 'retirada', 'cerrada'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.disponibilidades'::regclass
                  and conname = 'disponibilidad_cerrada_con_respuesta') then
    alter table disponibilidades add constraint disponibilidad_cerrada_con_respuesta
      check (estado <> 'cerrada' or (respuesta is not null and resuelta_at is not null));
  end if;
end;
$$;

comment on column disponibilidades.sustento is
  'Lo que dijo quien aprobó un límite: visto = vio la constancia; no_hace_falta. Quién y cuándo: resuelta_por y '
  'resuelta_at. Null en lo aprobado antes de la 0656 y en «cualquier día y hora». El papel no se guarda. 0656.';

-- ── 2 · El máximo, en Parámetros ─────────────────────────────────────────────

insert into configuracion (clave, valor, descripcion)
select 'limite_horario_meses', '6'::jsonb, 'Cuántos meses dura como máximo un límite de horario antes de renovarlo. 0656.'
 where not exists (select 1 from configuracion where clave = 'limite_horario_meses');

insert into parametros_catalogo
  (parametro, nombre, descripcion, unidad, clase, tipo_valor, valor_min, valor_max, valor_defecto,
   almacen, almacen_clave, ruta, editable, base, orden, roles_cambia)
values
  ('limite_horario_meses',
   'Duración máxima de un límite de horario',
   'Cuántos meses puede durar lo que alguien dice que no puede trabajar (por clases, salud, familia u otro trabajo) antes de renovarlo. Seis alcanzan para un ciclo de estudios. No cambia los límites ya aprobados.',
   'meses', 'operativo', 'entero', 1, 12, 6,
   'configuracion', 'limite_horario_meses', null, true,
   'Decisión de Felipe (2026-12-29, migración 0656)', 320, array['admin', 'lider_do'])
on conflict (parametro) do update
   set nombre = excluded.nombre, descripcion = excluded.descripcion, unidad = excluded.unidad,
       clase = excluded.clase, tipo_valor = excluded.tipo_valor,
       valor_min = excluded.valor_min, valor_max = excluded.valor_max, valor_defecto = excluded.valor_defecto,
       almacen_clave = excluded.almacen_clave, ruta = excluded.ruta, editable = excluded.editable,
       base = excluded.base, orden = excluded.orden, roles_cambia = excluded.roles_cambia;

create or replace function fn_limite_meses_maximo()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select fn_parametro_numero_en(valor, null)::int from configuracion where clave = 'limite_horario_meses'), 6);
$$;

comment on function fn_limite_meses_maximo() is
  'Cuántos meses dura como máximo un límite de horario (parámetro limite_horario_meses). Lo leen la base al guardar y '
  'la pantalla para proponer la fecha de fin. 0656.';

revoke all on function fn_limite_meses_maximo() from public, anon;
grant execute on function fn_limite_meses_maximo() to authenticated;

-- La llama Horarios (0652). «Lo mío» también: si alguien tiene Horarios apagado, ahí propone 6 y la base decide.
insert into modulos_panel_recursos (modulo, recurso) values ('horarios', 'rpc/fn_limite_meses_maximo') on conflict do nothing;

-- ── 3 · Lo que comparten enviar y registrar ──────────────────────────────────

create or replace function fn_disponibilidad_guardar_interno(
  p_persona_id uuid, p_tipo text, p_motivo text, p_desde date, p_hasta date,
  p_bloques jsonb, p_nota text, p_estado text, p_registrada_por uuid, p_horario_fijo boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id     uuid;
  v_b      jsonb;
  v_fecha  date;
  v_dia    smallint;
  v_desde  time;
  v_hasta  time;
  v_meses  int := fn_limite_meses_maximo();   -- CAMBIO 0656
begin
  if p_tipo not in ('total', 'parcial') then
    raise exception 'Elige «Cualquier día y hora» o «Hay días u horas que no puedo».';
  end if;
  if p_desde is null then
    raise exception 'Falta la fecha desde la que rige.';
  end if;
  if p_desde < fn_hoy_lima() then
    raise exception 'La disponibilidad rige de hoy en adelante: no se cambia un día que ya pasó.';
  end if;
  if p_hasta is not null and p_hasta < p_desde then
    raise exception 'La fecha «hasta» es anterior a la fecha «desde».';
  end if;
  if p_bloques is null or jsonb_typeof(p_bloques) <> 'array' then
    raise exception 'Los días que no puedes tienen que venir como una lista.';
  end if;
  if p_tipo = 'total' and jsonb_array_length(p_bloques) > 0 then
    raise exception '«Cualquier día y hora» no lleva días que no puedes.';
  end if;
  if p_tipo = 'parcial' and jsonb_array_length(p_bloques) = 0 then
    raise exception 'Marca al menos un día u hora que no puedes, o elige «Cualquier día y hora».';
  end if;
  if p_tipo = 'parcial' and p_motivo is null then
    raise exception 'Elige el motivo: lo ven solo tu líder de equipo y Desarrollo Organizacional.';
  end if;
  -- ⇩ CAMBIO 0656 ⇩ solo límites: con sustento, sin preferencias y con fecha de fin.
  if p_tipo = 'parcial' and p_motivo not in ('estudios', 'hijos', 'salud', 'otro_trabajo') then
    raise exception 'Un límite de horario va por estudios, salud, carga familiar u otro trabajo. Si es una preferencia, convérsala con tu líder de equipo.';
  end if;
  if exists (select 1 from jsonb_array_elements(p_bloques) b where b->>'estado' is distinct from 'no_puede') then
    raise exception 'Aquí va solo lo que no se puede. Las preferencias se conversan con la líder de equipo.';
  end if;
  if p_tipo = 'parcial' and p_hasta is null then
    raise exception 'Falta hasta cuándo: todo límite lleva fecha de fin, de % meses como máximo.', v_meses;
  end if;
  if p_tipo = 'parcial' and p_hasta > (p_desde + make_interval(months => v_meses))::date then
    raise exception 'Un límite dura % meses como máximo (hasta el %). Al terminar, se renueva.',
      v_meses, to_char(p_desde + make_interval(months => v_meses), 'DD/MM/YYYY');
  end if;
  -- ⇧ CAMBIO 0656 ⇧
  if jsonb_array_length(p_bloques) > 60 then
    raise exception 'Son demasiados bloques (máximo 60).';
  end if;

  -- Una nueva reemplaza a la que esperaba (si la había). Antes del insert: el
  -- índice único no deja convivir dos enviadas ni un instante.
  update disponibilidades set estado = 'reemplazada'
   where persona_id = p_persona_id and estado = 'enviada';

  insert into disponibilidades (persona_id, tipo, motivo, nota, vigente_desde, vigente_hasta, estado,
                                horario_fijo, registrada_por)
  values (p_persona_id, p_tipo, case when p_tipo = 'parcial' then p_motivo end, nullif(trim(p_nota), ''),
          p_desde, case when p_tipo = 'parcial' then p_hasta end, 'enviada',  -- CAMBIO 0656: quitar los límites no vence
          coalesce(p_horario_fijo, false), p_registrada_por)
  returning id into v_id;

  for v_b in select b from jsonb_array_elements(p_bloques) b loop
    v_dia   := (v_b->>'dia_semana')::smallint;
    v_fecha := (v_b->>'fecha')::date;
    v_desde := (v_b->>'desde')::time;
    v_hasta := (v_b->>'hasta')::time;
    if v_fecha is not null and (v_fecha < p_desde or (p_hasta is not null and v_fecha > p_hasta)) then
      raise exception 'El % cae fuera de la vigencia que elegiste.', to_char(v_fecha, 'DD/MM/YYYY');
    end if;
    if (v_desde is null) <> (v_hasta is null) then
      raise exception 'Cada tramo necesita su hora de inicio y su hora de fin.';
    end if;
    if v_desde is not null and v_hasta <= v_desde then
      raise exception 'El tramo de % a % termina antes de empezar.', to_char(v_desde, 'HH24:MI'), to_char(v_hasta, 'HH24:MI');
    end if;
    begin
      insert into disponibilidad_bloques (disponibilidad_id, dia_semana, fecha, desde, hasta, estado)
      values (v_id, v_dia, v_fecha, v_desde, v_hasta, v_b->>'estado');
    exception
      when exclusion_violation then
        raise exception 'Dos tramos del mismo día se cruzan. Júntalos en uno.';
      when check_violation then
        raise exception 'Revisa los días marcados: cada uno es un día de la semana o una fecha, con horas de media en media hora.';
    end;
  end loop;

  if p_estado = 'aprobada' then
    perform fn_disponibilidad_aprobar_interno(v_id, p_registrada_por);
  end if;
  return v_id;
end;
$$;

revoke all on function fn_disponibilidad_guardar_interno(uuid, text, text, date, date, jsonb, text, text, uuid, boolean)
  from public, anon, authenticated;

-- ── 4 · Las puertas ──────────────────────────────────────────────────────────

create or replace function fn_disponibilidad_enviar(
  p_tipo text, p_motivo text, p_desde date, p_hasta date, p_bloques jsonb, p_nota text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := fn_persona_actual_id();
begin
  if v_yo is null or not exists (select 1 from personas where id = v_yo and estado = 'activo') then
    raise exception 'No autorizado.';
  end if;
  perform pg_advisory_xact_lock(hashtext('disponibilidad:' || v_yo::text));
  -- CAMBIO 0656: «puedo todo» solo sirve para quitar un límite que ya tiene.
  if p_tipo = 'total' and not exists (
       select 1 from disponibilidades
        where persona_id = v_yo and estado = 'aprobada' and tipo = 'parcial'
          and (vigente_hasta is null or vigente_hasta >= fn_hoy_lima())) then
    raise exception 'No tienes ningún límite registrado: no hace falta enviar nada.';
  end if;
  return fn_disponibilidad_guardar_interno(v_yo, p_tipo, p_motivo, p_desde, p_hasta,
                                           coalesce(p_bloques, '[]'::jsonb), p_nota, 'enviada', v_yo, false);
end;
$$;

comment on function fn_disponibilidad_enviar(text, text, date, date, jsonb, text) is
  'La colaboradora manda sus límites de horario a su líder de equipo: solo «no puede», por estudios, salud, carga familiar '
  'u otro trabajo, y con fecha de fin. p_bloques: [{"dia_semana":2,"desde":"08:30","hasta":"14:00","estado":"no_puede"}, '
  '{"fecha":"2026-11-15","estado":"no_puede"}]. «total» quita los que tenga. No se usa hasta que se aprueba. 0584, 0656.';

revoke all on function fn_disponibilidad_enviar(text, text, date, date, jsonb, text) from public, anon;
grant execute on function fn_disponibilidad_enviar(text, text, date, date, jsonb, text) to authenticated;

-- Con un argumento más, la de antes se borra: si quedaran las dos, una llamada sin él encajaría en ambas.
drop function if exists fn_disponibilidad_resolver(uuid, text, text, boolean);

create or replace function fn_disponibilidad_resolver(
  p_id uuid, p_decision text, p_respuesta text default null, p_horario_fijo boolean default false,
  p_sustento text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_d  disponibilidades%rowtype;
  v_yo uuid := fn_persona_actual_id();
begin
  select * into v_d from disponibilidades where id = p_id;
  if not found then
    raise exception 'Esa disponibilidad no existe.';
  end if;
  if fn_puede_resolver_disponibilidad(v_d.persona_id) is not true then
    raise exception 'No puedes resolver esta disponibilidad: la resuelve su líder de equipo o Desarrollo Organizacional.';
  end if;
  perform pg_advisory_xact_lock(hashtext('disponibilidad:' || v_d.persona_id::text));
  select * into v_d from disponibilidades where id = p_id for update;
  if v_d.estado <> 'enviada' then
    raise exception 'Esta disponibilidad ya no espera respuesta (está %).', v_d.estado;
  end if;

  if p_decision = 'aprobar' then
    -- ⇩ CAMBIO 0656 ⇩ quien aprueba un límite dice si vio la constancia; el que llegó sin fin lleva el máximo.
    if v_d.tipo = 'parcial' and (p_sustento is null or p_sustento not in ('visto', 'no_hace_falta')) then
      raise exception 'Falta decir si viste su constancia o si no hace falta. Si no ves esa pregunta, actualiza la página.';
    end if;
    update disponibilidades
       set horario_fijo = coalesce(p_horario_fijo, false), respuesta = nullif(trim(p_respuesta), ''),
           sustento = case when v_d.tipo = 'parcial' then p_sustento end,
           vigente_hasta = case when v_d.tipo = 'parcial' and v_d.vigente_hasta is null
                                then (greatest(v_d.vigente_desde, fn_hoy_lima()) + make_interval(months => fn_limite_meses_maximo()))::date
                                else v_d.vigente_hasta end
     where id = p_id;
    perform fn_disponibilidad_aprobar_interno(p_id, v_yo);
  elsif p_decision = 'conversar' then
    if p_respuesta is null or length(trim(p_respuesta)) < 5 then
      raise exception 'Escríbele qué quieres conversar (al menos 5 caracteres).';
    end if;
    update disponibilidades
       set estado = 'conversar', respuesta = trim(p_respuesta), resuelta_por = v_yo, resuelta_at = now()
     where id = p_id;
  else
    raise exception 'La decisión es «aprobar» o «conversar».';
  end if;
end;
$$;

comment on function fn_disponibilidad_resolver(uuid, text, text, boolean, text) is
  'La líder de equipo (de su sede), DO o admin aprueba o conversa una disponibilidad enviada. Al aprobar un límite dice '
  'si vio la constancia (p_sustento: visto o no_hace_falta) y puede marcar «horario fijo». Nunca la propia. 0584, 0656.';

revoke all on function fn_disponibilidad_resolver(uuid, text, text, boolean, text) from public, anon;
grant execute on function fn_disponibilidad_resolver(uuid, text, text, boolean, text) to authenticated;

drop function if exists fn_disponibilidad_registrar(uuid, text, text, date, date, jsonb, boolean, text, text, text);

create or replace function fn_disponibilidad_registrar(
  p_persona_id uuid, p_tipo text, p_motivo text, p_desde date, p_hasta date, p_bloques jsonb,
  p_horario_fijo boolean default false, p_nota text default null,
  p_registro_motivo text default null, p_registro_detalle text default null,
  p_sustento text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo uuid := fn_persona_actual_id();
  v_id uuid;
begin
  if v_yo is null or v_yo = p_persona_id then
    raise exception 'Tu propia disponibilidad la mandas desde «Lo mío», y la aprueba otra persona.';
  end if;
  -- ⇩ CAMBIO 0589 ⇩ antes: solo fn_es_admin_o_lider(). Ahora la misma regla que aprueba.
  if fn_puede_resolver_disponibilidad(p_persona_id) is not true then
    raise exception 'La registra su líder de equipo (si es de su sede) o Desarrollo Organizacional.';
  end if;
  if not exists (select 1 from personas where id = p_persona_id and estado = 'activo') then
    raise exception 'Esa persona no está activa.';
  end if;
  -- ⇩ CAMBIO 0589 ⇩ el motivo del registro.
  if p_registro_motivo is null or p_registro_motivo not in (
       'en_persona', 'por_mensaje', 'preseleccion_sin_cuenta', 'sin_acceso',
       'conversacion_horario', 'documento', 'otro') then
    raise exception 'Elige por qué la registras tú y no ella.';
  end if;
  if p_registro_motivo = 'otro' and length(trim(coalesce(p_registro_detalle, ''))) < 5 then
    raise exception 'Escribe por qué la registras (al menos 5 caracteres).';
  end if;

  -- CAMBIO 0656: registrar un límite es aprobarlo; también dice si vio la constancia.
  if p_tipo = 'parcial' and (p_sustento is null or p_sustento not in ('visto', 'no_hace_falta')) then
    raise exception 'Falta decir si viste su constancia o si no hace falta. Si no ves esa pregunta, actualiza la página.';
  end if;

  perform pg_advisory_xact_lock(hashtext('disponibilidad:' || p_persona_id::text));
  v_id := fn_disponibilidad_guardar_interno(p_persona_id, p_tipo, p_motivo, p_desde, p_hasta,
                                            coalesce(p_bloques, '[]'::jsonb), p_nota, 'aprobada', v_yo, p_horario_fijo);
  update disponibilidades
     set registro_motivo = p_registro_motivo, registro_detalle = nullif(trim(p_registro_detalle), ''),
         sustento = case when p_tipo = 'parcial' then p_sustento end   -- CAMBIO 0656
   where id = v_id;
  return v_id;
end;
$$;

comment on function fn_disponibilidad_registrar(uuid, text, text, date, date, jsonb, boolean, text, text, text, text) is
  'Su líder de equipo (integrantes de su sede), DO o admin registra los límites de horario de una persona por ella, con el '
  'motivo del registro y si vio la constancia (p_sustento); entra aprobada y reemplaza la que tenía pendiente. Nunca la '
  'propia. 0584, 0589, 0656.';

revoke all on function fn_disponibilidad_registrar(uuid, text, text, date, date, jsonb, boolean, text, text, text, text) from public, anon;
grant execute on function fn_disponibilidad_registrar(uuid, text, text, date, date, jsonb, boolean, text, text, text, text) to authenticated;

-- ── 5 · El contrato de lectura ───────────────────────────────────────────────

create or replace function fn_disponibilidad_vigente(
  p_desde date, p_hasta date, p_sede_id uuid default null, p_aprobada_antes timestamptz default null
)
returns table (persona_id uuid, fecha date, desde time, hasta time, estado text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if fn_es_admin_o_lider() is not true
     and not (fn_rol_actual() = 'supervisor_sede' and p_sede_id is not null
              and fn_sede_actual_persona() = p_sede_id) then
    raise exception 'No autorizado.';
  end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 62 then
    raise exception 'El rango va de una fecha a otra, de hasta 62 días.';
  end if;

  return query
    with dias as (
      select g::date as f, extract(dow from g)::smallint as dow
        from generate_series(p_desde, p_hasta, interval '1 day') g
    ),
    vigentes as (
      select d.*, x.f, x.dow
        from disponibilidades d
        join personas p on p.id = d.persona_id and p.estado = 'activo'
        join dias x on x.f between d.vigente_desde and coalesce(d.vigente_hasta, 'infinity'::date)
       where d.estado = 'aprobada'
         and (p_sede_id is null or p.sede_base_id = p_sede_id)
         and (p_aprobada_antes is null or d.resuelta_at <= p_aprobada_antes)
    )
    select v.persona_id, v.f, b.desde, b.hasta, b.estado
      from vigentes v
      join disponibilidad_bloques b on b.disponibilidad_id = v.id
     where (b.dia_semana = v.dow or b.fecha = v.f)
       and b.estado = 'no_puede'   -- CAMBIO 0656: las preferencias guardadas antes ya no cuentan
    union all
    select v.persona_id, v.f, null::time, null::time, 'horario_fijo'::text
      from vigentes v
     where v.horario_fijo
     order by 1, 2, 3 nulls first;
end;
$$;

comment on function fn_disponibilidad_vigente(date, date, uuid, timestamptz) is
  'CONTRATO DE LECTURA para Horarios: la sugerencia de turnos y el aviso al poner uno. Por persona y fecha: no_puede (sin '
  'horas = todo el día) u horario_fijo (conserva su horario base). Solo lo aprobado; p_aprobada_antes es el corte semanal. '
  'Desde la 0656 las preferencias guardadas antes no salen. 0584, 0591, 0656.';

revoke all on function fn_disponibilidad_vigente(date, date, uuid, timestamptz) from public, anon;
grant execute on function fn_disponibilidad_vigente(date, date, uuid, timestamptz) to authenticated;

-- ── 6 · Las que esperaban sin un límite con sustento ─────────────────────────
-- Decidido por Felipe el 2026-12-29. Nadie las respondió: se cierran con la explicación a la vista.

update disponibilidades
   set estado = 'cerrada', resuelta_at = now(),
       respuesta = case when tipo = 'total'
         then 'Ya no hace falta avisar que puedes cualquier día y hora: es lo normal si no tienes ningún límite.'
         else 'Desde ahora aquí van solo límites por estudios, salud, carga familiar u otro trabajo. Si el tuyo es uno de esos, mándalo de nuevo con su motivo. Si es una preferencia, convérsala con tu líder de equipo.' end
 where estado = 'enviada'
   and (tipo = 'total' or motivo not in ('estudios', 'hijos', 'salud', 'otro_trabajo'));

-- ── 7 · Registro ─────────────────────────────────────────────────────────────

insert into migraciones_aplicadas (numero, nombre) values (656, 'la_disponibilidad_es_solo_limites_con_sustento')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

select
  (select count(*) = 1 from pg_proc where proname = 'fn_disponibilidad_resolver')                        as un_solo_resolver,
  (select count(*) = 1 from pg_proc where proname = 'fn_disponibilidad_registrar')                       as un_solo_registrar,
  (select prosrc like '%CAMBIO 0656%' from pg_proc where proname = 'fn_disponibilidad_guardar_interno')  as solo_limites,
  fn_limite_meses_maximo()                                                                               as meses_maximo,
  not has_function_privilege('anon', 'fn_disponibilidad_registrar(uuid,text,text,date,date,jsonb,boolean,text,text,text,text)', 'EXECUTE') as nadie_de_afuera,
  (select count(*) from disponibilidades where estado = 'cerrada')                                       as se_cerraron,
  (select count(*) from disponibilidades where estado = 'enviada')                                       as siguen_esperando,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 656)                       as registro;
