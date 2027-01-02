-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local.
-- ============================================================================
-- 521 — La CTS del semestre cerrado y sin depositar no se pierde al cesar.
-- ============================================================================
-- La CTS de noviembre–abril se deposita hasta el 15 de mayo, y la de mayo–octubre
-- hasta el 15 de noviembre. Quien cesa DESPUÉS de cerrar el semestre y ANTES de
-- ese depósito no cobraba nada de él: `fn_cts_trunca` contaba desde el 1 de mayo
-- (o el 1 de noviembre) y Planilla ya no lista a quien está inactivo.
--
-- Números a mano: sueldo S/2 400, sin hijos ni bonos. Base = 2 400 + el sexto de
-- media gratificación (200) = 2 600. Un semestre = 2 600 / 24 × 6 = 650.00.
-- Diez días = 2 600 / 720 × 10 = 36.11.
-- ============================================================================
begin;
select plan(19);

insert into sedes (id, codigo, nombre, activa, tipo)
values ('00000000-0000-0000-0000-000000521000', 'ZZCTS', 'Sede de laboratorio', true, 'tienda');

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, tipo_vinculo)
values ('00000000-0000-0000-0000-000000521001', 'CtsAdmin', 'Lab', '00000000-0000-0000-0000-000000521000', 'admin', 'x', '00000000-0000-0000-0000-0000005210ff', '2024-01-01', 'planilla');
set session_replication_role = origin;

insert into personas (id, nombres, apellidos, sede_base_id, pin_hash, fecha_ingreso, tipo_vinculo)
select id::uuid, nombre, 'Lab', '00000000-0000-0000-0000-000000521000', 'x', ingreso::date, 'planilla'
from (values
  ('00000000-0000-0000-0000-000000521010', 'SinDeposito',  '2025-01-01'),
  ('00000000-0000-0000-0000-000000521011', 'Depositado',   '2025-01-01'),
  ('00000000-0000-0000-0000-000000521012', 'ConAdelanto',  '2025-01-01'),
  ('00000000-0000-0000-0000-000000521013', 'PorPlanilla',  '2025-01-01'),
  ('00000000-0000-0000-0000-000000521014', 'OtroAnio',     '2025-01-01'),
  ('00000000-0000-0000-0000-000000521015', 'IngresoAbril', '2026-04-10')
) v(id, nombre, ingreso);

insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
select id, 'colibri', 2400, fecha_ingreso from personas
where sede_base_id = '00000000-0000-0000-0000-000000521000' and rol is distinct from 'admin';

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005210ff', true);

create temp view cts as
  select p.nombres as quien, d.cese, fn_cts_trunca(p.id, d.cese) as r
  from personas p
  cross join (values (date '2026-04-30'), (date '2026-05-10'), (date '2026-05-12'),
                     (date '2026-05-15'), (date '2026-05-16'),
                     (date '2026-11-10'), (date '2027-01-10')) d(cese)
  where p.sede_base_id = '00000000-0000-0000-0000-000000521000';

-- ── El hueco ────────────────────────────────────────────────────────────────
select is((select (r->>'monto')::numeric from cts where quien = 'SinDeposito' and cese = '2026-05-10'),
          686.11, 'MAYO · cesar el 10/05 paga el semestre nov–abr (650) más los 10 días de mayo');
select is((select (r->'semestre_anterior'->>'monto')::numeric from cts where quien = 'SinDeposito' and cese = '2026-05-10'),
          650.00, 'MAYO · y la hoja puede decir cuánto es del semestre anterior');
select is((select r->'semestre_anterior'->>'ventana' from cts where quien = 'SinDeposito' and cese = '2026-05-10'),
          'cts_may', 'MAYO · es la ventana que se deposita en mayo');
select is((select (r->>'monto')::numeric from cts where quien = 'SinDeposito' and cese = '2026-11-10'),
          686.11, 'NOVIEMBRE · lo mismo con mayo–octubre');
select is((select r->'semestre_anterior'->>'ventana' from cts where quien = 'SinDeposito' and cese = '2026-11-10'),
          'cts_nov', 'NOVIEMBRE · es la ventana que se deposita en noviembre');
select ok((select (r->'semestre_anterior'->>'monto')::numeric > 0 from cts where quien = 'SinDeposito' and cese = '2026-05-15'),
          'EL 15 · el último día del plazo todavía cuenta');

-- ── Lo que NO cambia ────────────────────────────────────────────────────────
select is((select (r->>'monto')::numeric from cts where quien = 'SinDeposito' and cese = '2026-04-30'),
          650.00, 'ANTES DEL CIERRE · cesar el 30/04 sigue pagando lo mismo');
