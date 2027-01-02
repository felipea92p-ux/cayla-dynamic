-- ============================================================================
-- 525_la_jornada_pactada_con_su_fecha.test.sql
-- ============================================================================
-- Migración 0641. La jornada pactada (p. ej. 37 h semanales por S/ 1,300) se
-- guarda con fecha y rastro, y tres funciones la contestan:
--   1. fn_horas_programadas_dia: la cascada turno → horario por día → legacy,
--      con refrigerio y con el turno que cruza la medianoche.
--   2. fn_set_jornada_pactada: solo DO/admin, con motivo, sin practicantes ni
--      sueldos fijos, sin tocar un periodo ya pagado, con rastro.
--   3. fn_jornada_pactada_en: el pacto rige el periodo ENTERO según su cierre, y
--      su divisor es la suma de horas que le tocaban.
-- ============================================================================
begin;
select plan(63);

insert into sedes (id, codigo, nombre, activa) values
  ('00000000-0000-0000-0000-000000525000', 'ZZ525', 'Sede de laboratorio', true);

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, estado, pin_hash, auth_user_id, fecha_ingreso, tipo_vinculo, practicante_modalidad, sueldo_fijo) values
  ('00000000-0000-0000-0000-0000005250ad', 'Admin',   'Lab525', '00000000-0000-0000-0000-000000525000', 'admin',      'activo', 'x', '00000000-0000-0000-0000-0000005250ff', '2020-01-01', 'planilla',    null, false),
  ('00000000-0000-0000-0000-0000005250ee', 'Raso',    'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', '00000000-0000-0000-0000-0000005250fe', '2020-01-01', 'planilla',    null, false),
  ('00000000-0000-0000-0000-000000525001', 'Treinta', 'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla',    null, false),
  ('00000000-0000-0000-0000-000000525002', 'Legacy',  'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla',    null, false),
  ('00000000-0000-0000-0000-000000525003', 'Sinhor',  'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla',    null, false),
  ('00000000-0000-0000-0000-000000525004', 'Practi',  'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', null, '2020-01-01', 'practicante', 'preprofesional', false),
  ('00000000-0000-0000-0000-000000525005', 'Fijo',    'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla',    null, true),
  ('00000000-0000-0000-0000-000000525006', 'Nuevo',   'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', null, '2027-01-10', 'planilla',    null, false),
  ('00000000-0000-0000-0000-000000525007', 'Honora',  'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', null, '2020-01-01', 'rxh',         null, false),
  ('00000000-0000-0000-0000-000000525008', 'Presel',   'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', null, '2020-01-01', 'prueba',      null, false),
  ('00000000-0000-0000-0000-000000525009', 'Cerrado',  'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla',    null, false),
  ('00000000-0000-0000-0000-00000052500a', 'Tarde',    'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla',    null, false),
  ('00000000-0000-0000-0000-00000052500b', 'Vacio',    'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla',    null, false);

-- Treinta: lunes a sábado de 07:45 a 13:55 sin refrigerio = 6 h 10 min × 6 = 37 h.
-- «Cerrado» cesó el 10 de febrero: el cese es lo que cierra su horario (fn_cese_aplicar).
update personas set fecha_cese = '2027-02-10', estado = 'inactivo' where id = '00000000-0000-0000-0000-000000525009';
insert into jornadas_pactadas (persona_id, horas_semana, vigente_desde, motivo)
values ('00000000-0000-0000-0000-000000525009', 37, '2027-01-01', 'Pacto de prueba, cargado antes de su cese');
insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia)
values ('00000000-0000-0000-0000-000000525001', '2020-01-01', '07:45', '13:55', 0, 0, '{1,2,3,4,5,6}',
        '{"1":{"e":"07:45","s":"13:55","r":0},"2":{"e":"07:45","s":"13:55","r":0},"3":{"e":"07:45","s":"13:55","r":0},
          "4":{"e":"07:45","s":"13:55","r":0},"5":{"e":"07:45","s":"13:55","r":0},"6":{"e":"07:45","s":"13:55","r":0}}'::jsonb);
