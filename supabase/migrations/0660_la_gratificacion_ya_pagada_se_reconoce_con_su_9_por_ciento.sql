-- ============================================================================
-- 0660 — La gratificación ya pagada se reconoce con su 9 %.
-- ============================================================================
--
-- QUÉ PROMETE
--   Que la liquidación de quien cesa después de cobrar su gratificación no le
--   vuelva a pagar el 9 % (Ley 30334) que ya se le transfirió, ni le descuente
--   por su cuenta lo que recibió por encima de lo que le tocaba.
--
-- EL DEFECTO
--   `fn_grati_trunca` (0163) calcula lo devengado CON el 9 % y le resta la fila
--   del libro `desembolsos_beneficios`, que se anota SIN él (el 9 % queda en la
--   nota). Comparaba un número con 9 % contra uno sin 9 %: el sistema creía que
--   ese 9 % nunca se había pagado. `fn_provisiones` sí lo cuenta (0372), así
--   que las dos pantallas decían cosas distintas de la misma persona. La 0289
--   ya lo había dejado anotado como pendiente.
--
--   MEDIDO EN PRODUCCIÓN EL 2026-12-31: 17 depósitos de gratificación en el
--   libro, y en los 17 el 9 % de la nota es monto × 0.09 al céntimo. De las 55
--   liquidaciones ya registradas, NINGUNA restó un depósito del libro: el
--   defecto no llegó a costar nada. Los primeros cuatro casos son los ceses del
--   31/12/2026.
--
-- QUÉ CAMBIA (solo para quien cobró una gratificación EN SU FECHA, por el libro)
--   1 · Un depósito hecho en su fecha —desde el 1 de julio o el 1 de diciembre,
--       y a más tardar el día del cese— se resta con su 9 %.
--   2 · Si con eso ya se pagó de más, la línea queda en 0 y el exceso viaja
--       aparte, en `pagado_de_mas`. Antes salía negativo y bajaba el total.
--   3 · Cada semestre se resuelve solo. Quien cese en febrero tiene dos
--       semestres en la cuenta —el que cobró en diciembre y el que empieza—, y
--       lo cobrado de más en uno no se come lo que se le debe del otro.
--   4 · El semestre ya pagado en su fecha se mide con el sueldo de SU fecha (30
--       de junio o 30 de noviembre), no con el del mes anterior al cese. Si no,
--       un aumento de enero haría aparecer una «diferencia» de la gratificación
--       de diciembre, que se pagó bien.
--
--   El punto 2 modifica, solo para la gratificación pagada en su fecha, la
--   decisión 3 de la 0163 («el negativo SE MUESTRA»). Se sigue mostrando, pero
--   no se descuenta solo: recuperarlo de la liquidación necesita la autorización
--   escrita de la persona, y esa decisión no es de una función.
--
-- QUÉ NO CAMBIA
--   · Quien no cobró una gratificación en su fecha: la respuesta es la de la
--     0163, clave por clave. Por eso ninguna liquidación ya registrada se mueve.
--   · Lo pagado A CUENTA (antes de la fecha de pago, 0343, o después del cese)
--     se resta tal como está anotado, sin sumarle el 9 %: el adelanto del caso
--     de la 0343 llevaba el 9 % adentro. Si es lo único que hay, conserva su
--     signo; si además hubo una gratificación en su fecha, rige el punto 2.
--   · `fn_grati_trunca_bruta`, `fn_cts_trunca` y `fn_liquidacion` no se tocan.
--
-- QUÉ ASUME
--   · Que con la gratificación de julio o diciembre anotada en el libro salió
--     también su 9 %. Es lo que ya asume `fn_provisiones`. SE ROMPE SI alguien
--     transfiere la gratificación sin el 9 % y la anota igual: la liquidación lo
--     daría por pagado.
--   · La tasa es el 0.09 que usa `fn_grati_trunca_bruta`, a propósito la misma:
--     si un día cambia, se cambian juntas.
--   · Versión de partida: 0163. md5 PEDIDO A PRODUCCIÓN el 2026-12-31:
--     fc8bdd9c80e9304137ee19baa21c83ff (1 893 caracteres, sin \r).
--
-- LÍMITES QUE QUEDAN, DICHOS
--   · Si en su fecha se depositó MENOS que la media remuneración, la diferencia
--     sigue saliendo a favor de la persona, y esta cuenta no descuenta los días
--     sin goce. Ya era así; conviene revisarla antes de pagarla.
--   · Un anticipo de la liquidación pagado EL MISMO DÍA del cese, en julio o
--     diciembre, no se distingue de la gratificación de ley: se le suma el 9 %.
--   · El punto 4 mira el sueldo, no la asignación familiar: esa se lee de hoy.
--   · Reingreso en el mismo semestre: el libro no dice a qué etapa pertenece cada
--     pago. Ya era así.
--
-- CÓMO SE REVIERTE
--   Volver a pegar `fn_grati_trunca` desde la 0163. No toca datos ni esquema.
-- ============================================================================

