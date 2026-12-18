-- ============================================================================
-- 526_la_planilla_paga_la_jornada_pactada.test.sql
-- ============================================================================
-- Migración 0642. Quien tiene jornada pactada (0641: 37 h por S/ 1,300) cobra su
-- sueldo del periodo entero si cumple lo que le tocaba, y cada hora no trabajada
-- baja ese sueldo en la misma proporción. Quien no la tiene cobra EXACTAMENTE
-- como antes.
--
-- Periodo de laboratorio: 2027-01-29 → 2027-02-28 (31 días: viernes a domingo).
-- Todas trabajan lunes a sábado de 07:45 a 13:55 (6 h 10 min = 6.1667 h):
-- 26 días × 6.1667 = 160.3333 h programadas, así que un día vale 1,300 ÷ 26 =
-- S/ 50.00 exactos. Las horas marcadas guardan dos decimales (6.17), una
-- centésima por encima de lo programado: el tope del día las deja en 6.1667.
--
--   1. cumple todo → 1,300.00;  falta un día → 1,250.00;  30 min tarde → 1,295.97
--   2. marca de más (o un día que no le tocaba) → no se paga solo, se informa
--   3. vacaciones y descanso médico → siguen pagándose: 1,300.00
--   4. el feriado: si no lo trabajó, su sueldo no baja (1,250 + 50 = 1,300);
--      si lo trabajó, el triple de siempre (1,300 + 50 + 50.03)
--   5. sin pacto → el pago de siempre, centavo por centavo; con pacto pero sin
--      horario cargado → también, y la fila lo dice
--   6. las provisiones salen de los 1,300
-- ============================================================================
begin;
select plan(34);

insert into sedes (id, codigo, nombre, activa) values
  ('00000000-0000-0000-0000-000000526000', 'ZZ526', 'Sede de laboratorio', true);

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, estado, pin_hash, auth_user_id, fecha_ingreso, tipo_vinculo, sueldo_fijo) values
  ('00000000-0000-0000-0000-0000005260ad', 'Admin',     'Lab526', '00000000-0000-0000-0000-000000526000', 'admin',      'activo', 'x', '00000000-0000-0000-0000-0000005260ff', '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000526001', 'Cumple',    'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000526002', 'Falta',     'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000526003', 'Tarde',     'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000526004', 'DeMas',     'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000526005', 'Vacas',     'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000526006', 'SinPacto',  'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000526007', 'SinHorario','Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000526008', 'Medico',    'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000526009', 'FerSi',     'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-00000052600a', 'FerNo',     'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-00000052600b', 'Vac2',      'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-00000052600c', 'Parcial',   'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-00000052600d', 'TurnoVac',  'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-00000052600e', 'Cesa',      'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-00000052600f', 'Recup',     'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000526010', 'MedFer',    'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000526011', 'Alza',       'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false),
  ('00000000-0000-0000-0000-000000526012', 'Hueco',      'Lab526', '00000000-0000-0000-0000-000000526000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', false);
set session_replication_role = origin;

insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
select id, 'colibri', 1300, '2020-01-01' from personas where apellidos = 'Lab526' and nombres <> 'Admin';

-- Lunes a sábado, 07:45–13:55, sin refrigerio: 37 h a la semana. SinHorario no tiene.
insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia)
select id, '2020-01-01', '07:45', '13:55', 0, 0, '{1,2,3,4,5,6}',
       '{"1":{"e":"07:45","s":"13:55","r":0},"2":{"e":"07:45","s":"13:55","r":0},"3":{"e":"07:45","s":"13:55","r":0},
         "4":{"e":"07:45","s":"13:55","r":0},"5":{"e":"07:45","s":"13:55","r":0},"6":{"e":"07:45","s":"13:55","r":0}}'::jsonb
  from personas where apellidos = 'Lab526' and nombres not in ('Admin', 'SinHorario');
insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia)
values ('00000000-0000-0000-0000-000000526007', '2030-01-01', '07:45', '13:55', 0, 0, '{1,2,3,4,5,6}', null);  -- empieza después del periodo: «sin horario»

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005260ff', true);
select fn_set_jornada_pactada(id, 37, '2027-01-01', 'Pacto de 37 h por S/ 1,300')
  from personas where apellidos = 'Lab526' and nombres not in ('Admin', 'SinPacto');

-- Un feriado de laboratorio, a mitad de semana.
insert into feriados (fecha, nombre) values ('2027-02-10', 'Feriado de laboratorio') on conflict do nothing;

-- Horas marcadas: todos los lunes a sábado del periodo, 6.17 h cada uno.
insert into jornadas (persona_id, fecha, horas_trabajadas, estado)
select p.id, d::date, 6.17, 'cerrada'
  from personas p, generate_series(date '2027-01-29', date '2027-02-28', interval '1 day') d
 where p.apellidos = 'Lab526' and p.nombres <> 'Admin' and extract(dow from d) between 1 and 6
   and not (p.nombres = 'Falta'  and d::date = '2027-02-03')                       -- faltó un día
   and not (p.nombres = 'Vacas'  and d::date between '2027-02-08' and '2027-02-13') -- una semana de vacaciones
   and not (p.nombres = 'Medico' and d::date between '2027-02-15' and '2027-02-17') -- tres días de descanso médico
   and not (p.nombres = 'FerNo'  and d::date = '2027-02-10')                       -- no trabajó el feriado
   and not (p.nombres = 'Vac2'   and d::date between '2027-02-15' and '2027-02-20') -- vacaciones sin feriado dentro
   and not (p.nombres = 'Parcial' and d::date >= '2027-02-02')                      -- vacaciones desde el 2 de febrero
   and not (p.nombres = 'TurnoVac' and d::date between '2027-02-08' and '2027-02-13')
   and not (p.nombres = 'Cesa'   and d::date > '2027-02-06')                        -- cesó el sábado 6 de febrero
   and not (p.nombres = 'Recup'  and d::date = '2027-02-03')                        -- faltó un día…
   and not (p.nombres = 'MedFer' and d::date between '2027-02-08' and '2027-02-13')
   and not (p.nombres = 'Alza'   and d::date between '2027-02-01' and '2027-02-06')  -- vacaciones ANTES de que suba el sueldo
   and not (p.nombres = 'Hueco'  and d::date between '2027-02-11' and '2027-02-13'); -- tres días sin horario (nadie podía marcarlos)
update jornadas set horas_trabajadas = 2 where persona_id = '00000000-0000-0000-0000-00000052600c' and fecha = '2027-02-01';   -- un día parcial
update jornadas set horas_trabajadas = 5.67 where persona_id = '00000000-0000-0000-0000-000000526003' and fecha = '2027-02-03';  -- 30 min tarde
update jornadas set horas_trabajadas = 7.17 where persona_id = '00000000-0000-0000-0000-000000526004' and fecha = '2027-02-03';  -- una hora de más
insert into jornadas (persona_id, fecha, horas_trabajadas, estado)
values ('00000000-0000-0000-0000-000000526004', '2027-02-07', 6, 'cerrada');                                                     -- y un domingo que no le tocaba

-- Recup: lo recuperó el domingo 7 de febrero, autorizado por escrito antes.
insert into jornadas (persona_id, fecha, horas_trabajadas, estado) values ('00000000-0000-0000-0000-00000052600f', '2027-02-07', 6.17, 'cerrada');
-- TurnoVac: Turnos le dio descanso el jueves 11, aunque su horario base dice que trabaja.
insert into turnos (persona_id, fecha, hora_entrada, hora_salida, es_descanso, origen) values
  ('00000000-0000-0000-0000-00000052600d', '2027-02-11', null, null, true, 'manual');
