-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 534_un_horario_nuevo_cambia_tambien_los_dias_ya_puestos.test.sql
-- ============================================================================
-- La 0650. Los dos casos que la motivaron: un lunes siguiente que ya tenía turno
-- se quedaba con la hora vieja, y el horario de enero ya cargado se borraba. Y lo
-- que NO puede pasar: quitarle a alguien un descanso o ponerle turno un feriado.
--
-- Todo se cuenta desde L0, un lunes a tres semanas de hoy: las fechas no dependen
-- del día en que corra, y ningún periodo de planilla llega hasta ahí.
-- ============================================================================
begin;
select plan(66);

insert into sedes (id, codigo, nombre, activa, tipo) values
  ('00000000-0000-0000-0000-000000053400', 'ZZHOR', 'Sede de laboratorio', true, 'tienda'),
  ('00000000-0000-0000-0000-000000053401', 'ZZHO2', 'Otra sede de laboratorio', true, 'tienda');

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado, tipo_vinculo) values
  ('00000000-0000-0000-0000-000000053411', 'HorLider', 'Lab', '00000000-0000-0000-0000-000000053400', 'supervisor_sede', 'x', '00000000-0000-0000-0000-0000000534a1', '2024-01-01', 'activo', 'planilla'),
  ('00000000-0000-0000-0000-000000053412', 'HorX', 'Lab', '00000000-0000-0000-0000-000000053400', 'integrante', 'x', null, '2024-01-01', 'activo', 'planilla'),
  ('00000000-0000-0000-0000-000000053413', 'HorY', 'Lab', '00000000-0000-0000-0000-000000053400', 'integrante', 'x', null, '2024-01-01', 'activo', 'planilla'),
  ('00000000-0000-0000-0000-000000053414', 'HorOtra', 'Lab', '00000000-0000-0000-0000-000000053401', 'integrante', 'x', null, '2024-01-01', 'activo', 'planilla');
set session_replication_role = origin;
delete from feriados where fecha between fn_hoy_lima() and fn_hoy_lima() + 120;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000534a1', true);

create function pg_temp.x() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000053412'::uuid $$;
create function pg_temp.y() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000053413'::uuid $$;
/** El lunes de la semana n (0 = dentro de tres semanas), más d días. */
create function pg_temp.f(n int, d int default 0) returns date language sql as $$ select date_trunc('week', fn_hoy_lima())::date + 21 + n * 7 + d $$;
create function pg_temp.turno(p uuid, f date) returns text language sql as $$
  select coalesce((select fn_turno_texto(es_descanso, hora_entrada, hora_salida) from turnos where persona_id = p and fecha = f), 'manda la base') $$;
create function pg_temp.base(p uuid, f date) returns text language sql as $$
  select coalesce(horario_por_dia -> extract(dow from f)::int::text ->> 'e', 'descansa') || coalesce(' r' || (horario_por_dia -> extract(dow from f)::int::text ->> 'r'), '')
    from horarios_asignados where persona_id = p and vigente_desde <= f and (vigente_hasta is null or vigente_hasta >= f) $$;
create function pg_temp.plan(p uuid, dias int[], desde date, hasta date default null, abierto date default null) returns text language sql as $$
  select string_agg(que || ' ' || (dia - pg_temp.f(0)), ', ' order by dia, que) from fn_horario_en_fechas_plan(p, dias, '10:00', '18:00', desde, hasta, abierto) where que <> 'horario' $$;

-- Su horario: lunes a viernes 07:45–14:15 (los martes con refrigerio) y, desde la semana 3, otro ya cargado con sábado.
select fn_set_horario_semanal(pg_temp.x(), pg_temp.f(-2), '{"1":{"e":"07:45","s":"14:15"},"2":{"e":"07:45","s":"16:30","r":60},"3":{"e":"07:45","s":"14:15"}}', 'lab');
select fn_set_horario_semanal(pg_temp.x(), pg_temp.f(3), '{"1":{"e":"08:00","s":"14:00"},"2":{"e":"08:00","s":"16:00","r":45},"6":{"e":"09:00","s":"13:00"}}', 'lab enero');
-- Los lunes 0 a 5: turno viejo, turno viejo, descanso, feriado con turno, ya con la hora nueva, y uno en martes que no se toca.
select fn_set_turno(pg_temp.x(), pg_temp.f(0), '07:45', '14:15');
select fn_set_turno(pg_temp.x(), pg_temp.f(1), '07:45', '14:15');
select fn_set_descanso(pg_temp.x(), pg_temp.f(2));
insert into feriados (fecha, nombre) values (pg_temp.f(3), 'Feriado con turno'), (pg_temp.f(6), 'Feriado sin turno');
select fn_set_turno(pg_temp.x(), pg_temp.f(3), '07:45', '14:15');
select fn_set_turno(pg_temp.x(), pg_temp.f(4), '10:00', '18:00');
select fn_set_turno(pg_temp.x(), pg_temp.f(1, 1), '12:00', '20:00');

