-- ============================================================================
-- 0642 — La planilla paga la jornada pactada: un sueldo fijo, menos lo no trabajado
-- ============================================================================
--
-- QUÉ PROMETE
--   Que una integrante con jornada pactada (0641) —hoy 37 horas semanales por
--   S/ 1,300, tres personas de Tienda TRU desde el 2027-01-01— cobre:
--
--       su sueldo del periodo ENTERO  si cumple todo lo que le tocaba,
--       menos  (horas que le tocaban y no trabajó) × (sueldo ÷ horas que le
--       tocaban en el periodo)
--
--   Es decir: 1,300 exactos cumpliendo; si falta un día de 6 h 10 min en un
--   periodo de 31 días (160.33 h programadas, 26 días), 1,300 − 6.1667 ×
--   (1,300 ÷ 160.33) = 1,250.00. Una tardanza o una salida temprano resta sus
--   minutos, igual. «Le tocaban» sale de `fn_horas_programadas_dia` (0641): el
--   turno del día, o el horario por día.
--
--   Y todo lo demás sigue como ya estaba, porque el pago de siempre es por hora
--   y esto solo le cambia a esas personas el DIVISOR y el TOPE DEL DÍA:
--     · Vacaciones, descanso médico y licencias con goce siguen pagándose al
--       promedio de lo que se le pagó por día trabajado (0177, 0254, 0314):
--       con el divisor nuevo ese promedio ya es el de su jornada pactada.
--     · Lo que marque POR ENCIMA de lo que le tocaba ese día no se paga solo:
--       queda en `horas_sobre_tope` de su fila (su contrato dice que solo se
--       pagan horas adicionales con autorización escrita). Un día que no le
--       tocaba y trabajó tampoco se paga solo. LA EXCEPCIÓN: las horas que DO
--       registró con `fn_autorizar_horas` (0641: recuperación de horas o día
--       adicional) cuentan como programadas ESE día, y se pagan a la hora base:
--       así una hora recuperada compensa la que se descontó.
--     · El feriado que le tocaba trabajar y no trabajó se acredita ESE día
--       (horas que le tocaban × valor de su hora), porque ya es parte del
--       sueldo mensual; en su día libre no suma nada. Si lo trabaja cobra su
--       hora, el feriado remunerado y la sobretasa del 100 %: el triple de
--       siempre. La sobretasa usa su hora, no la de 6.5 × días.
--     · Las vacaciones, el descanso médico y las licencias con goce valen lo que le
--       tocaba ESE día × su hora (no el promedio de lo que marcó, que un día
--       parcial arrastraba, ni el calendario base, que Turnos pisa); un feriado
--       dentro de ellas lo acredita el feriado y no se paga dos veces.
--     · EsSalud y pensión salen de ese mismo pago base y acompañan solos.
--       La gratificación y la CTS DE LA PLANILLA (provisión del periodo) también.
--       NO así por completo `fn_provisiones` (pantalla Provisiones: el periodo en
--       curso sale del núcleo, los meses ya cerrados los rehace por horas) ni
--       `fn_grati_cts_periodo` (la propuesta de julio y diciembre): medido con seis
--       meses de marcas, dan lo mismo con pacto que sin pacto, unos S/ 122 menos
--       de gratificación por semestre que lo que provisiona la planilla.
--       PENDIENTE antes de la
--       gratificación de julio de 2027: se anota en docs/estado.md.
--
--   Para todos los demás NO cambia nada, ni un céntimo: sin jornada pactada
--   (o sin horario cargado, o con ingreso a mitad del periodo) cada línea
--   nueva vale `coalesce(…, lo de siempre)`. Se midió contra la prueba 466
--   (practicante) y la de planilla antes y después.
--
--   Lo único que cambia para TODOS es el JSON de la fila, que gana claves nuevas
--   (nulas salvo para quien tiene pacto, y `jornada_pactada_sin_horario` = false)
--   y por tanto también el que se congela al pagar. `dias_marcados` (el divisor
--   del valor de un día de vacaciones o descanso médico) pasa a contar solo los
--   días con algo pagable (`d.f > 0`): para quien no tiene pacto f vale 1 siempre,
--   y para el practicante nunca vale 0, así que no cambia; con pacto, un día
--   marcado que no le tocaba no diluye el valor de su día de vacaciones.
--
--   La fila de planilla suma cuatro datos para quien tiene pacto:
--   `jornada_pactada_horas` (37), `horas_programadas_periodo` (lo que Turnos le
--   cargó), `horas_pactadas_periodo` (37 × días ÷ 7: lo que dice el contrato) y
--   `jornada_pactada_sin_horario`. `horas_pagadas` y `horas_sobre_tope` también
--   se informan para ellas (hasta hoy solo los practicantes).
--
-- QUÉ ASUME
--   · La 0641 ya está pegada (tabla y funciones). Si no, la planilla falla al
--     calcular: se pega SIEMPRE después de la 0641.
--   · El horario de la persona en Turnos suma lo pactado. Si suma más (39 h con
--     un pacto de 37) el sueldo se divide por 39 y cada hora faltada vale
--     menos; si suma menos, vale más y cumpliendo cobraría igual 1,300. Para que
--     no pase en silencio, la fila trae lo pactado y lo programado lado a lado.
--   · Las horas marcadas (`jornadas.horas_trabajadas`) vienen netas de las
--     salidas temporales, y las que le tocaban, netas del refrigerio del
--     horario: la misma convención de la 0445. Si el horario dice refrigerio 0 y
--     la persona se marca para almorzar, esas horas se le restan.
--   · Un periodo se rige por la jornada vigente a su CIERRE (la lógica de la
--     gratificación y la CTS, 0338). El pacto «desde el 1 de enero» rige el
--     periodo 29-dic → 28-ene entero.
--   · Quien trabaja un día que NO le tocaba no cobra esas horas en el pago base
--     (se informan); sí cobra la sobretasa legal del 100 % si fue su descanso
--     semanal o un feriado, a su hora (sueldo ÷ horas del periodo), porque esa
--     la devenga la ley y no la autorización. Las horas en sí solo se pagan si
--     DO las autorizó antes con `fn_autorizar_horas`.
--   · Solo vínculo `planilla`: la preselección (`prueba`) se paga lo trabajado y
--     no recibe pacto (0641).
--   · La fila trae `horas_semana_cargadas`: lo que Turnos le cargó por semana
--     (promedio de 4 semanas exactas). Si no suma lo pactado, el sueldo se divide
--     entre el número equivocado: la planilla lo avisa antes de pagar.
--   · Quien cesa a mitad de periodo conserva el divisor del periodo ENTERO: el
--     cese cierra su horario, y `fn_horas_programadas_dia` sigue leyendo el
--     último que hubo. Un horario cargado tarde (o solo turnos sueltos) no tiene
--     divisor fiable: base 0, se paga como siempre y la fila lo avisa.
--   · Vacaciones, descanso médico y licencias valen, cada día, lo que le tocaba ESE
--     día × el sueldo vigente ESE día (no el del cierre): una subida a mitad de
--     periodo no cambia lo ya tomado. Un hueco entre dos horarios de alguien que sigue
--     activa no se rellena ni se descuenta (sin horario no le tocaba nada).
--   · Redondeo: las marcas guardan 2 decimales y su hora vale 1,300 ÷ horas del
--     periodo; con horarios que redondean hacia abajo puede faltar hasta S/ 0.72
--     al mes. Con los de hoy (6 h 10 min × 6) cumpliendo da 1,300.00 exacto.
--   · Las horas por encima de lo programado (sobretiempo al 25/35 %, descanso
--     semanal trabajado al 100 %) cobran su RECARGO a su hora aunque la hora base
--     no se pague sin autorización: la sobretasa la devenga la ley. DO decide si
--     autoriza la hora base con `fn_autorizar_horas`.
--   · Las liquidaciones llaman a este mismo núcleo: quien cesa a mitad de periodo
--     cobra lo trabajado hasta el cese entre las horas del periodo ENTERO.
--
-- DECIDÍ: cambiar el divisor y el tope del día dentro del mecanismo que ya usa
--   el practicante, y dejar a la planilla pagar por horas con un valor de hora
--   distinto para estas personas.
-- DESCARTÉ: (a) `sueldo_fijo` —no descuenta faltas ni tardanzas, y deja a la
--   persona fuera de la detección de faltas—; (b) un descuento aparte sobre un
--   sueldo fijo —obliga a rehacer la base de pensión y las provisiones, que hoy
--   salen de las horas pagadas—; (c) la base de 37 h del practicante —con
--   periodos de 29 a 31 días las horas programadas varían de 160 a 166 y el
--   sueldo saldría de 1,272 a 1,321, no 1,300—.
-- SE ROMPE SI: (1) el horario cargado no suma lo pactado; (2) alguien trabaja
--   un día que no le tocaba y espera que se le pague solo —se informa, no se
--   paga—; (3) una persona con pacto no tiene horario cargado: cobra como
--   siempre y su fila dice `jornada_pactada_sin_horario`; (4) cambia la cascada
--   de «qué le tocaba» en TypeScript y no en `fn_horas_programadas_dia`.
--
-- md5 de partida: fn_planilla_calcular_nucleo db8403030e17ee2ded36e9579008e542
--   (128 381 caracteres) y fn_feriado_devengado_nucleo
--   3da304eb822e1b182e1a8bf01a121bc9 (14 065), los de producción medidos el
--   2026-12-18; coinciden con la 0627 y la 0626 byte por byte.
--
-- CÓMO SE REVIERTE
--   Sin tocar las funciones: desde la pantalla Disponibilidad con una sesión de
--   DO o admin, «Deshacer el pacto» devuelve a esa persona a la fórmula de
--   siempre desde esa fecha (la función no se puede llamar desde el SQL Editor:
--   ver el encabezado de la 0641 para el `insert` de emergencia). Para volver al
--   texto anterior de las dos funciones, repegar sus cuerpos de la 0627 y la 0626.
-- ============================================================================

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
           pr.horas        as prac_horas,
           -- CAMBIO 0642 · las horas que le tocaban en el periodo (null sin jornada pactada).
           jpf.base_periodo as jp_base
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
    -- ⇩ CAMBIO 0642 ⇩ La MISMA pregunta que le hace la planilla, a la misma función: así
    -- el feriado y el sueldo no pueden discrepar sobre si esta persona tiene pacto.
    left join lateral (
      select jj.base_periodo
        from fn_jornada_pactada_en(pe.id, bq.b_ini, bq.b_dias) jj
       where jj.base_periodo > 0
    ) jpf on true
  ),
  dias as (
    select fb.fecha,
           coalesce(hf.horas_trabajadas, 0) as horas_trabajadas,
           case when hb.jp_base is not null and pe.en_planilla and tt.salario is not null and vin.vinculado
                -- CAMBIO 0642 · con jornada pactada el feriado que le tocaba trabajar y no trabajó ya
                -- es parte de su sueldo mensual: se le acredita ESE día (lo que le tocaba × el valor
                -- de su hora), no el promedio del equipo. Un feriado en su día libre no suma nada. Si
                -- lo trabaja, el pago base le paga la hora, esto es el feriado remunerado y abajo va la
                -- sobretasa: el triple de siempre.
                then fn_horas_programadas_dia(pe.id, fb.fecha) * tt.salario / hb.jp_base
                when pe.en_planilla and tt.salario is not null and vin.vinculado
                then (case when pe.sueldo_fijo then 0
                           else 7.5 * (hb.horas_mes + hb.horas_vacaciones + hb.horas_descanso_medico)
                                / hb.v_base end) * tt.salario / hb.v_base
                -- ⇩ CAMBIO 0625 ⇩ EL PRACTICANTE: «feriados no laborables
                -- debidamente subvencionados» (Ley 28518 art. 42 inc. 4). La
                -- fórmula de arriba, sobre su hora y su día. Desde el feriado
                -- del 2026-10-29 en adelante: el periodo abierto (CAMBIO 0626;
                -- la 0625 decía 2026-11-29). Lo ya pagado no se reabre.
                when pr.paga and tt.salario is not null and vin.vinculado
                then (case when pe.sueldo_fijo then 0
                           else pr.dia * pr.horas / pr.base end) * tt.salario / pr.base
                else 0 end as prorrateo,
           -- Sin cambio para el practicante: si trabaja el feriado cobra sus
           -- horas en el pago base, sin la sobretasa del art. 9 del D. Leg. 713.
           case when pe.en_planilla and tt.salario is not null and vin.vinculado
                then (case when ds.otorgado then 0 else coalesce(hf.horas_trabajadas, 0) end)
                     * tt.salario / coalesce(hb.jp_base, hb.v_base)   -- CAMBIO 0642
                else 0 end as sobretasa,
           case when pe.sueldo_fijo then 0
                when hb.jp_base is not null then fn_horas_programadas_dia(pe.id, fb.fecha)   -- CAMBIO 0642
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
      select pe.es_practicante and fb.fecha >= date '2026-10-29' as paga,   -- CAMBIO 0626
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

CREATE OR REPLACE FUNCTION public.fn_planilla_calcular_nucleo(p_ini date, p_fin date, p_periodo_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_dias int; v_base numeric;
  v_dias_periodo int;                        -- CAMBIO 0239
  v_feriados jsonb; v_out jsonb; v_prov jsonb;
  v_f_grati numeric; v_f_cts numeric; v_f_vacas numeric;
  v_f_be numeric;   -- CAMBIO 0134: tasa de la bonificacion extraordinaria
  v_asig numeric; v_anio int; v_mes int;
  v_movilidad numeric; v_tasa_afp numeric;   -- CAMBIO 0110
  v_tope_dm int;   -- CAMBIO 0254
  v_exige_decl numeric;                      -- CAMBIO 0159
  v_sexto_cts numeric;                       -- CAMBIO 0112
  v_rmv numeric; v_tasa_essalud numeric;     -- CAMBIO 0116
  v_tasa_4ta numeric; v_tope_4ta numeric;    -- CAMBIO 0245
begin
  -- SIN guard de identidad acá, A PROPÓSITO — y comprobado antes de dejarlo
  -- así, no supuesto. Se probó (docker exec, Postgres local) que dentro de
  -- una función SECURITY DEFINER `current_user` es SIEMPRE el dueño
  -- (postgres), la llame quien la llame, directo o anidado: un guard tipo
  -- "current_user <> 'postgres'" —que el primer diseño de esta migración
  -- copiaba del idioma de la 0296— NUNCA dispara aquí, porque esta función
  -- ES SECURITY DEFINER (0296 protegía un TRIGGER, que no lo es). Ponerlo
  -- habría sido un cinturón decorativo: parece que protege y no protege nada.
  --
  -- La defensa real es la misma que ya usa `fn_planilla_congelar` (0096)
  -- para el mismo problema — nunca conceder EXECUTE a `authenticated`, sin
  -- necesitar un chequeo interno: el dueño de la función (y quien ya está
  -- corriendo como el dueño, por venir de OTRA función SECURITY DEFINER)
  -- siempre puede llamarla sin permiso explícito; `authenticated` sin grant
  -- no puede ni intentarlo — Postgres se lo niega antes de entrar acá. Ver
  -- el revoke y la lista negra en la sección siguiente de esta migración.

  -- ── CAMBIO 0239 ──────────────────────────────────────────────────────────
  -- El rango decide QUÉ entra (marcas, feriados). El periodo decide CUÁNTO vale
  -- una hora. Estaban conflatados en una sola variable, así que un rango corto
  -- encarecía la hora en vez de cobrar menos días.
  --
  -- Solo se corrige cuando la llamada declara a qué periodo pertenece el rango.
  -- `fn_simular_planilla` pasa null a propósito —simula un rango libre, que no
  -- es el trozo de ningún periodo— y ahí el divisor sigue siendo el del rango.
  v_dias := (p_fin - p_ini) + 1;

  if p_periodo_id is not null then
    select (pp.fecha_fin - pp.fecha_ini) + 1
      into v_dias_periodo
      from periodos_planilla pp
     where pp.id = p_periodo_id;

    if v_dias_periodo is not null and v_dias_periodo > 0 then
      v_dias := v_dias_periodo;
    end if;
  end if;

  v_base := 6.5 * v_dias;
  v_anio := extract(year from p_fin)::int;
  v_mes := extract(month from p_fin)::int;

  select valor into v_prov from configuracion where clave = 'planilla_provisiones';
  if v_prov is null then
    v_prov := '{"gratificacion": 0.08333, "cts": 0.04167, "vacaciones": 0.04167}'::jsonb;
  end if;
  v_f_grati := coalesce((v_prov->>'gratificacion')::numeric, 0);
  v_f_cts := coalesce((v_prov->>'cts')::numeric, 0);
  v_f_vacas := coalesce((v_prov->>'vacaciones')::numeric, 0);

  -- ⇩⇩⇩ CAMBIO 0134 ⇩⇩⇩ LA BONIFICACION EXTRAORDINARIA DE LA LEY 30334.
  -- Versionada en parametros_laborales y no clavada en el codigo, por el mismo
  -- motivo que la movilidad (0118) y la asignacion familiar (0122): es una tasa
  -- legal, y el dia que cambie los periodos ya pagados no pueden moverse.
  -- Es 6.75 % para quien esta afiliado a una EPS. Hoy nadie lo esta y el sistema
  -- no tiene ese campo; cuando lo tenga, esta lectura pasa a ser por persona.
  select pl.valor into v_f_be
  from parametros_laborales pl
  where pl.clave = 'bonificacion_extraordinaria'
    and pl.vigente_desde <= p_fin
    and (pl.vigente_hasta is null or pl.vigente_hasta >= p_fin)
  order by pl.vigente_desde desc
  limit 1;
  if v_f_be is null then v_f_be := 0.09; end if;
  -- CAMBIO 0112 — el sexto de la gratificación en la base de la CTS (Art. 16
  -- D.S. 001-97-TR). Arranca en 0: sin la clave, la CTS sale como hoy.
  v_sexto_cts := coalesce((v_prov->>'sexto_cts')::numeric, 0);

  -- ⇩⇩⇩ CAMBIO 0122 ⇩⇩⇩ LA ASIGNACIÓN FAMILIAR, CON VIGENCIA.
  --
  -- Es el 10% de la RMV (Ley 25129), así que SUBE CUANDO SUBE LA RMV. El 28 de
  -- julio de 2026 se anunció el alza a S/1,300, que la llevaría de S/113 a S/130.
  --
  -- Hasta esta migración el monto vivía en 'configuracion' como un escalar SIN
  -- FECHA. El día que alguien lo actualizara a 130, TODOS los periodos ya pagados
  -- se recalcularían con el valor nuevo y las boletas viejas dejarían de
  -- reproducirse. Es el mismo defecto que ya nos mordió con tasa_afp y que la 0116
  -- y la 0118 resolvieron para la RMV, el EsSalud y la movilidad. A esta se le
  -- pasó, y se arregla ANTES de que salga la norma y no después.
  --
  -- Acá la lectura es exacta: un periodo de planilla tiene una sola asignación
  -- vigente, la del cierre, y los 15 usos de v_asig pertenecen al mismo periodo.
  select pl.valor into v_asig
  from parametros_laborales pl
  where pl.clave = 'asignacion_familiar'
    and pl.vigente_desde <= p_fin
    and (pl.vigente_hasta is null or pl.vigente_hasta >= p_fin)
  order by pl.vigente_desde desc
  limit 1;

  -- Respaldo, para que una base sin la fila se comporte igual que antes.
  if v_asig is null then
    select coalesce((valor->>'monto')::numeric, 113.00) into v_asig
    from configuracion where clave = 'asignacion_familiar';
  end if;
  if v_asig is null then v_asig := 113.00; end if;

  -- ⇩⇩⇩ CAMBIO 0110 ⇩⇩⇩ Las dos viven en configuracion, no en el código.
  --
  -- AMBAS ARRANCAN EN CERO A PROPÓSITO. Si las claves no existen, la movilidad
  -- y el descuento de AFP salen 0 y NINGÚN pago se mueve: esta migración se puede
  -- pegar en producción sin que nadie cobre un sol distinto. Se activan con dos
  -- UPDATE cuando Felipe decida, no al aplicar la migración.
  --
  --   update configuracion set valor = '{"monto": 12.50}'::jsonb
  --    where clave = 'movilidad_diaria';
  --   update configuracion set valor = '{"tasa": 0.13}'::jsonb
  --    where clave = 'tasa_afp';
  --
  -- La tarifa vive en configuracion porque los pasajes cambian (Trujillo pasó de
  -- S/2.50 a S/2.00 en junio de 2026) y la tasa de AFP porque varía por AFP:
  -- entre 12.84% (Habitat) y 13.06% (Profuturo). El 13% es el techo práctico.
  -- ⇩⇩⇩ CAMBIO 0118 ⇩⇩⇩ LA TARIFA DE MOVILIDAD, CON VIGENCIA Y CON SUSTENTO.
  --
  -- Antes salía de 'configuracion', que guarda valores globales SIN fecha. El día
  -- que la tarifa cambie —y va a cambiar, porque sigue al pasaje— ese valor único
  -- recalcularía TODOS los periodos ya pagados. Es el mismo defecto que ya nos
  -- mordió con tasa_afp y que la 0116 evitó para la RMV.
  --
  -- Ahora sale de parametros_laborales, eligiendo la fila vigente al FIN del
  -- periodo. Cuando el pasaje suba se cierra la fila con vigente_hasta y se abre
  -- otra: el pasado queda intacto y el porqué de cada tarifa queda archivado en
  -- la columna 'sustento' de su propia fila.
  --
  -- Se conserva la lectura de 'configuracion' como respaldo, para que una base
  -- que aún no tenga la fila siga comportándose igual que antes.
  -- ⇩⇩⇩ CAMBIO 0159 ⇩⇩⇩ ¿Se exige la declaración de ruta en este periodo?
  -- Se lee al FIN del periodo, igual que la tarifa: un parámetro versionado que
  -- vale 0 mientras el candado está apagado. Los periodos ya pagados no cambian
  -- por encenderlo — es el mismo blindaje que la 0115 usó con la pensión.
  select pl.valor into v_exige_decl
  from parametros_laborales pl
  where pl.clave = 'movilidad_exige_declaracion'
    and pl.vigente_desde <= p_fin
    and (pl.vigente_hasta is null or pl.vigente_hasta >= p_fin)
  order by pl.vigente_desde desc
  limit 1;
  if v_exige_decl is null then v_exige_decl := 0; end if;

  -- ⇩⇩⇩ CAMBIO 0166 ⇩⇩⇩ EL RESPALDO TIENE QUE SER LA FILA GENERAL, NO UNA CUALQUIERA.
  --
  -- Faltaba `sede_codigo is null`. Sin eso esta consulta miraba TODAS las filas
  -- de movilidad y se quedaba con la de fecha mas reciente: las de AQP, LIM y
  -- TRU son del 2026-07-29 y la general es del 2020, asi que el respaldo se
  -- quedaba con el pasaje de una ciudad cualquiera —la que el motor devolviera
  -- primero entre las tres empatadas— en vez de con el cero de la fila general.
  --
  -- Efecto real: quien esta en una sede sin tarifa propia no cobraba S/ 0.00,
  -- cobraba el pasaje de otra ciudad. Un cero se ve y se corrige; un monto
  -- plausible de otra ciudad no se nota nunca. Y es justo lo que el Exp.
  -- 01038-2019 castiga: un monto que no atiende a ningun criterio objetivo.
  --
  -- Encontrado el 2026-08-05 auditando esta misma migracion contra el Postgres
  -- local: el caso de control —Central sin sede fisica— debia dar 0.00 y dio
  -- 10.00. No lo encontro nadie leyendo; lo encontro correr el calculo.
  select pl.valor into v_movilidad
  from parametros_laborales pl
  where pl.clave = 'movilidad_diaria'
    and pl.sede_codigo is null
    and pl.vigente_desde <= p_fin
    and (pl.vigente_hasta is null or pl.vigente_hasta >= p_fin)
  order by pl.vigente_desde desc
  limit 1;

  if v_movilidad is null then
    select coalesce((valor->>'monto')::numeric, 0) into v_movilidad
    from configuracion where clave = 'movilidad_diaria';
  end if;
  if v_movilidad is null then v_movilidad := 0; end if;

  -- CAMBIO 0254 · El tope del RIT art. 31 f): CAYLA asume los primeros 20 dias
  -- de incapacidad del ANO CALENDARIO; del 21 en adelante subsidia EsSalud. Se
  -- lee de la misma clave que ya usa el aviso de la 0197, para que no haya dos
  -- numeros distintos diciendo lo mismo.
  select coalesce((valor->>'umbral_essalud')::int, 20) into v_tope_dm
  from configuracion where clave = 'descanso_medico_aviso_dias';
  if v_tope_dm is null then v_tope_dm := 20; end if;

  select coalesce((valor->>'tasa')::numeric, 0) into v_tasa_afp
  from configuracion where clave = 'tasa_afp';
  if v_tasa_afp is null then v_tasa_afp := 0; end if;

  -- ⇩⇩⇩ CAMBIO 0116 ⇩⇩⇩ EL ESSALUD, DESDE UNA TABLA VERSIONADA.
  --
  -- La RMV y la tasa NO van en 'configuracion' a propósito. Esa tabla guarda
  -- valores globales SIN fecha, así que el día que la RMV suba de 1,130 a 1,200
  -- todos los periodos ya pagados se recalcularían con el valor nuevo — el mismo
  -- defecto que tenían movilidad_diaria y tasa_afp. Aquí se elige la fila vigente
  -- al FIN del periodo, que además es lo que manda la norma: el piso se congela
  -- con la RMV vigente al último día calendario del período declarado.
  select pl.valor into v_rmv
  from parametros_laborales pl
  where pl.clave = 'rmv'
    and pl.vigente_desde <= p_fin
    and (pl.vigente_hasta is null or pl.vigente_hasta >= p_fin)
  order by pl.vigente_desde desc
  limit 1;
  if v_rmv is null then v_rmv := 0; end if;

  select pl.valor into v_tasa_essalud
  from parametros_laborales pl
  where pl.clave = 'tasa_essalud'
    and pl.vigente_desde <= p_fin
    and (pl.vigente_hasta is null or pl.vigente_hasta >= p_fin)
  order by pl.vigente_desde desc
  limit 1;
  if v_tasa_essalud is null then v_tasa_essalud := 0; end if;

  -- ⇩⇩⇩ CAMBIO 0245 ⇩⇩⇩ LA RETENCIÓN DE RENTA DE CUARTA CATEGORÍA.
  --
  -- Las dos van a parametros_laborales y no clavadas en el código, por el
  -- mismo motivo que la RMV (0116) y la asignación familiar (0122): son
  -- cifras que SUNAT mueve, y el día que se muevan los periodos ya pagados
  -- no pueden recalcularse solos. Se lee la fila vigente al FIN del periodo.
  --
  -- LA TASA ARRANCA EN 0 SI LA FILA NO EXISTE, igual que la movilidad y la
  -- AFP de la 0110: una base sin las filas se comporta EXACTAMENTE como
  -- antes de esta migración.
  select pl.valor into v_tasa_4ta
  from parametros_laborales pl
  where pl.clave = 'retencion_4ta_tasa'
    and pl.vigente_desde <= p_fin
    and (pl.vigente_hasta is null or pl.vigente_hasta >= p_fin)
  order by pl.vigente_desde desc
  limit 1;
  if v_tasa_4ta is null then v_tasa_4ta := 0; end if;

  -- El tope arranca ALTÍSIMO si la fila no existe, y no en 0: un tope en 0
  -- haría que la regla automática retuviera a todo el mundo. El respaldo de
  -- un parámetro que EXCLUYE tiene que caer del lado que no cobra de más.
  select pl.valor into v_tope_4ta
  from parametros_laborales pl
  where pl.clave = 'retencion_4ta_tope'
    and pl.vigente_desde <= p_fin
    and (pl.vigente_hasta is null or pl.vigente_hasta >= p_fin)
  order by pl.vigente_desde desc
  limit 1;
  if v_tope_4ta is null then v_tope_4ta := 9999999; end if;

  select coalesce(jsonb_agg(jsonb_build_object('fecha', f.fecha, 'nombre', f.nombre) order by f.fecha), '[]'::jsonb)
    into v_feriados
  from feriados f
  where f.fecha between p_ini and p_fin;

  with pers as (
    select p.id, p.nombres, p.apellidos, p.estado, p.con_hijos,
           -- ⇩⇩⇩ CAMBIO 0537 ⇩⇩⇩ LA ASIGNACIÓN FAMILIAR SE PAGA CUANDO HAY CONTRATO.
           --
           -- Quien está en vínculo «Prueba» —en curso, o cerrada como «no apto»— no
           -- cobra la asignación familiar: solo lo que trabajó. Cuando se firma el
           -- contrato su vínculo pasa a «Planilla» y la cobra desde ese periodo.
           -- Decidido con Felipe el 2026-10-19.
           --
           -- Medido en el clon antes de este cambio: una persona de prueba con
           -- hijos y UN día trabajado cobraba S/41,00 por sus horas y S/123,00 de
           -- asignación, o sea que la asignación era el 75 % de lo que recibía.
           --
           -- `con_hijos` NO se toca: sigue diciendo la verdad (la boleta puede
           -- explicar «tiene hijos, la cobra al firmar el contrato»). Lo que cambia
           -- es la pregunta de PAGO, que se dice aquí una sola vez y la leen las
           -- ocho líneas de abajo — la regla de la 0192, que lo dijo de la base.
           (p.con_hijos and p.tipo_vinculo is distinct from 'prueba') as cobra_asignacion,
           p.fecha_ingreso, p.fecha_cese, p.sueldo_fijo,
           p.sueldo_base_legal,   -- CAMBIO 0105
           -- ⇩⇩⇩ CAMBIO 0261 ⇩⇩⇩ EL RÉGIMEN QUE TENÍA EN **ESE** PERIODO.
           --
           -- Antes decía `p.regimen_pension` a secas: el valor de HOY aplicado a
           -- cualquier periodo. La TASA sí estaba versionada por fecha desde la
           -- 0114/0115; la PERTENENCIA de la persona a un régimen, no. Así que
           -- recalcular un mes viejo mezclaba el régimen de hoy con la tasa de
           -- entonces, y el resultado no era ninguno de los dos.
           --
           -- Es el mismo defecto que la 0116 evitó para la RMV y la 0118 para la
           -- movilidad, una capa más arriba: allá el valor global no tenía fecha,
           -- aquí la tenía el valor y no la pertenencia.
           --
           -- SE ANCLA AL CIERRE DEL PERIODO, exactamente igual que la tasa mil
           -- líneas más abajo, y eso es a propósito: leer el régimen en una fecha
           -- y su tasa en otra puede emparejar un régimen con una tasa que nunca
           -- coexistieron.
           --
           -- EL COALESCE ES EL RESPALDO Y NO SOBRA: quien no tenga historial se
           -- comporta EXACTAMENTE igual que antes de esta migración. Por eso
           -- aplicarla no mueve un céntimo de nadie el día que se pega.
           coalesce(
             (select h.regimen
                from asignaciones_regimen_pension h
               where h.persona_id = p.id
                 and h.vigente_desde <= p_fin
                 and (h.vigente_hasta is null or h.vigente_hasta >= p_fin)
               order by h.vigente_desde desc
               limit 1),
             p.regimen_pension) as regimen_pension,   -- CAMBIO 0114 · 0261
           p.tipo_vinculo, p.en_planilla,   -- CAMBIO 0117
           p.practicante_modalidad,   -- CAMBIO 0575 · la modalidad decide la base del practicante (30 h o 45 h)
           p.personal_direccion,  -- CAMBIO 0187 · art. 5 D.S. 007-2002-TR
           p.retencion_4ta, p.constancia_4ta_hasta,   -- CAMBIO 0245
           s.codigo as sede,
           -- CAMBIO 0166 · la sede que decide la MOVILIDAD es donde la persona
           -- trabaja de verdad, no su area administrativa. Central no es una
           -- ciudad: es un rotulo. Quien esta en CCO pero trabaja dentro de la
           -- tienda de Arequipa paga pasaje de Arequipa. Sin sede fisica cargada
           -- manda su sede base, asi que nadie cambia salvo quien se declare.
           coalesce(sf.codigo, s.codigo) as sede_movilidad,
           p.cobra_movilidad   -- CAMBIO 0166
    from personas p
    join sedes s on s.id = p.sede_base_id
     and not p.cuenta_de_servicio   -- CAMBIO 0491 (repuesto en la 0495): una cuenta de servicio (estación de retail) no es una persona (0490):
                                    -- sin esto cada estación sumaba S/ 101.70 de EsSalud (piso sobre la RMV).
    left join sedes sf on sf.id = p.sede_fisica_id
    -- ⇩ CAMBIO 0463 ⇩ Activa NO basta: si ingresó DESPUÉS de que este
    -- periodo terminó, todavía no existía para la empresa en esas fechas.
    -- Sin este freno, cualquier persona activa hoy se cuela como fila en
    -- CUALQUIER periodo histórico que se recalcule en vivo — y eso pasa cada
    -- vez que ese periodo tiene un grupo que nunca se llegó a congelar
    -- (ver `fn_proyeccion_periodo`: sin foto en `planilla_pagada_detalle`
    -- para ese grupo, la pantalla sigue pidiendo el cálculo en vivo). Así
    -- aparecían en julio y agosto las practicantes que recién ingresaron en
    -- septiembre: el grupo «practicante» no tuvo a nadie que congelar antes
    -- de que ellas existieran, así que julio y agosto seguían en vivo, y
    -- «vivo» leía su fecha_ingreso de HOY, no la del periodo que se mira.
    where ((p.estado = 'activo' and p.fecha_ingreso <= p_fin)
       or exists (select 1 from jornadas j where j.persona_id = p.id and j.fecha between p_ini and p_fin)
       or (p_periodo_id is not null and exists (
             select 1 from movimientos_planilla m
             where m.persona_id = p.id and m.periodo_id = p_periodo_id))
       -- ⇩ CAMBIO 0416 ⇩ Quien cesó DENTRO de este rango no puede depender de
       -- tener una jornada o un movimiento ya escrito: es justo lo que le
       -- falta a quien se fue sin marcar. Sin esto, la fila entera desaparece
       -- —no sale con S/0, no sale con nada— y con ella cualquier vacación,
       -- descanso médico o subsidio que sí le tocaba antes de irse.
       or (p.fecha_cese is not null and p.fecha_cese between p_ini and p_fin))
       -- ⇩⇩⇩ CAMBIO 0555 ⇩⇩⇩ QUIEN SE RETIRÓ EN PRUEBA VUELVE A LA PLANILLA.
       --
       -- Aquí vivía la exclusión de la 0537: «se retiró» no se pagaba, y la forma más
       -- corta de no pagarlo era que esa persona no fuera una fila. Se quitó entera
       -- (decidido con Felipe el 2026-10-26): quien trabaja se registra desde el primer
       -- día y se le paga lo trabajado, siempre. Retenerlo es una deuda remunerativa
       -- (Constitución, art. 23) y la infracción grave del num. 24.4 del RLGIT.
       --
       -- Esta función YA NO LEE `pruebas`: quien se retiró se paga como quien no fue
       -- apto —lo que trabajó, sin asignación familiar—, porque su vínculo sigue
       -- siendo «prueba» y eso lo decide `cobra_asignacion` (CAMBIO 0537, más arriba).
       -- ⇧⇧⇧ CAMBIO 0555 ⇧⇧⇧
  ),
  horas as (
    select j.persona_id, j.fecha,
           coalesce(j.horas_trabajadas, 0) as h,
           (j.estado = 'auto_cerrada_pendiente') as pendiente
    from jornadas j
    where j.fecha between p_ini and p_fin
  ),
  -- ⇩⇩⇩ CAMBIO 0185 ⇩⇩⇩ Sobretiempo (D.S. 007-2002-TR arts. 9 y 10)
  --
  -- Se lee desde ANTES de p_ini a propósito: un ciclo que empezó en el periodo
  -- anterior tiene que medirse entero o el exceso desaparece. Solo se PAGA lo
  -- que cae dentro del periodo — el filtro está más abajo, en `sobret`.
  --
  -- Se filtran las horas <= 0: el auto-cierre puede dejar jornadas negativas
  -- cuando la salida sintética queda antes de la entrada, y una negativa dentro
  -- de un ciclo bajaría el acumulado y escondería un exceso real.
  --
  -- ⇩ CAMBIO 0418 ⇩ SIETE días no alcanzaba. `isla`/`bloque` (abajo) agrupan
  -- por row_number() sobre lo que este CTE deja ver — si la racha real empezó
  -- MÁS de 7 días antes de p_ini, el corte a los 7 días le inventa un inicio de
  -- racha que no es el real, y el ciclo de 7 días que de verdad se completó
  -- dentro de esos días perdidos desaparece sin pagar su exceso. Medido: una
  -- racha de 14 días (10 antes de p_ini, 4 dentro) debía 8 h de exceso el
  -- cuarto día del periodo — con el corte a 7 días salía en cero.
  --
  -- El corte se mueve a 28 días (cuatro ciclos) porque es la racha más larga
  -- que se puede armar SIN que ya sea, por su cuenta, una racha detectable por
  -- otra vía (jornadas de 45 h/semana excedidas cuatro semanas seguidas es algo
  -- que ya debería haber saltado en Incidencias). No es una prueba matemática
  -- de que no puede volver a pasar — es una constante, y toda constante tiene
  -- un límite — pero multiplica por cuatro el margen del defecto medido.
  -- SE ROMPE SI: alguien trabaja una racha real de más de 28 días consecutivos
  -- sin ni un descanso, cruzando el borde del periodo.
  ot_dias as (
    select j.persona_id, j.fecha, j.horas_trabajadas as h
    from jornadas j
    where j.fecha between p_ini - 28 and p_fin
      and coalesce(j.horas_trabajadas, 0) > 0
  ),
  -- Rachas de días consecutivos. Un descanso las corta: en días seguidos, la
  -- fecha menos su número de orden da siempre el mismo valor.
  ot_islas as (
    select persona_id, fecha, h,
           fecha - (row_number() over (partition by persona_id order by fecha))::int as isla
    from ot_dias
  ),
  -- Dentro de cada racha, bloques de 7 días. Un ciclo = (racha, bloque), y los
  -- ciclos NO se solapan: por eso ninguna hora se paga dos veces.
  --
  -- El corte a 7 días es lo que hace que doce días seguidos de 8 h se midan como
  -- dos ciclos (56 h y 40 h → 8 h de exceso) y no como uno de 96 h → 48 h. El
  -- tope de 48 es SEMANAL: doce días son casi dos semanas y se miden como dos.
  ot_ciclos as (
    select persona_id, fecha, h, isla,
           ((row_number() over (partition by persona_id, isla order by fecha) - 1) / 7)::int as bloque
    from ot_islas
  ),
  -- El exceso se imputa AL DÍA en que el acumulado del ciclo cruza las 48 y a
  -- los siguientes. Así cada hora extra tiene una fecha, y las que caen en un
  -- periodo ya pagado se quedan fuera solas.
  ot_exceso as (
    select persona_id, fecha,
           greatest(0, least(h, sum(h) over (partition by persona_id, isla, bloque order by fecha) - 48)) as h_exceso
    from ot_ciclos
  ),
  -- El recargo se cuenta POR DÍA y se reinicia cada día: 25 % las dos primeras
  -- horas de ese día, 35 % las siguientes (D.S. 007-2002-TR art. 10). Lo que se
  -- guarda son las horas EQUIVALENTES de recargo — las horas en sí ya están
  -- pagadas dentro de pago_base, y sumarlas otra vez sería pagarlas dos veces.
  sobret as (
    select persona_id,
           sum(h_exceso) as horas,
           sum(least(h_exceso, 2) * 0.25 + greatest(h_exceso - 2, 0) * 0.35) as horas_recargo,
           min(fecha) as desde, max(fecha) as hasta,
           -- ⇩ CAMBIO 0349 ⇩ el mismo cálculo de arriba, partido en sus dos
           -- tramos — para que la boleta pueda declarar el 25 % (0105 PLAME)
           -- y el 35 % (0106 PLAME) por separado sin rehacer esta cuenta.
           sum(least(h_exceso, 2)) as horas_25,
           sum(greatest(h_exceso - 2, 0)) as horas_35,
           sum(least(h_exceso, 2) * 0.25) as horas_recargo_25,
           sum(greatest(h_exceso - 2, 0) * 0.35) as horas_recargo_35
           -- ⇧ CAMBIO 0349 ⇧
    from ot_exceso
    where h_exceso > 0 and fecha between p_ini and p_fin
    group by persona_id
  ),
  -- ⇧⇧⇧ CAMBIO 0185 ⇧⇧⇧
  --
  -- ⇩⇩⇩ CAMBIO 0280 ⇩⇩⇩ EL DESCANSO SEMANAL TRABAJADO (art. 3, D. Leg. 713)
  --
  -- Se reaprovecha `ot_islas` a propósito: la racha de días consecutivos ya
  -- está calculada para el sobretiempo, y dos formas distintas de contar los
  -- mismos días es como se empieza a tener dos verdades.
  --
  -- QUÉ DÍA DISPARA. El SÉPTIMO de cada ciclo completo — el que se trabajó en
  -- lugar de descansar. Ocho días seguidos pagan UNA sobretasa, no dos: el
  -- octavo abre un ciclo nuevo que todavía no se ha cerrado sin descanso.
  -- Catorce pagan dos. Los ciclos NO se solapan, igual que en el sobretiempo,
  -- porque una ventana móvil cobraría el mismo día siete veces.
  --
  -- Y ESTO ES LO QUE HACE QUE NO HAGA FALTA REGISTRAR NADA. El art. 3 paga la
  -- sobretasa cuando se trabaja el descanso «sin sustituirlo por otro día en la
  -- misma semana». Si de verdad se sustituyó, ese día libre CORTA la racha y no
  -- hay séptimo día. La racha misma es la prueba de que no hubo sustitución —
  -- por eso esto no necesita el aparato de actas que sí necesitó el feriado
  -- (0069/0093/0238), donde el día libre puede caer semanas después.
  dsem_dias as (
    select persona_id, fecha, h,
           row_number() over (partition by persona_id, isla order by fecha) as dia_n
    from ot_islas
  ),
  -- LA SOBRETASA VIVE EN `parametros_laborales`, CON SU VIGENCIA, y no escrita
  -- acá. Es lo que hace que «rige desde el 29/07 y no hacia atrás» sea un dato
  -- y no una línea de código: sin fila vigente ese día, no se paga. Mover la
  -- fecha o apagarla es un INSERT, no una migración. Mismo patrón que la RMV
  -- (0116), la asignación familiar (0122) y la movilidad (0118).
  dsem as (
    select d.persona_id,
           sum(d.h * pl.valor / 100.0) as horas_recargo,
           count(*)::int               as dias,
           min(d.fecha)                as desde,
           max(d.fecha)                as hasta
    from dsem_dias d
    join parametros_laborales pl
      on pl.clave = 'sobretasa_descanso_semanal'
     and pl.vigente_desde <= d.fecha
     and (pl.vigente_hasta is null or pl.vigente_hasta >= d.fecha)
    where d.dia_n % 7 = 0
      and d.fecha between p_ini and p_fin
    group by d.persona_id
  ),
  -- ⇧⇧⇧ CAMBIO 0280 ⇧⇧⇧
  tramos as (
    select a.persona_id, a.rango, a.salario_mensual_soles as salario,
           a.base_provision,                                   -- CAMBIO 0111
           greatest(a.vigente_desde, p_ini) as t_ini,
           least(coalesce(a.vigente_hasta, p_fin), p_fin) as t_fin
    from asignaciones_salario a
    where a.vigente_desde <= p_fin
      and (a.vigente_hasta is null or a.vigente_hasta >= p_ini)
  )
  select jsonb_build_object(
    'fecha_ini', p_ini,
    'fecha_fin', p_fin,
    'anio_etiqueta', v_anio,
    'mes_etiqueta', v_mes,
    'dias', v_dias,
    'base_horas', v_base,
    'feriados', v_feriados,
    'factores_provision', v_prov,
    'asignacion_monto', v_asig,
    'filas', coalesce(jsonb_agg(sub.fila order by sub.orden_nombre), '[]'::jsonb)
  )
  into v_out
  from (
    select (pe.nombres || ' ' || pe.apellidos) as orden_nombre,
      jsonb_build_object(
        'persona_id', pe.id,
        'nombre', pe.nombres || ' ' || pe.apellidos,
        'sede', pe.sede,
        'estado', pe.estado,
        'fecha_ingreso', pe.fecha_ingreso,
        'rango', ref.rango,
        'salario_ref', ref.salario,
        'horas_mes', round(h.horas_mes, 2),
        'dias_trabajados', h.dias,
        -- ⇩ CAMBIO 0110 ⇩ MOVILIDAD SUPEDITADA A LA ASISTENCIA.
        -- Se devenga por DÍA EFECTIVAMENTE ASISTIDO, que es el requisito del
        -- Art. 19 inciso e) del D.S. 001-97-TR: «el valor del transporte, siempre
        -- que esté supeditado a la asistencia al centro de trabajo». h.dias cuenta
        -- los días con horas > 0, así que si no vino, no la cobra, sin que nadie
        -- tenga que acordarse. La Res. 239-2020-SUNAFIL declaró remunerativa una
        -- movilidad de monto razonable justamente por pagarse 30 días cuando se
        -- laboraban 6.
        -- CAMBIO 0397: un practicante también puede cobrarla, si Felipe le
        -- carga tarifa y `cobra_movilidad` — antes salía siempre en S/0.
        'monto_movilidad', round(coalesce(h.dias, 0) * tar.tarifa * (case when pe.en_planilla or pe.tipo_vinculo = 'practicante' then 1 else 0 end)
          -- CAMBIO 0166: quien no devenga movilidad (se cubre por viaticos) no la devenga
          * (case when pe.cobra_movilidad then 1 else 0 end)
          -- CAMBIO 0159: sin declaracion firmada no devenga, si el candado esta encendido
          * (case when v_exige_decl > 0 and not decl.tiene_declaracion then 0 else 1 end), 2),   -- CAMBIO 0142
        'movilidad_diaria', tar.tarifa,
        -- ⇩ CAMBIO 0159 ⇩ Para que la pantalla pueda decir POR QUÉ salió cero.
        -- «Un cero no explica nada» (0100): sin esto, quien mire la planilla vería
        -- movilidad 0.00 y no sabría si es que no marcó o si le falta el papel.
        'movilidad_sin_declaracion', (v_exige_decl > 0 and not decl.tiene_declaracion),
        -- ⇩ CAMBIO 0110 ⇩ DESCUENTO DE AFP/ONP, visible en la boleta.
        -- Se calcula sobre la REMUNERACIÓN ASEGURABLE: la básica legal proporcional
        -- más la asignación familiar, que también es remuneración (Ley 25129). No
        -- entran la movilidad ni los bonos no remunerativos.
        -- Sale 0 para quien no tenga básica legal fijada (sueldo fijo: socios,
        -- dirección), porque para ellos pb.basica es 0.
        'descuento_afp',
          round(bri.base_pension * coalesce(tpen.tasa, v_tasa_afp), 2),
        'tasa_afp', coalesce(tpen.tasa, v_tasa_afp),
        'regimen_pension', pe.regimen_pension,          -- CAMBIO 0114
        'tasa_es_del_regimen', (tpen.tasa is not null),  -- CAMBIO 0114
        'dias_pendientes', h.pendientes,
        -- ⇩ CAMBIO 0100 ⇩ por qué esta persona está en cero. Sin esto, «de
        -- vacaciones», «no marcó» y «sin salario» se ven exactamente igual: 0.
        'dias_vacaciones', vac.dias,
        'dias_laborables', lab.dias,
        'horas_sin_salario', round(pb.horas_sin_salario, 2),
        'pago_base', round(pb.pago_base, 2),
        -- CAMBIO 0105 — Desglose legal. Sale en cuanto la persona tiene básica
        -- legal fijada: ya NO hace falta puntuación, porque sin fila el defecto es
        -- 100 y el pago es el mismo de siempre. Sin básica legal sigue saliendo
        -- NULL y la boleta muestra el pago sin partir, antes que inventar una
        -- separación. Los de sueldo fijo (socios, dirección) quedan fuera.
        -- La básica tal cual, sin prorratear: la pantalla de Planilla la necesita
        -- para poder editarla en su celda.
        'sueldo_base_legal', pe.sueldo_base_legal,
        'basica_legal_prop',
          case when pe.sueldo_base_legal is null or pe.sueldo_fijo
               then null else round(pb.basica, 2) end,
        'complemento_variable',
          case when pe.sueldo_base_legal is null or pe.sueldo_fijo
               then null else round(pb.pago_base, 2) - round(pb.basica, 2) end,
        'rendimiento_pct',
          case when pe.sueldo_base_legal is null or pe.sueldo_fijo
               then null else coalesce(rmp.porcentaje, 100) end,
        -- true cuando el 100 es el defecto y no una decisión escrita. Sirve para
        -- que la pantalla distinga «nadie lo ha puntuado» de «lo puntuaron 100».
        'rendimiento_por_defecto', (rmp.porcentaje is null),
        -- El coalesce va AQUÍ y no dentro del lateral: sin fila el lateral no
        -- devuelve nada, así que rmp.etiqueta sería NULL y la boleta se quedaría
        -- sin nombre en la fila del complemento.
        'complemento_etiqueta',
          case when pe.sueldo_base_legal is null or pe.sueldo_fijo
               then null else coalesce(rmp.etiqueta, 'Rendimiento Extraordinario') end,
        'feriados_detalle', fer.detalle,
        'monto_feriados', round(fer.monto, 2),
        'feriados_no_corresponde', fer.no_corresponde,
        'feriados_compensados', fer.compensados,
        'objetivos_cumplidos', obj.cumplidos,
        'objetivos_total', obj.total,
        'monto_plus', round(obj.monto, 2),
        'bajo_desempeno', (obj.cumplidos is not null and obj.total > 0
                           and obj.cumplidos::numeric / obj.total < 0.3),
        'feriados_sin_salario', fer.sin_tramo,
        'con_hijos', pe.con_hijos,
        -- ⇩ CAMBIO 0242 ⇩ `and pe.en_planilla is true`. La Ley 25129 da la
        -- asignación familiar a trabajadores del régimen laboral privado. Un
        -- locador no lo es, y cobrarla no solo es plata que no le toca: es un
        -- indicio de laboralidad, igual que la movilidad de la 0117.
        'asignacion_familiar',
          case when pe.cobra_asignacion and pe.en_planilla is true
               then round(v_asig, 2) else 0 end,
        'bonos', round(mov.bonos, 2),
        'descuentos', round(mov.descuentos, 2),
        'movimientos', mov.detalle,
        -- ⇩ CAMBIO 0113 ⇩ La base de provisión incluye la ASIGNACIÓN FAMILIAR.
        -- Los S/113 de la Ley 25129 son remuneración, así que integran la
        -- remuneración computable de gratificación, CTS y vacaciones. Antes se
        -- pagaban como línea aparte y quedaban fuera de la base.
        --
        -- ⇩⇩⇩ CAMBIO 0111 ⇩⇩⇩ Las cuatro provisiones llevan un FACTOR.
        --
        -- POR QUÉ EXISTE. La 0110 permite bajar el rango a la básica legal para que
        -- el Rendimiento Extraordinario desaparezca (la fórmula lo anula sola cuando
        -- rango = básica). Pero las provisiones se calculan sobre pago_base, así que
        -- bajar el rango de 1,320 a 1,130 les recortaría la gratificación, la CTS y
        -- las vacaciones en un 14.4% — unos S/422 al año por persona. Eso es plata
        -- del equipo, no del empleador, y Felipe decidió no tocarla.
        --
        -- CÓMO FUNCIONA. factor = base_provision / salario. Si base_provision está
        -- en NULL el factor sale 1 y NADA cambia: la migración se puede pegar sin
        -- que ninguna provisión se mueva. Si se pone en 1,320 mientras el salario es
        -- 1,130, el factor es 1.1681 y las provisiones quedan idénticas a las de
        -- antes de bajar el rango.
        --
        -- POR QUÉ UN FACTOR Y NO OTRA BASE. pago_base y feriados escalan LINEALMENTE
        -- con el salario del tramo (los dos usan tt.salario), así que multiplicar el
        -- resultado por el factor da exactamente lo mismo que haber calculado todo
        -- con el salario viejo. Verificado: (1,090.74 + 165.43) × 1.1681 = 1,467.33
        -- contra (1,274.14 + 193.25) = 1,467.39 con el rango en 1,320.
        --
        -- LO QUE NO CAMBIA: la movilidad sigue FUERA de esta base. El factor
        -- multiplica (pago_base + feriados), no la movilidad ni el AFP.
        'provision_gratificacion',
          round((pb.pago_base + fer.monto
                 + (case when pe.cobra_asignacion then v_asig else 0 end)) * coalesce(ref.base_provision / nullif(ref.salario, 0), 1) * dev.f_grati, 2),
        -- CAMBIO 0134 — se calcula del MISMO numero que la gratificacion, nunca
        -- de una base propia: si manana cambia la formula de la grati, esta la
        -- sigue sola. Es la linea 0312 del PLAME.
        'provision_bonif_extraordinaria',
          round((pb.pago_base + fer.monto
                 + (case when pe.cobra_asignacion then v_asig else 0 end)) * coalesce(ref.base_provision / nullif(ref.salario, 0), 1) * dev.f_grati * v_f_be, 2),
        'provision_cts',
          round((pb.pago_base + fer.monto
                 + (case when pe.cobra_asignacion then v_asig else 0 end)) * coalesce(ref.base_provision / nullif(ref.salario, 0), 1)
                * dev.f_cts * (1 + v_sexto_cts), 2),
        'provision_vacaciones',
          round((pb.pago_base + fer.monto
                 + (case when pe.cobra_asignacion then v_asig else 0 end)) * coalesce(ref.base_provision / nullif(ref.salario, 0), 1) * dev.f_vacas, 2),
        'provision_total',
          round((pb.pago_base + fer.monto
                 + (case when pe.cobra_asignacion then v_asig else 0 end)) * coalesce(ref.base_provision / nullif(ref.salario, 0), 1)
                * (dev.f_grati * (1 + v_f_be) + dev.f_cts * (1 + v_sexto_cts) + dev.f_vacas), 2),   -- CAMBIO 0134
        -- Para que la pantalla pueda mostrar sobre qué base se provisionó.
        'base_provision', ref.base_provision,
        'factor_provision', coalesce(ref.base_provision / nullif(ref.salario, 0), 1),
        'total', round(pb.pago_base, 2) + round(fer.monto, 2) + round(obj.monto, 2)
                 -- CAMBIO 0242 · el pago, con la misma condición que el concepto
                 -- de arriba. Van por separado en el JSON y hay que tocar los dos:
                 -- arreglar solo uno deja la boleta diciendo 0 y el total cobrándolo.
                 + (case when pe.cobra_asignacion and pe.en_planilla is true
                         then round(v_asig, 2) else 0 end)
                 -- CAMBIO 0252 · EL MISMO FILTRO QUE LA LINEA DE LA BOLETA.
                 -- Faltaba `cobra_movilidad`, que el concepto `monto_movilidad`
                 -- tiene desde la 0166. El concepto salia 0.00 y el total la
                 -- cobraba igual: chk_foto_cuadra rechazaba la fila y, como
                 -- fn_planilla_congelar inserta las ~30 en UNA sentencia, no se
                 -- congelaba NINGUNA. El cierre entero se caia por una persona.
                 -- CAMBIO 0397 · MISMO FILTRO QUE EL CONCEPTO, otra vez: un
                 -- practicante que sí cobra movilidad tiene que sumarla aquí
                 -- también, o vuelve el descuadre de la 0252 pero al revés.
                 + round(coalesce(h.dias, 0) * tar.tarifa * (case when pe.en_planilla or pe.tipo_vinculo = 'practicante' then 1 else 0 end)
          -- CAMBIO 0166: quien no devenga movilidad (se cubre por viaticos) no la devenga
          * (case when pe.cobra_movilidad then 1 else 0 end)
          -- CAMBIO 0159: sin declaracion firmada no devenga, si el candado esta encendido
          * (case when v_exige_decl > 0 and not decl.tiene_declaracion then 0 else 1 end), 2)              -- CAMBIO 0142
                 -- CAMBIO 0397: mismo filtro que `monto_educacion` más abajo.
                 + round(coalesce(edu.monto, 0) * (case when pe.en_planilla or pe.tipo_vinculo = 'practicante' then 1 else 0 end), 2)   -- CAMBIO 0120
                 - round((bri.base_pension)
                         * coalesce(tpen.tasa, v_tasa_afp), 2)                                    -- CAMBIO 0110
                 + round(mov.bonos, 2) - round(mov.descuentos, 2)
                 -- CAMBIO 0245 · la retención sale del pago, como manda el
                 -- art. 71 de la Ley del Impuesto a la Renta. No se queda en
                 -- CAYLA: se declara en la PLAME y se paga a SUNAT a nombre
                 -- de la persona. Va en DOS sitios del JSON —el concepto y
                 -- este término— y hay que tocar los dos, que es la lección
                 -- que dejó la asignación familiar en la 0242.
                 - r4.monto
                 -- CAMBIO 0185 · el recargo del sobretiempo. Solo el RECARGO:
                 -- las horas ya están dentro de pago_base.
                 + round(coalesce(ot.horas_recargo, 0) * coalesce(ref.salario, 0) / coalesce(nullif(pb.horas_programadas_periodo, 0), v_base), 2)
                 -- CAMBIO 0280 · el recargo del descanso semanal trabajado.
                 -- Solo el RECARGO: las horas de ese día ya están en pago_base.
                 -- Es el error que la 0173 tuvo que corregir con el feriado.
                 + round(coalesce(dsw.horas_recargo, 0) * coalesce(ref.salario, 0) / coalesce(nullif(pb.horas_programadas_periodo, 0), v_base), 2)
      )
      || jsonb_build_object(
        -- ⇩⇩⇩ CAMBIO 0116 ⇩⇩⇩ EL APORTE DE ESSALUD QUE PAGA CAYLA.
        --
        -- NO entra en el 'total' y no debe entrar nunca: el 9% es íntegramente de
        -- cargo del empleador (Ley 26790 art. 6). Descontárselo al trabajador
        -- sería una retención ilegal. Va como dato, para que cada integrante vea
        -- lo que la empresa paga por él — que es lo que Felipe pidió el 2026-07-31.
        --
        -- LA BASE LLEVA PISO, y es lo que más se equivoca. La base imponible
        -- mínima mensual no puede ser inferior a la RMV, y ese piso se aplica
        -- «independientemente de las horas y días laborados» (reglamento de la
        -- Ley 26790, D.S. 009-97-SA modificado por el D.S. 020-2006-TR; criterio
        -- confirmado en el Informe 003-2007-SUNAT/2B0000).
        --
        -- O sea: por alguien que trabajó 6 h 35 min y devengó S/36.96, la empresa
        -- NO aporta 9% × 36.96 = S/3.33. Aporta 9% × 1,130 = S/101.70 — el mismo
        -- monto que por alguien de mes completo. Prorratear RMV/30 × días está
        -- expresamente prohibido, salvo el caso de subsidios (descanso médico,
        -- maternidad). CAMBIO 0254: el descanso médico SÍ se modela desde
        -- entonces —los 20 días del RIT art. 31 f) entran en pago_base—.
        -- CAMBIO 0262: la maternidad también, y por eso el piso RMV de esta
        -- línea NO se le aplica: el subsidio entra en `pago_base` pero no en
        -- `pb.basica`, así que no llega a `bri.base` y no infla la base de
        -- EsSalud. Es exactamente lo que manda el reglamento.
        --
        -- Consecuencia de gestión: el costo de EsSalud lo manda el número de
        -- personas, no el monto de la planilla. Calcularlo como «9% del total de
        -- la planilla» subestima el aporte real cuando hay gente de pocas horas.
        'base_essalud',
          round(greatest(bri.base, pb.piso_essalud), 2),
        'aporte_essalud',
          -- CAMBIO 0484 ⇩ el período de prueba deja de generar EsSalud — decisión
          -- explícita de Felipe (2026-09-27), pese a que el D.S. 009-97-SA no hace esa
          -- excepción por ley. Ver «QUÉ ASUME» en el encabezado de esta migración.
          -- CAMBIO 0322 ⇩ un practicante también genera EsSalud, aunque
          -- `en_planilla` sea false: CAYLA se acoge voluntariamente al
          -- régimen de EsSalud para su beneficiario (art. 47, Ley 28518). La
          -- base sigue siendo `greatest(bri.base, pb.piso_essalud)` — para un
          -- practicante `bri.base` es 0, así que esto siempre es el piso RMV
          -- prorrateado, nunca su subvención real si pagara por encima de la
          -- RMV. Ver «QUÉ NO TOCA» en el encabezado de esta migración.
          -- CAMBIO 0504 ⇩ el practicante YA NO genera EsSalud: CAYLA lo asegura con un
          -- seguro privado FOLA (art. 42.8, Ley 28518), así que no hay aporte que
          -- calcular. La prima del seguro se paga a la aseguradora, no pasa por esta
          -- planilla. Para volver a EsSalud: restaurar el `or pe.tipo_vinculo =
          -- 'practicante'` de la línea de abajo (era el CAMBIO 0322).
          round(greatest(bri.base, pb.piso_essalud) * v_tasa_essalud
                * (case when pe.tipo_vinculo = 'planilla' then 1 else 0 end), 2),
        'essalud_tasa', v_tasa_essalud,
        -- ⇩⇩⇩ CAMBIO 0117 ⇩⇩⇩ Qué es esta persona para el sistema. Sin este dato
        -- la boleta no puede explicar por qué a alguien no le aparece movilidad ni
        -- EsSalud, y la pantalla de Planilla no puede advertir que un locador con
        -- conceptos laborales encima es un problema.
        -- ⇩ CAMBIO 0120 ⇩ Condicionada a en_planilla igual que la movilidad: un
        -- locador no recibe asignaciones laborales. Y el monto NO se prorratea por
        -- asistencia — es el costo de un estudio, no una compensación por venir.
        -- CAMBIO 0397: un practicante también puede cobrarla, si Felipe le
        -- carga una asignación vigente con comprobante — antes salía siempre
        -- en S/0, igual que la movilidad, por el mismo `en_planilla` false.
        'monto_educacion',
          round(coalesce(edu.monto, 0) * (case when pe.en_planilla or pe.tipo_vinculo = 'practicante' then 1 else 0 end), 2),
        -- ⇩ CAMBIO 0150 ⇩ Para que la boleta pueda decir de qué institución sale
        -- ese dinero. Una línea que dice sólo «S/270» no le permite a la persona
        -- cuadrar su propio pago, y un concepto no remunerativo que no se
        -- identifica es el que se reclasifica como sueldo.
        -- CAMBIO 0397: mismo criterio que `monto_educacion` de arriba.
        'instituciones_educacion',
          case when pe.en_planilla or pe.tipo_vinculo = 'practicante' then edu.instituciones else null end,
        -- ⇩ CAMBIO 0236 ⇩ Los dos datos con los que la boleta explica un cero.
        -- Condicionados a `en_planilla` como todo lo demás de educación: a un
        -- locador no se le explica por qué no cobra un concepto laboral, no le
        -- corresponde y punto.
        -- CAMBIO 0397: un practicante SÍ puede tener el concepto, así que
        -- entra a la misma condición — un locador sigue excluido.
        'educacion_registrada',
          case when pe.en_planilla or pe.tipo_vinculo = 'practicante' then coalesce(edudiag.hay, false) else false end,
        'educacion_sin_comprobante',
          case when pe.en_planilla or pe.tipo_vinculo = 'practicante' then coalesce(edudiag.sin_papel, false) else false end,
        'tipo_vinculo', pe.tipo_vinculo,
        'en_planilla', pe.en_planilla,
        -- true cuando el piso fue lo que decidió la base, o sea cuando la persona
        -- devengó MENOS que la RMV. Sirve para que la boleta pueda explicarlo en
        -- vez de mostrar un número que no cuadra con el sueldo del mes.
        'essalud_es_piso',
          (bri.base) < pb.piso_essalud
      )
      -- ⇩ CAMBIO 0177 ⇩ Se CONCATENA en vez de ampliar el jsonb_build_object de
      -- arriba: ese ya tiene 57 pares y Postgres corta a 100 ARGUMENTOS. Agregar
      -- dos claves más ahí revienta con «cannot pass more than 100 arguments to
      -- a function», y no al escribirla sino al EJECUTARLA. Quien agregue el
      -- siguiente campo del JSON tiene que hacerlo acá.
      || jsonb_build_object(
        -- ⇩⇩⇩ CAMBIO 0286 ⇩⇩⇩ EL AVISO, que importa mas que el arreglo.
        --
        -- Cuenta los dias en que la persona FICHO estando dentro de una ausencia
        -- registrada —vacaciones, descanso medico o maternidad—. Desde esta
        -- migracion ese dia se paga UNA vez, como trabajado, asi que ya no
        -- cuesta plata; pero sigue significando algo raro que alguien tiene que
        -- mirar: o el parte se registro sobre dias que ya tenian marcas, o la
        -- persona vino a trabajar durante un descanso que la ley obliga a gozar
        -- (D. Leg. 713 art. 14). El sistema no puede decidir cual de las dos es.
        --
        -- LA MATERNIDAD SE CUENTA PERO NO SE TOCA SU PAGO: su subsidio lo paga
        -- EsSalud por dia calendario y tiene la casuistica propia de la 0262.
        -- Que aparezca en el aviso es justo lo que hace falta para enterarse si
        -- alguna vez ocurre.
        'dias_solapados', (
          select count(*)::int
          from ausencias a
          join lateral generate_series(greatest(a.fecha_inicio, p_ini),
                                       least(a.fecha_fin, p_fin),
                                       interval '1 day') as dd(d) on true
          join jornadas j on j.persona_id = pe.id and j.fecha = dd.d::date
                         and j.horas_trabajadas is not null and j.horas_trabajadas > 0
          where a.persona_id = pe.id and a.anulada_at is null
        ),
        'monto_vacaciones', round(pb.monto_vacaciones, 2),
        'dias_vacaciones_pagados', pb.dias_vacaciones_pagados,
        -- CAMBIO 0254 · para que la boleta lo diga con su nombre en vez de
        -- esconderlo dentro del sueldo. Informativos: el monto YA esta en
        -- pago_base, asi que no se suma otra vez en ningun sitio.
        'monto_descanso_medico', round(pb.monto_descanso_medico, 2),
        'dias_descanso_medico_pagados', pb.dias_descanso_medico_pagados,
        -- CAMBIO 0314 · para que la boleta pueda decirlo con su nombre, igual
        -- que hace con el descanso medico y con el subsidio de maternidad.
        'monto_licencia_con_goce', round(pb.monto_licencia_con_goce, 2),
        'dias_licencia_con_goce', pb.dias_licencia_con_goce,
        -- CAMBIO 0262 · el subsidio, con su nombre. Informativos: el monto YA
        -- esta dentro de pago_base, asi que no se suma otra vez en ningun sitio.
        'monto_subsidio_maternidad', round(pb.monto_subsidio_maternidad, 2),
        'dias_subsidio_maternidad', pb.dias_subsidio_maternidad,
        -- ⇩ LA ALARMA ⇩ dias de licencia registrados a los que nadie les puso
        -- monto. Es lo unico de este cambio que la pantalla TIENE que mirar: sin
        -- esto, una licencia sin monto se paga 0.00 y se lee igual que un mes
        -- normal de alguien que no vino.
        'dias_maternidad_sin_monto', pb.dias_maternidad_sin_monto,
        -- CAMBIO 0185 · las tres piezas que la boleta necesita para explicarse:
        -- cuánto, cuántas horas y cuándo. Un monto pelado no se puede verificar
        -- contra el registro de asistencia, que es lo que lo sostiene.
        'monto_sobretiempo', round(coalesce(ot.horas_recargo, 0) * coalesce(ref.salario, 0) / coalesce(nullif(pb.horas_programadas_periodo, 0), v_base), 2),
        -- ⇩ CAMBIO 0349 ⇩ el mismo recargo, partido en 25 % / 35 % — lo pidió
        -- el contador para conciliar contra los códigos 0105/0106 de la
        -- PLAME. `_35` sale de restar el total menos el `_25` ya redondeado,
        -- no de su propia fórmula: así las dos líneas de la boleta siempre
        -- suman EXACTO lo que ya imprime la línea del total, sin que un
        -- redondeo de centavo entre las dos partes las descuadre.
        'monto_sobretiempo_25', round(coalesce(ot.horas_recargo_25, 0) * coalesce(ref.salario, 0) / coalesce(nullif(pb.horas_programadas_periodo, 0), v_base), 2),
        'monto_sobretiempo_35', round(coalesce(ot.horas_recargo, 0) * coalesce(ref.salario, 0) / coalesce(nullif(pb.horas_programadas_periodo, 0), v_base), 2)
                               - round(coalesce(ot.horas_recargo_25, 0) * coalesce(ref.salario, 0) / coalesce(nullif(pb.horas_programadas_periodo, 0), v_base), 2),
        'horas_sobretiempo_25', round(coalesce(ot.horas_25, 0), 2),
        'horas_sobretiempo_35', round(coalesce(ot.horas_35, 0), 2),
        -- ⇧ CAMBIO 0349 ⇧
        -- CAMBIO 0280 · Va con sus días y sus fechas, no solo con el monto: un
        -- recargo del 100 % sin decir qué día se trabajó es un número que nadie
        -- puede comprobar, y este se le explica a una persona.
        'monto_descanso_semanal', round(coalesce(dsw.horas_recargo, 0) * coalesce(ref.salario, 0) / coalesce(nullif(pb.horas_programadas_periodo, 0), v_base), 2),
        'descanso_semanal_dias', coalesce(dsw.dias, 0),
        'descanso_semanal_desde', dsw.desde,
        'descanso_semanal_hasta', dsw.hasta,
        'horas_sobretiempo', round(coalesce(ot.horas, 0), 2),
        'sobretiempo_desde', ot.desde,
        'sobretiempo_hasta', ot.hasta,
        -- CAMBIO 0245 · los cuatro que necesita la boleta de un locador para
        -- explicarse. El monto pelado no se puede verificar contra su recibo:
        -- hace falta sobre qué base salió y bajo qué regla.
        'retencion_4ta', r4.monto,
        'retencion_4ta_base', r4.base,
        'retencion_4ta_modo', pe.retencion_4ta,
        'retencion_4ta_constancia_hasta', pe.constancia_4ta_hasta,
        'retencion_4ta_sin_configurar', r4.sin_configurar,
        -- CAMBIO 0250 · ¿su pago depende de las horas que registre?
        --
        -- Es un campo de PRESENTACIÓN y no mueve un céntimo: `pago_base` ya
        -- se calcula distinto para quien lo tiene desde la 0047. Viaja porque
        -- sin él la boleta no puede distinguir dos locadores que cobran de
        -- formas opuestas, y les ponía a los dos la misma etiqueta: «Honorarios
        -- por las horas prestadas (0 h) …… S/ 652.17». Cero horas y un monto,
        -- en el papel que se le entrega a alguien externo — y describiendo el
        -- acuerdo al revés, porque lo pactado con él es un monto fijo.
        --
        -- Va en el ÚLTIMO jsonb_build_object, el que abrió la 0177: el primero
        -- está a 57 pares y Postgres corta a 100 ARGUMENTOS al EJECUTAR.
        'sueldo_fijo', pe.sueldo_fijo
      )
      -- CAMBIO 0573 · un jsonb_build_object aparte, por el mismo límite de 100
      -- argumentos. Solo dicen algo para un practicante; para el resto, null.
      || jsonb_build_object(
        'base_horas_semana', pb.base_horas_semana,
        'horas_pagadas', case when pb.base_horas_semana is not null or pb.horas_programadas_periodo > 0 then round(pb.horas_pagadas, 2) end,
        'horas_sobre_tope', case when pb.base_horas_semana is not null or pb.horas_programadas_periodo > 0 then round(pb.horas_sobre_tope, 2) end,
        -- CAMBIO 0642 · la jornada pactada (0641). `horas_pactadas_periodo` es lo que el contrato
        -- dice (37 h × días ÷ 7); `horas_programadas_periodo` es lo que Turnos le cargó. Si no
        -- coinciden, el horario está mal cargado y el sueldo se divide por el equivocado.
        'jornada_pactada_horas', case when pb.horas_programadas_periodo > 0 then pb.jornada_pactada_horas end,
        'horas_programadas_periodo', case when pb.horas_programadas_periodo > 0 then round(pb.horas_programadas_periodo, 2) end,
        'horas_pactadas_periodo', case when pb.horas_programadas_periodo > 0 then round(pb.jornada_pactada_horas * v_dias / 7.0, 2) end,
        'horas_semana_cargadas', case when pb.horas_programadas_periodo > 0 then pb.horas_semana_cargadas end,
        'horas_autorizadas_periodo', case when pb.horas_programadas_periodo > 0 then pb.horas_autorizadas_periodo end,
        'jornada_pactada_sin_horario', (pb.jornada_pactada_horas is not null and coalesce(pb.horas_programadas_periodo, 0) = 0)
      ) as fila
    from pers pe
    -- ⇩ CAMBIO 0142 ⇩ La tarifa de movilidad de LA SEDE de esta persona.
    --
    -- Antes era un escalar unico para las tres ciudades. Pero el Art. 19 inciso e)
    -- del D.S. 001-97-TR pide que el monto «razonablemente cubra el respectivo
    -- traslado», y el traslado no cuesta lo mismo en Arequipa que en Lima.
    --
    -- Una tarifa uniforme fijada al caso mas caro deja a las otras ciudades
    -- pagando por encima de su costo real, y ese exceso es lo que se reclasifica.
    -- El Exp. 01038-2019 de Lima Norte tumbo una movilidad ENTERA —no solo el
    -- exceso— porque el monto «depende del mero arbitrio del empleador sin
    -- atender a los lugares de residencia ni a otros criterios objetivos». Una
    -- tarifa que sigue al pasaje de cada ciudad es exactamente ese criterio.
    --
    -- Sin fila para su sede cae al valor general, asi que una base sin las filas
    -- nuevas se comporta exactamente igual que antes.
    cross join lateral (
      select coalesce((
        select pl.valor
        from parametros_laborales pl
        where pl.clave = 'movilidad_diaria'
          and pl.sede_codigo = pe.sede_movilidad   -- CAMBIO 0166
          and pl.vigente_desde <= p_fin
          and (pl.vigente_hasta is null or pl.vigente_hasta >= p_fin)
        order by pl.vigente_desde desc
        limit 1
      ), v_movilidad) as tarifa
    ) tar
    -- ⇩⇩⇩ CAMBIO 0159 ⇩⇩⇩ ¿Tiene su declaración de ruta firmada?
    --
    -- Cuenta si está firmada en o antes del fin del periodo: el papel tiene que
    -- existir antes de que el pago se haga, no antes de que el periodo empiece.
    -- Firmar a mitad de mes cubre ese mes, que es lo indulgente y lo defendible.
    --
    -- Una NEGATIVA no habilita: se documenta que se ofreció, pero sin pacto
    -- individual firmado el monto deja de ser no remunerativo, y pagarlo igual
    -- es exactamente lo que la RTF 05449-4-2007 sancionó — con el agravante de
    -- que el acta deja por escrito que la persona se negó.
    cross join lateral (
      select exists (
        select 1 from documentos_firmados d
        where d.tipo = 'ruta'
          and d.persona_id = pe.id
          and d.anulado_at is null
          and not d.es_negativa
          and d.fecha_firma <= p_fin
      ) as tiene_declaracion
    ) decl
    left join lateral (
      select coalesce(sum(x.h), 0) as horas_mes,
             count(*) filter (where x.h > 0) as dias,
             count(*) filter (where x.pendiente) as pendientes
      from horas x where x.persona_id = pe.id
    ) h on true
    left join lateral (
      -- CAMBIO 0105 — Puntuación de rendimiento del mes.
      --
      -- SIN FILA, EL DEFECTO ES 100 (decidido con Felipe el 2026-07-28). Eso no
      -- le cambia el sueldo a nadie: al 100% la fórmula da
      -- básica + (rango − básica) = el rango exacto, que es lo que ya se pagaba.
      -- Lo que sí gana es que la boleta muestre la estructura legal en TODAS,
      -- desde el primer mes, en vez de solo en las de quien tenga puntuación.
      -- Para bajarle a alguien hay que escribir su fila a mano: el sistema nunca
      -- recorta por omisión.
      select rm.porcentaje,
             coalesce(ec.etiqueta, 'Rendimiento Extraordinario') as etiqueta
      from rendimiento_mensual rm
      left join etiquetas_complemento ec on ec.codigo = rm.etiqueta_codigo
      where rm.persona_id = pe.id and rm.anio = v_anio and rm.mes = v_mes
      limit 1
    ) rmp on true
    left join lateral (
      -- SUELDO FIJO: quien lo tiene cobra su remuneración completa del periodo,
      -- marque o no (socios, dirección). Para el resto la fórmula es EXACTAMENTE
      -- la de siempre — la rama `else` es idéntica a la anterior, así que ningún
      -- pago existente se mueve.
      -- ⇩ CAMBIO 0177 ⇩ Un día de vacaciones vale el PROMEDIO de lo que se le
      -- pagó por día trabajado en el periodo. Es literal el art. 15 del D. Leg.
      -- 713: «la remuneración que hubiera percibido de continuar laborando».
      -- Se deriva de hh.pago en vez de recalcular el salario, para que cualquier
      -- cambio futuro en la fórmula del sueldo arrastre solo, sin dos verdades.
      -- Sueldo fijo no lo suma: ya cobra el periodo completo, marque o no.
      -- `horas_vacaciones` es el mismo día expresado en HORAS, y lo usa el bloque
      -- `fer`: si el día cuenta como trabajado para el sueldo, cuenta también
      -- para el prorrateo del feriado. Tenerlo en un solo sitio evita que el
      -- mismo día sea «trabajado» en una línea y «no trabajado» en la de al lado.
      select case when pe.sueldo_fijo
                  -- ⇩ CAMBIO 0417 ⇩ Antes: el salario completo, sin mirar si
                  -- la persona entro o ceso a mitad de ESTE rango. `v_dias`
                  -- es el largo del PERIODO completo (0239: cuando hay
                  -- p_periodo_id), no del rango truncado que le pasa
                  -- fn_liquidacion con "ni un dia mas" -- asi que un cese a
                  -- mitad de mes prorratea aqui, no alla.
                  then round(coalesce(sf.salario, 0) * coalesce(sf.dias_activo, v_dias) / v_dias, 2)
                  else coalesce(hh.pago, 0)
                       -- CAMBIO 0275 · LA MISMA TARIFA DE RESPALDO QUE LA 0254.
                       -- Lo normal sigue siendo el promedio de lo que se le pago
                       -- por dia trabajado (art. 15 del D. Leg. 713, la 0177).
                       -- Pero quien pasa el periodo ENTERO de vacaciones no tiene
                       -- dias marcados: el promedio es 0/0 y cobra CERO el mes de
                       -- su descanso. La 0254 ya resolvio exactamente esto para el
                       -- descanso medico y la 0262 para la maternidad; vacaciones
                       -- —que es el caso MAS probable de los tres, porque son 30
                       -- dias calendario contra un periodo de 31— se quedo sin el.
                       + (case when jp.base_periodo > 0 then coalesce(vacd.hpago, 0) / jp.base_periodo   -- CAMBIO 0642 · horas del día × sueldo DEL DÍA
                    else coalesce(
                           hh.pago / nullif(hh.dias_marcados, 0),
                           coalesce(sf.salario, 0) / nullif(labp.dias, 0),
                           0
                         ) * coalesce(vacd.dias, 0) end)
                       -- CAMBIO 0254 · los dias de descanso medico que asume CAYLA.
                       -- Van DENTRO de pago_base, igual que los de vacaciones desde
                       -- la 0177, y por la misma razon practica: chk_foto_cuadra
                       -- compara el total contra pago_base, asi que un concepto
                       -- nuevo por fuera obligaria a tocar la tabla congelada, la
                       -- restriccion y fn_planilla_congelar. Aqui los dos lados se
                       -- mueven juntos y no hay nada que descuadrar.
                       --
                       -- LA TARIFA DEL DIA, con respaldo. Lo normal es el promedio
                       -- de lo que se le pago por dia trabajado, que es lo que hace
                       -- la 0177. Pero quien pasa el periodo ENTERO de descanso
                       -- medico no tiene dias marcados: el promedio seria 0/0 y
                       -- cobraria cero, que es justo el defecto que esta migracion
                       -- viene a quitar. Por eso el respaldo con su tarifa de
                       -- contrato: salario del tramo entre sus dias laborables.
                       + (case when jp.base_periodo > 0 then coalesce(dmd.hpago, 0) / jp.base_periodo   -- CAMBIO 0642 · horas del día × sueldo DEL DÍA
                    else coalesce(
                           hh.pago / nullif(hh.dias_marcados, 0),
                           coalesce(sf.salario, 0) / nullif(labp.dias, 0),
                           0
                         ) * coalesce(dmd.dias, 0) end)
                       -- CAMBIO 0314 · las demas licencias con goce. Misma
                       -- tarifa y mismo respaldo que el descanso medico, y
                       -- DENTRO de pago_base por el mismo motivo que escribio
                       -- la 0254: un concepto por fuera obliga a tocar la tabla
                       -- congelada, fn_planilla_congelar y chk_foto_cuadra, y
                       -- olvidar uno de los tres aborta el cierre del equipo.
                       + (case when jp.base_periodo > 0 then coalesce(lic.hpago, 0) / jp.base_periodo   -- CAMBIO 0642 · horas del día × sueldo DEL DÍA
                    else coalesce(
                           hh.pago / nullif(hh.dias_marcados, 0),
                           coalesce(sf.salario, 0) / nullif(labp.dias, 0),
                           0
                         ) * coalesce(lic.dias, 0) end)
                       -- CAMBIO 0262 · el subsidio por maternidad, DENTRO de
                       -- pago_base por el mismo argumento que la 0254 escribio
                       -- para el descanso medico: un concepto por fuera obliga a
                       -- columna nueva, a tocar fn_planilla_congelar y a
                       -- reescribir chk_foto_cuadra, y olvidar uno de los tres
                       -- aborta el cierre para todo el equipo. Aqui los dos lados
                       -- se mueven juntos y no hay nada que descuadrar.
                       + round(coalesce(mat.monto, 0), 2)
                  end as pago_base,
             -- Informativos, para que la boleta pueda decirlo con su nombre.
             case when pe.sueldo_fijo then 0
                  else (case when jp.base_periodo > 0 then coalesce(dmd.hpago, 0) / jp.base_periodo   -- CAMBIO 0642 · horas del día × sueldo DEL DÍA
                    else coalesce(
                         hh.pago / nullif(hh.dias_marcados, 0),
                         coalesce(sf.salario, 0) / nullif(labp.dias, 0),
                         0
                       ) * coalesce(dmd.dias, 0) end) end as monto_descanso_medico,
             coalesce(dmd.dias, 0) as dias_descanso_medico_pagados,
             -- CAMBIO 0314 · informativos. El monto YA esta en pago_base.
             case when pe.sueldo_fijo then 0
                  else (case when jp.base_periodo > 0 then coalesce(lic.hpago, 0) / jp.base_periodo   -- CAMBIO 0642 · horas del día × sueldo DEL DÍA
                    else coalesce(
                         hh.pago / nullif(hh.dias_marcados, 0),
                         coalesce(sf.salario, 0) / nullif(labp.dias, 0),
                         0
                       ) * coalesce(lic.dias, 0) end) end as monto_licencia_con_goce,
             coalesce(lic.dias, 0) as dias_licencia_con_goce,
             -- CAMBIO 0262 · informativos. El monto YA esta en pago_base.
             case when pe.sueldo_fijo then 0
                  else round(coalesce(mat.monto, 0), 2) end as monto_subsidio_maternidad,
             coalesce(mat.dias, 0) as dias_subsidio_maternidad,
             coalesce(mat.dias_sin_monto, 0) as dias_maternidad_sin_monto,
             -- CAMBIO 0262 · EL PISO DE ESSALUD, PRORRATEADO.
             --
             -- El art. 33 del D.S. 009-97-SA dice que la base minima RMV se
             -- aplica «independientemente de las horas y dias laborados» —de ahi
             -- el piso de la 0116— PERO agrega una excepcion expresa: cuando la
             -- persona percibe SUBSIDIOS, la base minima «se determinara de forma
             -- proporcional a los dias no subsidiados del mes».
             --
             -- Sin esto, por alguien de licencia todo el mes CAYLA declararia la
             -- RMV entera y aportaria 9% sobre ella, cuando la ley le pide 9%
             -- sobre la parte no subsidiada. No perjudica a la persona: es plata
             -- de la empresa y una declaracion que no corresponde.
             --
             -- El divisor es el PERIODO (29 al 28), no el mes calendario, porque
             -- es el tramo que esta planilla liquida. La norma dice «del mes»;
             -- aqui el mes de pago es el periodo.
             round(v_rmv * ((p_fin - p_ini + 1)
                            - (case when pe.sueldo_fijo then 0
                                    else coalesce(mat.dias, 0) end))::numeric
                         / (p_fin - p_ini + 1), 2) as piso_essalud,
             case when pe.sueldo_fijo then 0
                  else (case when jp.base_periodo > 0 then coalesce(vacd.hpago, 0) / jp.base_periodo   -- CAMBIO 0642 · horas del día × sueldo DEL DÍA
                    else coalesce(                       -- CAMBIO 0275
                         hh.pago / nullif(hh.dias_marcados, 0),
                         coalesce(sf.salario, 0) / nullif(labp.dias, 0),
                         0
                       ) * coalesce(vacd.dias, 0) end) end as monto_vacaciones,
             -- ⇩ CAMBIO 0276 ⇩ `horas_vacaciones` y `horas_descanso_medico`
             -- vivían acá y las usaba UN solo consumidor: el prorrateo del
             -- feriado. Ese se mudó a `fn_feriado_devengado`, que las calcula
             -- con la MISMA fórmula —respaldo de la 0275 incluido— y por eso
             -- estas dos columnas se retiran en vez de quedarse sin lector.
             coalesce(vacd.dias, 0) as dias_vacaciones_pagados,
             coalesce(hh.basica, 0) as basica,   -- CAMBIO 0105
             coalesce(hh.sin_sal, 0) as horas_sin_salario,
             -- CAMBIO 0573 · para la boleta: con qué base se pagó al practicante
             -- y cuántas de sus horas se pagaron (null para todos los demás).
             hp.h_sem as base_horas_semana,
             hh.horas_pagadas,
             hh.horas_sobre_tope,
             -- CAMBIO 0642 · para la boleta y para DO: qué se pactó y cuánto se programó.
             jp.h_sem as jornada_pactada_horas,
             jp.base_periodo as horas_programadas_periodo,
             jp.semana_cargada as horas_semana_cargadas,
             jp.autorizadas as horas_autorizadas_periodo
      from (select 1) _sf
      -- ⇩⇩⇩ CAMBIO 0573 ⇩⇩⇩ LA BASE DE HORAS DEL PRACTICANTE ES 30 H SEMANALES.
      --
      -- Para todos los demás la hora vale salario ÷ (6.5 × días del periodo):
      -- 45.5 h a la semana. Para un practicante (vínculo `practicante`, las dos
      -- modalidades) la subvención pactada corresponde a 30 h semanales —la
      -- jornada máxima del preprofesional, Ley 28518 art. 44—, o a las horas de
      -- su convenio FIRMADO si pactó menos (la menor si hay más de uno en el
      -- periodo: la que más le favorece). Su hora vale subvención ÷ (esas horas
      -- × días del periodo ÷ 7), y lo que marque por encima de esas horas no se
      -- paga (`tope`, por los días que estuvo activo en el rango). Para quien no
      -- es practicante, `h_sem` es null y todo sigue igual que en la 0555.
      --
      -- ⇩ CAMBIO 0575 ⇩ DOS CORRECCIONES a lo de arriba (Felipe, 2026-10-31):
      --   1 · La base la decide la MODALIDAD, no el vínculo («lo que debe tener
      --       valor es la modalidad»): el PREPROFESIONAL se paga sobre 30 h
      --       semanales y el EGRESADO (modalidad `profesional`) sobre 45 h. Los
      --       dos tienen vínculo `practicante`: la modalidad solo puede existir
      --       con ese vínculo (CHECK personas_practicante_modalidad_coherente), y
      --       acá se repite la condición por si esa regla cambia algún día. Un
      --       practicante SIN modalidad cobra como antes de la 0573: h_sem null y
      --       la base de todos (6.5 h × días).
      --   2 · El tope es el del PERIODO ENTERO (horas pactadas × días ÷ 7), no el
      --       de los días activos. Prorrateado por días activos, a quien tenía un
      --       solo día en el rango le cortaba un día normal a 4.29 h (30 ÷ 7):
      --       medido en producción, 7.45 h marcadas → 4.29 h pagadas. El tope
      --       existe para que marcar de más no suba el pago del periodo; para
      --       eso basta el periodo entero, y no depende de que la fecha de
      --       ingreso o de cese estén bien cargadas.
      left join lateral (
        -- ⇩ CAMBIO 0576 ⇩ BASE FIJA Y TOPE SEMANAL (Felipe, 2026-10-31): la base sale
        -- del sueldo mínimo y de la modalidad, no del convenio («usar la fórmula de base
        -- 30 por el sueldo mínimo y en base a eso hacer el cálculo por hora… que dependa
        -- de los horarios que yo le pongo»). Se paga lo marcado, y el tope es SEMANAL:
        -- preprofesional base 30 y tope 30 h; egresado base 45 y tope 48 h. Las horas
        -- de un convenio ya no cambian el cálculo.
        select hb.h_sem,
               hb.h_sem * v_dias / 7.0 as base_periodo,
               hb.tope_sem as tope
          from (select case
                         when pe.tipo_vinculo is distinct from 'practicante' then null
                         -- CAMBIO 0575 · rige DESDE el periodo 2026-10-29 → 2026-11-28; antes, la fórmula de antes.
                         when p_ini < date '2026-10-29' then null
                         -- CAMBIO 0577 · los cuatro números salen de Parámetros, con el valor que regía al empezar el periodo.
                         when pe.practicante_modalidad = 'preprofesional' then fn_parametro_valor_en('practicante_base_preprofesional', p_ini)
                         when pe.practicante_modalidad = 'profesional'    then fn_parametro_valor_en('practicante_base_egresado', p_ini)
                       end as h_sem,
                       case
                         when pe.tipo_vinculo is distinct from 'practicante' then null
                         when p_ini < date '2026-10-29' then null
                         when pe.practicante_modalidad = 'preprofesional' then fn_parametro_valor_en('practicante_tope_preprofesional', p_ini)
                         when pe.practicante_modalidad = 'profesional'    then fn_parametro_valor_en('practicante_tope_egresado', p_ini)
                       end as tope_sem) hb
      ) hp on true
      -- ⇧⇧⇧ CAMBIO 0573 ⇧⇧⇧
      -- ⇩⇩⇩ CAMBIO 0642 ⇩⇩⇩ LA JORNADA PACTADA (0641): UN SUELDO FIJO POR LAS HORAS QUE
      -- LE TOCABAN. Quien tiene pactada una jornada menor (37 h por S/ 1,300) cobra su
      -- sueldo del periodo ENTERO si cumple todo lo que le tocaba, y cada hora que no
      -- trabajó sin justificar baja ese sueldo en la misma proporción. La hora vale
      -- salario ÷ (las horas que le tocaban en el periodo entero) —no 6.5 × días—, y
      -- lo que marque POR ENCIMA de lo que le tocaba ese día no se paga solo: se informa
      -- (`horas_sobre_tope`) y DO decide si lo autorizó. Es el mismo mecanismo del
      -- practicante (0573-0577) con otro divisor y otro tope. Sin pacto, o sin horario
      -- cargado (base 0), `jp.base_periodo` no es mayor que 0 y todo sigue EXACTAMENTE
      -- igual que en la 0627: cada cambio de abajo es `coalesce(…, lo de siempre)`.
      left join lateral (
        select jj.horas_semana as h_sem, jj.base_periodo,
               -- Lo que Turnos le cargó por semana, promediado en 4 semanas exactas (28 días
               -- contienen cuatro de cada día): es lo que se compara con lo pactado, y no
               -- depende de cuántos días extra tenga el periodo.
               case when jj.base_periodo > 0 then
                 (select round(sum(fn_horas_programadas_dia(pe.id, dd::date)) / 4.0, 2)
                    from generate_series(p_ini, p_ini + 27, interval '1 day') dd)
               end as semana_cargada,
               (select coalesce(sum(ha.horas), 0) from horas_autorizadas ha
                 where ha.persona_id = pe.id and ha.fecha between p_ini and p_ini + v_dias - 1) as autorizadas
          from fn_jornada_pactada_en(pe.id, p_ini, v_dias) jj
      ) jp on true
      -- ⇧⇧⇧ CAMBIO 0642 ⇧⇧⇧
      left join lateral (
        -- ⇩ CAMBIO 0105 ⇩ El salario del día deja de ser un bloque único: es la
        -- básica legal más la brecha hasta el rango, multiplicada por la
        -- puntuación del mes (100 si no hay fila). Dos guardas para que nunca
        -- pague de menos por descuido:
        --   · sin básica legal fijada → el salario del tramo, como siempre
        --   · si el tramo está por debajo de la básica → el tramo, sin subirlo
        -- Y la propiedad que lo hace seguro: al 100%, base + (rango − base) es
        -- el rango exacto, así que el defecto no mueve ningún pago.
        -- ⇩ CAMBIO 0576 ⇩ EL TOPE ES POR SEMANA (lunes a domingo), no por periodo.
        -- Con el tope del periodo, quien cumplía EXACTAMENTE su jornada cada semana
        -- quedaba topado en los periodos con más días hábiles y cobraba menos en los
        -- cortos (≈ −S/ 175 al año, medido por la revisión de la 0573). Por semana,
        -- quien cumple su jornada nunca toca el tope, y lo que pase de 30 (o 48) h en
        -- una semana no se paga: cada día de esa semana se paga en la proporción `f`
        -- que entra en el tope, con su propio salario. Sin tope (no practicante), f = 1.
        select coalesce(sum(case when d.salario is not null then d.h * d.f * d.sal_dia / coalesce(hp.base_periodo, case when jp.base_periodo > 0 then jp.base_periodo end, v_base) end), 0) as pago,
               -- La parte que corresponde a la básica legal NO se escala por la
               -- puntuación: es lo fijo. Se prorratea solo por horas.
               coalesce(sum(case when d.salario is not null and pe.sueldo_base_legal is not null
                                 then d.h * d.f * least(pe.sueldo_base_legal, d.salario) / coalesce(hp.base_periodo, case when jp.base_periodo > 0 then jp.base_periodo end, v_base) end), 0) as basica,
               coalesce(sum(case when d.salario is null then d.h end), 0) as sin_sal,
               -- CAMBIO 0177 · cuánto vale UN día de esta persona, en soles y en
               -- horas, sin volver a derivar su salario ni su jornada.
               count(*) filter (where d.h > 0 and d.f > 0) as dias_marcados,
               coalesce(sum(d.h), 0) as horas_totales,
               coalesce(sum(case when d.salario is not null then d.h * d.f end), 0) as horas_pagadas,
               coalesce(sum(case when d.salario is not null then d.h * (1 - d.f) end), 0) as horas_sobre_tope
        from (
          select w.*,
                 -- CAMBIO 0577 · `1` y no `1.0`: el decimal de más cambiaba la escala del pago y, al
                 -- dividirlo entre los días (vacaciones, descanso médico), movía S/ 0.01 a la planilla.
                 -- CAMBIO 0642 · con pacto, lo que se paga de un día es lo MENOR entre lo que
                 -- marcó y lo que le tocaba (un día que no le tocaba: nada, se informa). Un
                 -- día sin horas marcadas no tiene nada que topar.
                 case when jp.base_periodo > 0 then (case when w.h > 0 then least(1, coalesce(w.prog, 0) / w.h) else 1 end)
                      when hp.tope is null or w.h_semana is null or w.h_semana <= hp.tope then 1
                      else hp.tope / w.h_semana end as f
          from (
            select x.h, tt.salario,
                   case
                     when pe.sueldo_base_legal is null then tt.salario
                     when tt.salario <= pe.sueldo_base_legal then tt.salario
                     -- CAMBIO 0171 · el rendimiento ya no escala el sueldo: se paga el tramo.
                     else tt.salario
                   end as sal_dia,
                   sum(case when tt.salario is not null then x.h end)
                     over (partition by date_trunc('week', x.fecha)) as h_semana,
                   -- CAMBIO 0642 · cuántas horas le tocaban ESE día (null si no tiene pacto).
                   case when jp.base_periodo > 0 then
                     fn_horas_programadas_dia(x.persona_id, x.fecha)
                     + coalesce((select ha.horas from horas_autorizadas ha
                                  where ha.persona_id = x.persona_id and ha.fecha = x.fecha), 0)
                   end as prog
            from horas x
            left join lateral (
              select t.salario from tramos t
              where t.persona_id = x.persona_id and x.fecha between t.t_ini and t.t_fin
              order by t.t_ini desc limit 1
            ) tt on true
            where x.persona_id = pe.id
          ) w
        ) d
      ) hh on true
      left join lateral (
        select t.salario,
               -- ⇩ CAMBIO 0417 ⇩ Dias de ESTE rango en que la persona estuvo
               -- de verdad empleada: desde que entro (o el inicio del rango,
               -- lo que sea mas tarde) hasta que ceso (o el fin del rango, lo
               -- que sea mas temprano). Fuera de ese tramo no cobra, aunque
               -- el rango completo tenga v_dias dias.
               greatest(0, least(p_fin, coalesce(pe.fecha_cese, p_fin))
                          - greatest(p_ini, pe.fecha_ingreso) + 1) as dias_activo
        from tramos t
        where t.persona_id = pe.id
        order by t.t_fin desc, t.t_ini desc limit 1
      ) sf on true
      -- ⇩⇩⇩ CAMBIO 0177 ⇩⇩⇩ Días del periodo que esta persona pasó de vacaciones
      -- Y que además le tocaba trabajar. Los domingos dentro del rango no se
      -- cuentan: no los habría trabajado, así que pagarlos sería pagar de más.
      -- La condición de «¿le tocaba?» es LA MISMA que usa el bloque `lab` y que
      -- usan las faltas (0054, 0060): horario_por_dia si existe, dias_laborables si no.
      left join lateral (
        select count(*)::int as dias,
               coalesce(sum(case when jp.base_periodo > 0 then fn_horas_programadas_dia(pe.id, d.d::date)
                          * coalesce((select t.salario from tramos t where t.persona_id = pe.id
                                       and d.d::date between t.t_ini and t.t_fin order by t.t_ini desc limit 1), 0) end), 0) as hpago   -- CAMBIO 0642
        from generate_series(p_ini, p_fin, interval '1 day') d
        join lateral (
          select ha.dias_laborables, ha.horario_por_dia
          from horarios_asignados ha
          where ha.persona_id = pe.id and ha.vigente_desde <= d.d::date
          order by ha.vigente_desde desc limit 1
        ) hv on true
        -- ⇩ CAMBIO 0186 ⇩ Solo a quien está en planilla. Un locador no tiene
        -- vacaciones: no son un permiso, son un beneficio social de una relación
        -- laboral. Va acá arriba y no en el `select` de fuera porque `vacd.dias`
        -- alimenta tres columnas —pago_base, monto_vacaciones y horas_vacaciones—
        -- y filtrar en una sola dejaría el día siendo «pagado» en un sitio y
        -- «no trabajado» en otro. Es el mismo cuidado que la 0177 se tomó con el
        -- feriado. Ver la cabecera para por qué esto es más que un monto.
        where pe.en_planilla
          and exists (
                select 1 from vacaciones v
                where v.persona_id = pe.id
                  and d.d::date between v.fecha_inicio and v.fecha_fin)
          -- ⇩⇩⇩ CAMBIO 0286 ⇩⇩⇩ UN DIA FICHADO NO SE PAGA TAMBIEN COMO AUSENCIA.
          -- `fn_provisiones` excluye este dia desde la 0135; la boleta nunca se
          -- entero, y como la boleta es el camino automatico, eso salia del
          -- banco cada mes. Medido: S/337,93 por una semana solapada.
          and not exists (
                select 1 from jornadas j
                where j.persona_id = pe.id and j.fecha = d.d::date
                  and j.horas_trabajadas is not null and j.horas_trabajadas > 0)
          and case
                -- CAMBIO 0642 · con pacto, le tocaba lo que dice `fn_horas_programadas_dia` (el turno manda),
                -- y un feriado no se paga aquí: lo acredita el feriado.
                when jp.base_periodo > 0 then fn_horas_programadas_dia(pe.id, d.d::date) > 0
                                              and not exists (select 1 from feriados fe where fe.fecha = d.d::date)
                when hv.horario_por_dia is not null
                  then hv.horario_por_dia ? (extract(dow from d.d)::int::text)
                else extract(dow from d.d)::int = any(hv.dias_laborables)
              end
          -- ⇩ CAMBIO 0418 ⇩ NI UN DÍA DESPUÉS DEL CESE. `fn_cesar_persona`
          -- (0327) cierra `asignaciones_salario` y `horarios_asignados` en la
          -- fecha de cese, pero un periodo de vacaciones registrado ANTES de
          -- cesar puede seguir corriendo después — y sin este filtro, esos
          -- días de más se seguían pagando como si la persona siguiera activa.
          -- Medido: S/273,50 por 5 días de vacaciones posteriores al cese.
          and (pe.fecha_cese is null or d.d::date <= pe.fecha_cese)
      ) vacd on true
      -- ⇧⇧⇧ CAMBIO 0177 ⇧⇧⇧

      -- ⇩⇩⇩ CAMBIO 0254 ⇩⇩⇩ Dias de descanso medico que CAYLA paga
      --
      -- DOS CUENTAS DISTINTAS QUE NO SE MEZCLAN, y mezclarlas da mal las dos:
      --   · el TOPE se cuenta en dias CALENDARIO del ano, porque asi lo cuenta
      --     EsSalud y asi lo escribe el RIT art. 31 f);
      --   · lo que se PAGA son los dias que le tocaba trabajar, porque pagar un
      --     domingo que no habria trabajado seria pagar de mas. Es el mismo
      --     cuidado que se tomo la 0177 con las vacaciones.
      --
      -- La numeracion va PARTIDA POR ANO y sobre el rango entero de la ausencia,
      -- no recortada al periodo: un descanso del 28/12 al 05/01 aporta 4 dias a
      -- un ano y 5 al siguiente, que es como lo cuenta la 0197.
      --
      -- Y UN DIA QUE YA PAGA POR OTRA VIA NO SE PAGA DOS VECES. El caso salio
      -- solo: el descanso medico del 29/07 al 03/08 de 2026 empieza en Fiestas
      -- Patrias, que la planilla ya paga en su propia linea. Sin este filtro ese
      -- dia se cobraria dos veces, y el descuadre no lo caza nadie porque las dos
      -- lineas estarian "bien" cada una por su lado.
      left join lateral (
        select count(*)::int as dias,
               coalesce(sum(case when jp.base_periodo > 0 then fn_horas_programadas_dia(pe.id, dm.dia)
                          * coalesce((select t.salario from tramos t where t.persona_id = pe.id
                                       and dm.dia between t.t_ini and t.t_fin order by t.t_ini desc limit 1), 0) end), 0) as hpago   -- CAMBIO 0642
        from (
          select dd.d::date as dia,
                 row_number() over (partition by extract(year from dd.d)
                                    order by dd.d) as n
          from ausencias a
          join lateral generate_series(a.fecha_inicio, a.fecha_fin, interval '1 day') as dd(d) on true
          where a.persona_id = pe.id
            and a.tipo = 'descanso_medico'
            and a.anulada_at is null
            -- ⇩⇩⇩ CAMBIO 0306 ⇩⇩⇩ SOLO LO QUE DO APROBÓ SE PAGA. Antes de esto,
            -- el filtro miraba anulada_at y nada más: un descanso médico
            -- registrado por la encargada de sede pagaba igual que uno
            -- aprobado por Desarrollo Organizacional, aunque
            -- fn_aprobar_ausencia exista justo para que DO sea quien decide
            -- qué convierte días en plata (ver el guard de esa función).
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
          and dm.dia between p_ini and p_fin
        -- ⇩⇩⇩ CAMBIO 0293 ⇩⇩⇩ EL FERIADO DENTRO DE UN DESCANSO MEDICO SI SE
        -- PAGA, Y ESTO REVIERTE UNA DECISION DE LA 0254.
        --
        -- Aqui decia `and not exists (select 1 from feriados f where f.fecha =
        -- dm.dia)`. La 0254 lo puso con este argumento, escrito en su cabecera:
        -- «el descanso medico del 29/07 al 03/08 empieza en Fiestas Patrias,
        -- QUE LA PLANILLA YA PAGA EN SU PROPIA LINEA. Sin este filtro ese dia se
        -- cobraria dos veces».
        --
        -- LA PREMISA NO SE SOSTIENE, y se ve midiendo: el feriado NO es una
        -- linea que pague un dia entero, es un PRORRATEO. Quien trabajo el mes
        -- completo cobra S/350,26 de feriados y quien falto una semana cobra
        -- S/252,24. No cubre ese dia: se reparte. Asi que no habia doble pago
        -- que evitar — habia un dia que no pagaba nadie.
        --
        -- Y LA NORMA LO DICE EXPRESAMENTE. La cadena son tres articulos:
        --   · art. 8 del D. Leg. 713: el feriado se paga «la remuneracion
        --     ordinaria correspondiente a un dia de trabajo» y «su abono se
        --     rige por lo dispuesto en el ARTICULO 4»;
        --   · art. 4: «se abonara en forma directamente proporcional al numero
        --     de DIAS EFECTIVAMENTE TRABAJADOS»;
        --   · art. 3 del D.S. 012-92-TR: «por excepcion (...) se consideran
        --     dias efectivamente trabajados: a) las inasistencias por (...)
        --     ENFERMEDADES DEBIDAMENTE COMPROBADAS, hasta que la Seguridad
        --     Social asuma la cobertura».
        --
        -- Ese «hasta que la Seguridad Social asuma la cobertura» son justo los
        -- primeros 20 dias que paga CAYLA, que es el tope que `v_tope_dm` ya
        -- aplica. Un dia de descanso medico documentado CUENTA como trabajado.
        --
        -- LO QUE COSTABA: S/62,90 por cada feriado caido dentro de un parte
        -- medico, y solo a quien esta enfermo — a quien esta de vacaciones no,
        -- porque `vacd` nunca tuvo esta exclusion. Medido con dos personas
        -- identicas, mismo tramo de cinco dias y mismo feriado dentro: descanso
        -- medico S/1.664,20 contra vacaciones S/1.734,13.
        --
        -- NO SE TOCA EL PRORRATEO GENERAL, que es decision de Felipe y esta
        -- confirmada en docs/planilla-anexo-tecnico.md: «que un part-time cobre
        -- menos feriado no es un bug». Esto es otra cosa: es que un dia que la
        -- norma manda contar como trabajado no se estaba contando.
          and not exists (select 1 from vacaciones v
                           where v.persona_id = pe.id
                             and dm.dia between v.fecha_inicio and v.fecha_fin)
          -- ⇩⇩⇩ CAMBIO 0286 ⇩⇩⇩ UN DIA FICHADO NO SE PAGA TAMBIEN COMO AUSENCIA.
          -- `fn_provisiones` excluye este dia desde la 0135; la boleta nunca se
          -- entero, y como la boleta es el camino automatico, eso salia del
          -- banco cada mes. Medido: S/337,93 por una semana solapada.
          and not exists (
                select 1 from jornadas j
                where j.persona_id = pe.id and j.fecha = dm.dia
                  and j.horas_trabajadas is not null and j.horas_trabajadas > 0)
          and case
                -- CAMBIO 0642 · con pacto, le tocaba lo que dice `fn_horas_programadas_dia` (el turno manda),
                -- y un feriado no se paga aquí: lo acredita el feriado.
                when jp.base_periodo > 0 then fn_horas_programadas_dia(pe.id, dm.dia) > 0
                                              and not exists (select 1 from feriados fe where fe.fecha = dm.dia)
                when hv.horario_por_dia is not null
                  then hv.horario_por_dia ? (extract(dow from dm.dia)::int::text)
                else extract(dow from dm.dia)::int = any(hv.dias_laborables)
              end
          -- ⇩ CAMBIO 0418 ⇩ mismo criterio que `vacd`, dos laterales arriba:
          -- ni un día de descanso médico posterior al cese.
          and (pe.fecha_cese is null or dm.dia <= pe.fecha_cese)
      ) dmd on true

      -- ⇩⇩⇩ CAMBIO 0314 ⇩⇩⇩ LAS DEMAS LICENCIAS QUE EL CATALOGO DICE QUE PAGAN
      --
      -- Hasta aqui esta funcion conocia DOS tipos de ausencia por su nombre:
      -- `descanso_medico` y `maternidad`. Cualquier otro que el catalogo
      -- marcara `paga = true` se ignoraba en silencio.
      --
      -- Eso dejaba una trampa: `licencia_con_goce` esta activa, sale en el
      -- desplegable, y la pantalla avisa al aprobarla que «esos dias entran en
      -- su planilla». No entraban. Cero usos en la historia, asi que no le
      -- costo un sol a nadie — pero el dia que alguien la usara, no cobraba.
      --
      -- Y el art. 23.4 del Reglamento Interno lo manda expresamente: se computa
      -- como tiempo laborado, ademas de las horas registradas, «c) las
      -- licencias y los permisos con goce de haber previstos por la ley y por
      -- este Reglamento, incluidos los de los articulos 22, 31 y 33».
      --
      -- POR TIPO Y NO POR NOMBRE, que es lo que evita que vuelva a pasar. En
      -- vez de agregar un lateral cada vez que nace un tipo, este mira
      -- `tipos_ausencia.paga` y excluye los tres que YA tienen tratamiento
      -- propio. El proximo tipo que se cree marcado como que paga, se paga.
      --
      -- LAS CINCO EXCLUSIONES SON LAS DE `dmd`, copiadas a proposito. Cada una
      -- costo dinero aprenderla y no hay motivo para que aqui valgan otras:
      --   · solo lo que DO aprobo (0306);
      --   · nada anulado;
      --   · nada fuera del periodo;
      --   · ni un dia que ya paga `vacd` — se cobraria dos veces;
      --   · ni un dia FICHADO (0286: costaba S/337,93 por semana solapada);
      --   · y solo dias que le tocaba trabajar.
      --
      -- SIN TOPE, a diferencia del descanso medico. El de 20 dias es de la Ley
      -- 26790 y solo aplica a la incapacidad temporal; una licencia por
      -- fallecimiento o por enfermedad grave de un familiar dura lo que la ley
      -- de cada caso diga, y quien la aprueba ya decidio cuantos dias son.
      left join lateral (
        select count(*)::int as dias,
               coalesce(sum(case when jp.base_periodo > 0 then fn_horas_programadas_dia(pe.id, dd.d::date)
                          * coalesce((select t.salario from tramos t where t.persona_id = pe.id
                                       and dd.d::date between t.t_ini and t.t_fin order by t.t_ini desc limit 1), 0) end), 0) as hpago   -- CAMBIO 0642
        from ausencias a
        join tipos_ausencia t on t.codigo = a.tipo and t.paga
        join lateral generate_series(a.fecha_inicio, a.fecha_fin,
                                     interval '1 day') as dd(d) on true
        join lateral (
          select ha.dias_laborables, ha.horario_por_dia
          from horarios_asignados ha
          where ha.persona_id = pe.id and ha.vigente_desde <= dd.d::date
          order by ha.vigente_desde desc limit 1
        ) hv on true
        where a.persona_id = pe.id
          -- Los tres que ya tienen su propio lateral, con sus propias reglas:
          -- el tope de la 26790, el subsidio por dia calendario y `vacd`.
          and a.tipo not in ('descanso_medico', 'maternidad', 'vacaciones')
          and a.anulada_at is null
          and a.aprobada_at is not null
          and pe.en_planilla
          and dd.d::date between p_ini and p_fin
          and not exists (select 1 from vacaciones v
                           where v.persona_id = pe.id
                             and dd.d::date between v.fecha_inicio and v.fecha_fin)
          and not exists (
                select 1 from jornadas j
                where j.persona_id = pe.id and j.fecha = dd.d::date
                  and j.horas_trabajadas is not null and j.horas_trabajadas > 0)
          and case
                -- CAMBIO 0642 · con pacto, le tocaba lo que dice `fn_horas_programadas_dia` (el turno manda),
                -- y un feriado no se paga aquí: lo acredita el feriado.
                when jp.base_periodo > 0 then fn_horas_programadas_dia(pe.id, dd.d::date) > 0
                                              and not exists (select 1 from feriados fe where fe.fecha = dd.d::date)
                when hv.horario_por_dia is not null
                  then hv.horario_por_dia ? (extract(dow from dd.d)::int::text)
                else extract(dow from dd.d)::int = any(hv.dias_laborables)
              end
          -- ⇩ CAMBIO 0418 ⇩ mismo criterio que `vacd` y `dmd`: ni un día de
          -- licencia con goce posterior al cese.
          and (pe.fecha_cese is null or dd.d::date <= pe.fecha_cese)
      ) lic on true

      -- ⇩⇩⇩ CAMBIO 0262 ⇩⇩⇩ EL SUBSIDIO POR MATERNIDAD.
      --
      -- CUENTA DIAS CALENDARIO, no dias laborables, y esa es la diferencia de
      -- fondo con el lateral `dmd` de arriba. El descanso medico que asume CAYLA
      -- es SUELDO: se paga por los dias que a esa persona le tocaba trabajar. El
      -- subsidio de maternidad no es sueldo — es una prestacion economica de
      -- EsSalud que cubre los 98 dias corridos de la licencia, domingos
      -- incluidos. Contarlo por dias laborables le quitaria a una integrante de
      -- Lima (5 dias) dos septimos de lo que le corresponde.
      --
      -- EL MONTO NO SE CALCULA AQUI, Y ES DELIBERADO. El promedio diario sale de
      -- los 12 meses anteriores a la contingencia, y esos 12 meses pueden incluir
      -- empleadores anteriores a CAYLA: una persona con ocho meses de casa tiene
      -- cuatro meses de historia que esta base NO CONTIENE. Calcularlo con lo que
      -- hay adentro produciria un numero mas bajo que el legal, con toda la
      -- apariencia de estar bien. Lo entra DO en `ausencias.subsidio_diario`,
      -- tomandolo del calculo de EsSalud, y aqui solo se multiplica.
      --
      -- EL FERIADO DE DENTRO SI SE CUENTA, y aqui esta la diferencia con el
      -- lateral `dmd`. Medido el 2026-08-15: quien pasa el periodo entero de
      -- licencia devenga S/0.00 de feriados —`fer` los paga en proporcion a las
      -- horas del mes, y no marco ninguna—, asi que excluir el feriado no evitaba
      -- una duplicacion: le quitaba el dia. Diez dias de licencia le pagaban
      -- nueve.
      --
      -- La duplicacion se evita por el OTRO lado, que es donde corresponde: el
      -- lateral `fer` deja de devengar los feriados que caen dentro de una
      -- licencia subsidiada. Durante el descanso el contrato esta suspendido y
      -- el feriado no genera concepto propio (D. Leg. 713 art. 8, que remite al
      -- art. 4: se abona «en forma directamente proporcional al numero de dias
      -- efectivamente trabajados»). El dia lo cubre el subsidio, entero.
      left join lateral (
        select coalesce(sum(case when x.subsidio_diario is not null
                                 then x.dias else 0 end), 0)::int          as dias,
               coalesce(sum(case when x.subsidio_diario is not null
                                 then x.dias * x.subsidio_diario
                                 else 0 end), 0)                           as monto,
               -- Los dias de licencia SIN monto entrado. No se pagan —no hay con
               -- que— pero viajan al JSON para que la pantalla pueda gritarlo. Un
               -- cero mudo aqui es exactamente el defecto que la 0254 vino a
               -- quitar del descanso medico.
               coalesce(sum(case when x.subsidio_diario is null
                                 then x.dias else 0 end), 0)::int          as dias_sin_monto
        from (
          select a.id, a.subsidio_diario, count(*)::int as dias
          from ausencias a
          join lateral generate_series(a.fecha_inicio, a.fecha_fin, interval '1 day') as dd(d) on true
          where a.persona_id = pe.id
            and a.tipo = 'maternidad'
            and a.anulada_at is null
            -- ⇩⇩⇩ CAMBIO 0306 ⇩⇩⇩ Misma regla que `dmd`: sin aprobación de DO
            -- no se paga. Ver el comentario de `dmd`, dos laterales más arriba.
            and a.aprobada_at is not null
            and pe.en_planilla
            and dd.d::date between p_ini and p_fin
            -- Las vacaciones si se descuentan: viven en otra tabla, pueden
            -- solaparse con la licencia y `vacd` ya las paga por su cuenta.
            and not exists (select 1 from vacaciones v
                             where v.persona_id = pe.id
                               and dd.d::date between v.fecha_inicio and v.fecha_fin)
            -- ⇩ CAMBIO 0418 ⇩ mismo criterio que `vacd`, `dmd` y `lic`: ni un
            -- día de subsidio por maternidad posterior al cese.
            and (pe.fecha_cese is null or dd.d::date <= pe.fecha_cese)
          group by a.id, a.subsidio_diario
        ) x
      ) mat on true

      -- Sus dias laborables del periodo. Solo alimenta el respaldo de la tarifa
      -- de arriba, para quien no marco ni un dia. No entra en ningun otro pago.
      left join lateral (
        select count(*)::int as dias
        from generate_series(p_ini, p_fin, interval '1 day') d
        join lateral (
          select ha.dias_laborables, ha.horario_por_dia
          from horarios_asignados ha
          where ha.persona_id = pe.id and ha.vigente_desde <= d.d::date
          order by ha.vigente_desde desc limit 1
        ) hv on true
        where case
                when hv.horario_por_dia is not null
                  then hv.horario_por_dia ? (extract(dow from d.d)::int::text)
                else extract(dow from d.d)::int = any(hv.dias_laborables)
              end
      ) labp on true
      -- ⇧⇧⇧ CAMBIO 0254 ⇧⇧⇧
    ) pb on true
    -- ⇩⇩⇩ CAMBIO 0199 ⇩⇩⇩ EL FACTOR SE APAGA EN ORIGEN, igual que en la 0196.
    --
    -- LA BOLETA TIENE SUS PROPIAS PROVISIONES. No salen de `fn_provisiones`:
    -- salen de acá. La 0196 conectó el interruptor por persona allá y dejó esta
    -- función sin tocar, así que la boleta de un locador seguía imprimiendo
    -- «Gratificación — la parte de este mes» con su monto al lado. Lo destapó la
    -- boleta en pantalla, no ninguna prueba: dos funciones calculaban lo mismo y
    -- solo una se enteró del cambio.
    --
    -- Cinco expresiones usan estos factores. Apagarlos acá las apaga las cinco;
    -- ponerle un `case` a cada una sería pedir que alguien olvide la quinta.
    cross join lateral (
      select case when fn_devenga(pe.id, 'grati')      then v_f_grati else 0 end as f_grati,
             case when fn_devenga(pe.id, 'cts')        then v_f_cts   else 0 end as f_cts,
             case when fn_devenga(pe.id, 'vacaciones') then v_f_vacas else 0 end as f_vacas
    ) dev
    -- ⇩ CAMBIO 0185 ⇩ El sobretiempo de esta persona, si lo hubo.
    --
    -- NO aplica a RxH ni a sueldo fijo, y por motivos distintos:
    --   · RxH: un locador no tiene jornada de trabajo. Pagarle horas extras
    --     sería un indicio de laboralidad, igual que la movilidad supeditada a
    --     asistencia que la 0117 ya le quitó.
    --   · Sueldo fijo: el art. 5 del D.S. 007-2002-TR excluye de la jornada
    --     máxima al personal de dirección y a quien no está sujeto a
    --     fiscalización inmediata — que es exactamente quién tiene sueldo fijo
    --     acá. Y su pago no depende de horas: calcular recargo sobre un monto
    --     fijo no significaría nada.
    left join lateral (
      -- CAMBIO 0349 · horas_25/horas_35/horas_recargo_25/horas_recargo_35:
      -- el mismo desglose que trae `sobret`, para que el JSON de salida
      -- pueda declarar el 25 % y el 35 % por separado.
      select s.horas, s.horas_recargo, s.desde, s.hasta,
             s.horas_25, s.horas_35, s.horas_recargo_25, s.horas_recargo_35
      from sobret s
      where s.persona_id = pe.id
        and pe.en_planilla is true
        and pe.sueldo_fijo is not true
        -- ⇩ CAMBIO 0187 ⇩ Personal de dirección. Es una tercera exclusión, no
        -- una variante de las dos de arriba: cobra por horas (no tiene sueldo
        -- fijo) y está en planilla (no es locador). Lo que la deja fuera es una
        -- categoría laboral, y por eso vive en su propia columna.
        and pe.personal_direccion is not true
    ) ot on true
    -- ⇩ CAMBIO 0280 ⇩ El descanso semanal trabajado de esta persona, si lo hubo.
    --
    -- DOS EXCLUSIONES, NO TRES, y la que falta es la decisión:
    --   · RxH: un locador no tiene descanso remunerado que respetarle. Mismo
    --     criterio que la 0199 le aplicó a los feriados.
    --   · Sueldo fijo: su pago no depende de horas, así que un recargo por
    --     horas no significaría nada — la 0173 ya tuvo que arreglar justo eso
    --     en el feriado.
    --
    -- AL PERSONAL DE DIRECCIÓN SÍ SE LE PAGA, y es lo que lo diferencia del
    -- sobretiempo. La 0187 lo excluye de aquél por el art. 5 del D.S.
    -- 007-2002-TR — pero ese artículo excluye de la JORNADA MÁXIMA, y el
    -- descanso semanal obligatorio es otra norma (D. Leg. 713), que no tiene
    -- esa exclusión. Decisión de Felipe el 2026-08-20, sobre su propio pago.
    -- Para revertirla basta añadir `and pe.personal_direccion is not true`.
    left join lateral (
      select s.horas_recargo, s.dias, s.desde, s.hasta
      from dsem s
      where s.persona_id = pe.id
        and pe.en_planilla is true
        and pe.sueldo_fijo is not true
    ) dsw on true
    left join lateral (
      select t.rango, t.salario, t.base_provision              -- CAMBIO 0111
      from tramos t
      where t.persona_id = pe.id
      order by t.t_fin desc, t.t_ini desc
      limit 1
    ) ref on true
    -- ⇩⇩⇩ CAMBIO 0114 ⇩⇩⇩ La tasa de pensión EXACTA de esta persona.
    --
    -- Hasta la 0113 el descuento usaba una sola tasa global (configuracion.tasa_afp,
    -- el 13% aproximado). Ahora sale del régimen de cada uno: Profuturo cobra
    -- 13.06%, Integra 12.92%, Prima 12.97%, Habitat 12.84% y la ONP 13.00% exacto.
    --
    -- Se elige la fila VIGENTE a la fecha de fin del periodo, no la última: así un
    -- periodo de mayo se calcula con la comisión que estaba vigente en mayo, aunque
    -- la AFP la haya cambiado en junio. Las comisiones se mueven, y la prima de
    -- seguro la actualiza la SBS cada trimestre.
    --
    -- SI LA PERSONA NO TIENE RÉGIMEN ASIGNADO, el lateral no devuelve fila y más
    -- abajo el coalesce cae a la tasa global. Así nadie se queda sin descuento por
    -- un dato faltante, y la migración se puede aplicar aunque falten personas por
    -- clasificar.
    left join lateral (
      select tp.aporte + tp.comision + tp.prima as tasa,
             -- CAMBIO 0262 · si este regimen grava el subsidio de EsSalud.
             tp.grava_subsidio
      from tasas_pension tp
      where tp.regimen = pe.regimen_pension
        and tp.vigente_desde <= p_fin
        and (tp.vigente_hasta is null or tp.vigente_hasta >= p_fin)
      order by tp.vigente_desde desc
      limit 1
    ) tpen on true
    -- ⇩⇩⇩ CAMBIO 0120 ⇩⇩⇩ LA ASIGNACIÓN POR EDUCACIÓN, por persona y con vigencia.
    --
    -- Por persona y no por rango porque depende del curso que cada uno lleva y de
    -- que traiga su comprobante. Dos personas del mismo rango pueden tener montos
    -- distintos, y eso no es un problema: es lo correcto, porque cada monto sigue
    -- el costo real de SU estudio. Que fueran todos iguales sería la señal de que
    -- el monto no sale de un comprobante sino de una resta.
    --
    -- Con vigencia porque alguien deja de estudiar en diciembre y en enero su
    -- asignación tiene que ser cero sin reescribir los meses en que sí estudió.
    -- ⇩⇩⇩ CAMBIO 0150 ⇩⇩⇩ Tres cambios, cada uno cerrando un agujero medido:
    --
    --   SUM y no LIMIT 1 · quien estudia y además tiene un hijo estudiando tenía
    --     dos filas y cobraba una; la otra se descartaba en silencio. El techo
    --     del rango se valida sobre la suma desde la 0149, así que sumar acá no
    --     puede pasarse del techo.
    --
    --   comprobante_url is not null · sin el papel no se paga. Una asignación se
    --     puede guardar mientras el comprobante llega (queda en amarillo en la
    --     pantalla), pero no devenga hasta que el papel esté cargado. Es lo que
    --     mantiene al concepto fuera de la remuneración: pagar sin comprobante es
    --     el caso exacto que la RTF 05449-4-2007 usó para desconocerlo.
    --
    --   p_ini y no p_fin · antes exigía seguir vigente el ÚLTIMO día del periodo,
    --     así que un ciclo que terminaba el 15 hacía que ese mes pagara CERO —
    --     habiendo estudiado y pagado la pensión del mes. Ahora basta con estar
    --     vigente al INICIAR el periodo y se paga el mes completo, que es como
    --     factura la institución.
    left join lateral (
      select sum(ae.monto) as monto,
             string_agg(distinct ae.institucion, ' · ') as instituciones
      -- ⇩⇩⇩ CAMBIO 0233 ⇩⇩⇩ El día de referencia, no el primer día del periodo.
      --
      -- La regla «vigente al iniciar» de arriba dejaba en CERO a todo el equipo:
      -- el periodo empieza el 29 del mes anterior y DO registra con fecha del
      -- día 1, así que `01/08 <= 29/07` era falso para las siete filas vigentes.
      -- Con periodos del 29 al 28, el día 1 ya es «a mitad de periodo»: el borde
      -- que la 0150 dejó abierto a propósito resultó ser el caso normal.
      --
      -- La 0150 anotó el arreglo como «cambiar p_ini por p_fin, una línea». Esa
      -- línea sola paga DOBLE, medido: una renovación que corta dentro del
      -- periodo —ciclo I hasta el 20/08, ciclo II desde el 21/08— se solapa por
      -- los dos lados y `sum()` cobra los dos ciclos. Con los datos de hoy no es
      -- hipotético: seis de las siete filas vencen entre el 31/08 y el 15/09 y
      -- renuevan al día siguiente.
      --
      -- Así que el filtro se parte en dos. `dref` busca el primer día del periodo
      -- en que la persona tiene ALGUNA asignación vigente; el `where` cobra las
      -- que estén vigentes ESE día. Un solo instante —nunca dos ciclos seguidos
      -- en el mismo mes— y un instante que se corre hacia adelante —quien
      -- empieza a mitad ya cobra—.
      --
      -- Las otras tres reglas siguen intactas y están medidas: dos cursos de
      -- verdad simultáneos suman igual, sin comprobante sigue sin pagar, y un
      -- ciclo que termina el día 5 sigue cobrando el mes completo.
      -- ⇩⇩⇩ CAMBIO 0524 ⇩⇩⇩ Un día de referencia POR ESTUDIO, no uno por persona.
      --
      -- El día de referencia de la 0233 era uno solo para toda la persona: el
      -- primer día del periodo con ALGUNA asignación vigente. Eso protege de pagar
      -- dos veces una renovación, pero deja que un estudio TAPE a los demás: si el
      -- único vigente el primer día es uno que se acaba ahí, ese día es el único
      -- de referencia y todo lo que empieza después queda sin pagar ese periodo.
      -- Medido el 2026-10-16 con una integrante de AQP: Duolingo terminaba el
      -- 28/09, primer día del periodo; Pop in colors (S/135) y el Instituto
      -- Italo Peruano (S/30) empezaban el 10/10 y la boleta sumó S/104.25 donde
      -- tocaban S/165.
      --
      -- Ahora cada fila busca su propio día de referencia entre las filas de SU
      -- estudio, y se paga si está vigente ESE día. Son del mismo estudio:
      --   · las vigencias de una misma familia (una corrección cierra la fila y
      --     abre otra con el mismo familia_id), o
      --   · las del mismo beneficiario —y mismo hijo, si es hijo— que son de la
      --     misma institución (sin mirar mayúsculas ni espacios de más: una
      --     renovación con un hueco de días cuenta igual), o que son CONTIGUAS:
      --     una empieza el día después de que la otra termina (un ciclo II que
      --     se registra con otro nombre sigue siendo el ciclo II).
      --
      -- Por qué ese criterio y no solo familia_id: una renovación es una fila
      -- NUEVA con familia nueva (fn_educacion_registrar solo reutiliza la familia
      -- al corregir), así que agrupar por familia pagaría los dos ciclos.
      --
      -- Lo que no cambia, medido: dos estudios simultáneos suman, sin comprobante
      -- no se paga, un ciclo que termina el día 5 sigue cobrando el mes, y una
      -- renovación contigua o de la misma institución se paga una sola vez.
      --
      -- Lo que SÍ cambia, y es decisión de negocio: un estudio que empieza a
      -- mitad de periodo cobra su mes completo ESE periodo aunque la persona ya
      -- tuviera otro vigente. La 0233 había decidido lo contrario («el segundo
      -- curso cobra el mes siguiente»), y esa decisión se revierte porque era la
      -- que dejaba a un estudio tapando a otro. Es la misma regla con la que el
      -- primer estudio ya cobra el mes completo cuando empieza a mitad.
      --
      -- Límite conocido: dos ciclos del MISMO beneficiario con instituciones
      -- distintas, no contiguos y que caigan en un mismo periodo se cobran los
      -- dos. En producción hoy no hay ningún par así entre renovaciones.
      from asignaciones_educacion ae
      cross join lateral (
        select min(greatest(a2.vigente_desde, p_ini)) as dia
        from asignaciones_educacion a2
        where a2.persona_id = pe.id
          and a2.comprobante_url is not null
          -- CAMBIO 0627: una asignación anulada no es parte de ningún estudio.
          and a2.anulada_at is null
          and a2.vigente_desde <= p_fin
          and a2.vigente_hasta >= p_ini
          and (   a2.familia_id = ae.familia_id
               or (    a2.beneficiario = ae.beneficiario
                   and lower(btrim(coalesce(a2.beneficiario_nombre, '')))
                     = lower(btrim(coalesce(ae.beneficiario_nombre, '')))
                   and (   lower(btrim(a2.institucion)) = lower(btrim(ae.institucion))
                        or a2.vigente_hasta + 1 = ae.vigente_desde
                        or ae.vigente_hasta + 1 = a2.vigente_desde)))
      ) dref
      where ae.persona_id = pe.id
        and ae.comprobante_url is not null
        and ae.anulada_at is null   -- CAMBIO 0627: anulada = no se paga
        and ae.vigente_desde <= dref.dia
        and ae.vigente_hasta >= dref.dia
    ) edu on true
    -- ⇩⇩⇩ CAMBIO 0236 ⇩⇩⇩ Por qué la educación vale cero, para que la boleta
    -- pueda decirlo en vez de borrar la línea.
    --
    -- Hasta hoy la boleta pintaba el concepto bajo `educacion > 0`, así que un
    -- monto en cero no salía en el documento: no salía «S/0.00», no salía nada.
    -- Es la razón de que el defecto que arregló la 0233 estuviera un mes entero
    -- a la vista de todo el equipo sin que nadie pudiera verlo — siete personas
    -- con su asignación vigente y su comprobante cargado, cobrando cero, y siete
    -- boletas que no mencionaban la educación por ninguna parte.
    --
    -- Un concepto que desaparece cuando falla es peor que uno que sale mal: el
    -- que sale mal se reclama. Con estos dos datos la boleta escribe la línea en
    -- cero y dice cuál de las dos cosas pasó.
    --
    -- Mira TODAS las asignaciones que se solapan con el periodo, con papel o sin
    -- él: la pregunta no es «cuánto se paga» —eso ya lo contestó `edu`— sino «hay
    -- algo que explicar». Por eso no filtra por comprobante ni por día de
    -- referencia. Si no hay ninguna, la persona no estudia y la boleta no dibuja
    -- nada, que es lo correcto: una línea en cero para quien no estudia sería
    -- ruido, no transparencia.
    left join lateral (
      select count(*) > 0 as hay,
             count(*) filter (where ae.comprobante_url is null) > 0 as sin_papel
      from asignaciones_educacion ae
      where ae.persona_id = pe.id
        and ae.vigente_desde <= p_fin
        and ae.vigente_hasta >= p_ini
        -- CAMBIO 0627: una anulada no dibuja la línea. Sin esto la boleta diría
        -- «falta cargar el comprobante» de un apoyo que ya no existe.
        and ae.anulada_at is null
    ) edudiag on true
    -- CAMBIO 0276 - EL FERIADO YA NO SE CALCULA ACA: SE PREGUNTA.
    left join lateral (
      select (fd.j->>'monto')::numeric      as monto,
             (fd.j->>'sin_tramo')::int      as sin_tramo,
             (fd.j->>'no_corresponde')::int as no_corresponde,
             (fd.j->>'compensados')::int    as compensados,
             fd.j->'detalle'                as detalle
      from (select fn_feriado_devengado_nucleo(pe.id, p_ini, p_fin, v_dias) as j) fd
    ) fer on true
    left join lateral (
      select om.cumplidos, om.total,
             case
               when om.cumplidos is null or ref.salario is null then 0
               -- CAMBIO 0171 · el plus por objetivos deja de pagar. Antes:
               -- 21% del salario al 100% de metas, 12.6% desde el 60%. Se
               -- devuelven los objetivos (sirven para promover) y cero soles.
               else 0
             end as monto
      from (select 1) uno
      left join objetivos_mensuales om
        on om.persona_id = pe.id and om.anio = v_anio and om.mes = v_mes
    ) obj on true
    -- ⇩ CAMBIO 0100 ⇩ Días del periodo que caen dentro de un periodo de
    -- vacaciones de esta persona. Solo se LEE: esta función nunca escribe.
    left join lateral (
      select count(*)::int as dias
      from generate_series(p_ini, p_fin, interval '1 day') d
      where exists (
        select 1 from vacaciones v
        where v.persona_id = pe.id
          and d.d::date between v.fecha_inicio and v.fecha_fin
      )
    ) vac on true
    -- Días que esta persona TENÍA que trabajar según su horario vigente. Si son
    -- cero, no marcó porque no le tocaba: no es una ausencia, es un dato que falta.
    left join lateral (
      select count(*)::int as dias
      from generate_series(p_ini, p_fin, interval '1 day') d
      join lateral (
        select ha.dias_laborables, ha.horario_por_dia   -- CAMBIO 0109
        from horarios_asignados ha
        where ha.persona_id = pe.id and ha.vigente_desde <= d.d::date
        order by ha.vigente_desde desc limit 1
      ) hh on true
      -- ⇩⇩⇩ CAMBIO 0109 ⇩⇩⇩ Dos arreglos en una condición.
      --
      -- 1. isodow → dow. Postgres tiene dos funciones de día de semana y devuelven
      --    números distintos para el domingo: dow da 0, isodow da 7. TODO el resto
      --    del sistema usa dow —la 0015 valida el rango 0..6, las faltas (0054, 0060),
      --    el auto-cierre (0036) y la pantalla de Turnos— y el esquema documenta
      --    «0=domingo … 6=sábado». Solo esta línea usaba isodow.
      --    Como el array solo admite 0..6, el domingo únicamente puede guardarse
      --    como 0, e isodow jamás devuelve 0: el domingo NUNCA contaba como día
      --    laborable. En Trujillo se trabaja domingo, así que a esa gente le faltaban
      --    ~4 días al mes en la cuenta.
      --    Ese era el origen del «21 de 10 días que te tocaba trabajar» que apareció
      --    en producción: dias_trabajados sí cuenta domingos y dias_laborables no.
      --    En su momento se corrigió el TEXTO de la boleta; esta es la causa.
      --
      -- 2. Preferir horario_por_dia. La 0016 dejó dicho que dias_laborables queda
      --    como RESUMEN de compatibilidad y que la fuente de verdad es
      --    horario_por_dia (claves 0..6, día ausente = descanso). Las faltas ya lo
      --    leen así; la planilla se había quedado en el campo viejo. Ahora usa el
      --    mismo orden de preferencia que 0054 y 0060, para que no haya dos
      --    respuestas distintas a «¿le tocaba trabajar este día?».
      --
      -- NO MUEVE NINGÚN PAGO. lab.dias se usa en un solo lugar de toda la función:
      -- el campo 'dias_laborables' del JSON. No entra en pago_base, ni en feriados,
      -- ni en las provisiones. El generador lo verifica abajo.
      where case
              when hh.horario_por_dia is not null
                then hh.horario_por_dia ? (extract(dow from d.d)::int::text)
              else extract(dow from d.d)::int = any(hh.dias_laborables)
            end
    ) lab on true
    left join lateral (
      select coalesce(sum(m.monto) filter (where m.tipo = 'bono'), 0) as bonos,
             coalesce(sum(m.monto) filter (where m.tipo = 'descuento'), 0) as descuentos,
             coalesce(jsonb_agg(jsonb_build_object(
               'id', m.id, 'tipo', m.tipo, 'concepto', m.concepto, 'monto', m.monto
             ) order by m.created_at) filter (where m.id is not null), '[]'::jsonb) as detalle
      from movimientos_planilla m
      where p_periodo_id is not null
        and m.periodo_id = p_periodo_id
        and m.persona_id = pe.id
    ) mov on true
    -- ⇩⇩⇩ CAMBIO 0192 ⇩⇩⇩ LA BASE IMPONIBLE, EN UN SOLO SITIO.
    --
    -- Refactor puro: esta migración NO cambia ni un céntimo. Lo único que hace
    -- es dejar de repetir cinco veces la misma expresión.
    --
    -- «básica + asignación familiar» estaba escrita literal en cinco lugares:
    -- descuento_afp, la resta de ese descuento dentro del total, base_essalud,
    -- aporte_essalud y essalud_es_piso. Cinco copias de una regla que la ley
    -- puede cambiar de un día para otro, y donde basta olvidar una para que la
    -- boleta muestre un descuento que no cuadra con su propia base.
    --
    -- Es el mismo patrón que en este repo ya juntó 35 copias de una condición de
    -- permiso y 32 del huso horario de Lima, y se resuelve igual: un solo sitio
    -- que lo diga, y todos leyendo de ahí.
    --
    -- QUÉ PROMETE ESTE BLOQUE
    --   bri.base = la remuneración afecta a EsSalud y a pensión, ANTES del piso
    --   de la RMV. El piso se aplica solo a EsSalud (Ley 26790 art. 6) y por eso
    --   vive fuera de acá: la pensión no tiene piso.
    --
    -- QUÉ ASUME
    --   Que la base sale de pb.basica y NO de pb.pago_base. La diferencia entre
    --   las dos es el complemento variable, y que quede fuera es una decisión de
    --   estructura remunerativa, no un olvido: está sustentada en
    --   docs/analisis-estructura-remunerativa-2026-07-30.md. Al 2026-08-08 esa
    --   diferencia es CERO —se declara el sueldo íntegro, medido: 22 de 22
    --   personas— pero la distinción sigue importando el día que alguien vuelva
    --   a mirar esto.
    left join lateral (
      -- ⇩⇩⇩ CAMBIO 0242 ⇩⇩⇩ QUIEN NO ES TRABAJADORA NO TIENE BASE IMPONIBLE.
      --
      -- El descuento de pensión es `bri.base × tasa` y era el ÚNICO concepto sin
      -- guarda de vínculo: EsSalud y movilidad la llevan desde la 0117, la
      -- educación desde la 0120, las sobretasas desde la 0193. Este descansaba en
      -- que la base de un locador fuera 0 «porque su básica es 0» — y eso lo
      -- decide el DEFAULT 1130.00 de `personas.sueldo_base_legal` (0103), no una
      -- decisión. Medido el 2026-08-13: con el default puesto se le retenían
      -- S/154.02 al mes, y S/168.62 si además cobraba asignación familiar.
      --
      -- Se guarda la base COMPLETA y no cada término suyo a propósito: así el día
      -- que alguien agregue un concepto nuevo a la base, queda excluido sin que
      -- tenga que acordarse. Es la lección de los tres términos que sí llevaban
      -- su condición y del que no.
      -- ⇩⇩⇩ CAMBIO 0262 ⇩⇩⇩ DOS BASES, PORQUE LA LEY LAS SEPARA.
      --
      -- El subsidio por maternidad NO es remuneracion: no entra a EsSalud (el
      -- 9% de la Ley 26790 grava remuneracion, y por eso mismo el propio
      -- reglamento excluye los subsidios del piso RMV) ni a renta de 5ta. Pero
      -- SI esta afecto al aporte a la AFP — asimetria conocida del sistema
      -- peruano: el TUO de la Ley del SPP lo cuenta como remuneracion
      -- asegurable, y la ONP no. Por eso el termino extra va condicionado a
      -- `grava_subsidio`, que vive en `tasas_pension` y no en una lista escrita
      -- aqui: el dia que cambie el criterio es un UPDATE, no una migracion.
      --
      -- `base_pension` se DERIVA de `base` por nombre, no repitiendo la suma.
      -- Es la regla de la 0192: la base imponible se dice una sola vez. Un
      -- envoltorio de mas cuesta una linea; dos copias de la misma suma cuestan
      -- el dia que alguien agregue un concepto a una y no a la otra.
      -- SE RETIENE SOBRE LO QUE SE PAGO, y por eso el termino se toma de
      -- `pb.monto_subsidio_maternidad` y no del lateral `mat`. Los dos valen lo
      -- mismo casi siempre, pero no para quien cobra monto fijo: `pb` ya lleva
      -- dentro el `case when pe.sueldo_fijo then 0`, porque a esa persona el
      -- subsidio no se le suma al pago. Leyendo `mat` en crudo se le retendria
      -- AFP sobre dinero que nunca entro. Una sola fuente para «cuanto cobro» y
      -- para «sobre cuanto se retiene» es lo que impide que se separen.
      select b.base,
             b.base + (case when coalesce(tpen.grava_subsidio, true)
                            then round(coalesce(pb.monto_subsidio_maternidad, 0), 2)
                            else 0 end) as base_pension
      from (
      select (case when pe.en_planilla is not true then 0 else
             coalesce(pb.basica, 0)
             + (case when pe.cobra_asignacion then v_asig else 0 end)
             -- ⇩ CAMBIO 0193 ⇩ Las dos sobretasas legales entran a la base.
             --
             -- No son conceptos que se puedan presentar como no remunerativos:
             -- el art. 19 del D.S. 001-97-TR no las lista, y SUNAT las nombra
             -- una por una con código propio en la PLAME —0105 (sobretiempo al
             -- 25 %), 0106 (al 35 %) y 0107 (feriado o día de descanso)—. No hay
             -- estructura que defender acá; simplemente no se estaban sumando.
             --
             -- El feriado es lo que más pesa, y la razón es que no es un extra
             -- sobre el sueldo: como en CAYLA se paga por horas, quien no marca
             -- el día feriado tiene una básica más baja, y `monto_feriados` es
             -- justo la parte del sueldo que la completa. Sin él se declara
             -- MENOS que el sueldo pactado.
             --
             -- Se leen ya redondeados, igual que en el `total`, para que la base
             -- que imprime la boleta sume exactamente lo que suman sus líneas.
             --
             -- La condición NO es decoración. Las sobretasas COMPLETAN una base
             -- declarada; no pueden crear una donde no la hay:
             --   · Un locador (RxH) no aporta a pensión ni genera EsSalud. Su
             --     básica es 0, así que hoy su descuento es 0 — y sumarle el
             --     feriado se lo inventaría. Medido antes de poner esto: le
             --     aparecían S/41.39 de pensión de la nada.
             --   · Sueldo fijo (socios, dirección) tiene básica 0 a propósito,
             --     y por la misma razón: lo suyo no se declara por esta vía.
             --     Sin la condición le salían S/46.45.
             -- Es la misma condición que usa el lateral `ot` de la 0185, y eso
             -- es a propósito: dos formas distintas de decir «quién queda fuera»
             -- es como se empieza a tener dos verdades.
             + (case when pe.en_planilla is true and pe.sueldo_fijo is not true
                     then round(coalesce(fer.monto, 0), 2)
                          + round(coalesce(ot.horas_recargo, 0)
                                  * coalesce(ref.salario, 0) / coalesce(nullif(pb.horas_programadas_periodo, 0), v_base), 2)
                          -- CAMBIO 0280 · la sobretasa del descanso semanal
                          -- entra a la base por lo mismo que el feriado y el
                          -- sobretiempo (0193): el art. 19 del D.S. 001-97-TR
                          -- no la lista como no remunerativa. Y va DENTRO del
                          -- mismo `case`, para que complete una base declarada
                          -- y no cree una donde no la hay — sin eso, a un RxH
                          -- le aparecería pensión de la nada.
                          + round(coalesce(dsw.horas_recargo, 0)
                                  * coalesce(ref.salario, 0) / coalesce(nullif(pb.horas_programadas_periodo, 0), v_base), 2)
                     else 0 end)
             -- ⇩⇩⇩ CAMBIO 0263 ⇩⇩⇩ LOS 20 DIAS DE DESCANSO MEDICO SON SUELDO.
             --
             -- La 0254 los metio en `pago_base` pero no en `pb.basica`, asi que
             -- no llegaban aqui: se pagaban y no se declaraban. Y no son un
             -- subsidio — el subsidio de EsSalud recien nace el dia 21. Lo que
             -- CAYLA asume del 1 al 20 es REMUNERACION (art. 15 del D.S.
             -- 009-97-SA; criterio de los Informes SUNAT 259-2004 y 003-2007), y
             -- por tanto entra a la base de EsSalud y a la de pension igual que
             -- cualquier dia trabajado.
             --
             -- EL CODIGO DE LA PLAME ES DONDE SE COMETE EL ERROR: el 0916
             -- «Subsidios de incapacidad por enfermedad» es SOLO para lo que
             -- paga EsSalud desde el dia 21. Estos 20 dias no van ahi.
             --
             -- OJO CON LA CONFUSION FACIL: esto es lo CONTRARIO del subsidio por
             -- maternidad de la 0262. Aquel NO entra a EsSalud (no es
             -- remuneracion) y ademas prorratea el piso RMV; este entra a las
             -- dos bases y no toca el piso. Se parecen en la pantalla y son
             -- opuestos en la ley. Por eso el termino va aparte y con su nombre.
             --
             -- Se lee de `pb.monto_descanso_medico` —lo efectivamente pagado— y
             -- no del lateral `dmd`, por la misma razon que la 0262: `pb` ya
             -- lleva dentro la guarda de sueldo fijo, y una sola fuente para
             -- «cuanto cobro» y para «sobre cuanto se declara» es lo que impide
             -- que se separen.
             + (case when pe.en_planilla is true and pe.sueldo_fijo is not true
                     then round(coalesce(pb.monto_descanso_medico, 0), 2)
                     else 0 end)
             -- ⇩⇩⇩ CAMBIO 0316 ⇩⇩⇩ LA LICENCIA CON GOCE TAMBIEN ES SUELDO.
             --
             -- Mismo defecto que arreglo la 0263, y por el mismo camino: la
             -- 0314 metio la licencia con goce y el duelo de familiar directo
             -- en `pago_base` pero no en `pb.basica`, asi que no llegaban aqui.
             -- Se pagaban y no se declaraban.
             --
             -- POR QUE ENTRA. Estos dias los paga CAYLA, no EsSalud. No hay
             -- subsidio de por medio: es remuneracion por un dia en que una
             -- norma dispensa de asistir sin dejar de pagar. El art. 31.4 del
             -- Reglamento Interno lista NUEVE licencias asi, cada una con la
             -- suya; el fallecimiento es la letra a) y viene de la Ley 31602.
             --
             -- El art. 19 del D.S. 001-97-TR ENUMERA lo que no es remunerativo
             -- y esto no esta en esa lista, asi que entra a la base de EsSalud
             -- y a la de pension igual que cualquier dia trabajado. Y el propio
             -- Reglamento lo dice dos veces de frente: el art. 31.3.a —«se
             -- computan como tiempo laborado para el calculo del pago del
             -- articulo 23, AUNQUE NO EXISTA REGISTRO DE MARCAJE»— y el art.
             -- 23.4, que lo repite desde el otro lado.
             --
             -- NO CONFUNDIR CON LA MATERNIDAD (0262), que es el caso opuesto y
             -- esta doce lineas mas arriba: aquel es un subsidio de EsSalud que
             -- el empleador adelanta, NO entra a la base y ademas prorratea el
             -- piso RMV. Se parecen en la pantalla y son contrarios en la ley.
             --
             -- SE LEE DE `pb`, no del lateral `lic`, por la razon de la 0262 y
             -- la 0263: `pb` ya lleva dentro la guarda de sueldo fijo, y una
             -- sola fuente para «cuanto cobro» y para «sobre cuanto se declara»
             -- es lo que impide que las dos respuestas se separen.
             --
             -- CUANTO MUEVE HOY: NADA. Medido en produccion el 2026-08-26,
             -- `licencias_total = 0` y `duelo_familiar_directo` lo creo la 0314
             -- ese mismo dia. Esto entra antes de que haya poblacion, que es
             -- justo cuando sale gratis.
             + (case when pe.en_planilla is true and pe.sueldo_fijo is not true
                     then round(coalesce(pb.monto_licencia_con_goce, 0), 2)
                     else 0 end)
             -- ⇩⇩⇩ CAMBIO 0317 ⇩⇩⇩ LA REMUNERACION VACACIONAL, QUE ERA LA QUE
             -- FALTABA. Tercera vez el mismo defecto, y la ultima de la familia.
             --
             -- MEDIDO. Cuatro personas identicas que faltan los mismos cinco
             -- dias, cambiando solo el TIPO de la ausencia. Las tres que pagan,
             -- pagan exactamente S/483,87:
             --
             --     descanso medico (0263)     la base sube  519,89
             --     licencia con goce (0316)   la base sube  483,87
             --     VACACIONES                 la base sube   36,02
             --
             -- Y esos 36,02 ni siquiera son por las vacaciones: son el feriado
             -- del mes, que si las cuenta en su prorrateo.
             --
             -- POR QUE SE CAIA. `pb.basica` —la basica legal, que es la parte
             -- del sueldo que SI se declara— se prorratea por las HORAS
             -- MARCADAS. Quien esta de vacaciones no marca, asi que sus dias se
             -- pagaban integros como complemento variable, que no es
             -- remunerativo. Medido: quien pasa el periodo ENTERO de vacaciones
             -- acaba con basica legal S/0,00 y se le declara el piso RMV de
             -- S/1.130 habiendo cobrado S/3.000.
             --
             -- POR QUE ENTRA. La remuneracion vacacional es remuneracion, y no
             -- de forma discutible: el art. 15 del D. Leg. 713 la define como
             -- «la que hubiera correspondido percibir habitualmente» en caso de
             -- seguir trabajando. El art. 19 del D.S. 001-97-TR enumera lo que
             -- NO es remunerativo y no la lista. Y el art. 23.4 b) del
             -- Reglamento Interno lo dice directo: los dias de descanso
             -- vacacional gozado se computan como tiempo laborado.
             --
             -- LO QUE LA PERSONA GANA CON ESTO, y conviene decirlo bien: su
             -- LIQUIDO baja, porque sube su descuento de pension. Pero ese sol
             -- no se pierde — va a su fondo de AFP o a su record de ONP, que es
             -- donde tenia que estar. Lo que hoy pasa es que se le paga una
             -- remuneracion que no se le acredita en ninguna parte.
             --
             -- CUANTO MUEVE HOY: NADA. Medido en produccion el 2026-08-26:
             -- CERO personas con vacaciones en el periodo abierto y CERO
             -- periodos ya pagados afectados. Como la 0316, entra en la ventana
             -- en que sale gratis.
             + (case when pe.en_planilla is true and pe.sueldo_fijo is not true
                     then round(coalesce(pb.monto_vacaciones, 0), 2)
                     else 0 end)
             end)                                             -- CAMBIO 0242
             as base
      ) b
    ) bri on true
    -- ⇧⇧⇧ CAMBIO 0192 ⇧⇧⇧
    -- ⇩⇩⇩ CAMBIO 0245 ⇩⇩⇩ LA RETENCIÓN DE 4TA, DICHA UNA SOLA VEZ.
    --
    -- Va en un lateral y no escrita dos veces por la lección de la 0192: el
    -- monto lo usan el concepto del JSON y el término del `total`, y dos
    -- copias de una regla de dinero es como se empieza a tener dos verdades.
    --
    -- LA BASE. Es lo que CAYLA le paga por su servicio ese mes: su pago por
    -- horas más los bonos más el incentivo por metas. NO se le restan los
    -- descuentos: un descuento de planilla es casi siempre «esto ya se te
    -- transfirió por fuera», y restarlo bajaría la retención de un recibo que
    -- se emitió por el monto completo. `obj.monto` vale 0 desde la 0171 y se
    -- suma igual, para que el día que el incentivo vuelva no haya que
    -- acordarse de esta línea.
    --
    -- LAS TRES PUERTAS, y ninguna se abre sola:
    --   · `retencion_4ta` en NULL —como nace todo el mundo— NO retiene nada.
    --     Por eso pegar esta migración no mueve un céntimo de nadie.
    --   · 'automatica' es la regla del art. 74 de la Ley del Impuesto a la
    --     Renta: 8 % solo si el recibo del mes SUPERA el tope (R.S.
    --     013-2007/SUNAT, hoy S/1,500). Igual o por debajo, cero.
    --   · 'siempre' retiene sea cual sea el monto. No es un capricho: lo pide
    --     el prestador al emitir el recibo, cuando sabe que sus ingresos del
    --     año lo dejan fuera de la suspensión y prefiere adelantar el pago en
    --     vez de que le caiga entero en la regularización de marzo.
    --
    -- Y LA CONSTANCIA MANDA SOBRE LAS TRES. Con el Formulario Virtual 1609
    -- vigente, SUNAT prohíbe retener. Se compara contra el FIN del periodo
    -- porque la constancia cubre el mes en que se paga, no el que se calcula.
    -- Cuando vence, el modo vuelve a mandar — que es lo que SUNAT llama
    -- «reinicio de retenciones» — y por eso el modo lo escribe una persona.
    --
    -- EL GUARDA DE VÍNCULO ES `tipo_vinculo = 'rxh'` Y NO `not en_planilla`.
    -- La renta de cuarta es del trabajador independiente; un accionista que
    -- no presta servicios ('no_trabajador') tampoco emite recibo. Nombrar la
    -- condición exacta evita que el día que aparezca un quinto vínculo herede
    -- una retención que nadie decidió darle.
    cross join lateral (
      select b.base,
             case when pe.tipo_vinculo <> 'rxh' then 0
                  when pe.retencion_4ta is null then 0
                  when pe.constancia_4ta_hasta is not null
                   and pe.constancia_4ta_hasta >= p_fin then 0
                  when pe.retencion_4ta = 'siempre' then round(b.base * v_tasa_4ta, 2)
                  when b.base > v_tope_4ta then round(b.base * v_tasa_4ta, 2)
                  else 0 end as monto,
             -- El aviso, que es la otra mitad del trabajo: un locador cuyo
             -- recibo pasa el tope y a quien nadie le configuró el modo. No
             -- retiene por su cuenta —Dynamic avisa, nunca sanciona solo—,
             -- pero deja de ser invisible en la pantalla de planilla.
             (pe.tipo_vinculo = 'rxh'
              and pe.retencion_4ta is null
              and b.base > v_tope_4ta) as sin_configurar
      from (select round(pb.pago_base, 2) + round(obj.monto, 2)
                   + round(mov.bonos, 2) as base) b
    ) r4
  ) sub;

  return v_out;
