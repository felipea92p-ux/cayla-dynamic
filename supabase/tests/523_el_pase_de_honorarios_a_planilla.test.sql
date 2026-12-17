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
--     y que cancelarlo exija un motivo,
-- (d) que nadie fuera de DO lo vea ni lo toque,
-- (e) que aplicar sea todo o nada: el vínculo cambia, la locación que seguía
--     abierta se cierra, la fecha de término de su etapa por honorarios se
--     quita, queda el rastro y la fecha de ingreso NO se mueve, y
-- (f) que aplicar se NIEGUE si entre programar y aplicar apareció un pago, y
--     que la tarea de la madrugada solo aplique los que ya se pueden aplicar, y
-- (g) que quien tiene un pase programado entre al tablero de contratos de
--     trabajo —para generarle y firmarle el suyo antes del pase— sin que su
--     fecha de término por honorarios lo haga pasar por riesgo del art. 77, y
-- (h) que Equipo ya no pueda pasar a nadie de honorarios a planilla de golpe,
--     ni a preselección (que de ahí pasa a planilla en un segundo paso), sin
--     tocar los demás cambios de vínculo.
-- Las fechas se arman desde `fn_hoy_lima()`. Los periodos duran 31 días para
-- que dos nunca terminen en el mismo mes (`periodos_etiqueta_unica`).
-- ============================================================================
begin;
select plan(78);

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
  -- Para «aplicar»: una con el botón y otra a la que se le marca un pago después de programar.
  ('00000000-0000-0000-0000-00000639c004', 'Boton',   'Rxh', '00000000-0000-0000-0000-000006390001', 'integrante', 'x', null, fn_hoy_lima() - 5,   'rxh', null),
  ('00000000-0000-0000-0000-00000639c005', 'Tarde',   'Rxh', '00000000-0000-0000-0000-000006390001', 'integrante', 'x', null, fn_hoy_lima() - 5,   'rxh', null),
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

-- ── 6a · La puerta vieja se cierra ───────────────────────────────────────
set local role authenticated;
select throws_ok(
  $$ select fn_set_tipo_vinculo('00000000-0000-0000-0000-00000639c002', 'planilla') $$,
  'P0001',
  'De honorarios a planilla se pasa con fecha, para no dejar un mes pagado a medias: en Contratos › Recibo por honorarios, abre a la persona y elige «Pasa a planilla».',
  'DEBE BLOQUEAR: Equipo ya no pasa a nadie de honorarios a planilla de golpe');
select throws_ok(
  $$ select fn_set_tipo_vinculo('00000000-0000-0000-0000-00000639c002', 'prueba') $$,
  'P0001',
  'De honorarios a preselección no se pasa: quien cobra por honorarios ya trabaja en CAYLA. Para que entre a planilla, en Contratos › Recibo por honorarios, abre a la persona y elige «Pasa a planilla».',
  'DEBE BLOQUEAR: tampoco por preselección, que de ahí pasa a planilla en un segundo paso');
select lives_ok(
  $$ select fn_set_tipo_vinculo('00000000-0000-0000-0000-00000639d001', 'rxh') $$,
  'los demás cambios siguen: de planilla a honorarios');
select lives_ok(
  $$ select fn_set_tipo_vinculo('00000000-0000-0000-0000-00000639c005', 'practicante') $$,
  'y de honorarios a practicante, que sí se usa');
reset role;
select is((select tipo_vinculo from personas where id = '00000000-0000-0000-0000-00000639c005'), 'practicante',
  'la practicante quedó como practicante');
update personas set tipo_vinculo = 'rxh', practicante_modalidad = null where id = '00000000-0000-0000-0000-00000639c005';
select is((select tipo_vinculo from personas where id = '00000000-0000-0000-0000-00000639c002'), 'rxh',
  'y la persona a la que se le negó sigue por honorarios');
-- DePlanilla vuelve a como estaba, para lo que sigue.
update personas set tipo_vinculo = 'planilla' where id = '00000000-0000-0000-0000-00000639d001';

