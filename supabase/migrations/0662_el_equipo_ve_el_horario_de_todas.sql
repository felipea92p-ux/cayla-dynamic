-- ============================================================================
-- 0662 · EL EQUIPO VE EL HORARIO DE TODAS, Y EL CAMBIO LLEGA A LAS SEMANAS QUE VIENEN
-- ============================================================================
--
-- QUÉ PROMETE
--   1. Que cada integrante vea, en «Lo mío · Mis turnos», el horario de todo el
--      equipo de SU sede en una semana: la de ahora o una de las cuatro
--      siguientes. Es el punto 9 del ADR 0011 («El equipo ve el horario de todas
--      y el motivo general», Felipe, 2026-12-27), que faltaba construir.
--   2. Que «Cambiar con una compañera» (0592) sirva también los días que salen
--      del horario base, no solo los que tienen un turno puesto a mano. Medido en
--      producción el 2027-01-01, con las reglas de la 0592: en Tienda TRU había 2
--      turnos con quién cambiarse hasta el 10 de enero y NINGUNO del 11 al 22,
--      porque desde el 11 no hay turnos por día. Con esto son 19 y 77.
--   El acuerdo no cambia: acepta la compañera, aprueba la líder, y hasta entonces
--   los dos turnos siguen igual.
--
-- QUÉ VE EL EQUIPO Y QUÉ NO (Ley 29733)
--   Ve: nombre, quién es líder de equipo, y cada día la entrada y la salida, o
--   que descansa, está de vacaciones o no viene por «motivo personal».
--   NO ve, ni llega al navegador:
--     · el tipo de ausencia. Salud, duelo, estudios, permiso: todo lo que no son
--       vacaciones sale como 'motivo_personal', sin distinguirlas.
--     · el vínculo. Quien va por honorarios o está en preselección sale como
--       cualquiera (decidido el 2027-01-01). Por eso tampoco se esconde a nadie
--       pasada la fecha de fin de su contrato: que una fila desaparezca el día 31
--       le contaría al equipo que a esa persona no la renuevan.
--     · las semanas pasadas: no es un archivo de la asistencia de las demás.
--
-- UNA SOLA REGLA, UN SOLO LUGAR
--   · `fn_turno_que_rige` · qué le toca a una persona un día: su turno de ese día
--     y, si no hay, su horario base (`fn_horario_base_del_dia`, 0650). Es la
--     cascada de `lib/admin/jornada-esperada.ts` dicha en la base.
--   · `fn_turno_cambiable` · ese mismo turno, solo si se puede cambiar: trabaja,
--     tiene las dos horas y no está ausente.
--   De ahí salen las candidatas, la foto al proponer, la comprobación al aplicar y
--   la marca de la tabla: la pantalla no puede ofrecer algo que la base niegue.
--
-- EL FERIADO
--   Un feriado sin turno puesto no se puede cambiar: nadie confirmó que se
--   trabaja, y aplicar el cambio escribiría un turno. Un feriado CON turno se
--   puede exigir (`fn_faltas`): el cambio convertiría en falta la ausencia de
--   alguien a quien nadie le había pedido venir. Con turno puesto, sí.
--
-- LA PLATA NO SE MUEVE
--   Solo turnos del mismo largo, como en la 0592. El refrigerio de un día sale del
--   horario de cada persona y no del turno, así que cada una conserva el suyo: las
--   dos trabajan las mismas horas netas que antes. Aplicar escribe el turno de ese
--   día para las dos; su horario base no se toca.
--
-- QUÉ ASUME
--   · Las cuatro funciones que reescribe son las de la 0592. md5 de partida, pedido
--     a PRODUCCIÓN el 2027-01-01 antes de escribir, igual al del repositorio:
--       fn_turno_cambio_candidatas_de    206ec37fe0afbfe49919e471740e3108 · 883
--       fn_turno_cambio_candidatas       242541b29d9239f4b6006a1a3d2fd27a · 787
--       fn_turno_cambio_crear_interno    7fbe8adf555c0a5e38969bd6ff1e3ce9 · 1747
--       fn_turno_cambio_aplicar_interno  0a48d707600df7f11925685e8e274e31 · 3063
--     El archivo se niega a correr si encuentra otra cosa (o si no es esta misma
--     migración repegada).
--   · `turnos` tiene una fila por persona y fecha (única), y dos ausencias vigentes
--     de la misma persona no se pisan (`ausencias_sin_solape`).
--
-- SE ROMPE SI
--   · Cambia la cascada en `jornada-esperada.ts` y no en `fn_turno_que_rige`.
--   · Alguien agrega un tipo de ausencia y lo muestra por su nombre: aquí todo lo
--     que no es 'vacaciones' es 'motivo_personal' a propósito.
--
-- CÓMO SE PEGA
--   Entera, de una vez. Solo crea y reescribe funciones: no altera ninguna tabla.
--   Se pega ANTES de fusionar el PR. Si el código llegara primero no se rompe
--   nada: sin esta función la pantalla no ofrece «Todo el equipo».
--
-- CÓMO SE REVIERTE
--   Volver a pegar la PARTE 3 de la 0592 y después:
--     drop function if exists fn_horario_del_equipo(date);
--     drop function if exists fn_turno_cambiable(uuid, date);
--     drop function if exists fn_turno_que_rige(uuid, date);
--     delete from migraciones_aplicadas where numero = 662;
--   Los cambios ya aplicados se quedan: tienen su rastro en correcciones_auditoria.
--
-- CÓMO SE COMPRUEBA
--   La consulta del final: todo en true y «662 · el_equipo_ve_el_horario_de_todas».
-- ============================================================================

