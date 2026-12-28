-- ============================================================================
-- 0650 — Un horario nuevo cambia también los días que ya estaban puestos
-- ============================================================================
--
-- QUÉ PROMETE
--   Que «De aquí en adelante», en Horarios, haga lo que dice, y que además se
--   pueda cambiar el horario de una fecha a otra. Dos funciones nuevas:
--
--   · fn_horario_en_fechas_plan — de solo lectura. Dice, día por día, qué
--     cambiaría y qué se queda como está. Es lo que la ventana muestra ANTES de
--     guardar.
--   · fn_set_horario_en_fechas — la que guarda, todo o nada. No decide nada por
--     su cuenta: recorre lo que dijo el plan. Así lo que se mostró es lo que se
--     hace (el mismo criterio de la 0447).
--
-- QUÉ PASABA (reproducido en local el 2026-12-28, con datos inventados)
--   1. «De aquí en adelante» cambiaba el horario base y retiraba el turno
--      puntual SOLO del día abierto. El turno del día manda sobre el horario
--      base, así que un lunes siguiente que ya tenía turno —porque se publicó o
--      se copió la semana— seguía con la hora vieja, y nadie lo decía. De esa
--      hora salen las tardanzas.
--   2. fn_set_horario_semanal borra los tramos que empiezan después de la fecha.
--      Con el horario de enero ya cargado, cambiar un lunes de diciembre «de aquí
--      en adelante» borraba enero entero y dejaba el de diciembre.
--   3. No había cómo decir «del 4 al 30 de enero»: había que hacerlo día por día.
--
-- CÓMO FUNCIONA
--   · Sin `p_hasta` (de aquí en adelante): cambia esos días de la semana en el
--     horario base, en CADA tramo que rige desde `p_desde`, y retira los turnos
--     puntuales de esos días que dicen otra cosa.
--   · Sin horas y sin `p_hasta`: esos días salen de su horario (descansa). Es lo que
--     necesita «Hacer permanente» cuando el turno era un descanso.
--   · Con `p_hasta`: pone el turno puntual de cada día del rango. El horario base
--     no se toca, y al terminar el rango vuelve a mandar solo.
--   · `p_refrigerio` es el interruptor «Almuerza en su turno» (0649), para todos
--     los días elegidos: 0 = no almuerza; si no, cada día conserva los minutos que
--     ya tenía y los elegidos van donde no había. null = nada de eso cambia. Es lo
--     único de aquí que llega al pago, y solo al de quien tiene jornada pactada:
--     fn_horas_programadas_dia descuenta esos minutos.
--
-- LO QUE SE QUEDA COMO ESTÁ, Y SE DICE
--   · Un descanso ya puesto. Quitarlo la dejaría esperada un día que alguien le
--     dio libre: es una falta inventada, el peor error de este sistema. Al
--     publicar una semana el día libre queda así, de modo que cambiar de día de
--     descanso a alguien sí hace falta: para eso está `p_descansos`, que la
--     ventana ofrece solo cuando hay descansos de por medio, y apagado. Aun así,
--     un descanso que cae en feriado se queda.
--   · Un feriado sin turno. fn_faltas no cuenta falta en un feriado que nadie le
--     asignó; ponerle turno en bloque se la contaría. Si sí trabaja, se pone ese
--     día a mano.
--   · Un feriado que YA tiene turno conserva su turno, con la hora nueva: alguien
--     decidió que ese día se trabaja.
--   La única excepción es `p_dia_abierto`, el día que la líder abrió y al que le
--   escribió las horas: ese sí cambia, sea descanso o feriado.
--
-- QUÉ ASUME
--   · Que escribir siempre pasa por las puertas que ya existen
--     (fn_set_horario_semanal, fn_set_turno, fn_quitar_turno y
--     fn_set_almuerzo_del_dia, la de la 0649). De ahí salen el
--     permiso, el candado de periodo pagado, el rastro en correcciones_auditoria
--     y el recálculo de la jornada. Aquí no se escribe ninguna tabla directo.
--   · Que un horario no se cambia hacia atrás (0444): `p_desde` es hoy o después.
--     Para lo que ya pasó está fn_corregir_horario_retroactivo (0447).
--   · Si entre dos tramos hay días sin horario, el primero se estira hasta el
--     segundo: es lo que hace fn_set_horario_semanal, que no sabe de huecos.
--
-- DESCARTÉ
--   · Hacerlo desde la pantalla, llamando a las funciones de siempre una por una:
--     si una falla a la mitad, quedan unos días con la hora nueva y otros no.
--   · Guardar el rango como un tramo del horario base con fecha de fin: el
--     horario base es el que leen los contratos, y unas semanas distintas no son
--     lo pactado.
--   · Reescribir fn_set_horario_semanal para que respete los tramos que vienen:
--     la usa también Horario base, que sí reemplaza todo (y ahora lo avisa).
--     «Hacer permanente», que cambiaba un solo día por esa puerta y borraba igual
--     lo que venía, pasa a usar esta.
--
-- SE ROMPE SI
--   · Alguien cambia en fn_recalcular_jornada quién manda (turno → horario base) y
--     no aquí ni en apps/web/lib/admin/jornada-esperada.ts.
--
-- CÓMO SE REVIERTE
--   drop function if exists fn_set_horario_en_fechas(uuid, int[], time, time, date, date, date, boolean, int);
--   drop function if exists fn_horario_en_fechas_plan(uuid, int[], time, time, date, date, date, boolean, int);
--   drop function if exists fn_horario_base_del_dia(uuid, date);
--   drop function if exists fn_refrigerio_elegido(int, int);
--   delete from migraciones_aplicadas where numero = 650;
--   (Antes hay que volver la pantalla a su versión anterior: la nueva las llama.)
--
-- CÓMO SE COMPRUEBA
--   La consulta del final devuelve una fila con todo en true.
--
-- No reescribe ninguna función existente: no lleva md5 de partida. No crea ni
-- altera tablas y no toca ninguna fila al pegarla: se pega entera, a cualquier hora.
-- ============================================================================

