-- ============================================================================
-- 0628_el_sueldo_fijo_de_las_provisiones_puede_terminar_en_una_fecha.sql
-- ============================================================================
-- QUÉ PROMETE
--   Una persona puede tener sus provisiones (gratificación, CTS, vacaciones)
--   devengadas como SUELDO FIJO —mes completo, marque o no— hasta una fecha, y
--   por HORAS, como cualquiera, desde el día siguiente. La fecha vive en
--   `personas.provision_fija_hasta`. Sin fecha (todas las personas hoy) nada
--   cambia: los dos cuerpos dan exactamente lo mismo que la 0491.
--
-- POR QUÉ
--   `personas.sueldo_fijo` es un sí o no SIN fecha y hace dos trabajos a la vez:
--   decide cómo se paga el mes (boleta) y cómo se devengan los beneficios
--   (provisiones). El 2026-11-13 se encendió para una persona de dirección que
--   trabajó años sin marcar, para que sus beneficios contaran desde su ingreso.
--   El 2026-11-30 pidió cobrar por horas desde el periodo de noviembre, igual
--   que el resto, SIN tocar lo ya devengado. Con un solo sí o no eso es
--   imposible: apagarlo pasa el sueldo a horas (bien) y además reescribe hacia
--   atrás todo lo devengado desde 2020 (mal: vacaciones 657.02 → 269.27, y la
--   CTS de mayo, la grati de julio y la CTS de noviembre aparecen «pagadas de
--   más»). Esta columna separa los dos trabajos: `sueldo_fijo` sigue diciendo
--   cómo se paga el mes; `provision_fija_hasta` dice hasta cuándo se provisiona
--   como fijo.
--
-- QUÉ ASUME
--   · Quien tiene la fecha NO tiene `sueldo_fijo` (lo impide un CHECK): las dos
--     cosas juntas serían ambiguas.
--   · La boleta (`fn_planilla_calcular_nucleo`) NO lee la fecha y no se toca:
--     el sueldo se paga según `sueldo_fijo`, como siempre. La fecha solo tiene
--     sentido en el borde de un periodo ya pagado (en el caso que la motiva, el
--     28-oct-2026, último día del periodo de octubre).
--   · Liquidación por cese: sus truncas (`fn_grati_trunca`, `fn_cts_trunca`,
--     `fn_vacaciones_truncas`) no leen `sueldo_fijo` ni jornadas, así que no
--     cambian. El depósito de grati y CTS (`fn_grati_cts_periodo`) sí, porque
--     pregunta a `fn_provisiones`: es lo buscado.
--
-- QUÉ CAMBIA, Y DÓNDE (cada punto lleva «CAMBIO 0628» en el cuerpo)
--   `fn_provisiones` arma un flujo DIARIO de remuneración y de ahí salen las
--   cinco reservas. Hasta la fecha, el día lo aporta la rama 2 (sueldo fijo:
--   salario / días del mes); desde el día siguiente, las ramas de siempre:
--     · rama 2 (sueldo fijo): también corre para quien tiene fecha, hasta ella;
--     · rama 1 (horas), rama 4 (ausencias pagadas) y rama 5 (feriado): solo
--       desde el día siguiente a la fecha, para no contar dos veces un día.
--   `fn_vacaciones_resumen` (el estimado de la pantalla de Vacaciones) mide el
--   ritmo del año en curso: los días hasta la fecha cuentan como jornada
--   completa (45 h a la semana) y las marcas solo después.
--
-- POR QUÉ UNA COLUMNA Y NO OTRA COSA
--   · Ponerle fecha a `sueldo_fijo` en el núcleo de la boleta: es la función
--     más grande y más reescrita del sistema (y la que más accidentes tuvo);
--     el sueldo de noviembre YA está bien sin tocarla.
--   · Las decisiones de la 0618 (`beneficios_decisiones`): solo cubren la CTS,
--     no las vacaciones ni la gratificación, y no saben partir un semestre en
--     dos (la grati jul–dic tiene una mitad fija y otra por horas).
--   · Un ajuste a mano en cada pago: habría que repetirlo y recordarlo para
--     siempre, y la pantalla de Provisiones seguiría diciendo otra cosa.
--
-- SE ROMPE SI
--   alguien le pone fecha a quien tiene `sueldo_fijo` (lo frena el CHECK), o
--   una fecha en el medio de un periodo abierto: la boleta de ese periodo va
--   por `sueldo_fijo` entero y la reserva partida en dos. Por eso solo se fija
--   por SQL (el trigger frena el cambio desde la API) y con su fila en
--   `correcciones_auditoria`.
--
-- VERSIÓN DE PARTIDA (medida en PRODUCCIÓN el 2026-11-30, antes de escribir)
--   fn_provisiones          md5 32a92a7ffbb39b369abec2edba7cec0c, largo 51 239,
--                           868 retornos → la 0491 pegada desde Windows (el
--                           repositorio, sin \r: e36c150c5db587354d48d6b0916273bb).
--   fn_vacaciones_resumen   md5 f74b1fe9b56a24ee6f78274f2357267c, largo 5 445,
--                           118 retornos → la 0491 pegada desde Windows (el
--                           repositorio: 7b4ee901b5ae36d1897daf2c970aee9a).
--   Antes de pegar se vuelve a pedir: si cambió, esta migración está vieja.
--
-- CÓMO SE REVIERTE
--   Pegar los dos cuerpos de la 0491 (son la versión de partida) y después:
--     drop trigger if exists trg_personas_provision_fija_solo_por_sql on personas;
--     drop function if exists fn_bloquear_provision_fija_directa();
--     alter table personas drop constraint if exists personas_provision_fija_sin_sueldo_fijo;
--     alter table personas drop column if exists provision_fija_hasta;
--   (Borrar la columna no borra plata: es un dato de cálculo, y su historia
--   queda en `correcciones_auditoria`.)
--
-- CÓMO SE COMPRUEBA QUE ENTRÓ
--   select numero, nombre from migraciones_aplicadas where numero = 628;
--   select md5(prosrc) from pg_proc where proname in ('fn_provisiones','fn_vacaciones_resumen');
--   La prueba 513 compara, día por día, a una persona con fecha contra su
--   gemela con sueldo fijo (tienen que dar lo mismo hasta la fecha) y contra su
--   gemela por horas (lo mismo después).
-- ============================================================================

set local lock_timeout = '3s';

-- ════════════════════════════════════════════════════════════════════════════
-- 1 · LA COLUMNA, SU CANDADO Y QUIÉN LA PUEDE CAMBIAR
-- ════════════════════════════════════════════════════════════════════════════
alter table personas add column if not exists provision_fija_hasta date;

comment on column personas.provision_fija_hasta is
  'Hasta esta fecha (inclusive) sus provisiones —gratificación, CTS y vacaciones— '
  'se devengan como sueldo fijo, mes completo aunque no haya marcas; desde el día '
  'siguiente, por horas como cualquiera. NO cambia cómo se paga el sueldo (eso es '
  'sueldo_fijo). Solo se fija por SQL, con su fila en correcciones_auditoria. 0628.';

-- Lamport: el estado ambiguo no se valida, se vuelve imposible.
alter table personas drop constraint if exists personas_provision_fija_sin_sueldo_fijo;
alter table personas add constraint personas_provision_fija_sin_sueldo_fijo
  check (provision_fija_hasta is null or sueldo_fijo is not true);

-- El molde de la 0342: la columna toca plata, así que un cliente por la API no
-- la cambia. Desde el SQL Editor (current_user = postgres) sí.
create or replace function fn_bloquear_provision_fija_directa()
returns trigger
language plpgsql as $function$
begin
  if new.provision_fija_hasta is distinct from old.provision_fija_hasta
     and current_user <> 'postgres' then
    raise exception 'provision_fija_hasta solo se cambia por SQL, con su fila en correcciones_auditoria.';
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_personas_provision_fija_solo_por_sql on personas;
create trigger trg_personas_provision_fija_solo_por_sql
  before update on personas
  for each row
  execute function fn_bloquear_provision_fija_directa();

