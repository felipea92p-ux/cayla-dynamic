-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. Se corre:
--   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/.
-- ============================================================================
-- 515_el_bono_de_cumpleanos_se_pide_hasta_dos_dias_antes_del_cierre — 0630
-- ============================================================================
-- El caso real, del 2026-12-07: cuatro integrantes de planilla que cumplen en
-- diciembre, con contrato al 31/12, no podían pedir su bono. Info leía su fila
-- del tablero de rutas, y el tablero deja fuera a quien termina contrato este
-- mes (0162). Las reglas que decidió Felipe ese día (docs/bono-cumpleanos.md):
--
--   · Le toca a quien estuvo activa algún día de su mes; la fecha de fin de
--     contrato no entra (regla 2). Quien firma por CAYLA también (regla 17).
--   · Se pide desde el día 1 de su mes hasta dos días antes del cierre del
--     periodo que cierra en su mes, leído de la tabla (regla 3). Pasado eso,
--     `no_pidio`: ya no se firma.
--
-- La prueba fija «hoy» (molde de la 383) y arma los periodos tal como están en
-- producción: noviembre cierra el 28 y DICIEMBRE EL 31, así que el corte de
-- diciembre es el 29 y no el 26. Contra el código de antes de la 0630 fallan
-- la mitad de estas aserciones: es la prueba de que vigilan algo.
-- ============================================================================
begin;
select plan(34);

-- ── El reloj: hoy es 7 de diciembre de 2026, el día en que se encontró ──────
select set_config('test.hoy', '2026-12-07', true);
create or replace function fn_hoy_lima()
returns date language sql stable set search_path = public as $fn$
  select current_setting('test.hoy')::date;
$fn$;

-- ── Los periodos, como en producción ────────────────────────────────────────
delete from periodo_grupo_pago;
delete from periodos_planilla;
insert into periodos_planilla (id, fecha_ini, fecha_fin) values
  ('00000000-0000-0000-0000-000000515901', '2026-10-29', '2026-11-28'),
  ('00000000-0000-0000-0000-000000515902', '2026-11-29', '2026-12-31');

insert into parametros_laborales (clave, valor, vigente_desde, vigente_hasta)
select 'bono_onomastico', 180.00, '2026-07-29', null
 where not exists (select 1 from parametros_laborales where clave = 'bono_onomastico');

insert into sedes (id, codigo, nombre, activa)
values ('00000000-0000-0000-0000-000000515000', 'ZZ515', 'Tienda de laboratorio', true)
on conflict (id) do nothing;

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, tipo_vinculo,
                      auth_user_id, fecha_ingreso, fecha_fin_contrato, estado, fecha_cese) values
  ('00000000-0000-0000-0000-000000515001', 'A', 'Indefinida',   '00000000-0000-0000-0000-000000515000', 'integrante', 'x', 'planilla',
   '00000000-0000-0000-0000-000000515101', '2026-01-05', null,         'activo',   null),
  ('00000000-0000-0000-0000-000000515002', 'B', 'VenceEl31',    '00000000-0000-0000-0000-000000515000', 'integrante', 'x', 'planilla',
   '00000000-0000-0000-0000-000000515102', '2026-10-01', '2026-12-31', 'activo',   null),
  ('00000000-0000-0000-0000-000000515003', 'C', 'VenceEnMarzo', '00000000-0000-0000-0000-000000515000', 'integrante', 'x', 'planilla',
   '00000000-0000-0000-0000-000000515103', '2026-10-01', '2027-03-31', 'activo',   null),
  ('00000000-0000-0000-0000-000000515004', 'D', 'VencioEnNov',  '00000000-0000-0000-0000-000000515000', 'integrante', 'x', 'planilla',
   '00000000-0000-0000-0000-000000515104', '2026-09-01', '2026-11-30', 'activo',   null),
  ('00000000-0000-0000-0000-000000515005', 'E', 'SieteDias',    '00000000-0000-0000-0000-000000515000', 'integrante', 'x', 'planilla',
   '00000000-0000-0000-0000-000000515105', '2026-12-07', '2026-12-13', 'activo',   null),
  ('00000000-0000-0000-0000-000000515006', 'F', 'FirmaPorCayla','00000000-0000-0000-0000-000000515000', 'admin',      'x', 'planilla',
   '00000000-0000-0000-0000-000000515106', '2020-01-01', null,         'activo',   null),
  ('00000000-0000-0000-0000-000000515007', 'G', 'IngresoEl10',  '00000000-0000-0000-0000-000000515000', 'integrante', 'x', 'planilla',
   '00000000-0000-0000-0000-000000515107', '2026-12-10', '2027-03-09', 'activo',   null),
  ('00000000-0000-0000-0000-000000515008', 'H', 'CumpleEl30',   '00000000-0000-0000-0000-000000515000', 'integrante', 'x', 'planilla',
   '00000000-0000-0000-0000-000000515108', '2026-01-05', null,         'activo',   null),
  ('00000000-0000-0000-0000-000000515009', 'I', 'CesoEnNov',    '00000000-0000-0000-0000-000000515000', 'integrante', 'x', 'planilla',
   '00000000-0000-0000-0000-000000515109', '2026-01-05', '2026-11-30', 'inactivo', '2026-11-30'),
  ('00000000-0000-0000-0000-000000515010', 'J', 'CesoEl3',      '00000000-0000-0000-0000-000000515000', 'integrante', 'x', 'planilla',
   '00000000-0000-0000-0000-000000515110', '2026-01-05', null,         'inactivo', '2026-12-03'),
  ('00000000-0000-0000-0000-000000515011', 'K', 'CumplioEnOct', '00000000-0000-0000-0000-000000515000', 'integrante', 'x', 'planilla',
   '00000000-0000-0000-0000-000000515111', '2026-01-05', null,         'activo',   null),
  ('00000000-0000-0000-0000-000000515012', 'L', 'DO',           '00000000-0000-0000-0000-000000515000', 'admin',      'x', 'planilla',
   '00000000-0000-0000-0000-000000515112', '2020-01-01', null,         'activo',   null),
  ('00000000-0000-0000-0000-000000515013', 'M', 'Integrante',   '00000000-0000-0000-0000-000000515000', 'integrante', 'x', 'planilla',
   '00000000-0000-0000-0000-000000515113', '2020-01-01', null,         'activo',   null);
