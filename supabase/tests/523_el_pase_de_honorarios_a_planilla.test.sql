-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local.
-- Se corre así, en esta Mac:   npx supabase test db
-- ============================================================================
-- 523_el_pase_de_honorarios_a_planilla.test.sql — la 0639
-- ============================================================================
-- Lo que hay que proteger acá:
-- (a) que a una persona por honorarios solo se le ofrezcan las fechas en que el
--     pase no deja un periodo pagado a medias: su primer día, el inicio de un
--     periodo sin pagos, o el periodo que viene,
-- (b) que programar se NIEGUE con cualquier otra fecha: a mitad de periodo,
--     antes de su ingreso, sobre un periodo con un grupo pagado o con la
--     persona ya marcada como pagada,
-- (c) que solo haya un pase abierto por persona, que no se edite ni se borre,
--     y que cancelarlo exija un motivo, y
-- (d) que nadie fuera de DO lo vea ni lo toque.
-- Las fechas se arman desde `fn_hoy_lima()`. Los periodos duran 31 días para
-- que dos nunca terminen en el mismo mes (`periodos_etiqueta_unica`).
-- ============================================================================
begin;
select plan(34);

-- La regla es sobre periodos: los de esta prueba no pueden convivir con otros.
delete from periodos_planilla;

-- ── Sede, personas y periodos ────────────────────────────────────────────
insert into sedes (id, codigo, nombre, activa, tipo) values
  ('00000000-0000-0000-0000-000006390001', 'ZZP63', 'Sede del pase', true, 'tienda');

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, tipo_vinculo, cargo) values
  ('00000000-0000-0000-0000-00000639a001', 'DoPase',  'Lab', '00000000-0000-0000-0000-000006390001', 'admin',      'x', '00000000-0000-0000-0000-00000639b001', '2023-01-01', 'planilla', 'DO'),
  ('00000000-0000-0000-0000-00000639a002', 'AnaPase', 'Lab', '00000000-0000-0000-0000-000006390001', 'integrante', 'x', '00000000-0000-0000-0000-00000639b002', '2023-01-01', 'planilla', 'Vendedora'),
  -- Antigua: por honorarios desde antes de los periodos ya pagados.
  ('00000000-0000-0000-0000-00000639c001', 'Antigua', 'Rxh', '00000000-0000-0000-0000-000006390001', 'integrante', 'x', null, fn_hoy_lima() - 100, 'rxh', null),
  -- Nueva: entró por honorarios dentro del periodo abierto.
  ('00000000-0000-0000-0000-00000639c002', 'Nueva',   'Rxh', '00000000-0000-0000-0000-000006390001', 'integrante', 'x', null, fn_hoy_lima() - 5,   'rxh', null),
  ('00000000-0000-0000-0000-00000639c003', 'Otra',    'Rxh', '00000000-0000-0000-0000-000006390001', 'integrante', 'x', null, fn_hoy_lima() - 100, 'rxh', null),
  ('00000000-0000-0000-0000-00000639d001', 'DePlanilla', 'Lab', '00000000-0000-0000-0000-000006390001', 'integrante', 'x', null, '2023-01-01', 'planilla', 'Vendedora');
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, fecha_ingreso, tipo_vinculo, estado, fecha_cese) values
  ('00000000-0000-0000-0000-00000639d002', 'Cesada', 'Rxh', '00000000-0000-0000-0000-000006390001', 'integrante', 'x', fn_hoy_lima() - 200, 'rxh', 'inactivo', fn_hoy_lima() - 30);
set session_replication_role = origin;

-- Dos periodos pagados del todo y el abierto, que contiene hoy.
insert into periodos_planilla (id, fecha_ini, fecha_fin, estado, pagado_at) values
  ('00000000-0000-0000-0000-00000639e001', fn_hoy_lima() - 72, fn_hoy_lima() - 42, 'pagado',  now()),
  ('00000000-0000-0000-0000-00000639e002', fn_hoy_lima() - 41, fn_hoy_lima() - 11, 'pagado',  now()),
  ('00000000-0000-0000-0000-00000639e003', fn_hoy_lima() - 10, fn_hoy_lima() + 20, 'abierto', null);

