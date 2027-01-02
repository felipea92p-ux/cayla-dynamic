-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local.
-- ============================================================================
-- 533_un_turno_puede_no_llevar_almuerzo.test.sql
-- ============================================================================
-- La 0649: para UN día se puede decir que alguien no almuerza en su turno, o que
-- sí almuerza el día que su horario no lo lleva. Lo que importa:
--   1. las horas que le tocaban ese día cambian, y solo ese día;
--   2. mover solo la HORA del almuerzo no cambia ninguna hora;
--   3. quien puede cambiarlo es quien puede cambiar un turno: la líder no en el
--      suyo, y nadie en un periodo ya pagado;
--   4. la llamada de tres argumentos de la pantalla de antes sigue funcionando;
--   5. en la planilla de quien tiene jornada pactada, la tardanza de un turno
--      corrido se descuenta, y cumplir sigue dando el sueldo exacto.
-- ============================================================================
begin;
select plan(31);

insert into sedes (id, codigo, nombre, activa, tipo) values
  ('00000000-0000-0000-0000-000000533000', 'ZZ533', 'Sede de laboratorio', true, 'tienda');
set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado, tipo_vinculo, sueldo_fijo) values
  ('00000000-0000-0000-0000-0000005330ad', 'Admin',   'Lab533', '00000000-0000-0000-0000-000000533000', 'admin',           'x', '00000000-0000-0000-0000-0000005330ff', '2020-01-01', 'activo', 'planilla', false),
  ('00000000-0000-0000-0000-0000005330aa', 'Lider',   'Lab533', '00000000-0000-0000-0000-000000533000', 'supervisor_sede', 'x', '00000000-0000-0000-0000-0000005330fe', '2020-01-01', 'activo', 'planilla', false),
  ('00000000-0000-0000-0000-000000533001', 'Piso',    'Lab533', '00000000-0000-0000-0000-000000533000', 'integrante',      'x', null, '2020-01-01', 'activo', 'planilla', false),
  ('00000000-0000-0000-0000-000000533002', 'Cumple',  'Lab533', '00000000-0000-0000-0000-000000533000', 'integrante',      'x', null, '2020-01-01', 'activo', 'planilla', false),
  ('00000000-0000-0000-0000-000000533003', 'Tarde',   'Lab533', '00000000-0000-0000-0000-000000533000', 'integrante',      'x', null, '2020-01-01', 'activo', 'planilla', false);
set session_replication_role = origin;

-- Todos los días de 07:45 a 16:30 con 60 min.
insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia)
select id, '2020-01-01', '07:45', '16:30', 60, 60, '{0,1,2,3,4,5,6}',
       (select jsonb_object_agg(d::text, '{"e":"07:45","s":"16:30","r":60}'::jsonb) from generate_series(0, 6) d)
  from personas where apellidos = 'Lab533' and nombres not in ('Cumple', 'Tarde');

create temporary table _dia as select fn_hoy_lima() + 3 as d;
grant select on _dia to authenticated;
create or replace function pg_temp.horas(p uuid, f date) returns numeric language sql as $$ select fn_horas_programadas_dia(p, f) $$;

-- ── 1 · Las horas de ese día ─────────────────────────────────────────────────
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005330fe', true);
select fn_set_turno('00000000-0000-0000-0000-000000533001', (select d from _dia), '07:45', '14:15');
select is(pg_temp.horas('00000000-0000-0000-0000-000000533001', (select d from _dia)), 5.5::numeric, 'el problema: un turno de 07:45 a 14:15 se contaba de 5.5 h');
select lives_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000533001', (select d from _dia), null, 0) $$, 'la líder dice que ese día no almuerza');
select is(pg_temp.horas('00000000-0000-0000-0000-000000533001', (select d from _dia)), 6.5::numeric, 'sin almuerzo son las del turno entero');
select is(pg_temp.horas('00000000-0000-0000-0000-000000533001', (select d from _dia) + 1), 7.75::numeric, 'al día siguiente manda su horario');
select results_eq($$ select desde, minutos from almuerzos_planificados where persona_id = '00000000-0000-0000-0000-000000533001' $$, $$ values (null::time, 0) $$, 'queda sin hora y con 0 minutos');
select is((select valor_anterior || ' → ' || valor_nuevo from correcciones_auditoria where persona_id = '00000000-0000-0000-0000-000000533001' and campo_modificado = 'turnos.almuerzo'), 'Sin hora → No almuerza', 'el rastro lo dice con palabras');
select matches((select motivo from correcciones_auditoria where persona_id = '00000000-0000-0000-0000-000000533001' and campo_modificado = 'turnos.almuerzo'), '^Almuerzo del \d\d/\d\d/\d{4} .*Cambia las horas que le tocan ese día\.$', 'y dice que cambia sus horas');
select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000533001', (select d from _dia), null, 0);
select is((select count(*)::int from correcciones_auditoria where persona_id = '00000000-0000-0000-0000-000000533001' and campo_modificado = 'turnos.almuerzo'), 1, 'repetirlo no deja otro rastro');