-- ── 6b · El contrato de trabajo, antes del pase ──────────────────────────
-- Antigua tiene su pase programado y sigue por honorarios. Su ficha trae una
-- fecha de término de esa etapa, ya vencida, y marcó después: para el art. 77
-- eso sería «desnaturalizado», y no lo es — no tiene contrato de trabajo.
update personas set fecha_fin_contrato = fn_hoy_lima() - 3 where id = '00000000-0000-0000-0000-00000639c001';
insert into marcajes (client_uuid, persona_id, sede_id, tipo, timestamp_marca) values
  (gen_random_uuid(), '00000000-0000-0000-0000-00000639c001', '00000000-0000-0000-0000-000006390001', 'entrada',
   ((fn_hoy_lima() - 1)::text || ' 09:00-05')::timestamptz);
set local role authenticated;
select results_eq(
  $$ select persona, estado from fn_contratos_tablero() where persona in ('Antigua Rxh', 'Otra Rxh', 'DePlanilla Lab') order by persona $$,
  $$ values ('Antigua Rxh', 'sin_contrato'), ('DePlanilla Lab', 'sin_contrato') $$,
  'quien tiene un pase programado entra al tablero de contratos como «sin contrato»; quien sigue por honorarios sin pase, no');
reset role;
-- Se le genera su contrato de trabajo: pasa a «pendiente de firma».
insert into contratos_generados (id, persona_id, tipo, cargo, sede_id, remuneracion_mensual, fecha_inicio, fecha_fin,
                                 documento_html, generado_por) values
  ('00000000-0000-0000-0000-000006397001', '00000000-0000-0000-0000-00000639c001', 'nuevo', 'Asesora',
   '00000000-0000-0000-0000-000006390001', 1500, fn_hoy_lima() + 21, fn_hoy_lima() + 200, '<p>contrato</p>',
   '00000000-0000-0000-0000-00000639a001');
set local role authenticated;
select results_eq(
  $$ select estado from fn_contratos_tablero() where persona = 'Antigua Rxh' $$,
  $$ values ('sin_firmar') $$,
  'y con su contrato de trabajo generado, como «pendiente de firma»');
reset role;
update personas set fecha_fin_contrato = null where id = '00000000-0000-0000-0000-00000639c001';

-- ── 7 · Aplicar: todo o nada ─────────────────────────────────────────────
-- Otra venía por honorarios de antes, con una locación FIRMADA que llega más
-- allá del pase y una fecha de término en su ficha. Pasa desde el inicio del
-- periodo abierto: se aplica en el acto.
insert into contratos_locacion (id, persona_id, servicio, fecha_inicio, fecha_fin, fecha_firma, storage_path,
                                nombre_archivo, mime, bytes, registrado_por) values
  ('00000000-0000-0000-0000-00000639f001', '00000000-0000-0000-0000-00000639c003', 'Atención en tienda',
   fn_hoy_lima() - 60, fn_hoy_lima() + 30, fn_hoy_lima() - 60, '63900000-0000-0000-0000-000000000001.pdf',
   'contrato.pdf', 'application/pdf', 1000, '00000000-0000-0000-0000-00000639a001'),
  -- Y una vieja que ya terminó sola: no se toca.
  ('00000000-0000-0000-0000-00000639f002', '00000000-0000-0000-0000-00000639c003', 'Atención en tienda',
   fn_hoy_lima() - 100, fn_hoy_lima() - 61, fn_hoy_lima() - 100, '63900000-0000-0000-0000-000000000002.pdf',
   'contrato.pdf', 'application/pdf', 1000, '00000000-0000-0000-0000-00000639a001');
-- Nueva tiene una locación GENERADA que no llegó a firmar.
insert into contratos_locacion (id, persona_id, servicio, fecha_inicio, fecha_fin, documento_html, honorarios,
                                periodicidad, ruc_locador, firma_empresa, firmante_empresa_id, registrado_por) values
  ('00000000-0000-0000-0000-00000639f003', '00000000-0000-0000-0000-00000639c002', 'Atención en tienda',
   fn_hoy_lima() - 5, fn_hoy_lima() + 100, '<p>Contrato</p>', 1500, 'mensual', '10700000011',
   'data:image/png;base64,AAAA', '00000000-0000-0000-0000-00000639a001', '00000000-0000-0000-0000-00000639a001');