-- ── 1-3 · El plan dice lo que va a pasar y no escribe nada ───────────────────
select is(pg_temp.plan(pg_temp.x(), '{1}', pg_temp.f(0)), 'libera 0, libera 7, descanso 14, cambia 21, igual 28',
  'de aquí en adelante: los dos lunes con turno viejo se liberan, el descanso se queda y el feriado con turno cambia de hora');
select is((select array_agg(dia - pg_temp.f(0) order by dia) from fn_horario_en_fechas_plan(pg_temp.x(), '{1}', '10:00', '18:00', pg_temp.f(0)) where que = 'horario'),
  array[0, 21], 'y cambian los dos horarios base: el que rige y el que ya estaba cargado');
select is(pg_temp.turno(pg_temp.x(), pg_temp.f(0)) || ' ' || pg_temp.base(pg_temp.x(), pg_temp.f(0)), '07:45–14:15 07:45', 'mirar el plan no cambia nada');

-- ── 4-14 · De aquí en adelante ───────────────────────────────────────────────
select is(fn_set_horario_en_fechas(pg_temp.x(), '{1}', '10:00', '18:00', pg_temp.f(0), null, pg_temp.f(0)), 3, 'cambia tres días concretos: los que el plan dijo');
select is(pg_temp.turno(pg_temp.x(), pg_temp.f(0)) || ' ' || pg_temp.base(pg_temp.x(), pg_temp.f(0)), 'manda la base 10:00', 'el lunes abierto');
select is(pg_temp.turno(pg_temp.x(), pg_temp.f(1)) || ' ' || pg_temp.base(pg_temp.x(), pg_temp.f(1)), 'manda la base 10:00', 'EL DEFECTO: el lunes siguiente, que ya tenía turno, también cambia');
select is(pg_temp.turno(pg_temp.x(), pg_temp.f(2)), 'descanso', 'el descanso que le dieron se queda');
select is(pg_temp.turno(pg_temp.x(), pg_temp.f(3)), '10:00–18:00', 'el feriado que ya trabajaba sigue con turno, a la hora nueva');
select is(pg_temp.base(pg_temp.x(), pg_temp.f(5)), '10:00', 'el horario que ya estaba cargado para después también cambia ese día');
select is(pg_temp.base(pg_temp.x(), pg_temp.f(5, 1)) || ', ' || pg_temp.base(pg_temp.x(), pg_temp.f(5, 5)), '08:00 r45, 09:00', 'EL OTRO DEFECTO: y lo demás de ese horario no se borra');
select is(pg_temp.base(pg_temp.x(), pg_temp.f(1, 1)) || ', ' || pg_temp.base(pg_temp.x(), pg_temp.f(1, 2)), '07:45 r60, 07:45', 'el martes y el miércoles siguen igual, con su refrigerio');
select is(pg_temp.turno(pg_temp.x(), pg_temp.f(1, 1)), '12:00–20:00', 'y el turno puesto un martes no se toca');
select is(pg_temp.base(pg_temp.x(), pg_temp.f(-1)), '07:45', 'antes de la fecha no cambia nada');
select is((select count(*)::int from correcciones_auditoria where persona_id = pg_temp.x() and motivo = 'Horario de los lunes cambiado desde Horarios, vigente desde el ' || to_char(pg_temp.f(0), 'DD/MM/YYYY') || '.'),
  2, 'queda el rastro de cada horario base que cambió');