set session_replication_role = origin;

insert into datos_personales (persona_id, fecha_nacimiento) values
  ('00000000-0000-0000-0000-000000515001', '1998-12-15'),
  ('00000000-0000-0000-0000-000000515002', '1999-12-17'),
  ('00000000-0000-0000-0000-000000515003', '2000-12-01'),
  ('00000000-0000-0000-0000-000000515004', '2001-12-28'),
  ('00000000-0000-0000-0000-000000515005', '2002-12-09'),
  ('00000000-0000-0000-0000-000000515006', '1990-12-02'),
  ('00000000-0000-0000-0000-000000515007', '2003-12-20'),
  ('00000000-0000-0000-0000-000000515008', '2004-12-30'),
  ('00000000-0000-0000-0000-000000515009', '1997-12-05'),
  ('00000000-0000-0000-0000-000000515010', '1996-12-20'),
  ('00000000-0000-0000-0000-000000515011', '1995-10-12'),
  ('00000000-0000-0000-0000-000000515012', '1985-03-03'),
  ('00000000-0000-0000-0000-000000515013', '1994-12-11');

insert into firmas_escaneadas (persona_id, imagen, tipo)
select id, 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==', 'imagen'
  from personas where id::text like '00000000-0000-0000-0000-000000515%';

-- F firma por CAYLA.
insert into configuracion (clave, valor)
values ('firmante_empresa', jsonb_build_object('persona_id', '00000000-0000-0000-0000-000000515006'))
on conflict (clave) do update set valor = excluded.valor;

create function pg_temp.como(p_sub text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_sub, true);
end $$;

create function pg_temp.bono(p_id text) returns text language sql as $$
  select estado from fn_bono_cumpleanos_de(p_id::uuid, 2026);
$$;


-- ── 1 · El corte se lee del periodo, no se asume el 28 ──────────────────────
select is(fn_bono_cumpleanos_plazo(2026, 12), '2026-12-29'::date,
  'CORTE · diciembre cierra el 31: se pide hasta el 29, no hasta el 26');
select is(fn_bono_cumpleanos_plazo(2026, 11), '2026-11-26'::date,
  'CORTE · noviembre cierra el 28: hasta el 26');
select is(fn_bono_cumpleanos_plazo(2027, 1), '2027-01-31'::date,
  'CORTE · sin periodo creado todavía, hasta fin de mes: nunca sin plazo');