-- Otra tuvo hace tiempo un contrato de trabajo, ya terminado: no es de esta etapa.
insert into contratos_generados (id, persona_id, tipo, cargo, sede_id, remuneracion_mensual, fecha_inicio, fecha_fin,
                                 documento_html, generado_por, fecha_firma, registrado_por) values
  ('00000000-0000-0000-0000-000006397003', '00000000-0000-0000-0000-00000639c003', 'nuevo', 'Asesora',
   '00000000-0000-0000-0000-000006390001', 1500, fn_hoy_lima() - 400, fn_hoy_lima() - 200, '<p>viejo</p>',
   '00000000-0000-0000-0000-00000639a001', fn_hoy_lima() - 400, '00000000-0000-0000-0000-00000639a001');
update personas set fecha_fin_contrato = fn_hoy_lima() + 30 where id = '00000000-0000-0000-0000-00000639c003';

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000639b001","role":"authenticated"}', true);
set local role authenticated;
select is(
  fn_pase_a_planilla_programar('00000000-0000-0000-0000-00000639c003', fn_hoy_lima() - 10) ->> 'aplicado', 'true',
  'si no hay nada que esperar, programar aplica el pase en el acto');
select results_eq(
  $$ select persona, estado, aplicado_solo from fn_pases_a_planilla_tablero() where persona = 'Otra Rxh' $$,
  $$ values ('Otra Rxh', 'aplicado', false) $$,
  'el tablero lo muestra aplicado, y por una persona');
select throws_ok(
  $$ select fn_pase_a_planilla_cancelar((select id from fn_pases_a_planilla_tablero() where persona = 'Otra Rxh'), 'Me equivoqué') $$,
  'P0001', 'Ese pase ya se aplicó: la persona ya está en planilla.', 'DEBE BLOQUEAR: cancelar un pase ya aplicado');
select throws_ok(
  $$ select fn_pase_a_planilla_aplicar((select id from fn_pases_a_planilla_tablero() where persona = 'Otra Rxh')) $$,
  'P0001', 'Ese pase ya se aplicó.', 'DEBE BLOQUEAR: aplicar dos veces');
reset role;

select results_eq(
  $$ select tipo_vinculo, en_planilla, fecha_ingreso, fecha_fin_contrato from personas where id = '00000000-0000-0000-0000-00000639c003' $$,
  $$ values ('planilla', true, fn_hoy_lima() - 100, null::date) $$,
  'el vínculo pasa a planilla, la fecha de ingreso NO se mueve y la fecha de término de su etapa por honorarios se quita (un contrato de trabajo viejo, ya terminado, no la sostiene)');
select results_eq(
  $$ select terminado_el, terminado_por, terminado_motivo from contratos_locacion where id = '00000000-0000-0000-0000-00000639f001' $$,
  $$ values (fn_hoy_lima() - 11, '00000000-0000-0000-0000-00000639a001'::uuid,
             'Pasa a planilla desde el ' || to_char(fn_hoy_lima() - 10, 'DD/MM/YYYY') || '.') $$,
  'la locación firmada que seguía abierta se termina la víspera del pase, con su motivo');
select is((select terminado_el from contratos_locacion where id = '00000000-0000-0000-0000-00000639f002'), null,
  'la locación que ya había terminado sola no se toca');
select results_eq(
  $$ select campo_modificado, valor_anterior, valor_nuevo, corregido_por from correcciones_auditoria
      where persona_id = '00000000-0000-0000-0000-00000639c003' order by campo_modificado $$,
  $$ values ('personas.fecha_fin_contrato', to_char(fn_hoy_lima() + 30, 'YYYY-MM-DD'), null::text, '00000000-0000-0000-0000-00000639a001'::uuid),
            ('personas.tipo_vinculo', 'rxh', 'planilla', '00000000-0000-0000-0000-00000639a001'::uuid) $$,
  'quedan los dos rastros, a nombre de quien lo hizo');
