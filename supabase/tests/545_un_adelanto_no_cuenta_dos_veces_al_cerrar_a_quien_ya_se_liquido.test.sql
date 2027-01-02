-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. Es una prueba pgTAP, no una migración.
-- ============================================================================
-- 545 — Un adelanto no cuenta dos veces al cerrar a quien ya se liquidó (0661)
-- ============================================================================
-- La liquidación paga el NETO del periodo, con los adelantos ya restados. Hasta
-- la 0661 el freno del cierre volvía a contar esos adelantos como cobertura:
-- pedía registrar solo la diferencia y dejaba el adelanto otra vez por
-- transferir (medido en producción el 2027-01-01: S/ 1,900 en cuatro personas).
-- ============================================================================
begin;
select plan(8);

insert into sedes (id, codigo, nombre, activa)
values ('00000000-0000-0000-0000-000000545000', 'ZZ545', 'Sede de laboratorio 545', true);

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso)
values ('00000000-0000-0000-0000-000000545099', 'Admin545', 'Laboratorio',
        '00000000-0000-0000-0000-000000545000', 'admin', 'test-hash',
        '00000000-0000-0000-0000-000000545098', '2020-01-01');
set session_replication_role = origin;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000545098', true);

delete from feriados where fecha between '2025-02-01' and '2025-02-28';

insert into personas (id, nombres, apellidos, sede_base_id, pin_hash, fecha_ingreso, tipo_vinculo)
values ('00000000-0000-0000-0000-000000545001', 'ConAdelanto', 'Febrero',
        '00000000-0000-0000-0000-000000545000', 'test-hash', '2024-01-02', 'planilla');

insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
values ('00000000-0000-0000-0000-000000545001', 'cayla', 1500.00, '2024-01-02');

insert into periodos_planilla (id, fecha_ini, fecha_fin, estado)
values ('00000000-0000-0000-0000-000000545101', '2025-02-01', '2025-02-28', 'abierto');

insert into jornadas (persona_id, fecha, horas_trabajadas, estado)
select '00000000-0000-0000-0000-000000545001', d::date, 6.5, 'cerrada'
from generate_series('2025-02-01'::date, '2025-02-15'::date, interval '1 day') d;

update personas set estado = 'inactivo', fecha_cese = '2025-02-15'
 where id = '00000000-0000-0000-0000-000000545001';

-- El adelanto se da ANTES de liquidar, así que la liquidación ya lo resta.
select fn_agregar_movimiento('00000000-0000-0000-0000-000000545101',
  '00000000-0000-0000-0000-000000545001', 'descuento', 'Adelanto', 300);
select fn_liquidacion_pagar('00000000-0000-0000-0000-000000545001', 'pago de laboratorio');

create temp table _liq as
select monto_periodo as neto, to_char(monto_periodo, 'FM999999990.00') as neto_txt
from liquidacion_pagada where persona_id = '00000000-0000-0000-0000-000000545001';

select cmp_ok((select neto from _liq), '>', 300::numeric,
  'MONTAJE · la liquidación pagó un neto mayor que el adelanto (si no, la prueba no mide nada)');

select is(
  (fn_liquidaciones_del_periodo('00000000-0000-0000-0000-000000545101')
     -> '00000000-0000-0000-0000-000000545001' ->> 'descuentos_al_liquidar')::numeric,
  300::numeric,
  'PANTALLA · se sabe cuánto adelanto venía ya restado dentro de lo que pagó');

select throws_like(
  $$ select fn_periodo_pagado('00000000-0000-0000-0000-000000545101', true) $$,
  '%falta registrar S/' || (select neto_txt from _liq) || ')%',
  'FRENO · pide TODO lo que la liquidación pagó, no la diferencia con el adelanto');

-- Lo que pedía la 0244: el neto menos el adelanto.
select fn_agregar_movimiento('00000000-0000-0000-0000-000000545101',
  '00000000-0000-0000-0000-000000545001', 'descuento', 'Ya pagado — fuera de planilla',
  (select neto - 300 from _liq));

select throws_like(
  $$ select fn_periodo_pagado('00000000-0000-0000-0000-000000545101', true) $$,
  '%falta registrar S/300.00)%',
  'FRENO · con solo la diferencia registrada sigue frenando: quedaban 300 por transferir otra vez');

select is(
  (select count(*)::int from planilla_pagada_detalle
    where periodo_id = '00000000-0000-0000-0000-000000545101'),
  0,
  'FRENO · no se congeló nada');

select fn_agregar_movimiento('00000000-0000-0000-0000-000000545101',
  '00000000-0000-0000-0000-000000545001', 'descuento', 'Ya pagado — el resto', 300);

select lives_ok(
  $$ select fn_periodo_pagado('00000000-0000-0000-0000-000000545101', true) $$,
  'CIERRE · registrado todo lo que se pagó, el periodo se cierra');

select is(
  (select estado from periodos_planilla where id = '00000000-0000-0000-0000-000000545101'),
  'pagado',
  'CIERRE · y queda pagado');

select is(
  (select total from planilla_pagada_detalle
    where periodo_id = '00000000-0000-0000-0000-000000545101'
      and persona_id = '00000000-0000-0000-0000-000000545001'),
  0.00::numeric,
  'CIERRE · la foto no registra ni un céntimo por transferir a quien ya cobró');

select * from finish();
rollback;
