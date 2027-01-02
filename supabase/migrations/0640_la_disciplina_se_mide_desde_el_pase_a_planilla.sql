-- ============================================================================
-- 0640 · A quien pasó de honorarios a planilla no se le cuentan las tardanzas
--        ni las faltas de cuando cobraba por honorarios
-- ============================================================================
--
-- QUÉ PASABA (medido el 2026-12-17, con la 0639 en una base de prueba y una
-- persona inventada que entra por honorarios el 3/11 y pasa a planilla el 29/11)
--   Las funciones de disciplina eligen a quién medir por su vínculo DE HOY y
--   cuentan sus días desde su fecha de ingreso. En cuanto el pase le cambia el
--   vínculo, su etapa por honorarios entra entera:
--     · `fn_tardanzas_resumen` mirando noviembre: 3 tardanzas, «amonestación».
--     · `fn_faltas` de noviembre: dos días por honorarios listados como faltas.
--     · `fn_expediente_generar_tardanza` de noviembre: arma el memo con esos días.
--     · `fn_faltas_resumen`: sus ventanas de 30 y 180 días arrancan en el ingreso.
--     · `fn_falta_contadores`, de donde el memo de faltas
--       (`fn_expediente_generar_falta`) saca los días que cita: también.
--   La misma persona sin pase no aparecía en ninguna. A quien cobra por
--   honorarios no se le mide disciplina —es lo que sostiene que no sea una
--   relación laboral—, y la fecha de ingreso NO se mueve con el pase (decisión
--   de Felipe, 2026-12-17: sus beneficios cuentan desde el primer día). Así
--   que hacía falta un corte que no fuera el ingreso.
--
-- QUÉ PROMETE
--   · Una sola respuesta a «desde qué día se le mide disciplina a esta persona»:
--     `fn_disciplina_desde(persona)` = su fecha de ingreso, o el `desde` de su
--     pase a planilla aplicado si es posterior.
--   · Las seis funciones que cuentan tardanzas y faltas cortan ahí:
--     `fn_tardanzas_resumen` (Disciplina, Incidencias, Dashboard),
--     `fn_mi_cuenta_de_tardanzas` («Lo mío»), `fn_faltas` (y con ella
--     `fn_asistencia_serie`), `fn_faltas_resumen`, `fn_falta_contadores` (y con
--     ella el memo de faltas) y el generador del memo de tardanzas,
--     `fn_expediente_generar_tardanza`, que además dice por qué cuando el mes
--     pedido es entero anterior al pase.
--   · Para quien nunca tuvo un pase, el corte es su ingreso. En faltas eso es lo
--     que ya se usaba. En tardanzas es nuevo —contaban sin mirar el ingreso—, y
--     se midió que no cambia ninguna cuenta: en producción hay 892 jornadas
--     anteriores al ingreso de 9 personas activas (hasta 263 días antes) y
--     ninguna tiene tardanza (2026-12-17). Tardanzas y faltas pasan a medirse
--     desde el mismo día, que es lo que una sola regla tenía que dar.
--   · Ninguna función que calcula o mueve plata se toca.
--
-- QUÉ ASUME
--   · La 0639 está pegada: lee `pases_a_planilla`. El bloque 0 se niega si no.
--   · Un pase aplicado nunca se deshace (la 0639 lo hace inmutable).
--
-- POR QUÉ ASÍ
--   DECIDÍ: una función derivada de `pases_a_planilla` que las seis llaman.
--   DESCARTÉ: frenar solo el memo, porque las pantallas seguirían mostrando
--     esas tardanzas y faltas —un falso positivo en pantalla es un falso
--     positivo—; y una columna «disciplina desde» en la ficha, porque sería un
--     segundo dato que puede quedar distinto del pase y pediría su guardián.
--   SE ROMPE SI: alguien llega a planilla desde honorarios por un camino que no
--     es el pase. La 0639 cerró los dos que había (directo y por preselección);
--     y en producción no hay ningún caso anterior (medido el 2026-12-17: desde
--     honorarios solo se pasó a practicante, tres veces).
--   Si hay más de un pase aplicado (volvió a honorarios y pasó otra vez), manda
--   el `desde` más tardío: ante la duda no se mide, porque acusar de una falta a
--   quien no la cometió es el peor error de este sistema.
--   Cuesta poco: ~30 personas, una consulta por índice por persona.
--
-- MD5 DE PARTIDA, medidos en PRODUCCIÓN el 2026-12-17 (los seis coinciden con
-- el repositorio, tal cual):
--   fn_tardanzas_resumen             0311   3258 car.  597f3e3c044531c8444d891e819096dd
--   fn_faltas                        0414   3418 car.  053774bafc8ded06904cd89e1ff49698
--   fn_faltas_resumen                0396   4063 car.  f09b2fed04bc7c624ed67094ac2bad1d
--   fn_mi_cuenta_de_tardanzas        0517   1677 car.  2b81eba37a44e3964c1721ed7499ceca
--   fn_expediente_generar_tardanza   0413   8503 car.  4987e850100158590659d52d016e9316
--   fn_falta_contadores              0396   2821 car.  e8bc96e5257eaaf60310f7e5df4eb5f7
--   El bloque 0 los comprueba (tal cual o sin comentarios, con o sin \r) y se
--   niega a seguir si producción tiene otra versión de cualquiera.
--
-- CÓMO SE REVIERTE
--   Volver a pegar el cuerpo de cada función desde su migración de origen
--   (0311, 0414, 0396 —dos—, 0517 y 0413; mismas firmas) y
--   `drop function fn_disciplina_desde(uuid);`.
-- ============================================================================

