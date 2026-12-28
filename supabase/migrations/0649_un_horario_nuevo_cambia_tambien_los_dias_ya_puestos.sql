-- ============================================================================
-- 0649 — Un horario nuevo cambia también los días que ya estaban puestos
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
--   · Con `p_hasta`: pone el turno puntual de cada día del rango. El horario base
--     no se toca, y al terminar el rango vuelve a mandar solo.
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
--     (fn_set_horario_semanal, fn_set_turno, fn_quitar_turno). De ahí salen el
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
--     la usan también Horario base y «Hacer permanente», que sí reemplazan todo.
--
-- SE ROMPE SI
--   · Alguien cambia en fn_recalcular_jornada quién manda (turno → horario base) y
--     no aquí ni en apps/web/lib/admin/jornada-esperada.ts.
--
-- CÓMO SE REVIERTE
--   drop function if exists fn_set_horario_en_fechas(uuid, int[], time, time, date, date, date, boolean);
--   drop function if exists fn_horario_en_fechas_plan(uuid, int[], time, time, date, date, date, boolean);
--   delete from migraciones_aplicadas where numero = 649;
--   (Antes hay que volver la pantalla a su versión anterior: la nueva las llama.)
--
-- CÓMO SE COMPRUEBA
--   La consulta del final devuelve una fila con todo en true.
--
-- No reescribe ninguna función existente: no lleva md5 de partida. No crea ni
-- altera tablas y no toca ninguna fila al pegarla: se pega entera, a cualquier hora.
-- ============================================================================

-- ── 1 · El plan: qué cambia y qué se queda, sin guardar nada ─────────────────
-- `que` es uno de estos:
--   'horario'  el tramo del horario base que empieza a regir ese día cambia
--   'cambia'   ese día queda con el turno nuevo
--   'libera'   se retira su turno puntual: ese día pasa a mandar el horario base
--   'descanso' tiene un descanso ya puesto: se queda (salvo con p_descansos)
--   'feriado'  es feriado y no tiene turno: se queda
--   'igual'    ya tiene esas horas
create or replace function fn_horario_en_fechas_plan(
  p_persona_id  uuid,
  p_dias        int[],
  p_entrada     time,
  p_salida      time,
  p_desde       date,
  p_hasta       date default null,
  p_dia_abierto date default null,
  p_descansos   boolean default false
)
returns table (dia date, que text, antes text)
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
  if p_entrada is null or p_salida is null then
    raise exception 'Pon la hora de entrada y la de salida.';
  end if;
  if p_salida <= p_entrada then
    raise exception 'La salida va después de la entrada.';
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

  if p_hasta is null then
    return query
      select greatest(h.vigente_desde, p_desde), 'horario'::text, null::text
        from horarios_asignados h
       where h.persona_id = p_persona_id and (h.vigente_hasta is null or h.vigente_hasta >= p_desde)
      union
      select p_desde, 'horario'::text, null::text -- también si hoy no hay ninguno que cubra esa fecha
       order by 1;
    return query
      select t.fecha,
             case when t.es_descanso and t.fecha is distinct from p_dia_abierto
                       and (p_descansos is not true or exists (select 1 from feriados f where f.fecha = t.fecha)) then 'descanso'
                  when not t.es_descanso and t.hora_entrada = p_entrada and t.hora_salida is not distinct from p_salida then 'igual'
                  when not t.es_descanso and exists (select 1 from feriados f where f.fecha = t.fecha) then 'cambia'
                  else 'libera' end,
             fn_turno_texto(t.es_descanso, t.hora_entrada, t.hora_salida)
        from turnos t
       where t.persona_id = p_persona_id and t.fecha >= p_desde and extract(dow from t.fecha)::int = any (p_dias)
       order by t.fecha;
    return;
  end if;

  if not exists (select 1 from generate_series(p_desde::timestamp, p_hasta::timestamp, interval '1 day') g where extract(dow from g)::int = any (p_dias)) then
    raise exception 'Entre esas dos fechas no cae ninguno de los días elegidos.';
  end if;

  -- Turno del día → horario base por día → resumen de siempre: la cascada de fn_recalcular_jornada.
  return query
    select d.f,
           case when t.fecha is not null and t.es_descanso then case when d.f is not distinct from p_dia_abierto
                                                                       or (p_descansos and not exists (select 1 from feriados f where f.fecha = d.f)) then 'cambia' else 'descanso' end
                when t.fecha is not null then case when t.hora_entrada = p_entrada and t.hora_salida is not distinct from p_salida then 'igual' else 'cambia' end
                when exists (select 1 from feriados f where f.fecha = d.f) then case when d.f is not distinct from p_dia_abierto then 'cambia' else 'feriado' end
                when b.entrada = p_entrada and b.salida is not distinct from p_salida then 'igual'
                else 'cambia' end,
           case when t.fecha is not null then fn_turno_texto(t.es_descanso, t.hora_entrada, t.hora_salida)
                else fn_turno_texto(false, b.entrada, b.salida) end
      from (select g::date as f from generate_series(p_desde::timestamp, p_hasta::timestamp, interval '1 day') g) d
      left join turnos t on t.persona_id = p_persona_id and t.fecha = d.f
      left join lateral (
        select case when h.horario_por_dia is not null then nullif(h.horario_por_dia -> extract(dow from d.f)::int::text ->> 'e', '')::time
                    when extract(dow from d.f)::int = any (h.dias_laborables) then h.hora_entrada end as entrada,
               case when h.horario_por_dia is not null then nullif(h.horario_por_dia -> extract(dow from d.f)::int::text ->> 's', '')::time
                    when extract(dow from d.f)::int = any (h.dias_laborables) then h.hora_salida end as salida
          from horarios_asignados h
         where h.persona_id = p_persona_id and h.vigente_desde <= d.f and (h.vigente_hasta is null or h.vigente_hasta >= d.f)
         order by h.vigente_desde desc
         limit 1
      ) b on true
     where extract(dow from d.f)::int = any (p_dias)
     order by d.f;
