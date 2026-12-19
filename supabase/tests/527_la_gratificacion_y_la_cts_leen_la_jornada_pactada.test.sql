-- ============================================================================
-- 527_la_gratificacion_y_la_cts_leen_la_jornada_pactada.test.sql
-- ============================================================================
-- Migración 0643. `fn_provisiones` devenga a quien tiene jornada pactada (0641) lo que
-- le paga la planilla (0642): su sueldo completo si cumple lo que le tocaba. Quien no
-- tiene pacto devenga EXACTAMENTE como antes.
--
-- Laboratorio: ene–jun de 2027 con los periodos de planilla 29→28 (el de enero, del 1 al 28).
-- Todas trabajan lunes a sábado de 07:45 a 13:55 (6 h 10 min) por S/ 1,300 y se miden al 28-jun,
-- cierre de un periodo, para que el semestre sean seis periodos enteros: 6 × 1,300 = 7,800, y la
-- gratificación (media remuneración, 8.333 %) tiene que dar 650.00. Los feriados no se trabajan:
-- la planilla los acredita y la provisión también.
--
--   1. cumple todo → 650.00 (antes de la 0643: 526.75, S/ 123.25 de menos)
--   2. falta un día → baja un día de 50: 650 − 50 × 0.08333 = 645.83
--   3. una semana de vacaciones → no baja: 650.00
--   4. una hora marcada de más, sin autorización → no sube
--   5. recupera el día en domingo con autorización → vuelve a 650.00
--   6. un feriado dentro de vacaciones o de un descanso médico → una sola vez, no dos
--   7. sin pacto → el devengado de siempre; con pacto y sin horario → también
-- ============================================================================
begin;
select plan(11);

insert into sedes (id, codigo, nombre, activa) values
  ('00000000-0000-0000-0000-000000527000', 'ZZ527', 'Sede de laboratorio', true);

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, estado, pin_hash, auth_user_id, fecha_ingreso, tipo_vinculo, sueldo_fijo) values
  ('00000000-0000-0000-0000-0000005270ad', 'Admin',      'Lab527', '00000000-0000-0000-0000-000000527000', 'admin',      'activo', 'x', '00000000-0000-0000-0000-0000005270ff', '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000527001', 'Cumple',     'Lab527', '00000000-0000-0000-0000-000000527000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000527002', 'Falta',      'Lab527', '00000000-0000-0000-0000-000000527000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000527003', 'Vacas',      'Lab527', '00000000-0000-0000-0000-000000527000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000527004', 'DeMas',      'Lab527', '00000000-0000-0000-0000-000000527000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000527005', 'Recup',      'Lab527', '00000000-0000-0000-0000-000000527000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000527006', 'SinPacto',   'Lab527', '00000000-0000-0000-0000-000000527000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000527007', 'SinHorario', 'Lab527', '00000000-0000-0000-0000-000000527000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000527008', 'VacFer',     'Lab527', '00000000-0000-0000-0000-000000527000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000527009', 'MedFer',     'Lab527', '00000000-0000-0000-0000-000000527000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false);
set session_replication_role = origin;

insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
select id, 'colibri', 1300, '2020-01-01' from personas where apellidos = 'Lab527' and nombres <> 'Admin';

insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia)
select id, '2020-01-01', '07:45', '13:55', 0, 0, '{1,2,3,4,5,6}',
       '{"1":{"e":"07:45","s":"13:55","r":0},"2":{"e":"07:45","s":"13:55","r":0},"3":{"e":"07:45","s":"13:55","r":0},
         "4":{"e":"07:45","s":"13:55","r":0},"5":{"e":"07:45","s":"13:55","r":0},"6":{"e":"07:45","s":"13:55","r":0}}'::jsonb
  from personas where apellidos = 'Lab527' and nombres not in ('Admin', 'SinHorario');
-- SinHorario: su horario empieza después del semestre, así que al empezar cada periodo no tiene ninguno.
insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia)
values ('00000000-0000-0000-0000-000000527007', '2030-01-01', '07:45', '13:55', 0, 0, '{1,2,3,4,5,6}', null);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005270ff', true);
select fn_set_jornada_pactada(id, 37, '2027-01-01', 'Pacto de 37 h por S/ 1,300')
  from personas where apellidos = 'Lab527' and nombres not in ('Admin', 'SinPacto');

insert into periodos_planilla (fecha_ini, fecha_fin, estado) values
  ('2027-01-01', '2027-01-28', 'abierto'), ('2027-01-29', '2027-02-28', 'abierto'), ('2027-03-01', '2027-03-28', 'abierto'),
  ('2027-03-29', '2027-04-28', 'abierto'), ('2027-04-29', '2027-05-28', 'abierto'), ('2027-05-29', '2027-06-28', 'abierto'),
  ('2027-06-29', '2027-07-28', 'abierto');

