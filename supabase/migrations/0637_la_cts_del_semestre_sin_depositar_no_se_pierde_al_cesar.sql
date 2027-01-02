-- ============================================================================
-- 0637 — La CTS del semestre cerrado y sin depositar no se pierde al cesar.
-- ============================================================================
--
-- QUÉ PROMETE
--   Que quien cesa entre el cierre de un semestre de CTS (30/04 o 31/10) y el
--   último día para depositarlo (15/05 o 15/11) lo reciba en su liquidación,
--   y que nadie lo reciba dos veces.
--
-- EL DEFECTO, REPRODUCIDO EL 2026-12-17 (datos inventados, código de producción)
--   Sueldo S/2 400, sin depósitos: cese el 30/04 → CTS S/650.00; cese el 10/05
--   → S/36.11 (solo mayo). `fn_cts_trunca` cuenta desde el 1 de mayo y
--   `fn_grati_cts_periodo` ya no lista a quien está inactivo. Anotado desde
--   agosto en docs/hallazgos-abiertos.md.
--   En producción no le había pasado a nadie: 0 ceses de planilla en esas
--   ventanas.
--
-- QUÉ ASUME
--   · Versión de partida: la de la 0278. md5 PEDIDO A PRODUCCIÓN el 2026-12-17:
--     62edcd69debfe33261d41759192555c2 (3 291 caracteres).
--   · md5 de llegada: b46043adf1424bf163b9d4d72bff04bc (7 260 caracteres).
--   · Que un depósito hecho fuera de la planilla está anotado en el libro
--     (`desembolsos_beneficios`). SE ROMPE SI alguien transfiere la CTS y no la
--     anota: la liquidación de quien cese antes del 15 la propondría otra vez.
--
-- QUÉ NO CAMBIA
--   Cualquier cese fuera de 1–15 de mayo y 1–15 de noviembre da lo mismo que
--   antes. `devengado` y `ya_depositado` siguen hablando solo del semestre en
--   curso; el anterior va aparte, en `semestre_anterior`. El mínimo de un mes
--   de servicios no se toca.
--
-- CÓMO SE REVIERTE
--   Volver a pegar `fn_cts_trunca` desde la 0278.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.fn_cts_trunca(p_persona_id uuid, p_fecha_cese date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_p personas%rowtype; v_rc jsonb; v_base numeric; v_sexto numeric;
  v_per_ini date; v_desde date; v_m int; v_d int; v_cts numeric; v_anio int;
  v_ventana text; v_anio_pago int; v_ya numeric;   -- CAMBIO 0163
  v_prev_ini date; v_prev_fin date; v_prev_ventana text; v_prev_anio int;   -- CAMBIO 0637
  v_prev_rc jsonb; v_prev_m int; v_prev_d int; v_prev_sexto numeric;        -- CAMBIO 0637
  v_prev_base numeric; v_prev_dev numeric; v_prev_ya numeric;               -- CAMBIO 0637
  v_prev_saldado boolean; v_prev jsonb; v_prev_monto numeric := 0;          -- CAMBIO 0637
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo un administrador o líder puede ver la liquidación de una persona.';
  end if;

  select * into v_p from personas where id = p_persona_id;
  if not found then raise exception 'La persona no existe.'; end if;

  if not fn_devenga(p_persona_id, 'cts') then
    return jsonb_build_object('aplica', false, 'monto', 0,
      'motivo', 'No corresponde: su vinculo es ' || v_p.tipo_vinculo || '.');
  end if;
  if p_fecha_cese < (v_p.fecha_ingreso + interval '1 month')::date then
    return jsonb_build_object('aplica', false, 'monto', 0,
      'motivo', 'Menos de un mes de servicios.');
  end if;

  -- Periodo de CTS en curso al cesar.
  v_anio := extract(year from p_fecha_cese)::int;
  v_per_ini := case
    when p_fecha_cese >= make_date(v_anio, 11, 1) then make_date(v_anio, 11, 1)
    when p_fecha_cese >= make_date(v_anio,  5, 1) then make_date(v_anio,  5, 1)
    else make_date(v_anio - 1, 11, 1) end;
  v_desde := greatest(v_per_ini, v_p.fecha_ingreso);

  -- ⇩⇩⇩ CAMBIO 0163 ⇩⇩⇩ Qué ventana es esta, con el nombre que usa el libro.
  -- Una ventana que arranca el 1 de noviembre se deposita el 15 de mayo del año
  -- SIGUIENTE; una que arranca el 1 de mayo, el 15 de noviembre del mismo año.
  if extract(month from v_per_ini)::int = 11 then
    v_ventana := 'cts_may'; v_anio_pago := extract(year from v_per_ini)::int + 1;
  else
    v_ventana := 'cts_nov'; v_anio_pago := extract(year from v_per_ini)::int;
  end if;
  v_ya := fn_beneficio_ya_depositado(p_persona_id, v_ventana, v_anio_pago);

  select meses, dias into v_m, v_d from fn_meses_y_dias(v_desde, p_fecha_cese);

  -- ⇩ CAMBIO 0278 ⇩ Pide SU ventana. Antes recibía la de la gratificación
  -- (ene-jun / jul-dic) y la suya va de noviembre a abril y de mayo a octubre.
  v_rc := fn_remuneracion_computable(p_persona_id, p_fecha_cese, 'cts');
  if v_rc ? 'error' then return jsonb_build_object('aplica', false, 'monto', 0, 'motivo', v_rc->>'error'); end if;

  -- El sexto de la gratificación de MEDIA remuneración = sueldo / 12.
  v_sexto := round(((v_rc->>'sueldo_basico')::numeric / 2.0) / 6.0, 2);
  v_base  := (v_rc->>'total')::numeric + v_sexto;

  -- 15 remuneraciones diarias al año → RC/24 por mes, RC/720 por día.
  v_cts := round(v_base / 24.0 * v_m + v_base / 720.0 * v_d, 2);

  -- ⇩⇩⇩ CAMBIO 0637 ⇩⇩⇩ EL SEMESTRE CERRADO QUE TODAVÍA NO TOCABA DEPOSITAR.
  --
  -- Nov–abr se deposita hasta el 15 de mayo; may–oct, hasta el 15 de noviembre.
  -- Quien cesa después del cierre y hasta ese día no iba a recibir el depósito
  -- —Planilla ya no lista a quien está inactivo— y la cuenta de arriba arranca
  -- en el periodo nuevo: el semestre entero no salía por ningún lado.
  --
  -- El plazo del semestre anterior es el 15 del mes en que arranca el periodo
  -- en curso: `v_per_ini + 14`. Pasado ese día no se toca nada: se da por
  -- depositado, como hasta ahora, y así ningún cese posterior paga dos veces.
  v_prev_fin := v_per_ini - 1;
  v_prev_ini := (v_per_ini - interval '6 months')::date;
  if p_fecha_cese <= v_per_ini + 14 and v_p.fecha_ingreso <= v_prev_fin then
    v_prev_anio    := extract(year from v_per_ini)::int;
    v_prev_ventana := case when extract(month from v_per_ini)::int = 5 then 'cts_may' else 'cts_nov' end;

    -- ¿Ya está saldado? Dos vías, las mismas que mira `fn_provisiones`:
    --   · la planilla del periodo que contiene el día del depósito;
    --   · el libro, con fecha POSTERIOR al cierre del semestre. Eso es el
    --     depósito del semestre y lo salda aunque el monto sea menor que la
    --     fórmula (faltas descontadas, decisión registrada de DO).
    -- Lo anotado ANTES del cierre es un adelanto: se resta y se paga el resto.
    select coalesce(sum(d.monto) filter (where d.fecha_pago <= v_prev_fin), 0),
           coalesce(bool_or(d.fecha_pago > v_prev_fin), false)
      into v_prev_ya, v_prev_saldado
      from desembolsos_beneficios d
     where d.persona_id = p_persona_id
       and d.ventana = v_prev_ventana
       and d.anio = v_prev_anio;

    v_prev_saldado := v_prev_saldado or exists (
      select 1 from movimientos_planilla m
        join periodos_planilla pp on pp.id = m.periodo_id
       where m.persona_id = p_persona_id
         and m.categoria = 'cts'
         and v_per_ini + 14 between pp.fecha_ini and pp.fecha_fin);

    if not v_prev_saldado then
      select meses, dias into v_prev_m, v_prev_d
        from fn_meses_y_dias(greatest(v_prev_ini, v_p.fecha_ingreso), v_prev_fin);
      -- La remuneración es la del cierre de ESE semestre (abril u octubre).
      v_prev_rc := fn_remuneracion_computable(p_persona_id, v_prev_fin, 'cts');

      if v_prev_rc ? 'error' then
        -- Sin sueldo a esa fecha no se inventa un monto, pero tampoco se calla.
        v_prev := jsonb_build_object(
          'ventana', v_prev_ventana, 'anio', v_prev_anio,
          'desde', greatest(v_prev_ini, v_p.fecha_ingreso), 'hasta', v_prev_fin,
          'monto', 0, 'motivo', v_prev_rc->>'error');
      else
        v_prev_sexto := round(((v_prev_rc->>'sueldo_basico')::numeric / 2.0) / 6.0, 2);
        v_prev_base  := (v_prev_rc->>'total')::numeric + v_prev_sexto;
        v_prev_dev   := round(v_prev_base / 24.0 * v_prev_m + v_prev_base / 720.0 * v_prev_d, 2);
        v_prev_monto := greatest(0, round(v_prev_dev - v_prev_ya, 2));
        v_prev := jsonb_build_object(
          'ventana', v_prev_ventana, 'anio', v_prev_anio,
          'desde', greatest(v_prev_ini, v_p.fecha_ingreso), 'hasta', v_prev_fin,
          'meses_completos', v_prev_m, 'dias_sueltos', v_prev_d,
          'base_de_calculo', round(v_prev_base, 2),
          'devengado', v_prev_dev, 'ya_depositado', v_prev_ya,
          'monto', v_prev_monto);
      end if;
    end if;
  end if;
  -- ⇧⇧⇧ FIN CAMBIO 0637 ⇧⇧⇧

  return jsonb_build_object(
    'aplica', true,
    'regimen', 'MYPE pequena empresa: 15 remuneraciones diarias por anio',
    'periodo_desde', v_per_ini, 'contado_desde', v_desde, 'hasta', p_fecha_cese,
    'meses_completos', v_m, 'dias_sueltos', v_d,
    'remuneracion_computable', v_rc,
    'sexto_de_gratificacion', v_sexto,
    'base_de_calculo', round(v_base, 2),
    'formula', 'base/24 x meses + base/720 x dias',
    -- ⇩ CAMBIO 0163 ⇩ Lo devengado se conserva aparte para que la hoja de
    -- liquidación pueda mostrar la resta y no un número que nadie puede cuadrar.
    'devengado', v_cts,
    'ventana', v_ventana,
    'anio_ventana', v_anio_pago,
    'ya_depositado', v_ya,
    'semestre_anterior', v_prev,                              -- CAMBIO 0637
    'monto', round(v_cts - v_ya + v_prev_monto, 2)            -- CAMBIO 0637
  );
end;
$function$;

insert into migraciones_aplicadas (numero, nombre)
values (637, 'la_cts_del_semestre_sin_depositar_no_se_pierde_al_cesar')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

-- ── COMPROBACIÓN ─────────────────────────────────────────────────────────
select
  case when position('CAMBIO 0637' in prosrc) > 0
       then '0637 · OK' else '0637 · ATENCION — no entró' end as resultado,
  md5(prosrc) as md5_cts, length(prosrc) as largo
from pg_proc where proname = 'fn_cts_trunca';
