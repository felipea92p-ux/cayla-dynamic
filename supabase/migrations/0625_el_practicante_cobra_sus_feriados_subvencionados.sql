-- ============================================================================
-- 0625 · EL PRACTICANTE COBRA SUS FERIADOS SUBVENCIONADOS
-- ============================================================================
--
-- ---- QUÉ PROMETE ----
--
--   Que a un practicante (`tipo_vinculo = 'practicante'`) se le pague el
--   feriado no laborable, con la MISMA fórmula de prorrateo con que se le paga
--   a quien está en planilla, pero sobre SU hora y SU jornada:
--
--     planilla:    7.5 h × horas del periodo ÷ (6.5 × días)  × salario ÷ (6.5 × días)
--     practicante: día  × horas pagadas ÷ base_periodo       × subvención ÷ base_periodo
--
--       base_periodo = base semanal × días del periodo ÷ 7   (la de la 0576/0577)
--       día          = base semanal ÷ 6                      (5 h el preprofesional,
--                                                              7.5 h el egresado)
--       horas pagadas = lo marcado, con el tope SEMANAL de Parámetros (0577/0620)
--
--   Sin recargo si lo trabaja: cobra sus horas a la tarifa normal (ya entran en
--   el pago base) y el prorrateo del feriado, pero no la sobretasa del 100 %.
--
--   Rige para los feriados desde el 2026-11-29, que es el inicio del periodo
--   29-nov → 28-dic (trae el 8 y el 25 de diciembre). Los periodos anteriores
--   no cambian: el 1-nov y el 8-oct quedan como se pagaron.
--
--   Decidido por Felipe el 2026-11-28: «esto ya lo hemos resuelto con los de
--   planilla, revisa esa función» (la fórmula), «horas trabajadas, sin
--   recargo» (si lo trabaja) y «desde el periodo que empieza el 29-nov».
--
-- ---- POR QUÉ: LO QUE DICE LA LEY ----
--
--   Ley 28518, art. 42 («Obligaciones de la empresa»), inciso 4:
--     «Otorgar el descanso semanal y feriados no laborables debidamente
--      subvencionados.»
--   Leído en el texto de la ley publicado por el Congreso el 2026-11-28.
--
--   Hasta hoy el sistema le daba S/ 0.00. La 0322 ya citaba el inciso al
--   crear la categoría («Descanso semanal y feriados SUBVENCIONADOS (art.
--   42.4) — a diferencia de un RxH, que no los cobra»), pero
--   `fn_feriado_devengado_nucleo` calcula el prorrateo solo `when
--   pe.en_planilla`, y `en_planilla` es false para el practicante. Las 0573,
--   0575, 0576 y 0620 lo dejaron anotado como «consulta abierta». La consulta
--   no tenía por qué quedar abierta: el texto lo dice sin condición.
--
--   Y desde la 0576 la omisión pesa más: el practicante cobra por hora
--   marcada, así que un feriado que cae en su horario y no viene le resta esas
--   horas. Con una subvención mensual fija el feriado quedaba pagado sin que
--   nadie lo calculara; con el pago por hora, no.
--
--   El descanso SEMANAL ya está subvencionado y esta migración no lo toca: la
--   hora vale subvención ÷ (base × días ÷ 7), así que quien cumple su base
--   cada semana cobra la subvención entera, con sus días de descanso dentro.
--
-- ---- POR QUÉ ASÍ ----
--
--   DECIDÍ el prorrateo de la planilla, y no «las horas de su horario ese
--   día», porque Felipe lo pidió así y porque es lo que el anexo técnico ya
--   sustenta para el art. 8 del D. Leg. 713: el feriado es un día prorrateado
--   por lo trabajado en el periodo, venga o no. Una sola regla para las dos
--   poblaciones. La consecuencia, que es la misma que en planilla: quien
--   cumple su jornada completa y no viene el feriado cobra casi —no
--   exactamente— la subvención entera (prueba 510: 1 217.19 de 1 230).
--
--   DECIDÍ `día = base ÷ 6` porque es de donde sale el 7.5 de la planilla
--   (45 h ÷ 6 días, anexo técnico), y así el egresado —base 45— recibe
--   exactamente los mismos 7.5 h que quien está en planilla. El
--   preprofesional, con base 30, recibe 5 h.
--
--   DECIDÍ las horas PAGADAS (con el tope semanal) y no las marcadas, para
--   que el feriado mida lo mismo que el pago base: si el tope está en 30, lo
--   que pasó de 30 no se paga y tampoco agranda el feriado; si la dirección lo
--   abrió a 168 (0620), sí. El tope semanal se recalcula aquí con el mismo
--   corte que el núcleo (`date_trunc('week')`, lunes a domingo, dentro del
--   periodo); se repite en vez de leerse porque el núcleo no expone sus horas
--   por semana, y cambiar la firma de esta función crearía una sobrecarga.
--
--   DECIDÍ cambiar SOLO esta función. `fn_planilla_calcular_nucleo` ya suma
--   `fer.monto` al total de todas las filas y lo deja fuera de la base de
--   EsSalud y pensión cuando `en_planilla` es false — la subvención no es
--   remunerativa (art. 47). Por eso no hace falta reescribir sus 2 268 líneas
--   ni pedir su md5. La boleta ya dibuja la fila «Feriados» cuando el monto
--   es mayor que cero.
--
--   DESCARTÉ la sobretasa del 100 % si lo trabaja: es del art. 9 del D. Leg.
--   713, que es para trabajadores, y la Ley 28518 no fija un recargo. Elegido
--   por Felipe.
--
--   DESCARTÉ el reintegro de los feriados pasados (8-oct, 1-nov). Elegido por
--   Felipe: los periodos ya cerrados no se tocan.
--
-- ---- A QUIÉN LE CAMBIA, Y A QUIÉN NO ----
--
--   · Practicante con modalidad (preprofesional o egresado): cobra el feriado
--     desde el 2026-11-29.
--   · Practicante SIN modalidad: cobra como antes de la 0573 (la base de
--     todos), así que su feriado se calcula con 7.5 h y 6.5 × días, igual que
--     planilla.
--   · Planilla, preselección, RxH, no trabajador: nada. La rama de planilla es
--     la de la 0505, carácter por carácter, y la de RxH sigue en cero (0199).
--   · Feriado anterior al ingreso, posterior al cese, o dentro de una
--     maternidad: no corresponde, igual que para todos (0505).
--
-- ---- QUÉ ASUME ----
--
--   · Que la versión vigente es la de la 0505
--     (`./scripts/donde-vive.sh fn_feriado_devengado_nucleo`). md5 de partida
--     en el repositorio (= la de llegada que declaró la 0505):
--     82178e2323a2182d7faacb21066a69bc (10 344 caracteres).
--     md5 de partida en PRODUCCIÓN, medido en el SQL Editor el 2026-11-28:
--     82178e2323a2182d7faacb21066a69bc (10 344) — idéntico al repositorio.
--     md5 de llegada (base local reconstruida con las 625 migraciones):
--     2d4d7de46bd1174b24eadbc73e8a2e5d (14 024 caracteres).
--   · Verificado antes de entregarla: la prueba 510 sin esta migración falla
--     exactamente en sus 8 casos de practicante y pasa los 6 que no deben
--     cambiar; con ella, 14 de 14. La suite entera, 412 archivos y 6 301
--     comprobaciones, en verde con la 0625 aplicada.
--     La guardia de abajo se niega a cualquier cuerpo que no sea el de la 0505.
--   · Que `fn_parametro_valor_en` y los cuatro parámetros del practicante
--     existen (0574/0577). Sin ellos la guardia se niega.
--
-- ---- QUÉ NO HACE ----
--
--   · No paga el descanso de 15 días (inciso 5) ni la media subvención
--     semestral (inciso 6): ya tienen su camino (0465/0471).
--   · No le da al practicante descanso sustitutorio: esa tabla es de planilla.
--
-- ---- CÓMO SE REVIERTE ----
--
--   Pegar de nuevo el `create or replace` de `fn_feriado_devengado_nucleo` de
--   la 0505. No se toca ningún dato.
--
-- ---- CÓMO SE COMPRUEBA ----
--
--   La consulta del final. Y la prueba pgTAP 510.
-- ============================================================================