-- Legacy: sin jsonb, lunes a viernes de 09:00 a 18:00 con 60 min de refrigerio = 8 h.
insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia)
values ('00000000-0000-0000-0000-000000525002', '2020-01-01', '09:00', '18:00', 60, 60, '{1,2,3,4,5}', null);
-- Cerrado: el mismo horario de Treinta, CERRADO el 10 de febrero (como lo deja un cese).
insert into horarios_asignados (persona_id, vigente_desde, vigente_hasta, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia)
values ('00000000-0000-0000-0000-000000525009', '2020-01-01', '2027-02-10', '07:45', '13:55', 0, 0, '{1,2,3,4,5,6}',
        '{"1":{"e":"07:45","s":"13:55","r":0},"2":{"e":"07:45","s":"13:55","r":0},"3":{"e":"07:45","s":"13:55","r":0},
          "4":{"e":"07:45","s":"13:55","r":0},"5":{"e":"07:45","s":"13:55","r":0},"6":{"e":"07:45","s":"13:55","r":0}}'::jsonb);
-- Tarde: le cargaron el horario recién el 10 de febrero.
insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia)
values ('00000000-0000-0000-0000-00000052500a', '2027-02-10', '07:45', '13:55', 0, 0, '{1,2,3,4,5,6}',
        '{"1":{"e":"07:45","s":"13:55","r":0},"2":{"e":"07:45","s":"13:55","r":0},"3":{"e":"07:45","s":"13:55","r":0},
          "4":{"e":"07:45","s":"13:55","r":0},"5":{"e":"07:45","s":"13:55","r":0},"6":{"e":"07:45","s":"13:55","r":0}}'::jsonb);
-- Vacio: el sábado trae una salida VACÍA, algo que el RPC del horario sí deja guardar.
insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia)
values ('00000000-0000-0000-0000-00000052500b', '2020-01-01', '07:45', '13:55', 0, 0, '{1,2,3,4,5,6}',
        '{"1":{"e":"07:45","s":"13:55","r":0},"6":{"e":"07:45","s":"","r":0}}'::jsonb);
-- Tres turnos puntuales de Treinta: una mañana corta, un descanso y una noche que cruza la medianoche.
insert into turnos (persona_id, fecha, hora_entrada, hora_salida, es_descanso, origen) values
  ('00000000-0000-0000-0000-000000525001', '2027-01-04', '08:00', '12:00', false, 'manual'),
  ('00000000-0000-0000-0000-000000525001', '2027-01-05', null,    null,    true,  'manual'),
  ('00000000-0000-0000-0000-000000525001', '2027-01-06', '21:00', '05:00', false, 'manual');
set session_replication_role = origin;

-- ── 1 · Las horas que le tocaban ese día ────────────────────────────────────
-- 2027-01-11 es lunes, 2027-01-17 es domingo.
select is(round(fn_horas_programadas_dia('00000000-0000-0000-0000-000000525001', '2027-01-11'), 4), 6.1667::numeric,
  'Un lunes con 07:45–13:55 y sin refrigerio: 6 h 10 min');
select is(fn_horas_programadas_dia('00000000-0000-0000-0000-000000525001', '2027-01-17'), 0::numeric,
  'El domingo no está en su horario por día: descanso, 0 horas');
select is(fn_horas_programadas_dia('00000000-0000-0000-0000-000000525001', '2027-01-04'), 4::numeric,
  'Un turno puntual de 08:00 a 12:00 manda sobre el horario base');
select is(fn_horas_programadas_dia('00000000-0000-0000-0000-000000525001', '2027-01-05'), 0::numeric,
  'Un turno de descanso manda: 0 horas aunque el horario base diga que trabaja');
select is(fn_horas_programadas_dia('00000000-0000-0000-0000-000000525001', '2027-01-06'), 8::numeric,
  'Un turno de 21:00 a 05:00 son 8 horas, no menos 16');
