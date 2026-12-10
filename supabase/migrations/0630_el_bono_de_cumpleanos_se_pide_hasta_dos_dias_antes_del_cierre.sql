-- ============================================================================
-- 0630 — El bono de cumpleaños deja de depender del tablero de rutas, y se pide
--        hasta dos días antes del cierre de la planilla de su mes
-- ============================================================================
--
-- POR QUÉ EXISTE
--
--   El 2026-12-07, cuatro integrantes de planilla que cumplen en diciembre no
--   podían pedir su bono: Info les decía «¡Feliz cumpleaños!» sin botón, firmar
--   fallaba con «Este año no te corresponde», y DO no las veía en «Cargos de
--   cumpleaños». Ningún PR lo quitó. Es una cadena de dos piezas viejas:
--
--     · 0162 (5-ago): `fn_documentos_tablero` deja fuera a quien termina
--       contrato este mes o antes. Se pensó para la declaración de RUTA (no
--       perseguirle el papel a quien se va). El bono vivía en la misma fila y
--       heredó el filtro sin que nadie lo decidiera.
--     · 0478 (16-sep): `fn_mi_bono_cumpleanos` deja de calcular por su cuenta y
--       lee SU FILA del tablero. Sin fila, contesta `no_aplica`.
--
--   En tienda el plazo fijo es la norma y los contratos que vencen el 31/12 caen
--   todos en diciembre: por eso se notó ahora. Venía pasando desde septiembre.
--   La especificación completa, con las 18 decisiones del 2026-12-07, está en
--   docs/bono-cumpleanos.md.
--
-- QUÉ PROMETE
--
--   1. UNA función contesta «qué pasa con el bono de esta persona este año»:
--      `fn_bono_cumpleanos_de(persona, año)`. No pasa por el tablero de rutas.
--      La leen Info (`fn_mi_bono_cumpleanos`), la firma
--      (`fn_confirmar_mi_bono_cumpleanos`), las columnas `bono_*` del tablero y
--      la lista nueva de DO (`fn_bonos_cumpleanos_del_anio`). El filtro de la
--      0162 se queda donde nació: en la ruta.
--   2. REGLA 2 — la fecha de fin de contrato no entra. Le toca a quien estuvo
--      activa algún día de su mes de cumpleaños (más la regla de la 0520:
--      planilla o practicante, nunca preselección ni contrato de menos de 7
--      días). «Si su contrato acaba este mes pero su cumpleaños es este mes
--      entonces le corresponde» (Felipe, 2026-12-07). Firma mientras sigue
--      activa; si cesa sin firmar, queda «no lo pidió».
--   3. REGLA 3 — se pide desde el día 1 de su mes hasta DOS DÍAS ANTES del
--      cierre del periodo de planilla que cierra en su mes: «Tienen todo el
--      tiempo desde el primer día del mes hasta 2 días antes de la fecha de
--      término del pago/ciclo». El cierre se LEE de `periodos_planilla`
--      (`fn_bono_cumpleanos_plazo`), no se asume el 28: el periodo de
--      diciembre de 2026 cierra el 31, así que su corte es el 29. Si el periodo
--      de su mes todavía no existe, o cierra el 1 o el 2, el plazo llega hasta
--      fin de mes: la duda se resuelve a favor de ella, nunca sin plazo.
--   4. Pasado el corte sin firmar, el estado es `no_pidio` y ya no se puede
--      firmar. Reemplaza a `vencido`, que dejaba pedirlo cualquier día del resto
--      del año. Rige desde que se pega esta migración (regla 5).
--   5. REGLA 17 — quien firma por CAYLA (`firmante_empresa`) también lo recibe.
--      Lo excluía el mismo filtro del tablero, y nadie lo había decidido.
--
-- QUÉ NO CAMBIA, A PROPÓSITO
--
--   · `fn_persona_le_corresponde_bono` (0520): quién puede recibirlo por vínculo
--     y duración del contrato. Se sigue leyendo, igual.
--   · `fn_documento_registrar`: el cargo en papel de DO no tiene plazo (es un
--     acto de DO, no un pedido de ella).
--   · El periodo al que entra la línea de boleta (0479): «el último periodo que
--     ya empezó». Con el corte nuevo, firmar dentro del plazo cae siempre en el
--     periodo que cierra en su mes, que es donde lo pone el historial (regla 9).
--   · Las filas del tablero: quien termina contrato este mes sigue fuera de la
--     pestaña de rutas. Solo sus columnas `bono_*` cambian de fuente.
--
-- DECIDÍ:     una función única que no lee el tablero, más una lista propia
--             para la pestaña de DO.
-- DESCARTÉ:   quitar el filtro de fin de contrato del `where` del tablero. La
--             pestaña de rutas volvería a pedirle la declaración a quien se va
--             este mes —lo que se decidió evitar el 5-ago— y seguiría habiendo
--             dos papeles con reglas distintas dentro de una misma fila, que es
--             el defecto de fondo.
-- SE ROMPE SI: (a) una pantalla del bono vuelve a leer `fn_documentos_tablero`
--             en vez de esta función: lo vigila la prueba 515. (b) DO elimina
--             el periodo de un mes y lo vuelve a crear con otro cierre mientras
--             el plazo corre: la fecha que Info ya le mostró se mueve, y nada
--             avisa. (c) alguien repega la 0520 o la 0521: revertirían Info, la
--             firma y el tablero a la regla vieja.
--
-- CONCURRENCIA
--
--   Nada nuevo. Dos firmas a la vez las frena el índice único
--   `idx_documentos_bono_uno_por_anio` (0157). El corte se evalúa con
--   `fn_hoy_lima()` dentro de la misma transacción que firma: quien aprieta a
--   las 23:59:59 del día del corte firma ese día o no firma, nunca a medias.
--
-- MD5 DE PARTIDA — medidos en PRODUCCIÓN el 2026-12-07 (coinciden con el
-- repositorio, sin retornos de carro):
--
--   fn_mi_bono_cumpleanos            0520 · 4726 · d35c7d7575e272a71bb9081270919465
--                                           sin comentarios 2a750e275e2de147d3f85ea65041975b
--   fn_confirmar_mi_bono_cumpleanos  0521 · 5236 · b7a826e936a2f7a3772c16694656e9e6
--                                           sin comentarios e796c2b32398dae48a1a72f5f9a70707
--   fn_documentos_tablero            0520 · 4451 · 0c5b9c5d916900cf4f5eb5490b984abf
--                                           sin comentarios 5bf9991d7a2c6a467fb2411a2577c451
--
--   Y las tres funciones nuevas no tienen que existir con OTRA firma: dos
--   funciones con el mismo nombre y argumentos por defecto rompieron el aviso de
--   vacaciones en producción el 2026-08-25 (0297/0299).
--
-- CÓMO SE REVIERTE
--
--   1. Volver a pegar, de la 0520, `fn_documentos_tablero` (create or replace).
--   2. `drop function fn_mi_bono_cumpleanos();` y pegar la de la 0520 (cambia
--      la forma de lo que devuelve: sin el drop, Postgres no deja).
--   3. Pegar `fn_confirmar_mi_bono_cumpleanos` de la 0521.
--   4. drop function if exists fn_bonos_cumpleanos_del_anio(integer);
--      drop function if exists fn_bono_cumpleanos_de(uuid, integer);
--      drop function if exists fn_bono_cumpleanos_plazo(integer, integer);
--   Las constancias firmadas mientras rigió no se tocan: son plata que se pagó
--   o se debe.
--
-- Idempotente: se puede pegar dos veces (la segunda, el freno se salta solo).
-- ============================================================================