end;
$$;

comment on function fn_horario_en_fechas_plan(uuid, int[], time, time, date, date, date, boolean) is
  'Solo lectura: qué cambiaría, día por día, si esas horas rigieran en esos días de la semana desde una fecha (y hasta otra, si se da). '
  'Lo muestra la ventana de Horarios antes de guardar, y es lo que recorre fn_set_horario_en_fechas. 0649.';

revoke all on function fn_horario_en_fechas_plan(uuid, int[], time, time, date, date, date, boolean) from public, anon;
grant execute on function fn_horario_en_fechas_plan(uuid, int[], time, time, date, date, date, boolean) to authenticated;

-- ── 2 · La que guarda ────────────────────────────────────────────────────────
-- Devuelve cuántos días concretos cambió (sin contar el horario base).
create or replace function fn_set_horario_en_fechas(
  p_persona_id  uuid,
  p_dias        int[],
  p_entrada     time,
  p_salida      time,
  p_desde       date,
  p_hasta       date default null,
  p_dia_abierto date default null,
  p_descansos   boolean default false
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
  select coalesce(jsonb_agg(jsonb_build_object('dia', p.dia, 'que', p.que) order by p.dia), '[]'::jsonb) into v_plan
    from fn_horario_en_fechas_plan(p_persona_id, p_dias, p_entrada, p_salida, p_desde, p_hasta, p_dia_abierto, p_descansos) p;

  if p_hasta is null then
    v_motivo := 'Horario de los '
      || (select string_agg((array['domingos','lunes','martes','miércoles','jueves','viernes','sábados'])[x + 1], ', ' order by (x + 6) % 7)
            from (select distinct unnest(p_dias) as x) q)
      || ' cambiado desde Horarios, vigente desde el ' || to_char(p_desde, 'DD/MM/YYYY') || '.';

    -- El horario completo de cada tramo, leído antes de que la primera llamada borre los que vienen después.
    select jsonb_agg(jsonb_build_object('desde', q.dia, 'horario', coalesce(
             case when h.horario_por_dia is not null
                  then (select jsonb_object_agg(e.key, e.value) from jsonb_each(h.horario_por_dia) e where coalesce(e.value ->> 'e', '') <> '')
                  else (select jsonb_object_agg(l.d::text, jsonb_build_object('e', to_char(h.hora_entrada, 'HH24:MI'), 's', to_char(h.hora_salida, 'HH24:MI')))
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
        -- Lo que ese día ya decía de su refrigerio se conserva: aquí solo se eligen la entrada y la salida.
        v_horario := v_horario || jsonb_build_object(v_dia::text,
          coalesce(v_horario -> v_dia::text, '{}'::jsonb) || jsonb_build_object('e', to_char(p_entrada, 'HH24:MI'), 's', to_char(p_salida, 'HH24:MI')));
      end loop;
      perform fn_set_horario_semanal(p_persona_id, (v_tramo ->> 'desde')::date, v_horario, v_motivo);
    end loop;
  end if;

  for r in select (x ->> 'dia')::date as dia, x ->> 'que' as que from jsonb_array_elements(v_plan) x order by 1 loop
    if r.que = 'cambia' then
      perform fn_set_turno(p_persona_id, r.dia, p_entrada, p_salida);
      v_n := v_n + 1;
    elsif r.que = 'libera' then
      perform fn_quitar_turno(p_persona_id, r.dia);
      v_n := v_n + 1;
    end if;
  end loop;

  return v_n;
end;
$$;

comment on function fn_set_horario_en_fechas(uuid, int[], time, time, date, date, date, boolean) is
  'Cambia, todo o nada, la hora de unos días de la semana: desde una fecha en adelante (horario base, en cada tramo que viene, y retira los '
  'turnos puntuales que decían otra cosa) o de una fecha a otra (turnos puntuales). Recorre fn_horario_en_fechas_plan y escribe solo por las '
  'puertas de siempre. 0649.';

revoke all on function fn_set_horario_en_fechas(uuid, int[], time, time, date, date, date, boolean) from public, anon;
grant execute on function fn_set_horario_en_fechas(uuid, int[], time, time, date, date, date, boolean) to authenticated;

-- ── 3 · Registro ─────────────────────────────────────────────────────────────
insert into migraciones_aplicadas (numero, nombre) values (649, 'un_horario_nuevo_cambia_tambien_los_dias_ya_puestos')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

select
  has_function_privilege('authenticated', 'fn_horario_en_fechas_plan(uuid,int[],time,time,date,date,date,boolean)', 'EXECUTE') as el_panel_ve_el_plan,
  has_function_privilege('authenticated', 'fn_set_horario_en_fechas(uuid,int[],time,time,date,date,date,boolean)', 'EXECUTE')  as el_panel_guarda,
  not has_function_privilege('anon', 'fn_set_horario_en_fechas(uuid,int[],time,time,date,date,date,boolean)', 'EXECUTE')       as anon_no,
  (select count(*) from pg_proc where proname in ('fn_horario_en_fechas_plan', 'fn_set_horario_en_fechas')) = 2         as una_sola_version_de_cada_una,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 649)                                      as registro;