select is(fn_horas_programadas_dia('00000000-0000-0000-0000-000000525002', '2027-01-11'), 8::numeric,
  'Horario legacy lunes a viernes 09:00–18:00 con 60 min de refrigerio: 8 horas');
select is(fn_horas_programadas_dia('00000000-0000-0000-0000-000000525002', '2027-01-16'), 0::numeric,
  'El legacy no trabaja el sábado: sus días laborables no lo incluyen');
select is(fn_horas_programadas_dia('00000000-0000-0000-0000-000000525003', '2027-01-11'), 0::numeric,
  'Sin horario cargado: 0 horas (no se inventa una jornada)');

select is(fn_horas_programadas_dia('00000000-0000-0000-0000-00000052500b', '2027-01-16'), 0::numeric,
  'Una salida VACÍA es «no hay», como en TypeScript: 0 horas y no un error que tire abajo la planilla de todos');
select is(round(fn_horas_programadas_dia('00000000-0000-0000-0000-000000525009', '2027-02-15'), 4), 6.1667::numeric,
  'Quien cesó el 10 de febrero: un día posterior sigue diciendo lo que decía el último horario (el divisor es el periodo entero)');
select is(fn_horas_programadas_dia('00000000-0000-0000-0000-00000052500a', '2027-02-09'), 0::numeric,
  'Un hueco de alguien que SIGUE activa no se rellena: sin horario no le tocaba nada, igual que en la pantalla y en las faltas');
select is(fn_horas_programadas_dia('00000000-0000-0000-0000-00000052500a', '2027-02-01'), 0::numeric,
  'Antes del PRIMER horario no hay nada: no se inventa uno');

-- ── 2 · La puerta ───────────────────────────────────────────────────────────
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005250fe', true);
select throws_ok(
  $$select fn_set_jornada_pactada('00000000-0000-0000-0000-000000525001', 37, '2027-01-01', 'por contrato')$$,
  null, 'Solo Desarrollo Organizacional o un administrador fija la jornada pactada.',
  'Una integrante no puede fijar jornadas');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005250ff', true);
select throws_ok(
  $$select fn_set_jornada_pactada('00000000-0000-0000-0000-000000525001', 37, '2027-01-01', 'ya')$$,
  null, 'Escribe el motivo del cambio (al menos 5 caracteres).', 'Sin motivo no se guarda');
select throws_ok(
  $$select fn_set_jornada_pactada('00000000-0000-0000-0000-000000525001', 49, '2027-01-01', 'por contrato')$$,
  null, 'La jornada pactada va de más de 0 a 48 horas por semana.', 'No más de 48 horas');
select throws_ok(
  $$select fn_set_jornada_pactada('00000000-0000-0000-0000-000000525004', 37, '2027-01-01', 'por contrato')$$,
  null, 'La jornada pactada es de quien está en planilla y cobra por horas: no de alguien en preselección, un practicante, un recibo por honorarios ni un sueldo fijo.',
  'Un practicante tiene su propia base: no se le pacta jornada');
select throws_ok(
  $$select fn_set_jornada_pactada('00000000-0000-0000-0000-000000525005', 37, '2027-01-01', 'por contrato')$$,
  null, 'La jornada pactada es de quien está en planilla y cobra por horas: no de alguien en preselección, un practicante, un recibo por honorarios ni un sueldo fijo.',
  'Un sueldo fijo ya cobra completo: no se le pacta jornada');
select throws_ok(
  $$select fn_set_jornada_pactada('00000000-0000-0000-0000-000000525007', 37, '2027-01-01', 'por contrato')$$,
  null, 'La jornada pactada es de quien está en planilla y cobra por horas: no de alguien en preselección, un practicante, un recibo por honorarios ni un sueldo fijo.',
  'Un recibo por honorarios no tiene jornada');

select lives_ok(
  $$select fn_set_jornada_pactada('00000000-0000-0000-0000-000000525001', 37, '2027-01-01', 'Pacto de 37 h por S/ 1,300')$$,
  'DO fija 37 horas desde el 1 de enero');
