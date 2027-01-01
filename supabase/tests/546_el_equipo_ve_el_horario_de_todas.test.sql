-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 546_el_equipo_ve_el_horario_de_todas.test.sql
-- ============================================================================
-- La 0662. Lo que importa: que cada quien vea a su sede y solo a su sede, sin
-- enterarse de por qué falta nadie ni de qué vínculo tiene; que no sirva de
-- archivo de las semanas pasadas; y que el cambio con una compañera funcione en
-- un día que sale del horario base sin tocar ese horario, sin convertir un
-- feriado en obligatorio y sin aplicar nada si algo cambió en el medio.
-- ============================================================================
begin;
select plan(34);

insert into sedes (id, codigo, nombre, activa, tipo) values
  ('00000000-0000-0000-0000-000000054600', 'ZZ54A', 'Sede de laboratorio A', true, 'tienda'),
  ('00000000-0000-0000-0000-000000054601', 'ZZ54B', 'Sede de laboratorio B', true, 'tienda');

-- El mismo sufijo para la persona (…54610) y su cuenta (…546a0).
set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado, tipo_vinculo, cuenta_de_servicio, fecha_fin_contrato, fecha_cese, motivo_cese)
select ('00000000-0000-0000-0000-0000000546' || n)::uuid, nom, 'Lab', ('00000000-0000-0000-0000-00000005460' || sede)::uuid, rol::rol_usuario, 'x',
       ('00000000-0000-0000-0000-00000005a6' || n)::uuid, '2024-01-01', est, vinc, serv, fin,
       case when est = 'inactivo' then fn_hoy_lima() - 1 end, case when est = 'inactivo' then 'renuncia' end
  from (values
    ('10', 'Lider',     '0', 'supervisor_sede', 'activo',   'planilla', false, null::date),
    ('11', 'Xio',       '0', 'integrante',      'activo',   'planilla', false, null),
    ('12', 'Yoli',      '0', 'integrante',      'activo',   'planilla', false, null),
    ('13', 'Zoe',       '0', 'integrante',      'activo',   'rxh',      false, null),
    ('14', 'Vaca',      '0', 'integrante',      'activo',   'planilla', false, null),
    ('15', 'Mei',       '0', 'integrante',      'activo',   'planilla', false, null),
    ('16', 'Fin',       '0', 'integrante',      'activo',   'planilla', false, fn_hoy_lima() + 1),
    ('17', 'Nada',      '0', 'integrante',      'activo',   'planilla', false, null),
    ('18', 'Baja',      '0', 'integrante',      'inactivo', 'planilla', false, null),
    ('19', 'Estacion',  '0', 'integrante',      'activo',   'no_trabajador', true, null),
    ('21', 'Pia',       '0', 'integrante',      'activo',   'prueba',   false, null),
    ('20', 'Wendy',     '1', 'integrante',      'activo',   'planilla', false, null)) v(n, nom, sede, rol, est, vinc, serv, fin);
set session_replication_role = origin;

create temporary table _l as
  select d as esta, d + 7 as prox, d + 28 as ultima from (select fn_hoy_lima() - (extract(isodow from fn_hoy_lima())::int - 1) as d) x;
grant select on _l to authenticated;
delete from feriados where fecha between (select esta from _l) and (select ultima + 7 from _l);

-- El horario base: todos los días iguales. Xio en la mañana y Yoli en la tarde, del mismo largo; Zoe más largo.
insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, dias_laborables, horario_por_dia, almuerzo_min_minutos)
select ('00000000-0000-0000-0000-0000000546' || n)::uuid, '2026-01-01', e::time, s::time, '{0,1,2,3,4,5,6}',
       (select jsonb_object_agg(i::text, jsonb_build_object('e', e, 's', s)) from generate_series(0, 6) i), 0
  from (values ('10', '08:00', '18:00'), ('11', '08:30', '14:30'), ('12', '14:00', '20:00'), ('13', '10:00', '18:00'), ('14', '14:00', '20:00'),
               ('15', '14:00', '20:00'), ('16', '14:15', '21:15'), ('18', '14:00', '20:00'), ('19', '14:00', '20:00'), ('20', '14:00', '20:00')) v(n, e, s);

insert into ausencias (persona_id, tipo, fecha_inicio, fecha_fin, registrada_por, motivo) values
  ('00000000-0000-0000-0000-000000054614', 'vacaciones',      (select prox from _l), (select prox + 6 from _l), '00000000-0000-0000-0000-000000054610', 'Viaje'),
  ('00000000-0000-0000-0000-000000054615', 'descanso_medico', (select prox from _l), (select prox + 6 from _l), '00000000-0000-0000-0000-000000054610', 'Algo de salud');

