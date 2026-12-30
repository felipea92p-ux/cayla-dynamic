-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 539_los_cambios_de_la_semana_se_dejan_fijos_a_varias_personas.test.sql
-- ============================================================================
-- La 0655. Lo que no puede pasar: que el plan diga una cosa y se guarde otra, que a
-- unas les quede el horario nuevo y a otras no, y que un día libre se convierta en
-- una falta sin que nadie lo haya elegido.
--
-- Todo se cuenta desde L0, un lunes a tres semanas de hoy: las fechas no dependen
-- del día en que corra, y ningún periodo de planilla llega hasta ahí.
-- ============================================================================
begin;
select plan(50);

insert into sedes (id, codigo, nombre, activa, tipo) values
  ('00000000-0000-0000-0000-000000053900', 'ZZVAR', 'Sede de laboratorio', true, 'tienda'),
  ('00000000-0000-0000-0000-000000053901', 'ZZVA2', 'Otra sede de laboratorio', true, 'tienda');

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado, tipo_vinculo) values
  ('00000000-0000-0000-0000-000000053911', 'VarLider', 'Lab', '00000000-0000-0000-0000-000000053900', 'supervisor_sede', 'x', '00000000-0000-0000-0000-0000000539a1', '2024-01-01', 'activo', 'planilla'),
  ('00000000-0000-0000-0000-000000053912', 'VarA', 'Lab', '00000000-0000-0000-0000-000000053900', 'integrante', 'x', null, '2024-01-01', 'activo', 'planilla'),
  ('00000000-0000-0000-0000-000000053913', 'VarB', 'Lab', '00000000-0000-0000-0000-000000053900', 'integrante', 'x', null, '2024-01-01', 'activo', 'planilla'),
  ('00000000-0000-0000-0000-000000053914', 'VarC', 'Lab', '00000000-0000-0000-0000-000000053900', 'integrante', 'x', null, '2024-01-01', 'activo', 'planilla'),
  ('00000000-0000-0000-0000-000000053915', 'VarHon', 'Lab', '00000000-0000-0000-0000-000000053900', 'integrante', 'x', null, '2024-01-01', 'activo', 'rxh'),
  ('00000000-0000-0000-0000-000000053916', 'VarOtra', 'Lab', '00000000-0000-0000-0000-000000053901', 'integrante', 'x', null, '2024-01-01', 'activo', 'planilla');
set session_replication_role = origin;
delete from feriados where fecha between fn_hoy_lima() and fn_hoy_lima() + 200;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000539a1', true);

