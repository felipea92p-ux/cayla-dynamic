-- ============================================================================
-- 0636 — El tiempo de servicios de los papeles de cese cuenta el último día
-- ============================================================================
--
-- QUÉ PROMETE
--   `fn_papeles_cese` devuelve el tiempo de servicios desde la fecha de ingreso
--   hasta la fecha de cese INCLUIDAS las dos. Quien ingresó el 1 de julio y
--   cesó el 31 de diciembre tiene «6 meses», no «5 meses y 30 días». Es lo que
--   se imprime en el certificado de trabajo y en la constancia de cese.
--
-- QUÉ ASUME
--   `fecha_cese` es el último día trabajado (0086), no el primero sin vínculo.
--   Md5 de partida, pedido a PRODUCCIÓN el 2026-12-17:
--   effc43d8796602bc0c925ce525d56a18 (1420 caracteres), igual a la 0400.
--
-- POR QUÉ ASÍ
--   Sumar un día a la fecha final antes de `age()` es la forma de contar un
--   periodo cerrado, sin ningún caso aparte para fin de mes o año bisiesto.
--   Borde conocido y aceptado: quien ingresó un 29 de febrero y cesa el 28 del
--   año común siguiente sale con «1 año y 1 día». Sale un día de más en un
--   caso rarísimo; nunca un día de menos. Lo fija la prueba 520.
--
--   No cambia ningún monto: `fn_papeles_cese` solo imprime. La liquidación
--   calcula sus tramos en `fn_liquidacion`, que no se toca.
--
-- CÓMO SE REVIERTE
--   Volver a pegar el `create or replace function` de la 0400.
-- ============================================================================

create or replace function fn_papeles_cese(p_persona_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_p       personas%rowtype;
  v_sede    text;
  v_genero  text;
  v_edad    interval;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo un administrador o líder puede ver los papeles de cese de una persona.';
  end if;

  select * into v_p from personas where id = p_persona_id;
  if not found then
    raise exception 'La persona no existe.';
  end if;

  if v_p.fecha_cese is null then
    raise exception 'Esa persona no tiene fecha de cese. Estos papeles son de cese.';
  end if;

  select nombre into v_sede from sedes where id = v_p.sede_base_id;
  select genero into v_genero from datos_personales where persona_id = p_persona_id;

  -- CAMBIO 0636: el último día trabajado cuenta. Restar las dos fechas a secas
  -- deja fuera el día del cese (1 jul → 31 dic daba «5 meses y 30 días»).
  v_edad := age(v_p.fecha_cese + 1, v_p.fecha_ingreso);

  return jsonb_build_object(
    'nombre_completo',        v_p.nombres || ' ' || v_p.apellidos,
    'documento',              v_p.documento,
    'genero',                 v_genero,
    'cargo',                  v_p.cargo,
    'funcion',                v_p.funcion,
    'tipo_vinculo',           v_p.tipo_vinculo,
    'sede',                   v_sede,
    'fecha_ingreso',          v_p.fecha_ingreso,
    'fecha_cese',             v_p.fecha_cese,
    'motivo_cese',            v_p.motivo_cese,
    'tiempo_servicio_anios',  extract(year  from v_edad)::int,
    'tiempo_servicio_meses',  extract(month from v_edad)::int,
    'tiempo_servicio_dias',   extract(day   from v_edad)::int
  );
end;
$$;

insert into migraciones_aplicadas (numero, nombre)
values (636, 'el_tiempo_de_servicios_cuenta_el_ultimo_dia')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();
