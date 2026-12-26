-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local.
-- ============================================================================
-- 531_la_hora_de_almuerzo_se_planifica.test.sql
-- ============================================================================
-- fn_set_almuerzo_del_dia (0647) anota a qué hora almuerza alguien. Lo que
-- importa: quién puede y sobre quién, que solo sea de hoy en adelante, que deje
-- rastro una vez por cambio, que nadie escriba la tabla a mano, que cada quien
-- lea lo que le toca y que NO toque turnos ni jornadas.
-- ============================================================================
begin;
select plan(20);

insert into sedes (id, codigo, nombre, activa, tipo) values
  ('00000000-0000-0000-0000-000000053100', 'ZZUA', 'Sede de laboratorio A', true, 'tienda'),
  ('00000000-0000-0000-0000-000000053101', 'ZZUB', 'Sede de laboratorio B', true, 'tienda');
set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado, fecha_cese) values
  ('00000000-0000-0000-0000-000000053110', 'AlmuAdmin', 'Lab', '00000000-0000-0000-0000-000000053100', 'admin', 'x', '00000000-0000-0000-0000-0000000531ff', '2024-01-01', 'activo', null),
  ('00000000-0000-0000-0000-000000053111', 'AlmuLiderA', 'Lab', '00000000-0000-0000-0000-000000053100', 'supervisor_sede', 'x', '00000000-0000-0000-0000-0000000531fe', '2024-01-01', 'activo', null),
  ('00000000-0000-0000-0000-000000053112', 'AlmuLiderB', 'Lab', '00000000-0000-0000-0000-000000053101', 'supervisor_sede', 'x', '00000000-0000-0000-0000-0000000531fd', '2024-01-01', 'activo', null),
  ('00000000-0000-0000-0000-000000053113', 'AlmuIntegrante', 'Lab', '00000000-0000-0000-0000-000000053100', 'integrante', 'x', '00000000-0000-0000-0000-0000000531fc', '2024-01-01', 'activo', null),
  ('00000000-0000-0000-0000-000000053114', 'AlmuLiderCesada', 'Lab', '00000000-0000-0000-0000-000000053100', 'supervisor_sede', 'x', '00000000-0000-0000-0000-0000000531fb', '2024-01-01', 'inactivo', '2026-01-31'),
  ('00000000-0000-0000-0000-000000053120', 'AlmuPiso', 'Lab', '00000000-0000-0000-0000-000000053100', 'integrante', 'x', null, '2024-01-01', 'activo', null),
  ('00000000-0000-0000-0000-000000053121', 'AlmuInactiva', 'Lab', '00000000-0000-0000-0000-000000053100', 'integrante', 'x', null, '2024-01-01', 'inactivo', '2026-01-31');
set session_replication_role = origin;
create temporary table _antes as select (select count(*) from turnos) t, (select count(*) from jornadas) j;

-- ── Quién puede ──────────────────────────────────────────────────────────────
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000531fe', true);
select lives_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053120', fn_hoy_lima(), '13:00') $$, 'la líder planifica a una integrante de su sede, desde hoy');
select is((select desde from almuerzos_planificados where persona_id = '00000000-0000-0000-0000-000000053120'), '13:00'::time, 'queda la hora');
select lives_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053111', fn_hoy_lima() + 1, '12:30') $$, 'la líder se planifica a sí misma: no toca horas ni pago');
select throws_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053110', fn_hoy_lima(), '13:00') $$, 'No puedes planificar el almuerzo de un administrador.');
select throws_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053121', fn_hoy_lima(), '13:00') $$, 'Esa persona no está activa: no se le puede planificar el almuerzo.');
select throws_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053120', fn_hoy_lima() - 1, '13:00') $$, 'El almuerzo se planifica de hoy en adelante: ese día ya pasó.');
select throws_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053120', null, '13:00') $$, 'El almuerzo se planifica de hoy en adelante: ese día ya pasó.', 'sin fecha no pasa');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000531fd', true);
select throws_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053120', fn_hoy_lima(), '14:00') $$, 'Solo puedes planificar el almuerzo de tu propia sede.');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000531fc', true);
select throws_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053113', fn_hoy_lima(), '14:00') $$, 'Tu rol no permite planificar el almuerzo.');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000531fb', true);
select throws_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053120', fn_hoy_lima(), '14:00') $$, 'No autorizado.', 'una líder cesada ya no planifica');

-- ── El rastro: uno por cambio, y ninguno si nada cambió ──────────────────────
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000531ff', true);
select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053120', fn_hoy_lima(), '13:00');
select is((select count(*)::int from correcciones_auditoria where persona_id = '00000000-0000-0000-0000-000000053120' and campo_modificado = 'turnos.almuerzo'), 1, 'repetir la misma hora no deja un segundo rastro');
select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053120', fn_hoy_lima(), '14:15');
select is((select valor_nuevo from correcciones_auditoria where persona_id = '00000000-0000-0000-0000-000000053120' and campo_modificado = 'turnos.almuerzo' and valor_anterior = '13:00'), '14:15', 'cambiar la hora dice de cuál a cuál');
select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053120', fn_hoy_lima(), null);
select is((select count(*)::int from almuerzos_planificados where persona_id = '00000000-0000-0000-0000-000000053120'), 0, 'con null se borra');
select matches((select motivo from correcciones_auditoria where persona_id = '00000000-0000-0000-0000-000000053120' and valor_nuevo = 'Sin hora'), '^Almuerzo del \d\d/\d\d/\d{4} ', 'el motivo trae el día, que es de donde lo lee el Historial');

-- ── Quién la lee, y que nadie la escriba a mano ──────────────────────────────
select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053120', fn_hoy_lima(), '13:00');
select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000053113', fn_hoy_lima(), '13:00');
set local role authenticated;
select throws_ok($$ insert into almuerzos_planificados (persona_id, fecha, desde, creado_por) values ('00000000-0000-0000-0000-000000053120', '2030-01-01', '13:00', '00000000-0000-0000-0000-000000053110') $$, '42501', null, 'nadie inserta a mano');
select throws_ok($$ delete from almuerzos_planificados $$, '42501', null, 'nadie borra a mano');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000531fc', true);
select is((select count(*)::int from almuerzos_planificados where persona_id::text like '%5311_' or persona_id::text like '%5312_'), 1, 'una integrante solo ve el suyo');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000531fd', true);
select is((select count(*)::int from almuerzos_planificados where persona_id::text like '%5311_' or persona_id::text like '%5312_'), 0, 'la líder de otra sede no ve ninguno');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000531fe', true);
select is((select count(*)::int from almuerzos_planificados where persona_id::text like '%5311_' or persona_id::text like '%5312_'), 3, 'la líder de la sede ve los de su equipo');
reset role;

select ok((select t = (select count(*) from turnos) and j = (select count(*) from jornadas) from _antes), 'no tocó turnos ni jornadas');

select * from finish();
rollback;