select is((select count(*)::int from jornadas_pactadas where persona_id = '00000000-0000-0000-0000-000000525001'), 1,
  'Queda una fila');
select is((select count(*)::int from correcciones_auditoria
            where persona_id = '00000000-0000-0000-0000-000000525001' and campo_modificado = 'jornadas_pactadas.horas_semana'), 1,
  'Y deja rastro con motivo');

-- Un periodo ya pagado no se reescribe.
insert into periodos_planilla (fecha_ini, fecha_fin, estado, pagado_at) values ('2026-10-29', '2026-11-28', 'pagado', now());
select throws_ok(
  $$select fn_set_jornada_pactada('00000000-0000-0000-0000-000000525001', 30, '2026-11-15', 'cambio tardío')$$,
  null, 'Esa fecha toca un periodo que ya se pagó. Usa una fecha posterior al último periodo pagado.',
  'No se pacta sobre un periodo ya pagado');

select throws_ok(
  $$select fn_set_jornada_pactada('00000000-0000-0000-0000-000000525008', 37, '2027-01-01', 'por contrato')$$,
  null, 'La jornada pactada es de quien está en planilla y cobra por horas: no de alguien en preselección, un practicante, un recibo por honorarios ni un sueldo fijo.',
  'La preselección se paga lo trabajado: no se le pacta jornada');


-- ── 3 · ¿Tiene pacto este periodo? ──────────────────────────────────────────
-- Periodo 2026-12-29 → 2027-01-28 (31 días): empieza martes, así que son 4 semanas
-- completas (4 × 37 = 148 h) más martes, miércoles y jueves (3 × 6.1667 = 18.5 h),
-- menos el turno de descanso del martes 5 de enero, el turno de 4 h del lunes 4 y la
-- noche de 8 h del miércoles 6 (los turnos mandan).
select is((select horas_semana from fn_jornada_pactada_en('00000000-0000-0000-0000-000000525001', '2026-12-29', 31)), 37::numeric,
  'Un pacto «desde el 1 de enero» rige el periodo que cierra el 28 de enero entero');
select is((select round(base_periodo, 2) from fn_jornada_pactada_en('00000000-0000-0000-0000-000000525001', '2026-12-29', 31)),
  round(
    (select sum(fn_horas_programadas_dia('00000000-0000-0000-0000-000000525001', g::date))
       from generate_series(date '2026-12-29', date '2027-01-28', interval '1 day') g), 2),
  'Su divisor es la suma de las horas que le tocaban cada día del periodo');
select is((select count(*)::int from fn_jornada_pactada_en('00000000-0000-0000-0000-000000525001', '2026-11-29', 30)), 0,
  'Un periodo que cierra antes del pacto no lo tiene');
select is((select count(*)::int from fn_jornada_pactada_en('00000000-0000-0000-0000-000000525006', '2026-12-29', 31)), 0,
  'Sin pacto, no hay fila');

select lives_ok(
  $$select fn_set_jornada_pactada('00000000-0000-0000-0000-000000525006', 37, '2027-01-01', 'Pacto de prueba')$$,
  'Se le pacta a quien entró el 10 de enero');
select is((select count(*)::int from fn_jornada_pactada_en('00000000-0000-0000-0000-000000525006', '2026-12-29', 31)), 0,
  'Quien entró a mitad del periodo no entra: su divisor tendría días sin horario');

select is((select base_periodo from fn_jornada_pactada_en('00000000-0000-0000-0000-000000525001', '2027-01-29', 31)) > 0, true,
  'El periodo siguiente, con su horario, tiene divisor');

select is((select count(*)::int from jornadas_pactadas where persona_id = '00000000-0000-0000-0000-000000525009'), 1,
  'Quien cesó tiene su pacto (se cargó antes del cese)');
select lives_ok(
  $$select fn_set_jornada_pactada('00000000-0000-0000-0000-00000052500a', 37, '2027-01-01', 'Pacto de prueba')$$,
  'Y a quien le cargaron el horario tarde');