create or replace function fn_grati_trunca(p_persona_id uuid, p_fecha_cese date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_r    jsonb;
  v_sem  text;
  v_anio int;
  -- CAMBIO 0660
  c_be          constant numeric := 0.09;   -- la misma de fn_grati_trunca_bruta
  v_ingreso     date;
  v_ini         date;
  v_pago_ini    date;
  v_ventana     text;
  v_en_fecha    numeric;
  v_adelanto    numeric;
  v_hay         boolean := false;
  v_rc          jsonb;
  v_base        numeric;
  v_meses       int;
  v_gt          numeric;
  v_dev_sem     numeric;
  v_ya_sem      numeric;
  v_be_sem      numeric;
  v_neto        numeric;
  v_dev         numeric := 0;
  v_ya          numeric := 0;
  v_ya_be       numeric := 0;
  v_de_mas      numeric := 0;
  v_monto       numeric := 0;
begin
  -- El guard va TAMBIÉN acá, aunque la función base lo tenga. Lo exige la prueba
  -- 108, y con razón: delegar el guard a una función interna es exactamente cómo
  -- se pierde: el día que alguien reescriba el envoltorio, o llame a la base por
  -- otro camino, el permiso desaparece sin que nada avise. La regla del repo es
  -- que el guard vive DENTRO de cada función que entrega montos, no cerca.
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo un administrador o líder puede ver la liquidación de una persona.';
  end if;

  v_r := fn_grati_trunca_bruta(p_persona_id, p_fecha_cese);
  if coalesce((v_r->>'aplica')::boolean, false) is not true then
    return v_r;
  end if;

  select p.fecha_ingreso into v_ingreso from personas p where p.id = p_persona_id;

  -- ⇩⇩⇩ CAMBIO 0163 ⇩⇩⇩ Restar lo depositado FUERA de la planilla.
  -- La función base ya descarta los semestres cobrados por planilla —así detectó
  -- la grati de Chiara, S/706,54— pero un pago por transferencia no pasa por
  -- ahí. Se recorre cada semestre que quedó por pagar y se le resta su depósito.
  -- El texto de cada semestre es 'MM/YYYY' con el mes de INICIO: '01/2026' es el
  -- primer semestre y '07/2026' el segundo. Comprobado leyendo el `to_char` de la
  -- función base, no supuesto — cruzar los nombres descuenta el depósito ajeno.
  for v_sem in
    select jsonb_array_elements_text(coalesce(v_r->'semestres_no_cobrados', '[]'::jsonb))
  loop
    v_anio := split_part(v_sem, '/', 2)::int;

    -- ⇩⇩⇩ CAMBIO 0660 ⇩⇩⇩ Cada semestre se resuelve solo.
    if split_part(v_sem, '/', 1) = '01' then
      v_ini := make_date(v_anio, 1, 1);  v_pago_ini := make_date(v_anio, 7, 1);   v_ventana := 'grati_s1';
    else
      v_ini := make_date(v_anio, 7, 1);  v_pago_ini := make_date(v_anio, 12, 1);  v_ventana := 'grati_s2';
    end if;

    -- Pagada en su fecha, o a cuenta. No es lo mismo: la primera es la
    -- gratificación de ley y salió con su 9 %; lo demás se resta como está. Lo
    -- pagado DESPUÉS del cese es un anticipo de la liquidación, aunque caiga en
    -- julio o diciembre: no lleva otro 9 %.
    select coalesce(sum(d.monto) filter (where d.fecha_pago >= v_pago_ini and d.fecha_pago <= p_fecha_cese), 0),
           coalesce(sum(d.monto) filter (where d.fecha_pago <  v_pago_ini or  d.fecha_pago >  p_fecha_cese), 0)
      into v_en_fecha, v_adelanto
      from desembolsos_beneficios d
     where d.persona_id = p_persona_id and d.ventana = v_ventana and d.anio = v_anio;

    v_hay := v_hay or v_en_fecha > 0;

    -- El sueldo con que se mide: el de la función base (mes anterior al cese),
    -- salvo que el semestre ya se haya pagado en su fecha. Ahí manda el de esa
    -- fecha: 30 de junio o 30 de noviembre, el día previo al mes de pago. Quien
    -- entró después de ese día se mide con el sueldo con que entró.
    v_base := (v_r->'remuneracion_computable'->>'total')::numeric;
    if v_en_fecha > 0 and greatest(v_pago_ini - 1, v_ingreso) < p_fecha_cese then
      v_rc := fn_remuneracion_computable(p_persona_id, greatest(v_pago_ini - 1, v_ingreso));
      if not (v_rc ? 'error') then v_base := (v_rc->>'total')::numeric; end if;
    end if;

    select meses into v_meses
      from fn_meses_y_dias(greatest(v_ini, v_ingreso),
                           least(p_fecha_cese, (v_ini + interval '6 months' - interval '1 day')::date));

    v_gt      := round((v_base / 2.0) / 6.0 * v_meses, 2);
    v_dev_sem := v_gt + round(v_gt * c_be, 2);
    v_be_sem  := round(v_en_fecha * c_be, 2);
    v_ya_sem  := v_en_fecha + v_be_sem + v_adelanto;
    v_neto    := v_dev_sem - v_ya_sem;

    -- Lo cobrado de más en la gratificación de ley se dice, no se descuenta.
    if v_en_fecha > 0 and v_neto < 0 then
      v_de_mas := v_de_mas - v_neto;
      v_neto   := 0;
    end if;

    v_dev   := v_dev + v_dev_sem;
    v_ya    := v_ya + v_ya_sem;
    v_ya_be := v_ya_be + v_be_sem;
    v_monto := v_monto + v_neto;
  end loop;

  -- Sin ninguna gratificación pagada en su fecha, la respuesta es la de la
  -- 0163, clave por clave: nadie más cambia, ni por un redondeo.
  if not v_hay then
    return v_r
         || jsonb_build_object(
              'devengado',     (v_r->>'monto')::numeric,
              'ya_depositado', v_ya,
              'monto',         round((v_r->>'monto')::numeric - v_ya, 2));
  end if;

  -- Siempre se cumple: monto = devengado − ya_depositado + pagado_de_mas.
  return v_r
       || jsonb_build_object(
            'devengado',         round(v_dev, 2),
            'ya_depositado',     round(v_ya, 2),
            'ya_depositado_9pct', round(v_ya_be, 2),
            'pagado_de_mas',     round(v_de_mas, 2),
            'monto',             round(v_monto, 2));
end;
$$;

insert into migraciones_aplicadas (numero, nombre)
values (660, 'la_gratificacion_ya_pagada_se_reconoce_con_su_9_por_ciento')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

-- ── COMPROBACIÓN ─────────────────────────────────────────────────────────
select
  case when position('CAMBIO 0660' in prosrc) > 0
       then '0660 · OK' else '0660 · ATENCION — no entró' end as resultado,
  md5(prosrc) as md5_grati, length(prosrc) as largo
from pg_proc where proname = 'fn_grati_trunca';