insert into periodos_planilla (id, fecha_ini, fecha_fin)
values ('00000000-0000-0000-0000-000000515903', '2027-01-01', '2027-02-02');
select is(fn_bono_cumpleanos_plazo(2027, 2), '2027-02-28'::date,
  'CORTE · un cierre el día 2 dejaría el corte en el mes anterior: hasta fin de mes');


-- ── 2 · Regla 2: el fin de contrato no le quita el bono ─────────────────────
select pg_temp.como('00000000-0000-0000-0000-000000515102');
select is((select estado || ' ' || plazo_hasta from fn_mi_bono_cumpleanos()), 'este_mes 2026-12-29',
  'INFO · contrato al 31/12: puede pedirlo, y ve hasta cuándo (el caso del 2026-12-07)');
select pg_temp.como('00000000-0000-0000-0000-000000515104');
select is((select estado from fn_mi_bono_cumpleanos()), 'este_mes',
  'INFO · contrato vencido en el sistema el 30/11 pero sigue activa: también');
select pg_temp.como('00000000-0000-0000-0000-000000515105');
select is((select estado from fn_mi_bono_cumpleanos()), 'este_mes',
  'INFO · contrato de 7 días dentro de su mes: también (antes el tablero lo callaba)');
select pg_temp.como('00000000-0000-0000-0000-000000515101');
select is((select estado from fn_mi_bono_cumpleanos()), 'este_mes',
  'CONTROL · contrato indefinido: como siempre');
select pg_temp.como('00000000-0000-0000-0000-000000515103');
select is((select estado from fn_mi_bono_cumpleanos()), 'este_mes',
  'CONTROL · contrato a marzo: como siempre');
select is(pg_temp.bono('00000000-0000-0000-0000-000000515007'), 'este_mes',
  'INGRESO · entró el 10 y cumple el 20 del mismo mes: le toca (regla de la 0165, sin cambios)');


-- ── 3 · Regla 17: quien firma por CAYLA también lo recibe ───────────────────
select pg_temp.como('00000000-0000-0000-0000-000000515106');
select is((select estado from fn_mi_bono_cumpleanos()), 'este_mes',
  'FIRMANTE · quien firma por CAYLA ve su bono');


-- ── 4 · DO las ve a todas, aunque el tablero de rutas no ────────────────────
select pg_temp.como('00000000-0000-0000-0000-000000515112');
select is(
  (select count(*)::int from fn_documentos_tablero()
    where persona_id = '00000000-0000-0000-0000-000000515002'),
  0, 'RUTAS · el tablero de rutas sigue sin pedirle la declaración a quien se va este mes (0162)');
select is(
  (select bono_estado || ' ' || bono_plazo_hasta from fn_bonos_cumpleanos_del_anio()
    where persona_id = '00000000-0000-0000-0000-000000515002'),
  'este_mes 2026-12-29', 'DO · pero en «Cargos de cumpleaños» sí aparece, con su plazo');
select is(
  (select bono_estado from fn_bonos_cumpleanos_del_anio()
    where persona_id = '00000000-0000-0000-0000-000000515006'),
  'este_mes', 'DO · y quien firma por CAYLA también');
select is(
  (select count(*)::int from fn_bonos_cumpleanos_del_anio()
    where persona_id::text like '00000000-0000-0000-0000-000000515%'),
  11, 'DO · una fila por persona activa (las dos que cesaron no están)');
select pg_temp.como('00000000-0000-0000-0000-000000515113');
select is((select count(*)::int from fn_bonos_cumpleanos_del_anio()), 0,
  'PERMISO · a una integrante la lista no le devuelve a nadie');


-- ── 5 · Lo pide, y entra a la planilla de su mes ────────────────────────────
select pg_temp.como('00000000-0000-0000-0000-000000515102');
select lives_ok($$ select fn_confirmar_mi_bono_cumpleanos() $$,
  'FIRMA · la integrante con contrato al 31/12 firma su constancia');
select is((select estado || ' ' || periodo_fin from fn_mi_bono_cumpleanos()), 'en_boleta 2026-12-31',
  'FIRMA · y queda en la boleta del periodo que cierra el 31/12');
select is(
  (select count(*)::int from movimientos_planilla
    where persona_id = '00000000-0000-0000-0000-000000515002'
      and periodo_id = '00000000-0000-0000-0000-000000515902' and tipo = 'bono'),
  1, 'BOLETA · una línea, en el periodo de diciembre');