-- ── 0 · EL FRENO ────────────────────────────────────────────────────────────
do $freno$
declare
  v_fn    text;
  v_tal   text;
  v_sin   text;
  v_falla text := '';
begin
  if exists (select 1 from migraciones_aplicadas
              where numero = 630
                and nombre = 'el_bono_de_cumpleanos_se_pide_hasta_dos_dias_antes_del_cierre') then
    raise notice '0630 ya estaba aplicada: no se comprueban los md5 de partida.';
    return;
  end if;
  if not exists (select 1 from migraciones_aplicadas where numero = 521) then
    raise exception 'FALTA LA 0521. Esta migración parte de su firma del bono; pégala antes.';
  end if;

  for v_fn, v_tal, v_sin in
    select * from (values
      ('fn_mi_bono_cumpleanos',           'd35c7d7575e272a71bb9081270919465', '2a750e275e2de147d3f85ea65041975b'),   -- 0520
      ('fn_confirmar_mi_bono_cumpleanos', 'b7a826e936a2f7a3772c16694656e9e6', 'e796c2b32398dae48a1a72f5f9a70707'),   -- 0521
      ('fn_documentos_tablero',           '0c5b9c5d916900cf4f5eb5490b984abf', '5bf9991d7a2c6a467fb2411a2577c451')    -- 0520
    ) as t(fn, tal_cual, sin_comentarios)
  loop
    if not exists (
      select 1
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
             lateral (values (p.prosrc), (replace(p.prosrc, chr(13), ''))) as v(src)
       where n.nspname = 'public' and p.proname = v_fn
         and (md5(v.src) = v_tal
              or md5(array_to_string(array(
                   select regexp_replace(l, '[[:space:]]*--.*$', '')
                   from unnest(string_to_array(v.src, chr(10))) as l
                   where btrim(l) not like '--%'
                 ), chr(10))) = v_sin))
    then
      v_falla := v_falla || '  · ' || v_fn || chr(10);
    end if;
  end loop;

  -- Una función nueva con el mismo nombre y OTRA firma sería una sobrecarga.
  for v_fn in
    select p.oid::regprocedure::text
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and ((p.proname = 'fn_bono_cumpleanos_plazo'
             and pg_get_function_identity_arguments(p.oid) <> 'p_anio integer, p_mes integer')
         or (p.proname = 'fn_bono_cumpleanos_de'
             and pg_get_function_identity_arguments(p.oid) <> 'p_persona_id uuid, p_anio integer')
         or (p.proname = 'fn_bonos_cumpleanos_del_anio'
             and pg_get_function_identity_arguments(p.oid) <> 'p_anio integer'))
  loop
    v_falla := v_falla || '  · ya existe ' || v_fn || ' con otra firma' || chr(10);
  end loop;

  if v_falla <> '' then
    raise exception E'PARA. Producción no tiene el estado del que parte esta migración:\n%\nPegarla revertiría en silencio lo que haya entre medias. Corre ./scripts/donde-vive.sh sobre cada una y reconstrúyela desde la versión de producción. (Nada se ha modificado: esto abortó antes de tocar nada.)', v_falla;
  end if;