select ok((select r->'semestre_anterior' is null or r->>'semestre_anterior' is null from cts where quien = 'SinDeposito' and cese = '2026-05-16'),
          'PASADO EL PLAZO · desde el 16 se da por depositado, como hasta hoy');
select ok((select r->>'semestre_anterior' is null from cts where quien = 'SinDeposito' and cese = '2027-01-10'),
          'ENERO · el semestre mayo–octubre venció en noviembre: no se vuelve a pagar');

-- ── No pagar dos veces ──────────────────────────────────────────────────────
-- Depósito del semestre ya hecho (después de cerrarlo): queda saldado, aunque el
-- monto anotado sea menor que la fórmula (faltas descontadas, decisión de DO).
insert into desembolsos_beneficios (persona_id, ventana, anio, monto, fecha_pago, origen)
values ('00000000-0000-0000-0000-000000521011', 'cts_may', 2026, 600.05, '2026-05-05', 'transferencia');

-- Adelanto ANTES de cerrar el semestre: es una parte, se resta.
insert into desembolsos_beneficios (persona_id, ventana, anio, monto, fecha_pago, origen)
values ('00000000-0000-0000-0000-000000521012', 'cts_may', 2026, 100, '2026-03-15', 'transferencia');

-- El depósito de OTRO año no salda este.
insert into desembolsos_beneficios (persona_id, ventana, anio, monto, fecha_pago, origen)
values ('00000000-0000-0000-0000-000000521014', 'cts_may', 2025, 500, '2025-05-10', 'transferencia');

-- Pagado por Planilla en el periodo que contiene el 15/05.
insert into periodos_planilla (id, fecha_ini, fecha_fin, estado)
values ('cc000000-0000-0000-0000-000000000521', '2026-04-29', '2026-05-28', 'abierto');
insert into movimientos_planilla (periodo_id, persona_id, tipo, concepto, monto, categoria)
values ('cc000000-0000-0000-0000-000000000521', '00000000-0000-0000-0000-000000521013',
        'bono', 'CTS nov 2025–abr 2026', 650, 'cts');

select is((select (r->>'monto')::numeric from cts where quien = 'Depositado' and cese = '2026-05-10'),
          36.11, 'LIBRO · depositado después del cierre: el semestre no se vuelve a sumar');
select is((select (r->'semestre_anterior'->>'monto')::numeric from cts where quien = 'ConAdelanto' and cese = '2026-05-10'),
          550.00, 'ADELANTO · pagado antes del cierre: se resta y se paga el resto');
select is((select (r->'semestre_anterior'->>'ya_depositado')::numeric from cts where quien = 'ConAdelanto' and cese = '2026-05-10'),
          100::numeric, 'ADELANTO · y la hoja puede mostrar la resta');
select is((select (r->>'monto')::numeric from cts where quien = 'PorPlanilla' and cese = '2026-05-10'),
          36.11, 'PLANILLA · pagado con la planilla: no se vuelve a sumar');
select is((select (r->>'monto')::numeric from cts where quien = 'OtroAnio' and cese = '2026-05-10'),
          686.11, 'OTRO AÑO · el depósito de 2025 no salda el de 2026');

-- ── Ingreso dentro del semestre anterior ────────────────────────────────────
-- Del 10/04 al 30/04 son 21 días (75.83) y del 01/05 al 12/05 son 12 (43.33).
select is((select (r->>'monto')::numeric from cts where quien = 'IngresoAbril' and cese = '2026-05-12'),
          119.16, 'INGRESO EN ABRIL · cobra los días de abril además de los de mayo');
select is((select (r->'semestre_anterior'->>'dias_sueltos')::int from cts where quien = 'IngresoAbril' and cese = '2026-05-12'),
          21, 'INGRESO EN ABRIL · contados desde que entró, no desde noviembre');

-- ── Lo demás de la hoja no se mueve ─────────────────────────────────────────
select is((select (r->>'devengado')::numeric from cts where quien = 'SinDeposito' and cese = '2026-05-10'),
          36.11, 'CONTRATO · «devengado» sigue siendo solo el semestre en curso');
select is((select (fn_liquidacion('00000000-0000-0000-0000-000000521010', '2026-05-10')->'cts_trunca'->>'monto')::numeric),
          686.11, 'LIQUIDACIÓN · la hoja completa lo lleva');
select is((select (fn_liquidacion('00000000-0000-0000-0000-000000521011', '2026-05-10')->'cts_trunca'->>'monto')::numeric),
          36.11, 'LIQUIDACIÓN · y no lo duplica a quien ya lo recibió');

select * from finish();
rollback;