do $guardia$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'almuerzos_planificados' and column_name = 'minutos') then
    raise exception 'Falta la 0649 (un turno puede no llevar almuerzo): esta migración no entra sin ella.';
  end if;
end
$guardia$;

-- ── 1 · Dos preguntas chicas, para no escribirlas dos veces ──────────────────
-- Internas: nadie las llama desde la pantalla.

-- Lo que dice su horario base ese día, sin mirar turnos. El refrigerio, como lo lee fn_horas_programadas_dia (0641, 0649).
create or replace function fn_horario_base_del_dia(p_persona_id uuid, p_fecha date)
returns table (entrada time, salida time, refrigerio int)
language sql
stable
security definer
set search_path = public
as $$
  select case when h.horario_por_dia is not null then nullif(h.d ->> 'e', '')::time
              when h.dow = any (h.dias_laborables) then h.hora_entrada end,
         case when h.horario_por_dia is not null then nullif(h.d ->> 's', '')::time
              when h.dow = any (h.dias_laborables) then h.hora_salida end,
         coalesce(nullif(h.d ->> 'r', '')::int, h.almuerzo_min_minutos, 0)
    from (select ha.*, extract(dow from p_fecha)::int as dow, ha.horario_por_dia -> extract(dow from p_fecha)::int::text as d
            from horarios_asignados ha
           where ha.persona_id = p_persona_id and ha.vigente_desde <= p_fecha and (ha.vigente_hasta is null or ha.vigente_hasta >= p_fecha)
           order by ha.vigente_desde desc
           limit 1) h;
$$;

comment on function fn_horario_base_del_dia(uuid, date) is
  'Entrada, salida y refrigerio del horario base de una persona un día, sin mirar turnos. Sin fila = no hay horario. Interna. 0650.';

-- Cuánto almuerza un día si se elige `p_elegido`: 0 = no almuerza; si no, lo que ese día ya tenía, y lo elegido solo donde no había.
create or replace function fn_refrigerio_elegido(p_elegido int, p_del_horario int)
returns int
language sql
immutable
set search_path = public
as $$
  select case when p_elegido is null then p_del_horario
              when p_elegido = 0 then 0
              when coalesce(p_del_horario, 0) > 0 then p_del_horario
              else p_elegido end;
$$;