-- ── 0 · Guardia ─────────────────────────────────────────────────────────────
do $guardia$
declare
  v_otra text;
begin
  if to_regprocedure('fn_horario_base_del_dia(uuid,date)') is null then
    raise exception '0662 · falta la 0650 (fn_horario_base_del_dia). No se cambió nada.';
  end if;
  -- Ni la de la 0592 ni esta misma repegada: alguien la cambió después y esto la revertiría.
  select string_agg(e.nombre, ', ') into v_otra
    from (values ('fn_turno_cambio_candidatas_de',   '206ec37fe0afbfe49919e471740e3108'),
                 ('fn_turno_cambio_candidatas',      '242541b29d9239f4b6006a1a3d2fd27a'),
                 ('fn_turno_cambio_crear_interno',   '7fbe8adf555c0a5e38969bd6ff1e3ce9'),
                 ('fn_turno_cambio_aplicar_interno', '0a48d707600df7f11925685e8e274e31')) e(nombre, partida)
   where not exists (select 1 from pg_proc p
                      where p.pronamespace = 'public'::regnamespace and p.proname = e.nombre
                        and (md5(p.prosrc) = e.partida or position('CAMBIO 0662' in p.prosrc) > 0));
  if v_otra is not null then
    raise exception '0662 · en esta base hay otra versión de: %. No se cambió nada: compárala antes de pegar.', v_otra;
  end if;
end
$guardia$;

-- ── 1 · Qué le toca a alguien un día ────────────────────────────────────────
-- Sin fila = ni turno ni horario. `trabaja` en false = descansa.
create or replace function fn_turno_que_rige(p_persona_id uuid, p_fecha date)
returns table (trabaja boolean, entrada time, salida time, de_donde text)
language sql
stable
security definer
set search_path = public
as $$
  select case when t.id is not null then not t.es_descanso else b.entrada is not null end,
         case when t.id is null then b.entrada when not t.es_descanso then t.hora_entrada end,
         case when t.id is null then b.salida  when not t.es_descanso then coalesce(t.hora_salida, b.salida) end,
         case when t.id is not null then 'turno' else 'horario' end
    from (values (p_persona_id, p_fecha)) q(persona_id, fecha)
    left join turnos t on t.persona_id = q.persona_id and t.fecha = q.fecha
    left join lateral (select true as hay, x.entrada, x.salida
                         from fn_horario_base_del_dia(q.persona_id, q.fecha) x) b on true
   where t.id is not null or b.hay;