select throws_ok($$ select fn_confirmar_mi_bono_cumpleanos() $$, null, null,
  'DOBLE · una segunda firma no pasa');
select pg_temp.como('00000000-0000-0000-0000-000000515112');
select is(
  (select bono_estado from fn_bonos_cumpleanos_del_anio()
    where persona_id = '00000000-0000-0000-0000-000000515002'),
  'en_boleta', 'DO · la ve firmada y en boleta');


-- ── 6 · El día del corte todavía se puede; el siguiente, ya no ──────────────
select set_config('test.hoy', '2026-12-29', true);
select pg_temp.como('00000000-0000-0000-0000-000000515108');
select is((select estado from fn_mi_bono_cumpleanos()), 'este_mes',
  'CORTE · el 29/12 todavía puede: el último día cuenta');
select lives_ok($$ select fn_confirmar_mi_bono_cumpleanos() $$,
  'CORTE · quien cumple el 30 firma el 29, antes de su cumpleaños: cuenta el mes, no el día');

select set_config('test.hoy', '2026-12-30', true);
select pg_temp.como('00000000-0000-0000-0000-000000515101');
select is((select estado from fn_mi_bono_cumpleanos()), 'no_pidio',
  'CORTE · el 30/12, quien no firmó ya no puede: no_pidio');
select throws_ok($$ select fn_confirmar_mi_bono_cumpleanos() $$, 'P0001',
  'El plazo para pedir tu bono de este año cerró el 29/12/2026.',
  'CORTE · y si lo intenta, se le dice hasta cuándo era');
select is(pg_temp.bono('00000000-0000-0000-0000-000000515008'), 'en_boleta',
  'CORTE · lo que se firmó a tiempo no se pierde al pasar el corte');


-- ── 7 · Quien cesó ──────────────────────────────────────────────────────────
select set_config('test.hoy', '2026-12-07', true);
select is(pg_temp.bono('00000000-0000-0000-0000-000000515009'), 'no_aplica',
  'CESE · cesó el 30/11 y cumple el 5/12: no estuvo activa ningún día de su mes');
select is(pg_temp.bono('00000000-0000-0000-0000-000000515010'), 'no_pidio',
  'CESE · cesó el 3/12 sin firmar y cumple el 20/12: estuvo activa en su mes, no lo pidió');


-- ── 8 · Regla 5: el «vencido» que se pedía todo el año ya no existe ─────────
select pg_temp.como('00000000-0000-0000-0000-000000515111');
select is((select estado from fn_mi_bono_cumpleanos()), 'no_pidio',
  'ANTES · cumplió en octubre y no lo pidió: ya no es «vencido, aún estás a tiempo»');
select throws_ok($$ select fn_confirmar_mi_bono_cumpleanos() $$, null, null,
  'ANTES · y no lo puede firmar en diciembre');
select is(pg_temp.bono('00000000-0000-0000-0000-000000515012'), 'no_aplica',
  'ANTES · quien cumplió en marzo, antes de que el bono existiera (29/07/2026), sigue sin deber nada (0165)');
select pg_temp.como('00000000-0000-0000-0000-000000515112');
select is(
  (select bono_estado from fn_documentos_tablero()
    where persona_id = '00000000-0000-0000-0000-000000515011'),
  'no_pidio', 'TABLERO · sus columnas del bono dicen lo mismo que la función única');


-- ── 9 · Ninguna puerta del bono vuelve a leer el tablero de rutas ───────────
-- Es la forma en que nació el defecto (0478). Si alguien la reintroduce, salta.
select ok(
  (select bool_and(prosrc !~* 'from[[:space:]]+fn_documentos_tablero')
     from pg_proc
    where proname in ('fn_mi_bono_cumpleanos', 'fn_confirmar_mi_bono_cumpleanos',
                      'fn_bono_cumpleanos_de', 'fn_bonos_cumpleanos_del_anio')),
  'UNA SOLA REGLA · ni Info, ni la firma, ni la lista de DO leen fn_documentos_tablero');
select is(
  (select count(*)::int from pg_proc
    where proname in ('fn_mi_bono_cumpleanos', 'fn_confirmar_mi_bono_cumpleanos',
                      'fn_bono_cumpleanos_de', 'fn_bono_cumpleanos_plazo',
                      'fn_bonos_cumpleanos_del_anio')),
  5, 'UNA SOLA REGLA · y ninguna tiene una sobrecarga con otra firma');

select * from finish();
rollback;
