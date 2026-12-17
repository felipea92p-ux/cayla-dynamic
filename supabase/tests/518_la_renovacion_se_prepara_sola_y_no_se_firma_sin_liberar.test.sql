-- ⛔ NO PEGAR EN EL SQL EDITOR. Es una prueba pgTAP: npx supabase test db
-- ============================================================================
-- 518 — 0633: la renovación se prepara sola, una vez, y nadie la firma sin que DO la libere.
-- ============================================================================
begin;
select plan(14);

insert into sedes (id, codigo, nombre, activa) values
  ('00000000-0000-0000-0000-000000518000', 'ZZ518', 'Sede A de laboratorio', true),
  ('00000000-0000-0000-0000-000000518100', 'ZY518', 'Sede B de laboratorio', true);

set session_replication_role = replica;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000518011', 'integrante-518@local'),
  ('00000000-0000-0000-0000-000000518012', 'lider-518@local'),
  ('00000000-0000-0000-0000-000000518013', 'do-518@local'),
  ('00000000-0000-0000-0000-000000518014', 'lider-otra-518@local');
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, tipo_vinculo, auth_user_id, fecha_ingreso, tipo_documento, documento, fecha_fin_contrato) values
  ('00000000-0000-0000-0000-000000518001', 'Prueba', 'Vence518', '00000000-0000-0000-0000-000000518000', 'integrante', 'h', 'planilla',
   '00000000-0000-0000-0000-000000518011', fn_hoy_lima() - 80, 'dni', '00000000', fn_hoy_lima() + 20),
  ('00000000-0000-0000-0000-000000518002', 'Prueba', 'Lider518', '00000000-0000-0000-0000-000000518000', 'supervisor_sede', 'h', 'planilla',
   '00000000-0000-0000-0000-000000518012', '2025-01-01', 'dni', '00000002', null),
  ('00000000-0000-0000-0000-000000518003', 'Prueba', 'Do518', '00000000-0000-0000-0000-000000518000', 'admin', 'h', 'planilla',
   '00000000-0000-0000-0000-000000518013', '2025-01-01', 'dni', '00000003', null),
  ('00000000-0000-0000-0000-000000518004', 'Prueba', 'OtraLider518', '00000000-0000-0000-0000-000000518100', 'supervisor_sede', 'h', 'planilla',
   '00000000-0000-0000-0000-000000518014', '2025-01-01', 'dni', '00000004', null);
set session_replication_role = origin;

insert into datos_personales (persona_id, nombre_dni, direccion)
values ('00000000-0000-0000-0000-000000518001', 'Prueba Vence', 'Calle de laboratorio 1');
insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
values ('00000000-0000-0000-0000-000000518001', 'colibri', 1500, fn_hoy_lima() - 80);
insert into firmas_escaneadas (persona_id, imagen, tipo)
values ('00000000-0000-0000-0000-000000518001', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==', 'imagen');

-- ── La líder de otra sede no puede proponer ────────────────────────────────
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000518014', true);
select throws_ok(
  $$ select fn_renovacion_proponer('00000000-0000-0000-0000-000000518001', true, 'trabaja muy bien') $$,
  null, null, 'OTRA SEDE · no propone');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000518012', true);
select is((select count(*)::int from fn_renovaciones_de_mi_sede()), 1, 'LIDER · ve solo a quien le vence en su sede');
select lives_ok(
  $$ select fn_renovacion_proponer('00000000-0000-0000-0000-000000518001', true, 'trabaja muy bien') $$,
  'LIDER · propone por su equipo');
select throws_ok(
  $$ select fn_renovacion_decidir('00000000-0000-0000-0000-000000518001', 'renovar', 6) $$,
  null, null, 'LIDER · no decide');

-- ── DO decide; sin causa de la sede no se prepara ──────────────────────────
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000518013', true);
select fn_renovacion_decidir('00000000-0000-0000-0000-000000518001', 'renovar', 6);
select is((select bloqueo from fn_renovaciones_tablero() where persona_id = '00000000-0000-0000-0000-000000518001'),
  'sin_causa', 'BLOQUEO · sin causa objetiva de la sede');
select fn_causa_sede_guardar('00000000-0000-0000-0000-000000518000', repeat('hechos concretos de la sede ', 5));
select is((select bloqueo from fn_renovaciones_tablero() where persona_id = '00000000-0000-0000-0000-000000518001'),
  null, 'LISTA · sin bloqueo');

-- ── Se prepara una sola vez ────────────────────────────────────────────────
create temp table t518 as
select fn_renovacion_registrar_borrador(
  '00000000-0000-0000-0000-000000518001', '<p>renovacion</p>', null, 'Asesora de Tienda', 1500,
  fn_hoy_lima() + 21, ((fn_hoy_lima() + 21) + interval '6 months')::date - 1) as id;
select isnt((select id from t518), null, 'PREPARA · crea el borrador');
select is(
  fn_renovacion_registrar_borrador(
    '00000000-0000-0000-0000-000000518001', '<p>otra</p>', null, 'Asesora de Tienda', 1500,
    fn_hoy_lima() + 21, ((fn_hoy_lima() + 21) + interval '6 months')::date - 1),
  null, 'UNA VEZ · la segunda no crea nada');
grant select on t518 to authenticated;

-- ── Sin liberar no se ve ni se firma ───────────────────────────────────────
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000518011', true);
set local role authenticated;
select is((select count(*)::int from contratos_generados where id = (select id from t518)), 0, 'INVISIBLE · la persona no lo lee');
reset role;
select throws_ok(
  format('select fn_confirmar_mi_firma_contrato(%L)', (select id from t518)),
  'Este contrato todavía no está liberado para firmar.', 'SIN FIRMA · no se firma sin liberar');
select throws_ok(
  format('select fn_contrato_liberar(%L)', (select id from t518)),
  null, null, 'PERSONA · no se libera a sí misma');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000518013', true);
select lives_ok(format('select fn_contrato_liberar(%L)', (select id from t518)), 'DO · libera');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000518011', true);
set local role authenticated;
select is((select count(*)::int from contratos_generados where id = (select id from t518)), 1, 'VISIBLE · ya liberado');
reset role;
select lives_ok(format('select fn_confirmar_mi_firma_contrato(%L)', (select id from t518)), 'FIRMA · ya liberado se firma');

select * from finish();
rollback;