$$;

comment on function fn_turno_que_rige(uuid, date) is
  'Qué le toca a una persona un día: su turno de ese día y, si no hay, su horario base. Sin fila = no tiene ninguno. '
  'La cascada de lib/admin/jornada-esperada.ts. Interna. 0662.';

-- ── 2 · El mismo turno, si se puede cambiar ─────────────────────────────────
create or replace function fn_turno_cambiable(p_persona_id uuid, p_fecha date)
returns table (entrada time, salida time)
language sql
stable
security definer
set search_path = public
as $$
  select r.entrada, r.salida
    from fn_turno_que_rige(p_persona_id, p_fecha) r
   where r.trabaja and r.entrada is not null and r.salida is not null
     -- Un feriado sin turno puesto no está confirmado: ver el encabezado.
     and (r.de_donde = 'turno' or not exists (select 1 from feriados f where f.fecha = p_fecha))
     and not exists (select 1 from ausencias a
                      where a.persona_id = p_persona_id and a.anulada_at is null
                        and p_fecha between a.fecha_inicio and a.fecha_fin);
$$;

comment on function fn_turno_cambiable(uuid, date) is
  'El turno de una persona ese día, solo si se puede cambiar con una compañera: trabaja, tiene entrada y salida, no está ausente y, '
  'si es feriado, tiene el turno puesto. Interna. 0662.';

revoke all on function fn_turno_que_rige(uuid, date) from public, anon, authenticated;
revoke all on function fn_turno_cambiable(uuid, date) from public, anon, authenticated;

