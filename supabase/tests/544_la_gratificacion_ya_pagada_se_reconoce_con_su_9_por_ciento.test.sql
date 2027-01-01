-- ============================================================================
-- 544_la_gratificacion_ya_pagada_se_reconoce_con_su_9_por_ciento.test.sql
-- ============================================================================
-- Migración 0660. Datos inventados: sueldo S/1 200, así que la gratificación de
-- un semestre es 600.00 + 9 % 54.00 = 654.00, y cada mes vale 109.00.
--
-- LAS QUE IMPORTAN SON LAS QUE SE ROMPEN EN DIRECCIONES OPUESTAS: la 1 y la 2
-- cazan pagar dos veces el 9 %; la 4 caza descontarle a alguien por su cuenta;
-- la 7 caza que lo cobrado de más en diciembre se coma lo que se debe en febrero;
-- y la 9 y la 10, que un arreglo a lo bruto toque a quien no tenía nada que ver.
-- ============================================================================
begin;
select plan(18);

insert into sedes (id, codigo, nombre, activa)
values ('00000000-0000-0000-0000-000000544000', 'ZZ544', 'Sede de laboratorio', true);

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso)
values ('00000000-0000-0000-0000-0000005440ad', 'NueveAdmin', 'Laboratorio',
        '00000000-0000-0000-0000-000000544000', 'admin', 'test-hash',
        '00000000-0000-0000-0000-0000005440ff', '2024-01-01');
set session_replication_role = origin;

insert into personas (id, nombres, apellidos, sede_base_id, pin_hash, fecha_ingreso, tipo_vinculo) values
  ('00000000-0000-0000-0000-000000544001','NueveExacta',   'Laboratorio','00000000-0000-0000-0000-000000544000','test-hash','2026-07-01','planilla'),
  ('00000000-0000-0000-0000-000000544002','NueveDeMas',    'Laboratorio','00000000-0000-0000-0000-000000544000','test-hash','2026-07-01','planilla'),
  ('00000000-0000-0000-0000-000000544003','NueveDeMenos',  'Laboratorio','00000000-0000-0000-0000-000000544000','test-hash','2026-07-01','planilla'),
  ('00000000-0000-0000-0000-000000544004','NueveAumento',  'Laboratorio','00000000-0000-0000-0000-000000544000','test-hash','2026-07-01','planilla'),
  ('00000000-0000-0000-0000-000000544005','NueveSinLibro', 'Laboratorio','00000000-0000-0000-0000-000000544000','test-hash','2026-07-01','planilla'),
  ('00000000-0000-0000-0000-000000544006','NueveAdelanto', 'Laboratorio','00000000-0000-0000-0000-000000544000','test-hash','2026-07-01','planilla'),
  ('00000000-0000-0000-0000-000000544007','NueveAnticipo', 'Laboratorio','00000000-0000-0000-0000-000000544000','test-hash','2026-07-01','planilla'),
  ('00000000-0000-0000-0000-000000544008','NueveTrunca',   'Laboratorio','00000000-0000-0000-0000-000000544000','test-hash','2026-07-01','planilla'),
  ('00000000-0000-0000-0000-000000544009','NueveDiciembre','Laboratorio','00000000-0000-0000-0000-000000544000','test-hash','2026-12-01','planilla');

insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde, vigente_hasta)
select id, 'colibri', 1200.00, '2026-07-01',
       case when nombres in ('NueveAumento', 'NueveDiciembre') then '2026-12-31'::date end
from personas where sede_base_id = '00000000-0000-0000-0000-000000544000' and nombres <> 'NueveAdmin';
-- Le suben el sueldo DESPUÉS de haberle pagado la gratificación de diciembre.
insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
values ('00000000-0000-0000-0000-000000544004', 'colibri', 2400.00, '2027-01-01'),
       ('00000000-0000-0000-0000-000000544009', 'colibri', 2400.00, '2027-01-01');

insert into desembolsos_beneficios (persona_id, ventana, anio, monto, fecha_pago, origen) values
  ('00000000-0000-0000-0000-000000544001', 'grati_s2', 2026, 600.00, '2026-12-15', 'transferencia'),
  ('00000000-0000-0000-0000-000000544002', 'grati_s2', 2026, 650.00, '2026-12-15', 'transferencia'),
  ('00000000-0000-0000-0000-000000544003', 'grati_s2', 2026, 500.00, '2026-12-15', 'transferencia'),
  ('00000000-0000-0000-0000-000000544004', 'grati_s2', 2026, 600.00, '2026-12-15', 'transferencia'),
  ('00000000-0000-0000-0000-000000544006', 'grati_s2', 2026, 300.00, '2026-08-15', 'transferencia'),
  ('00000000-0000-0000-0000-000000544007', 'grati_s2', 2026, 300.00, '2026-12-02', 'transferencia'),
  ('00000000-0000-0000-0000-000000544008', 'grati_s2', 2026, 545.00, '2026-12-11', 'transferencia'),
  ('00000000-0000-0000-0000-000000544009', 'grati_s2', 2026, 100.00, '2026-12-15', 'transferencia');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005440ff', true);

create temp table _g as
select p.nombres, c.cese, fn_grati_trunca(p.id, c.cese) as g
from personas p
cross join (values ('2026-12-31'::date), ('2027-02-28'::date), ('2026-09-30'::date)) c(cese)
where p.sede_base_id = '00000000-0000-0000-0000-000000544000' and p.nombres <> 'NueveAdmin';