-- Marcas: lunes a sábado, 6.17 h (una centésima por encima de lo programado: el tope del día las deja en 6.1667).
insert into jornadas (persona_id, fecha, horas_trabajadas, estado)
select p.id, d::date, 6.17, 'cerrada'
  from personas p, generate_series(date '2027-01-01', date '2027-06-30', interval '1 day') d
 where p.apellidos = 'Lab527' and p.nombres <> 'Admin' and extract(dow from d) between 1 and 6
   and d::date not in (select fecha from feriados)                                   -- no se trabajan los feriados
   and not (p.nombres = 'Falta'  and d::date = '2027-02-03')                         -- faltó un día
   and not (p.nombres = 'Vacas'  and d::date between '2027-02-08' and '2027-02-13') -- una semana de vacaciones
   and not (p.nombres = 'Recup'  and d::date = '2027-02-03')
   and not (p.nombres in ('VacFer', 'MedFer') and d::date between '2027-03-22' and '2027-03-27');  -- ausentes con el feriado dentro                        -- faltó un día…
update jornadas set horas_trabajadas = 7.17 where persona_id = '00000000-0000-0000-0000-000000527004' and fecha = '2027-02-03';  -- una hora de más
-- Recup lo recuperó el domingo 7 de febrero, autorizado por escrito antes (se escribe la fila como la deja la función).
insert into jornadas (persona_id, fecha, horas_trabajadas, estado) values ('00000000-0000-0000-0000-000000527005', '2027-02-07', 6.17, 'cerrada');
insert into horas_autorizadas (persona_id, fecha, horas, tipo, motivo)
values ('00000000-0000-0000-0000-000000527005', '2027-02-07', 6.17, 'recuperacion', 'recupera el 3 de febrero, acordado por escrito');
-- DeMas marcó además un domingo que no le tocaba, sin autorización.
insert into jornadas (persona_id, fecha, horas_trabajadas, estado) values ('00000000-0000-0000-0000-000000527004', '2027-02-07', 6, 'cerrada');

insert into ausencias (persona_id, tipo, fecha_inicio, fecha_fin, motivo, registrada_por)
values ('00000000-0000-0000-0000-000000527003', 'vacaciones', '2027-02-08', '2027-02-13', 'lab', '00000000-0000-0000-0000-0000005270ad'),
       ('00000000-0000-0000-0000-000000527008', 'vacaciones', '2027-03-22', '2027-03-27', 'lab', '00000000-0000-0000-0000-0000005270ad');
insert into ausencias (persona_id, tipo, fecha_inicio, fecha_fin, motivo, registrada_por, aprobada_por, aprobada_at)
values ('00000000-0000-0000-0000-000000527009', 'descanso_medico', '2027-03-22', '2027-03-27', 'lab', '00000000-0000-0000-0000-0000005270ad', '00000000-0000-0000-0000-0000005270ad', now());

create or replace function pg_temp.grati(p_nombre text) returns numeric language sql as $f$
  select (p->>'grati_s1')::numeric
    from jsonb_array_elements(fn_provisiones('2027-06-28'::date)->'personas') p
   where p->>'nombre' = p_nombre || ' Lab527' limit 1
$f$;

select ok(abs(pg_temp.grati('Cumple') - 650.00) <= 0.05,
  'Quien cumple todo lo que le tocaba devenga sobre sus 1,300 de cada periodo: gratificación 650.00 (antes 526.75)');
select ok(abs(pg_temp.grati('Falta') - 645.83) <= 0.05,
  'Un día faltado baja un día de 50: 645.83');
select ok(abs(pg_temp.grati('Vacas') - 650.00) <= 0.05,
  'Una semana de vacaciones no baja la gratificación: el día vale lo que le tocaba (650.00)');
select ok(abs(pg_temp.grati('DeMas') - 650.00) <= 0.05,
  'Una hora marcada de más y un domingo sin autorizar no suben lo devengado: 650.00');
select ok(abs(pg_temp.grati('Recup') - 650.00) <= 0.05,
  'El domingo recuperado con autorización por escrito compensa el día faltado: 650.00');
-- Jueves y Viernes Santo (25 y 26 de marzo) caen dentro de la ausencia: se devengan UNA vez (por el feriado), no dos.
select ok(abs(pg_temp.grati('VacFer') - 650.00) <= 0.05,
  'Un feriado dentro de vacaciones se devenga una sola vez: 650.00 (con el doble conteo daba ~659)');
select ok(abs(pg_temp.grati('MedFer') - 650.00) <= 0.05,
  'Un feriado dentro de un descanso médico aprobado también se devenga una sola vez: 650.00');
select ok(pg_temp.grati('SinPacto') between 520 and 523,
  'Quien no tiene pacto devenga como siempre (6.5 h por día del mes), no 650');
select is(pg_temp.grati('SinHorario'), pg_temp.grati('SinPacto'),
  'Con pacto y sin horario cargado también devenga como siempre');
select ok(pg_temp.grati('Cumple') > pg_temp.grati('SinPacto') + 100,
  'La diferencia entre cumplir con pacto y sin pacto es la que la 0643 cierra (más de S/ 100 por semestre)');
select ok(exists (select 1 from pg_proc where proname = 'fn_provisiones' and prosrc like '%CAMBIO 0643%'),
  'fn_provisiones lleva la marca CAMBIO 0643');

select * from finish();
rollback;