-- ── 0 · Guardia ────────────────────────────────────────────────────────────
do $guardia$
declare
  v_n int; v_src text; v_sin text;
begin
  if to_regprocedure('public.fn_parametro_valor_en(text,date)') is null
     or not exists (select 1 from parametros_catalogo where parametro = 'practicante_base_preprofesional') then
    raise exception 'PARA. Faltan los parámetros del practicante (0574 y 0577).';
  end if;

  select count(*) into v_n from pg_proc
   where proname = 'fn_feriado_devengado_nucleo' and pronamespace = 'public'::regnamespace;
  if v_n <> 1 then
    raise exception 'PARA. fn_feriado_devengado_nucleo tiene % versiones (se esperaba 1).', v_n;
  end if;

  select prosrc into v_src from pg_proc
   where proname = 'fn_feriado_devengado_nucleo' and pronamespace = 'public'::regnamespace;

  -- Repegar es seguro: si ya está, no se compara nada.
  if position('CAMBIO 0625' in v_src) = 0 then
    v_sin := array_to_string(array(
               select regexp_replace(l, '[[:space:]]*--.*$', '')
                 from unnest(string_to_array(v_src, chr(10))) as l
                where btrim(l) not like '--%'), chr(10));
    -- Las cuatro formas del MISMO cuerpo de la 0505: tal cual, sin
    -- comentarios, y las dos pegadas desde Windows (ver CLAUDE.md).
    if md5(v_src) not in ('82178e2323a2182d7faacb21066a69bc', 'e652218286b71175eba7dbfa8e7b7dbf')
       and md5(v_sin) not in ('fffd6d3d55df9392f9dadb7d113a97e0', '0f0cbef203635986cd7a5c06aaf49358') then
      raise exception 'PARA. fn_feriado_devengado_nucleo de esta base no es la de la 0505 (md5 %, % caracteres, % sin comentarios). Pide el md5 a producción y reconstruye desde la vigente con donde-vive.sh.',
        md5(v_src), length(v_src), md5(v_sin);
    end if;
  end if;