-- ── 15-17 · Varios días, y lo que ese día decía de su refrigerio ─────────────
select lives_ok($$ select fn_set_horario_en_fechas(pg_temp.x(), '{2,6}', '09:00', '17:00', pg_temp.f(1)) $$, 'dos días de la semana a la vez');
select is(pg_temp.base(pg_temp.x(), pg_temp.f(1, 1)) || ', ' || pg_temp.base(pg_temp.x(), pg_temp.f(5, 1)), '09:00 r60, 09:00 r45', 'cambia la hora y conserva el refrigerio de cada tramo');
select is(pg_temp.base(pg_temp.x(), pg_temp.f(1, 5)), '09:00', 'un día que no trabajaba entra a su horario');

-- ── 18 · Sin horario previo ──────────────────────────────────────────────────
select fn_set_horario_en_fechas(pg_temp.y(), '{1,3}', '09:00', '17:00', pg_temp.f(0));
select is(pg_temp.base(pg_temp.y(), pg_temp.f(0)) || ', ' || pg_temp.base(pg_temp.y(), pg_temp.f(0, 1)), '09:00, descansa', 'quien no tenía horario queda con los días elegidos');

-- ── 19-29 · De una fecha a otra ──────────────────────────────────────────────
-- Y: base lunes y miércoles 09:00–17:00. Lunes 5: descanso. Lunes 6: feriado sin turno. Lunes 7: feriado con turno.
select fn_set_descanso(pg_temp.y(), pg_temp.f(5));
insert into feriados (fecha, nombre) values (pg_temp.f(7), 'Feriado que sí trabaja');
select fn_set_turno(pg_temp.y(), pg_temp.f(7), '09:00', '13:00');
select is(pg_temp.plan(pg_temp.y(), '{1}', pg_temp.f(4), pg_temp.f(8)), 'cambia 28, descanso 35, feriado 42, cambia 49, cambia 56',
  'de una fecha a otra: cambia los lunes, respeta el descanso y no pone turno en un feriado');
select is(fn_set_horario_en_fechas(pg_temp.y(), '{1}', '10:00', '18:00', pg_temp.f(4), pg_temp.f(8)), 3, 'cambia los tres que el plan dijo');
select is(pg_temp.turno(pg_temp.y(), pg_temp.f(4)) || ', ' || pg_temp.turno(pg_temp.y(), pg_temp.f(8)), '10:00–18:00, 10:00–18:00', 'el primero y el último, los dos incluidos');
select is(pg_temp.turno(pg_temp.y(), pg_temp.f(5)), 'descanso', 'el descanso se queda');
select is(pg_temp.turno(pg_temp.y(), pg_temp.f(6)), 'manda la base', 'el feriado sigue sin turno: nadie le cuenta una falta por esto');
select is(pg_temp.turno(pg_temp.y(), pg_temp.f(7)), '10:00–18:00', 'el feriado que ya trabajaba cambia de hora');
select is(pg_temp.turno(pg_temp.y(), pg_temp.f(9)) || ' ' || pg_temp.base(pg_temp.y(), pg_temp.f(9)), 'manda la base 09:00', 'al terminar vuelve a mandar su horario base, que no cambió');
select is(pg_temp.plan(pg_temp.y(), '{1}', pg_temp.f(4), pg_temp.f(8)), 'igual 28, descanso 35, feriado 42, igual 49, igual 56', 'pedirlo otra vez no cambia nada');
select is(pg_temp.plan(pg_temp.y(), '{1}', pg_temp.f(5), pg_temp.f(5), pg_temp.f(5)) || ', ' || pg_temp.plan(pg_temp.y(), '{1}', pg_temp.f(6), pg_temp.f(6), pg_temp.f(6)),
  'cambia 35, cambia 42', 'el día que la líder abrió sí cambia, aunque sea descanso o feriado');
select is((select string_agg(que, ',') from fn_horario_en_fechas_plan(pg_temp.y(), '{3}', '09:00', '17:00', pg_temp.f(0), pg_temp.f(0, 6))), 'igual', 'si su horario base ya dice esas horas, no se le pone un turno de más');
select is((select antes from fn_horario_en_fechas_plan(pg_temp.y(), '{2}', '09:00', '17:00', pg_temp.f(0), pg_temp.f(0, 6))), '(sin turno)', 'un día que no trabaja dice que no tenía turno');