select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000533001', (select d from _dia), null, 75);
select is(pg_temp.horas('00000000-0000-0000-0000-000000533001', (select d from _dia)), 5.25::numeric, 'también se le puede dar almuerzo de otra duración, sin saber a qué hora');
select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000533001', (select d from _dia), null, null);
select is((select count(*)::int from almuerzos_planificados where persona_id = '00000000-0000-0000-0000-000000533001'), 0, 'con los dos en null se borra…');
select is(pg_temp.horas('00000000-0000-0000-0000-000000533001', (select d from _dia)), 5.5::numeric, '…y vuelve a mandar su horario');

-- ── 2 · Mover solo la hora no cambia horas, y la llamada de antes sigue viva ──
select lives_ok($$ select fn_set_almuerzo_del_dia(p_persona_id => '00000000-0000-0000-0000-000000533001', p_fecha => (select d from _dia), p_desde => '12:00') $$, 'con tres argumentos, como la pantalla de antes');
select is(pg_temp.horas('00000000-0000-0000-0000-000000533001', (select d from _dia)), 5.5::numeric, 'la hora del almuerzo no cambia sus horas');
select ok((select motivo like '%No cambia sus horas%' from correcciones_auditoria where persona_id = '00000000-0000-0000-0000-000000533001' and valor_nuevo = '12:00'), 'y el rastro lo dice');

-- ── 3 · Lo que no se puede ───────────────────────────────────────────────────
select throws_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000533001', (select d from _dia), null, 6) $$, 'El almuerzo dura entre 45 y 120 minutos, o 0 si ese día no almuerza.', 'un 6 en vez de 60 no pasa');
select throws_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000533001', (select d from _dia), null, 180) $$, 'El almuerzo dura entre 45 y 120 minutos, o 0 si ese día no almuerza.');
select throws_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000533001', (select d from _dia), '13:00', 0) $$, 'Si ese día no almuerza, no lleva hora de almuerzo.');
select throws_ok($$ insert into almuerzos_planificados (persona_id, fecha, creado_por) values ('00000000-0000-0000-0000-000000533001', '2030-01-01', '00000000-0000-0000-0000-0000005330ad') $$, '23514', null, 'una fila que no dice nada no existe');
select throws_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-0000005330aa', (select d from _dia), null, 0) $$, 'No puedes decidir si almuerzas en tu propio turno: cambia las horas que te tocan. Pídeselo a DO o a un administrador.', 'la líder no se quita el almuerzo a sí misma');
select lives_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-0000005330aa', (select d from _dia), '13:00') $$, 'pero sí mueve la hora del suyo, como hasta ahora');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005330ff', true);
select lives_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-0000005330aa', (select d from _dia), null, 0) $$, 'un administrador sí se lo quita');

insert into periodos_planilla (fecha_ini, fecha_fin, estado) values ('2035-01-01', '2035-01-31', 'pagado');
select throws_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000533001', '2035-01-10', null, 0) $$, 'Esa fecha cae en un periodo ya PAGADO: cambiar si almuerza alteraría una planilla ya pagada. Reabre el periodo primero.', 'en un periodo pagado no se cambia si almuerza');
select lives_ok($$ select fn_set_almuerzo_del_dia('00000000-0000-0000-0000-000000533001', '2035-01-10', '13:00') $$, 'la hora sí: no mueve el pago');
delete from periodos_planilla where fecha_ini = '2035-01-01';  -- el pacto de abajo no se fija antes de un periodo pagado

