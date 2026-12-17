-- ⛔ NO PEGAR EN EL SQL EDITOR. Es una prueba pgTAP: npx supabase test db
-- ============================================================================
-- 522 — 0638: «no continúa» se deshace sin decidir una renovación.
-- ============================================================================
begin;
select plan(5);

insert into sedes (id, codigo, nombre, activa) values
  ('00000000-0000-0000-0000-000000522000', 'ZZ522', 'Sede A de laboratorio', true),
  ('00000000-0000-0000-0000-000000522100', 'ZY522', 'Sede B de laboratorio', true);

set session_replication_role = replica;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000522011', 'integrante-522@local'),
  ('00000000-0000-0000-0000-000000522012', 'lider-522@local'),
  ('00000000-0000-0000-0000-000000522013', 'do-522@local'),
  ('00000000-0000-0000-0000-000000522014', 'lider-otra-522@local');
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, tipo_vinculo, auth_user_id, fecha_ingreso, tipo_documento, documento, fecha_fin_contrato) values
  ('00000000-0000-0000-0000-000000522001', 'Prueba', 'Vence522', '00000000-0000-0000-0000-000000522000', 'integrante', 'h', 'planilla',
   '00000000-0000-0000-0000-000000522011', fn_hoy_lima() - 80, 'dni', '00000000', fn_hoy_lima() + 20),
  ('00000000-0000-0000-0000-000000522002', 'Prueba', 'Lider522', '00000000-0000-0000-0000-000000522000', 'supervisor_sede', 'h', 'planilla',
   '00000000-0000-0000-0000-000000522012', '2025-01-01', 'dni', '00000002', null),
  ('00000000-0000-0000-0000-000000522003', 'Prueba', 'Do522', '00000000-0000-0000-0000-000000522000', 'admin', 'h', 'planilla',
   '00000000-0000-0000-0000-000000522013', '2025-01-01', 'dni', '00000003', null),
  ('00000000-0000-0000-0000-000000522004', 'Prueba', 'OtraLider522', '00000000-0000-0000-0000-000000522100', 'supervisor_sede', 'h', 'planilla',
   '00000000-0000-0000-0000-000000522014', '2025-01-01', 'dni', '00000004', null);
set session_replication_role = origin;

insert into datos_personales (persona_id, nombre_dni, direccion)
values ('00000000-0000-0000-0000-000000522001', 'Prueba Vence', 'Calle de laboratorio 1');
insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
values ('00000000-0000-0000-0000-000000522001', 'colibri', 1500, fn_hoy_lima() - 80);
insert into firmas_escaneadas (persona_id, imagen, tipo)
values ('00000000-0000-0000-0000-000000522001', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==', 'imagen');

-- ── Solo DO ────────────────────────────────────────────────────────────────
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000522013', true);
select fn_renovacion_decidir('00000000-0000-0000-0000-000000522001', 'no_renovar', 6);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000522012', true);
select throws_ok(
  $$ select fn_renovacion_deshacer('00000000-0000-0000-0000-000000522001') $$,
  null, null, 'LIDER · no deshace');

-- ── Deshacer deja la fila sin decisión, no en «renovar» ────────────────────
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000522013', true);
select lives_ok(
  $$ select fn_renovacion_deshacer('00000000-0000-0000-0000-000000522001') $$,
  'DO · deshace');
select is(
  (select coalesce(decision, 'sin decisión') from renovaciones_decision where persona_id = '00000000-0000-0000-0000-000000522001'),
  'sin decisión', 'QUEDA · sin decisión');
select is(
  (select count(*)::int from contratos_generados where persona_id = '00000000-0000-0000-0000-000000522001'),
  0, 'NADA · no nace ningún contrato');
select throws_ok(
  $$ select fn_renovacion_deshacer('00000000-0000-0000-0000-000000522001') $$,
  null, null, 'DOS VECES · no hay nada que deshacer');

select * from finish();
rollback;