select is(
  (select row(de_tipo, a_tipo, origen)::text from seguros_cambios where persona_id = '00000000-0000-0000-0000-00000639c003'),
  row(null::text, 'essalud', 'vinculo')::text,
  'y el pase deja anotado su seguro: de «sin seguro» a EsSalud (el disparador de seguros escucha la columna)');
select results_eq(
  $$ select aplicado_at is not null, aplicado_por from pases_a_planilla where persona_id = '00000000-0000-0000-0000-00000639c003' $$,
  $$ values (true, '00000000-0000-0000-0000-00000639a001'::uuid) $$,
  'y el pase queda aplicado por ella');

-- ── 8 · Aplicar se niega si todavía falta algo ───────────────────────────
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000639b001","role":"authenticated"}', true);
set local role authenticated;
select throws_like(
  $$ select fn_pase_a_planilla_aplicar((select id from fn_pases_a_planilla_tablero() where persona = 'Antigua Rxh')) $$,
  '%falta pagar del todo el periodo%', 'DEBE BLOQUEAR: aplicar con el periodo anterior sin pagar del todo');
select throws_ok(
  $$ select fn_pase_a_planilla_aplicar_interno(gen_random_uuid(), '00000000-0000-0000-0000-00000639a001', false) $$,
  '42501', null, 'el núcleo no se llama desde un cliente');
select throws_ok($$ select fn_pases_a_planilla_aplicar_pendientes() $$, '42501', null, 'ni la tarea de la madrugada');
reset role;
select is((select tipo_vinculo from personas where id = '00000000-0000-0000-0000-00000639c001'), 'rxh',
  'y la persona del pase que no se pudo aplicar sigue por honorarios');
-- El periodo anterior ya está pagado, pero la fecha no llegó: tampoco.
update periodos_planilla set estado = 'pagado', pagado_at = now() where id = '00000000-0000-0000-0000-00000639e003';
select throws_like(
  $$ select fn_pase_a_planilla_aplicar_interno((select id from pases_a_planilla where persona_id = '00000000-0000-0000-0000-00000639c001' and cancelado_at is null),
                                               '00000000-0000-0000-0000-00000639a001', false) $$,
  '%el pase es para el%', 'DEBE BLOQUEAR: aplicar antes de su fecha, aunque lo anterior ya esté pagado');
update periodos_planilla set estado = 'abierto', pagado_at = null where id = '00000000-0000-0000-0000-00000639e003';

-- ── 9 · Tres pases listos, escritos como los dejaría «programar» un día antes ─
-- (programar los habría aplicado en el acto; así se prueban el botón, la tarea
-- y el pago que aparece entre programar y aplicar).
insert into pases_a_planilla (id, persona_id, desde, programado_por) values
  ('00000000-0000-0000-0000-000006399002', '00000000-0000-0000-0000-00000639c002', fn_hoy_lima() - 5, '00000000-0000-0000-0000-00000639a001'),
  ('00000000-0000-0000-0000-000006399004', '00000000-0000-0000-0000-00000639c004', fn_hoy_lima() - 5, '00000000-0000-0000-0000-00000639a001'),
  ('00000000-0000-0000-0000-000006399005', '00000000-0000-0000-0000-00000639c005', fn_hoy_lima() - 5, '00000000-0000-0000-0000-00000639a001');
-- Boton ya firmó su contrato de trabajo, que empieza con el pase: la fecha de
-- término de su ficha la puso ese contrato.
insert into contratos_generados (id, persona_id, tipo, cargo, sede_id, remuneracion_mensual, fecha_inicio, fecha_fin,
                                 documento_html, generado_por, fecha_firma, registrado_por) values
  ('00000000-0000-0000-0000-000006397004', '00000000-0000-0000-0000-00000639c004', 'nuevo', 'Asesora',
   '00000000-0000-0000-0000-000006390001', 1500, fn_hoy_lima() - 5, fn_hoy_lima() + 180, '<p>contrato</p>',
   '00000000-0000-0000-0000-00000639a001', fn_hoy_lima() - 5, '00000000-0000-0000-0000-00000639a001');