end
$freno$;


-- ── A · El último día para pedirlo, mes por mes ─────────────────────────────
-- No depende de la persona: el corte de diciembre es el mismo para todas. Por
-- eso es una función aparte, que también va a leer el aviso a DO «7 días antes
-- del corte» (entrega 3 de docs/bono-cumpleanos.md).
create or replace function fn_bono_cumpleanos_plazo(p_anio integer, p_mes integer)
returns date
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  -- REGLA 3 (2026-12-07): «hasta 2 días antes de la fecha de término del
  -- pago/ciclo». Es un número de plata —moverlo cambia quién cobra— y la clase
  -- plata del catálogo de parámetros todavía no se puede editar (0552): por eso
  -- vive aquí, con nombre, y no en `configuracion`. Si cambia, cambia también
  -- el párrafo «Cómo se recibe» de la política salarial, en el mismo PR.
  c_dias_antes_del_cierre constant integer := 2;
  v_ini   date;
  v_fin   date;
  v_corte date;
begin
  if p_anio is null or p_mes is null or p_mes not between 1 and 12 then
    return null;
  end if;
  v_ini := make_date(p_anio, p_mes, 1);
  v_fin := (v_ini + interval '1 month - 1 day')::date;

  -- El periodo que cierra en su mes. La base ya deja uno solo por mes de cierre
  -- (`fn_crear_periodo`, 0183); el orden es por si algún día hubiera dos, y elige
  -- el que más plazo da.
  select pp.fecha_fin - c_dias_antes_del_cierre into v_corte
    from periodos_planilla pp
   where pp.fecha_fin between v_ini and v_fin
   order by pp.fecha_fin desc, pp.id desc
   limit 1;

  -- Sin periodo creado todavía, o con un cierre el 1 o el 2 (el corte caería en
  -- el mes anterior): hasta fin de mes. Nunca sin plazo.
  if v_corte is null or v_corte < v_ini then
    return v_fin;
  end if;
  return v_corte;
end;
$$;

comment on function fn_bono_cumpleanos_plazo(integer, integer) is
  'Último día para pedir el bono de cumpleaños de quien cumple en ese mes (0630, regla 3 '
  'de docs/bono-cumpleanos.md): dos días antes del cierre del periodo de planilla que '
  'cierra en ese mes; sin periodo, o con cierre el 1 o el 2, el último día del mes.';

revoke all on function fn_bono_cumpleanos_plazo(integer, integer) from public, anon, authenticated;


