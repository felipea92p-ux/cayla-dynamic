-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así, en esta Mac:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 514_un_dia_sin_salida_tampoco_cierra_el_mes.test.sql — 0629
-- ============================================================================
-- Una jornada `abierta` o `en_pausa` no tiene horas. Antes de la 0629,
-- congelar el grupo la pagaba en cero sin que nada avisara: el 2026-11-29 un
-- día del 28 se congeló así quince minutos antes de que el auto-cierre le
-- pusiera la salida (ver la cabecera de la 0629).
--
-- Mismo molde que la 259 (0326):
--   1 a 5  · el freno mismo, sobre el ÚLTIMO día del periodo, que es el caso
--            que costó plata y el que Felipe decidió que también frena;
--   6      · con la salida marcada, el mes cierra;
--   7 a 8  · `en_pausa` también frena (salió a almorzar y no volvió a marcar);
--   9 a 10 · solo el periodo que se cierra: el turno abierto del siguiente
--            periodo no frena este;
--   11 a 12· aislado por grupo (0323): una RxH abierta no frena planilla;
--   13     · con el periodo PAGADO (repago) frena con el mensaje del periodo
--            pagado, que manda a «Revertir pago».
-- ============================================================================
begin;
select plan(13);

insert into sedes (id, codigo, nombre, activa, tipo)
values ('00000000-0000-0000-0000-000000051400', 'ZZSAL', 'Sede de laboratorio', true, 'tienda');

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, tipo_vinculo)
values ('00000000-0000-0000-0000-000000051401', 'SalAdmin', 'Lab',
        '00000000-0000-0000-0000-000000051400', 'admin', 'x',
        '00000000-0000-0000-0000-0000000514ff', '2024-01-01', 'planilla');
set session_replication_role = origin;

insert into personas (id, nombres, apellidos, sede_base_id, pin_hash, fecha_ingreso, funcion, tipo_vinculo)
values ('00000000-0000-0000-0000-000000051402', 'SinSalida', 'Lab',
        '00000000-0000-0000-0000-000000051400', 'x', '2024-01-01', 'taller_produccion', 'planilla');

insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
values ('00000000-0000-0000-0000-000000051402', 'colibri', 1950, '2024-01-01');

insert into horarios_asignados
  (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos,
   almuerzo_max_minutos, dias_laborables, horas_semana_objetivo, horario_por_dia)
values ('00000000-0000-0000-0000-000000051402', '2024-01-01', '09:00', '15:30', 0, 0,
        array[1,2,3,4,5,6], 39,
        '{"1":{"e":"09:00","s":"15:30","r":0},"2":{"e":"09:00","s":"15:30","r":0},
          "3":{"e":"09:00","s":"15:30","r":0},"4":{"e":"09:00","s":"15:30","r":0},
          "5":{"e":"09:00","s":"15:30","r":0},"6":{"e":"09:00","s":"15:30","r":0}}'::jsonb);

-- Una persona de RxH, para las 11 y 12. sueldo_fijo=true como en la 259: así
-- aparece en `v_calc->'filas'` sin necesitar horario.
insert into personas (id, nombres, apellidos, sede_base_id, pin_hash, fecha_ingreso, tipo_vinculo, sueldo_fijo)
values ('00000000-0000-0000-0000-000000051403', 'SinSalidaRxh', 'Lab',
        '00000000-0000-0000-0000-000000051400', 'x', '2024-01-01', 'rxh', true);

insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
values ('00000000-0000-0000-0000-000000051403', 'colibri', 1500, '2024-01-01');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000514ff', true);

insert into periodos_planilla (id, fecha_ini, fecha_fin, estado)
values ('00000000-0000-0000-0000-0000005140a1', '2026-04-29', '2026-05-28', 'abierto'),
       ('00000000-0000-0000-0000-0000005140b1', '2026-05-29', '2026-06-28', 'abierto');

-- Un día limpio a mitad del periodo A, y el 28/05 —el ÚLTIMO día— con entrada
-- y sin salida: es la forma exacta del caso del 2026-11-29.
insert into marcajes (client_uuid, persona_id, sede_id, tipo, timestamp_marca)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000051402', '00000000-0000-0000-0000-000000051400', 'entrada',      '2026-05-04T09:00:00-05:00'),
       (gen_random_uuid(), '00000000-0000-0000-0000-000000051402', '00000000-0000-0000-0000-000000051400', 'salida_final', '2026-05-04T15:30:00-05:00'),
       (gen_random_uuid(), '00000000-0000-0000-0000-000000051402', '00000000-0000-0000-0000-000000051400', 'entrada',      '2026-05-28T09:00:00-05:00');


-- ── 1 a 5 · El último día sin salida no deja cerrar ─────────────────────────

select is(
  (select estado::text from jornadas
    where persona_id = '00000000-0000-0000-0000-000000051402' and fecha = '2026-05-28'),
  'abierta',
  'El escenario es el que se cree: la jornada del 28/05 está abierta');

select throws_like(
  $$ select fn_planilla_congelar('00000000-0000-0000-0000-0000005140a1', 'pago', null) $$,
  '%todavía no tienen salida: SinSalida Lab (28/05)%',
  'Congelar se niega, y dice de quién y qué día — también el último día del periodo');

select is(
  (select count(*)::int from planilla_pagada_detalle
    where periodo_id = '00000000-0000-0000-0000-0000005140a1'),
  0,
  'Y no congela nada a medias: la foto del periodo sigue vacía');

