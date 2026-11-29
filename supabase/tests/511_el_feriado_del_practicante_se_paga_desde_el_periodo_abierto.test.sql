-- ============================================================================
-- 511_el_feriado_del_practicante_se_paga_desde_el_periodo_abierto.test.sql
-- ============================================================================
-- Migración 0626. El feriado del practicante (0625) rige desde el 2026-10-29,
-- el periodo abierto: el 1-nov-2026 se le paga en 29-oct → 28-nov.
--
-- Una preprofesional de S/ 1 230 que marca 6 h de lunes a viernes: 22 días
-- = 132 h en un periodo de 31 días (base 30 × 31 ÷ 7 = 132.857 h).
--   1-nov → 5 × 132/132.857 × 1 230/132.857 = 45.99
-- El 1-nov fue domingo y no lo tenía en su horario: el feriado prorrateado
-- se paga igual, venga o no (art. 8 D. Leg. 713, el mismo criterio de planilla).
-- El 8-oct (periodo 29-sep → 28-oct, cerrado) sigue en cero.
-- ============================================================================
begin;
select plan(4);

insert into sedes (id, codigo, nombre, activa) values
  ('00000000-0000-0000-0000-000000511000', 'ZZ511', 'Sede de laboratorio', true);

insert into feriados (fecha, nombre) values ('2026-11-01', 'Todos los Santos (lab 511)') on conflict do nothing;
insert into feriados (fecha, nombre) values ('2026-10-08', 'Combate de Angamos (lab 511)') on conflict do nothing;

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, estado, pin_hash, fecha_ingreso, tipo_vinculo, practicante_modalidad) values
  ('00000000-0000-0000-0000-000000511001', 'Pre', 'Lab511', '00000000-0000-0000-0000-000000511000', 'integrante', 'activo', 'x', '2026-01-01', 'practicante', 'preprofesional'),
  ('00000000-0000-0000-0000-000000511002', 'Plan', 'Lab511', '00000000-0000-0000-0000-000000511000', 'integrante', 'activo', 'x', '2026-01-01', 'planilla', null);
insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde) values
  ('00000000-0000-0000-0000-000000511001', 'colibri', 1230, '2026-01-01'),
  ('00000000-0000-0000-0000-000000511002', 'colibri', 1300, '2026-01-01');
insert into jornadas (persona_id, fecha, horas_trabajadas, estado)
select p, d::date, 6, 'cerrada'
  from (values ('00000000-0000-0000-0000-000000511001'::uuid), ('00000000-0000-0000-0000-000000511002'::uuid)) v(p),
       generate_series(date '2026-09-29', date '2026-11-28', interval '1 day') d
 where extract(isodow from d) <= 5
   and not exists (select 1 from feriados f where f.fecha = d::date);
set session_replication_role = origin;

select is(round((fn_feriado_devengado_nucleo('00000000-0000-0000-0000-000000511001', '2026-10-29', '2026-11-28', 31) ->> 'monto')::numeric, 2),
  45.99::numeric, 'El 1-nov-2026 se le paga en el periodo abierto: 5 × 132/132.857 × 1230/132.857 = 45.99');
select is((fn_feriado_devengado_nucleo('00000000-0000-0000-0000-000000511001', '2026-10-29', '2026-11-28', 31) ->> 'sobretasa')::numeric,
  0::numeric, 'Sin sobretasa');
select is((fn_feriado_devengado_nucleo('00000000-0000-0000-0000-000000511001', '2026-09-29', '2026-10-28', 30) ->> 'monto')::numeric,
  0::numeric, 'El 8-oct-2026, en el periodo ya cerrado, sigue sin pagarse');
-- La planilla no cambia: 7.5 × 132/(6.5 × 31) × 1300/(6.5 × 31) = 31.68
select is(round((fn_feriado_devengado_nucleo('00000000-0000-0000-0000-000000511002', '2026-10-29', '2026-11-28', 31) ->> 'monto')::numeric, 2),
  round(7.5 * 132 / (6.5 * 31) * 1300 / (6.5 * 31), 2), 'Planilla: el mismo feriado de siempre');

select * from finish();
rollback;