-- ── 4 · Los permisos ─────────────────────────────────────────────────────────
select ok(to_regprocedure('fn_set_almuerzo_del_dia(uuid,date,time)') is null, 'no quedan dos funciones con el mismo nombre');
select ok(not has_function_privilege('anon', 'fn_set_almuerzo_del_dia(uuid,date,time,int)', 'EXECUTE'), 'sin sesión no se llama');
select ok(not has_function_privilege('authenticated', 'fn_horas_programadas_dia(uuid,date)', 'EXECUTE'), 'las horas programadas siguen siendo internas');

-- ── 5 · La planilla de quien tiene jornada pactada (0642) ────────────────────
-- Como en la 526: 2027-01-29 → 2027-02-28, lunes a sábado, 6 h 10 min al día (26 días = 160.33 h) y S/ 1,300. Aquí su horario es
-- de 07:45 a 14:55 con 60 min, y el miércoles 3 de febrero sale a las 13:55 sin almorzar: también 6 h 10 min, corridas.
insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
select id, 'colibri', 1300, '2020-01-01' from personas where apellidos = 'Lab533' and nombres in ('Cumple', 'Tarde');
insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia)
select id, '2020-01-01', '07:45', '14:55', 60, 60, '{1,2,3,4,5,6}',
       (select jsonb_object_agg(d::text, '{"e":"07:45","s":"14:55","r":60}'::jsonb) from generate_series(1, 6) d)
  from personas where apellidos = 'Lab533' and nombres in ('Cumple', 'Tarde');
select fn_set_jornada_pactada(id, 37, '2027-01-01', 'Pacto de 37 h por S/ 1,300') from personas where apellidos = 'Lab533' and nombres in ('Cumple', 'Tarde');
insert into turnos (persona_id, fecha, hora_entrada, hora_salida, es_descanso, origen)
select id, '2027-02-03', '07:45', '13:55', false, 'manual' from personas where apellidos = 'Lab533' and nombres in ('Cumple', 'Tarde');
insert into jornadas (persona_id, fecha, horas_trabajadas, estado)
select p.id, d::date, case when p.nombres = 'Tarde' and d::date = '2027-02-03' then 5.67 else 6.17 end, 'cerrada'
  from personas p, generate_series(date '2027-01-29', date '2027-02-28', interval '1 day') d
 where p.apellidos = 'Lab533' and p.nombres in ('Cumple', 'Tarde') and extract(dow from d) between 1 and 6;
create or replace function pg_temp.fila(p_nombre text) returns jsonb language sql as $f$
  select x from jsonb_array_elements(fn_planilla_calcular('2027-01-29', '2027-02-28') -> 'filas') x where x->>'nombre' = p_nombre || ' Lab533';
$f$;

select is((pg_temp.fila('Tarde')->>'pago_base')::numeric, 1300.00::numeric, 'el problema: sin decir que no almuerza, 30 min tarde en un turno corrido no se descontaban');
select fn_set_almuerzo_del_dia(id, '2027-02-03', null, 0) from personas where apellidos = 'Lab533' and nombres in ('Cumple', 'Tarde');
select is((pg_temp.fila('Tarde')->>'pago_base')::numeric, 1295.97::numeric, 'dicho, se restan sus minutos: lo mismo que cualquier otro día (526)');
select is((pg_temp.fila('Cumple')->>'pago_base')::numeric, 1300.00::numeric, 'y quien cumple cobra sus 1,300 exactos');
select is((pg_temp.fila('Cumple')->>'horas_programadas_periodo')::numeric, 160.33::numeric, 'las horas del periodo son 26 días de 6 h 10 min');
select is(pg_temp.horas('00000000-0000-0000-0000-000000533002', '2027-02-04'), pg_temp.horas('00000000-0000-0000-0000-000000533002', '2027-02-03'), 'el día corrido y el de almuerzo valen lo mismo');

select * from finish();
rollback;