comment on function fn_refrigerio_elegido(int, int) is
  'Los minutos de almuerzo de un día al cambiar varios a la vez: 0 si no almuerza; si almuerza, los que ya decía su horario y, si no decía, los elegidos. Interna. 0650.';

revoke all on function fn_horario_base_del_dia(uuid, date) from public, anon, authenticated;
revoke all on function fn_refrigerio_elegido(int, int) from public, anon, authenticated;

-- ── 2 · El plan: qué cambia y qué se queda, sin guardar nada ─────────────────
-- `que` es uno de estos:
--   'horario'  el tramo del horario base que empieza a regir ese día cambia
--   'cambia'   ese día queda con el turno nuevo
--   'libera'   se retira su turno puntual: ese día pasa a mandar el horario base
--   'descanso' tiene un descanso ya puesto: se queda (salvo con p_descansos)
--   'feriado'  es feriado y no tiene turno: se queda
--   'igual'    ya tiene esas horas (y ese almuerzo)
-- `minutos`: lo que queda anotado de su almuerzo ese día (0649); null = lo dice su horario.
create or replace function fn_horario_en_fechas_plan(
  p_persona_id  uuid,
  p_dias        int[],
  p_entrada     time,
  p_salida      time,
  p_desde       date,
  p_hasta       date default null,
  p_dia_abierto date default null,
  p_descansos   boolean default false,
  p_refrigerio  int default null
)
returns table (dia date, que text, antes text, minutos int)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_pagado date;
begin
  perform fn_verificar_corrector(p_persona_id); -- valida permiso o lanza excepción

  if p_dias is null or cardinality(p_dias) = 0 or exists (select 1 from unnest(p_dias) x where x is null or x not between 0 and 6) then
    raise exception 'Elige al menos un día de la semana.';
  end if;
  -- Sin horas y sin fecha final: esos días dejan de trabajarse. Entre fechas no se ofrece: para unos días está «Descanso».
  if (p_entrada is null) <> (p_salida is null) or (p_entrada is null and p_hasta is not null) then
    raise exception 'Pon la hora de entrada y la de salida.';
  end if;
  if p_salida <= p_entrada then
    raise exception 'La salida va después de la entrada.';
  end if;
  if p_refrigerio is not null and p_refrigerio <> 0 and p_refrigerio not between 45 and 120 then
    raise exception 'El almuerzo dura entre 45 y 120 minutos, o 0 si esos días no almuerza.';
  end if;
  if p_desde is null then
    raise exception 'Elige desde qué fecha.';
  end if;
  if p_desde < fn_hoy_lima() then
    raise exception 'El % ya pasó. Un horario nuevo empieza hoy o después; para corregir días que ya pasaron está «Corregir días ya trabajados», en Horario base.',
      to_char(p_desde, 'DD/MM/YYYY');
  end if;
  if p_hasta < p_desde then
    raise exception 'La fecha final va después de la inicial.';
  end if;
  if p_hasta > p_desde + 366 then
    raise exception 'Elige un máximo de un año.';
  end if;

  -- El candado de siempre, dicho antes de armar nada y con la fecha desde la que sí se puede. Las puertas lo vuelven a comprobar al
  -- escribir. Un cambio sin fin toca todo periodo pagado que termine desde `p_desde`; uno con fin, solo si uno de sus días cae adentro.
  select max(pp.fecha_fin) into v_pagado
    from periodos_planilla pp
   where pp.fecha_fin >= p_desde
     and (p_hasta is null
          or exists (select 1 from generate_series(greatest(pp.fecha_ini, p_desde)::timestamp, least(pp.fecha_fin, p_hasta)::timestamp, interval '1 day') g
                      where extract(dow from g)::int = any (p_dias)))
     and fn_fecha_en_periodo_pagado(pp.fecha_fin, p_persona_id);
  if v_pagado is not null then
    raise exception 'La planilla que llega hasta el % ya está pagada. Elige una fecha desde el %.',
      to_char(v_pagado, 'DD/MM/YYYY'), to_char(v_pagado + 1, 'DD/MM/YYYY');
  end if;

  -- Quitarle esos días no puede dejar ninguno de sus horarios vacío: fn_set_horario_semanal lo rechaza, y aquí se dice antes.
  if p_entrada is null and (
       not exists (select 1 from horarios_asignados h where h.persona_id = p_persona_id and h.vigente_desde <= p_desde and (h.vigente_hasta is null or h.vigente_hasta >= p_desde))
       or exists (select 1 from horarios_asignados h
                   where h.persona_id = p_persona_id and (h.vigente_hasta is null or h.vigente_hasta >= p_desde)
                     and not exists (select 1 from generate_series(0, 6) d
                                      where d <> all (p_dias)
                                        and case when h.horario_por_dia is not null then coalesce(h.horario_por_dia -> d::text ->> 'e', '') <> ''
                                                 else d = any (h.dias_laborables) end))) then
    raise exception 'Se quedaría sin ningún día de trabajo. Cambia su horario completo en «Horario base».';
  end if;

  if p_hasta is null then
    return query
      select greatest(h.vigente_desde, p_desde), 'horario'::text, null::text, null::int
        from horarios_asignados h
       where h.persona_id = p_persona_id and (h.vigente_hasta is null or h.vigente_hasta >= p_desde)
      union
      select p_desde, 'horario'::text, null::text, null::int -- también si hoy no hay ninguno que cubra esa fecha
       order by 1;
    return query
      select t.fecha,
             case when p_entrada is null then case when t.es_descanso then 'igual' else 'libera' end
                  when t.es_descanso and t.fecha is distinct from p_dia_abierto
                       and (p_descansos is not true or exists (select 1 from feriados f where f.fecha = t.fecha)) then 'descanso'
                  when not t.es_descanso and t.hora_entrada = p_entrada and t.hora_salida is not distinct from p_salida
                       and (p_refrigerio is null or a.minutos is null or a.minutos = fn_refrigerio_elegido(p_refrigerio, b.refrigerio)) then 'igual'
                  when not t.es_descanso and exists (select 1 from feriados f where f.fecha = t.fecha) then 'cambia'
                  else 'libera' end,
             fn_turno_texto(t.es_descanso, t.hora_entrada, t.hora_salida),
             null::int -- lo que se había decidido solo para ese día se borra: ahora lo dice su horario
        from turnos t
        left join almuerzos_planificados a on a.persona_id = t.persona_id and a.fecha = t.fecha
        left join lateral fn_horario_base_del_dia(p_persona_id, t.fecha) b on true
       where t.persona_id = p_persona_id and t.fecha >= p_desde and extract(dow from t.fecha)::int = any (p_dias)
       order by t.fecha;
    return;
  end if;

  if not exists (select 1 from generate_series(p_desde::timestamp, p_hasta::timestamp, interval '1 day') g where extract(dow from g)::int = any (p_dias)) then
    raise exception 'Entre esas dos fechas no cae ninguno de los días elegidos.';
  end if;

  -- Turno del día → horario base: la cascada de fn_recalcular_jornada. `refri` = cuánto almuerza hoy y cuánto almorzaría.
  return query
    select d.f,
           case when t.fecha is not null and t.es_descanso then case when d.f is not distinct from p_dia_abierto
                                                                       or (p_descansos and d.feriado is false) then 'cambia' else 'descanso' end
                when t.fecha is null and d.feriado then case when d.f is not distinct from p_dia_abierto then 'cambia' else 'feriado' end
                when (case when t.fecha is not null then t.hora_entrada else b.entrada end) = p_entrada
                     and (case when t.fecha is not null then t.hora_salida else b.salida end) is not distinct from p_salida
                     and (p_refrigerio is null or refri.hoy = refri.nuevo) then 'igual'
                else 'cambia' end,
           case when t.fecha is not null then fn_turno_texto(t.es_descanso, t.hora_entrada, t.hora_salida)
                else fn_turno_texto(false, b.entrada, b.salida) end,
           -- Lo que se anota para ese día: null si es lo mismo que dice su horario, para que lo siga el día que cambie (0649).
           case when p_refrigerio is null then a.minutos else nullif(refri.nuevo, coalesce(b.refrigerio, 0)) end
      from (select g::date as f, exists (select 1 from feriados f where f.fecha = g::date) as feriado
              from generate_series(p_desde::timestamp, p_hasta::timestamp, interval '1 day') g) d
      left join turnos t on t.persona_id = p_persona_id and t.fecha = d.f
      left join almuerzos_planificados a on a.persona_id = p_persona_id and a.fecha = d.f
      left join lateral fn_horario_base_del_dia(p_persona_id, d.f) b on true
      cross join lateral (select coalesce(a.minutos, b.refrigerio, 0) as hoy, fn_refrigerio_elegido(p_refrigerio, b.refrigerio) as nuevo) refri
     where extract(dow from d.f)::int = any (p_dias)
     order by d.f;
