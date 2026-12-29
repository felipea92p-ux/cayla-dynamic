-- ============================================================================
-- 0655 — Los cambios de la semana se dejan fijos a varias personas
-- ============================================================================
--
-- QUÉ PROMETE
--   Que lo que se cambió arrastrando en Horarios (ADR 0010, punto 13) se pueda
--   guardar de tres maneras, para varias personas a la vez y todo o nada:
--     · solo esos días, como hasta hoy;
--     · fijo desde una fecha: pasa a ser su horario base;
--     · entre dos fechas: al terminar vuelve a mandar su horario base.
--   Y que en el mismo guardado se corrija el almuerzo de esos días.
--
--   · fn_cambios_de_semana_plan — de solo lectura. Dice, por persona y por día,
--     qué cambiaría y qué se queda como está. Es lo que se lee ANTES de guardar.
--   · fn_cambios_de_semana_guardar — la que guarda.
--   · fn_cambios_de_semana_grupos — interna: lee la lista y la comprueba.
--
-- POR QUÉ HACE FALTA
--   1. fn_set_horario_en_fechas (0650) va de una persona y una hora por vez. Desde
--      la pantalla, cambiar a cinco serían cinco o más llamadas sueltas: si la
--      tercera falla, dos ya quedaron con el horario nuevo y nadie sabe cuáles.
--   2. fn_publicar_semana (0586) no toca el almuerzo. A quien pasaba de un turno
--      largo a uno corto se le seguía descontando la hora de almuerzo, y había que
--      corregirlo abriendo día por día.
--
-- CÓMO FUNCIONA
--   No decide nada nuevo: junta los cambios por persona y por hora, y llama a las
--   puertas de siempre (fn_publicar_semana, fn_set_horario_en_fechas, fn_set_turno,
--   fn_quitar_turno, fn_set_descanso, fn_set_almuerzo_del_dia). De ahí salen el
--   permiso, el candado de periodo pagado, el rastro y el recálculo de la jornada.
--   Aquí no se escribe ninguna tabla directo.
--
-- LO QUE LA 0650 NO PODÍA, Y AQUÍ SÍ
--   · Varios días elegidos a mano. La 0650 respeta los descansos y feriados salvo
--     UN «día abierto». Aquí puede haber varios: todo lo que se eligió en la tabla
--     cambia, aunque sea descanso o feriado. En las otras semanas se siguen
--     respetando, y se dice cuáles; `p_descansos` los cambia también.
--   · Cambiar de día libre: trabajar el lunes y descansar el miércoles. Primero se
--     guardan los días de trabajo, para que su horario nunca quede vacío a la mitad.
--   · Un descanso entre dos fechas.
--
-- ESTO SÍ TOCA PLATA, PARA QUIEN TIENE JORNADA PACTADA (0641, 0642)
--   Las horas que le tocan un día salen de su turno, su horario y su almuerzo. Es
--   el mismo efecto que ya tienen «De aquí en adelante» y «Almuerza en su turno»;
--   lo nuevo es que alcanza a varias personas. Para las demás, el pago sale de lo
--   marcado y esto no mueve nada.
--
-- QUÉ ASUME
--   · La 0586, la 0649, la 0650 y la 0652 (el bloque 0 lo comprueba).
--   · Que los cambios son de UNA semana: así cada día de la semana sale una vez.
--   · Un cambio fijo empieza mañana o después: hoy ya se está marcando.
--
-- DECIDÍ
--   · A quien cobra por honorarios no se le deja un horario fijo: no tiene jornada
--     que cumplir, y un horario base se la inventaría. Sí si ya tiene programado su
--     pase a planilla (0639). Entre fechas y por esos días, sí se puede.
--   · Un feriado elegido a mano lleva su turno puesto, también en un cambio fijo:
--     con el horario base solo, nadie la espera ese día (0650).
--   · Si un error es de una persona, lleva su nombre: entre doce, «esa fecha ya
--     está pagada» no dice a quién sacar.
--
-- DESCARTÉ
--   · Reescribir fn_set_horario_en_fechas para que reciba varias personas: la usan
--     la ventana del día y «Hacer permanente», y una función que mueve tardanzas no
--     se reescribe para ahorrarse una capa.
--   · Agregarle el almuerzo a fn_publicar_semana: también la usan la propuesta y el
--     borrador, que no lo deciden.
--
-- SE ROMPE SI
--   · Cambia lo que contesta fn_horario_en_fechas_plan (sus `que`) y no aquí: el
--     plan de esta migración es el suyo, con los días elegidos a mano corregidos.
--     Lo vigila la prueba 539, que compara el plan con lo que de verdad se guardó.
--
-- CÓMO SE REVIERTE
--   drop function if exists fn_cambios_de_semana_guardar(uuid, date, jsonb, date, date, boolean);
--   drop function if exists fn_cambios_de_semana_plan(jsonb, date, date, boolean);
--   drop function if exists fn_cambios_de_semana_grupos(jsonb);
--   delete from modulos_panel_recursos where recurso in ('rpc/fn_cambios_de_semana_plan', 'rpc/fn_cambios_de_semana_guardar');
--   delete from migraciones_aplicadas where numero = 655;
--   (Antes hay que volver la pantalla a su versión anterior: la nueva las llama.)
--
-- CÓMO SE COMPRUEBA
--   La consulta del final devuelve una fila con todo en true.
--
-- No reescribe ninguna función existente: no lleva md5 de partida. No crea ni
-- altera tablas. Al pegarla solo agrega dos filas a modulos_panel_recursos: se pega
-- entera, a cualquier hora.
-- ============================================================================

