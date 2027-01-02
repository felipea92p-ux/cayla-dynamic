-- ============================================================================
-- 520_el_tiempo_de_servicios_cuenta_el_ultimo_dia.test.sql
-- ============================================================================
-- Cubre la 0636: el tiempo de servicios del certificado de trabajo y de la
-- constancia de cese cuenta el ÚLTIMO DÍA TRABAJADO. La 0400 restaba las dos
-- fechas y quien ingresó el 1 de julio y cesó el 31 de diciembre salía con
-- «5 meses y 30 días» en vez de «6 meses».
--
-- Cada caso es «ingreso → cese = años/meses/días».
-- ============================================================================
begin;
select plan(11);

insert into sedes (id, codigo, nombre, activa)
values ('00000000-0000-0000-0000-000000052000', 'ZZTSV', 'Sede de laboratorio', true);

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id)
values ('00000000-0000-0000-0000-000000052001', 'TiempoAdmin', 'Laboratorio',
        '00000000-0000-0000-0000-000000052000', 'admin', 'test-hash',
        '00000000-0000-0000-0000-000000052009');
set session_replication_role = origin;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000052009', true);

-- Crea una persona cesada con esas dos fechas y devuelve «años/meses/días».
create function pg_temp.tiempo(p_ingreso date, p_cese date) returns text
language plpgsql as $f$
declare
  v_id uuid := gen_random_uuid();
  v    jsonb;
begin
  insert into personas (id, nombres, apellidos, sede_base_id, pin_hash, tipo_vinculo,
                        estado, fecha_ingreso, fecha_cese, motivo_cese)
  values (v_id, 'Tiempo', 'Prueba', '00000000-0000-0000-0000-000000052000', 'test-hash',
          'planilla', 'inactivo', p_ingreso, p_cese, 'renuncia');
  v := fn_papeles_cese(v_id);
  return (v ->> 'tiempo_servicio_anios') || '/' || (v ->> 'tiempo_servicio_meses')
      || '/' || (v ->> 'tiempo_servicio_dias');
end;
$f$;

select is(pg_temp.tiempo('2026-07-01', '2026-12-31'), '0/6/0',
  'semestre completo: 1 jul → 31 dic son 6 meses, no 5 meses y 30 días');
select is(pg_temp.tiempo('2026-01-01', '2026-12-31'), '1/0/0',
  'año calendario completo: 1 ene → 31 dic es 1 año');
select is(pg_temp.tiempo('2026-03-01', '2026-03-31'), '0/1/0',
  'mes de 31 días completo es 1 mes');
select is(pg_temp.tiempo('2026-06-15', '2026-07-14'), '0/1/0',
  'mes completo a mitad de mes: 15 jun → 14 jul es 1 mes');
select is(pg_temp.tiempo('2026-05-04', '2026-05-04'), '0/0/1',
  'quien trabajó un solo día tiene 1 día, no 0');
select is(pg_temp.tiempo('2026-02-01', '2026-02-28'), '0/1/0',
  'febrero de año común completo es 1 mes');
select is(pg_temp.tiempo('2024-02-01', '2024-02-29'), '0/1/0',
  'febrero bisiesto completo es 1 mes');
select is(pg_temp.tiempo('2024-02-01', '2024-02-28'), '0/0/28',
  'en bisiesto, cesar el 28 todavía no completa el mes');
select is(pg_temp.tiempo('2023-03-01', '2024-02-29'), '1/0/0',
  'año que termina en 29 de febrero es 1 año');
select is(pg_temp.tiempo('2024-02-29', '2028-02-28'), '4/0/0',
  'ingreso un 29 de febrero: cuatro años completos al 28 de febrero bisiesto');
-- Borde conocido y aceptado: el aniversario de un 29 de febrero en año común
-- no existe, y el 28 sale un día «de más». Nunca un día de menos.
select is(pg_temp.tiempo('2024-02-29', '2025-02-28'), '1/0/1',
  'ingreso un 29 de febrero y cese el 28 del año siguiente: 1 año y 1 día');

select finish();
rollback;