select is((select round(base_periodo, 2) from fn_jornada_pactada_en('00000000-0000-0000-0000-000000525009', '2027-01-29', 31)),
  (select round(base_periodo, 2) from fn_jornada_pactada_en('00000000-0000-0000-0000-000000525001', '2027-01-29', 31)),
  'Quien cesa a mitad de periodo (horario cerrado) conserva el divisor del periodo ENTERO');
select is((select base_periodo from fn_jornada_pactada_en('00000000-0000-0000-0000-00000052500a', '2027-01-29', 31)), 0::numeric,
  'Sin horario al empezar el periodo la fila existe pero su divisor es 0: la planilla paga como siempre y lo avisa');

-- Deshacer el pacto: otra fila con horas vacías, sin borrar la historia.
select fn_set_jornada_pactada('00000000-0000-0000-0000-000000525001', null, '2027-03-01', 'Vuelve a su jornada de siempre');
select is((select count(*)::int from fn_jornada_pactada_en('00000000-0000-0000-0000-000000525001', '2027-03-29', 31)), 0,
  'Una fila con horas vacías deshace el pacto desde esa fecha');
select is((select count(*)::int from fn_jornada_pactada_en('00000000-0000-0000-0000-000000525001', '2027-01-29', 31)), 1,
  'Y los periodos anteriores siguen con su pacto');

-- ── 4 · Las horas que se autorizan por escrito ──────────────────────────────
-- Todas las fechas son relativas a HOY (en Lima): la función no acepta fechas pasadas, así que una fecha fija
-- haría envejecer esta prueba. «Auto» tiene pacto desde el ÚLTIMO día del periodo de hoy+10: la fecha cae antes
-- de que el pacto empiece, y aun así la planilla la rige (el periodo se rige por el pacto al cierre).
create function pg_temp.hoy() returns date language sql as $$ select (now() at time zone 'America/Lima')::date $$;
create function pg_temp.fin_periodo(d date) returns date language sql as $$
  select case when extract(day from d) <= 28 then date_trunc('month', d)::date + 27
              else (date_trunc('month', d) + interval '1 month')::date + 27 end $$;

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, estado, pin_hash, auth_user_id, fecha_ingreso, tipo_vinculo, practicante_modalidad, sueldo_fijo) values
  ('00000000-0000-0000-0000-00000052500c', 'Auto',    'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', null, '2020-01-01', 'planilla', null, false),
  ('00000000-0000-0000-0000-00000052500d', 'Futuro',  'Lab525', '00000000-0000-0000-0000-000000525000', 'integrante', 'activo', 'x', null, pg_temp.hoy() + 40, 'planilla', null, false);
insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia)
select x, '2020-01-01', '07:45', '13:55', 0, 0, '{1,2,3,4,5,6}',
       '{"1":{"e":"07:45","s":"13:55","r":0},"2":{"e":"07:45","s":"13:55","r":0},"3":{"e":"07:45","s":"13:55","r":0},
         "4":{"e":"07:45","s":"13:55","r":0},"5":{"e":"07:45","s":"13:55","r":0},"6":{"e":"07:45","s":"13:55","r":0}}'::jsonb
  from unnest(array['00000000-0000-0000-0000-00000052500c'::uuid, '00000000-0000-0000-0000-00000052500d'::uuid]) x;
insert into jornadas_pactadas (persona_id, horas_semana, vigente_desde, motivo) values
  ('00000000-0000-0000-0000-00000052500c', 37, pg_temp.fin_periodo(pg_temp.hoy() + 10), 'Pacto de prueba que empieza al cierre del periodo'),
  ('00000000-0000-0000-0000-00000052500d', 37, '2020-01-01', 'Pacto de prueba');
set session_replication_role = origin;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005250fe', true);
select throws_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500c', pg_temp.hoy() + 10, 2, 'recuperacion', 'acordado por escrito')$$,
  null, 'Solo Desarrollo Organizacional o un administrador autoriza horas.',
  'Una integrante no autoriza horas');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005250ff', true);