-- ── 0 · Lo que tiene que estar antes ─────────────────────────────────────────
do $guardia$
begin
  if to_regprocedure('public.fn_set_horario_en_fechas(uuid,int[],time,time,date,date,date,boolean,int)') is null
     or to_regprocedure('public.fn_horario_en_fechas_plan(uuid,int[],time,time,date,date,date,boolean,int)') is null then
    raise exception '0655 · PARA. Falta la 0650 (un horario nuevo cambia también los días ya puestos). No se aplicó nada.';
  end if;
  if to_regprocedure('public.fn_set_almuerzo_del_dia(uuid,date,time,int)') is null then
    raise exception '0655 · PARA. Falta la 0649 (un turno puede no llevar almuerzo). No se aplicó nada.';
  end if;
  if to_regprocedure('public.fn_publicar_semana(uuid,date,jsonb,text)') is null or to_regclass('public.pases_a_planilla') is null then
    raise exception '0655 · PARA. Falta la 0586 (publicar la semana) o la 0639 (el pase a planilla). No se aplicó nada.';
  end if;
  if to_regclass('public.modulos_panel_recursos') is null then
    raise exception '0655 · PARA. Falta la 0652 (un módulo apagado se cierra en la base). No se aplicó nada.';
  end if;
end
$guardia$;