-- ── 3 · Con quién se puede ──────────────────────────────────────────────────
create or replace function fn_turno_cambio_candidatas_de(p_fecha date, p_persona_id uuid)
returns table (persona_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  -- CAMBIO 0662: el turno de cada una sale de fn_turno_cambiable (turno del día u horario base), no solo de `turnos`.
  select p.id
    from personas me
    cross join lateral fn_turno_cambiable(me.id, p_fecha) tm
    join personas p on p.sede_base_id = me.sede_base_id and p.id <> me.id and p.estado = 'activo'
                   and coalesce(p.cuenta_de_servicio, false) = false
    cross join lateral fn_turno_cambiable(p.id, p_fecha) t
   where me.id = p_persona_id and me.estado = 'activo'
     and t.salida - t.entrada = tm.salida - tm.entrada
     and (t.entrada, t.salida) is distinct from (tm.entrada, tm.salida)
     and not exists (select 1 from turno_cambios c
                      where c.fecha = p_fecha and c.estado in ('propuesto', 'aceptado')
                        and p.id in (c.solicitante_id, c.companera_id));
$$;

create or replace function fn_turno_cambio_candidatas(p_fecha date, p_persona_id uuid default null)
returns table (persona_id uuid, nombre text, hora_entrada time, hora_salida time)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_quien uuid := coalesce(p_persona_id, fn_persona_actual_id());
begin
  if v_quien is null then
    raise exception 'No autorizado.';
  end if;
  if p_persona_id is not null and p_persona_id is distinct from fn_persona_actual_id()
     and fn_puede_resolver_disponibilidad(p_persona_id) is not true then
    raise exception 'No autorizado.';
  end if;
  -- La regla vive en fn_turno_cambio_candidatas_de, la misma que usan las puertas.
  -- CAMBIO 0662: sus horas salen de fn_turno_cambiable.
  return query
    select p.id, trim(p.nombres || ' ' || coalesce(p.apellidos, '')), t.entrada, t.salida
      from fn_turno_cambio_candidatas_de(p_fecha, v_quien) c
      join personas p on p.id = c.persona_id
      cross join lateral fn_turno_cambiable(p.id, p_fecha) t
     order by t.entrada, p.nombres, p.id;
end;
$$;

-- ── 4 · Proponer: la foto de los dos turnos ─────────────────────────────────
create or replace function fn_turno_cambio_crear_interno(
  p_fecha date, p_solicitante uuid, p_companera uuid, p_propuesto_por uuid, p_pedido uuid, p_comentario text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ts record;
  v_tc record;
  v_id uuid;
begin
  if p_fecha is null or p_fecha < fn_hoy_lima() then
    raise exception 'Ese día ya pasó.';
  end if;
  if p_fecha > fn_hoy_lima() + 21 then
    raise exception 'Solo se cambian turnos de las próximas tres semanas.';
  end if;
  if p_companera is null or p_companera = p_solicitante then
    raise exception 'Elige con qué compañera cambiarlo.';
  end if;
  if not exists (select 1 from fn_turno_cambio_candidatas_de(p_fecha, p_solicitante) c where c.persona_id = p_companera) then
    raise exception 'Con esa compañera no se puede: tiene que ser de tu sede y trabajar ese día un turno distinto del mismo largo.';
  end if;
  if fn_fecha_en_periodo_pagado(p_fecha, p_solicitante) or fn_fecha_en_periodo_pagado(p_fecha, p_companera) then
    raise exception 'Ese día cae en un periodo ya pagado.';
  end if;
  if exists (select 1 from turno_cambios where fecha = p_fecha and estado in ('propuesto', 'aceptado')
               and p_solicitante in (solicitante_id, companera_id)) then
    raise exception 'Ya hay un cambio de turno pendiente para ese día.';
  end if;

  -- CAMBIO 0662: la foto es del turno que rige, que puede salir del horario base.
  select * into v_ts from fn_turno_cambiable(p_solicitante, p_fecha);
  select * into v_tc from fn_turno_cambiable(p_companera, p_fecha);

  insert into turno_cambios (fecha, solicitante_id, companera_id, propuesto_por, pedido_id,
                             sol_entrada, sol_salida, comp_entrada, comp_salida, comentario)
  values (p_fecha, p_solicitante, p_companera, p_propuesto_por, p_pedido,
          v_ts.entrada, v_ts.salida, v_tc.entrada, v_tc.salida,
          nullif(trim(p_comentario), ''))
  returning id into v_id;
  return v_id;
end;
$$;

-- ── 5 · Aplicar: los dos o ninguno ──────────────────────────────────────────
create or replace function fn_turno_cambio_aplicar_interno(p_id uuid, p_firma uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c  turno_cambios%rowtype;
  v_ts record;
  v_tc record;
  v_motivo text;
  r    record;
begin
  select * into v_c from turno_cambios where id = p_id for update;
  if v_c.fecha < fn_hoy_lima() then
    raise exception 'Ese día ya pasó: el cambio ya no se puede aplicar.';
  end if;
  if fn_fecha_en_periodo_pagado(v_c.fecha, v_c.solicitante_id) or fn_fecha_en_periodo_pagado(v_c.fecha, v_c.companera_id) then
    raise exception 'Ese día cae en un periodo ya pagado.';
  end if;

  -- CAMBIO 0662: sin fila en `turnos` no hay qué bloquear, así que se toma el candado del horario de cada una, el mismo de
  -- fn_set_horario_en_fechas (0650) y en el mismo orden que la 0655: dos guardados a la vez se esperan, no se traban.
  for r in select x.id from (values (v_c.solicitante_id), (v_c.companera_id)) x(id) order by 1 loop
    perform pg_advisory_xact_lock(hashtext('horario_semanal:' || r.id::text));
  end loop;
  perform 1 from turnos t
    where t.fecha = v_c.fecha and t.persona_id in (v_c.solicitante_id, v_c.companera_id)
    order by t.persona_id for update;

  select * into v_ts from fn_turno_cambiable(v_c.solicitante_id, v_c.fecha);
  select * into v_tc from fn_turno_cambiable(v_c.companera_id, v_c.fecha);
  if v_ts.entrada is null or v_tc.entrada is null
     or (v_ts.entrada, v_ts.salida) is distinct from (v_c.sol_entrada, v_c.sol_salida)
     or (v_tc.entrada, v_tc.salida) is distinct from (v_c.comp_entrada, v_c.comp_salida) then
    raise exception 'Uno de los dos turnos cambió desde que se propuso el cambio. Hay que proponerlo de nuevo.';
  end if;

  -- CAMBIO 0662: si ese día salía del horario base, aquí nace su turno. El horario base no se toca.
  insert into turnos (persona_id, fecha, hora_entrada, hora_salida, es_descanso, origen, created_at, creado_por)
  values (v_c.solicitante_id, v_c.fecha, v_c.comp_entrada, v_c.comp_salida, false, 'panel', now(), p_firma),
         (v_c.companera_id,   v_c.fecha, v_c.sol_entrada,  v_c.sol_salida,  false, 'panel', now(), p_firma)
  on conflict (persona_id, fecha) do update
     set hora_entrada = excluded.hora_entrada, hora_salida = excluded.hora_salida, es_descanso = false,
         origen = excluded.origen, created_at = excluded.created_at, creado_por = excluded.creado_por;

  -- Empieza con «Turno del DD/MM/YYYY»: el historial saca el día de ahí (0587).
  v_motivo := 'Turno del ' || to_char(v_c.fecha, 'DD/MM/YYYY')
           || ' cambiado con una compañera: lo pidieron, la compañera aceptó y lo aprobó su líder o DO. '
           || 'Las dos trabajan las mismas horas ese día.';
  insert into correcciones_auditoria (marcaje_id, persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
  values
    (null, v_c.solicitante_id, 'turnos.horario', fn_turno_texto(false, v_c.sol_entrada, v_c.sol_salida),
     fn_turno_texto(false, v_c.comp_entrada, v_c.comp_salida), p_firma, v_motivo),
    (null, v_c.companera_id, 'turnos.horario', fn_turno_texto(false, v_c.comp_entrada, v_c.comp_salida),
     fn_turno_texto(false, v_c.sol_entrada, v_c.sol_salida), p_firma, v_motivo);

  perform fn_recalcular_jornada(v_c.solicitante_id, v_c.fecha);
  perform fn_recalcular_jornada(v_c.companera_id, v_c.fecha);

  update turno_cambios set estado = 'aprobado',
         resuelto_por = coalesce(resuelto_por, p_firma), resuelto_at = coalesce(resuelto_at, now())
   where id = p_id;

  -- Si salió de «Este día no me calza», ese pedido queda resuelto con la resolución reservada en la 0587.
  if v_c.pedido_id is not null then
    update turno_pedidos
       set estado = 'resuelto', resolucion = 'cambio_companera', resuelto_por = p_firma, resuelto_at = now(),
           respuesta = coalesce(respuesta, 'Te lo cambiamos con una compañera: mira tu turno nuevo en «Mis turnos».')
     where id = v_c.pedido_id and estado = 'abierto';
  end if;
end;
$$;

-- ── 6 · El horario del equipo ───────────────────────────────────────────────
-- Una fila por persona y día, de la sede de quien pregunta. `estado`: 'turno', 'descanso', 'vacaciones',
-- 'motivo_personal' o 'sin_horario'. `se_puede_cambiar`: quien pregunta puede proponerle ese día un cambio.
create or replace function fn_horario_del_equipo(p_lunes date)
returns table (persona_id uuid, nombres text, apellidos text, es_lider boolean, soy_yo boolean,
               fecha date, estado text, entrada time, salida time, se_puede_cambiar boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_hoy  date := fn_hoy_lima();
  v_este date := v_hoy - (extract(isodow from v_hoy)::int - 1);
  v_yo   personas;
begin
  select * into v_yo from personas p where p.id = fn_persona_actual_id() and p.estado = 'activo';
  if v_yo.id is null then
    raise exception 'No autorizado.';
  end if;
  if p_lunes is null or extract(isodow from p_lunes) <> 1 then
    raise exception 'El horario del equipo se ve por semana, desde su lunes.';
  end if;
  if p_lunes < v_este or p_lunes > v_este + 28 then
    raise exception 'El horario del equipo se ve de esta semana a las cuatro siguientes.';
  end if;

  return query
  with dias as (
    select p_lunes + n as f from generate_series(0, 6) n
  ), equipo as (
    select p.id, p.nombres as nom, p.apellidos as ape, p.rol = 'supervisor_sede' as lider
      from personas p
     where p.sede_base_id = v_yo.sede_base_id and p.estado = 'activo' and coalesce(p.cuenta_de_servicio, false) = false
  ), celdas as (
    select e.*, d.f, a.tipo as ausencia, r.trabaja, r.entrada as ent, r.salida as sal
      from equipo e
      cross join dias d
      left join lateral fn_turno_que_rige(e.id, d.f) r on true
      left join ausencias a on a.persona_id = e.id and a.anulada_at is null and d.f between a.fecha_inicio and a.fecha_fin
  ), con_horario as (
    -- Quien no tiene ni turno ni horario en toda la semana no sale: no hay nada que mostrar de ella.
    select c.id from celdas c group by c.id having bool_or(c.trabaja is not null)
  ), cambiables as (
    select d.f, k.persona_id as pid
      from dias d
      cross join lateral fn_turno_cambio_candidatas_de(d.f, v_yo.id) k
     where d.f between v_hoy and v_hoy + 21
       and not exists (select 1 from turno_cambios tc
                        where tc.fecha = d.f and tc.estado in ('propuesto', 'aceptado')
                          and v_yo.id in (tc.solicitante_id, tc.companera_id))
  )
  select c.id, c.nom, coalesce(c.ape, ''), c.lider, c.id = v_yo.id, c.f,
         case when c.ausencia = 'vacaciones' then 'vacaciones'
              when c.ausencia is not null    then 'motivo_personal'
              when c.trabaja                 then 'turno'
              when c.trabaja is not null     then 'descanso'
              else 'sin_horario' end,
         case when c.ausencia is null then c.ent end,
         case when c.ausencia is null then c.sal end,
         k.pid is not null
    from celdas c
    join con_horario h on h.id = c.id
    left join cambiables k on k.f = c.f and k.pid = c.id
   order by c.id = v_yo.id desc, c.lider desc, c.nom, c.id, c.f;
end;
$$;

comment on function fn_horario_del_equipo(date) is
  'El horario de una semana de todo el equipo de la sede de quien pregunta (esta semana o una de las cuatro siguientes). No dice el vínculo de nadie '
  'ni por qué falta: lo que no son vacaciones sale como motivo_personal. 0662.';

revoke all on function fn_turno_cambio_crear_interno(date, uuid, uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function fn_turno_cambio_candidatas_de(date, uuid) from public, anon, authenticated;
revoke all on function fn_turno_cambio_aplicar_interno(uuid, uuid) from public, anon, authenticated;
revoke all on function fn_turno_cambio_candidatas(date, uuid) from public, anon;
grant execute on function fn_turno_cambio_candidatas(date, uuid) to authenticated;
revoke all on function fn_horario_del_equipo(date) from public, anon;
grant execute on function fn_horario_del_equipo(date) to authenticated;

-- ── 7 · Registro y comprobación ─────────────────────────────────────────────
insert into migraciones_aplicadas (numero, nombre) values (662, 'el_equipo_ve_el_horario_de_todas')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

select
  has_function_privilege('authenticated', 'fn_horario_del_equipo(date)', 'EXECUTE')                    as el_equipo_lo_ve,
  not has_function_privilege('anon', 'fn_horario_del_equipo(date)', 'EXECUTE')                          as sin_cuenta_no,
  not has_function_privilege('authenticated', 'fn_turno_que_rige(uuid,date)', 'EXECUTE')                as la_regla_es_interna,
  not has_function_privilege('authenticated', 'fn_turno_cambio_aplicar_interno(uuid,uuid)', 'EXECUTE')  as aplicar_es_interno,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 662)                      as registro;