-- ── 1 · Las fechas que se ofrecen ────────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000639b001","role":"authenticated"}', true);
set local role authenticated;

select results_eq(
  $$ select desde, clase, aplicable_hoy, imposible from fn_pase_a_planilla_opciones('00000000-0000-0000-0000-00000639c001') $$,
  $$ values (fn_hoy_lima() - 10, 'inicio_de_periodo', true,  null::text),
            (fn_hoy_lima() + 21, 'periodo_siguiente', false, null::text) $$,
  'a quien venía de antes se le ofrece el inicio del periodo abierto y el periodo que viene: nunca un periodo ya pagado');
select results_eq(
  $$ select desde, clase, aplicable_hoy from fn_pase_a_planilla_opciones('00000000-0000-0000-0000-00000639c002') $$,
  $$ values (fn_hoy_lima() - 5,  'primer_dia',        true),
            (fn_hoy_lima() + 21, 'periodo_siguiente', false) $$,
  'a quien entró dentro del periodo abierto se le ofrece su primer día');
select is(
  (select por_pagar from fn_pase_a_planilla_opciones('00000000-0000-0000-0000-00000639c001') where clase = 'periodo_siguiente'),
  jsonb_build_array(jsonb_build_object('fecha_ini', fn_hoy_lima() - 10, 'fecha_fin', fn_hoy_lima() + 20)),
  'el periodo que viene dice qué falta pagar del todo antes: el abierto');
select throws_ok(
  $$ select * from fn_pase_a_planilla_opciones('00000000-0000-0000-0000-00000639d001') $$,
  'P0001', 'Esa persona no figura por honorarios: no hay pase que programar.', 'a quien ya está en planilla no se le ofrece nada');
select throws_ok(
  $$ select * from fn_pase_a_planilla_opciones('00000000-0000-0000-0000-00000639d002') $$,
  'P0001', 'Esa persona no figura por honorarios: no hay pase que programar.', 'ni a quien ya cesó');

-- ── 2 · Programar se niega con cualquier otra fecha ──────────────────────
select throws_like(
  $$ select fn_pase_a_planilla_programar('00000000-0000-0000-0000-00000639c001', fn_hoy_lima() - 3) $$,
  '%cae a mitad de un periodo de pago%', 'DEBE BLOQUEAR: una fecha a mitad de periodo');
select throws_like(
  $$ select fn_pase_a_planilla_programar('00000000-0000-0000-0000-00000639c001', fn_hoy_lima() - 41) $$,
  '%ya hay un periodo con pagos hechos%', 'DEBE BLOQUEAR: el inicio de un periodo ya pagado');
select throws_like(
  $$ select fn_pase_a_planilla_programar('00000000-0000-0000-0000-00000639c001', fn_hoy_lima() - 100) $$,
  '%ya hay un periodo con pagos hechos%', 'DEBE BLOQUEAR: su primer día, si desde entonces ya se le pagó por honorarios');
select throws_like(
  $$ select fn_pase_a_planilla_programar('00000000-0000-0000-0000-00000639c002', fn_hoy_lima() - 6) $$,
  '%antes de su primer día%', 'DEBE BLOQUEAR: una fecha anterior a su ingreso');
select throws_ok(
  $$ select fn_pase_a_planilla_programar('00000000-0000-0000-0000-00000639d001', fn_hoy_lima() + 21) $$,
  'P0001', 'Esa persona no figura por honorarios: no hay pase que programar.', 'DEBE BLOQUEAR: a quien no está por honorarios');
select throws_ok(
  $$ select fn_pase_a_planilla_programar('00000000-0000-0000-0000-00000639c001', null) $$,
  'P0001', 'Falta desde qué día pasa a planilla.', 'DEBE BLOQUEAR: sin fecha');