select throws_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-000000525002', pg_temp.hoy() + 10, 2, 'recuperacion', 'acordado por escrito')$$,
  null, 'Esa persona no tiene jornada pactada en ese periodo: sin pacto se le paga lo que marca, y esto no hace falta.',
  'Sin pacto no hace falta autorizar nada');
select throws_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500c', pg_temp.hoy() + 10, 13, 'recuperacion', 'acordado por escrito')$$,
  null, 'Las horas autorizadas van de más de 0 a 12 por día.', 'No más de 12 horas en un día');
select throws_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500c', pg_temp.hoy() + 10, 0.004, 'recuperacion', 'acordado por escrito')$$,
  null, 'Las horas autorizadas van de más de 0 a 12 por día.', 'Una fracción que la tabla redondearía a cero no se autoriza');
select throws_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500c', pg_temp.hoy() - 1, 2, 'recuperacion', 'acordado por escrito')$$,
  null, 'Las horas se autorizan antes de que ocurran: esa fecha ya pasó. Si hay que pagar algo de un día pasado, DO lo agrega como bono.',
  'Se autoriza ANTES: una fecha pasada se rechaza');
select throws_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500c', pg_temp.hoy() + 91, 2, 'recuperacion', 'acordado por escrito')$$,
  null, 'Esa fecha está a más de 90 días: revisa el año.', 'Un año mal tipeado no se guarda en silencio');
select throws_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500c', 'infinity', 2, 'recuperacion', 'acordado por escrito')$$,
  null, 'Di para qué fecha son las horas.', 'Ni una fecha infinita');
select throws_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500d', pg_temp.hoy() + 10, 2, 'recuperacion', 'acordado por escrito')$$,
  null, 'Esa fecha es anterior a su ingreso.', 'Tampoco antes de que la persona ingrese');
select throws_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500c', pg_temp.hoy() + 10, 11.01, 'recuperacion', 'acordado por escrito')$$,
  null, null, 'Con 37 programadas, 11.01 más pasan de 48 en la semana: eso es sobretiempo y no se autoriza por aquí');
select lives_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500c', pg_temp.hoy() + 10, 11, 'recuperacion', 'acordado por escrito')$$,
  'Y 11 horas dan justo 48: se aceptan (el redondeo de 6 h 10 min × 6 no las rechaza)');
select is((select horas from horas_autorizadas where persona_id = '00000000-0000-0000-0000-00000052500c' and fecha = pg_temp.hoy() + 10), 11::numeric,
  'Quedan guardadas, en un periodo cuyo pacto empieza DESPUÉS de esa fecha');

create temp table _creada as
  select created_at from horas_autorizadas where persona_id = '00000000-0000-0000-0000-00000052500c' and fecha = pg_temp.hoy() + 10;
select lives_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500c', pg_temp.hoy() + 10, 2, 'recuperacion', 'acordado por escrito')$$,
  'DO la corrige a 2 horas');
select lives_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500c', pg_temp.hoy() + 10, 2, 'dia_adicional', 'cambia a día adicional, acordado por escrito')$$,
  'Cambia solo el tipo y el motivo, con las mismas horas');
select is((select count(*)::int from correcciones_auditoria
            where persona_id = '00000000-0000-0000-0000-00000052500c' and campo_modificado = 'horas_autorizadas.horas'), 3,
  'Cada cambio deja rastro, también el de tipo y motivo con las mismas horas');
select lives_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500c', pg_temp.hoy() + 10, 2, 'dia_adicional', 'cambia a día adicional, acordado por escrito')$$,
  'Repetir lo mismo no cambia nada');
select is((select count(*)::int from correcciones_auditoria
            where persona_id = '00000000-0000-0000-0000-00000052500c' and campo_modificado = 'horas_autorizadas.horas'), 3,
  'Y no genera un rastro falso');