-- ── 0 · Frenos ──────────────────────────────────────────────────────────────
do $$
declare
  v_f record;
begin
  if exists (select 1 from migraciones_aplicadas where numero = 640) then
    raise notice '0640 ya estaba registrada: no se comprueban las huellas de partida.';
    return;
  end if;
  if to_regclass('public.pases_a_planilla') is null then
    raise exception E'0640 · PARA. Falta la 0639 (la tabla pases_a_planilla no existe). Pega primero la 0639. (Nada se ha modificado.)';
  end if;
  for v_f in
    select * from (values
      ('fn_tardanzas_resumen', '597f3e3c044531c8444d891e819096dd', '40b9deeb88fd484afd2be235f05d1f71'),
      ('fn_faltas', '053774bafc8ded06904cd89e1ff49698', 'e5000a6f227fad039f13b0cee3aeaca1'),
      ('fn_faltas_resumen', 'f09b2fed04bc7c624ed67094ac2bad1d', 'dd0377e6aa4c628d0caf452ce9a21f41'),
      ('fn_mi_cuenta_de_tardanzas', '2b81eba37a44e3964c1721ed7499ceca', '2d5b91a61855e0680ff04b01e5524017'),
      ('fn_expediente_generar_tardanza', '4987e850100158590659d52d016e9316', '40abb4681e28d1b4170a15d2fbb5daf1'),
      ('fn_falta_contadores', 'e8bc96e5257eaaf60310f7e5df4eb5f7', '3c92ba9d31679c97a9791029ecb742b4')
    ) as x(nombre, tal_cual, sin_comentarios)
  loop
    if not exists (
      select 1
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
             lateral (values (p.prosrc), (replace(p.prosrc, chr(13), ''))) as v(src)
       where n.nspname = 'public' and p.proname = v_f.nombre
         and (md5(v.src) = v_f.tal_cual
              or md5(array_to_string(array(
                   select regexp_replace(l, '[[:space:]]*--.*$', '')
                   from unnest(string_to_array(v.src, chr(10))) as l
                   where btrim(l) not like '--%'
                 ), chr(10))) = v_f.sin_comentarios))
    then
      raise exception E'0640 · PARA. Producción no tiene el cuerpo de % del que se copió esta migración.\nCorre ./scripts/donde-vive.sh % y reconstrúyela desde la versión de producción. (Nada se ha modificado.)',
        v_f.nombre, v_f.nombre;
    end if;
  end loop;
end
$$;

-- ── 1 · La regla, en un solo sitio ──────────────────────────────────────────
create or replace function fn_disciplina_desde(p_persona_id uuid)
returns date
language sql
stable
security definer
set search_path = public
as $$
  -- Desde qué día se le mide disciplina (tardanzas y faltas) a una persona: su
  -- primer día, o el de su pase a planilla si es posterior. Lo de antes del pase
  -- lo trabajó por honorarios. `greatest` descarta el null: sin pase, manda el
  -- ingreso. Con más de un pase, el más tardío (ver el encabezado de la 0640).
  select greatest(p.fecha_ingreso,
                  (select max(x.desde)
                     from pases_a_planilla x
                    where x.persona_id = p.id and x.aplicado_at is not null))
    from personas p
   where p.id = p_persona_id;
$$;

-- Solo la llaman otras funciones SECURITY DEFINER: ninguna pantalla la necesita,
-- y abierta dejaría a cualquiera preguntar la fecha de ingreso de cualquiera.
revoke execute on function fn_disciplina_desde(uuid) from public, anon, authenticated;

