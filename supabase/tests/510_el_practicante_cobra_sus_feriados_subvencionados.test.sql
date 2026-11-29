-- ============================================================================
-- 510_el_practicante_cobra_sus_feriados_subvencionados.test.sql
-- ============================================================================
-- Migración 0625. Ley 28518 art. 42 inc. 4: «feriados no laborables
-- debidamente subvencionados». El practicante cobra el feriado con la fórmula
-- de prorrateo de la planilla, sobre su hora y su día (base ÷ 6), con las horas
-- PAGADAS (tope semanal), sin sobretasa si lo trabaja, y solo desde el feriado
-- del 2026-11-29.
--
-- Periodo de laboratorio: lunes 2030-03-04 → domingo 2030-03-31 (28 días),
-- feriado el miércoles 2030-03-13, subvención S/ 1 230 (hora 10.25 con base 30;
-- 6.8333 con base 45).
--   1. preprofesional que no viene el feriado: 114 h → 5 × 114/120 × 10.25 = 48.69;
--   2. el mismo que sí viene: 120 h → 51.25, sin sobretasa;
--   3. egresado que no viene: 7.5 × 171/180 × 1230/180 = 48.69 (el mismo día de planilla);
--   4. con el tope en 30, las 144 h marcadas cuentan como 120 → 51.25;
--   5. 17 h a la semana → 29.04;
--   6. practicante sin modalidad → como planilla: 27.85;
--   7. planilla, igual que antes (29.43), y RxH en cero;
--   8. un feriado de un periodo ya cerrado (8-oct-2026) no se le paga; uno
--      posterior, sí. (Hasta la 0626 el corte era el 29-nov; ver la prueba 511.)
-- ============================================================================
begin;
select plan(14);

insert into sedes (id, codigo, nombre, activa) values
  ('00000000-0000-0000-0000-000000510000', 'ZZ510', 'Sede de laboratorio', true);

insert into feriados (fecha, nombre) values ('2030-03-13', 'Feriado de laboratorio 510')
on conflict do nothing;
insert into feriados (fecha, nombre) values ('2026-10-08', 'Combate de Angamos (lab 510)')
on conflict do nothing;
insert into feriados (fecha, nombre) values ('2026-12-08', 'Inmaculada Concepción (lab 510)')
on conflict do nothing;

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, estado, pin_hash, auth_user_id, fecha_ingreso, tipo_vinculo, practicante_modalidad) values
  ('00000000-0000-0000-0000-0000005100ad', 'Admin',     'Lab510', '00000000-0000-0000-0000-000000510000', 'admin', 'activo', 'x', '00000000-0000-0000-0000-0000005100ff', '2020-01-01', 'planilla', null),
  ('00000000-0000-0000-0000-000000510001', 'Pre30',     'Lab510', '00000000-0000-0000-0000-000000510000', 'integrante', 'activo', 'x', null, '2029-01-01', 'practicante', 'preprofesional'),
  ('00000000-0000-0000-0000-000000510002', 'Pre30Vino', 'Lab510', '00000000-0000-0000-0000-000000510000', 'integrante', 'activo', 'x', null, '2029-01-01', 'practicante', 'preprofesional'),
  ('00000000-0000-0000-0000-000000510003', 'Egr45',     'Lab510', '00000000-0000-0000-0000-000000510000', 'integrante', 'activo', 'x', null, '2029-01-01', 'practicante', 'profesional'),
  ('00000000-0000-0000-0000-000000510004', 'Pre36',     'Lab510', '00000000-0000-0000-0000-000000510000', 'integrante', 'activo', 'x', null, '2029-01-01', 'practicante', 'preprofesional'),
  ('00000000-0000-0000-0000-000000510005', 'Pre17',     'Lab510', '00000000-0000-0000-0000-000000510000', 'integrante', 'activo', 'x', null, '2029-01-01', 'practicante', 'preprofesional'),
  ('00000000-0000-0000-0000-000000510006', 'SinModal',  'Lab510', '00000000-0000-0000-0000-000000510000', 'integrante', 'activo', 'x', null, '2029-01-01', 'practicante', null),
  ('00000000-0000-0000-0000-000000510007', 'Planilla',  'Lab510', '00000000-0000-0000-0000-000000510000', 'integrante', 'activo', 'x', null, '2029-01-01', 'planilla', null),
  ('00000000-0000-0000-0000-000000510008', 'Locador',   'Lab510', '00000000-0000-0000-0000-000000510000', 'integrante', 'activo', 'x', null, '2029-01-01', 'rxh', null),
  ('00000000-0000-0000-0000-000000510009', 'Pre2026',   'Lab510', '00000000-0000-0000-0000-000000510000', 'integrante', 'activo', 'x', null, '2026-01-01', 'practicante', 'preprofesional');

insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
select id, 'colibri', case when nombres = 'Planilla' then 1300 else 1230 end,
       case when nombres = 'Pre2026' then date '2026-01-01' else date '2029-01-01' end
  from personas where apellidos = 'Lab510' and nombres <> 'Admin';