-- ════════════════════════════════════════════════════════════════════════════
-- 2 · fn_provisiones — cuerpo COMPLETO de la 0491 con los cuatro CAMBIO 0628
-- ════════════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.fn_provisiones(p_as_of date DEFAULT NULL::date, p_salario_asof date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$

declare
  v_as_of date; v_y int;
  v_prov jsonb; v_f_grati numeric; v_f_cts numeric; v_f_vac numeric;
  v_f_be numeric;   -- CAMBIO 0134
  -- ⇩ CAMBIO 0372 ⇩ El día en que el 9% dejó de viajar DENTRO de la
  -- gratificación y pasó a tener movimiento propio (la 0346, pegada en
  -- producción ese día). Es un hecho histórico, no una configuración: por eso
  -- va como constante a la vista y no en una tabla que alguien pueda mover sin
  -- darse cuenta de que reinterpreta meses de pagos ya hechos.
  v_be_aparte_desde constant date := '2026-09-03';
  v_sexto_cts numeric;   -- CAMBIO 0112
  v_asig numeric;        -- CAMBIO 0113
  g1_ini date; g1_fin date; g1_pago date;
  g2_ini date; g2_fin date; g2_pago date;
  c1_ini date; c1_fin date; c1_pago date;
  c2_ini date; c2_fin date; c2_pago date;
  v_prox_fecha date; v_prox_tipo text; v_prox_ref text;
  v_out jsonb;
  v_sin_salario int;   -- CAMBIO 0365
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo un administrador o lider puede ver las provisiones.';
  end if;
  v_as_of := coalesce(p_as_of, fn_hoy_lima());
  v_y := extract(year from v_as_of)::int;

  select valor into v_prov from configuracion where clave = 'planilla_provisiones';
  if v_prov is null then
    v_prov := '{"gratificacion":0.08333,"cts":0.04167,"vacaciones":0.04167,"sexto_cts":0}'::jsonb;
  end if;
  v_f_grati := coalesce((v_prov->>'gratificacion')::numeric, 0);
  v_f_cts   := coalesce((v_prov->>'cts')::numeric, 0);
  v_f_vac   := coalesce((v_prov->>'vacaciones')::numeric, 0);

  -- CAMBIO 0134 — la bonificacion extraordinaria (Ley 30334), versionada.
  select pl.valor into v_f_be
  from parametros_laborales pl
  where pl.clave = 'bonificacion_extraordinaria'
    and pl.vigente_desde <= v_as_of
    and (pl.vigente_hasta is null or pl.vigente_hasta >= v_as_of)
  order by pl.vigente_desde desc
  limit 1;
  if v_f_be is null then v_f_be := 0.09; end if;
  -- ⇩⇩⇩ CAMBIO 0112 ⇩⇩⇩ EL SEXTO DE LA GRATIFICACIÓN EN LA BASE DE LA CTS.
  --
  -- El Art. 16 del D.S. 001-97-TR manda que la remuneración computable de la CTS
  -- incluya «un sexto de lo percibido» por gratificación en el semestre. Hasta
  -- ahora la CTS se calculaba solo sobre el sueldo, así que faltaba ese sexto.
  --
  -- En pequeña empresa la gratificación es MEDIA remuneración, así que el sexto
  -- vale (0.5 / 6) = 0.083333 del sueldo, y la base correcta es sueldo × 13/12.
  -- Comprobado: 1,130 × 13/12 × 15/30 = S/612.08 al año, contra los S/565 de hoy.
  -- Faltaban S/47.08 al año por persona.
  --
  -- ARRANCA EN CERO: si la clave no está en configuracion, el multiplicador es 1
  -- y la CTS sale exactamente como hoy. Se activa con un UPDATE:
  --
  --   update configuracion
  --      set valor = valor || '{"sexto_cts": 0.083333}'::jsonb
  --    where clave = 'planilla_provisiones' (sin punto y coma al final a
  --    propósito: ver la nota de blindaje al pie del archivo)
  --
  -- POR QUÉ ES UN MULTIPLICADOR Y NO UN FACTOR NUEVO. Subir el factor de la CTS
  -- de 4.167% a 4.514% daría el mismo número HOY, pero se rompería en cuanto la
  -- base incluya otro concepto remunerativo (la asignación familiar, por ejemplo),
  -- porque el sexto tiene que salir de la gratificación real y no del sueldo pelado.
  -- Multiplicando la base, el sexto sigue siendo un sexto de lo que sea.
  --
  -- SI CAYLA PASARA AL RÉGIMEN GENERAL, donde la gratificación es una remuneración
  -- completa, el valor correcto sería (1 / 6) = 0.166667 y la base sueldo × 7/6.
  v_sexto_cts := coalesce((v_prov->>'sexto_cts')::numeric, 0);

  -- ⇩⇩⇩ CAMBIO 0113 ⇩⇩⇩ LA ASIGNACIÓN FAMILIAR ENTRA EN LA BASE.
  -- Los S/113 de la Ley 25129 SON remuneración, así que integran la remuneración
  -- computable de gratificación, CTS y vacaciones. Hasta ahora fn_provisiones no
  -- sabía que existían: se pagaban como línea aparte en la boleta y quedaban fuera
  -- de la base. El monto sale de la misma clave que usa la planilla.
  -- ⇩ CAMBIO 0122 ⇩ Esta lectura queda solo como RESPALDO. El valor que de verdad
  -- se usa se busca DÍA POR DÍA más abajo, en la rama de la 0113: esta función
  -- acumula sobre años de historia, y aplicar el monto de hoy a un periodo de 2025
  -- reescribiría lo que ya se pagó. Ver el comentario de esa rama.
  select coalesce((valor->>'monto')::numeric, 113.00) into v_asig
  from configuracion where clave = 'asignacion_familiar';
  if v_asig is null then v_asig := 113.00; end if;

  -- Ventanas del ano (periodos legales)
  g1_ini := make_date(v_y,1,1);    g1_fin := make_date(v_y,6,30);  g1_pago := make_date(v_y,7,15);
  g2_ini := make_date(v_y,7,1);    g2_fin := make_date(v_y,12,31); g2_pago := make_date(v_y,12,15);
  c1_ini := make_date(v_y-1,11,1); c1_fin := make_date(v_y,4,30);  c1_pago := make_date(v_y,5,15);
  c2_ini := make_date(v_y,5,1);    c2_fin := make_date(v_y,10,31); c2_pago := make_date(v_y,11,15);

  -- Proximo desembolso: la fecha de pago mas cercana que aun no pasa.
  -- Incluye tambien las ventanas del ANO SIGUIENTE: entre el 16 y el 31 de dic,
  -- tras el ultimo pago del ano (grati_s2, 15-dic), el proximo desembolso cae en
  -- el ano v_y+1 (CTS may). Sin estas filas, 'proximo' quedaria NULL esas dos
  -- semanas de cada diciembre.
  select fecha, tipo, ref into v_prox_fecha, v_prox_tipo, v_prox_ref
  from (values
    (c1_pago, 'CTS',           'cts_may'),
    (g1_pago, 'Gratificacion', 'grati_s1'),
    (c2_pago, 'CTS',           'cts_nov'),
    (g2_pago, 'Gratificacion', 'grati_s2'),
    (make_date(v_y+1, 5,15), 'CTS',           'cts_may'),
    (make_date(v_y+1, 7,15), 'Gratificacion', 'grati_s1'),
    (make_date(v_y+1,11,15), 'CTS',           'cts_nov'),
    (make_date(v_y+1,12,15), 'Gratificacion', 'grati_s2')
  ) t(fecha, tipo, ref)
  where fecha >= v_as_of
  order by fecha
  limit 1;

  with base_cruda as (
    -- 1) Sueldo regular ganado por HORAS (base mensual correcta). Excluye a quien
    --    cobra sueldo fijo: ese va por la rama 2, para no contar dos veces.
    select j.persona_id, j.fecha,
           j.horas_trabajadas * tt.salario
             / (6.5 * extract(day from (date_trunc('month', j.fecha) + interval '1 month - 1 day'))::numeric) as pago_dia
    from jornadas j
    -- ⇩ CAMBIO 0160 ⇩ Quien no devenga beneficios no aporta días a la base.
    join personas pp on pp.id = j.persona_id and not pp.sueldo_fijo
                    and fn_devenga_algo(pp.id)   -- CAMBIO 0196
                    -- ⇩ CAMBIO 0628 ⇩ Hasta `provision_fija_hasta` el día lo pone
                    -- la rama 2, a mes completo; acá contarlo sería pagarlo dos veces.
                    and j.fecha > coalesce(pp.provision_fija_hasta, '-infinity'::date)
    join lateral (
      select a.salario_mensual_soles as salario
      from asignaciones_salario a
      where a.persona_id = j.persona_id
        -- ⇩⇩⇩ CAMBIO 0338 ⇩⇩⇩ p_salario_asof, si se pasa, congela la fecha
        -- de referencia del sueldo en vez de usar el día de la jornada.
        and coalesce(p_salario_asof, j.fecha) >= a.vigente_desde
        and (a.vigente_hasta is null or coalesce(p_salario_asof, j.fecha) <= a.vigente_hasta)
      order by a.vigente_desde desc limit 1
    ) tt on true
    where j.horas_trabajadas is not null and j.horas_trabajadas > 0

    union all

    -- ⇩⇩⇩ CAMBIO 0276 ⇩⇩⇩ 5) EL FERIADO, EL MISMO QUE PAGA LA BOLETA.
    --
    -- Las dos mitades entran: el dia prorrateado (art. 8 del D. Leg. 713) y la
    -- sobretasa por haberlo trabajado (art. 9). Ninguna se calcula aca: se
    -- pregunta a `fn_feriado_devengado`, que es el MISMO sitio del que sale la
    -- linea de feriados de la boleta. Una regla, un sitio.
    --
    -- CADA FERIADO ENTRA POR SU FECHA, no por la ventana. Por eso basta UNA
    -- llamada por persona sobre el tramo mas ancho que alguna ventana pueda
    -- pedir: las cinco ventanas se reparten solas con el `between` que ya
    -- existe abajo. Una llamada por persona en vez de cinco: preguntar ventana
    -- por ventana multiplicaria por cinco un recorrido de `jornadas` que ya es
    -- lo mas caro que hace esta funcion.
    --
    -- SIN p_dias: en ese modo la funcion cobra cada feriado con el bloque del
    -- PERIODO DE PLANILLA en que cayo — o sea, exactamente lo que su boleta
    -- pago ese mes.
    select p.id as persona_id, (e->>'fecha')::date as fecha,
           (e->>'monto')::numeric as pago_dia
    from personas p
    cross join lateral jsonb_array_elements(
      -- ⇩ CAMBIO 0338 ⇩ Se propaga p_salario_asof: el feriado tiene el
      -- mismo defecto de sueldo día por día, por su propia búsqueda interna.
      fn_feriado_devengado(p.id,
        greatest(p.fecha_ingreso, least(c1_ini, g1_ini, v_as_of - 366)),
        v_as_of, null::int, p_salario_asof) -> 'detalle') e
    where fn_devenga_algo(p.id)
      -- ⇩ CAMBIO 0628 ⇩ Hasta `provision_fija_hasta` el feriado lo cubre la
      -- rama 2 a mes completo; acá solo entra desde el día siguiente. Lo que
      -- la rama 2 NO cubre —el recargo por haberlo trabajado— va en la 5b.
      and (e->>'fecha')::date > coalesce(p.provision_fija_hasta, '-infinity'::date)

    union all

    -- ⇩⇩⇩ CAMBIO 0628 ⇩⇩⇩ 5b) EL RECARGO DEL FERIADO TRABAJADO, HASTA LA FECHA.
    -- Con sueldo fijo, `fn_feriado_devengado` no prorratea el día (ya va en el
    -- sueldo) pero SÍ devuelve el recargo del art. 9 si se trabajó. Para que el
    -- tramo hasta `provision_fija_hasta` dé exactamente lo mismo que el sueldo
    -- fijo, se le pide a la MISMA función solo su `sobretasa`, feriado por
    -- feriado (con p_dias null cada feriado usa el bloque de su periodo, así que
    -- pedirlo de a uno da el mismo número). Solo corre para quien tiene fecha.
    select p.id as persona_id, f.fecha,
           (fn_feriado_devengado(p.id, f.fecha, f.fecha, null::int, p_salario_asof)
              ->> 'sobretasa')::numeric as pago_dia
    from personas p
    join feriados f
      on f.fecha between greatest(p.fecha_ingreso, least(c1_ini, g1_ini, v_as_of - 366))
                     and least(p.provision_fija_hasta, v_as_of)
    where p.provision_fija_hasta is not null and p.sueldo_fijo is not true
      and fn_devenga_algo(p.id)

    union all

    -- ⇩⇩⇩ CAMBIO 0113 ⇩⇩⇩ 3) ASIGNACIÓN FAMILIAR de quien tiene hijos.
    --
    -- Es remuneración (Ley 25129), así que entra en la base de gratificación, CTS
    -- y vacaciones. La doctrina lo dice con este mismo ejemplo: «si ganas S/1,130
    -- + S/113, tu gratificación será S/1,243, no S/1,130».
    --
    -- Va por día de CALENDARIO y no por jornada marcada, igual que el sueldo fijo:
    -- la asignación se paga completa cada mes, no se recorta por asistencia. Al
    -- sumar un mes entero da los S/113 exactos, y en los bordes del periodo (mes
    -- de ingreso, primer mes de la ventana) prorratea por días, que es el mismo
    -- criterio que ya usaba la rama 2.
    --
    -- Aplica a TODOS los que tienen hijos, con sueldo fijo o por horas: la rama 1
    -- excluye a los de sueldo fijo para no contarlos dos veces, pero la asignación
    -- les corresponde igual, y esta rama no los excluye a propósito.
    -- ⇩⇩⇩ CAMBIO 0122 ⇩⇩⇩ EL MONTO SE BUSCA POR DÍA, no una vez para toda la
    -- historia. La asignación es el 10% de la RMV y sube cuando sube la RMV: si
    -- se aplicara el monto de hoy a los días de 2025, la provisión de un periodo
    -- ya pagado cambiaría al publicarse el decreto. Con la búsqueda por día, cada
    -- día aporta el monto que estaba vigente ESE día y el pasado queda fijo.
    --
    -- Es una subconsulta correlacionada por día y sí cuesta más que leer un
    -- escalar. Se acepta a propósito: la función es 'stable' y se llama a demanda,
    -- y la alternativa es un cálculo que se mueve solo. Si el volumen molesta, el
    -- arreglo es un lateral contra un rango de fechas, no volver al escalar.
    select p.id as persona_id, gs::date as fecha,
           coalesce(
             (select pl.valor
                from parametros_laborales pl
               where pl.clave = 'asignacion_familiar'
                 and pl.vigente_desde <= gs::date
                 and (pl.vigente_hasta is null or pl.vigente_hasta >= gs::date)
               order by pl.vigente_desde desc
               limit 1),
             v_asig)
             / extract(day from (date_trunc('month', gs) + interval '1 month - 1 day'))::numeric as pago_dia
    from personas p
    cross join lateral generate_series(p.fecha_ingreso::timestamp, v_as_of::timestamp, interval '1 day') gs
    where p.con_hijos

    union all

    -- ⇩⇩⇩ CAMBIO 0135 ⇩⇩⇩ 4) LOS DÍAS QUE LA LEY MANDA CONTAR AUNQUE NADIE MARQUE.
    --
    -- EL PROBLEMA QUE ARREGLA. La rama 1 exige `horas_trabajadas > 0`. Quien está
    -- de vacaciones no marca, así que esos días aportaban CERO a su gratificación:
    -- tomarse las vacaciones le bajaba la gratificación del semestre. Un mes entero
    -- de vacaciones costaba un sexto de la gratificación, a quien ejerció un derecho.
    --
    -- LO QUE MANDA LA NORMA. El D.S. 005-2002-TR art. 2 considera tiempo
    -- efectivamente laborado, para efectos de la gratificación:
    --   a) el descanso vacacional
    --   b) la licencia con goce de remuneraciones
    --   c) los descansos o licencias de la seguridad social que originan subsidio
    --      (descanso médico, maternidad)
    --   d) el descanso por accidente de trabajo remunerado o subsidiado
    --
    -- POR QUÉ `ta.paga` Y NO UNA LISTA DE CÓDIGOS ESCRITA A MANO. El catálogo
    -- `tipos_ausencia` ya distingue cuáles pagan (columna `paga`), y ese es
    -- exactamente el criterio de la norma. Con una lista escrita acá, el día que
    -- Felipe agregue un tipo pagado desde la pantalla habría que acordarse de
    -- tocar esta función — y nadie se va a acordar. Hoy `paga` es true para
    -- vacaciones, descanso_medico y maternidad, y false para duelo, permiso
    -- personal, estudios, cumpleaños, salud-sin-documento y otro. Esos seis NO
    -- deben sumar, y no suman.
    --
    -- POR QUÉ NO EXIGE APROBACIÓN. Una ausencia registrada y no anulada es un
    -- hecho. Exigir `aprobada_at` haría que un descanso médico pendiente de firma
    -- le baje la gratificación a la persona, y la regla de la casa es clara: el
    -- error que más cuesta es el que va contra quien no debía. Si la ausencia
    -- resulta falsa, se anula y deja de contar sola.
    --
    -- CUÁNTO APORTA UN DÍA. Lo mismo que aporta un día de sueldo fijo:
    -- salario / días del mes. Es el día estándar de esa persona a su salario
    -- vigente ESE día, no un promedio — mismo criterio que ya usa la rama 2.
    --
    -- SOLO PARA QUIEN COBRA POR HORAS. Quien tiene sueldo fijo ya devenga todos
    -- los días de calendario por la rama 2; sumarlo acá lo contaría dos veces.
    -- ⇩⇩⇩ CAMBIO 0302 ⇩⇩⇩ DÍAS LABORABLES, NO DÍAS DE CALENDARIO.
    --
    -- Acá decía `salario / días del mes` por cada día de CALENDARIO de la
    -- ausencia. La boleta hace otra cosa: paga la ausencia como si la persona
    -- hubiera trabajado, o sea sus días LABORABLES del tramo. Contar los de
    -- calendario mete los sábados y domingos dos veces —una dentro del sueldo
    -- mensual y otra como día de ausencia—.
    --
    -- Medido con periodo = mes calendario, para aislar esto del divisor:
    -- alguien con 19 días de vacaciones en marzo reservaba S/136,28 de
    -- gratificación mientras la boleta le apuntaba S/115,32. Y ahí está la
    -- prueba de que el equivocado era éste y no la boleta: la reserva le daba
    -- MÁS gratificación a quien estuvo de vacaciones que a quien trabajó el mes
    -- entero. No se devenga más beneficio por no venir.
    --
    -- Y como `fn_grati_cts_periodo` autocompleta el depósito desde acá, ese
    -- exceso salía del banco el 15/05, 15/07, 15/11 y 15/12.
    --
    -- LO QUE NO SE TOCA, Y ES EL CUIDADO DE ESTA RAMA. Existe desde la 0135
    -- porque sin ella tomarse las vacaciones te BAJABA la gratificación —el
    -- error contrario, y ése sí contra la persona—. Sigue contando la ausencia:
    -- lo que cambia es cuántos días y a cuánto el día.
    select p.id as persona_id, gs::date as fecha,
           -- EL DÍA VALE LO MISMO QUE UN DÍA TRABAJADO, y esa es la mitad
           -- que hay que NO tocar. La rama 1 paga cada día marcado a
           -- `salario / días del mes`; si acá se pusiera `salario / días
           -- laborables` —que suena más fino— el día de ausencia valdría MÁS
           -- que el día trabajado. Medido al intentarlo: la diferencia contra
           -- la boleta subía de S/20,96 a S/32,16 en vez de bajar a cero.
           tt.salario
             / extract(day from (date_trunc('month', gs) + interval '1 month - 1 day'))::numeric as pago_dia
    from ausencias au
    join tipos_ausencia ta on ta.codigo = au.tipo and ta.paga
    -- ⇩⇩⇩ CAMBIO 0308 ⇩⇩⇩ SIN LA FIRMA DE DO NO SE DEVENGA, IGUAL QUE EN LA
    -- BOLETA. La 0306 hizo que `fn_planilla_calcular` dejara de pagar el
    -- descanso médico y la maternidad sin aprobar, y esta función se quedó sin
    -- enterarse: seguía devengando el mes completo. Un descanso médico
    -- registrado y sin firmar pagaba S/0 de sueldo y reservaba como si se
    -- hubiera pagado entero — y de acá sale el depósito, porque
    -- `fn_grati_cts_periodo` es la única que llama a esta función.
    --
    -- Medido (marzo 2026, S/1.950, 19 días del 02 al 20): la reserva se pasaba
    -- S/78,63 de gratificación y S/164,34 sumando CTS, vacaciones y la
    -- bonificación extraordinaria.
    --
    -- SE PREGUNTA AL CATÁLOGO, NO SE ESCRIBE LA LISTA DE TIPOS. La boleta
    -- nombra `descanso_medico` y `maternidad` uno por uno porque tiene un
    -- lateral para cada uno; acá hay una sola rama para los cuatro tipos que
    -- pagan, así que la lista escrita a mano sería exactamente lo que prohíbe
    -- la tercera regla de la casa. `tipos_ausencia.requiere_aprobacion` ya dice
    -- quién necesita firma, y dice lo correcto: descanso médico, maternidad y
    -- licencia con goce sí; vacaciones NO — que es lo que impide que este
    -- cambio le quite las vacaciones a nadie.
    --
    -- `is not true` y no `not`: la guarda tiene que negar también el null, por
    -- la misma razón que los guards SECURITY DEFINER de toda la casa.
    and (ta.requiere_aprobacion is not true or au.aprobada_at is not null)
    -- ⇩ CAMBIO 0160 ⇩
    join personas p on p.id = au.persona_id and not p.sueldo_fijo
                   and fn_devenga_algo(p.id)   -- CAMBIO 0196
    cross join lateral generate_series(
      -- ⇩ CAMBIO 0628 ⇩ `greatest` ignora el null: sin fecha, nada cambia.
      greatest(au.fecha_inicio, p.fecha_ingreso, p.provision_fija_hasta + 1)::timestamp,
      least(au.fecha_fin, v_as_of)::timestamp,
      interval '1 day') gs
    join lateral (
      select a.salario_mensual_soles as salario
      from asignaciones_salario a
      where a.persona_id = p.id
        -- ⇩ CAMBIO 0338 ⇩
        and coalesce(p_salario_asof, gs::date) >= a.vigente_desde
        and (a.vigente_hasta is null or coalesce(p_salario_asof, gs::date) <= a.vigente_hasta)
      order by a.vigente_desde desc limit 1
    ) tt on true
    -- ⇩ CAMBIO 0302 ⇩ El horario vigente ESE día, y cuántos días laborables
    -- tiene su mes. Se busca por día y no una vez, por lo mismo que la 0122
    -- hizo con la asignación familiar: un cambio de horario no puede reescribir
    -- lo que ya se devengó.
    join lateral (
      select ha.dias_laborables, ha.horario_por_dia
      from horarios_asignados ha
      where ha.persona_id = p.id and ha.vigente_desde <= gs::date
      order by ha.vigente_desde desc limit 1
    ) hor on true
    where au.anulada_at is null
      -- ⇩ CAMBIO 0302 ⇩ Solo los días que le tocaba trabajar. Un domingo dentro
      -- de unas vacaciones no es un día de vacaciones: ya era descanso.
      and case when hor.horario_por_dia is not null
               then hor.horario_por_dia ? (extract(dow from gs)::int::text)
               else extract(dow from gs)::int = any(hor.dias_laborables) end
      -- Si ese día SÍ marcó, la rama 1 ya lo contó. Puede pasar: media jornada
      -- trabajada y media de permiso, o una ausencia registrada tarde sobre un
      -- día que ya tenía marcas.
      and not exists (
        select 1 from jornadas j
        where j.persona_id = p.id and j.fecha = gs::date
          and j.horas_trabajadas is not null and j.horas_trabajadas > 0
      )
      -- ⇩⇩⇩ CAMBIO 0276 ⇩⇩⇩ UN FERIADO DENTRO DE UN DESCANSO MÉDICO NO SE
      -- CUENTA DOS VECES.
      --
      -- Esta línea nace de esta misma migración y arregla algo que ella misma
      -- rompía. Al aparecer la rama 5 —el feriado, que antes no estaba en esta
      -- base—, un feriado caído dentro de un descanso médico entraba DOS veces:
      -- una como día de ausencia pagada acá, y otra como feriado allá.
      --
      -- SE ESPEJA A LA BOLETA, TIPO POR TIPO, y no se aplica a los tres por
      -- igual, porque la boleta no los trata igual:
      --   · descanso médico → su lateral `dmd` EXCLUYE el feriado desde la
      --     0254 («un día que ya paga por otra vía no se paga dos veces»), así
      --     que acá también hay que excluirlo. Es esta línea.
      --   · vacaciones      → su lateral `vacd` NO lo excluye: el feriado se
      --     cuenta como día de vacaciones. Simétrico, no se toca.
      --   · maternidad      → la 0262 lo dejó decidido y medido al revés: el
      --     feriado lo excluye `fn_feriado_devengado` y lo cuenta el lateral
      --     `mat`. Si se quitara de los dos lados el día no lo pagaría nadie,
      --     que fue el primer intento de aquella migración. No se toca.
      --
      -- Medido: descanso médico del 27/04 al 08/05/2026, que contiene el 01/05.
      -- Sin esta línea la base de mayo salía S/169.33 por encima de la boleta;
      -- con ella sale S/102.48, que es exactamente lo que vale el feriado y lo
      -- mismo que sube su gemela con vacaciones en el mismo rango.
      -- ⇩⇩⇩ CAMBIO 0310 ⇩⇩⇩ Y ESTA LÍNEA YA NO VA. Decía:
      --
      --     and not (au.tipo = 'descanso_medico'
      --              and exists (select 1 from feriados f where f.fecha = gs::date))
      --
      -- Se escribió bien y su razón está tres párrafos más arriba: «su lateral
      -- `dmd` EXCLUYE el feriado desde la 0254, así que acá también hay que
      -- excluirlo». Era verdad el día que se escribió.
      --
      -- La 0293 —«el feriado dentro de un descanso médico se paga»— quitó esa
      -- exclusión de `dmd`. La premisa de esta línea quedó falsa y nadie lo
      -- notó, porque la línea sigue corriendo igual de bien: no falla, solo
      -- deja de tener razón.
      --
      -- Resultado: el feriado dentro de un descanso médico **no lo contaba
      -- nadie**. Acá se excluía «porque ya lo cuenta el feriado», y
      -- `fn_feriado_devengado` lo excluye por su cuenta. El día caía entre dos
      -- sillas — exactamente lo que la cabecera de la 0262 advertía que pasaría
      -- si se quitaba de los dos lados, y lo que la 0306 volvió a advertir.
      --
      -- Medido: S/5,24 de gratificación por feriado — un día a salario/31 —
      -- y en la dirección que esta casa considera la más cara, contra la
      -- persona. Con la línea fuera, los tres escenarios que lo tocan cuadran
      -- al céntimo con la boleta (prueba 244).

    union all

    -- 2) SUELDO FIJO: provisiona su salario completo cada mes, marque o no. Se
    --    genera un aporte diario = salario / días del mes para cada día de
    --    calendario desde su ingreso; al sumar un mes entero da el salario, y en
    --    los bordes prorratea por días. Mismo criterio que ya usa planilla.
    select p.id as persona_id, gs::date as fecha,
           sal.salario
             / extract(day from (date_trunc('month', gs) + interval '1 month - 1 day'))::numeric as pago_dia
    from personas p
    -- ⇩ CAMBIO 0628 ⇩ Con `provision_fija_hasta` (y sin sueldo fijo) la rama
    -- corre solo hasta esa fecha; desde el día siguiente manda la rama 1.
    cross join lateral generate_series(
      p.fecha_ingreso::timestamp,
      (case when p.sueldo_fijo then v_as_of
            else least(v_as_of, p.provision_fija_hasta) end)::timestamp,
      interval '1 day') gs
    join lateral (
      select a.salario_mensual_soles as salario
      from asignaciones_salario a
      where a.persona_id = p.id
        -- ⇩ CAMBIO 0338 ⇩
        and coalesce(p_salario_asof, gs::date) >= a.vigente_desde
        and (a.vigente_hasta is null or coalesce(p_salario_asof, gs::date) <= a.vigente_hasta)
      order by a.vigente_desde desc limit 1
    ) sal on true
    -- ⇩ CAMBIO 0160 ⇩ También el sueldo fijo: un socio con sueldo fijo que no
    -- está en planilla tampoco devenga CTS, gratificación ni vacaciones.
    where (p.sueldo_fijo or p.provision_fija_hasta is not null)   -- CAMBIO 0628
      and fn_devenga_algo(p.id)   -- CAMBIO 0196
  ),
  -- ⇩⇩⇩ CAMBIO 0276 ⇩⇩⇩ EL FACTOR DE LA 0111, QUE AQUÍ NUNCA ESTUVO.
  --
  -- ESTA ERA LA SEGUNDA DIFERENCIA ENTRE LAS DOS BASES. La 0111 agregó
  -- `asignaciones_salario.base_provision` para que bajar el rango a la básica
  -- legal —lo que la 0110 permite, para que el Rendimiento Extraordinario se
  -- anule solo— no le recortara a nadie la gratificación, la CTS ni las
  -- vacaciones. La boleta multiplica su base por
  -- `base_provision / salario` en cinco sitios. `fn_provisiones` no lo hacía en
  -- ninguno: la palabra `base_provision` aparecía 10 veces en
  -- `fn_planilla_calcular` y CERO acá.
  --
  -- El efecto era el que la 0111 vino a evitar, pero solo en la reserva: con el
  -- rango bajado a 1,130 y `base_provision` en 1,320, la boleta provisionaba
  -- sobre 1,320 y la pantalla de Provisiones —la que dice cuánto hay que tener
  -- guardado, y de la que `fn_grati_cts_periodo` AUTOCOMPLETA el depósito— lo
  -- hacía sobre 1,130. Un 14.4 % menos, en silencio.
  --
  -- SE ESCRIBE UNA VEZ, ENVOLVIENDO LA BASE ENTERA, no cinco veces dentro de
  -- las ramas. Es exactamente el mismo motivo por el que la 0196 apagó los
  -- factores en origen y la 0273 dejó `devengado`/`cobrado` en un solo sitio:
  -- una expresión repetida en cinco ramas es un olvido pedido, y el olvido no
  -- daría error — daría un número.
  --
  -- EL FACTOR SE BUSCA POR DÍA, no una vez por persona. `base` ya es un flujo
  -- diario y cada día trae su propio tramo salarial; aplicar el factor de hoy a
  -- los días de un tramo anterior movería una reserva ya devengada. La boleta,
  -- que solo mira un periodo, se conforma con el ÚLTIMO tramo del periodo
  -- (`ref`); acá se acumula sobre años y esa simplificación no vale. En el caso
  -- normal —un solo tramo, o varios con el mismo factor— las dos dan el mismo
  -- número, que es lo que la prueba 213 comprueba.
  --
  -- ARRANCA INERTE: `base_provision` nace en NULL, el factor sale 1 y ninguna
  -- reserva se mueve al pegar esto. Medido contra la misma función SIN este
  -- envoltorio, celda por celda: 0 distintas. Y encendida, boleta y reserva se
  -- mueven exactamente lo mismo — S/119,42 → S/143,30 en las dos, con
  -- `base_provision` = 2.340 sobre un salario de 1.950.
  base as (
    select bc.persona_id, bc.fecha, bc.pago_dia * coalesce(fac.factor, 1) as pago_dia
    from base_cruda bc
    left join lateral (
      select coalesce(a.base_provision / nullif(a.salario_mensual_soles, 0), 1) as factor
      from asignaciones_salario a
      where a.persona_id = bc.persona_id
        -- ⇩⇩⇩ CAMBIO 0338 ⇩⇩⇩ El factor base_provision/salario también se
        -- congela al sueldo del cierre cuando p_salario_asof se pasa.
        and coalesce(p_salario_asof, bc.fecha) >= a.vigente_desde
        and (a.vigente_hasta is null or coalesce(p_salario_asof, bc.fecha) <= a.vigente_hasta)
      order by a.vigente_desde desc limit 1
    ) fac on true
  )
  select coalesce(jsonb_agg(sub.fila order by sub.nombre), '[]'::jsonb) into v_out
  from (
    select (p.nombres || ' ' || p.apellidos) as nombre,
      jsonb_build_object(
        'persona_id', p.id,
        'nombre', p.nombres || ' ' || p.apellidos,
        'sede', s.codigo,
        'fecha_ingreso', p.fecha_ingreso,
        -- CAMBIO 0428 -- para que la pantalla distinga "aun no devengo" de
        -- "no devenga por su tipo de vinculo" y no repita la ambiguedad que la
        -- 0274 vino a cerrar.
        'tipo_vinculo', p.tipo_vinculo,
        -- ⇩ CAMBIO 0123 · REESCRITO POR LA 0273 ⇩ Lo que FALTA, no un sí/no.
        --
        -- Cada celda es la misma resta: lo devengado menos lo ya cobrado. Las
        -- dos mitades se calculan una sola vez, abajo, en `devengado` y
        -- `cobrado`. Antes cada una de estas líneas repetía la fórmula entera y
        -- la gratificación se quedó sin la resta del libro durante meses.
        --
        -- El negativo SE MUESTRA. Si se depositó de más, aparece en negativo en
        -- vez de esconderse en un cero: decisión de la 0158, defendida por la
        -- prueba 124.
        'grati_s1', round(devengado.g1 - cobrado.g1, 2),
        'grati_s1_pagada', (cobrado.g1 > 0),
        'grati_s1_monto_pagado', nullif(round(cobrado.g1, 2), 0),
        'grati_s2', round(devengado.g2 - cobrado.g2, 2),
        'grati_s2_pagada', (cobrado.g2 > 0),
        'grati_s2_monto_pagado', nullif(round(cobrado.g2, 2), 0),
        'grati_total', col.grati_total,
        -- ⇩ CAMBIO 0134 · AJUSTADO POR LA 0273 ⇩ La bonificación extraordinaria
        -- sale del MISMO número que la gratificación, así que sigue lo que
        -- quede de ella. Antes era todo-o-nada («si la ventana se pagó, la
        -- bonificación se fue con ella»), y con un depósito PARCIAL eso dejaba
        -- de ser cierto: sobre media gratificación pendiente queda media
        -- bonificación pendiente, no la entera ni cero.
        -- ⇩ CAMBIO 0372 ⇩ El 9% deja de derivarse de lo que quede de la
        -- gratificación: tiene devengado propio (9% de lo devengado por
        -- gratificación) y cobrado propio. Ver el lateral `cobrado_be`.
        'be_s1', round(devengado.g1 * v_f_be - cobrado_be.g1, 2),
        'be_s2', round(devengado.g2 * v_f_be - cobrado_be.g2, 2),
        'be_total', col.be_total,
        'tasa_be', v_f_be,
        -- ⇩ CAMBIO 0158 ⇩ Lo que FALTA, no un sí/no. Ver la cabecera.
        'cts_may', round(devengado.cm - cobrado.cm, 2),
        'cts_may_pagada', (cobrado.cm > 0),
        'cts_may_monto_pagado', nullif(round(cobrado.cm, 2), 0),
        'cts_nov', round(devengado.cn - cobrado.cn, 2),
        'cts_nov_pagada', (cobrado.cn > 0),
        'cts_nov_monto_pagado', nullif(round(cobrado.cn, 2), 0),
        -- ⇩ CAMBIO 0271 ⇩ El total resta EXACTAMENTE lo mismo que sus dos
        -- ventanas. Ahora eso ya no hay que cuidarlo a mano: las tres líneas
        -- leen las mismas dos columnas.
        'cts_total', col.cts_total,
        -- para que la pantalla pueda mostrar qué multiplicador se usó
        'sexto_cts', v_sexto_cts,
        -- ⇩ CAMBIO 0273 ⇩ Las vacaciones también descuentan lo depositado. Es la
        -- quinta ventana del libro y era la única que nunca se restaba.
        'vac', col.vac,
        'vac_pagada', (cobrado.vac > 0),
        'vac_monto_pagado', nullif(round(cobrado.vac, 2), 0),
        -- Los días también, no solo el monto: mostrarle «12.4 días acumulados» a
        -- quien no devenga vacaciones es prometer por escrito algo que no
        -- existe, y esa pantalla la lee una persona.
        'vac_dias', case when dev.hay_vac
                         then round(15.0 * (v_as_of - va.aniv_ini)::numeric / 365.0, 1)
                         else 0 end,
        'proximo_aniversario', va.aniv_next,
        -- El gran total es la suma de las cuatro columnas que la pantalla
        -- muestra —grati + bonificación + CTS + vacaciones— y nada más. Desde
        -- el 2026-08-19 la pantalla lo LEE de aquí en vez de rehacerlo, así que
        -- esta línea es la única definición que existe del número.
        --
        -- Suma las columnas YA REDONDEADAS, a propósito: así el total cuadra
        -- con lo que se ve, hasta el céntimo. Ver el comentario del lateral
        -- `col` para por qué eso importa más de lo que parece.
        -- ⇩⇩⇩ CAMBIO 0365 ⇩⇩⇩ Esta línea era la última del objeto y decía:
        --     'gran_total', col.grati_total + col.be_total + col.cts_total + col.vac
        -- Sigue diciendo lo mismo; solo gana la coma para las dos claves de abajo.
        'gran_total', col.grati_total + col.be_total + col.cts_total + col.vac,
        -- ⇩⇩⇩ CAMBIO 0365 ⇩⇩⇩ DOS CEROS QUE SE VEÍAN IGUALES.
        --
        -- Todas las ramas de `base_cruda` hacen `join lateral` —inner— contra
        -- `asignaciones_salario`: un día sin tramo vigente no aporta nada, y la
        -- fila sale igual (0274) con S/ 0.00 en todo. Ese cero era idéntico al
        -- de quien entró esta semana y al de quien no devenga. Estas dos claves
        -- AVISAN; no cambian ni un céntimo de lo de arriba. Ver el lateral `ssv`.
        -- CAMBIO 0428 -- un practicante nunca tiene reserva por su tramo
        -- de salario (los tres factores ya estan en cero): avisarle "asignale
        -- el salario para que la reserva se calcule" seria mentirle otra vez,
        -- la misma familia de error que esta migracion vino a cerrar.
        'sin_salario_vigente', fn_devenga_algo(p.id) and ssv.sin_salario_vigente,
        'dias_sin_salario', case when fn_devenga_algo(p.id) then ssv.dias_sin_salario else 0 end
      ) as fila
    from personas p
    join sedes s on s.id = p.sede_base_id
    -- ⇩⇩⇩ CAMBIO 0196 ⇩⇩⇩ EL FACTOR SE APAGA EN ORIGEN.
    --
    -- Los tres factores se leen una vez arriba y se usan QUINCE veces en el
    -- bloque de la fila: en cada ventana, en cada total y en el gran total.
    -- Poner un `case when devenga…` en cada una de las quince es pedir un
    -- olvido — y el olvido no daría error: daría un número.
    --
    -- Acá el factor de quien no devenga ese beneficio vale CERO, y las quince
    -- expresiones dan cero solas. Una regla, un sitio, nada que sincronizar.
    cross join lateral (
      select case when fn_devenga(p.id, 'grati')      then v_f_grati else 0 end as f_grati,
             case when fn_devenga(p.id, 'cts')        then v_f_cts   else 0 end as f_cts,
             case when fn_devenga(p.id, 'vacaciones') then v_f_vac   else 0 end as f_vac,
             fn_devenga(p.id, 'vacaciones')                                     as hay_vac
    ) dev
    cross join lateral (
      select (p.fecha_ingreso + make_interval(years => extract(year from age(v_as_of, p.fecha_ingreso))::int))::date as aniv_ini,
             (p.fecha_ingreso + make_interval(years => extract(year from age(v_as_of, p.fecha_ingreso))::int + 1))::date as aniv_next
    ) va
    -- ⇩ CAMBIO 0158 · AMPLIADO POR LA 0273 ⇩ Lo que dice el LIBRO de desembolsos.
    -- La 0123 pregunta si hubo movimiento de planilla; eso solo ve lo que pasó
    -- POR la planilla. La CTS de mayo 2026 salió por PLAME —al banco, a la
    -- cuenta CTS de cada persona— y de eso la planilla no sabe nada.
    --
    -- ⇩⇩⇩ CAMBIO 0273 ⇩⇩⇩ LAS CINCO VENTANAS, Y POR LA PUERTA DE LA 0163.
    --
    -- La 0158 solo leyó las dos de CTS. El libro admite cinco —su `check` lista
    -- grati_s1, grati_s2, cts_may, cts_nov y vacaciones— así que una grati
    -- pagada por transferencia se anotaba y NADIE la restaba: la pantalla la
    -- seguía mostrando pendiente. Medido el 2026-08-19 con un depósito de S/700
    -- de grati_s1: `grati_s1` no se movió de S/749.97 y `pagada` siguió en
    -- false.
    --
    -- Y eso no se quedaba en la reserva: `fn_grati_cts_periodo` lee estos
    -- mismos campos para proponer el bono al cerrar el mes, así que proponía
    -- pagar otra vez lo ya pagado. La CTS no tenía el problema desde la 0158;
    -- la gratificación y las vacaciones sí.
    --
    -- SE PREGUNTA CON `fn_beneficio_ya_depositado`, no con un `sum` propio.
    -- Esa función es de la 0163 y ya era la respuesta a esta misma pregunta
    -- para `fn_cts_trunca` y `fn_grati_trunca`. Tener aquí un segundo `sum`
    -- equivalente es exactamente la forma en que nació el defecto que arregló
    -- la 0271: dos copias de una regla, una se corrige y la otra no.
    --
    -- EL AÑO ES EL DEL DEPÓSITO, no el del devengo. Lo dice el comentario de la
    -- 0163 y vale para las cuatro ventanas fijas: grati_s1 se paga el 15/07 de
    -- v_y, grati_s2 el 15/12 de v_y, cts_may el 15/05 de v_y (cubriendo desde
    -- noviembre anterior) y cts_nov el 15/11 de v_y.
    cross join lateral (
      select
        fn_beneficio_ya_depositado(p.id, 'grati_s1',   v_y) as grati_s1,
        fn_beneficio_ya_depositado(p.id, 'grati_s2',   v_y) as grati_s2,
        fn_beneficio_ya_depositado(p.id, 'cts_may',    v_y) as cts_may,
        fn_beneficio_ya_depositado(p.id, 'cts_nov',    v_y) as cts_nov,
        fn_beneficio_ya_depositado(p.id, 'vacaciones', v_y) as vacaciones
    ) lib
    -- ⇩ CAMBIO 0123 ⇩ ¿Ya se desembolsó cada ventana?
    cross join lateral (
      select
        exists (select 1 from movimientos_planilla m
                  join periodos_planilla pp on pp.id = m.periodo_id
                 where m.persona_id = p.id and m.categoria = 'gratificacion'
                   and g1_pago between pp.fecha_ini and pp.fecha_fin) as g1,
        exists (select 1 from movimientos_planilla m
                  join periodos_planilla pp on pp.id = m.periodo_id
                 where m.persona_id = p.id and m.categoria = 'gratificacion'
                   and g2_pago between pp.fecha_ini and pp.fecha_fin) as g2,
        exists (select 1 from movimientos_planilla m
                  join periodos_planilla pp on pp.id = m.periodo_id
                 where m.persona_id = p.id and m.categoria = 'cts'
                   and c1_pago between pp.fecha_ini and pp.fecha_fin) as cm,
        exists (select 1 from movimientos_planilla m
                  join periodos_planilla pp on pp.id = m.periodo_id
                 where m.persona_id = p.id and m.categoria = 'cts'
                   and c2_pago between pp.fecha_ini and pp.fecha_fin) as cn
    ) pag
    -- ⇩⇩⇩ CAMBIO 0372 ⇩⇩⇩ ¿Y EL 9%? LA PREGUNTA QUE NADIE HACÍA.
    --
    -- Hasta la 0346 el 9% de la Ley 30334 no tenía movimiento propio: quien lo
    -- pagaba lo sumaba a mano DENTRO del monto de «Gratificación». Por eso
    -- bastaba con mirar `pag.g1` — si la gratificación estaba pagada, el 9% se
    -- había ido con ella, y la convención era cierta.
    --
    -- La 0346 rompió esa convención a propósito, porque lo pidió el contador:
    -- ahora son dos movimientos separados. Pero se puede registrar solo el
    -- primero —el desplegable no obliga a nada— y entonces el 9% queda
    -- debiéndose sin que ninguna pantalla lo diga.
    --
    -- Las dos preguntas que faltaban:
    --   be1/be2   · ¿existe el movimiento propio del 9% de esa ventana?
    --   mez1/mez2 · ¿la gratificación de esa ventana se registró cuando el 9%
    --               todavía viajaba dentro? Entonces ya se pagó, y NO se
    --               reclama hacia atrás: es la decisión de Felipe del
    --               2026-09-03 —«no se corrige lo ya pagado; lo que importa es
    --               que quede separado de acá en adelante»—. Sin esta segunda
    --               pregunta, esta migración le inventaría al sistema una deuda
    --               del 9% sobre TODAS las gratificaciones del historial.
    cross join lateral (
      select
        exists (select 1 from movimientos_planilla m
                  join periodos_planilla pp on pp.id = m.periodo_id
                 where m.persona_id = p.id and m.categoria = 'bonificacion_extraordinaria'
                   and g1_pago between pp.fecha_ini and pp.fecha_fin) as be1,
        exists (select 1 from movimientos_planilla m
                  join periodos_planilla pp on pp.id = m.periodo_id
                 where m.persona_id = p.id and m.categoria = 'bonificacion_extraordinaria'
                   and g2_pago between pp.fecha_ini and pp.fecha_fin) as be2,
        exists (select 1 from movimientos_planilla m
                  join periodos_planilla pp on pp.id = m.periodo_id
                 where m.persona_id = p.id and m.categoria = 'gratificacion'
                   and g1_pago between pp.fecha_ini and pp.fecha_fin
                   and (m.created_at at time zone 'America/Lima')::date
                       < v_be_aparte_desde) as mez1,
        exists (select 1 from movimientos_planilla m
                  join periodos_planilla pp on pp.id = m.periodo_id
                 where m.persona_id = p.id and m.categoria = 'gratificacion'
                   and g2_pago between pp.fecha_ini and pp.fecha_fin
                   and (m.created_at at time zone 'America/Lima')::date
                       < v_be_aparte_desde) as mez2
    ) pag_be
    left join lateral (select sum(b.pago_dia) as pago from base b where b.persona_id=p.id and b.fecha between greatest(g1_ini,p.fecha_ingreso) and least(v_as_of,g1_fin)) g1 on true
    left join lateral (select sum(b.pago_dia) as pago from base b where b.persona_id=p.id and b.fecha between greatest(g2_ini,p.fecha_ingreso) and least(v_as_of,g2_fin)) g2 on true
    left join lateral (select sum(b.pago_dia) as pago from base b where b.persona_id=p.id and b.fecha between greatest(c1_ini,p.fecha_ingreso) and least(v_as_of,c1_fin)) cm on true
    left join lateral (select sum(b.pago_dia) as pago from base b where b.persona_id=p.id and b.fecha between greatest(c2_ini,p.fecha_ingreso) and least(v_as_of,c2_fin)) cn on true
    left join lateral (select sum(b.pago_dia) as pago from base b where b.persona_id=p.id and b.fecha between va.aniv_ini and v_as_of) vv on true
    -- ⇩⇩⇩ CAMBIO 0273 ⇩⇩⇩ CADA REGLA, UNA SOLA VEZ.
    --
    -- El bloque de arriba usaba la misma expresión hasta CINCO veces por
    -- ventana: en la celda, en la bandera `pagada`, en el monto pagado, en el
    -- total y en el gran total. Así nació el defecto de la 0271 — `cts_total`
    -- se quedó con la fórmula anterior a la 0158 mientras sus celdas ya
    -- restaban, y durante meses nadie pudo verlo porque había que comparar dos
    -- expresiones largas escritas en sitios distintos.
    --
    -- Acá se calcula UNA vez lo devengado y UNA vez lo ya cobrado, y todo lo de
    -- arriba es una resta. Si mañana cambia la regla, cambia en un solo sitio y
    -- no hay una segunda copia que se pueda quedar vieja.
    cross join lateral (
      select dev.f_grati * coalesce(g1.pago, 0)                     as g1,
             dev.f_grati * coalesce(g2.pago, 0)                     as g2,
             dev.f_cts * (1 + v_sexto_cts) * coalesce(cm.pago, 0)   as cm,
             dev.f_cts * (1 + v_sexto_cts) * coalesce(cn.pago, 0)   as cn,
             dev.f_vac * coalesce(vv.pago, 0)                       as vac
    ) devengado
    -- Lo YA COBRADO por cada ventana, por cualquiera de las dos vías.
    --
    -- SE TOMA LA MAYOR, NUNCA LA SUMA. Es la decisión de la 0158 y su prueba
    -- 124 la defiende: si un pago quedó anotado en los dos sitios —la planilla
    -- y el libro— sumarlos descontaría el doble y dejaría la provisión corta.
    -- La planilla, cuando detecta el pago, asume la ventana COMPLETA; el libro
    -- sabe el monto exacto. La mayor de las dos es la respuesta prudente.
    --
    -- Las vacaciones no tienen vía de planilla que mirar (`pag` no las trae),
    -- así que su única fuente es el libro.
    cross join lateral (
      select greatest(case when pag.g1 then devengado.g1 else 0 end, lib.grati_s1) as g1,
             greatest(case when pag.g2 then devengado.g2 else 0 end, lib.grati_s2) as g2,
             greatest(case when pag.cm then devengado.cm else 0 end, lib.cts_may)  as cm,
             greatest(case when pag.cn then devengado.cn else 0 end, lib.cts_nov)  as cn,
             lib.vacaciones                                                        as vac
    ) cobrado
    -- ⇩⇩⇩ CAMBIO 0372 ⇩⇩⇩ LO YA COBRADO DEL 9%, CON SU PROPIA CUENTA.
    --
    -- Misma forma que `cobrado` de arriba y por la misma razón: se toma la
    -- MAYOR de las dos fuentes, nunca la suma (decisión de la 0158, prueba 124).
    --
    --   · la planilla, cuando ve el movimiento del 9% —o una gratificación de
    --     las de antes, con el 9% dentro—, asume la ventana COMPLETA;
    --   · el libro de desembolsos no tiene ventana propia para el 9%, así que
    --     su parte se deriva de lo anotado para la gratificación: si allí se
    --     registró medio depósito, con él se fue medio 9%. Es exactamente lo
    --     que esta función ya hacía, y se conserva.
    --
    -- LA PROPIEDAD QUE ESTO CONSERVA, y que la prueba 295 fija: cuando el 9%
    -- está saldado por cualquiera de las dos vías, este lateral vale
    -- EXACTAMENTE `cobrado.gX * v_f_be` — el mismo número que daba la fórmula
    -- anterior. Lo único que cambia es el caso que nadie miraba: gratificación
    -- registrada por separado y 9% nunca registrado.
    cross join lateral (
      select greatest(case when pag_be.be1 or pag_be.mez1 then devengado.g1 else 0 end,
                      lib.grati_s1) * v_f_be as g1,
             greatest(case when pag_be.be2 or pag_be.mez2 then devengado.g2 else 0 end,
                      lib.grati_s2) * v_f_be as g2
    ) cobrado_be
    -- ⇩⇩⇩ CAMBIO 0273 ⇩⇩⇩ LAS CUATRO COLUMNAS QUE SE VEN, REDONDEADAS UNA VEZ.
    --
    -- El gran total se arma sumando ESTAS, no repitiendo el cálculo con más
    -- decimales. Parece un detalle y es la queja con la que empezó todo esto:
    -- redondear la suma da un resultado distinto de sumar los redondeos, y la
    -- diferencia —un céntimo— cae justo en la celda que la persona compara con
    -- las de al lado. Medido: columnas 1232.76 contra un total de 1232.77.
    --
    -- Un céntimo no es plata, pero un total que no cuadra con lo que se ve
    -- enseña a desconfiar de la pantalla entera. Y esta pantalla existe para
    -- que alguien pueda revisarla.
    cross join lateral (
      select round((devengado.g1 - cobrado.g1) + (devengado.g2 - cobrado.g2), 2)            as grati_total,
             -- CAMBIO 0372 — suma las dos ventanas del 9%, cada una con su
             -- propia resta. Antes era el 9% de la gratificación pendiente.
             round((devengado.g1 * v_f_be - cobrado_be.g1)
                 + (devengado.g2 * v_f_be - cobrado_be.g2), 2)                     as be_total,
             round((devengado.cm - cobrado.cm) + (devengado.cn - cobrado.cn), 2)            as cts_total,
             round(devengado.vac - cobrado.vac, 2)                                          as vac
    ) col
    -- ⇩⇩⇩ CAMBIO 0365 ⇩⇩⇩ ¿FALTA EL TRAMO DE SALARIO? (hallazgo 23 de la
    -- auditoría del 2026-09-03/04)
    --
    -- `sin_salario_vigente` pregunta por la FECHA DE CORTE con la MISMA
    -- expresión de vigencia que usan los laterales `tt`, `sal` y `fac` de
    -- arriba —`coalesce(p_salario_asof, día)`—, para que la bandera diga lo
    -- mismo que el cálculo también en el modo «piso» de la 0338.
    --
    -- `dias_sin_salario` cuenta DÍAS DE CALENDARIO, no jornadas marcadas, y
    -- es a propósito: la rama 2 (sueldo fijo) y la rama 3 (asignación
    -- familiar) ya devengan por calendario, y la persona que más necesita
    -- este aviso —recién ingresada, sin tramo— puede no haber marcado
    -- todavía. Contar jornadas le diría «0 días» a quien lleva un mes sin
    -- salario cargado. Es la medida honesta de «cuánto tiempo lleva sin
    -- salario» sin depender de que haya marcado.
    --
    -- El tramo que se mira es el más ancho que alguna ventana pide, desde el
    -- ingreso: la CTS de mayo arranca en noviembre del año anterior (el
    -- criterio de la rama del feriado) y las VACACIONES arrancan en el
    -- último aniversario de ingreso (`va.aniv_ini`, el mismo que usa el
    -- lateral `vv`), que para quien entró entre enero y octubre cae antes de
    -- ese noviembre. Sin `va.aniv_ini` un hueco de tramo dentro de la
    -- ventana de vacaciones y anterior al 01/11 restaba reserva con 0 días
    -- avisados (medido en la revisión: S/ 89,19). Un día sin tramo fuera de
    -- este rango no le falta a ninguna reserva de este año. `generate_series`
    -- sobre ~350 días contra un `exists` en `asignaciones_salario` es barato
    -- y no vuelve a tocar `jornadas`, que es lo caro de esta función.
    --
    -- En modo «piso» (`p_salario_asof` dado) el conteo es todo-o-nada —0 o
    -- el rango entero— porque `coalesce` congela la fecha y cada día pregunta
    -- lo mismo. Es lo que el cálculo hace en ese modo; la pantalla llama sin
    -- ese argumento.
    cross join lateral (
      select
        not exists (
          select 1 from asignaciones_salario a
           where a.persona_id = p.id
             and coalesce(p_salario_asof, v_as_of) >= a.vigente_desde
             and (a.vigente_hasta is null or coalesce(p_salario_asof, v_as_of) <= a.vigente_hasta)
        ) as sin_salario_vigente,
        (select count(*)::int
           from generate_series(greatest(p.fecha_ingreso, least(c1_ini, g1_ini, va.aniv_ini))::timestamp,
                                v_as_of::timestamp, interval '1 day') gs
          where not exists (
            select 1 from asignaciones_salario a
             where a.persona_id = p.id
               and coalesce(p_salario_asof, gs::date) >= a.vigente_desde
               and (a.vigente_hasta is null or coalesce(p_salario_asof, gs::date) <= a.vigente_hasta)
          )
        ) as dias_sin_salario
    ) ssv
    -- ⇩⇩⇩ CAMBIO 0274 ⇩⇩⇩ ESTA PANTALLA ES UNA RESERVA, NO UN CENSO.
    --
    -- Hasta hoy la única condición era «activo», así que la tabla listaba a
    -- TODO el equipo: locadoras, gente en días de prueba y accionistas salían
    -- con cinco columnas en S/ 0.00. Los ceros no eran un error de cálculo
    -- —la 0196 ya apagaba sus factores en origen y esa parte sigue igual—,
    -- pero llenaban la pantalla de filas que no reservan nada y obligaban a
    -- leerlas una por una para comprobar que, en efecto, no reservan nada.
    --
    -- LA CONDICIÓN NO ES EL TIPO DE VÍNCULO, ES SI DEVENGA. Sería más corto
    -- escribir `tipo_vinculo = 'planilla'`, y estaría mal: desde la 0196 el
    -- devengo se decide POR PERSONA y POR BENEFICIO, y ese interruptor existe
    -- justo para los casos que el tipo de vínculo no sabe expresar. Filtrar
    -- por el tipo escondería a quien tenga un beneficio encendido a mano —y
    -- esconder a alguien de la pantalla de reservas es dejar de reservar su
    -- plata sin que nadie lo vea. `fn_devenga_algo` pregunta por los tres
    -- beneficios; quien no devenga ninguno es quien no tiene nada que reservar.
    --
    -- QUIEN DEVENGA Y HOY SUMA CERO SIGUE SALIENDO, a propósito: alguien que
    -- entró esta semana reserva S/ 0.00 porque aún no devengó, no porque no le
    -- corresponda. Ese cero sí significa algo y tiene que verse.
    -- CAMBIO 0428 -- el practicante entra por su tipo de vinculo, no por
    -- fn_devenga_algo: nunca va a devengar nada por definicion legal, y sin
    -- esta segunda puerta nunca iba a tener fila. Es una puerta que SUMA
    -- filas, nunca las quita: a quien ya entraba por fn_devenga_algo esto no
    -- lo toca.
    where p.estado = 'activo'
      and not p.cuenta_de_servicio   -- CAMBIO 0491: una cuenta de servicio (estación de retail) no es una persona
      and (fn_devenga_algo(p.id) or p.tipo_vinculo = 'practicante')   -- CAMBIO 0274 + 0428
  ) sub;

  -- ⇩⇩⇩ CAMBIO 0365 ⇩⇩⇩ Cuántas filas llevan la bandera. Se cuenta sobre el
  -- jsonb ya armado —no hay un segundo recorrido de `jornadas`— para que la
  -- pantalla lo diga una vez arriba de la tabla sin tener que recorrerla.
  select count(*)::int into v_sin_salario
  from jsonb_array_elements(v_out) e
  where (e ->> 'sin_salario_vigente')::boolean is true;

  return jsonb_build_object(
    'as_of', v_as_of,
    'factores', v_prov,
    'proximo', jsonb_build_object('fecha', v_prox_fecha, 'tipo', v_prox_tipo, 'ref', v_prox_ref),
    'grati_s1_pago', g1_pago, 'grati_s2_pago', g2_pago,
    'cts_may_pago', c1_pago, 'cts_nov_pago', c2_pago,
    'grati_s1_periodo', 'ene-jun', 'grati_s2_periodo', 'jul-dic',
    'cts_may_periodo', 'nov-abr', 'cts_nov_periodo', 'may-oct',
    -- ⇩⇩⇩ CAMBIO 0365 ⇩⇩⇩ Decía:  'personas', v_out
    'personas', v_out,
    'personas_sin_salario', v_sin_salario
  );