update personas set fecha_fin_contrato = fn_hoy_lima() + 180 where id = '00000000-0000-0000-0000-00000639c004';
-- A Tarde se le marca el pago del periodo DESPUÉS de programado su pase.
insert into planilla_pago_persona_eventos (periodo_id, persona_id, grupo, tipo, monto, creado_por) values
  ('00000000-0000-0000-0000-00000639e003', '00000000-0000-0000-0000-00000639c005', 'rxh', 'marcado', 500, '00000000-0000-0000-0000-00000639a001');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000639b002","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ select fn_pase_a_planilla_aplicar('00000000-0000-0000-0000-000006399004') $$,
  'P0001', 'Solo Desarrollo Organizacional aplica un pase a planilla.', 'DEBE BLOQUEAR: una integrante no aplica un pase');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000639b001","role":"authenticated"}', true);
set local role authenticated;
select results_eq(
  $$ select persona, estado, imposible from fn_pases_a_planilla_tablero() where persona in ('Boton Rxh', 'Tarde Rxh', 'Nueva Rxh') order by persona $$,
  $$ values ('Boton Rxh', 'lista', null::text), ('Nueva Rxh', 'lista', null::text), ('Tarde Rxh', 'imposible', 'pago_marcado') $$,
  'el tablero distingue el pase listo del que un pago marcado dejó sin poder aplicarse');
select throws_like(
  $$ select fn_pase_a_planilla_aplicar('00000000-0000-0000-0000-000006399005') $$,
  '%ya figura marcada como pagada%', 'DEBE BLOQUEAR: aplicar con un pago marcado después de programar');
select lives_ok(
  $$ select fn_pase_a_planilla_aplicar('00000000-0000-0000-0000-000006399004') $$,
  '«Aplicar ahora» aplica el que está listo');
reset role;
select is((select tipo_vinculo from personas where id = '00000000-0000-0000-0000-00000639c004'), 'planilla',
  'y la persona queda en planilla');
select is((select fecha_fin_contrato from personas where id = '00000000-0000-0000-0000-00000639c004'), fn_hoy_lima() + 180,
  'si ya firmó su contrato de trabajo, la fecha de término que puso ese contrato se queda');
select is_empty(
  $$ select 1 from correcciones_auditoria where persona_id = '00000000-0000-0000-0000-00000639c004' and campo_modificado = 'personas.fecha_fin_contrato' $$,
  'y no se anota un cambio que no hubo');
select is((select tipo_vinculo from personas where id = '00000000-0000-0000-0000-00000639c005'), 'rxh',
  'la del pago marcado sigue por honorarios: no quedó a medias');

-- ── 10 · La tarea de la madrugada ────────────────────────────────────────
-- Sin sesión: como la corre pg_cron. Quedan tres pases abiertos: el de Nueva
-- (listo), el de Antigua (espera pago y fecha) y el de Tarde (imposible).
select set_config('request.jwt.claims', '', true);
select is(fn_pases_a_planilla_aplicar_pendientes(), 1, 'la tarea aplica solo el que ya se puede aplicar');
select results_eq(
  $$ select p.nombres, p.tipo_vinculo from personas p
      where p.id in ('00000000-0000-0000-0000-00000639c001', '00000000-0000-0000-0000-00000639c002', '00000000-0000-0000-0000-00000639c005')
      order by p.nombres $$,
  $$ values ('Antigua', 'rxh'), ('Nueva', 'planilla'), ('Tarde', 'rxh') $$,
  'los que todavía esperan algo se quedan como estaban');
select results_eq(
  $$ select aplicado_at is not null, aplicado_por from pases_a_planilla where id = '00000000-0000-0000-0000-000006399002' $$,
  $$ values (true, null::uuid) $$,
  'un pase aplicado por la tarea no tiene quién lo aplicó');
select results_eq(
  $$ select corregido_por, motivo like '%Se aplicó solo%' from correcciones_auditoria
      where persona_id = '00000000-0000-0000-0000-00000639c002' and campo_modificado = 'personas.tipo_vinculo' $$,
  $$ values ('00000000-0000-0000-0000-00000639a001'::uuid, true) $$,
  'pero el rastro va a nombre de quien lo programó, y dice que se aplicó solo');