-- ── 30-34 · Cambiarle el día de descanso, solo si se pide ────────────────────
select is((select que from fn_horario_en_fechas_plan(pg_temp.y(), '{1}', '10:00', '18:00', pg_temp.f(5), pg_temp.f(5), null, true)), 'cambia', 'entre fechas: con la casilla, su descanso pasa a turno');
select is((select que from fn_horario_en_fechas_plan(pg_temp.x(), '{1}', '11:00', '18:00', pg_temp.f(2), null, null, true) where dia = pg_temp.f(2) and que <> 'horario'), 'libera', 'de aquí en adelante: con la casilla, su descanso se retira');
select is((select que from fn_horario_en_fechas_plan(pg_temp.y(), '{1}', '10:00', '18:00', pg_temp.f(6), pg_temp.f(6), null, true)), 'feriado', 'la casilla es de los descansos: el feriado sigue sin turno');
select fn_set_horario_en_fechas(pg_temp.y(), '{1}', '10:00', '18:00', pg_temp.f(5), pg_temp.f(5), null, true);
select is(pg_temp.turno(pg_temp.y(), pg_temp.f(5)), '10:00–18:00', 'y al guardar se hace');
select fn_set_descanso(pg_temp.y(), pg_temp.f(6));
select is((select string_agg(que, ',') from fn_horario_en_fechas_plan(pg_temp.y(), '{1}', '10:00', '18:00', pg_temp.f(6), pg_temp.f(6), null, true)), 'descanso', 'un descanso en feriado se queda aunque se pida: nadie le cuenta una falta ese día');

-- ── 35-49 · «Almuerza en su turno» (0649), para todos los días elegidos ──────
-- Z: base martes con 45 min, jueves sin almuerzo, viernes con 60. Vale 10:00–18:00: ocho horas de reloj.
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, fecha_ingreso, estado, tipo_vinculo) values
  ('00000000-0000-0000-0000-000000053415', 'HorZ', 'Lab', '00000000-0000-0000-0000-000000053400', 'integrante', 'x', '2024-01-01', 'activo', 'planilla');
create function pg_temp.z() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000053415'::uuid $$;
create function pg_temp.min(f date) returns text language sql as $$ select coalesce((select coalesce(to_char(desde, 'HH24:MI'), 'sin hora') || ' ' || coalesce(minutos::text, 'su horario') from almuerzos_planificados where persona_id = pg_temp.z() and fecha = f), 'nada') $$;
select fn_set_horario_semanal(pg_temp.z(), pg_temp.f(-2), '{"2":{"e":"10:00","s":"18:00","r":45},"4":{"e":"10:00","s":"18:00"},"5":{"e":"08:00","s":"18:00","r":60}}', 'lab');

select is(pg_temp.plan(pg_temp.z(), '{2}', pg_temp.f(0), pg_temp.f(0, 6)), 'igual 1', 'sin decir nada del almuerzo, las mismas horas son «igual»');
select is((select que || ' ' || coalesce(minutos::text, 'su horario') from fn_horario_en_fechas_plan(pg_temp.z(), '{2}', '10:00', '18:00', pg_temp.f(0), pg_temp.f(0, 6), null, false, 0)), 'cambia 0', 'las mismas horas pero sin almuerzo sí es un cambio');
select is((select que from fn_horario_en_fechas_plan(pg_temp.z(), '{2}', '10:00', '18:00', pg_temp.f(0), pg_temp.f(0, 6), null, false, 60)), 'igual', 'si almuerza, conserva sus 45 minutos: no hay nada que cambiar');

select fn_set_almuerzo_del_dia(pg_temp.z(), pg_temp.f(0, 1), '13:00');
select is(fn_set_horario_en_fechas(pg_temp.z(), '{2,5}', '10:00', '18:00', pg_temp.f(0), pg_temp.f(1, 6), null, false, 0), 4, 'entre fechas, sin almuerzo: dos semanas, dos días');
select is(pg_temp.min(pg_temp.f(0, 1)) || ', ' || pg_temp.min(pg_temp.f(1, 4)), 'sin hora 0, sin hora 0', 'queda anotado que esos días no almuerza, y se va la hora que tenía');
select is(fn_horas_programadas_dia(pg_temp.z(), pg_temp.f(0, 1)), 8::numeric, 'LO QUE LLEGA AL PAGO: ese día le tocan las ocho horas completas');
select is(fn_horas_programadas_dia(pg_temp.z(), pg_temp.f(2, 1)), 7.25::numeric, 'y al terminar el rango vuelven las de su horario, con sus 45 minutos');
select is(fn_set_horario_en_fechas(pg_temp.z(), '{2,4}', '10:00', '18:00', pg_temp.f(0), pg_temp.f(0, 6), null, false, 60), 2, 'de vuelta con almuerzo, y también el jueves, que no llevaba');
select is(pg_temp.min(pg_temp.f(0, 1)) || ', ' || pg_temp.min(pg_temp.f(0, 3)), 'nada, sin hora 60', 'el martes vuelve a lo de su horario y el jueves queda con los minutos elegidos');
select is(array[fn_horas_programadas_dia(pg_temp.z(), pg_temp.f(0, 1)), fn_horas_programadas_dia(pg_temp.z(), pg_temp.f(0, 3))], array[7.25, 7]::numeric[], 'y así se cuentan sus horas');

