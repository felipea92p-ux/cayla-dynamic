-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local.
-- Se corre así:   npx supabase test db
-- ============================================================================
-- 538_el_borrador_acepta_a_quien_ya_paso_a_planilla.test.sql — la 0654
-- ============================================================================
-- Lo que hay que proteger: que el borrador de una semana se guarde con quien pasa de
-- honorarios a planilla desde la fecha de su pase, aunque el pase no se haya aplicado, y
-- que NO se abra de más: ni el día anterior, ni sin pase, ni con el pase cancelado.
-- El pase cae el miércoles de la semana que viene.
-- ============================================================================
begin;
select plan(7);

create function pg_temp.lun() returns date language sql as $$ select date_trunc('week', fn_hoy_lima())::date + 7 $$;
create function pg_temp.p(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000654c00' || n)::uuid $$;
create function pg_temp.guarda(n int, dias int[]) returns uuid language sql as $$
  select fn_turnos_borrador_guardar('00000000-0000-0000-0000-000006540001', pg_temp.lun(),
    (select jsonb_agg(jsonb_build_object('persona_id', pg_temp.p(n), 'fecha', pg_temp.lun() + d, 'entrada', '09:00', 'salida', '15:00')) from unnest(dias) d)) $$;

insert into sedes (id, codigo, nombre, activa, tipo) values ('00000000-0000-0000-0000-000006540001', 'ZZB54', 'Sede del borrador', true, 'tienda');
set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, tipo_vinculo) values
  ('00000000-0000-0000-0000-00000654a001', 'Do', 'Lab', '00000000-0000-0000-0000-000006540001', 'admin', 'x', '00000000-0000-0000-0000-00000654b001', '2023-01-01', 'planilla'),
  (pg_temp.p(1), 'ConPase',   'Lab', '00000000-0000-0000-0000-000006540001', 'integrante', 'x', null, fn_hoy_lima() - 20, 'rxh'),
  (pg_temp.p(2), 'SinPase',   'Lab', '00000000-0000-0000-0000-000006540001', 'integrante', 'x', null, fn_hoy_lima() - 20, 'rxh'),
  (pg_temp.p(3), 'Cancelado', 'Lab', '00000000-0000-0000-0000-000006540001', 'integrante', 'x', null, fn_hoy_lima() - 20, 'rxh');
insert into pases_a_planilla (persona_id, desde, programado_por, cancelado_at, cancelado_por, cancelado_motivo) values
  (pg_temp.p(1), pg_temp.lun() + 2, '00000000-0000-0000-0000-00000654a001', null, null, null),
  (pg_temp.p(3), pg_temp.lun() + 2, '00000000-0000-0000-0000-00000654a001', now(), '00000000-0000-0000-0000-00000654a001', 'no va');
set session_replication_role = origin;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000654b001","role":"authenticated"}', true);

select lives_ok($$ select pg_temp.guarda(1, '{2,3,4}') $$, 'EL DEFECTO: con el pase programado para el miércoles, el borrador se guarda de miércoles a viernes');
select is((select count(*)::int from turnos_borrador_dias where persona_id = pg_temp.p(1)), 3, 'y quedan sus tres días');
select throws_like($$ select pg_temp.guarda(1, '{1}') $$, '%no le corresponde horario%', 'DEBE BLOQUEAR: el martes todavía es por honorarios');
select throws_like($$ select pg_temp.guarda(1, '{1,2,3}') $$, '%no le corresponde horario%', 'DEBE BLOQUEAR: basta un día de antes para no guardar a medias');
select is((select count(*)::int from turnos_borrador_dias where persona_id = pg_temp.p(1)), 3, 'y lo guardado no se toca');
select throws_like($$ select pg_temp.guarda(2, '{3}') $$, '%no le corresponde horario%', 'DEBE BLOQUEAR: por honorarios sin pase');
select throws_like($$ select pg_temp.guarda(3, '{3}') $$, '%no le corresponde horario%', 'DEBE BLOQUEAR: con el pase cancelado');

select * from finish();
rollback;