create function pg_temp.v(p_quien text, p_cese date, p_clave text) returns numeric language sql as
$$ select (g->>p_clave)::numeric from _g where nombres = p_quien and cese = p_cese $$;

-- ── EL 9 % NO SE PAGA DOS VECES ─────────────────────────────────────────────
-- Antes de la 0660 daba 54.00: justo el 9 % que ya se había transferido.
select is(pg_temp.v('NueveExacta', '2026-12-31', 'monto'), 0.00::numeric,
  'EXACTA · cobró 600 + 54 el 15/12 y cesa el 31: no se le debe nada');
select is(pg_temp.v('NueveExacta', '2026-12-31', 'ya_depositado'), 654.00::numeric,
  'EXACTA · y lo ya depositado dice 654.00, con su 9 %');
select is(pg_temp.v('NueveExacta', '2026-12-31', 'ya_depositado_9pct'), 54.00::numeric,
  'EXACTA · el 9 % reconocido se dice aparte');

-- ── LO COBRADO DE MÁS SE DICE, NO SE DESCUENTA ──────────────────────────────
select is(pg_temp.v('NueveDeMas', '2026-12-31', 'monto'), 0.00::numeric,
  'DE MÁS · cobró 708.50 por 654.00: la línea queda en 0, no en negativo');
select is(pg_temp.v('NueveDeMas', '2026-12-31', 'pagado_de_mas'), 54.50::numeric,
  'DE MÁS · y el exceso queda a la vista');

-- ── Y LO QUE FALTA SIGUE SALIENDO ───────────────────────────────────────────
select is(pg_temp.v('NueveDeMenos', '2026-12-31', 'monto'), 109.00::numeric,
  'DE MENOS · cobró 545.00 por 654.00: se le deben 109.00');

-- ── CADA SEMESTRE, SOLO (cese en febrero: dos semestres en la cuenta) ───────
select is(pg_temp.v('NueveDeMas', '2027-02-28', 'monto'), 218.00::numeric,
  'FEBRERO · lo cobrado de más en diciembre no se come enero y febrero');
select is(pg_temp.v('NueveAumento', '2027-02-28', 'monto'), 436.00::numeric,
  'AUMENTO · el sueldo nuevo de enero no reabre la gratificación de diciembre');

select is(pg_temp.v('NueveDiciembre', '2027-02-28', 'monto'), 436.00::numeric,
  'AUMENTO · tampoco la de quien entró el 1 de diciembre');

-- ── A QUIEN NO LE TOCA, NO LE CAMBIA ────────────────────────────────────────
select is(
  (select g - 'devengado' - 'ya_depositado' from _g where nombres = 'NueveSinLibro' and cese = '2026-12-31'),
  fn_grati_trunca_bruta('00000000-0000-0000-0000-000000544005', '2026-12-31'),
  'SIN LIBRO · la respuesta es la de siempre, clave por clave');
select is(pg_temp.v('NueveSinLibro', '2027-02-28', 'monto'), 872.00::numeric,
  'SIN LIBRO · a quien no cobró diciembre se le deben los ocho meses');

-- ── EL ADELANTO SIGUE COMO ESTABA ───────────────────────────────────────────
select is(pg_temp.v('NueveAdelanto', '2026-09-30', 'monto'), 27.00::numeric,
  'ADELANTO · 327.00 devengados menos los 300.00 adelantados, sin sumarle 9 %');
select is(fn_grati_trunca('00000000-0000-0000-0000-000000544006', '2026-08-31')->>'monto', '-82.00',
  'ADELANTO · si se adelantó más de lo devengado, el negativo se sigue mostrando');

-- ── EL ANTICIPO DE LA LIQUIDACIÓN, PAGADO DESPUÉS DEL CESE ───────────────────
-- Cae en diciembre, pero no es la gratificación de ley: no lleva otro 9 %.
select is((fn_grati_trunca('00000000-0000-0000-0000-000000544007', '2026-11-30')->>'monto')::numeric, 245.00::numeric,
  'ANTICIPO · cese el 30/11 y 300 a cuenta el 02/12: se deben 545 − 300, no 27 menos');
select is((fn_grati_trunca('00000000-0000-0000-0000-000000544008', '2026-12-10')->>'monto')::numeric, 0.00::numeric,
  'ANTICIPO · la trunca entera pagada al día siguiente del cese: no queda nada');
select is(coalesce((fn_grati_trunca('00000000-0000-0000-0000-000000544008', '2026-12-10')->>'pagado_de_mas')::numeric, 0), 0.00::numeric,
  'ANTICIPO · y no se le inventa un pago de más');

-- ── LA CUENTA CUADRA SIEMPRE, Y LLEGA A LA LIQUIDACIÓN ──────────────────────
select is(
  (select count(*)::int from _g
    where (g->>'monto')::numeric
       <> (g->>'devengado')::numeric - (g->>'ya_depositado')::numeric + coalesce((g->>'pagado_de_mas')::numeric, 0)),
  0, 'CUADRA · monto = devengado − ya depositado + pagado de más, en todos los casos');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000000', true);
select throws_ok(
  $$ select fn_grati_trunca('00000000-0000-0000-0000-000000544001', '2026-12-31') $$,
  'Solo un administrador o líder puede ver la liquidación de una persona.',
  'GUARD · sin sesión de admin o líder, se niega');

select * from finish();
rollback;
