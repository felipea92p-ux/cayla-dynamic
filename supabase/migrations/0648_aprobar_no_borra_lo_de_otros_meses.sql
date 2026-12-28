-- ============================================================================
-- 0648 — Aprobar una disponibilidad no borra lo aprobado para otros meses
-- ============================================================================
--
-- QUÉ PROMETE
--   Al aprobar (o registrar) la disponibilidad de alguien, solo dejan de valer
--   las aprobadas con las que SE CRUZA. Una que empieza después de que termina
--   la nueva sigue en pie. Y una que ya venció no se puede aprobar.
--
-- POR QUÉ HACE FALTA
--   fn_disponibilidad_aprobar_interno (0584) marcaba «reemplazada» toda aprobada
--   que empezara el mismo día o después de la nueva, sin mirar cuándo termina la
--   nueva. El caso real de fin de mes: tiene aprobado enero, y pide un cambio
--   solo para lo que queda de diciembre (del 27 al 31). Al aprobárselo, enero
--   desaparecía: volvía a figurar que puede cualquier día y hora, y la sugerencia
--   de turnos la ponía en sus horas de clase sin que nadie lo notara. Con una
--   disponibilidad por mes (ADR 0011) eso deja de ser raro.
--
--   Lo de la vencida: el 2026-12-27 dos de las once que esperaban respuesta en
--   Tienda TRU ya habían terminado. Aprobarlas no cambia ningún turno, y a una
--   de ellas le cortaba hacia atrás la aprobada que sí rige.
--
-- QUÉ ASUME
--   · Que quien llama ya comprobó el permiso y tiene el candado de la persona:
--     fn_disponibilidad_resolver, _enviar y _registrar (0584, 0589).
--   · vigente_hasta vacía = sin fecha de fin.
--
-- DECIDÍ
--   · Que el límite sea el cruce de las dos vigencias, que es exactamente lo que
--     prohíbe el EXCLUDE disponibilidad_sin_cruces: se reemplaza lo que la base
--     no dejaría convivir, y nada más.
--   · Que la vencida se rechace aquí y no solo en la pantalla: el mensaje dice
--     qué hacer (pedirle la de ahora). «Conversar» sigue disponible para ellas.
--
-- DESCARTÉ
--   · Que la que rige se parta en dos y vuelva al terminar la temporal: obligaría
--     a crear una fila que nadie mandó ni aprobó. Sigue como se decidió en la
--     0584: lo de después del fin de la nueva NO revive, y la pantalla lo dice.
--   · Reemplazar solo el pedazo que se cruza de una que empieza DENTRO de la
--     nueva: movería su fecha de inicio, y dejaría de decir lo que ella mandó.
--
-- ESTADOS QUE NUNCA DEBEN EXISTIR (y quién lo impide)
--   · Dos aprobadas de la misma persona que se cruzan → el EXCLUDE de la 0584,
--     que sigue igual. Si esta función se equivocara, la aprobación falla entera.
--
-- SE ROMPE SI
--   · Alguien aprueba con un UPDATE directo: nadie tiene ese privilegio (0584).
--
-- NO TOCA
--   Ninguna fila. No cambia turnos, horas, jornadas ni pago, ni ninguna
--   disponibilidad ya aprobada: solo lo que pase desde la próxima aprobación.
--
-- md5 de partida (PRODUCCIÓN, 2026-12-27): 09601ed4cc137dfdb97e68358008823f, 914 caracteres.
--   Igual al de la 0584 del repositorio, que es la única versión.
--
-- CÓMO SE REVIERTE
--   Volver a pegar fn_disponibilidad_aprobar_interno de la 0584 (líneas 484–511) y
--   delete from migraciones_aplicadas where numero = 648;
--
-- CÓMO SE COMPRUEBA
--   La consulta del final devuelve una fila con todo en true y
--   «648 · aprobar_no_borra_lo_de_otros_meses».
-- ============================================================================

create or replace function fn_disponibilidad_aprobar_interno(p_id uuid, p_quien uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_d disponibilidades%rowtype;
begin
  select * into v_d from disponibilidades where id = p_id for update;

  -- CAMBIO 0648: aprobar una vencida no cambia ningún turno y cortaba hacia atrás la que sí rige.
  if v_d.vigente_hasta < fn_hoy_lima() then
    raise exception 'Esa disponibilidad ya venció el %. Aprobarla no cambia ningún turno: pídele que mande la de ahora.',
      to_char(v_d.vigente_hasta, 'DD/MM/YYYY');
  end if;

  -- Las aprobadas que se cruzan con la nueva: las que empiezan el mismo día o
  -- después quedan reemplazadas; las que empezaron antes se recortan al día
  -- anterior. Lo de después del fin de la nueva NO revive (ver la 0584).
  -- CAMBIO 0648: «se cruzan» mira también cuándo TERMINA la nueva. Una que
  -- empieza después de ese día no se toca.
  update disponibilidades set estado = 'reemplazada'
   where persona_id = v_d.persona_id and estado = 'aprobada' and id <> p_id
     and vigente_desde >= v_d.vigente_desde
     and (v_d.vigente_hasta is null or vigente_desde <= v_d.vigente_hasta);

  update disponibilidades set vigente_hasta = v_d.vigente_desde - 1
   where persona_id = v_d.persona_id and estado = 'aprobada' and id <> p_id
     and vigente_desde < v_d.vigente_desde
     and (vigente_hasta is null or vigente_hasta >= v_d.vigente_desde);

  update disponibilidades
     set estado = 'aprobada', resuelta_por = p_quien, resuelta_at = now()
   where id = p_id;
end;
$$;

revoke all on function fn_disponibilidad_aprobar_interno(uuid, uuid) from public, anon, authenticated;

insert into migraciones_aplicadas (numero, nombre) values (648, 'aprobar_no_borra_lo_de_otros_meses')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

select
  (select count(*) = 1 from pg_proc where proname = 'fn_disponibilidad_aprobar_interno')                    as una_sola_version,
  (select prosrc like '%vigente_desde <= v_d.vigente_hasta%' from pg_proc where proname = 'fn_disponibilidad_aprobar_interno') as solo_lo_que_se_cruza,
  (select prosrc like '%ya venció%' from pg_proc where proname = 'fn_disponibilidad_aprobar_interno')       as no_aprueba_vencidas,
  not has_function_privilege('authenticated', 'fn_disponibilidad_aprobar_interno(uuid,uuid)', 'EXECUTE')    as nadie_la_llama_directo,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 648)                          as registro;