-- (persona, días de cada semana desde el lunes, horas por día), cuatro semanas.
insert into jornadas (persona_id, fecha, horas_trabajadas, estado)
select p, date '2030-03-04' + s * 7 + d, h, 'cerrada'
  from (values
    ('00000000-0000-0000-0000-000000510001'::uuid, array[0,1,2,3,4], 6),     -- 30 h/sem
    ('00000000-0000-0000-0000-000000510002'::uuid, array[0,1,2,3,4], 6),
    ('00000000-0000-0000-0000-000000510003'::uuid, array[0,1,2,3,4], 9),     -- 45 h/sem
    ('00000000-0000-0000-0000-000000510004'::uuid, array[0,1,2,3], 9),       -- 36 h/sem
    ('00000000-0000-0000-0000-000000510005'::uuid, array[0,1], 8.5),         -- 17 h/sem
    ('00000000-0000-0000-0000-000000510006'::uuid, array[0,1], 12.5),        -- 25 h/sem
    ('00000000-0000-0000-0000-000000510007'::uuid, array[0,1], 12.5),
    ('00000000-0000-0000-0000-000000510008'::uuid, array[0,1], 12.5)
  ) v(p, dias, h),
  generate_series(0, 3) s,
  unnest(dias) d;
-- Pre30 y Egr45 no vienen el feriado (el miércoles 13).
delete from jornadas
 where fecha = '2030-03-13'
   and persona_id in ('00000000-0000-0000-0000-000000510001', '00000000-0000-0000-0000-000000510003');
-- Pre2026: lunes a viernes, 6 h, del 2026-10-29 al 2026-12-28, menos los feriados.
insert into jornadas (persona_id, fecha, horas_trabajadas, estado)
select '00000000-0000-0000-0000-000000510009', d::date, 6, 'cerrada'
  from generate_series(date '2026-10-29', date '2026-12-28', interval '1 day') d
 where extract(isodow from d) <= 5
   and not exists (select 1 from feriados f where f.fecha = d::date);
set session_replication_role = origin;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005100ff', true);

create or replace function pg_temp.fila(p_nombre text) returns jsonb
language sql as $f$
  select x from jsonb_array_elements(fn_planilla_calcular('2030-03-04', '2030-03-31') -> 'filas') x
   where x->>'nombre' = p_nombre || ' Lab510';
$f$;

-- 1 · No viene el feriado
select is((pg_temp.fila('Pre30')->>'monto_feriados')::numeric, 48.69::numeric,
  'Preprofesional que no viene: 5 h × 114/120 × 10.25 = 48.69');
select is((pg_temp.fila('Pre30')->>'pago_base')::numeric, 1168.50::numeric,
  'Y su pago base son sus 114 h, como antes');

-- 2 · Viene el feriado: sus horas y el prorrateo, sin sobretasa
select is((pg_temp.fila('Pre30Vino')->>'monto_feriados')::numeric, 51.25::numeric,
  'Preprofesional que viene: 5 h × 120/120 × 10.25 = 51.25, sin recargo');
select is((pg_temp.fila('Pre30Vino')->>'pago_base')::numeric, 1230.00::numeric,
  'Y las horas de ese día ya están dentro del pago base');

-- 3 · Egresado: el mismo día de 7.5 h que la planilla
select is((pg_temp.fila('Egr45')->>'monto_feriados')::numeric, 48.69::numeric,
  'Egresado que no viene: 7.5 h × 171/180 × 1230/180 = 48.69');

-- 4 · El tope semanal también acota el feriado
select is((pg_temp.fila('Pre36')->>'monto_feriados')::numeric, 51.25::numeric,
  '36 h a la semana con tope 30: cuentan 120 h, no 144 → 51.25');

-- 5 · Jornada parcial
select is((pg_temp.fila('Pre17')->>'monto_feriados')::numeric, 29.04::numeric,
  '17 h a la semana → 5 × 68/120 × 10.25 = 29.04');

-- 6 · Sin modalidad: como planilla
select is((pg_temp.fila('SinModal')->>'monto_feriados')::numeric, 27.85::numeric,
  'Practicante sin modalidad: 7.5 × 100/182 × 1230/182 = 27.85');

-- 7 · Los demás, sin cambio
select is((pg_temp.fila('Planilla')->>'monto_feriados')::numeric, 29.43::numeric,
  'Planilla: 7.5 × 100/182 × 1300/182 = 29.43, igual que siempre');
select is((pg_temp.fila('Locador')->>'monto_feriados')::numeric, 0.00::numeric,
  'RxH: sigue sin feriado (0199)');

-- El detalle dice cuántas horas se le reconocen
select is((fn_feriado_devengado_nucleo('00000000-0000-0000-0000-000000510001', '2030-03-04', '2030-03-31', 28)
             -> 'detalle' -> 0 ->> 'proporcional_horas')::numeric, 4.75::numeric,
  'El detalle del feriado dice 4.75 h (5 × 114/120)');

-- 8 · Desde cuándo
select is((fn_feriado_devengado_nucleo('00000000-0000-0000-0000-000000510009', '2026-09-29', '2026-10-28', 30) ->> 'monto')::numeric,
  0::numeric, 'El feriado del 8-oct-2026 no se le paga: ese periodo ya se cerró (corte 0626: 29-oct)');
select ok((fn_feriado_devengado_nucleo('00000000-0000-0000-0000-000000510009', '2026-11-29', '2026-12-28', 30) ->> 'monto')::numeric > 0,
  'El del 8-dic-2026 sí');
select is((fn_feriado_devengado_nucleo('00000000-0000-0000-0000-000000510009', '2026-11-29', '2026-12-28', 30) ->> 'sobretasa')::numeric,
  0::numeric, 'Y nunca con sobretasa');

select * from finish();
rollback;