select results_eq(
  $$ select anulado_at is not null, anulado_por, terminado_el from contratos_locacion where id = '00000000-0000-0000-0000-00000639f003' $$,
  $$ values (true, '00000000-0000-0000-0000-00000639a001'::uuid, null::date) $$,
  'la locación generada que no llegó a firmarse se anula: nunca valió');
select is(fn_pases_a_planilla_aplicar_pendientes(), 0, 'y correrla otra vez no aplica nada más');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000639b001","role":"authenticated"}', true);
set local role authenticated;
select results_eq(
  $$ select persona, estado, aplicado_solo from fn_pases_a_planilla_tablero() where persona = 'Nueva Rxh' $$,
  $$ values ('Nueva Rxh', 'aplicado', true) $$,
  'el tablero dice que ese se aplicó solo');
reset role;

-- Quien ya pasó a planilla no puede tener otro pase.
set local role authenticated;
select throws_ok(
  $$ select fn_pase_a_planilla_programar('00000000-0000-0000-0000-00000639c002', fn_hoy_lima() + 21) $$,
  'P0001', 'Esa persona no figura por honorarios: no hay pase que programar.', 'DEBE BLOQUEAR: un pase para quien ya está en planilla');
reset role;

-- Y si alguien la devuelve a honorarios, su pase aplicado deja de anunciarse.
update personas set tipo_vinculo = 'rxh' where id = '00000000-0000-0000-0000-00000639c004';
set local role authenticated;
select is_empty(
  $$ select 1 from fn_pases_a_planilla_tablero() where persona = 'Boton Rxh' $$,
  'un pase aplicado deja de mostrarse si la persona volvió a honorarios');
reset role;

-- Vuelve a pasar: en la lista sale una vez, no una por cada pase que tuvo.
insert into pases_a_planilla (id, persona_id, desde, programado_por) values
  ('00000000-0000-0000-0000-000006399014', '00000000-0000-0000-0000-00000639c004', fn_hoy_lima() - 5, '00000000-0000-0000-0000-00000639a001');
select fn_pase_a_planilla_aplicar_interno('00000000-0000-0000-0000-000006399014', '00000000-0000-0000-0000-00000639a001', false);
set local role authenticated;
select is(
  (select count(*) from fn_pases_a_planilla_tablero() where persona = 'Boton Rxh'), 1::bigint,
  'quien pasó, volvió y pasó otra vez sale una sola vez en la lista');
reset role;

-- ── 11 · Un pago del grupo que llega después de programar ────────────────
-- El grupo de honorarios del periodo abierto se paga. A Tarde ya no se le
-- puede ofrecer su primer día, y su pase pasa a chocar con el pago del grupo,
-- que manda sobre la marca de la persona.
insert into periodo_grupo_pago (periodo_id, grupo, estado, pagado_at) values
  ('00000000-0000-0000-0000-00000639e003', 'rxh', 'pagado', now());
set local role authenticated;
select results_eq(
  $$ select estado, imposible, choca_ini from fn_pases_a_planilla_tablero() where persona = 'Tarde Rxh' $$,
  $$ values ('imposible', 'mes_con_pago', fn_hoy_lima() - 10) $$,
  'con un grupo del periodo ya pagado, el pase programado dentro de ese periodo queda imposible');
select throws_like(
  $$ select fn_pase_a_planilla_aplicar('00000000-0000-0000-0000-000006399005') $$,
  '%ya hay pagos hechos%', 'DEBE BLOQUEAR: aplicarlo dejaría el periodo pagado a medias');
select lives_ok(
  $$ select fn_pase_a_planilla_cancelar('00000000-0000-0000-0000-000006399005', 'El periodo ya se pagó por honorarios') $$,
  'la salida es cancelarlo');
select results_eq(
  $$ select desde, clase from fn_pase_a_planilla_opciones('00000000-0000-0000-0000-00000639c005') $$,
  $$ values (fn_hoy_lima() + 21, 'periodo_siguiente') $$,
  'y programar otro: ese periodo deja de ofrecerse, solo queda el que viene');
reset role;

select * from finish();
rollback;
