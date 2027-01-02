-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local.
-- Se corre así:   npx supabase test db
-- ============================================================================
-- 537_el_contrato_dice_desde_y_hasta_cuando_va_en_horarios.test.sql — la 0653
-- ============================================================================
-- Lo que hay que proteger:
-- (a) quien cobra por honorarios y tiene su pase a planilla programado sale desde la
--     FECHA del pase, aunque el pase todavía no se haya aplicado; sin pase, no sale;
-- (b) quien no continúa termina en su último día, y nadie más: quien tiene el contrato
--     que sigue —firmado o no— sale hasta el fin de ese contrato;
-- (c) a quien se le venció el contrato y sigue de alta NO se la borra del horario;
-- (d) la líder ve las fechas de su sede y nunca que alguien no continúa ni que falta
--     una firma; otra sede, o una integrante, no ven nada, y
-- (e) copiar la semana no le pone turno a nadie fuera de esas fechas.
-- Las fechas se arman desde el lunes que viene para que la copia caiga en días futuros.
-- ============================================================================
begin;
select plan(26);

insert into sedes (id, codigo, nombre, activa, tipo) values
  ('00000000-0000-0000-0000-000006510001', 'ZZH51', 'Sede de las fechas', true, 'tienda'),
  ('00000000-0000-0000-0000-000006510002', 'ZZH52', 'Otra sede',          true, 'tienda');