-- ── 3 · Programar, y uno solo por persona ────────────────────────────────
select is(
  fn_pase_a_planilla_programar('00000000-0000-0000-0000-00000639c001', fn_hoy_lima() + 21) ->> 'aplicado', 'false',
  'un pase para el periodo que viene queda programado, sin aplicarse');
select throws_ok(
  $$ select fn_pase_a_planilla_programar('00000000-0000-0000-0000-00000639c001', fn_hoy_lima() + 21) $$,
  'P0001', 'Esa persona ya tiene un pase a planilla programado. Cancélalo antes de programar otro.',
  'DEBE BLOQUEAR: un segundo pase abierto de la misma persona');
select results_eq(
  $$ select persona, sede, desde, estado, falta_fecha, programado_por, aplicado_solo from fn_pases_a_planilla_tablero() $$,
  $$ values ('Antigua Rxh', 'ZZP63', fn_hoy_lima() + 21, 'espera_pago', true, 'DoPase Lab', false) $$,
  'el tablero dice quién, desde cuándo, quién lo programó y qué espera');
select throws_ok($$ select count(*) from pases_a_planilla $$, '42501', null, 'la tabla no se lee a mano');
select throws_ok(
  $$ insert into pases_a_planilla (persona_id, desde, programado_por)
     values ('00000000-0000-0000-0000-00000639c003', fn_hoy_lima() + 21, '00000000-0000-0000-0000-00000639a001') $$,
  '42501', null, 'ni se escribe a mano');
reset role;

select is((select tipo_vinculo from personas where id = '00000000-0000-0000-0000-00000639c001'), 'rxh',
  'programado no es aplicado: la persona sigue por honorarios');

-- ── 4 · Nadie fuera de DO ────────────────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000639b002","role":"authenticated"}', true);
set local role authenticated;
select is_empty($$ select * from fn_pases_a_planilla_tablero() $$, 'una integrante no ve los pases');
select throws_ok(
  $$ select * from fn_pase_a_planilla_opciones('00000000-0000-0000-0000-00000639c002') $$,
  'P0001', 'Solo Desarrollo Organizacional pasa a alguien de honorarios a planilla.', 'ni consulta las fechas');
select throws_ok(
  $$ select fn_pase_a_planilla_programar('00000000-0000-0000-0000-00000639c002', fn_hoy_lima() - 5) $$,
  'P0001', 'Solo Desarrollo Organizacional pasa a alguien de honorarios a planilla.', 'ni programa un pase');
select throws_ok(
  $$ select fn_pase_a_planilla_cancelar((select id from pases_a_planilla limit 1), 'No corresponde') $$,
  '42501', null, 'ni llega a la tabla para cancelar uno');
reset role;
-- Sin el rol de cliente la tabla sí se lee, pero la sesión sigue siendo la de la integrante: frena la función.
select throws_ok(
  $$ select fn_pase_a_planilla_cancelar((select id from pases_a_planilla limit 1), 'No corresponde') $$,
  'P0001', 'Solo Desarrollo Organizacional cancela un pase a planilla.', 'y la función de cancelar también comprueba quién llama');

-- ── 5 · No se edita ni se borra; se cancela con motivo ───────────────────
select throws_ok($$ update pases_a_planilla set desde = desde + 1 $$,
  'P0001', 'Un pase a planilla no se edita: se cancela y se programa otro.', 'ni la base deja moverle la fecha');
select throws_ok($$ delete from pases_a_planilla $$,
  'P0001', 'Un pase a planilla no se borra: si no va, se cancela con su motivo.', 'ni borrarlo');
select throws_ok(
  $$ insert into pases_a_planilla (persona_id, desde, programado_por)
     values ('00000000-0000-0000-0000-00000639c001', fn_hoy_lima() + 21, '00000000-0000-0000-0000-00000639a001') $$,
  '23505', null, 'dos pases abiertos de la misma persona no caben ni escritos a mano');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000639b001","role":"authenticated"}', true);