create function pg_temp.sede() returns uuid language sql immutable as $$ select '00000000-0000-0000-0000-000000053900'::uuid $$;
create function pg_temp.q(letra text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000539' || case letra when 'L' then '11' when 'A' then '12' when 'B' then '13' when 'C' then '14' when 'H' then '15' else '16' end)::uuid $$;
/** El lunes de la semana n (0 = dentro de tres semanas), más d días. */
create function pg_temp.f(n int, d int default 0) returns date language sql as $$ select date_trunc('week', fn_hoy_lima())::date + 21 + n * 7 + d $$;
/** Un cambio de la semana 0. Sin horas = descansa. */
create function pg_temp.c(letra text, d int, e text default null, s text default null, m int default null) returns jsonb language sql as $$
  select jsonb_build_object('persona_id', pg_temp.q(letra), 'fecha', pg_temp.f(0, d), 'entrada', e, 'salida', s, 'refrigerio', m) $$;
create function pg_temp.turno(letra text, f date) returns text language sql as $$
  select coalesce((select fn_turno_texto(es_descanso, hora_entrada, hora_salida) from turnos where persona_id = pg_temp.q(letra) and fecha = f), 'manda la base') $$;
create function pg_temp.base(letra text, f date) returns text language sql as $$
  select coalesce((select coalesce(to_char(entrada, 'HH24:MI') || '–' || to_char(salida, 'HH24:MI') || case when refrigerio > 0 then ' r' || refrigerio else '' end, 'descansa') from fn_horario_base_del_dia(pg_temp.q(letra), f)), 'sin horario') $$;
/** Lo que vale ese día: el turno puesto manda sobre el horario base. */
create function pg_temp.vale(p uuid, f date) returns text language sql as $$
  select coalesce((select case when es_descanso then 'descansa' else to_char(hora_entrada, 'HH24:MI') || '–' || to_char(hora_salida, 'HH24:MI') end from turnos where persona_id = p and fecha = f),
                  (select to_char(entrada, 'HH24:MI') || '–' || to_char(salida, 'HH24:MI') from fn_horario_base_del_dia(p, f)), 'descansa') $$;
create function pg_temp.plan(cambios jsonb, desde date, hasta date default null, descansos boolean default false) returns text language sql as $$
  select string_agg(right(split_part(p.nombres, ' ', 1), 1) || ' ' || x.que || ' ' || (x.dia - pg_temp.f(0)), ', ' order by p.nombres, x.dia, x.que)
    from fn_cambios_de_semana_plan(cambios, desde, hasta, descansos) x join personas p on p.id = x.persona_id where x.que <> 'horario' $$;

-- A y B: lunes a viernes 07:45–16:30 con 60 de almuerzo. C: martes a sábado 08:00–14:00, sin almuerzo.
select fn_set_horario_semanal(pg_temp.q(l), pg_temp.f(-2), (select jsonb_object_agg(d::text, '{"e":"07:45","s":"16:30","r":60}'::jsonb) from generate_series(1, 5) d), 'lab') from unnest(array['A', 'B']) l;
select fn_set_horario_semanal(pg_temp.q('C'), pg_temp.f(-2), (select jsonb_object_agg(d::text, '{"e":"08:00","s":"14:00"}'::jsonb) from generate_series(2, 6) d), 'lab');

-- ── 1-8 · Solo esos días, con su almuerzo en el mismo guardado ───────────────
select is(fn_horas_programadas_dia(pg_temp.q('A'), pg_temp.f(0)), 7.75::numeric, 'antes: su lunes son 7.75 horas');
select fn_set_almuerzo_del_dia(pg_temp.q('A'), pg_temp.f(0), '13:00');
select is(fn_cambios_de_semana_guardar(pg_temp.sede(), pg_temp.f(0), jsonb_build_array(pg_temp.c('A', 0, '07:45', '14:15', 0), pg_temp.c('B', 0, '07:45', '14:15'), pg_temp.c('C', 1, '10:00', '20:00', 60))), 3,
  'solo esta semana: tres personas de una vez');
select is(fn_horas_programadas_dia(pg_temp.q('A'), pg_temp.f(0)), 6.5::numeric, 'LO QUE LLEGA AL PAGO: turno corto sin almuerzo, 6.5 horas completas');
select is(fn_horas_programadas_dia(pg_temp.q('B'), pg_temp.f(0)), 5.5::numeric, 'a quien no se le tocó el almuerzo se le sigue descontando, como antes de la 0655');
select is(fn_horas_programadas_dia(pg_temp.q('C'), pg_temp.f(0, 1)), 9::numeric, 'y a quien su horario no le daba almuerzo se le puso: 10 horas menos una');
select is((select desde::text || minutos from almuerzos_planificados where persona_id = pg_temp.q('A') and fecha = pg_temp.f(0)), null::text, 'si no almuerza, se va la hora que tenía');
select is(pg_temp.base('A', pg_temp.f(0)) || ', ' || pg_temp.base('A', pg_temp.f(1)), '07:45–16:30 r60, 07:45–16:30 r60', 'su horario base no cambió');
select fn_cambios_de_semana_guardar(pg_temp.sede(), pg_temp.f(0), jsonb_build_array(pg_temp.c('A', 0, '07:45', '16:30', 60)));
select is((select count(*)::int from almuerzos_planificados where persona_id = pg_temp.q('A') and fecha = pg_temp.f(0)), 0, 'de vuelta al almuerzo de su horario: no queda nada anotado, y lo sigue el día que cambie');

-- ── 9-13 · Fijo: el plan dice lo que se va a hacer, y no escribe nada ────────
-- La semana 0 y la 1 ya están publicadas para A: lunes y martes con turno, miércoles y jueves de descanso.
delete from turnos where persona_id in (select pg_temp.q(l) from unnest(array['A', 'B', 'C']) l);
delete from almuerzos_planificados where persona_id in (select pg_temp.q(l) from unnest(array['A', 'B', 'C']) l);
select fn_set_turno(pg_temp.q('A'), pg_temp.f(n, d), '07:45', '16:30'), fn_set_descanso(pg_temp.q('A'), pg_temp.f(n, d + 2)) from generate_series(0, 1) n, generate_series(0, 1) d;
insert into feriados (fecha, nombre) values (pg_temp.f(0, 4), 'Feriado elegido'), (pg_temp.f(2, 0), 'Feriado que no se eligió');
-- A trabaja de lunes a viernes de 14:00 a 20:45; B solo el martes; C cambia de día libre: lunes sí, sábado no.
create temp table pedido on commit drop as
  select (select jsonb_agg(pg_temp.c('A', d, '14:00', '20:45', 0)) from generate_series(0, 4) d)
         || jsonb_build_array(pg_temp.c('B', 1, '14:00', '20:45'), pg_temp.c('C', 0, '08:00', '14:00'), pg_temp.c('C', 5)) as todo;
create temp table antes on commit drop as
  select p.id, d::date as dia, pg_temp.vale(p.id, d::date) as valia from personas p, generate_series(pg_temp.f(-1)::timestamp, pg_temp.f(6)::timestamp, interval '1 day') d where p.nombres in ('VarA', 'VarB', 'VarC');
create temp table elplan on commit drop as select * from fn_cambios_de_semana_plan((select todo from pedido), pg_temp.f(0));
select is((select pg_temp.plan(todo, pg_temp.f(0)) from pedido),
  'A libera 0, A libera 1, A libera 2, A libera 3, A cambia 4, A libera 7, A libera 8, A descanso 9, A descanso 10',
  'los DOS descansos elegidos cambian y el feriado elegido lleva turno; los descansos de la semana siguiente se quedan');
select is((select count(*)::int from elplan where que = 'horario'), 3, 'y a las tres les cambia el horario base');
select is((select pg_temp.plan(todo, pg_temp.f(0), null, true) from pedido) like '%A libera 9, A libera 10%', true, 'con la casilla, también los descansos de las otras semanas');
select is(pg_temp.turno('A', pg_temp.f(0)) || ', ' || pg_temp.base('C', pg_temp.f(0)), '07:45–16:30, descansa', 'mirar el plan no cambia nada');
select is(fn_cambios_de_semana_guardar(pg_temp.sede(), pg_temp.f(0), (select todo from pedido), pg_temp.f(0)), (select count(*)::int from elplan where que in ('cambia', 'libera')), 'guarda los días que el plan dijo');

-- ── 14-24 · Y queda como dijo ────────────────────────────────────────────────
select is((select count(*)::int from antes a left join elplan p on p.persona_id = a.id and p.dia = a.dia and p.que <> 'horario'
            where a.id = pg_temp.q('A') and p.que in ('descanso', 'feriado', 'igual') and pg_temp.vale(a.id, a.dia) <> a.valia), 0, 'lo que el plan dejó quieto sigue quieto');
select is((select string_agg(distinct pg_temp.vale(p.persona_id, p.dia), ' ') from elplan p where p.persona_id = pg_temp.q('A') and p.que in ('cambia', 'libera')), '14:00–20:45', 'y todo lo que dijo que cambiaba dice la hora nueva');
select is((select count(*)::int from antes a where a.dia < pg_temp.f(0) and pg_temp.vale(a.id, a.dia) <> a.valia), 0, 'antes de la fecha no cambia nada');
select is(pg_temp.base('A', pg_temp.f(5)) || ', ' || pg_temp.base('A', pg_temp.f(5, 5)), '14:00–20:45, descansa', 'A: horario base nuevo, sin almuerzo, y su sábado sigue libre');
select is(fn_horas_programadas_dia(pg_temp.q('A'), pg_temp.f(5)), 6.75::numeric, 'LO QUE LLEGA AL PAGO: 6.75 horas, el turno entero');
select is(pg_temp.turno('A', pg_temp.f(0, 4)), '14:00–20:45', 'el feriado que se eligió lleva su turno puesto: con el horario base solo, nadie la esperaría');
select is(pg_temp.turno('A', pg_temp.f(2)), 'manda la base', 'y al feriado que nadie eligió no se le pone turno: no se inventa una falta');
select is(pg_temp.base('B', pg_temp.f(3)) || ', ' || pg_temp.base('B', pg_temp.f(3, 1)), '07:45–16:30 r60, 14:00–20:45 r60', 'B: solo cambia su martes, y conserva su almuerzo');
select is(pg_temp.base('C', pg_temp.f(3)) || ', ' || pg_temp.base('C', pg_temp.f(3, 1)) || ', ' || pg_temp.base('C', pg_temp.f(3, 5)), '08:00–14:00, 08:00–14:00, descansa', 'C cambió de día libre: el lunes entra y el sábado sale');
select is((select pg_temp.plan(todo, pg_temp.f(0)) from pedido), 'A igual 4, A descanso 9, A descanso 10', 'pedirlo otra vez no cambiaría ningún día');
select is((select count(*)::int from correcciones_auditoria where persona_id in (pg_temp.q('B'), pg_temp.q('C')) and motivo like 'Horario de los %desde Horarios%'), 3, 'cada horario base que cambió deja su rastro: uno de B, dos de C');

-- ── 25-26 · Cambiar de día libre a quien trabaja un solo día ─────────────────
select fn_set_horario_semanal(pg_temp.q('C'), pg_temp.f(3), '{"3":{"e":"08:00","s":"14:00"}}', 'lab');
select lives_ok($$ select fn_cambios_de_semana_guardar(pg_temp.sede(), pg_temp.f(4), jsonb_build_array(
    jsonb_build_object('persona_id', pg_temp.q('C'), 'fecha', pg_temp.f(4, 2)), jsonb_build_object('persona_id', pg_temp.q('C'), 'fecha', pg_temp.f(4, 3), 'entrada', '08:00', 'salida', '14:00')), pg_temp.f(4)) $$,
  'del miércoles al jueves: en ningún momento se queda sin días de trabajo');
select throws_like($$ select * from fn_cambios_de_semana_plan(jsonb_build_array(jsonb_build_object('persona_id', pg_temp.q('C'), 'fecha', pg_temp.f(5, 3))), pg_temp.f(5)) $$, 'VarC Lab: Se quedaría sin ningún día de trabajo%', 'quitarle su único día no se puede, y dice de quién es');

-- ── 27-35 · Entre dos fechas ─────────────────────────────────────────────────
-- B: lunes a viernes. De la semana 0 a la 2 trabaja el sábado y descansa el miércoles. El miércoles 1 ya era descanso; el de la 2, feriado.
insert into feriados (fecha, nombre) values (pg_temp.f(2, 2), 'Feriado de B');
select fn_set_descanso(pg_temp.q('B'), pg_temp.f(1, 2));
create temp table rango on commit drop as select jsonb_build_array(pg_temp.c('B', 5, '09:00', '18:00', 60), pg_temp.c('B', 2)) as todo;
select is((select pg_temp.plan(todo, pg_temp.f(0), pg_temp.f(2, 6)) from rango), 'B cambia 2, B cambia 5, B igual 9, B cambia 12, B igual 16, B cambia 19', 'descansa los miércoles y trabaja los sábados, tres semanas');
select is(fn_cambios_de_semana_guardar(pg_temp.sede(), pg_temp.f(0), (select todo from rango), pg_temp.f(0), pg_temp.f(2, 6)), 4, 'cambia los cuatro días que el plan dijo');
select is(pg_temp.turno('B', pg_temp.f(0, 2)) || ', ' || pg_temp.turno('B', pg_temp.f(2, 5)), 'descanso, 09:00–18:00', 'el descanso y el sábado');
select is(pg_temp.turno('B', pg_temp.f(2, 2)), 'manda la base', 'el miércoles feriado no hace falta tocarlo');
select is(fn_horas_programadas_dia(pg_temp.q('B'), pg_temp.f(0, 5)), 8::numeric, 'LO QUE LLEGA AL PAGO: nueve horas menos su almuerzo, que su sábado no tenía');
select is(pg_temp.vale(pg_temp.q('B'), pg_temp.f(3, 2)) || ', ' || pg_temp.vale(pg_temp.q('B'), pg_temp.f(3, 5)), '07:45–16:30, descansa', 'al terminar vuelve a mandar su horario base, que no cambió');
-- Dos descansos elegidos a mano, entre fechas.
select fn_set_descanso(pg_temp.q('B'), pg_temp.f(0, d)) from generate_series(0, 1) d;
select is(pg_temp.plan(jsonb_build_array(pg_temp.c('B', 0, '10:00', '15:00'), pg_temp.c('B', 1, '10:00', '15:00')), pg_temp.f(0), pg_temp.f(0, 6)), 'B cambia 0, B cambia 1', 'los dos descansos elegidos cambian');
select fn_cambios_de_semana_guardar(pg_temp.sede(), pg_temp.f(0), jsonb_build_array(pg_temp.c('B', 0, '10:00', '15:00', 0), pg_temp.c('B', 1, '10:00', '15:00', 0)), pg_temp.f(0), pg_temp.f(0, 6));
select is(pg_temp.turno('B', pg_temp.f(0)) || ', ' || pg_temp.turno('B', pg_temp.f(0, 1)) || ', ' || trim_scale(fn_horas_programadas_dia(pg_temp.q('B'), pg_temp.f(0, 1))), '10:00–15:00, 10:00–15:00, 5', 'y al guardar también, con su almuerzo quitado');
select is(pg_temp.plan(jsonb_build_array(pg_temp.c('B', 0, '10:00', '15:00'), pg_temp.c('A', 3, '10:00', '15:00')), pg_temp.f(1), pg_temp.f(1, 1)), 'B cambia 7', 'en un rango corto, a quien no le toca ninguno de esos días no le cambia nada, y no impide guardar');

-- ── 36-39 · Todo o nada ──────────────────────────────────────────────────────
insert into periodos_planilla (id, fecha_ini, fecha_fin, estado) values ('00000000-0000-0000-0000-000000053990', pg_temp.f(9), pg_temp.f(12), 'abierto');
insert into periodo_grupo_pago (periodo_id, grupo, estado, pagado_at) values ('00000000-0000-0000-0000-000000053990', 'planilla', 'pagado', now());
create temp table foto on commit drop as select (select count(*) from turnos) as t, (select count(*) from horarios_asignados) as h, (select count(*) from correcciones_auditoria) as c;
select throws_like($$ select fn_cambios_de_semana_guardar(pg_temp.sede(), pg_temp.f(0), jsonb_build_array(pg_temp.c('A', 0, '09:00', '15:00')), pg_temp.f(0)) $$, 'VarA Lab: La planilla que llega hasta el % ya está pagada%', 'un periodo ya pagado no se toca, y dice de quién es');
select throws_like($$ select fn_cambios_de_semana_guardar(pg_temp.sede(), pg_temp.f(0), jsonb_build_array(pg_temp.c('A', 0, '09:00', '15:00'), pg_temp.c('X', 0, '09:00', '15:00')), pg_temp.f(0), pg_temp.f(1)) $$, 'Solo puedes%', 'una sola persona de otra sede y no se guarda ninguna');
select throws_ok($$ select fn_cambios_de_semana_guardar(pg_temp.sede(), pg_temp.f(0), jsonb_build_array(pg_temp.c('A', 0, '09:00', '15:00', 0), pg_temp.c('X', 0, '09:00', '15:00'))) $$, 'P0001', null, 'y con «solo esta semana», igual');
select is((select row(t, h, c)::text from foto), (select row((select count(*) from turnos), (select count(*) from horarios_asignados), (select count(*) from correcciones_auditoria))::text), 'no quedó nada a medias');

-- ── 40-50 · Lo que no se puede ───────────────────────────────────────────────
select throws_ok($$ select * from fn_cambios_de_semana_plan(jsonb_build_array(pg_temp.c('L', 0, '09:00', '15:00')), pg_temp.f(0)) $$, 'P0001', null, 'una líder no se cambia su propio horario');
select throws_like($$ select * from fn_cambios_de_semana_plan(jsonb_build_array(pg_temp.c('H', 0, '09:00', '15:00')), pg_temp.f(0)) $$, 'VarHon Lab no tiene horario fijo%', 'a quien cobra por honorarios no se le inventa una jornada');
select is(pg_temp.plan(jsonb_build_array(pg_temp.c('H', 0, '09:00', '15:00')), pg_temp.f(0), pg_temp.f(0, 6)), 'n cambia 0', 'pero sus días entre dos fechas sí se pueden poner');
select throws_like($$ select * from fn_cambios_de_semana_plan(jsonb_build_array(pg_temp.c('A', 0, '09:00', '15:00')), fn_hoy_lima()) $$, '%empieza mañana%', 'hoy ya se está marcando');
select throws_ok($$ select * from fn_cambios_de_semana_plan(jsonb_build_array(pg_temp.c('A', 0, '09:00', '15:00')), pg_temp.f(1), pg_temp.f(0)) $$, 'P0001', 'La fecha final va después de la inicial.', 'el rango va al derecho');
select throws_ok($$ select * from fn_cambios_de_semana_plan('[]', pg_temp.f(0)) $$, 'P0001', 'No hay cambios para guardar.', 'una lista vacía');
select throws_ok($$ select * from fn_cambios_de_semana_plan(jsonb_build_array(pg_temp.c('A', 0, '09:00', '15:00'), pg_temp.c('A', 0)), pg_temp.f(0)) $$, 'P0001', 'Hay un día repetido para la misma persona.', 'un día dos veces');
select throws_ok($$ select * from fn_cambios_de_semana_plan(jsonb_build_array(pg_temp.c('A', 0, '09:00', '15:00'), pg_temp.c('A', 7)), pg_temp.f(0)) $$, 'P0001', 'Los cambios tienen que ser de la misma semana.', 'dos semanas mezcladas');
select throws_like($$ select * from fn_cambios_de_semana_plan(jsonb_build_array(pg_temp.c('A', 0, '09:00', '15:00', 30)), pg_temp.f(0)) $$, '%entre 45 y 120%', 'un almuerzo de 30 minutos no: el mínimo legal es 45');
select ok(not has_function_privilege('anon', 'fn_cambios_de_semana_plan(jsonb,date,date,boolean)', 'EXECUTE') and not has_function_privilege('anon', 'fn_cambios_de_semana_guardar(uuid,date,jsonb,date,date,boolean)', 'EXECUTE'), 'sin sesión no se puede ni mirar');
select ok(not has_function_privilege('authenticated', 'fn_cambios_de_semana_grupos(jsonb)', 'EXECUTE'), 'y la que lee la lista es interna');

select * from finish();
rollback;