-- Xio descansa el martes (turno puesto) y el miércoles tiene un turno sin hora de salida: la pone su horario.
insert into turnos (persona_id, fecha, hora_entrada, hora_salida, es_descanso, origen) values
  ('00000000-0000-0000-0000-000000054611', (select prox + 1 from _l), null,    null, true,  'panel'),
  ('00000000-0000-0000-0000-000000054611', (select prox + 2 from _l), '09:00', null, false, 'panel'),
  -- Pia no tiene horario base: solo viene el lunes.
  ('00000000-0000-0000-0000-000000054621', (select prox from _l), '15:00', '21:00', false, 'panel');

create function pg_temp.soy(n text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000005a6' || n, true);
$$;
create function pg_temp.id(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000546' || n)::uuid $$;

-- ── A · Quién sale y quién no ────────────────────────────────────────────────
select pg_temp.soy('11');
create temporary table _eq as select * from fn_horario_del_equipo((select prox from _l));
select is((select array_agg(distinct nombres order by nombres) from _eq), array['Fin', 'Lider', 'Mei', 'Pia', 'Vaca', 'Xio', 'Yoli', 'Zoe'],
  'sale su sede: ni otra sede, ni quien ya no está, ni la cuenta de la estación, ni quien no tiene horario');
select is((select count(*)::int from _eq), 8 * 7, 'siete días por persona');
select is((select nombres from fn_horario_del_equipo((select prox from _l)) limit 1), 'Xio', 'ella va primero');
select is((select array_agg(distinct nombres) from _eq where soy_yo), array['Xio'], 'y solo ella es «yo»');
select is((select array_agg(distinct nombres) from _eq where es_lider), array['Lider'], 'dice quién es líder de equipo');

-- ── B · Lo que no se cuenta ──────────────────────────────────────────────────
select is((select array_agg(distinct estado) from _eq where nombres = 'Vaca'), array['vacaciones'], 'unas vacaciones se dicen');
select is((select array_agg(distinct estado) from _eq where nombres = 'Mei'), array['motivo_personal'], 'un descanso médico sale como motivo personal');
select ok((select bool_and(entrada is null and salida is null) from _eq where nombres in ('Vaca', 'Mei')), 'y sin el turno que habrían hecho');
select is((select array_agg(a order by a) from (select unnest(proargnames[2:]) a from pg_proc where proname = 'fn_horario_del_equipo') x),
  array['apellidos', 'entrada', 'es_lider', 'estado', 'fecha', 'nombres', 'persona_id', 'salida', 'se_puede_cambiar', 'soy_yo'],
  'no devuelve el vínculo, el tipo de ausencia ni nada más: una columna nueva aquí la ve todo el equipo');
select is((select count(*)::int from _eq where nombres = 'Fin' and estado = 'turno'), 7,
  'a quien se le acaba el contrato no se le borra la fila: el equipo no se entera por aquí');

-- ── C · La cascada: turno del día, si no horario base ────────────────────────
select is((select estado from _eq where soy_yo and fecha = (select prox + 1 from _l)), 'descanso', 'un descanso puesto manda sobre el horario');
select is((select entrada || ' ' || salida from _eq where soy_yo and fecha = (select prox + 2 from _l)), '09:00:00 14:30:00',
  'un turno sin salida toma la de su horario');
select is((select entrada || ' ' || salida from _eq where soy_yo and fecha = (select prox from _l)), '08:30:00 14:30:00', 'sin turno, su horario base');

-- ── D · Hasta dónde se mira ──────────────────────────────────────────────────
select throws_ok(format('select * from fn_horario_del_equipo(%L)', (select esta - 7 from _l)), 'P0001',
  'El horario del equipo se ve de esta semana a las cuatro siguientes.', 'las semanas pasadas de las demás no se ven');
select lives_ok(format('select * from fn_horario_del_equipo(%L)', (select ultima from _l)), 'la cuarta semana siguiente, sí');
select throws_ok(format('select * from fn_horario_del_equipo(%L)', (select ultima + 7 from _l)), 'P0001', null, 'la quinta, no');
select throws_ok(format('select * from fn_horario_del_equipo(%L)', (select prox + 1 from _l)), 'P0001', null, 'y siempre desde un lunes');
select pg_temp.soy('18');
select throws_ok(format('select * from fn_horario_del_equipo(%L)', (select prox from _l)), 'P0001', 'No autorizado.', 'quien ya no está no lo ve');
select ok(not has_function_privilege('anon', 'fn_horario_del_equipo(date)', 'execute')
      and not has_function_privilege('authenticated', 'fn_turno_que_rige(uuid,date)', 'execute')
      and not has_function_privilege('authenticated', 'fn_turno_cambiable(uuid,date)', 'execute'),
  'sin cuenta no se ve, y las reglas de adentro no se llaman sueltas (dirían el turno de cualquiera)');

-- ── E · Qué se puede cambiar: lo mismo en la tabla que en el formulario ──────
select pg_temp.soy('11');
select is((select array_agg(distinct nombres) from _eq where se_puede_cambiar), array['Pia', 'Yoli'],
  'solo con quien trabaja lo mismo a otra hora: ni la de ocho horas ni las que no vienen');
select is((select array_agg(persona_id order by persona_id) from fn_turno_cambio_candidatas((select prox from _l))),
  (select array_agg(persona_id order by persona_id) from _eq where se_puede_cambiar and fecha = (select prox from _l)), 'la tabla y el formulario dicen lo mismo');
select is((select count(*)::int from fn_horario_del_equipo((select ultima from _l)) where se_puede_cambiar), 0,
  'más allá de tres semanas se mira, pero no se pide');

-- ── F · Cambiar un día que sale del horario base ────────────────────────────
create temporary table _ids (clave text primary key, id uuid);
insert into _ids select 'c1', fn_turno_cambio_proponer((select prox from _l), pg_temp.id('12'));
select is((select count(*)::int from fn_horario_del_equipo((select prox from _l)) where se_puede_cambiar and fecha = (select prox from _l)), 0,
  'con un cambio pendiente, ese día ya no se ofrece otro: tampoco con Pia, que sigue libre');
select is((select array_agg(distinct estado order by estado) from _eq where nombres = 'Pia'), array['sin_horario', 'turno'],
  'un día sin turno ni horario se dice así, y no como descanso');
select pg_temp.soy('12');
select fn_turno_cambio_contestar((select id from _ids where clave = 'c1'), true);
select is((select count(*)::int from turnos where fecha = (select prox from _l) and persona_id in (pg_temp.id('11'), pg_temp.id('12'))), 0,
  'que la compañera acepte no escribe nada');
select pg_temp.soy('10');
select fn_turno_cambio_resolver((select id from _ids where clave = 'c1'), true);
select is((select string_agg(hora_entrada || '-' || hora_salida, ' ' order by persona_id) from turnos
            where fecha = (select prox from _l) and persona_id in (pg_temp.id('11'), pg_temp.id('12'))),
  '14:00:00-20:00:00 08:30:00-14:30:00', 'al aprobarlo nacen los dos turnos, intercambiados');
select is((select count(*)::int from correcciones_auditoria where persona_id in (pg_temp.id('11'), pg_temp.id('12'))
             and campo_modificado = 'turnos.horario' and corregido_por = pg_temp.id('10')), 2, 'con su rastro, uno por cada una');
select is((select horario_por_dia -> '1' ->> 'e' from horarios_asignados where persona_id = pg_temp.id('11')), '08:30', 'su horario de siempre no se toca');

-- ── G · Si algo cambió en el medio, no se aplica nada ───────────────────────
select pg_temp.soy('11');
insert into _ids select 'c2', fn_turno_cambio_proponer((select prox + 3 from _l), pg_temp.id('12'));
select pg_temp.soy('12');
select fn_turno_cambio_contestar((select id from _ids where clave = 'c2'), true);
update horarios_asignados set horario_por_dia = (select jsonb_object_agg(i::text, '{"e":"15:00","s":"21:00"}'::jsonb) from generate_series(0, 6) i)
 where persona_id = pg_temp.id('12');
select pg_temp.soy('10');
select throws_ok(format('select fn_turno_cambio_resolver(%L, true)', (select id from _ids where clave = 'c2')), 'P0001',
  'Uno de los dos turnos cambió desde que se propuso el cambio. Hay que proponerlo de nuevo.', 'si la líder le cambió el horario base, se niega');
select is((select count(*)::int from turnos where fecha = (select prox + 3 from _l) and persona_id in (pg_temp.id('11'), pg_temp.id('12'))), 0,
  'y no escribe ninguno de los dos');
insert into ausencias (persona_id, tipo, fecha_inicio, fecha_fin, registrada_por)
values (pg_temp.id('12'), 'salud', (select prox + 4 from _l), (select prox + 4 from _l), pg_temp.id('10'));
select pg_temp.soy('11');
select throws_ok(format('select fn_turno_cambio_proponer(%L, %L)', (select prox + 4 from _l), pg_temp.id('12')), 'P0001', null, 'con quien no viene ese día, no');

-- ── H · El feriado ───────────────────────────────────────────────────────────
insert into feriados (fecha, nombre) values ((select prox + 5 from _l), 'Feriado de laboratorio');
select is((select count(*)::int from fn_turno_cambio_candidatas((select prox + 5 from _l))), 0,
  'un feriado sin turno puesto no se cambia: el cambio lo volvería obligatorio');
insert into turnos (persona_id, fecha, hora_entrada, hora_salida, es_descanso, origen) values
  (pg_temp.id('11'), (select prox + 5 from _l), '08:30', '14:30', false, 'panel');
select is((select count(*)::int from fn_turno_cambio_candidatas((select prox + 5 from _l))), 0, 'ni aunque solo una lo tenga puesto');
insert into turnos (persona_id, fecha, hora_entrada, hora_salida, es_descanso, origen) values
  (pg_temp.id('12'), (select prox + 5 from _l), '14:00', '20:00', false, 'panel');
select is((select array_agg(persona_id) from fn_turno_cambio_candidatas((select prox + 5 from _l))), array[pg_temp.id('12')], 'con los dos turnos puestos, sí');

select * from finish();
rollback;
