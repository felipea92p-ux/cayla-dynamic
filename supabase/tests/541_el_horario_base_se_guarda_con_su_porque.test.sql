-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 541_el_horario_base_se_guarda_con_su_porque.test.sql
-- ============================================================================
-- La 0657. Lo que no puede pasar: que cambiar «los viernes» le ponga turno a un
-- viernes feriado que nadie eligió, que a unas les quede el horario nuevo y a otras
-- no, y que el motivo de un cambio se pegue al rastro de otro.
-- ============================================================================
begin;
select plan(17);

insert into sedes (id, codigo, nombre, activa, tipo) values
  ('00000000-0000-0000-0000-000000054000', 'ZZBAS', 'Sede de laboratorio', true, 'tienda'),
  ('00000000-0000-0000-0000-000000054001', 'ZZBA2', 'Otra sede de laboratorio', true, 'tienda');
set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado, tipo_vinculo) values
  ('00000000-0000-0000-0000-000000054011', 'BasLider', 'Lab', '00000000-0000-0000-0000-000000054000', 'supervisor_sede', 'x', '00000000-0000-0000-0000-0000000540a1', '2024-01-01', 'activo', 'planilla'),
  ('00000000-0000-0000-0000-000000054012', 'BasA', 'Lab', '00000000-0000-0000-0000-000000054000', 'integrante', 'x', null, '2024-01-01', 'activo', 'planilla'),
  ('00000000-0000-0000-0000-000000054013', 'BasB', 'Lab', '00000000-0000-0000-0000-000000054000', 'integrante', 'x', null, '2024-01-01', 'activo', 'planilla'),
  ('00000000-0000-0000-0000-000000054014', 'BasNueva', 'Lab', '00000000-0000-0000-0000-000000054000', 'integrante', 'x', null, '2024-01-01', 'activo', 'planilla'),
  ('00000000-0000-0000-0000-000000054016', 'BasOtra', 'Lab', '00000000-0000-0000-0000-000000054001', 'integrante', 'x', null, '2024-01-01', 'activo', 'planilla');
set session_replication_role = origin;
delete from feriados where fecha between fn_hoy_lima() and fn_hoy_lima() + 200;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000540a1', true);