-- ── 2 · Disciplina cuenta las tardanzas del mes desde ahí ──────────────────
-- Cuerpo de la 0311; los cambios van marcados CAMBIO 0640. Misma firma.
CREATE OR REPLACE FUNCTION public.fn_tardanzas_resumen(p_as_of date DEFAULT NULL::date)
 RETURNS TABLE(persona_id uuid, nombre text, sede text, tardanzas_mes integer, umbral text, ultima_fecha date, sin_medir integer, minimo integer, nivel_siguiente text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with medibles as (
    select pe.id, pe.nombres || ' ' || pe.apellidos as nombre, s.codigo as sede,
           -- El corte y el escalón salen de la MISMA función que usa el
           -- generador. Antes el corte se recalculaba aquí con su propia
           -- subconsulta: dos sitios donde escribir la misma regla.
           esc.corte, esc.minimo, esc.nivel_siguiente, esc.bloqueado,
           -- CAMBIO 0640 · desde qué día se le mide disciplina (su ingreso, o el
           -- día de su pase a planilla si es posterior).
           fn_disciplina_desde(pe.id) as medible_desde
    from personas pe
    join sedes s on s.id = pe.sede_base_id
    -- CAMBIO 0311 · el escalón se mide a la MISMA fecha que se está mirando.
    -- Mirar julio desde agosto daba el conteo de julio con el umbral de agosto.
    cross join lateral fn_tardanza_escalon_al(pe.id, p_as_of) esc
    where pe.estado = 'activo' and pe.en_planilla = true and pe.sueldo_fijo = false
      and (fn_es_admin_o_lider()
           or (fn_rol_actual() = 'supervisor_sede' and pe.sede_base_id = fn_sede_actual_persona()))
  ),
  conteo as (
    select m.id as pid,
           count(distinct j.fecha) filter (
             where fn_tardanza_es_medible(j.minutos_tarde)) as n,
           -- Los días cuya tardanza pasa de tres horas. No suman al umbral legal
           -- —no se puede sancionar con una medición dudosa— pero no son
           -- invisibles.
           count(distinct j.fecha) filter (
             where not fn_tardanza_es_medible(j.minutos_tarde)) as sm,
           max(j.fecha) filter (
             where fn_tardanza_es_medible(j.minutos_tarde)) as ult
    from medibles m
    join jornadas j on j.persona_id = m.id
      and j.fecha >= date_trunc('month', coalesce(p_as_of, fn_hoy_lima()))::date
      and j.fecha <= coalesce(p_as_of, fn_hoy_lima())
      -- CAMBIO 0640 · ni lo que trabajó por honorarios, antes de su pase.
      and j.fecha >= m.medible_desde
      and (m.corte is null or j.fecha > m.corte)   -- no cuenta lo ya sancionado
      -- CAMBIO 0311 · y tampoco los días citados NOMINALMENTE en un documento.
      -- El corte es una fecha y puede ser null; esto es la lista de días. Sin
      -- ello, el día que un documento cumple doce meses la pantalla empezaría a
      -- mostrar como pendientes días ya sancionados — y ese número es el que una
      -- persona de DO mira antes de decidir. Un falso positivo en pantalla es un
      -- falso positivo.
      and not fn_tardanza_ya_documentada(m.id, j.fecha)
      and j.minutos_tarde is not null and j.minutos_tarde > 0
      and not exists (
        select 1 from tardanzas_justificadas tj
        where tj.persona_id = m.id and tj.fecha = j.fecha)
    group by m.id
  )
  select m.id, m.nombre, m.sede, c.n::int,
    -- `umbral` deja de ser «amonestación o aviso» y pasa a nombrar el escalón
    -- ALCANZADO. Los tres consumidores comparaban contra 'amonestacion' para
    -- pintar el rojo; ahora comparan contra 'aviso'.
    case
      when m.bloqueado          then 'bloqueado'
      when c.n >= m.minimo      then m.nivel_siguiente
      else 'aviso'
    end as umbral,
    c.ult, c.sm::int, m.minimo, m.nivel_siguiente
  from medibles m join conteo c on c.pid = m.id
  -- Se asoma un escalón antes de su propio umbral, nunca por debajo de 1.
  -- Con mínimo 3 eso son 2, que es exactamente lo que hacía antes.
  where c.n >= greatest(coalesce(m.minimo, 1) - 1, 1) or c.sm > 0
  order by
    case when m.bloqueado then 2 when c.n >= m.minimo then 1 else 0 end desc,
    c.n desc, c.sm desc, m.nombre;
$function$;

-- ── 3 · Las faltas se cuentan desde ahí ────────────────────────────────────
-- Cuerpo de la 0414; los cambios van marcados CAMBIO 0640. Misma firma.
create or replace function fn_faltas(p_desde date, p_hasta date)
returns table (persona_id uuid, nombre text, sede text, fecha date, justificada boolean, motivo text)
language sql stable security definer set search_path = public
as $$
  with medibles as (
    -- CAMBIO 0640 · los días se cuentan desde que se le mide disciplina, no desde
    -- su ingreso: lo anterior a su pase a planilla fue por honorarios.
    select pe.id, pe.nombres || ' ' || pe.apellidos as nombre, s.codigo as sede,
           fn_disciplina_desde(pe.id) as medible_desde
    from personas pe join sedes s on s.id = pe.sede_base_id
    where pe.estado = 'activo'
      -- ⇩ CAMBIO 0414: un practicante cuenta sus faltas reales, igual que ya
      -- cuenta su presencia en el Dashboard desde ayer.
      and (pe.en_planilla = true or pe.tipo_vinculo = 'practicante')
      and pe.sueldo_fijo = false
      and (fn_es_admin_o_lider()
           or (fn_rol_actual() = 'supervisor_sede' and pe.sede_base_id = fn_sede_actual_persona())
           or pe.id = fn_persona_actual_id())
  ),
  dias as (
    select m.id as persona_id, m.nombre, m.sede, gs::date as fecha
    from medibles m
    cross join lateral generate_series(
      greatest(p_desde, m.medible_desde),
      least(p_hasta, (now() at time zone 'America/Lima')::date - 1, fn_fecha_limite_asistencia(m.id)),
      interval '1 day') gs
  ),
  evaluado as (
    select d.*,
      (t.persona_id is not null) as hay_turno,
      coalesce(t.es_descanso, false) as turno_descanso,
      tr.horario_por_dia, tr.dias_laborables
    from dias d
    left join turnos t on t.persona_id = d.persona_id and t.fecha = d.fecha
    left join lateral (
      select h.horario_por_dia, h.dias_laborables
      from horarios_asignados h
      where h.persona_id = d.persona_id and h.vigente_desde <= d.fecha
        and (h.vigente_hasta is null or h.vigente_hasta >= d.fecha)
      order by h.vigente_desde desc limit 1
    ) tr on true
  ),
  tocaba as (
    select e.*,
      case
        when e.hay_turno then not e.turno_descanso
        when e.horario_por_dia is not null then (e.horario_por_dia ? (extract(dow from e.fecha)::int::text))
        when e.dias_laborables is not null then (extract(dow from e.fecha)::int = any(e.dias_laborables))
        else false
      end as trabaja
    from evaluado e
  )
  select tb.persona_id, tb.nombre, tb.sede, tb.fecha,
    (v.persona_id is not null or ju.motivo is not null or ds.persona_id is not null
     or sus.es is not null) as justificada,
    coalesce(
      case when sus.es is not null then 'suspension' end,
      ju.motivo,
      case when v.persona_id is not null then 'vacaciones' end,
      case when ds.persona_id is not null then 'descanso_sustitutorio' end
    ) as motivo
  from tocaba tb
  left join lateral (
    select 1 as persona_id from jornadas j
    where j.persona_id = tb.persona_id and j.fecha = tb.fecha and j.entrada_ts is not null limit 1
  ) presente on true
  left join lateral (
    select 1 as persona_id from vacaciones vc
    where vc.persona_id = tb.persona_id and tb.fecha between vc.fecha_inicio and vc.fecha_fin limit 1
  ) v on true
  left join justificaciones_asistencia ju on ju.persona_id = tb.persona_id and ju.fecha = tb.fecha
  left join lateral (
    select 1 as persona_id from feriados_descanso_sustitutorio d
    where d.persona_id = tb.persona_id
      and d.fecha_descanso_sustitutorio = tb.fecha
      and d.estado in ('PENDIENTE', 'OTORGADO') limit 1
  ) ds on true
  left join lateral (
    select 1 as es where fn_dia_suspendido(tb.persona_id, tb.fecha)
  ) sus on true
  left join lateral (
    select 1 as es from feriados f where f.fecha = tb.fecha limit 1
  ) fer on true
  where tb.trabaja
    and presente.persona_id is null
    and not (fer.es is not null and not tb.hay_turno)
  order by tb.fecha desc, tb.nombre;
$$;

-- ── 4 · El resumen de faltas (30 y 180 días) también ───────────────────────
-- Cuerpo de la 0396; los cambios van marcados CAMBIO 0640. Misma firma.
CREATE OR REPLACE FUNCTION public.fn_faltas_resumen(p_as_of date DEFAULT NULL::date)
 RETURNS TABLE(persona_id uuid, nombre text, sede text, consecutivas integer, en_30 integer, en_180 integer, nivel text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with rango as (select greatest(coalesce(p_as_of, fn_hoy_lima()) - 180, date '2026-01-01') as ini, coalesce(p_as_of, fn_hoy_lima()) - 1 as fin),
  medibles as (
    select pe.id, pe.nombres || ' ' || pe.apellidos as nombre, s.codigo as sede,
           -- CAMBIO 0640 · desde que se le mide disciplina, no desde su ingreso.
           greatest((select ini from rango), fn_disciplina_desde(pe.id)) as desde
    from personas pe join sedes s on s.id = pe.sede_base_id
    where pe.estado = 'activo' and pe.en_planilla = true and pe.sueldo_fijo = false
      and (fn_es_admin_o_lider()
           or (fn_rol_actual() = 'supervisor_sede' and pe.sede_base_id = fn_sede_actual_persona()))
  ),
  dias as (
    -- ⇩ CAMBIO 0396: no cuenta lo que pasó después de que el vínculo terminó.
    select m.id as pid, gs::date as fecha
    from medibles m cross join lateral generate_series(m.desde, least((select fin from rango), fn_fecha_limite_asistencia(m.id)), interval '1 day') gs
  ),
  ev as (
    select d.pid, d.fecha,
      (t.persona_id is not null) as hay_turno, coalesce(t.es_descanso, false) as turno_desc,
      tr.horario_por_dia as hpd, tr.dias_laborables as dl
    from dias d
    left join turnos t on t.persona_id = d.pid and t.fecha = d.fecha
    left join lateral (
      select h.horario_por_dia, h.dias_laborables from horarios_asignados h
      where h.persona_id = d.pid and h.vigente_desde <= d.fecha and (h.vigente_hasta is null or h.vigente_hasta >= d.fecha)
      order by h.vigente_desde desc limit 1
    ) tr on true
  ),
  sched as (
    select ev.pid, ev.fecha,
      case
        when exists (select 1 from jornadas j where j.persona_id = ev.pid and j.fecha = ev.fecha and j.entrada_ts is not null) then 'presente'
        when fn_dia_suspendido(ev.pid, ev.fecha) then 'just'
        when exists (select 1 from vacaciones v where v.persona_id = ev.pid and ev.fecha between v.fecha_inicio and v.fecha_fin)
          or exists (select 1 from justificaciones_asistencia ju where ju.persona_id = ev.pid and ju.fecha = ev.fecha)
          or exists (select 1 from feriados_descanso_sustitutorio d
                     where d.persona_id = ev.pid and d.fecha_descanso_sustitutorio = ev.fecha
                       and d.estado in ('PENDIENTE', 'OTORGADO')) then 'just'
        else 'falta'
      end as estado
    from ev
    where (case when ev.hay_turno then not ev.turno_desc
                when ev.hpd is not null then (ev.hpd ? (extract(dow from ev.fecha)::int::text))
                when ev.dl is not null then (extract(dow from ev.fecha)::int = any(ev.dl))
                else false end)
      and not (exists (select 1 from feriados f where f.fecha = ev.fecha) and not ev.hay_turno)
  ),
  rn as (
    select pid, estado, row_number() over (partition by pid order by fecha desc) as rk from sched
  ),
  consec as (
    select pid, (coalesce(min(rk) filter (where estado <> 'falta'), max(rk) + 1) - 1) as consecutivas
    from rn group by pid
  ),
  faltas_dias as (
    select pid, fecha from sched where estado = 'falta'
  ),
  c30 as (
    select pid, max(cnt) as n
    from (
      select a.pid, a.fecha, count(*) as cnt
      from faltas_dias a
      join faltas_dias b on b.pid = a.pid and b.fecha between a.fecha - 29 and a.fecha
      group by a.pid, a.fecha
    ) w
    group by pid
  ),
  c180 as (select pid, count(*) as n from sched where estado = 'falta' group by pid)
  select m.id, m.nombre, m.sede,
    coalesce(cc.consecutivas, 0)::int, coalesce(c30.n, 0)::int, coalesce(c180.n, 0)::int,
    case
      when coalesce(cc.consecutivas,0) > 3 or coalesce(c30.n,0) > 5 or coalesce(c180.n,0) > 15 then 'rojo'
      when coalesce(cc.consecutivas,0) = 3 or coalesce(c30.n,0) >= 4 or coalesce(c180.n,0) >= 12 then 'ambar'
      else 'verde'
    end as nivel
  from medibles m
  left join consec cc on cc.pid = m.id
  left join c30  on c30.pid  = m.id
  left join c180 on c180.pid = m.id
  where coalesce(cc.consecutivas,0) >= 3 or coalesce(c30.n,0) >= 4 or coalesce(c180.n,0) >= 12
  order by (case when coalesce(cc.consecutivas,0) > 3 or coalesce(c30.n,0) > 5 or coalesce(c180.n,0) > 15 then 1 else 2 end), m.nombre;
$function$;

-- ── 5 · «Lo mío» cuenta lo mismo que Disciplina ────────────────────────────
-- Cuerpo de la 0517; los cambios van marcados CAMBIO 0640. Misma firma.
create or replace function fn_mi_cuenta_de_tardanzas(p_al date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_yo  uuid := fn_persona_actual_id();
  v_al  date := coalesce(p_al, fn_hoy_lima());
  p     personas%rowtype;
  esc   record;
  v_n   int;
begin
  if v_yo is null then return null; end if;

  select * into p from personas where id = v_yo;
  -- A quien no se le mide la puntualidad no se le muestra cuenta: la misma
  -- condición con la que `fn_tardanzas_resumen` decide a quién medir.
  if p.estado <> 'activo' or p.en_planilla is not true or p.sueldo_fijo is true then
    return null;
  end if;

  select * into esc from fn_tardanza_escalon_al(v_yo, p_al);
  -- Imputación abierta: lo decide DO, no un contador.
  if esc.bloqueado is true then return null; end if;

  -- LA CUENTA DEL MES. Las mismas condiciones que el CTE `conteo` de
  -- `fn_tardanzas_resumen` (0311); si cambia una, cambia la otra, y la prueba
  -- 412 lo comprueba.
  select count(distinct j.fecha) into v_n
    from jornadas j
   where j.persona_id = v_yo
     and j.fecha >= date_trunc('month', v_al)::date
     and j.fecha <= v_al
     and j.fecha >= fn_disciplina_desde(v_yo)              -- CAMBIO 0640 · ni lo de antes de su pase
     and (esc.corte is null or j.fecha > esc.corte)        -- no cuenta lo ya sancionado
     and not fn_tardanza_ya_documentada(v_yo, j.fecha)     -- ni lo citado en un documento
     and fn_tardanza_es_medible(j.minutos_tarde)           -- ni lo que pasa de tres horas
     and j.minutos_tarde is not null and j.minutos_tarde > 0
     and not exists (select 1 from tardanzas_justificadas tj
                      where tj.persona_id = v_yo and tj.fecha = j.fecha);

  return jsonb_build_object(
    'mes', date_trunc('month', v_al)::date,
    'tardanzas_mes', coalesce(v_n, 0),
    'minimo', esc.minimo,
    'nivel_siguiente', esc.nivel_siguiente);
end;
$$;

-- ── 6 · El memo de tardanzas no cita días por honorarios ───────────────────
-- Cuerpo de la 0413; los cambios van marcados CAMBIO 0640. Misma firma.
CREATE OR REPLACE FUNCTION public.fn_expediente_generar_tardanza(p_persona_id uuid, p_mes date DEFAULT NULL::date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_esc     record;
  v_ini     date;
  v_fin     date;
  v_mes_hoy date;
  v_al      date;
  v_mes_txt text;
  v_n       int;
  v_hechos  jsonb;
  v_desde   date;
  v_hasta   date;
  v_dias    int;
  v_fechas  date[];
  v_id      uuid;
  v_medible date;   -- CAMBIO 0640
begin
  if not fn_expediente_puede_actuar(p_persona_id, 'amonestacion') then
    raise exception 'Sin permiso para generar sanciones de tardanza para esta persona.';
  end if;

  -- ⇩⇩⇩ CAMBIO 0413 ⇩⇩⇩ CANDADO PROPIO, NO SOLO EL DE LA PANTALLA QUE LLAMA.
  -- Un RxH nunca tuvo minutos_tarde poblado, así que esto no le cambia nada.
  -- Un practicante SÍ puede tener minutos_tarde desde esta misma migración
  -- (0413) — y su convenio de modalidad formativa (Ley 28518) no es relación
  -- laboral, así que no puede recibir una sanción del RIT aunque alguien
  -- llegara a llamar a esta función con su persona_id. sueldo_fijo se suma
  -- porque su pago no depende de horas y fn_tardanzas_resumen ya lo excluye
  -- por el mismo motivo.
  if not exists (
    select 1 from personas p
    where p.id = p_persona_id and p.en_planilla = true and p.sueldo_fijo = false
  ) then
    raise exception 'Esta persona no está sujeta a disciplina por tardanzas (no está en planilla, o tiene sueldo fijo).';
  end if;
  -- ⇧⇧⇧ CAMBIO 0413 ⇧⇧⇧

  if exists (select 1 from expediente_disciplinario
             where persona_id = p_persona_id and tipo_causal = 'tardanza' and estado = 'borrador') then
    raise exception 'Ya hay un borrador de tardanza pendiente para esta persona; revísalo o anúlalo antes de generar otro.';
  end if;

  -- ── EL PERIODO MENSUAL CALENDARIO (arts. 19.1 a y 19.4) ──────────────────
  -- «Del día primero al último día de cada mes», y el 19.4 dice que su cierre
  -- «no impide emitir el documento». El mes es un dato del documento, no la hora
  -- a la que alguien pulsó el botón. `least(..., hoy)` para no citar un futuro.
  v_mes_hoy := date_trunc('month', fn_hoy_lima())::date;
  v_ini     := date_trunc('month', coalesce(p_mes, fn_hoy_lima()))::date;
  v_fin     := least((v_ini + interval '1 month')::date - 1, fn_hoy_lima());
  -- `to_char(..., 'TMMonth')` NO sirve acá: `lc_time` es en_US.UTF-8 y devuelve
  -- «July». El mes se nombra en español o el mensaje no sirve para nadie.
  v_mes_txt := (array['enero','febrero','marzo','abril','mayo','junio','julio',
                      'agosto','septiembre','octubre','noviembre','diciembre'])
                 [extract(month from v_ini)::int] || ' de ' || extract(year from v_ini)::int;

  if v_ini > v_mes_hoy then
    raise exception 'No se puede emitir por %: ese mes todavía no ha empezado.', v_mes_txt;
  end if;

  -- ⇩⇩⇩ CAMBIO 0640 ⇩⇩⇩ un mes entero anterior a su pase a planilla no se
  -- documenta: lo trabajó por honorarios, y a eso no se le mide disciplina. Se
  -- dice aparte porque «lleva 0» no explicaría por qué.
  v_medible := fn_disciplina_desde(p_persona_id);
  if v_fin < v_medible then
    raise exception 'En % no se le mide disciplina a esta persona: se le mide desde el %.',
      v_mes_txt, to_char(v_medible, 'DD/MM/YYYY');
  end if;
  -- ⇧⇧⇧ FIN CAMBIO 0640 ⇧⇧⇧

  -- Mes en curso → nulo: la vigencia se mide contra el reloj, como hasta hoy.
  -- Mes cerrado → contra su último día.
  v_al := case when v_ini = v_mes_hoy then null else (v_ini + interval '1 month')::date - 1 end;

  select * into v_esc from fn_tardanza_escalon_al(p_persona_id, v_al);

  if v_esc.bloqueado then
    raise exception 'Ya hay una imputación de cargos vigente; el despido se genera tras evaluar los descargos (paso manual de Gerencia).';
  end if;

  -- ART. 19.1 a), párrafo 2: «El literal e) del numeral 19.2 NO se cuenta por
  -- periodo mensual calendario». Su supuesto i) computa toda tardanza nueva
  -- posterior a la notificación de la segunda suspensión, y el ii) tiene ventana
  -- propia de treinta días corridos. Hoy el código lo acota al mes igual
  -- —defecto preexistente— pero acotarlo a un mes ELEGIDO sería escribirlo como
  -- si fuera la regla. Se para en vez de emitir: falla cerrado.
  --
  -- La condición mira EL MES, no la forma de la llamada. Escrita como
  -- `p_mes is not null` se disparaba también sobre el mes en curso —el mismo mes
  -- que el camino por defecto documenta sin problema— y dejaba el cuarto escalón
  -- inalcanzable desde una pantalla que siempre nombra el mes.
  if v_esc.nivel_siguiente = 'imputacion' and v_ini <> v_mes_hoy then
    raise exception
      'La imputación de cargos del numeral 19.2 e) NO se cuenta por periodo mensual calendario '
      '(numeral 19.1 a): computa toda tardanza nueva posterior a la notificación de la segunda '
      'suspensión. Genérala sobre el mes en curso, no sobre uno ya cerrado.';
  end if;

  -- ART. 56.6. Se dice aparte porque «lleva 0» deja a quien lo lee sin saber qué
  -- hacer: no es que falten tardanzas, es que ese mes ya no se documenta.
  if v_esc.corte is not null and v_esc.corte >= v_fin then
    raise exception
      'El último documento de tardanzas de esta persona cubre hasta el %, y en % ya no queda '
      'ningún hecho nuevo que reprochar (numeral 56.6). Los meses se emiten del más viejo al '
      'más nuevo: este ya no alcanza.',
      to_char(v_esc.corte, 'DD/MM/YYYY'), v_mes_txt;
  end if;

  select jsonb_agg(jsonb_build_object('fecha', fecha, 'minutos', minutos_tarde) order by fecha),
         count(*), min(fecha), max(fecha)
    into v_hechos, v_n, v_desde, v_hasta
  from (
    select j.fecha, j.minutos_tarde
    from jornadas j
    where j.persona_id = p_persona_id
      -- ── 1 · LA VENTANA ES EL MES CALENDARIO que se documenta (19.1 a) ────
      and j.fecha >= v_ini
      and j.fecha <= v_fin
      -- ── 2 · Y DENTRO DE ESE MES, SOLO LO NUEVO (19.1 b, 52.5, 56.6) ──────
      -- Las dos condiciones SE SUMAN. El `greatest(inicio de mes, corte + 1)`
      -- que había acá las fundía en un solo límite: ganaba la más tardía y la
      -- otra se quedaba sin ningún trabajo que hacer. De ahí salían las dos
      -- averías: el corte por antecedente sustituía al mensual, y el día 1 el
      -- mes anterior entero desaparecía del generador.
      and (v_esc.corte is null or j.fecha > v_esc.corte)
      -- ── 3 · Y SOLO DESDE QUE SE LE MIDE DISCIPLINA (CAMBIO 0640) ─────────
      -- Tercera condición, aparte de las dos de arriba por la misma razón que
      -- ellas: el mes del documento sigue siendo el mes calendario (19.1 a);
      -- lo que se recorta son los días que trabajó por honorarios.
      and j.fecha >= v_medible
      -- Cinturón y tirantes: el corte es una fecha y puede ser null; esto es la
      -- lista nominal de días ya citados.
      and not fn_tardanza_ya_documentada(p_persona_id, j.fecha)
      -- El papel disciplinario NUNCA se arma con una medición dudosa.
      and fn_tardanza_es_medible(j.minutos_tarde) and j.minutos_tarde > 0
      and not exists (select 1 from tardanzas_justificadas tj
                      where tj.persona_id = p_persona_id and tj.fecha = j.fecha)
  ) t;
  v_n := coalesce(v_n, 0);

  if v_n < v_esc.minimo then
    raise exception 'Aún no corresponde %: en % lleva % tardanza(s) nueva(s) y su escalón exige %.%',
      v_esc.nivel_siguiente, v_mes_txt, v_n, v_esc.minimo,
      case when v_esc.corte is null then ''
           else format(' El documento anterior cubre hasta el %s; solo cuentan las posteriores a esa fecha.',
                       to_char(v_esc.corte, 'DD/MM/YYYY')) end;
  end if;

  if v_esc.nivel_siguiente = 'suspension' then
    if v_esc.suspension_previa_dias is null then
      v_dias := 1;
    elsif v_esc.suspension_previa_dias >= 3 then
      raise exception
        'La primera suspensión se registró con % días, y el numeral 19.2 c) la topa en dos. '
        'La segunda tiene que ser mayor y caber en el tope de tres del numeral 54.5, y con esa '
        'primera no hay ningún número que cumpla las dos cosas. Revisa la primera suspensión '
        'antes de seguir con la escalera.',
        v_esc.suspension_previa_dias;
    else
      v_dias := v_esc.suspension_previa_dias + 1;
    end if;
  end if;

  if v_dias is not null then
    -- OJO: arranca MAÑANA, y no en el mes documentado. La suspensión se cumple
    -- en el futuro aunque los hechos sean de junio; fijarla sobre el mes
    -- documentado la pondría en días que ya pasaron.
    begin
      select array_agg(fecha order by fecha) into v_fechas
        from fn_dias_suspension(p_persona_id, fn_hoy_lima() + 1, v_dias);
    exception when others then
      raise exception
        'No puedo fijar los días de la suspensión: esta persona no tiene un horario vigente, '
        'y sin él no se sabe qué días son laborables. El numeral 54.5 exige comunicar «los días '
        'concretos en que se cumplirá», y no se pueden poner días de descanso. Asígnale su '
        'horario en Equipo y vuelve a intentarlo.';
    end;
  end if;

  v_id := fn_expediente_crear_borrador(
    p_persona_id, 'tardanza', v_esc.nivel_siguiente, v_hechos, v_desde, v_hasta,
    v_esc.doc_previo, v_dias,
    case when v_fechas is not null then v_fechas[1] end,
    case when v_fechas is not null then v_fechas[array_length(v_fechas, 1)] end,
    null);

  if v_fechas is not null then
    update expediente_disciplinario set suspension_fechas = v_fechas where id = v_id;
  end if;

  return v_id;