-- ── 1 · Leer la lista ────────────────────────────────────────────────────────
-- Cada cambio es {persona_id, fecha, entrada, salida, refrigerio}. Sin entrada = descansa. `refrigerio`: 0 = no almuerza, 45 a 120 = sí
-- almuerza, y si falta no se toca. Los devuelve juntos por persona y por hora, los descansos al final de cada persona.
create or replace function fn_cambios_de_semana_grupos(p_cambios jsonb)
returns table (persona_id uuid, nombre text, entrada time, salida time, refrigerio int, dias int[], fechas date[], tambien_trabaja boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  r record;
begin
  if p_cambios is null or jsonb_typeof(p_cambios) <> 'array' or jsonb_array_length(p_cambios) = 0 then
    raise exception 'No hay cambios para guardar.';
  end if;

  for r in
    select (x ->> 'persona_id')::uuid as quien, (x ->> 'fecha')::date as f, nullif(x ->> 'entrada', '')::time as e, nullif(x ->> 'salida', '')::time as s,
           (x ->> 'refrigerio')::int as m
      from jsonb_array_elements(p_cambios) x
  loop
    if r.quien is null or r.f is null then
      raise exception 'Cada cambio lleva persona y fecha.';
    end if;
    if (r.e is null) <> (r.s is null) then
      raise exception 'Pon la hora de entrada y la de salida.';
    end if;
    if r.s <= r.e then
      raise exception 'La salida va después de la entrada.';
    end if;
    if r.m is not null and r.m <> 0 and r.m not between 45 and 120 then
      raise exception 'El almuerzo dura entre 45 y 120 minutos, o 0 si esos días no almuerza.';
    end if;
    if not exists (select 1 from personas p where p.id = r.quien and p.estado = 'activo') then
      raise exception 'Uno de los cambios es de alguien que ya no está activo.';
    end if;
  end loop;
  if (select count(*) <> count(distinct (x ->> 'persona_id') || '|' || (x ->> 'fecha')) from jsonb_array_elements(p_cambios) x) then
    raise exception 'Hay un día repetido para la misma persona.';
  end if;
  if (select count(distinct date_trunc('week', (x ->> 'fecha')::date)) from jsonb_array_elements(p_cambios) x) <> 1 then
    raise exception 'Los cambios tienen que ser de la misma semana.';
  end if;

  return query
    select c.quien, min(p.nombres || ' ' || coalesce(p.apellidos, '')), c.e, c.s, c.m,
           array_agg(extract(dow from c.f)::int order by c.f), array_agg(c.f order by c.f),
           bool_or(bool_or(c.e is not null)) over (partition by c.quien)
      from (select (x ->> 'persona_id')::uuid as quien, (x ->> 'fecha')::date as f, nullif(x ->> 'entrada', '')::time as e, nullif(x ->> 'salida', '')::time as s,
                   case when nullif(x ->> 'entrada', '') is not null then (x ->> 'refrigerio')::int end as m
              from jsonb_array_elements(p_cambios) x) c
      join personas p on p.id = c.quien
     group by c.quien, c.e, c.s, c.m
     order by c.quien, c.e is null, c.e, c.s, c.m;
end;
$$;

comment on function fn_cambios_de_semana_grupos(jsonb) is
  'Lee y comprueba la lista de cambios de una semana, y la junta por persona y hora. Interna. 0655.';

revoke all on function fn_cambios_de_semana_grupos(jsonb) from public, anon, authenticated;

-- ── 2 · Qué cambiaría ────────────────────────────────────────────────────────
-- `que` dice lo mismo que en fn_horario_en_fechas_plan (0650): horario · cambia · libera · igual · descanso · feriado.
create or replace function fn_cambios_de_semana_plan(p_cambios jsonb, p_desde date, p_hasta date default null, p_descansos boolean default false)
returns table (persona_id uuid, dia date, que text, antes text)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  g      record;
  v_dias int[];
begin
  if p_desde is null then
    raise exception 'Elige desde qué fecha.';
  end if;
  if p_desde <= fn_hoy_lima() then
    raise exception 'Un cambio de varias personas empieza mañana o después: hoy ya se está marcando.';
  end if;
  if p_hasta < p_desde then
    raise exception 'La fecha final va después de la inicial.';
  end if;
  if p_hasta > p_desde + 366 then
    raise exception 'Elige un máximo de un año.';
  end if;

  for g in select * from fn_cambios_de_semana_grupos(p_cambios) loop
    perform fn_verificar_corrector(g.persona_id); -- valida permiso o lanza excepción

    if p_hasta is null and exists (select 1 from personas p where p.id = g.persona_id and p.tipo_vinculo in ('rxh', 'no_trabajador'))
       and not exists (select 1 from pases_a_planilla x where x.persona_id = g.persona_id and x.aplicado_at is null and x.cancelado_at is null) then
      raise exception '% no tiene horario fijo, porque cobra por honorarios. Guarda sus días con «Solo esta semana» o «Entre fechas».', g.nombre;
    end if;

    -- En un rango corto puede no caer ninguno de los días de alguien: a esa persona no le cambia nada.
    v_dias := g.dias;
    if p_hasta is not null then
      select array_agg(distinct d) into v_dias
        from unnest(g.dias) d
       where exists (select 1 from generate_series(p_desde::timestamp, p_hasta::timestamp, interval '1 day') s where extract(dow from s)::int = d);
      continue when v_dias is null;
    end if;

    begin
      if g.entrada is not null then
        -- El plan de la 0650, con una corrección: lo elegido a mano en la tabla cambia aunque hoy sea descanso o feriado.
        return query
          select g.persona_id, p.dia,
                 case when p.que in ('descanso', 'feriado') and p.dia = any (g.fechas)
                      then case when p_hasta is null and not exists (select 1 from feriados f where f.fecha = p.dia) then 'libera' else 'cambia' end
                      else p.que end,
                 p.antes
            from fn_horario_en_fechas_plan(g.persona_id, v_dias, g.entrada, g.salida, p_desde, p_hasta, null, p_descansos, g.refrigerio) p;
        -- De aquí en adelante, la 0650 lista solo días con turno puesto. El feriado elegido que no lo tenía se agrega: se le va a poner.
        if p_hasta is null then
          return query
            select g.persona_id, f.fecha, 'cambia'::text, fn_turno_texto(false, null, null)
              from feriados f
             where f.fecha = any (g.fechas) and f.fecha >= p_desde
               and not exists (select 1 from turnos t where t.persona_id = g.persona_id and t.fecha = f.fecha);
        end if;

      elsif p_hasta is null and not g.tambien_trabaja then
        return query
          select g.persona_id, p.dia, p.que, p.antes from fn_horario_en_fechas_plan(g.persona_id, v_dias, null, null, p_desde) p;

      elsif p_hasta is null then
        -- Cambia de día libre. La 0650 mira sus horarios como están HOY y diría «se quedaría sin ningún día»; no se queda: antes se
        -- guardan los días en que sí trabaja. Sus horarios base y el candado de periodo pagado ya salieron con ese grupo.
        return query
          select g.persona_id, t.fecha, case when t.es_descanso then 'igual' else 'libera' end, fn_turno_texto(t.es_descanso, t.hora_entrada, t.hora_salida)
            from turnos t
           where t.persona_id = g.persona_id and t.fecha >= p_desde and extract(dow from t.fecha)::int = any (v_dias)
           order by t.fecha;

      else
        -- Descanso entre dos fechas. Se le piden a la 0650 sus validaciones (el candado de periodo pagado); las horas no se usan.
        perform fn_horario_en_fechas_plan(g.persona_id, v_dias, '00:00', '00:01', p_desde, p_hasta);
        return query
          select g.persona_id, s::date,
                 case when t.fecha is not null then case when t.es_descanso then 'igual' else 'cambia' end
                      when b.entrada is null or exists (select 1 from feriados f where f.fecha = s::date) then 'igual'
                      else 'cambia' end,
                 case when t.fecha is not null then fn_turno_texto(t.es_descanso, t.hora_entrada, t.hora_salida) else fn_turno_texto(false, b.entrada, b.salida) end
            from generate_series(p_desde::timestamp, p_hasta::timestamp, interval '1 day') s
            left join turnos t on t.persona_id = g.persona_id and t.fecha = s::date
            left join lateral fn_horario_base_del_dia(g.persona_id, s::date) b on true
           where extract(dow from s)::int = any (v_dias)
           order by s;
      end if;
    exception when raise_exception then
      raise exception '%: %', g.nombre, sqlerrm;
    end;
  end loop;
end;
$$;

comment on function fn_cambios_de_semana_plan(jsonb, date, date, boolean) is
  'De solo lectura: qué pasaría, por persona y por día, si los cambios de una semana quedaran fijos desde una fecha o entre dos fechas. Es el plan '
  'de fn_horario_en_fechas_plan (0650) para varias personas. 0655.';

revoke all on function fn_cambios_de_semana_plan(jsonb, date, date, boolean) from public, anon;
grant execute on function fn_cambios_de_semana_plan(jsonb, date, date, boolean) to authenticated;

-- ── 3 · Guardarlo ────────────────────────────────────────────────────────────
-- Sin `p_desde`, solo esos días. Devuelve cuántos días concretos cambiaron.
create or replace function fn_cambios_de_semana_guardar(p_sede_id uuid, p_lunes date, p_cambios jsonb, p_desde date default null, p_hasta date default null,
                                                        p_descansos boolean default false)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan jsonb;
  v_dias int[];
  v_min  int;
  v_n    integer;
  g      record;
  r      record;
begin
  if p_desde is null and p_hasta is not null then
    raise exception 'Elige desde qué fecha.';
  end if;

  -- El candado de fn_set_horario_en_fechas, de todas las personas y siempre en el mismo orden: dos guardados a la vez se esperan, no se traban.
  for r in select distinct q.persona_id from fn_cambios_de_semana_grupos(p_cambios) q order by 1 loop
    perform pg_advisory_xact_lock(hashtext('horario_semanal:' || r.persona_id::text));
  end loop;

  -- ── Solo esos días ──
  if p_desde is null then
    v_n := fn_publicar_semana(p_sede_id, p_lunes,
             (select jsonb_agg(jsonb_build_object('persona_id', x ->> 'persona_id', 'fecha', x ->> 'fecha', 'entrada', x ->> 'entrada', 'salida', x ->> 'salida'))
                from jsonb_array_elements(p_cambios) x));
    for r in
      select q.persona_id, f.dia, q.refrigerio, coalesce(b.refrigerio, 0) as del_horario, a.desde, a.minutos
        from fn_cambios_de_semana_grupos(p_cambios) q
        cross join lateral unnest(q.fechas) f(dia)
        left join lateral fn_horario_base_del_dia(q.persona_id, f.dia) b on true
        left join almuerzos_planificados a on a.persona_id = q.persona_id and a.fecha = f.dia
       where q.refrigerio is not null
       order by q.persona_id, f.dia
    loop
      -- Null si es lo mismo que dice su horario: así lo sigue el día que cambie (0649).
      v_min := nullif(fn_refrigerio_elegido(r.refrigerio, r.del_horario), r.del_horario);
      if v_min is distinct from r.minutos or (r.refrigerio = 0 and r.desde is not null) then
        perform fn_set_almuerzo_del_dia(r.persona_id, r.dia, case when r.refrigerio = 0 then null else r.desde end, v_min);
      end if;
    end loop;
    return v_n;
  end if;

  -- ── Fijo, o entre dos fechas ──
  -- El plan se lee ENTERO antes de escribir. Trae todas las validaciones: si a una persona no se le puede, no se toca a ninguna.
  select coalesce(jsonb_agg(jsonb_build_object('persona', p.persona_id, 'dia', p.dia, 'que', p.que)), '[]'::jsonb),
         count(*) filter (where p.que in ('cambia', 'libera'))
    into v_plan, v_n
    from fn_cambios_de_semana_plan(p_cambios, p_desde, p_hasta, p_descansos) p;

  for g in select * from fn_cambios_de_semana_grupos(p_cambios) loop
    v_dias := g.dias;
    if p_hasta is not null then
      select array_agg(distinct d) into v_dias
        from unnest(g.dias) d
       where exists (select 1 from generate_series(p_desde::timestamp, p_hasta::timestamp, interval '1 day') s where extract(dow from s)::int = d);
      continue when v_dias is null;
    end if;

    if g.entrada is null and p_hasta is not null then
      for r in select (x ->> 'dia')::date as dia from jsonb_array_elements(v_plan) x
                where (x ->> 'persona')::uuid = g.persona_id and x ->> 'que' = 'cambia' and extract(dow from (x ->> 'dia')::date)::int = any (v_dias)
                order by 1 loop
        perform fn_set_descanso(g.persona_id, r.dia);
      end loop;
      continue;
    end if;

    -- Los días elegidos a mano que hoy son descanso o feriado sin turno: la 0650 los respetaría. Se abren antes de llamarla.
    if g.entrada is not null then
      for r in
        select f.dia, hay.feriado, a.desde, a.minutos
          from unnest(g.fechas) f(dia)
          cross join lateral (select exists (select 1 from feriados x where x.fecha = f.dia) as feriado) hay
          left join turnos t on t.persona_id = g.persona_id and t.fecha = f.dia
          left join almuerzos_planificados a on a.persona_id = g.persona_id and a.fecha = f.dia
         where f.dia >= p_desde and (p_hasta is null or f.dia <= p_hasta)
           and (t.es_descanso or (t.persona_id is null and hay.feriado))
         order by f.dia
      loop
        if p_hasta is null and not r.feriado then
          perform fn_quitar_turno(g.persona_id, r.dia); -- ese día lo dice su horario nuevo, y también cuánto almuerza
          if r.minutos is not null then
            perform fn_set_almuerzo_del_dia(g.persona_id, r.dia, r.desde, null);
          end if;
        else
          perform fn_set_turno(g.persona_id, r.dia, g.entrada, g.salida);
        end if;
      end loop;
    end if;

    perform fn_set_horario_en_fechas(g.persona_id, v_dias, g.entrada, g.salida, p_desde, p_hasta, null, p_descansos, g.refrigerio);
  end loop;

  return v_n;
end;
$$;

comment on function fn_cambios_de_semana_guardar(uuid, date, jsonb, date, date, boolean) is
  'Guarda, todo o nada, lo que se cambió en la semana de una sede: solo esos días, fijo desde una fecha o entre dos fechas, con su almuerzo. '
  'Escribe solo por las puertas de siempre. 0655.';

revoke all on function fn_cambios_de_semana_guardar(uuid, date, jsonb, date, date, boolean) from public, anon;
grant execute on function fn_cambios_de_semana_guardar(uuid, date, jsonb, date, date, boolean) to authenticated;

-- ── 4 · Son del módulo Horarios (0652) ───────────────────────────────────────
insert into modulos_panel_recursos (modulo, recurso)
values ('horarios', 'rpc/fn_cambios_de_semana_plan'), ('horarios', 'rpc/fn_cambios_de_semana_guardar')
on conflict do nothing;

-- ── 5 · Registro ─────────────────────────────────────────────────────────────
insert into migraciones_aplicadas (numero, nombre) values (655, 'los_cambios_de_la_semana_se_dejan_fijos_a_varias_personas')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

select
  has_function_privilege('authenticated', 'fn_cambios_de_semana_plan(jsonb,date,date,boolean)', 'EXECUTE')                        as el_panel_ve_el_plan,
  has_function_privilege('authenticated', 'fn_cambios_de_semana_guardar(uuid,date,jsonb,date,date,boolean)', 'EXECUTE')           as el_panel_guarda,
  not has_function_privilege('anon', 'fn_cambios_de_semana_guardar(uuid,date,jsonb,date,date,boolean)', 'EXECUTE')                as anon_no,
  not has_function_privilege('authenticated', 'fn_cambios_de_semana_grupos(jsonb)', 'EXECUTE')                                    as la_interna_no_se_llama,
  (select count(*) from pg_proc where proname like 'fn\_cambios\_de\_semana\_%') = 3                                              as una_sola_version_de_cada_una,
  (select count(*) from modulos_panel_recursos where modulo = 'horarios' and recurso like 'rpc/fn\_cambios\_de\_semana\_%') = 2   as anotadas_en_su_modulo,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 655)                                                as registro;