end;
$$;

comment on function fn_horario_en_fechas_plan(uuid, int[], time, time, date, date, date, boolean, int) is
  'Solo lectura: qué cambiaría, día por día, si esas horas rigieran en esos días de la semana desde una fecha (y hasta otra, si se da). '
  'Lo muestra la ventana de Horarios antes de guardar, y es lo que recorre fn_set_horario_en_fechas. 0650.';

revoke all on function fn_horario_en_fechas_plan(uuid, int[], time, time, date, date, date, boolean, int) from public, anon;
grant execute on function fn_horario_en_fechas_plan(uuid, int[], time, time, date, date, date, boolean, int) to authenticated;

-- ── 3 · La que guarda ────────────────────────────────────────────────────────
-- Devuelve cuántos días concretos cambió (sin contar el horario base).
create or replace function fn_set_horario_en_fechas(
  p_persona_id  uuid,
  p_dias        int[],
  p_entrada     time,
  p_salida      time,
  p_desde       date,
  p_hasta       date default null,
  p_dia_abierto date default null,
  p_descansos   boolean default false,
  p_refrigerio  int default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan    jsonb;
  v_tramos  jsonb;
  v_tramo   jsonb;
  v_horario jsonb;
  v_motivo  text;
  v_dia     int;
  r         record;
  v_n       integer := 0;
begin
  perform fn_verificar_corrector(p_persona_id);
  -- El mismo candado de fn_set_horario_semanal (0380): dos cambios seguidos a la misma persona van uno detrás del otro.
  perform pg_advisory_xact_lock(hashtext('horario_semanal:' || p_persona_id::text));

  -- El plan se lee ENTERO antes de escribir. Trae todas las validaciones: si algo no va, no se toca nada.
  select coalesce(jsonb_agg(jsonb_build_object('dia', p.dia, 'que', p.que, 'minutos', p.minutos) order by p.dia), '[]'::jsonb) into v_plan
    from fn_horario_en_fechas_plan(p_persona_id, p_dias, p_entrada, p_salida, p_desde, p_hasta, p_dia_abierto, p_descansos, p_refrigerio) p;

  if p_hasta is null then
    v_motivo := 'Horario de los '
      || (select string_agg((array['domingos','lunes','martes','miércoles','jueves','viernes','sábados'])[x + 1], ', ' order by (x + 6) % 7)
            from (select distinct unnest(p_dias) as x) q)
      || case when p_entrada is null then ' cambiado a descanso desde Horarios, vigente desde el ' else ' cambiado desde Horarios, vigente desde el ' end || to_char(p_desde, 'DD/MM/YYYY') || '.';

    -- El horario completo de cada tramo, leído antes de que la primera llamada borre los que vienen después.
    -- Un día que no dice su refrigerio lleva el del tramo, como lo lee fn_horas_programadas_dia: al reescribirlo hay que dejarlo dicho.
    select jsonb_agg(jsonb_build_object('desde', q.dia, 'horario', coalesce(
             case when h.horario_por_dia is not null
                  then (select jsonb_object_agg(e.key, case when nullif(e.value ->> 'r', '') is null and h.almuerzo_min_minutos > 0
                                                                       then e.value || jsonb_build_object('r', h.almuerzo_min_minutos) else e.value end)
                          from jsonb_each(h.horario_por_dia) e where coalesce(e.value ->> 'e', '') <> '')
                  else (select jsonb_object_agg(l.d::text, jsonb_build_object('e', to_char(h.hora_entrada, 'HH24:MI'), 's', to_char(h.hora_salida, 'HH24:MI'), 'r', h.almuerzo_min_minutos))
                          from unnest(h.dias_laborables) l(d)) end, '{}'::jsonb)) order by q.dia)
      into v_tramos
      from (select (x ->> 'dia')::date as dia from jsonb_array_elements(v_plan) x where x ->> 'que' = 'horario') q
      left join lateral (
        select * from horarios_asignados ha
         where ha.persona_id = p_persona_id and ha.vigente_desde <= q.dia and (ha.vigente_hasta is null or ha.vigente_hasta >= q.dia)
         order by ha.vigente_desde desc limit 1
      ) h on true;

    -- De la más antigua a la más nueva: cada llamada corta la anterior el día antes.
    for v_tramo in select x from jsonb_array_elements(v_tramos) x loop
      v_horario := v_tramo -> 'horario';
      foreach v_dia in array p_dias loop
        if p_entrada is null then
          v_horario := v_horario - v_dia::text;
          continue;
        end if;
        -- Lo que ese día ya decía de su refrigerio se conserva, salvo que se haya elegido otra cosa.
        v_horario := v_horario || jsonb_build_object(v_dia::text,
          coalesce(v_horario -> v_dia::text, '{}'::jsonb) || jsonb_build_object('e', to_char(p_entrada, 'HH24:MI'), 's', to_char(p_salida, 'HH24:MI'))
          || case when p_refrigerio is null then '{}'::jsonb
                  else jsonb_build_object('r', fn_refrigerio_elegido(p_refrigerio, nullif(v_horario -> v_dia::text ->> 'r', '')::int)) end);
      end loop;
      perform fn_set_horario_semanal(p_persona_id, (v_tramo ->> 'desde')::date, v_horario, v_motivo);
    end loop;
  end if;

  for r in
    select (x ->> 'dia')::date as dia, x ->> 'que' as que, (x ->> 'minutos')::int as minutos, a.desde, a.minutos as tenia
      from jsonb_array_elements(v_plan) x
      left join almuerzos_planificados a on a.persona_id = p_persona_id and a.fecha = (x ->> 'dia')::date
     where x ->> 'que' in ('cambia', 'libera')
     order by 1
  loop
    if r.que = 'cambia' then
      perform fn_set_turno(p_persona_id, r.dia, p_entrada, p_salida);
    else
      perform fn_quitar_turno(p_persona_id, r.dia);
    end if;
    -- Cuánto almuerza ese día, si cambia. La hora que tenía se queda, salvo que ya no almuerce.
    if r.minutos is distinct from r.tenia then
      perform fn_set_almuerzo_del_dia(p_persona_id, r.dia, case when r.minutos = 0 then null else r.desde end, r.minutos);
    end if;
    v_n := v_n + 1;
  end loop;

  return v_n;
end;
$$;

comment on function fn_set_horario_en_fechas(uuid, int[], time, time, date, date, date, boolean, int) is
  'Cambia, todo o nada, la hora de unos días de la semana: desde una fecha en adelante (horario base, en cada tramo que viene, y retira los '
  'turnos puntuales que decían otra cosa) o de una fecha a otra (turnos puntuales). Recorre fn_horario_en_fechas_plan y escribe solo por las '
  'puertas de siempre. 0650.';

revoke all on function fn_set_horario_en_fechas(uuid, int[], time, time, date, date, date, boolean, int) from public, anon;
grant execute on function fn_set_horario_en_fechas(uuid, int[], time, time, date, date, date, boolean, int) to authenticated;

-- ── 4 · Registro ─────────────────────────────────────────────────────────────
insert into migraciones_aplicadas (numero, nombre) values (650, 'un_horario_nuevo_cambia_tambien_los_dias_ya_puestos')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

select
  has_function_privilege('authenticated', 'fn_horario_en_fechas_plan(uuid,int[],time,time,date,date,date,boolean,int)', 'EXECUTE') as el_panel_ve_el_plan,
  has_function_privilege('authenticated', 'fn_set_horario_en_fechas(uuid,int[],time,time,date,date,date,boolean,int)', 'EXECUTE')  as el_panel_guarda,
  not has_function_privilege('anon', 'fn_set_horario_en_fechas(uuid,int[],time,time,date,date,date,boolean,int)', 'EXECUTE')       as anon_no,
  (select count(*) from pg_proc where proname in ('fn_horario_en_fechas_plan', 'fn_set_horario_en_fechas')) = 2         as una_sola_version_de_cada_una,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 650)                                      as registro;
