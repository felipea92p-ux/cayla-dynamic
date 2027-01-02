-- ============================================================================
-- 0659 · Correcciones vuelve a poder preguntar si un día cuadra
-- ============================================================================
--
-- QUÉ PROMETE
--   Al abrir un día en Correcciones, la base vuelve a contestar si la secuencia de marcas es posible. Desaparece el aviso «No se pudo
--   consultar todo. Falta: si la secuencia de marcas es posible», y un día roto vuelve a decir qué le falta y a ofrecer el arreglo.
--
-- EL DEFECTO, y es de la 0658
--   La 0658 hizo que `fn_dia_incoherente` cuente por jornada con `fn_fecha_de_jornada` (0307). La primera corre con el permiso de quien
--   pregunta, a propósito: así cada quien solo ve las marcas que ya podía ver. Pero la segunda nunca tuvo permiso para `authenticated`,
--   porque hasta entonces solo la usaban funciones `security definer`. Desde el panel: «permission denied for function fn_fecha_de_jornada».
--   La prueba 542 no lo vio porque corre como dueña de la base, que sí puede. La 543 entra como entra la pantalla.
--
-- A QUÉ ALCANZÓ
--   Solo a esa pregunta de la pantalla. El terminal, la cola de Correcciones, guardar una corrección y el cierre de la planilla usan
--   `fn_dia_incoherente` desde funciones `security definer`, y ahí el permiso es el de la dueña.
--
-- POR QUÉ ASÍ
--   · Dar el permiso y no abrir nada: `fn_fecha_de_jornada` recibe una hora y una fecha y devuelve una fecha. No lee ninguna tabla.
--   · No se vuelve `security definer` a `fn_dia_incoherente`: contestaría por cualquier persona a cualquier cuenta.
--   · No se copia la expresión dentro de `fn_dia_incoherente`: la regla de a qué día pertenece una marca se dice una sola vez (0307).
--
-- QUÉ ASUME
--   La 0307 y la 0658. No toca datos ni reescribe ninguna función. Se puede repetir.
--
-- CÓMO SE REVIERTE
--   `revoke execute on function public.fn_fecha_de_jornada(timestamptz, date) from authenticated;` (y vuelve el aviso).
-- ============================================================================

grant execute on function public.fn_fecha_de_jornada(timestamptz, date) to authenticated;

insert into migraciones_aplicadas (numero, nombre) values (659, 'correcciones_puede_preguntar_si_el_dia_cuadra')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

-- Lo que se ve en el SQL Editor al terminar: los tres primeros en true.
select
  has_function_privilege('authenticated', 'public.fn_fecha_de_jornada(timestamptz, date)', 'EXECUTE')      as la_pantalla_puede_preguntar,
  not has_function_privilege('anon', 'public.fn_fecha_de_jornada(timestamptz, date)', 'EXECUTE')           as sin_sesion_sigue_cerrada,
  not (select prosecdef from pg_proc where oid = 'public.fn_dia_incoherente(uuid, date)'::regprocedure)    as cada_quien_ve_lo_suyo,
  (select numero || ', ' || nombre from migraciones_aplicadas where numero = 659)                          as registro;