end;
$function$;

insert into migraciones_aplicadas (numero, nombre)
values (642, 'la_planilla_paga_la_jornada_pactada')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

-- ── COMPROBACIÓN ────────────────────────────────────────────────────────────
-- Una fila. Lo que tiene que decir:
--   nucleo_nuevo = true · feriado_nuevo = true · una_version_cada_una = true
--   navegador_puede_debe_ser_false = false · registro = '642 la_planilla_paga_la_jornada_pactada'
select
  (select position('CAMBIO 0642' in prosrc) > 0 from pg_proc where proname = 'fn_planilla_calcular_nucleo') as nucleo_nuevo,
  (select position('CAMBIO 0642' in prosrc) > 0 from pg_proc where proname = 'fn_feriado_devengado_nucleo') as feriado_nuevo,
  (select count(*) from pg_proc where proname in ('fn_planilla_calcular_nucleo', 'fn_feriado_devengado_nucleo')) = 2 as una_version_cada_una,
  has_function_privilege('authenticated', 'fn_planilla_calcular_nucleo(date, date, uuid)', 'execute') as navegador_puede_debe_ser_false,
  (select md5(prosrc) || ' · ' || length(prosrc) from pg_proc where proname = 'fn_planilla_calcular_nucleo') as nucleo_md5_largo,
  (select md5(prosrc) || ' · ' || length(prosrc) from pg_proc where proname = 'fn_feriado_devengado_nucleo') as feriado_md5_largo,
  (select numero || ' ' || nombre from migraciones_aplicadas where numero = 642) as registro;