-- De aquí en adelante: el almuerzo queda en el horario base, y lo decidido para un día suelto se borra.
select fn_set_horario_en_fechas(pg_temp.z(), '{2,5}', '09:00', '17:00', pg_temp.f(1), null, null, false, 0);
select is(pg_temp.base(pg_temp.z(), pg_temp.f(3, 1)) || ', ' || pg_temp.base(pg_temp.z(), pg_temp.f(3, 4)) || ', ' || pg_temp.base(pg_temp.z(), pg_temp.f(3, 3)), '09:00 r0, 09:00 r0, 10:00', 'de aquí en adelante sin almuerzo: los dos días elegidos y ninguno más');
select is(pg_temp.min(pg_temp.f(1, 4)) || ', ' || pg_temp.turno(pg_temp.z(), pg_temp.f(1, 4)), 'nada, manda la base', 'lo que se había decidido para un día suelto se borra con su turno');
select is(fn_horas_programadas_dia(pg_temp.z(), pg_temp.f(1, 4)), 8::numeric, 'y sus horas son las del horario nuevo');
select fn_set_horario_en_fechas(pg_temp.z(), '{4,5}', '09:00', '17:00', pg_temp.f(4));
select is(pg_temp.base(pg_temp.z(), pg_temp.f(4, 3)) || ', ' || pg_temp.base(pg_temp.z(), pg_temp.f(4, 4)), '09:00, 09:00 r0', 'sin decir nada del almuerzo, cada día conserva lo suyo');
select throws_like($$ select fn_set_horario_en_fechas(pg_temp.z(), '{2}', '10:00', '18:00', pg_temp.f(0), null, null, false, 30) $$, '%entre 45 y 120%', 'un almuerzo de 30 minutos no: el mínimo legal es 45');

-- ── 50-57 · «Hacer permanente» un descanso: ese día sale de su horario ───────
-- W: base lunes y martes; desde la semana 3, ya cargado, lunes y sábado. El lunes 0 descansó; el lunes 1 ya tenía turno.
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, fecha_ingreso, estado, tipo_vinculo) values
  ('00000000-0000-0000-0000-000000053416', 'HorW', 'Lab', '00000000-0000-0000-0000-000000053400', 'integrante', 'x', '2024-01-01', 'activo', 'planilla');
create function pg_temp.w() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000053416'::uuid $$;
select fn_set_horario_semanal(pg_temp.w(), pg_temp.f(-2), '{"1":{"e":"08:00","s":"16:00"},"2":{"e":"08:00","s":"16:00","r":60}}', 'lab');
select fn_set_horario_semanal(pg_temp.w(), pg_temp.f(3), '{"1":{"e":"09:00","s":"17:00"},"6":{"e":"09:00","s":"13:00"}}', 'lab enero');
select fn_set_descanso(pg_temp.w(), pg_temp.f(0));
select fn_set_turno(pg_temp.w(), pg_temp.f(1), '08:00', '16:00');
select is((select string_agg(que || ' ' || (dia - pg_temp.f(0)), ', ' order by dia, que) from fn_horario_en_fechas_plan(pg_temp.w(), '{1}', null, null, pg_temp.f(0))),
  'horario 0, igual 0, libera 7, horario 21', 'sin horas: el descanso ya está, el lunes con turno se libera y cambian los dos horarios');