select throws_like(
  $$ select fn_periodo_pagado('00000000-0000-0000-0000-0000005140a1', true) $$,
  '%todavía no tienen salida%',
  'Marcar el periodo como pagado tampoco pasa: hereda el freno del congelado');

-- Misma razón que la 0244, la 0284 y la 0326: abortar en 'retroactivo' rompe
-- fn_planilla_congelar_pendientes y deja los periodos históricos sin foto.
select lives_ok(
  $$ select fn_planilla_congelar('00000000-0000-0000-0000-0000005140a1', 'retroactivo', null) $$,
  'Una foto retroactiva con un día sin salida avisa pero no aborta');


-- ── 6 · Con la salida marcada, el mes cierra ────────────────────────────────

insert into marcajes (client_uuid, persona_id, sede_id, tipo, timestamp_marca)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000051402', '00000000-0000-0000-0000-000000051400', 'salida_final', '2026-05-28T15:30:00-05:00');

select lives_ok(
  $$ select fn_planilla_congelar('00000000-0000-0000-0000-0000005140a1', 'pago', null) $$,
  'Marcada la salida del 28/05, el freno se levanta y el periodo cierra');


-- ── 7 y 8 · En pausa también frena ──────────────────────────────────────────
-- Salió a almorzar y nunca volvió a marcar: tampoco hay horas de ese día.

insert into marcajes (client_uuid, persona_id, sede_id, tipo, timestamp_marca)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000051402', '00000000-0000-0000-0000-000000051400', 'entrada',         '2026-05-20T09:00:00-05:00'),
       (gen_random_uuid(), '00000000-0000-0000-0000-000000051402', '00000000-0000-0000-0000-000000051400', 'salida_almuerzo', '2026-05-20T12:00:00-05:00');

select is(
  (select estado::text from jornadas
    where persona_id = '00000000-0000-0000-0000-000000051402' and fecha = '2026-05-20'),
  'en_pausa',
  'El escenario es el que se cree: la jornada del 20/05 quedó en pausa');

select throws_like(
  $$ select fn_planilla_congelar('00000000-0000-0000-0000-0000005140a1', 'pago', null) $$,
  '%SinSalida Lab (20/05)%',
  'Un día en pausa, sin regreso ni salida, también frena el cierre');

insert into marcajes (client_uuid, persona_id, sede_id, tipo, timestamp_marca)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000051402', '00000000-0000-0000-0000-000000051400', 'retorno_almuerzo', '2026-05-20T13:00:00-05:00'),
       (gen_random_uuid(), '00000000-0000-0000-0000-000000051402', '00000000-0000-0000-0000-000000051400', 'salida_final',     '2026-05-20T15:30:00-05:00');


-- ── 9 y 10 · Solo el periodo que se cierra ──────────────────────────────────
-- El turno de hoy está en el periodo SIGUIENTE: no puede frenar el cierre del
-- que terminó. Si el freno mirara todas las jornadas abiertas, el mes no
-- cerraría nunca en horario de tienda.

insert into marcajes (client_uuid, persona_id, sede_id, tipo, timestamp_marca)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000051402', '00000000-0000-0000-0000-000000051400', 'entrada', '2026-06-02T09:00:00-05:00');

select lives_ok(
  $$ select fn_planilla_congelar('00000000-0000-0000-0000-0000005140a1', 'pago', null) $$,
  'Un día abierto en OTRO periodo no frena este');

select throws_like(
  $$ select fn_planilla_congelar('00000000-0000-0000-0000-0000005140b1', 'pago', null) $$,
  '%SinSalida Lab (02/06)%',
  'Pero sí frena el periodo al que de verdad pertenece');


-- ── 11 y 12 · Aislado por grupo, igual que los otros frenos (0323) ──────────

insert into marcajes (client_uuid, persona_id, sede_id, tipo, timestamp_marca)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000051403', '00000000-0000-0000-0000-000000051400', 'entrada', '2026-05-10T09:00:00-05:00');

select lives_ok(
  $$ select fn_planilla_congelar('00000000-0000-0000-0000-0000005140a1', 'pago', null) $$,
  'Un día abierto de RxH no frena congelar planilla del mismo periodo');

select throws_like(
  $$ select fn_planilla_congelar('00000000-0000-0000-0000-0000005140a1', 'pago', null, 'rxh') $$,
  '%SinSalidaRxh Lab (10/05)%',
  'Pero sí frena congelar RxH, que es su grupo');


-- ── 13 · Con el periodo ya pagado, el mensaje manda a «Revertir pago» ───────
-- Es la puerta de `fn_repagar_periodo`. En un periodo pagado el auto-cierre
-- no pone la salida (0203), así que el mensaje no puede decir «espera».

insert into marcajes (client_uuid, persona_id, sede_id, tipo, timestamp_marca)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000051402', '00000000-0000-0000-0000-000000051400', 'entrada', '2026-05-25T09:00:00-05:00');

update periodos_planilla set estado = 'pagado', pagado_at = now()
 where id = '00000000-0000-0000-0000-0000005140a1';

select throws_like(
  $$ select fn_planilla_congelar('00000000-0000-0000-0000-0000005140a1', 'pago', null) $$,
  '%(25/05)%Este periodo ya está PAGADO%Revertir pago%',
  'Con el periodo pagado frena igual, y manda a Revertir pago en vez de a esperar');


select * from finish();
rollback;