-- ── B · UNA sola respuesta: qué pasa con el bono de esta persona este año ───
create or replace function fn_bono_cumpleanos_de(p_persona_id uuid, p_anio integer)
returns table (
  estado        text,     -- no_aplica · sin_fecha · proximo · este_mes · no_pidio · pedido · en_boleta · entregado
  mes           integer,  -- mes de su cumpleaños (null si falta la fecha)
  plazo_hasta   date,     -- último día para pedirlo ese año (null si falta la fecha)
  monto         numeric,  -- el de la constancia si la hay; si no, el vigente hoy
  documento_id  uuid,
  firmado_el    date,     -- fecha de la constancia, por el camino que sea
  entregado_el  date,     -- transferencia confirmada o cargo en papel
  via           text,     -- boleta · transferencia · papel (null sin constancia)
  periodo_fin   date      -- cierre del periodo cuya boleta lo lleva
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_hoy    date := fn_hoy_lima();
  v_p      personas%rowtype;
  v_mes    integer;
  v_ini    date;
  v_plazo  date;
  v_desde  date;
  v_doc    documentos_firmados%rowtype;
  v_fin    date;
  v_pagado boolean;
begin
  select * into v_p from personas where id = p_persona_id;
  if not found or p_anio is null then
    return;
  end if;

  select extract(month from d.fecha_nacimiento)::int into v_mes
    from datos_personales d
   where d.persona_id = p_persona_id and d.fecha_nacimiento is not null;
  v_plazo := fn_bono_cumpleanos_plazo(p_anio, v_mes);

  -- 1 · Si hay constancia de ese año, manda ella: lo que se firmó no se
  --     recalcula con la regla de hoy. Mismo desempate que el tablero (0387) y
  --     el índice único (0157) deja una sola vigente por año.
  select d.* into v_doc
    from documentos_firmados d
   where d.persona_id = p_persona_id and d.tipo = 'bono' and d.anio = p_anio
     and d.anulado_at is null and not d.es_negativa
   order by d.fecha_firma desc, d.created_at desc, d.id desc
   limit 1;

  if found then
    if v_doc.movimiento_id is not null then
      select pp.fecha_fin, fn_fecha_en_periodo_pagado(pp.fecha_ini, v_doc.persona_id)
        into v_fin, v_pagado
        from movimientos_planilla m
        join periodos_planilla pp on pp.id = m.periodo_id
       where m.id = v_doc.movimiento_id;
    end if;

    -- Las mismas tres ramas que tenía `fn_mi_bono_cumpleanos` (0478/0479): lo
    -- firmó ella, DO no confirmó transferencia y su boleta no se pagó todavía.
    if v_doc.firma_persona_confirmada_at is not null
       and v_doc.entrega_confirmada_el is null
       and v_pagado is not true then
      if v_doc.movimiento_id is null then
        return query select 'pedido'::text, v_mes, v_plazo, v_doc.monto_declarado, v_doc.id,
                            v_doc.fecha_firma, null::date, 'transferencia'::text, null::date;
      else
        return query select 'en_boleta'::text, v_mes, v_plazo, v_doc.monto_declarado, v_doc.id,
                            v_doc.fecha_firma, null::date, 'boleta'::text, v_fin;
      end if;
    elsif v_doc.movimiento_id is not null then
      -- Pagado con la planilla: no hay día exacto, solo el periodo (0479).
      return query select 'entregado'::text, v_mes, v_plazo, v_doc.monto_declarado, v_doc.id,
                          v_doc.fecha_firma, null::date, 'boleta'::text, v_fin;
    else
      -- Transferencia confirmada por DO, o cargo en papel (su fecha_firma ya es
      -- la de entrega: la escribe quien recibe, el día que recibe).
      return query select 'entregado'::text, v_mes, v_plazo, v_doc.monto_declarado, v_doc.id,
                          v_doc.fecha_firma,
                          coalesce(v_doc.entrega_confirmada_el, v_doc.fecha_firma),
                          case when v_doc.firma_persona_confirmada_at is not null
                               then 'transferencia' else 'papel' end,
                          null::date;
    end if;
    return;
  end if;

  -- 2 · Sin constancia. Primero, a quién le toca (0520) — una cuenta de
  --     servicio (0491) no es una persona y no cumple años.
  if fn_persona_le_corresponde_bono(p_persona_id) is not true
     or coalesce(v_p.cuenta_de_servicio, false) then
    return query select 'no_aplica'::text, v_mes, v_plazo, null::numeric, null::uuid,
                        null::date, null::date, null::text, null::date;
    return;
  end if;

  if v_mes is null then
    return query select 'sin_fecha'::text, null::integer, null::date, fn_bono_monto_vigente(),
                        null::uuid, null::date, null::date, null::text, null::date;
    return;
  end if;

  v_ini := make_date(p_anio, v_mes, 1);

  -- Ni antes de que el bono existiera (0165, prueba 132) ni antes de que ella
  -- entrara (su cumpleaños de ese año ya había pasado).
  v_desde := coalesce(
    (select min(pl.vigente_desde) from parametros_laborales pl
      where pl.clave = 'bono_onomastico' and pl.valor > 0),
    '1900-01-01'::date);
  if v_ini < date_trunc('month', v_desde)::date
     or v_ini < date_trunc('month', v_p.fecha_ingreso)::date then
    return query select 'no_aplica'::text, v_mes, v_plazo, null::numeric, null::uuid,
                        null::date, null::date, null::text, null::date;
    return;
  end if;

  -- REGLA 2: lo que cuenta es si estuvo activa algún día de su mes. La fecha de
  -- fin de contrato NO entra: un contrato que vence el 31/12 no le quita el bono
  -- de diciembre, y uno vencido en el sistema mientras ella sigue trabajando
  -- tampoco (si siguió trabajando, su contrato ya es indeterminado: art. 77 a
  -- de la LPCL). Quien cesó antes de su mes, no; quien cesó dentro de él sin
  -- firmar, «no lo pidió» (el cese nunca es futuro: 0563).
  if v_p.estado <> 'activo' then
    return query select case when v_p.fecha_cese is not null and v_p.fecha_cese >= v_ini
                             then 'no_pidio' else 'no_aplica' end,
                        v_mes, v_plazo, null::numeric, null::uuid,
                        null::date, null::date, null::text, null::date;
    return;
  end if;

  -- REGLA 3: del día 1 de su mes hasta el corte. Pasado el corte sin firmar,
  -- ya no se puede: `no_pidio` reemplaza al `vencido` de la 0161.
  return query select case when v_hoy < v_ini    then 'proximo'
                           when v_hoy <= v_plazo then 'este_mes'
                           else                       'no_pidio' end,
                      v_mes, v_plazo, fn_bono_monto_vigente(), null::uuid,
                      null::date, null::date, null::text, null::date;
end;
$$;

comment on function fn_bono_cumpleanos_de(uuid, integer) is
  'El bono de cumpleaños de una persona en un año (0630): la ÚNICA respuesta. La leen '
  'fn_mi_bono_cumpleanos, fn_confirmar_mi_bono_cumpleanos, fn_documentos_tablero y '
  'fn_bonos_cumpleanos_del_anio. No lee el tablero de rutas. Reglas: docs/bono-cumpleanos.md.';

-- Recibe el id de cualquier persona: solo la llaman funciones del esquema.
revoke all on function fn_bono_cumpleanos_de(uuid, integer) from public, anon, authenticated;


-- ── C · Lo que ve ella en Info ──────────────────────────────────────────────
-- Devuelve una columna más (`plazo_hasta`), y Postgres no deja cambiar lo que
-- devuelve una función con `create or replace`: por eso el drop. Va dentro de la
-- misma transacción que el create, así que nadie ve un momento sin función.
drop function if exists fn_mi_bono_cumpleanos();

create function fn_mi_bono_cumpleanos()
returns table (
  estado         text,
  mes_cumpleanos integer,
  anio           integer,
  monto          numeric,
  documento_id   uuid,
  pedido_el      date,
  entregado_el   date,
  via            text,
  periodo_fin    date,
  plazo_hasta    date    -- CAMBIO 0630: el último día para pedirlo este año
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  -- CAMBIO 0630 (marcador): el año en curso se pregunta a fn_bono_cumpleanos_de;
  -- ya no lee su fila de fn_documentos_tablero.
  v_yo   uuid := fn_persona_actual_id();
  v_anio integer := extract(year from fn_hoy_lima())::int;
  v_mes  integer;
  v_doc  documentos_firmados%rowtype;
  v_fin  date;
begin
  if v_yo is null then
    return;
  end if;

  select extract(month from d.fecha_nacimiento)::int into v_mes
    from datos_personales d
   where d.persona_id = v_yo and d.fecha_nacimiento is not null;

  -- 1 · Un pedido sin pagar manda sobre todo lo demás, DE CUALQUIER AÑO: una
  --     deuda vieja no se tapa con una nueva (sin cambios desde la 0479).
  select d.* into v_doc
    from documentos_firmados d
   where d.persona_id = v_yo and d.tipo = 'bono'
     and d.anulado_at is null and not d.es_negativa
     and d.firma_persona_confirmada_at is not null
     and d.entrega_confirmada_el is null
     and not exists (
           select 1
             from movimientos_planilla m
             join periodos_planilla pp on pp.id = m.periodo_id
            where m.id = d.movimiento_id
              and fn_fecha_en_periodo_pagado(pp.fecha_ini, d.persona_id))
   order by d.anio desc, d.fecha_firma desc, d.created_at desc, d.id desc
   limit 1;
  if found then
    if v_doc.movimiento_id is null then
      return query select 'pedido'::text, v_mes, v_doc.anio, v_doc.monto_declarado,
                          v_doc.id, v_doc.fecha_firma, null::date, 'transferencia'::text, null::date,
                          null::date;
    else
      select pp.fecha_fin into v_fin
        from movimientos_planilla m
        join periodos_planilla pp on pp.id = m.periodo_id
       where m.id = v_doc.movimiento_id;
      return query select 'en_boleta'::text, v_mes, v_doc.anio, v_doc.monto_declarado,
                          v_doc.id, v_doc.fecha_firma, null::date, 'boleta'::text, v_fin,
                          null::date;
    end if;
    return;
  end if;

  -- 2 · ⇩⇩⇩ CAMBIO 0630 ⇩⇩⇩ El año en curso, de la función única. Antes leía su
  --     fila de `fn_documentos_tablero(true)`, y el tablero deja fuera a quien
  --     termina contrato este mes: Info le decía `no_aplica` a quien sí le tocaba.
  --     `pedido_el` es la fecha en que lo pidió desde el sistema; un cargo en
  --     papel no es un pedido, así que ahí va null (como desde la 0478).
  return query
    select b.estado, coalesce(b.mes, v_mes), v_anio, b.monto, b.documento_id,
           case when b.via = 'papel' then null else b.firmado_el end,
           b.entregado_el, b.via, b.periodo_fin, b.plazo_hasta
      from fn_bono_cumpleanos_de(v_yo, v_anio) b;
  -- ⇧⇧⇧ CAMBIO 0630 ⇧⇧⇧
end;
$$;

grant execute on function fn_mi_bono_cumpleanos() to authenticated;
revoke execute on function fn_mi_bono_cumpleanos() from public, anon;


-- ── D · La firma: solo dentro del plazo ─────────────────────────────────────
-- Cuerpo de la 0521; el único cambio es el bloque marcado CAMBIO 0630.
create or replace function fn_confirmar_mi_bono_cumpleanos()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo          uuid := fn_persona_actual_id();
  v_imagen      text;
  v_monto       numeric;
  v_anio        integer := extract(year from fn_hoy_lima())::int;
  v_id          uuid;
  v_ip          text;
  v_ua          text;
  v_estado      text;
  -- CAMBIO 0479 (marcador: la comprobación del bloque 0 reconoce esta versión)
  -- CAMBIO 0521 (marcador): ya no hay excepción para el practicante; la línea
  -- de boleta se crea para quien firma, sea de planilla o practicante.
  -- CAMBIO 0630 (marcador): solo se firma dentro del plazo de la regla 3.
  v_plazo       date;
  v_periodo     uuid;
  v_periodo_ini date;
  v_periodo_fin date;
  v_mov         uuid;
begin
  if v_yo is null then
    raise exception 'No se encontró tu persona.';
  end if;

  -- ⇩⇩⇩ CAMBIO 0630 ⇩⇩⇩ Firmar es pedir plata: desde el día 1 del mes de su
  -- cumpleaños hasta dos días antes del cierre de esa planilla. Antes (0478)
  -- también se podía «después, si se le pasó», cualquier día del resto del año.
  select b.estado, b.plazo_hasta into v_estado, v_plazo from fn_mi_bono_cumpleanos() b;

  if v_estado = 'pedido' then
    raise exception 'Ya pediste tu bono. Desarrollo Organizacional te avisa por aquí cuando lo transfiera.';
  elsif v_estado = 'en_boleta' then
    raise exception 'Tu bono ya está en tu boleta: se paga junto con tu planilla.';
  elsif v_estado = 'entregado' then
    raise exception 'Tu bono de cumpleaños de este año ya se entregó.';
  elsif v_estado = 'proximo' then
    raise exception 'Tu bono se pide desde el día 1 del mes de tu cumpleaños.';
  elsif v_estado = 'sin_fecha' then
    raise exception 'Falta tu fecha de nacimiento en tu ficha. Avisa a Desarrollo Organizacional.';
  elsif v_estado = 'no_pidio' then
    raise exception 'El plazo para pedir tu bono de este año cerró el %.',
      coalesce(to_char(v_plazo, 'DD/MM/YYYY'), 'último día de tu mes');
  elsif v_estado is distinct from 'este_mes' then
    raise exception 'Este año no te corresponde el bono de cumpleaños. Si crees que es un error, avisa a Desarrollo Organizacional.';
  end if;
  -- ⇧⇧⇧ CAMBIO 0630 ⇧⇧⇧

  select imagen into v_imagen from firmas_escaneadas where persona_id = v_yo;
  if v_imagen is null then
    raise exception 'Todavía no configuraste tu firma. Ve a la pestaña «Firma» antes de confirmar.';
  end if;

  v_monto := fn_bono_monto_vigente();

  -- ⇩ CAMBIO 0479 ⇩ `<= 0` además de null: la línea de boleta exige monto > 0,
  -- y un bono «apagado» con valor 0 no debe llegar hasta un error de check.
  if v_monto is null or v_monto <= 0 then
    raise exception 'No hay un monto de bono de onomástico vigente. Avisa a Desarrollo Organizacional antes de firmar.';
  end if;

  begin
    v_ip := nullif(split_part(
      coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json ->> 'x-forwarded-for',
      ',', 1), '');
    v_ua := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json ->> 'user-agent';
  exception when others then
    v_ip := null;
    v_ua := null;
  end;

  -- ⇩⇩⇩ CAMBIO 0479 ⇩⇩⇩ LA LÍNEA DE BOLETA.
  -- El último periodo que ya empezó: el que contiene hoy o, entre el 29 y el
  -- día en que DO crea el siguiente, el que se está por cerrar. `for share` lo
  -- pone en fila con `fn_periodo_pagado`, que toma `for update` sobre la misma
  -- fila: después de esperar, la pregunta de abajo ya ve el pago.
  --
  -- ⇩ CAMBIO 0521 ⇩ LA EXCEPCIÓN DEL PRACTICANTE SE QUITA. Entre la 0519 y la
  -- 0520 su bono nunca iba a la boleta: quedaba «pedido» y DO lo transfería
  -- uno por uno. Felipe lo revirtió el 2026-10-13 («no transferir a cada rato,
  -- sino pagar al fin del periodo»): el bono del practicante se paga con el
  -- periodo, igual que el de planilla. Se midió antes que no mueve nada que no
  -- deba (ver el encabezado de la 0521).
  select pp.id, pp.fecha_ini, pp.fecha_fin into v_periodo, v_periodo_ini, v_periodo_fin
    from periodos_planilla pp
   where pp.fecha_ini <= fn_hoy_lima()
   order by pp.fecha_ini desc
   limit 1
   for share;

  -- Periodo pagado para su grupo, o ninguno: no se escribe en la boleta. La
  -- firma vale igual y la constancia queda `pedido` (respaldo de la 0478).
  if v_periodo is not null and not fn_fecha_en_periodo_pagado(v_periodo_ini, v_yo) then
    insert into movimientos_planilla (periodo_id, persona_id, tipo, concepto, monto, creado_por)
    values (v_periodo, v_yo, 'bono', 'Asignación por cumpleaños', v_monto, v_yo)
    returning id into v_mov;
  end if;
  -- ⇧⇧⇧ CAMBIO 0479 ⇧⇧⇧

  insert into documentos_firmados (
    alcance, persona_id, tipo, fecha_firma, monto_declarado, anio,
    registrado_por, firma_persona, firma_persona_confirmada_at,
    firma_persona_ip, firma_persona_user_agent, movimiento_id
  ) values (
    'individual', v_yo, 'bono', fn_hoy_lima(), v_monto, v_anio,
    v_yo, v_imagen, now(), v_ip, v_ua, v_mov
  )
  returning id into v_id;

  insert into correcciones_auditoria
    (persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
  values
    (v_yo, 'documento_firmado', null, 'bono · firmado digitalmente el ' || fn_hoy_lima()::text, v_yo,
     'Firma digital de la constancia del bono de cumpleaños, reemplaza el escaneo físico.');

  if v_mov is not null then
    insert into correcciones_auditoria
      (persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
    values
      (v_yo, 'bono_en_boleta', null,
       'S/ ' || v_monto::text || ' · boleta del periodo que cierra el ' || v_periodo_fin::text, v_yo,
       'El bono de cumpleaños firmado desde el sistema entró a la boleta del periodo abierto (0479).');
  end if;

  return v_id;
end;
$$;

grant execute on function fn_confirmar_mi_bono_cumpleanos() to authenticated;
revoke execute on function fn_confirmar_mi_bono_cumpleanos() from public, anon;


-- ── E · El tablero: sus columnas del bono, de la función única ──────────────
-- Cuerpo de la 0520; cambian el bloque del bono y las dos uniones que solo él
-- usaba (CAMBIO 0630). Las FILAS no cambian: quien termina contrato este mes
-- sigue fuera, porque esta lista es la de la declaración de ruta (0162).
-- `bono_estado` conserva su vocabulario ('ok' = hay constancia vigente este
-- año), con `no_pidio` en el lugar de `vencido`. Desde la 0630 la pantalla de
-- DO ya no lo lee (usa fn_bonos_cumpleanos_del_anio); se mantiene para no
-- romper a quien lo lea, y dice lo mismo que la función única.
create or replace function fn_documentos_tablero(p_solo_mi_fila boolean default false)
returns table (
  persona_id uuid, persona text, sede text, fecha_ingreso date,
  ruta_id uuid, ruta_firmada_el date, ruta_monto numeric, ruta_negativa boolean,
  ruta_desfasada boolean, ruta_firma_persona_confirmada_at timestamptz,
  ruta_tarifa_vigente numeric,
  bono_id uuid, bono_anio integer, bono_firmada_el date, bono_mes integer, bono_estado text,
  estado text,
  ruta_por_renovar text   -- CAMBIO 0492
)
language sql
stable
security definer
set search_path = public
as $function$
  with hoy as (
    select fn_hoy_lima()                             as dia,
           extract(year  from fn_hoy_lima())::int    as anio,
           (date_trunc('month', fn_hoy_lima()) + interval '1 month - 1 day')::date
                                                     as fin_de_mes
  ),
  ruta as (
    select distinct on (d.persona_id)
           d.persona_id, d.id, d.fecha_firma, d.monto_declarado, d.es_negativa,
           d.firma_persona_confirmada_at,
           d.ruta_costo_pasaje   -- CAMBIO 0492
    from documentos_firmados d
    where d.tipo = 'ruta' and d.anulado_at is null
    order by d.persona_id, d.fecha_firma desc, d.created_at desc, d.id desc
  )
  select
    p.id,
    p.nombres || ' ' || p.apellidos,
    coalesce(s.codigo, '?'),
    p.fecha_ingreso,
    r.id, r.fecha_firma, r.monto_declarado, coalesce(r.es_negativa, false),
    (r.monto_declarado is not null
      and tar.valor is not null
      and r.monto_declarado <> tar.valor),
    r.firma_persona_confirmada_at,
    tar.valor,
    -- ⇩⇩⇩ CAMBIO 0630 ⇩⇩⇩ El bono lo dice fn_bono_cumpleanos_de, no este
    -- tablero: antes tenía su propia copia de la regla (0161/0165/0518).
    b.documento_id,
    case when b.documento_id is not null then hoy.anio end,
    b.firmado_el,
    b.mes,
    case when b.estado in ('pedido', 'en_boleta', 'entregado') then 'ok' else b.estado end,
    -- ⇧⇧⇧ CAMBIO 0630 ⇧⇧⇧
    case
      when r.id is null                    then 'sin_ruta'
      when coalesce(r.es_negativa, false)  then 'se_nego'
      else 'ok'
    end,
    -- ⇩⇩⇩ CAMBIO 0492 ⇩⇩⇩ El mismo criterio que usa el candado de la firma.
    fn_ruta_por_renovar(r.fecha_firma, r.firma_persona_confirmada_at,
                        r.ruta_costo_pasaje, r.es_negativa)
  from personas p
  cross join hoy
  left join sedes s on s.id = p.sede_base_id
  left join ruta r on r.persona_id = p.id
  left join lateral fn_bono_cumpleanos_de(p.id, hoy.anio) b on true   -- CAMBIO 0630
  left join lateral (
    select pl.valor
    from parametros_laborales pl
    where pl.clave = 'movilidad_diaria'
      and pl.vigente_desde <= hoy.dia
      and (pl.vigente_hasta is null or pl.vigente_hasta >= hoy.dia)
      and (pl.sede_codigo = s.codigo or pl.sede_codigo is null)
    order by (pl.sede_codigo is null), pl.vigente_desde desc
    limit 1
  ) tar on true
  where p.estado = 'activo'
    and not p.cuenta_de_servicio   -- CAMBIO 0491: una cuenta de servicio (estación de retail) no es una persona
    -- ⇩⇩⇩ CAMBIO 0424 ⇩⇩⇩ Antes: `and p.en_planilla`. Ver el encabezado de
    -- esta migración — es la línea que dejaba a Benjamin, Fernanda y Daniel
    -- fuera del tablero aunque ya pudieran cobrar movilidad desde la 0397.
    and fn_persona_le_corresponde_movilidad(p.id)
    and (p.id = fn_persona_actual_id()
         or (not coalesce(p_solo_mi_fila, false) and fn_es_admin_o_lider() is true))
    and p.id is distinct from (
      select (c.valor->>'persona_id')::uuid
      from configuracion c
      where c.clave = 'firmante_empresa'
    )
    -- La declaración de ruta no se le persigue a quien se va este mes (0162).
    -- Desde la 0630 esta línea ya no decide nada del bono.
    and (p.fecha_fin_contrato is null or p.fecha_fin_contrato > hoy.fin_de_mes)
  order by (r.id is not null), p.apellidos;
$function$;

grant execute on function fn_documentos_tablero(boolean) to authenticated;
revoke execute on function fn_documentos_tablero(boolean) from public, anon;


-- ── F · Lo que ve DO en «Cargos de cumpleaños» ──────────────────────────────
-- Una fila por persona activa, con el estado de la función única. Sin el
-- filtro de rutas: aquí aparece quien termina contrato este mes y quien firma
-- por CAYLA, porque a las dos les toca. La pantalla decide qué filas pinta.
-- Los mismos que ven el tablero (administración y DO); a nadie más le devuelve
-- nada.
create or replace function fn_bonos_cumpleanos_del_anio(p_anio integer default null)
returns table (
  persona_id        uuid,
  persona           text,
  sede              text,
  bono_mes          integer,
  bono_estado       text,
  bono_plazo_hasta  date,
  bono_id           uuid,
  bono_firmada_el   date,
  bono_monto        numeric,
  bono_via          text,
  bono_periodo_fin  date,
  bono_entregado_el date
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id,
         p.nombres || ' ' || p.apellidos,
         coalesce(s.codigo, '?'),
         b.mes, b.estado, b.plazo_hasta, b.documento_id, b.firmado_el,
         b.monto, b.via, b.periodo_fin, b.entregado_el
    from (select coalesce(p_anio, extract(year from fn_hoy_lima())::int) as anio) a
    cross join personas p
    left join sedes s on s.id = p.sede_base_id
    cross join lateral fn_bono_cumpleanos_de(p.id, a.anio) b
   where p.estado = 'activo'
     and not coalesce(p.cuenta_de_servicio, false)
     and fn_es_admin_o_lider() is true
   order by p.apellidos, p.nombres, p.id;
$$;

comment on function fn_bonos_cumpleanos_del_anio(integer) is
  'Cargos de cumpleaños de Documentación (0630): una fila por persona activa con el estado '
  'de su bono en ese año, de fn_bono_cumpleanos_de. Solo administración y DO.';

grant execute on function fn_bonos_cumpleanos_del_anio(integer) to authenticated;
revoke execute on function fn_bonos_cumpleanos_del_anio(integer) from public, anon;


insert into migraciones_aplicadas (numero, nombre)
values (630, 'el_bono_de_cumpleanos_se_pide_hasta_dos_dias_antes_del_cierre')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

-- ── Comprobación ─────────────────────────────────────────────────────────
-- `plazo_diciembre` tiene que decir el cierre de diciembre menos dos días
-- (2026: 29/12). Si dice el 31, el periodo de diciembre no existe.
select
  (select position('CAMBIO 0630' in prosrc) > 0 from pg_proc where proname = 'fn_mi_bono_cumpleanos')           as mi_bono_al_dia,
  (select position('CAMBIO 0630' in prosrc) > 0 from pg_proc where proname = 'fn_confirmar_mi_bono_cumpleanos') as firma_al_dia,
  (select position('CAMBIO 0630' in prosrc) > 0 from pg_proc where proname = 'fn_documentos_tablero')           as tablero_al_dia,
  (select count(*) from pg_proc where proname in ('fn_mi_bono_cumpleanos', 'fn_confirmar_mi_bono_cumpleanos',
     'fn_documentos_tablero', 'fn_bono_cumpleanos_de', 'fn_bono_cumpleanos_plazo',
     'fn_bonos_cumpleanos_del_anio')) = 6                                                                     as sin_sobrecargas,
  fn_bono_cumpleanos_plazo(extract(year from fn_hoy_lima())::int, 12)                                          as plazo_diciembre,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 630)                             as registro;