-- Cesa: su horario, su salario y su ficha se cierran el 6 de febrero, como lo deja un cese.
update horarios_asignados set vigente_hasta = '2027-02-06' where persona_id = '00000000-0000-0000-0000-00000052600e';
update asignaciones_salario set vigente_hasta = '2027-02-06' where persona_id = '00000000-0000-0000-0000-00000052600e';
set session_replication_role = replica;
update personas set fecha_cese = '2027-02-06', estado = 'inactivo' where id = '00000000-0000-0000-0000-00000052600e';
set session_replication_role = origin;
-- La función no acepta fechas pasadas (la autorización es previa) y este periodo es de 2027: se escribe la fila como
-- lo haría ella, desde una sesión de dueño de la base. Que la función la escribe igual lo prueba la 525.
insert into horas_autorizadas (persona_id, fecha, horas, tipo, motivo)
values ('00000000-0000-0000-0000-00000052600f', '2027-02-07', 6.17, 'recuperacion', 'recupera el 3 de febrero, acordado por escrito');

-- Alza: su sueldo sube de 1,300 a 1,500 el 15 de febrero y sus vacaciones (1 al 6) son ANTES de la subida.
update asignaciones_salario set vigente_hasta = '2027-02-14' where persona_id = '00000000-0000-0000-0000-000000526011';
insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
values ('00000000-0000-0000-0000-000000526011', 'colibri', 1500, '2027-02-15');
-- Hueco: su primer horario se cerró el 10 de febrero y el siguiente empieza el 15.
update horarios_asignados set vigente_hasta = '2027-02-10' where persona_id = '00000000-0000-0000-0000-000000526012';
insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia)
values ('00000000-0000-0000-0000-000000526012', '2027-02-15', '07:45', '13:55', 0, 0, '{1,2,3,4,5,6}',
        '{"1":{"e":"07:45","s":"13:55","r":0},"2":{"e":"07:45","s":"13:55","r":0},"3":{"e":"07:45","s":"13:55","r":0},
          "4":{"e":"07:45","s":"13:55","r":0},"5":{"e":"07:45","s":"13:55","r":0},"6":{"e":"07:45","s":"13:55","r":0}}'::jsonb);
insert into ausencias (persona_id, tipo, fecha_inicio, fecha_fin, motivo, registrada_por) values
  ('00000000-0000-0000-0000-000000526011', 'vacaciones', '2027-02-01', '2027-02-06', 'lab', '00000000-0000-0000-0000-0000005260ad'),
  ('00000000-0000-0000-0000-00000052600b', 'vacaciones', '2027-02-15', '2027-02-20', 'lab', '00000000-0000-0000-0000-0000005260ad'),
  ('00000000-0000-0000-0000-00000052600c', 'vacaciones', '2027-02-02', '2027-02-28', 'lab', '00000000-0000-0000-0000-0000005260ad'),
  ('00000000-0000-0000-0000-00000052600d', 'vacaciones', '2027-02-08', '2027-02-13', 'lab', '00000000-0000-0000-0000-0000005260ad');
insert into ausencias (persona_id, tipo, fecha_inicio, fecha_fin, motivo, registrada_por, aprobada_por, aprobada_at) values
  ('00000000-0000-0000-0000-000000526010', 'descanso_medico', '2027-02-08', '2027-02-13', 'lab', '00000000-0000-0000-0000-0000005260ad', '00000000-0000-0000-0000-0000005260ad', now());
insert into ausencias (persona_id, tipo, fecha_inicio, fecha_fin, motivo, registrada_por) values
  ('00000000-0000-0000-0000-000000526005', 'vacaciones', '2027-02-08', '2027-02-13', 'lab', '00000000-0000-0000-0000-0000005260ad');
insert into ausencias (persona_id, tipo, fecha_inicio, fecha_fin, motivo, registrada_por, aprobada_por, aprobada_at) values
  ('00000000-0000-0000-0000-000000526008', 'descanso_medico', '2027-02-15', '2027-02-17', 'lab', '00000000-0000-0000-0000-0000005260ad', '00000000-0000-0000-0000-0000005260ad', now());