create function pg_temp.q(letra text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000540' || case letra when 'A' then '12' when 'B' then '13' when 'N' then '14' else '16' end)::uuid $$;
/** El lunes de la semana n (0 = dentro de tres semanas), más d días. */
create function pg_temp.f(n int, d int default 0) returns date language sql as $$ select date_trunc('week', fn_hoy_lima())::date + 21 + n * 7 + d $$;
/** Un día sin fecha: el de la semana de 2001 que usa la pantalla. 0 = lunes. */
create function pg_temp.c(letra text, d int, e text default null, s text default null, m int default null) returns jsonb language sql as $$
  select jsonb_build_object('persona_id', pg_temp.q(letra), 'fecha', date '2001-01-01' + d, 'entrada', e, 'salida', s, 'refrigerio', m) $$;
create function pg_temp.base(letra text, f date) returns text language sql as $$
  select coalesce((select coalesce(to_char(entrada, 'HH24:MI') || '–' || to_char(salida, 'HH24:MI') || case when refrigerio > 0 then ' r' || refrigerio else '' end, 'descansa') from fn_horario_base_del_dia(pg_temp.q(letra), f)), 'sin horario') $$;
create function pg_temp.turno(letra text, f date) returns text language sql as $$
  select coalesce((select fn_turno_texto(es_descanso, hora_entrada, hora_salida) from turnos where persona_id = pg_temp.q(letra) and fecha = f), 'manda la base') $$;
create function pg_temp.porque(letra text) returns text language sql as $$
  select string_agg(motivo, ' | ' order by motivo) from correcciones_auditoria where persona_id = pg_temp.q(letra) and campo_modificado = 'horarios_asignados' and motivo <> 'lab' $$;

-- A y B: lunes a viernes 07:45–16:30 con 60 de almuerzo. La nueva no tiene ninguno.
select fn_set_horario_semanal(pg_temp.q(l), pg_temp.f(-2), (select jsonb_object_agg(d::text, '{"e":"07:45","s":"16:30","r":60}'::jsonb) from generate_series(1, 5) d), 'lab') from unnest(array['A', 'B']) l;
-- El lunes de la semana 0 A ya tiene turno, el martes descanso, y el viernes de esa semana es feriado.
select fn_set_turno(pg_temp.q('A'), pg_temp.f(0), '10:00', '18:00'), fn_set_descanso(pg_temp.q('A'), pg_temp.f(0, 1));
insert into feriados (fecha, nombre) values (pg_temp.f(0, 4), 'Feriado que nadie eligió');

-- ── 1-8 · A varias personas, desde una fecha ─────────────────────────────────
select is(fn_horario_base_guardar((select jsonb_agg(pg_temp.c(l, d, '14:00', '20:45', 0)) from unnest(array['A', 'N']) l, generate_series(0, 4) d) || jsonb_build_array(pg_temp.c('B', 0)),
  pg_temp.f(0), '  Cambio de temporada. '), 1, 'tres personas de una vez; solo un turno ya puesto cambia');
select is(pg_temp.base('A', pg_temp.f(0, -1 - 2)) || ', ' || pg_temp.base('A', pg_temp.f(0)), '07:45–16:30 r60, 14:00–20:45', 'A: hasta el viernes anterior, lo de antes; desde ese lunes, lo nuevo');
select is(pg_temp.base('B', pg_temp.f(0)) || ', ' || pg_temp.base('B', pg_temp.f(0, 1)), 'descansa, 07:45–16:30 r60', 'B: descansa los lunes y lo demás no cambia');
select is(pg_temp.base('N', pg_temp.f(-1)) || ', ' || pg_temp.base('N', pg_temp.f(0, 4)), 'sin horario, 14:00–20:45', 'quien no tenía horario lo tiene desde ese día, y no antes');
select is(pg_temp.turno('A', pg_temp.f(0)), 'manda la base', 'el turno puesto que decía otra cosa se retira: si no, ese lunes seguiría con la hora vieja');
select is(pg_temp.turno('A', pg_temp.f(0, 1)), 'descanso', 'el descanso que alguien ya le dio se queda: quitárselo sería una falta inventada');
select is(pg_temp.turno('A', pg_temp.f(0, 4)), 'manda la base', 'LO QUE NO PUEDE PASAR: cambiar «los viernes» no le pone turno al viernes feriado');
select is((select count(*)::int from turnos where persona_id = any (array[pg_temp.q('A'), pg_temp.q('B'), pg_temp.q('N')])), 1, 'y no se creó ningún turno');

-- ── 9-12 · El porqué ─────────────────────────────────────────────────────────
select matches(pg_temp.porque('A'), '^Cambio de temporada\. Horario de los lunes, martes, miércoles, jueves, viernes cambiado desde Horarios, vigente desde el ', 'el motivo va delante de lo que cambió, sin punto doble');
select matches(pg_temp.porque('B'), '^Cambio de temporada\. Horario de los lunes cambiado a descanso', 'en el rastro de cada persona');
select is((select count(*)::int from correcciones_auditoria where persona_id = pg_temp.q('A') and motivo = 'lab'), 1, 'el rastro que ya estaba no se toca');
select fn_horario_base_guardar(jsonb_build_array(pg_temp.c('B', 1, '08:00', '14:00', 0)), pg_temp.f(1));
select matches(pg_temp.porque('B'), 'Horario de los martes cambiado desde Horarios', 'sin motivo, queda lo que cambió y desde cuándo');

-- ── 13-17 · Lo que no deja hacer ─────────────────────────────────────────────
select throws_like(format('select fn_horario_base_guardar(%L, %L)', jsonb_build_array(pg_temp.c('A', 0) || jsonb_build_object('fecha', pg_temp.f(0))), pg_temp.f(0)), '%no llevan la fecha de uno en particular%', 'con la fecha de un día que todavía no llega, no');
select throws_like(format('select fn_horario_base_guardar(%L, %L, %L)', jsonb_build_array(pg_temp.c('A', 0)), pg_temp.f(0), 'ok'), '%entre 3 y 250%', 'un motivo de dos letras no dice nada');
select throws_like(format('select fn_horario_base_guardar(%L, %L)', jsonb_build_array(pg_temp.c('A', 0)), fn_hoy_lima()), '%mañana o después%', 'desde hoy no: ya se está marcando');
select throws_ok(format('select fn_horario_base_guardar(%L, %L)', jsonb_build_array(pg_temp.c('A', 2, '09:00', '15:00'), pg_temp.c('X', 2, '09:00', '15:00')), pg_temp.f(2)), null, null, 'una líder no cambia a alguien de otra sede');
select is(pg_temp.base('A', pg_temp.f(2, 2)), '14:00–20:45', 'y como una falla, a la suya tampoco le cambia nada');

select * from finish();
rollback;