select is((select valor_anterior from correcciones_auditoria
            where persona_id = '00000000-0000-0000-0000-00000052500c' and campo_modificado = 'horas_autorizadas.horas'
            and valor_nuevo = '2.00 h (dia_adicional)' limit 1), '2.00 h (recuperacion): acordado por escrito',
  'El rastro guarda lo anterior completo: horas, tipo y el motivo acordado');
select is((select h.created_at from horas_autorizadas h where h.persona_id = '00000000-0000-0000-0000-00000052500c' and h.fecha = pg_temp.hoy() + 10),
  (select created_at from _creada), 'created_at no se pisa: sigue diciendo cuándo se autorizó por primera vez');

-- Solo por la función: un cliente de la API no escribe las tablas aunque tenga permiso de tabla.
set local role service_role;
select throws_ok(
  $$insert into horas_autorizadas (persona_id, fecha, horas, tipo, motivo) values ('00000000-0000-0000-0000-00000052500c', (now() at time zone 'America/Lima')::date + 11, 12, 'dia_adicional', 'directo sin tope')$$,
  null, 'La escritura directa en horas_autorizadas no está permitida: se cambia con fn_set_jornada_pactada o fn_autorizar_horas, que dejan rastro y respetan los topes.',
  'Un insert directo a las horas autorizadas se rechaza');
select throws_ok(
  $$update horas_autorizadas set horas = 12 where persona_id = '00000000-0000-0000-0000-00000052500c'$$,
  null, 'La escritura directa en horas_autorizadas no está permitida: se cambia con fn_set_jornada_pactada o fn_autorizar_horas, que dejan rastro y respetan los topes.',
  'Ni un update');
select throws_ok(
  $$insert into jornadas_pactadas (persona_id, horas_semana, vigente_desde, motivo) values ('00000000-0000-0000-0000-000000525002', 37, (now() at time zone 'America/Lima')::date, 'directo sin guardián')$$,
  null, 'La escritura directa en jornadas_pactadas no está permitida: se cambia con fn_set_jornada_pactada o fn_autorizar_horas, que dejan rastro y respetan los topes.',
  'Lo mismo con la jornada pactada');
reset role;

select lives_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500c', pg_temp.hoy() + 10, null, null, 'ya no hace falta')$$,
  'Con horas vacías se anula');
select is((select count(*)::int from horas_autorizadas where persona_id = '00000000-0000-0000-0000-00000052500c'), 0,
  'Y no queda nada');

-- «Pagado» es POR GRUPO: el grupo planilla ya cobró y el periodo todavía no tiene su marca de pagado.
with p as (insert into periodos_planilla (fecha_ini, fecha_fin, estado) values (pg_temp.hoy(), pg_temp.hoy() + 30, 'abierto') returning id)
insert into periodo_grupo_pago (periodo_id, grupo, estado, pagado_at) select id, 'planilla', 'pagado', now() from p;
select throws_ok(
  $$select fn_set_jornada_pactada('00000000-0000-0000-0000-000000525001', 30, pg_temp.hoy() + 10, 'cambio tardío')$$,
  null, 'Esa fecha toca un periodo que ya se pagó. Usa una fecha posterior al último periodo pagado.',
  'Tampoco se pacta sobre un periodo cuyo GRUPO ya se pagó, aunque el periodo entero siga abierto');
select throws_ok(
  $$select fn_autorizar_horas('00000000-0000-0000-0000-00000052500c', pg_temp.hoy() + 10, 2, 'recuperacion', 'acordado por escrito')$$,
  null, 'Esa fecha está en un periodo que ya se pagó.', 'Ni se autorizan horas sobre un periodo cuyo grupo ya se pagó');

-- ── 5 · Las funciones internas no se llaman desde el navegador ─────────────
select is(has_function_privilege('authenticated', 'fn_horas_programadas_dia(uuid, date)', 'execute'), false,
  'fn_horas_programadas_dia no la llama el navegador');
select is(has_function_privilege('authenticated', 'fn_jornada_pactada_en(uuid, date, int)', 'execute'), false,
  'fn_jornada_pactada_en no la llama el navegador');

select * from finish();
rollback;