create or replace function pg_temp.fila(p_nombre text) returns jsonb
language sql as $f$
  select x from jsonb_array_elements(fn_planilla_calcular('2027-01-29', '2027-02-28') -> 'filas') x
   where x->>'nombre' = p_nombre || ' Lab526';
$f$;

-- 1 · Cumplir, faltar, llegar tarde
select is((pg_temp.fila('Cumple')->>'pago_base')::numeric, 1300.00::numeric,
  'Cumple todo lo que le tocaba: sus 1,300 exactos, aunque marque 6.17 h donde le tocaban 6.1667');
select is((pg_temp.fila('Falta')->>'pago_base')::numeric, 1250.00::numeric,
  'Falta un día de 6 h 10 min: 1,300 − 1,300 ÷ 26 = 1,250.00');
select is((pg_temp.fila('Tarde')->>'pago_base')::numeric, 1295.97::numeric,
  'Llega 30 min tarde un día: se le restan sus minutos, no el día');

-- 2 · Lo de más no se paga solo
select is((pg_temp.fila('DeMas')->>'pago_base')::numeric, 1300.00::numeric,
  'Marca una hora de más y trabaja un domingo que no le tocaba: el pago base no sube');
select cmp_ok((pg_temp.fila('DeMas')->>'horas_sobre_tope')::numeric, '>=', 7.00::numeric,
  'Y esas horas quedan informadas para que DO decida si las autorizó');

-- 3 · Lo que se paga sin trabajar
select is((pg_temp.fila('Vacas')->>'total')::numeric, 1300.00::numeric,
  'Una semana de vacaciones con un feriado dentro: sigue cobrando sus 1,300 (el feriado se paga UNA vez)');
select is((pg_temp.fila('Vacas')->>'monto_vacaciones')::numeric, 250.00::numeric,
  'Los 5 días de vacaciones que no son feriado valen 5 × 50.00; el sexto lo acredita el feriado');
select is((pg_temp.fila('Vac2')->>'pago_base')::numeric, 1300.00::numeric,
  'Una semana de vacaciones sin feriado: 1,300 y los 6 días valen 6 × 50.00');
select is((pg_temp.fila('Vac2')->>'monto_vacaciones')::numeric, 300.00::numeric,
  'Seis días de vacaciones, 300.00');
select is((pg_temp.fila('Parcial')->>'total')::numeric, 1266.22::numeric,
  'Un solo día parcial (2 h) y el resto del mes de vacaciones: solo se descuentan las 4.17 h no trabajadas, no todo el pago de vacaciones');
select is((pg_temp.fila('TurnoVac')->>'total')::numeric, 1300.00::numeric,
  'Si Turnos le da descanso un día de sus vacaciones, ese día no vale: el sueldo sigue siendo 1,300');
select is((pg_temp.fila('MedFer')->>'total')::numeric, 1300.00::numeric,
  'Un feriado dentro de un descanso médico se paga una vez: 1,300 y no 1,350');
select is((pg_temp.fila('Cesa')->>'pago_base')::numeric, 400.00::numeric,
  'Quien cesa a mitad de periodo cobra lo trabajado (8 días × 50.00) y no el sueldo entero');
select ok((pg_temp.fila('Recup')->>'pago_base')::numeric between 1299.99 and 1300.05,
  'Una hora recuperada con autorización compensa la que faltó: 1,300 (hasta 3 céntimos de redondeo)');
select is((pg_temp.fila('Medico')->>'pago_base')::numeric, 1300.00::numeric,
  'Tres días de descanso médico pagados por CAYLA: 1,300');

-- 4 · El feriado
select is((pg_temp.fila('FerNo')->>'pago_base')::numeric, 1250.00::numeric,
  'No trabajó el feriado que le tocaba: su pago base no lo incluye');
select is((pg_temp.fila('FerNo')->>'monto_feriados')::numeric, 50.00::numeric,
  'Pero el feriado se le acredita como parte de su sueldo: lo que le tocaba × su hora');