end;


$function$
;

-- ════════════════════════════════════════════════════════════════════════════
-- 3 · fn_vacaciones_resumen — cuerpo COMPLETO de la 0491 con los CAMBIO 0628
-- ════════════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.fn_vacaciones_resumen(p_as_of date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_as_of date;
  v_out jsonb;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo un administrador o líder puede ver el resumen de vacaciones.';
  end if;
  v_as_of := coalesce(p_as_of, fn_hoy_lima());

  select coalesce(jsonb_agg(s.fila order by s.nombre), '[]'::jsonb) into v_out
  from (
    select
      (p.nombres || ' ' || p.apellidos) as nombre,
      jsonb_build_object(
        'persona_id',          p.id,
        'nombre',              p.nombres || ' ' || p.apellidos,
        'fecha_ingreso',       p.fecha_ingreso,
        'aniversario_ini',     av.aniv_ini,
        'aniversario_next',    av.aniv_next,
        'dias_transcurridos',  gd.dias_transcurridos,
        'dias_ganados',        gd.dias_ganados,
        'dias_tomados',        gd.dias_tomados,
        'dias_saldo',          round(gd.dias_ganados - gd.dias_tomados, 1),
        'dias_con_marca',      coalesce(hm.dias_con_marca, 0),
        'horas_marcadas',      round(coalesce(hm.horas, 0), 2),
        'feriados_en_periodo', coalesce(fe.n, 0),
        'horas_feriados',      round(gd.horas_feriados, 2),
        'horas_base',          round(gd.base_horas, 2),
        'factor',              gd.factor,
        'salario',             sal.salario,
        -- Lo que le toca por sus días PENDIENTES. Topado en 0: no hay pago negativo.
        'monto_estimado',      case when sal.salario is not null
                                 then round(greatest(0,
                                        (sal.salario / 2) * gd.factor
                                        * (gd.dias_ganados - gd.dias_tomados) / 15.0
                                      ), 2)
                                 else null end
      ) as fila
    from personas p
    -- aniversario (solo informativo: el saldo ya NO depende de esta ventana)
    join lateral (
      select (p.fecha_ingreso + make_interval(years => extract(year from age(v_as_of, p.fecha_ingreso))::int))::date as aniv_ini,
             (p.fecha_ingreso + make_interval(years => extract(year from age(v_as_of, p.fecha_ingreso))::int + 1))::date as aniv_next
    ) av on true
    -- horas marcadas en el AÑO EN CURSO (desde su último aniversario): es la
    -- referencia del ritmo de trabajo con que se paga el descanso.
    left join lateral (
      select sum(j.horas_trabajadas) as horas,
             count(*) filter (where j.horas_trabajadas > 0) as dias_con_marca
      from jornadas j
      where j.persona_id = p.id
        -- ⇩ CAMBIO 0628 ⇩ Los días hasta `provision_fija_hasta` cuentan
        -- completos (horas_fijas, abajo): sus marcas no se suman encima.
        and j.fecha between greatest(av.aniv_ini, p.provision_fija_hasta + 1) and v_as_of
        and j.horas_trabajadas is not null and j.horas_trabajadas > 0
    ) hm on true
    left join lateral (
      select count(*) as n
      from feriados f
      where f.fecha between greatest(av.aniv_ini, p.provision_fija_hasta + 1) and v_as_of   -- CAMBIO 0628
        and not exists (
          select 1 from jornadas j2
          where j2.persona_id = p.id and j2.fecha = f.fecha
            and j2.horas_trabajadas is not null and j2.horas_trabajadas > 0
        )
    ) fe on true
    -- Días tomados en TODA su historia (no recortado a la ventana del aniversario):
    -- ésta es la corrección de fondo respecto de 0043.
    left join lateral (
      select coalesce(sum(
               greatest(0, (least(v.fecha_fin, v_as_of) - v.fecha_inicio) + 1)
             ), 0)::numeric as dias
      from vacaciones v
      where v.persona_id = p.id and v.fecha_inicio <= v_as_of
    ) vt on true
    -- días tomados dentro del año en curso: solo para descontarlos de la BASE de
    -- horas (esos días no se le pueden exigir trabajados)
    left join lateral (
      select coalesce(sum(
               greatest(0, (least(v.fecha_fin, v_as_of) - greatest(v.fecha_inicio, av.aniv_ini)) + 1)
             ), 0)::numeric as dias
      from vacaciones v
      where v.persona_id = p.id
        and v.fecha_inicio <= v_as_of and v.fecha_fin >= av.aniv_ini
    ) vv on true
    -- ⇩ CAMBIO 0628 ⇩ Días de vacaciones dentro del tramo que cuenta completo:
    -- no se le pueden exigir trabajados, igual que `vv` los saca de la base.
    left join lateral (
      select coalesce(sum(
               greatest(0, (least(v.fecha_fin, p.provision_fija_hasta, v_as_of)
                            - greatest(v.fecha_inicio, av.aniv_ini)) + 1)
             ), 0)::numeric as dias
      from vacaciones v
      where v.persona_id = p.id and p.provision_fija_hasta is not null
        and v.fecha_inicio <= least(p.provision_fija_hasta, v_as_of)
        and v.fecha_fin >= av.aniv_ini
    ) vf on true
    left join lateral (
      select a.salario_mensual_soles as salario
      from asignaciones_salario a
      where a.persona_id = p.id
        and a.vigente_desde <= v_as_of
        and (a.vigente_hasta is null or a.vigente_hasta >= v_as_of)
      order by a.vigente_desde desc limit 1
    ) sal on true
    join lateral (
      select
        (v_as_of - av.aniv_ini) as dias_transcurridos,
        -- ACUMULADO desde el ingreso, sin tope: 2 años de servicio = 30 días
        round(15.0 * greatest(0, (v_as_of - p.fecha_ingreso))::numeric / 365.0, 1) as dias_ganados,
        vt.dias as dias_tomados,
        (45.0 * greatest(0, (v_as_of - av.aniv_ini) - vv.dias)::numeric / 7.0) as base_horas,
        coalesce(
          coalesce(fe.n, 0)::numeric
            * coalesce(hm.horas, 0) / nullif(coalesce(hm.dias_con_marca, 0), 0)
        , 0) as horas_feriados,
        -- ⇩ CAMBIO 0628 ⇩ El tramo hasta `provision_fija_hasta` cuenta como
        -- trabajado a la jornada completa (45 h a la semana), igual que el
        -- 1.0 de quien tiene sueldo fijo, pero solo por esos días.
        case when p.provision_fija_hasta >= av.aniv_ini
             then 45.0 * greatest(0, (least(p.provision_fija_hasta + 1, v_as_of) - av.aniv_ini) - vf.dias)::numeric / 7.0
             else 0 end as horas_fijas
    ) g0 on true
    join lateral (
      select g0.dias_transcurridos, g0.dias_ganados, g0.dias_tomados,
             g0.base_horas, g0.horas_feriados,
             case when p.sueldo_fijo or p.provision_fija_hasta >= v_as_of then 1.0   -- CAMBIO 0628
                  when g0.base_horas > 0
                    then round((coalesce(hm.horas, 0) + g0.horas_feriados + g0.horas_fijas) / g0.base_horas, 4)
                  else 0 end as factor
    ) gd on true
    where p.estado = 'activo' and p.fecha_ingreso is not null
      and not p.cuenta_de_servicio   -- CAMBIO 0491: una cuenta de servicio (estación de retail) no es una persona
  ) s;

  return coalesce(v_out, '[]'::jsonb);
end;
$function$
;

-- ════════════════════════════════════════════════════════════════════════════
-- 4 · REGISTRO
-- ════════════════════════════════════════════════════════════════════════════
insert into migraciones_aplicadas (numero, nombre)
values (628, 'el_sueldo_fijo_de_las_provisiones_puede_terminar_en_una_fecha')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';