create function pg_temp.h(n int) returns date language sql as $$ select fn_hoy_lima() + n $$;
create function pg_temp.p(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000651c0' || lpad(n::text, 2, '0'))::uuid $$;

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, tipo_vinculo, fecha_fin_contrato) values
  ('00000000-0000-0000-0000-00000651a001', 'Do',        'Lab', '00000000-0000-0000-0000-000006510002', 'admin',           'x', '00000000-0000-0000-0000-00000651b001', '2023-01-01', 'planilla', null),
  ('00000000-0000-0000-0000-00000651a002', 'Lider',     'Lab', '00000000-0000-0000-0000-000006510001', 'supervisor_sede', 'x', '00000000-0000-0000-0000-00000651b002', '2023-01-01', 'planilla', fn_hoy_lima() + 3),
  ('00000000-0000-0000-0000-00000651a003', 'Integra',   'Lab', '00000000-0000-0000-0000-000006510001', 'integrante',      'x', '00000000-0000-0000-0000-00000651b003', '2023-01-01', 'planilla', null),
  (pg_temp.p(1),  'PaseAbierto',  'Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, fn_hoy_lima() - 20, 'rxh',         fn_hoy_lima() + 3),
  (pg_temp.p(2),  'SinPase',      'Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, fn_hoy_lima() - 20, 'rxh',         null),
  (pg_temp.p(3),  'PaseCancelado','Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, fn_hoy_lima() - 20, 'rxh',         null),
  (pg_temp.p(4),  'NoContinua',   'Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, '2024-01-01',       'planilla',    fn_hoy_lima() + 3),
  (pg_temp.p(5),  'SinFirmar',    'Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, '2024-01-01',       'planilla',    fn_hoy_lima() + 3),
  (pg_temp.p(6),  'Renovar',      'Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, '2024-01-01',       'planilla',    '2026-12-31'),
  (pg_temp.p(7),  'PorDecidir',   'Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, '2024-01-01',       'planilla',    fn_hoy_lima() + 60),
  (pg_temp.p(8),  'Lejos',        'Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, '2024-01-01',       'planilla',    fn_hoy_lima() + 61),
  (pg_temp.p(9),  'Vencido',      'Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, '2024-01-01',       'planilla',    fn_hoy_lima() - 1),
  (pg_temp.p(10), 'Indefinida',   'Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, '2024-01-01',       'planilla',    fn_hoy_lima() + 3),
  (pg_temp.p(11), 'PorIngresar',  'Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, fn_hoy_lima() + 5,  'planilla',    null),
  (pg_temp.p(12), 'YaPaso',       'Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, fn_hoy_lima() - 90, 'planilla',    null),
  (pg_temp.p(13), 'Practica',     'Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, fn_hoy_lima() - 90, 'practicante', fn_hoy_lima() + 3),
  (pg_temp.p(14), 'SoloAdendum',  'Lab', '00000000-0000-0000-0000-000006510001', 'integrante', 'x', null, '2024-01-01',       'planilla',    fn_hoy_lima() + 3),
  (pg_temp.p(15), 'DeOtraSede',   'Lab', '00000000-0000-0000-0000-000006510002', 'integrante', 'x', null, '2024-01-01',       'planilla',    null);

insert into pases_a_planilla (persona_id, desde, programado_por, aplicado_at, cancelado_at, cancelado_por, cancelado_motivo) values
  (pg_temp.p(1),  pg_temp.h(4),   '00000000-0000-0000-0000-00000651a001', null,  null,  null, null),
  (pg_temp.p(3),  pg_temp.h(4),   '00000000-0000-0000-0000-00000651a001', null,  now(), '00000000-0000-0000-0000-00000651a001', 'no va'),
  (pg_temp.p(12), pg_temp.h(-10), '00000000-0000-0000-0000-00000651a001', now(), null,  null, null);

insert into renovaciones_decision (persona_id, vence, decision, meses) values
  (pg_temp.p(4),  pg_temp.h(3), 'no_renovar', 6),
  (pg_temp.p(6),  '2026-12-31', 'renovar',    3),
  (pg_temp.p(13), pg_temp.h(3), 'no_renovar', 6),
  -- La decisión de un vencimiento viejo no vale para el de ahora.
  (pg_temp.p(7),  pg_temp.h(-200), 'no_renovar', 6);

insert into contratos_generados (persona_id, tipo, cargo, sede_id, remuneracion_mensual, fecha_inicio, fecha_fin, fecha_firma, documento_html, generado_por, registrado_por, anulado_at, anulado_por, anulado_motivo)
select x.persona, x.tipo, 'Asesora', '00000000-0000-0000-0000-000006510001', 1200, x.ini, x.fin, x.firma, '<p>lab</p>', '00000000-0000-0000-0000-00000651a001',
       case when x.firma is not null then '00000000-0000-0000-0000-00000651a001'::uuid end, x.anulado, case when x.anulado is not null then '00000000-0000-0000-0000-00000651a001'::uuid end, case when x.anulado is not null then 'no va' end
  from (values
    (pg_temp.p(1),  'nuevo',      pg_temp.h(4), pg_temp.h(93),  null::date,         null::timestamptz),
    (pg_temp.p(5),  'renovacion', pg_temp.h(4), pg_temp.h(180), null,               null),
    (pg_temp.p(4),  'renovacion', pg_temp.h(4), pg_temp.h(180), null,               now()),
    (pg_temp.p(10), 'indefinido', pg_temp.h(4), null,           pg_temp.h(0),       null),
    (pg_temp.p(14), 'adendum',    pg_temp.h(4), pg_temp.h(180), pg_temp.h(0),       null)
  ) x(persona, tipo, ini, fin, firma, anulado);
set session_replication_role = origin;

create function pg_temp.v(n int) returns text language sql as $$
  select coalesce((desde - fn_hoy_lima())::text, '·') || ' a ' || coalesce((hasta - fn_hoy_lima())::text, '·')
         || ' ' || coalesce(entra_por || ' ', '') || situacion || case when puede_decidir then ' decide' else '' end
    from fn_horarios_ventanas('00000000-0000-0000-0000-000006510001') where persona_id = pg_temp.p(n) $$;

-- ── DO: desde cuándo ─────────────────────────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000651b001","role":"authenticated"}', true);
select is(pg_temp.v(1), '4 a 93 pase sin_firmar', 'EL DEFECTO: por honorarios con el pase programado sale desde la fecha del pase, hasta el fin de su contrato de trabajo');
select is(pg_temp.v(2), null, 'por honorarios sin pase no lleva horario: no sale');
select is(pg_temp.v(3), null, 'con el pase cancelado tampoco');
select is(pg_temp.v(12), '-10 a · pase sin_contrato', 'quien ya pasó conserva la fecha en que empezó por planilla, y se dice que falta su contrato');
select is(pg_temp.v(11), '5 a · ingreso sin_fecha', 'quien todavía no ingresa sale desde su primer día');

-- ── DO: hasta cuándo ─────────────────────────────────────────────────────────
select is(pg_temp.v(4), '· a 3 no_continua decide', 'EL OTRO DEFECTO: quien no continúa termina en su último día');
select is(pg_temp.v(13), '· a 3 no_continua decide', 'también una practicante');
select is(pg_temp.v(5), '· a 180 sin_firmar', 'con la renovación generada y sin firmar sigue contando, y no se decide dos veces');
select is((select hasta from fn_horarios_ventanas('00000000-0000-0000-0000-000006510001') where persona_id = pg_temp.p(6)), '2027-03-31'::date, 'renovar 3 meses desde el 31 de diciembre llega al 31 de marzo');
select is(pg_temp.v(7), '· a 60 por_decidir decide', 'a 60 días sin decidir, su contrato es el límite y pide decisión; la decisión de otra fecha no vale');
select is(pg_temp.v(8), '· a 61 contrato decide', 'a 61 días todavía no la pide');
select is(pg_temp.v(9), '· a · vencido', 'DEBE QUEDARSE: con el contrato vencido y de alta no se la borra del horario');
select is(pg_temp.v(10), '· a · contrato', 'con un indefinido firmado no hay último día');
select is(pg_temp.v(14), '· a 3 por_decidir decide', 'un adendum no es un contrato que sigue');
select is((select count(*)::int from fn_horarios_ventanas('00000000-0000-0000-0000-000006510001')), 14, 'una fila por persona de la sede');
select ok((select bool_or(persona_id = pg_temp.p(15)) and bool_or(persona_id = pg_temp.p(5)) from fn_horarios_ventanas()), 'sin sede, DO las recibe todas');

-- ── La líder ─────────────────────────────────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000651b002","role":"authenticated"}', true);
select is(pg_temp.v(4), '· a 3 contrato', 'la líder ve la fecha, no que no continúa');
select is(pg_temp.v(5) || ' / ' || pg_temp.v(9), '· a 180 contrato / · a · sin_fecha', 'ni que falta firmar o que está vencido');
select ok((select bool_and(vence is null and not puede_decidir and situacion in ('contrato', 'sin_fecha')) from fn_horarios_ventanas()), 'en ninguna fila');
select ok((select bool_and(persona_id <> pg_temp.p(15)) and count(*) = 14 from fn_horarios_ventanas()), 'y solo las de su sede, aunque no la pida');
select throws_ok($$ select * from fn_horarios_ventanas('00000000-0000-0000-0000-000006510002') $$, 'P0001', 'Solo puedes ver el equipo de tu sede.', 'DEBE BLOQUEAR: otra sede');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000651b003","role":"authenticated"}', true);
select throws_like($$ select * from fn_horarios_ventanas() $$, 'Solo la líder de equipo%', 'DEBE BLOQUEAR: una integrante');
select ok(not has_function_privilege('anon', 'fn_horarios_ventanas(uuid)', 'EXECUTE'), 'ni quien no inició sesión');

-- ── Copiar la semana ─────────────────────────────────────────────────────────
-- La semana de origen es la que empieza el lunes que viene; se copia a la siguiente. Las dos personas llevan
-- su último (o primer) día en el miércoles de la semana de destino.
create function pg_temp.lun() returns date language sql as $$ select date_trunc('week', fn_hoy_lima())::date + 7 $$;
set session_replication_role = replica;
update personas set fecha_fin_contrato = pg_temp.lun() + 9 where id = pg_temp.p(4);
update renovaciones_decision set vence = pg_temp.lun() + 9 where persona_id = pg_temp.p(4);
update pases_a_planilla set desde = pg_temp.lun() + 9 where persona_id = pg_temp.p(1);
update contratos_generados set fecha_inicio = pg_temp.lun() + 9 where persona_id = pg_temp.p(1);
insert into turnos (persona_id, fecha, hora_entrada, hora_salida, es_descanso)
select q, pg_temp.lun() + d, '08:00', '14:00', false from unnest(array[pg_temp.p(1), pg_temp.p(4)]) q, generate_series(0, 4) d;
set session_replication_role = origin;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000651b001","role":"authenticated"}', true);
create temporary table _copia as select * from fn_copiar_semana_anterior('00000000-0000-0000-0000-000006510001', pg_temp.lun() + 7);
select is((select string_agg((fecha - pg_temp.lun() - 7) || ':' || split_part(resultado, ':', 1), ' ' order by fecha) from _copia where persona_id = pg_temp.p(4)),
  '0:copiado 1:copiado 2:copiado 3:fuera 4:fuera', 'a quien termina el miércoles se le copia hasta el miércoles');
select is((select string_agg((fecha - pg_temp.lun() - 7) || ':' || split_part(resultado, ':', 1), ' ' order by fecha) from _copia where persona_id = pg_temp.p(1)),
  '0:fuera 1:fuera 2:copiado 3:copiado 4:copiado', 'y a quien entra el miércoles, desde el miércoles');
select is((select count(*)::int from turnos where persona_id = pg_temp.p(4) and fecha > pg_temp.lun() + 9), 0, 'no queda ningún turno puesto después de su último día');

select * from finish();
rollback;