select is((pg_temp.fila('FerNo')->>'total')::numeric, 1300.00::numeric,
  'Así que el feriado no la hace cobrar de menos ni de más: 1,300');
select is((pg_temp.fila('FerSi')->>'pago_base')::numeric, 1300.00::numeric,
  'Trabajó el feriado: su hora entra en el pago base');
select is((pg_temp.fila('FerSi')->>'monto_feriados')::numeric, 100.03::numeric,
  'Y cobra el feriado remunerado (50.00) más la sobretasa del 100 % sobre sus horas (50.03): el triple de siempre');

-- 5 · Quien no tiene pacto cobra como siempre
select is((pg_temp.fila('SinPacto')->>'pago_base')::numeric, 1034.97::numeric,
  'Sin pacto: 160.42 h × 1,300 ÷ (6.5 × 31), centavo por centavo como antes');
select is((pg_temp.fila('SinPacto')->>'monto_feriados')::numeric, 78.33::numeric,
  'Y su feriado, el de siempre: 7.5 × horas ÷ base × salario ÷ base + sobretasa');
select is(pg_temp.fila('SinPacto')->'jornada_pactada_horas', 'null'::jsonb,
  'Su fila no trae jornada pactada');
select is((pg_temp.fila('SinHorario')->>'pago_base')::numeric, 1034.97::numeric,
  'Con pacto pero sin horario cargado: se paga como siempre, no se inventa un divisor');
select is((pg_temp.fila('SinHorario')->>'jornada_pactada_sin_horario')::boolean, true,
  'Y su fila lo dice, para que DO cargue el horario');

-- 6 · Lo que la fila cuenta
select is((pg_temp.fila('Cumple')->>'jornada_pactada_horas')::numeric, 37.00::numeric,
  'La fila dice lo pactado: 37 horas');
select is((pg_temp.fila('Cumple')->>'horas_programadas_periodo')::numeric, 160.33::numeric,
  'Lo que Turnos le cargó en el periodo: 26 días × 6 h 10 min');
select is((pg_temp.fila('Cumple')->>'horas_pactadas_periodo')::numeric, 163.86::numeric,
  'Y lo que dice el contrato para 31 días: 37 × 31 ÷ 7; la diferencia es el calendario, no un error');
select is((pg_temp.fila('Cumple')->>'horas_semana_cargadas')::numeric, 37.00::numeric,
  'Lo que Turnos le cargó por semana suma lo pactado: 6 días × 6 h 10 min = 37 h');
select is(pg_temp.fila('SinPacto')->'horas_semana_cargadas', 'null'::jsonb,
  'Y quien no tiene pacto no trae ese dato');

-- (FerNo: su sueldo más su feriado acreditado suman 1,300; quien trabaja el feriado provisiona también el feriado.)
select is((pg_temp.fila('FerNo')->>'provision_gratificacion')::numeric, 108.33::numeric,
  'La gratificación se provisiona sobre los 1,300 (8.333 %)');
select is((pg_temp.fila('FerNo')->>'provision_cts')::numeric, 54.17::numeric,
  'La CTS también (4.167 %)');

-- 7 · Lo que halló la segunda revisión
-- Vacaciones tomadas ANTES de que suba el sueldo se pagan al sueldo de esos días, no al del cierre: 6 días × 1,300 ÷ 26
-- = 300.00; los 8 días trabajados antes de la subida a 1,300 (400.00) y los 12 de después a 1,500 ÷ 26 (692.31).
select ok(abs((pg_temp.fila('Alza')->>'pago_base')::numeric - 1392.31) <= 0.02,
  'Vacaciones antes de una subida de sueldo: se pagan al sueldo de esos días (1,392.31, no 1,438.46)');
-- Un hueco entre dos horarios: ahí no le tocaba nada y nadie podía marcar, así que no se le descuenta.
select is((pg_temp.fila('Hueco')->>'pago_base')::numeric, 1300.00::numeric,
  'Un hueco entre dos horarios no se descuenta como falta: sigue cobrando sus 1,300');

select * from finish();
rollback;