select is(fn_set_horario_en_fechas(pg_temp.w(), '{1}', null, null, pg_temp.f(0)), 1, 'y se guarda');
select is(pg_temp.base(pg_temp.w(), pg_temp.f(1)) || ', ' || pg_temp.turno(pg_temp.w(), pg_temp.f(1)), 'descansa, manda la base', 'el lunes siguiente también descansa');
select is(pg_temp.base(pg_temp.w(), pg_temp.f(1, 1)) || ', ' || pg_temp.base(pg_temp.w(), pg_temp.f(4, 5)), '08:00 r60, 09:00', 'el martes de hoy y el sábado de lo que ya estaba cargado siguen ahí');
select is(pg_temp.base(pg_temp.w(), pg_temp.f(4)), 'descansa', 'y en lo que ya estaba cargado, el lunes también sale');
select throws_like($$ select * from fn_horario_en_fechas_plan(pg_temp.w(), '{6}', null, null, pg_temp.f(0)) $$, 'Se quedaría sin ningún día de trabajo%', 'si uno de sus horarios quedara vacío, lo dice antes de guardar');
select throws_like($$ select * from fn_horario_en_fechas_plan(pg_temp.w(), '{2}', null, null, pg_temp.f(0), pg_temp.f(1)) $$, 'Pon la hora%', 'sin horas entre fechas no se puede');
select throws_like($$ select * from fn_horario_en_fechas_plan(pg_temp.w(), '{2}', '08:00', null, pg_temp.f(0)) $$, 'Pon la hora%', 'ni con una sola de las dos');

-- ── 58-63 · Lo que no se puede ───────────────────────────────────────────────
select throws_like($$ select fn_set_horario_en_fechas(pg_temp.y(), '{1}', '10:00', '18:00', fn_hoy_lima() - 1) $$, '%ya pasó%', 'no cambia días que ya pasaron');
select throws_ok($$ select fn_set_horario_en_fechas(pg_temp.y(), '{1}', '18:00', '10:00', pg_temp.f(0)) $$, 'P0001', 'La salida va después de la entrada.', 'la salida va después de la entrada');
select throws_ok($$ select fn_set_horario_en_fechas(pg_temp.y(), '{1}', '10:00', '18:00', pg_temp.f(0, 1), pg_temp.f(0, 3)) $$, 'P0001', 'Entre esas dos fechas no cae ninguno de los días elegidos.', 'un rango sin ninguno de esos días lo dice');
select throws_ok($$ select fn_set_horario_en_fechas('00000000-0000-0000-0000-000000053411', '{1}', '10:00', '18:00', pg_temp.f(0)) $$, 'P0001', null, 'una líder no se cambia su propio horario');
select throws_ok($$ select fn_horario_en_fechas_plan('00000000-0000-0000-0000-000000053414', '{1}', '10:00', '18:00', pg_temp.f(0)) $$, 'P0001', null, 'ni mira el de otra sede');
select ok(not has_function_privilege('anon', 'fn_set_horario_en_fechas(uuid,int[],time,time,date,date,date,boolean,int)', 'EXECUTE')
      and not has_function_privilege('anon', 'fn_horario_en_fechas_plan(uuid,int[],time,time,date,date,date,boolean,int)', 'EXECUTE'), 'sin sesión no se puede ni mirar');

-- ── 64-66 · Un periodo pagado: dice desde cuándo sí, y no deja nada a medias ─
insert into periodos_planilla (id, fecha_ini, fecha_fin, estado)
values ('00000000-0000-0000-0000-000000053490', pg_temp.f(9, 1), pg_temp.f(12), 'abierto');
insert into periodo_grupo_pago (periodo_id, grupo, estado, pagado_at) values ('00000000-0000-0000-0000-000000053490', 'planilla', 'pagado', now());
select throws_ok($$ select fn_set_horario_en_fechas(pg_temp.y(), '{1}', '11:00', '19:00', pg_temp.f(9), pg_temp.f(13)) $$, 'P0001',
  'La planilla que llega hasta el ' || to_char(pg_temp.f(12), 'DD/MM/YYYY') || ' ya está pagada. Elige una fecha desde el ' || to_char(pg_temp.f(12) + 1, 'DD/MM/YYYY') || '.',
  'con un periodo pagado en medio, dice desde qué fecha se puede');
select is(pg_temp.turno(pg_temp.y(), pg_temp.f(9)), 'manda la base', 'y el primer lunes, que no estaba pagado, tampoco se cambió: todo o nada');
select lives_ok($$ select fn_set_horario_en_fechas(pg_temp.y(), '{1}', '11:00', '19:00', pg_temp.f(9), pg_temp.f(9, 1)) $$, 'un rango cuyos días caen todos fuera del periodo pagado sí se guarda');

select * from finish();
rollback;