end
$guardia$;

-- ── 1 · El cálculo del feriado, con la rama del practicante — sobre el cuerpo de la 0505 ──
CREATE OR REPLACE FUNCTION public.fn_feriado_devengado_nucleo(p_persona uuid, p_desde date, p_hasta date, p_dias integer, p_salario_asof date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_tope_dm int;
  v_out jsonb;
begin
  -- Sin guard de rol a proposito: ver la nota de fn_planilla_calcular_nucleo
  -- mas arriba en esta misma migracion, el mismo razonamiento aplica aca.
  -- La proteccion es revoke + funciones_nunca_para_authenticated, no un
  -- chequeo interno.

  select coalesce((valor->>'umbral_essalud')::int, 20) into v_tope_dm
  from configuracion where clave = 'descanso_medico_aviso_dias';
  if v_tope_dm is null then v_tope_dm := 20; end if;

  with pe as (
    select p.id, p.fecha_ingreso, p.fecha_cese, p.sueldo_fijo, p.en_planilla,
           -- CAMBIO 0625 · para la rama del practicante.
           (p.tipo_vinculo = 'practicante') as es_practicante,
           p.practicante_modalidad
    from personas p where p.id = p_persona
  ),
  fer_bloque as (
    select f.fecha,
           case when p_dias is not null then p_desde else coalesce(pp.fecha_ini, can.ini) end as b_ini,
           case when p_dias is not null then p_hasta else coalesce(pp.fecha_fin, can.fin) end as b_fin,
           case when p_dias is not null then p_dias
                else coalesce((pp.fecha_fin - pp.fecha_ini) + 1, (can.fin - can.ini) + 1) end as b_dias
    from feriados f
    left join periodos_planilla pp on p_dias is null and f.fecha between pp.fecha_ini and pp.fecha_fin
    cross join lateral (
      select (q.m + make_interval(days =>
                least(29, extract(day from (date_trunc('month', q.m) + interval '1 month - 1 day'))::int) - 1))::date as ini,
             (date_trunc('month', q.m + interval '1 month') + interval '27 days')::date as fin
      from (select case when extract(day from f.fecha) >= 29
                        then date_trunc('month', f.fecha::timestamp)
                        else date_trunc('month', f.fecha::timestamp) - interval '1 month' end as m) q
    ) can
    where f.fecha between p_desde and p_hasta
  ),
  bloque as (
    select distinct b.b_ini, b.b_fin, b.b_dias, 6.5 * b.b_dias as v_base
    from fer_bloque b
  ),
  horas_bloque as (
    select bq.b_ini, bq.b_fin, bq.b_dias, bq.v_base,
           coalesce(hh.horas_totales, 0) as horas_mes,
           case when pe.sueldo_fijo then 0
                else coalesce(hh.horas_totales / nullif(hh.dias_marcados, 0),
                              bq.v_base / nullif(labp.dias, 0),
                              0) * coalesce(vacd.dias, 0) end as horas_vacaciones,
           case when pe.sueldo_fijo then 0
                else coalesce(hh.horas_totales / nullif(hh.dias_marcados, 0),
                              bq.v_base / nullif(labp.dias, 0),
                              0) * coalesce(dmd.dias, 0) end as horas_descanso_medico,
           -- CAMBIO 0625 · la base del practicante (null para todos los demás,
           -- y para el practicante sin modalidad: ese cobra con la de todos).
           pr.base_periodo as prac_base_periodo,
           pr.dia          as prac_dia,
           pr.horas        as prac_horas
    from bloque bq
    cross join pe
    left join lateral (
      select coalesce(sum(coalesce(j.horas_trabajadas, 0)), 0) as horas_totales,
             count(*) filter (where coalesce(j.horas_trabajadas, 0) > 0) as dias_marcados
      from jornadas j
      where j.persona_id = pe.id and j.fecha between bq.b_ini and bq.b_fin
    ) hh on true
    -- ⇩⇩⇩ CAMBIO 0625 ⇩⇩⇩ LA HORA Y EL DÍA DEL PRACTICANTE. Los mismos cuatro
    -- parámetros que lee fn_planilla_calcular_nucleo (0577), con el valor que
    -- regía al empezar el periodo, y desde el mismo periodo (2026-10-29). Las
    -- horas son las PAGADAS: lo marcado con el tope semanal, lunes a domingo
    -- dentro del periodo — el mismo corte que el núcleo. `día` = base ÷ 6, de
    -- donde sale el 7.5 de la planilla (45 h ÷ 6 días).
    left join lateral (
      select pb.h_sem * bq.b_dias / 7.0 as base_periodo,
             pb.h_sem / 6.0             as dia,
             (select coalesce(sum(case when pb.tope is null or s.h <= pb.tope then s.h else pb.tope end), 0)
                from (select sum(coalesce(j.horas_trabajadas, 0)) as h
                        from jornadas j
                       where j.persona_id = pe.id and j.fecha between bq.b_ini and bq.b_fin
                       group by date_trunc('week', j.fecha)) s) as horas
        from (select case
                       when pe.practicante_modalidad = 'preprofesional' then fn_parametro_valor_en('practicante_base_preprofesional', bq.b_ini)
                       when pe.practicante_modalidad = 'profesional'    then fn_parametro_valor_en('practicante_base_egresado', bq.b_ini)
                     end as h_sem,
                     case
                       when pe.practicante_modalidad = 'preprofesional' then fn_parametro_valor_en('practicante_tope_preprofesional', bq.b_ini)
                       when pe.practicante_modalidad = 'profesional'    then fn_parametro_valor_en('practicante_tope_egresado', bq.b_ini)
                     end as tope) pb
       where pe.es_practicante and bq.b_ini >= date '2026-10-29' and pb.h_sem is not null
    ) pr on true
    -- ⇧⇧⇧ CAMBIO 0625 ⇧⇧⇧
    left join lateral (
      select count(*)::int as dias
      from generate_series(bq.b_ini, bq.b_fin, interval '1 day') d
      join lateral (
        select ha.dias_laborables, ha.horario_por_dia
        from horarios_asignados ha
        where ha.persona_id = pe.id and ha.vigente_desde <= d.d::date
        order by ha.vigente_desde desc limit 1
      ) hv on true
      where pe.en_planilla
        and exists (select 1 from vacaciones v
                     where v.persona_id = pe.id
                       and d.d::date between v.fecha_inicio and v.fecha_fin)
        and not exists (
              select 1 from jornadas j
              where j.persona_id = pe.id and j.fecha = d.d::date
                and j.horas_trabajadas is not null and j.horas_trabajadas > 0)
        and case when hv.horario_por_dia is not null
                 then hv.horario_por_dia ? (extract(dow from d.d)::int::text)
                 else extract(dow from d.d)::int = any(hv.dias_laborables) end
    ) vacd on true
    left join lateral (
      select count(*)::int as dias
      from (
        select dd.d::date as dia,
               row_number() over (partition by extract(year from dd.d) order by dd.d) as n
        from ausencias a
        join lateral generate_series(a.fecha_inicio, a.fecha_fin, interval '1 day') as dd(d) on true
        where a.persona_id = pe.id and a.tipo = 'descanso_medico' and a.anulada_at is null
          and a.aprobada_at is not null
      ) dm
      join lateral (
        select ha.dias_laborables, ha.horario_por_dia
        from horarios_asignados ha
        where ha.persona_id = pe.id and ha.vigente_desde <= dm.dia
        order by ha.vigente_desde desc limit 1
      ) hv on true
      where pe.en_planilla
        and dm.n <= v_tope_dm
        and dm.dia between bq.b_ini and bq.b_fin
        and not exists (select 1 from vacaciones v
                         where v.persona_id = pe.id
                           and dm.dia between v.fecha_inicio and v.fecha_fin)
        and not exists (
              select 1 from jornadas j
              where j.persona_id = pe.id and j.fecha = dm.dia
                and j.horas_trabajadas is not null and j.horas_trabajadas > 0)
        and case when hv.horario_por_dia is not null
                 then hv.horario_por_dia ? (extract(dow from dm.dia)::int::text)
                 else extract(dow from dm.dia)::int = any(hv.dias_laborables) end
    ) dmd on true
    left join lateral (
      select count(*)::int as dias
      from generate_series(bq.b_ini, bq.b_fin, interval '1 day') d
      join lateral (
        select ha.dias_laborables, ha.horario_por_dia
        from horarios_asignados ha
        where ha.persona_id = pe.id and ha.vigente_desde <= d.d::date
        order by ha.vigente_desde desc limit 1
      ) hv on true
      where case when hv.horario_por_dia is not null
                 then hv.horario_por_dia ? (extract(dow from d.d)::int::text)
                 else extract(dow from d.d)::int = any(hv.dias_laborables) end
    ) labp on true
  ),
  dias as (
    select fb.fecha,
           coalesce(hf.horas_trabajadas, 0) as horas_trabajadas,
           case when pe.en_planilla and tt.salario is not null and vin.vinculado
                then (case when pe.sueldo_fijo then 0
                           else 7.5 * (hb.horas_mes + hb.horas_vacaciones + hb.horas_descanso_medico)
                                / hb.v_base end) * tt.salario / hb.v_base
                -- ⇩ CAMBIO 0625 ⇩ EL PRACTICANTE: «feriados no laborables
                -- debidamente subvencionados» (Ley 28518 art. 42 inc. 4). La
                -- fórmula de arriba, sobre su hora y su día. Desde el feriado
                -- del 2026-11-29 en adelante (decidido por Felipe el
                -- 2026-11-28: lo ya pagado no se reabre).
                when pr.paga and tt.salario is not null and vin.vinculado
                then (case when pe.sueldo_fijo then 0
                           else pr.dia * pr.horas / pr.base end) * tt.salario / pr.base
                else 0 end as prorrateo,
           -- Sin cambio para el practicante: si trabaja el feriado cobra sus
           -- horas en el pago base, sin la sobretasa del art. 9 del D. Leg. 713.
           case when pe.en_planilla and tt.salario is not null and vin.vinculado
                then (case when ds.otorgado then 0 else coalesce(hf.horas_trabajadas, 0) end)
                     * tt.salario / hb.v_base
                else 0 end as sobretasa,
           case when pe.sueldo_fijo then 0
                when pr.paga then pr.dia * pr.horas / pr.base     -- CAMBIO 0625
                else 7.5 * (hb.horas_mes + hb.horas_vacaciones + hb.horas_descanso_medico)
                     / hb.v_base end as proporcional_horas,
           (tt.salario is null and vin.vinculado) as sin_salario,
           vin.antes_ingreso,
           vin.despues_cese,
           ds.otorgado as descanso_sustitutorio,
           ds.fecha_descanso,
           (pe.en_planilla or pr.paga) as en_planilla,   -- CAMBIO 0625 · «le corresponde el prorrateo»
           vin.vinculado
    from fer_bloque fb
    cross join pe
    -- ⇩⇩⇩ CAMBIO 0505 ⇩⇩⇩ ¿SEGUÍA VINCULADA ESE DÍA? Se pregunta UNA vez, aquí,
    -- y antes que el salario. Hasta la 0397 solo se miraba el ingreso: un
    -- feriado posterior al cese caía en «sin salario» porque la baja (0415)
    -- cierra el tramo ese día, y la planilla lo acusaba como dato que falta.
    -- No falta nada: ese día ya no era parte del equipo, y no se le paga
    -- (decidido por Felipe el 2026-10-02; ver la cabecera). El cese es el
    -- último día trabajado, inclusive — el mismo corte que la 0418 y
    -- fn_liquidacion («ni un día más»).
    cross join lateral (
      select fb.fecha < pe.fecha_ingreso                                as antes_ingreso,
             coalesce(fb.fecha > pe.fecha_cese, false)                  as despues_cese,
             fb.fecha >= pe.fecha_ingreso
               and (pe.fecha_cese is null or fb.fecha <= pe.fecha_cese) as vinculado
    ) vin
    join horas_bloque hb on hb.b_ini = fb.b_ini and hb.b_fin = fb.b_fin
    -- ⇩ CAMBIO 0625 ⇩ ¿Se le paga el feriado como practicante, y con qué base?
    -- Con modalidad: la suya. Sin modalidad: la de todos (7.5 h y 6.5 × días),
    -- porque así se le paga el resto del periodo.
    cross join lateral (
      select pe.es_practicante and fb.fecha >= date '2026-11-29' as paga,
             coalesce(hb.prac_dia, 7.5)                          as dia,
             coalesce(hb.prac_base_periodo, hb.v_base)           as base,
             coalesce(hb.prac_horas, hb.horas_mes)               as horas
    ) pr
    left join lateral (
      select a.salario_mensual_soles as salario
      from asignaciones_salario a
      where a.persona_id = pe.id
        -- ⇩⇩⇩ CAMBIO 0338 ⇩⇩⇩ p_salario_asof, si se pasa, congela la fecha
        -- de referencia del sueldo en vez de usar el día del feriado.
        and a.vigente_desde <= coalesce(p_salario_asof, fb.fecha)
        and (a.vigente_hasta is null or a.vigente_hasta >= coalesce(p_salario_asof, fb.fecha))
      order by a.vigente_desde desc limit 1
    ) tt on true
    left join jornadas hf on hf.persona_id = pe.id and hf.fecha = fb.fecha
    left join lateral (
      select true as otorgado, d.fecha_descanso_sustitutorio as fecha_descanso
      from feriados_descanso_sustitutorio d
      where d.persona_id = pe.id and d.fecha_feriado = fb.fecha and d.estado = 'OTORGADO'
      limit 1
    ) ds on true
    where not exists (
      select 1 from ausencias a
      where a.persona_id = pe.id and a.tipo = 'maternidad' and a.anulada_at is null
        and a.subsidio_diario is not null
        and a.aprobada_at is not null
        and fb.fecha between a.fecha_inicio and a.fecha_fin
    )
  )
  select jsonb_build_object(
    'monto',          coalesce(sum(prorrateo + sobretasa), 0),
    'prorrateo',      coalesce(sum(prorrateo), 0),
    'sobretasa',      coalesce(sum(sobretasa), 0),
    'sin_tramo',      count(*) filter (where sin_salario),
    -- CAMBIO 0505 · «no corresponde» es antes del ingreso O después del cese.
    'no_corresponde', count(*) filter (where antes_ingreso or despues_cese),
    'compensados',    count(*) filter (where descanso_sustitutorio),
    'detalle', coalesce(jsonb_agg(jsonb_build_object(
        'fecha', fecha,
        'horas_trabajadas', horas_trabajadas,
        'proporcional_horas', case when en_planilla and vinculado
                                   then round(proporcional_horas, 2) else 0 end,
        'monto', prorrateo + sobretasa,
        'sin_salario', sin_salario,
        'antes_ingreso', antes_ingreso,
        'despues_cese', despues_cese,                    -- CAMBIO 0505
        'descanso_sustitutorio', descanso_sustitutorio,
        'descanso_fecha', fecha_descanso
      ) order by fecha), '[]'::jsonb)
  ) into v_out
  from dias;

  return v_out;
end;
$function$;

insert into migraciones_aplicadas (numero, nombre)
values (625, 'el_practicante_cobra_sus_feriados_subvencionados')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

-- ── COMPROBACIÓN ────────────────────────────────────────────────────────────
select
  position('CAMBIO 0625' in prosrc) > 0 as tiene_la_rama_del_practicante,
  (select count(*) from pg_proc where proname = 'fn_feriado_devengado_nucleo') as una_sola_version,
  has_function_privilege('authenticated', 'fn_feriado_devengado_nucleo(uuid, date, date, integer, date)', 'execute')
    as navegador_puede_llamarla_debe_ser_false,
  md5(prosrc) as md5_final,
  length(prosrc) as largo_final
from pg_proc where proname = 'fn_feriado_devengado_nucleo';

select numero, nombre from migraciones_aplicadas where numero = 625;