end;
$function$;

-- ── 7 · El memo de faltas no cita días por honorarios ──────────────────────
-- Cuerpo de la 0396; el cambio va marcado CAMBIO 0640. Misma firma.
CREATE OR REPLACE FUNCTION public.fn_falta_contadores(p_persona_id uuid, p_desde date)
 RETURNS TABLE(consecutivas integer, en_30 integer, en_180 integer, fechas date[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with rango as (
    -- CAMBIO 0640 · desde que se le mide disciplina (su ingreso, o su pase a
    -- planilla si es posterior), no desde su ingreso a secas.
    select greatest(p_desde, coalesce(fn_disciplina_desde(p_persona_id), date '2026-01-01'), date '2026-01-01') as ini,
           -- ⇩ CAMBIO 0396: no cuenta lo que pasó después de que el vínculo terminó.
           least(fn_hoy_lima() - 1, fn_fecha_limite_asistencia(p_persona_id)) as fin
  ),
  dias as (
    select gs::date as fecha
    from generate_series((select ini from rango), (select fin from rango), interval '1 day') gs
  ),
  ev as (
    select d.fecha, (t.persona_id is not null) as hay_turno, coalesce(t.es_descanso, false) as turno_desc,
           tr.horario_por_dia as hpd, tr.dias_laborables as dl
    from dias d
    left join turnos t on t.persona_id = p_persona_id and t.fecha = d.fecha
    left join lateral (
      select h.horario_por_dia, h.dias_laborables from horarios_asignados h
      where h.persona_id = p_persona_id and h.vigente_desde <= d.fecha and (h.vigente_hasta is null or h.vigente_hasta >= d.fecha)
      order by h.vigente_desde desc limit 1
    ) tr on true
  ),
  sched as (
    select ev.fecha,
      case
        when exists (select 1 from jornadas j where j.persona_id = p_persona_id and j.fecha = ev.fecha and j.entrada_ts is not null) then 'presente'
        when exists (select 1 from vacaciones v where v.persona_id = p_persona_id and ev.fecha between v.fecha_inicio and v.fecha_fin)
          or exists (select 1 from justificaciones_asistencia ju where ju.persona_id = p_persona_id and ju.fecha = ev.fecha)
          or fn_dia_suspendido(p_persona_id, ev.fecha)
          or exists (select 1 from feriados_descanso_sustitutorio d
                      where d.persona_id = p_persona_id
                        and d.fecha_descanso_sustitutorio = ev.fecha
                        and d.estado in ('PENDIENTE','OTORGADO')) then 'just'
        else 'falta'
      end as estado
    from ev
    where (case when ev.hay_turno then not ev.turno_desc
                when ev.hpd is not null then (ev.hpd ? (extract(dow from ev.fecha)::int::text))
                when ev.dl is not null then (extract(dow from ev.fecha)::int = any(ev.dl))
                else false end)
      and not (exists (select 1 from feriados f where f.fecha = ev.fecha) and not ev.hay_turno)
  ),
  fd as (select fecha from sched where estado = 'falta'),
  c30 as (select coalesce(max(cnt),0) as n from (
    select a.fecha, count(*) as cnt from fd a join fd b on b.fecha between a.fecha - 29 and a.fecha group by a.fecha) w),
  rn as (select estado, row_number() over (order by fecha desc) as rk from sched)
  select
    (coalesce((select min(rk) from rn where estado <> 'falta'), (select coalesce(max(rk),0) from rn) + 1) - 1)::int,
    (select n from c30)::int,
    (select count(*) from fd)::int,
    (select array_agg(fecha order by fecha) from fd);
$function$;

-- ── 8 · Registro ─────────────────────────────────────────────────────────
insert into migraciones_aplicadas (numero, nombre)
values (640, 'a quien paso de honorarios a planilla no se le cuenta la disciplina de antes')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

-- ── Comprobación (para leer después de pegar) ──────────────────────────────
select
  (select count(*) from pg_proc where proname = 'fn_disciplina_desde')                          as regla_1,
  (select count(*) from pg_proc where proname in ('fn_tardanzas_resumen', 'fn_faltas', 'fn_faltas_resumen',
     'fn_mi_cuenta_de_tardanzas', 'fn_expediente_generar_tardanza', 'fn_falta_contadores')
     and prosrc like '%fn_disciplina_desde%')                                                      as funciones_de_6,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 640)               as registro;