set local role authenticated;
select set_config('t.pase', (select id::text from fn_pases_a_planilla_tablero() limit 1), true);
select throws_ok(
  $$ select fn_pase_a_planilla_cancelar(current_setting('t.pase')::uuid, 'no') $$,
  'P0001', 'Escribe por qué se cancela (al menos 5 letras): queda anotado junto al pase.', 'DEBE BLOQUEAR: cancelar sin motivo');
select lives_ok(
  $$ select fn_pase_a_planilla_cancelar(current_setting('t.pase')::uuid, 'Seguirá por honorarios') $$,
  'con motivo, se cancela');
select is_empty($$ select * from fn_pases_a_planilla_tablero() $$, 'el cancelado deja el tablero');
select throws_ok(
  $$ select fn_pase_a_planilla_cancelar(current_setting('t.pase')::uuid, 'Otra vez') $$,
  'P0001', 'Ese pase ya se canceló.', 'DEBE BLOQUEAR: cancelar dos veces');
select is(
  fn_pase_a_planilla_programar('00000000-0000-0000-0000-00000639c001', fn_hoy_lima() + 21) ->> 'aplicado', 'false',
  'cancelado el anterior, se puede programar otro');
reset role;

-- ── 6 · El «ya le transferí» de Planilla (0562) también cuenta como pago ─
insert into planilla_pago_persona_eventos (periodo_id, persona_id, grupo, tipo, monto, creado_por) values
  ('00000000-0000-0000-0000-00000639e003', '00000000-0000-0000-0000-00000639c002', 'rxh', 'marcado', 500, '00000000-0000-0000-0000-00000639a001');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000639b001","role":"authenticated"}', true);
set local role authenticated;
select results_eq(
  $$ select desde, aplicable_hoy, imposible, choca_ini from fn_pase_a_planilla_opciones('00000000-0000-0000-0000-00000639c002') $$,
  $$ values (fn_hoy_lima() - 5,  false, 'pago_marcado', fn_hoy_lima() - 10),
            (fn_hoy_lima() + 21, false, null::text,     null::date) $$,
  'con el pago del periodo ya marcado, su primer día se muestra bloqueado y dice con qué periodo choca');
select throws_like(
  $$ select fn_pase_a_planilla_programar('00000000-0000-0000-0000-00000639c002', fn_hoy_lima() - 5) $$,
  '%ya figura marcada como pagada%', 'DEBE BLOQUEAR: pasarla desde un periodo en que ya se le marcó el pago');
reset role;
insert into planilla_pago_persona_eventos (periodo_id, persona_id, grupo, tipo, monto, motivo, creado_por) values
  ('00000000-0000-0000-0000-00000639e003', '00000000-0000-0000-0000-00000639c002', 'rxh', 'desmarcado', 500, 'Marcada por error', '00000000-0000-0000-0000-00000639a001');
set local role authenticated;
select is(
  (select imposible from fn_pase_a_planilla_opciones('00000000-0000-0000-0000-00000639c002') where clase = 'primer_dia'),
  null, 'desmarcado el pago, su primer día vuelve a poder elegirse: manda el último evento');
reset role;

-- ── 7 · Un pago que llega después de programar ───────────────────────────
-- El grupo de honorarios del periodo abierto se paga: el pase de Antigua (para
-- el periodo que viene) no se ve afectado, pero a Nueva ya no se le puede
-- ofrecer su primer día.
insert into periodo_grupo_pago (periodo_id, grupo, estado, pagado_at) values
  ('00000000-0000-0000-0000-00000639e003', 'rxh', 'pagado', now());
set local role authenticated;
select results_eq(
  $$ select desde, clase from fn_pase_a_planilla_opciones('00000000-0000-0000-0000-00000639c002') $$,
  $$ values (fn_hoy_lima() + 21, 'periodo_siguiente') $$,
  'con un grupo del periodo ya pagado, ese periodo deja de ofrecerse: solo queda el que viene');
reset role;

select * from finish();
rollback;
