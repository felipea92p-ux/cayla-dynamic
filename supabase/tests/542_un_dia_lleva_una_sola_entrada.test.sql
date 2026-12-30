-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 542 — Un día lleva una sola entrada, y la salida de madrugada no rompe el siguiente (0658)
-- ============================================================================
-- Lo que se defiende es plata: con dos entradas la jornada se cuenta desde la primera, y una segunda «a la hora del horario» borra
-- la tardanza y paga esos minutos. Y del otro lado, que nadie quede con un día «por revisar» por haber cerrado tienda a las 00:20.
--
--   A. Las tres puertas de una persona (agregar, reponer la del terminal, devolver una anulada) rechazan la segunda entrada, dicen a
--      qué hora es la que hay y no cambian la jornada.
--   B. Lo legítimo sigue pasando: la primera entrada, la que reemplaza a una anulada, y reponer la misma marca que el terminal ya envió.
--   C. El terminal no se frena nunca: una entrada atrasada de la cola entra y deja el día por revisar.
--   D. La madrugada: ni el día que cierra ni el siguiente salen rotos, y lo que de verdad falta se ve en SU día.
--   E. Las dos funciones internas no se pueden llamar desde la app.
-- ============================================================================
begin;
select plan(28);

insert into sedes (id, codigo, nombre, activa) values ('00000000-0000-0000-0000-000000054200', 'ZZ542', 'Sede de laboratorio 542', true);

set session_replication_role = replica;
insert into terminales (id, sede_id, nombre_dispositivo, activo, auth_user_id)
values ('00000000-0000-0000-0000-000000054290', '00000000-0000-0000-0000-000000054200', 'Terminal 542', true, '00000000-0000-0000-0000-000000054291');
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id) values
  ('00000000-0000-0000-0000-000000054201', 'PruebaAdmin542', 'Laboratorio', '00000000-0000-0000-0000-000000054200', 'admin', 'test-hash', '00000000-0000-0000-0000-000000054209');
set session_replication_role = origin;

insert into personas (id, nombres, apellidos, sede_base_id, pin_hash)
select ('00000000-0000-0000-0000-0000000542' || n)::uuid, 'Prueba' || n, 'Laboratorio', '00000000-0000-0000-0000-000000054200', 'test-hash'
from unnest(array['11','12','13','14','15','16','17']) n;

insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horas_semana_objetivo, horario_por_dia)
select ('00000000-0000-0000-0000-0000000542' || n)::uuid, '2026-01-01', '09:00', '18:00', 60, 60, array[1,2,3,4,5,6], 48,
       (select jsonb_object_agg(d::text, '{"e":"09:00","s":"18:00","r":60}'::jsonb) from generate_series(0, 6) d)
from unnest(array['11','12','13','14','15','16','17']) n;

create function pg_temp.p(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000542' || n)::uuid $$;
create function pg_temp.marca(n text, t tipo_marca, ts timestamptz, o origen_marca default 'terminal') returns uuid language sql as $$
  insert into marcajes (client_uuid, persona_id, sede_id, tipo, timestamp_marca, origen)
  values (gen_random_uuid(), pg_temp.p(n), '00000000-0000-0000-0000-000000054200', t, ts, o) returning id $$;
-- Como marca el terminal de verdad.
create function pg_temp.toca(n text, t tipo_marca, ts timestamptz) returns uuid language sql as $$
  select (fn_registrar_marcaje(pg_temp.p(n), t, ts, gen_random_uuid(), 'terminal', '00000000-0000-0000-0000-000000054290')).id $$;
create function pg_temp.sellos(n text) returns bigint language sql as $$
  select count(*) from marcajes where persona_id = pg_temp.p(n) and estado_revision = 'pendiente_revision' and anulada_at is null $$;

-- ── D · La madrugada, marcada por el terminal (sin sesión, como la Mac mini) ─────────────────────────────────────────────
select pg_temp.toca('14', 'entrada',      '2026-07-14T15:00:00-05:00');
select pg_temp.toca('14', 'salida_final', '2026-07-15T00:20:00-05:00');
select pg_temp.toca('14', 'entrada',      '2026-07-15T14:10:00-05:00');
select pg_temp.toca('14', 'salida_final', '2026-07-15T22:00:00-05:00');

select is(fn_dia_incoherente(pg_temp.p('14'), '2026-07-14'), false, 'D1. El día que cerró a las 00:20 cuadra');
select is(fn_dia_incoherente(pg_temp.p('14'), '2026-07-15'), false, 'D2. Y el siguiente también: esa salida no es suya');
select is(pg_temp.sellos('14'), 0::bigint, 'D3. Ninguna marca queda por revisar: nada frena el cierre de la planilla');
select is((select horas_trabajadas from jornadas where persona_id = pg_temp.p('14') and fecha = '2026-07-14'), 9.33::numeric, 'D4. Las horas del día no cambian');

-- Cerró de madrugada y además no marcó el regreso del almuerzo: eso sí falta, y falta en el 14.
select pg_temp.toca('15', 'entrada',         '2026-07-14T15:00:00-05:00');
select pg_temp.marca('15', 'salida_almuerzo', '2026-07-14T18:00:00-05:00');
insert into marcajes (client_uuid, persona_id, sede_id, tipo, timestamp_marca, origen, fecha_jornada)
values (gen_random_uuid(), pg_temp.p('15'), '00000000-0000-0000-0000-000000054200', 'salida_final', '2026-07-15T00:20:00-05:00', 'terminal', '2026-07-14');
select pg_temp.marca('15', 'entrada',         '2026-07-15T14:10:00-05:00');
select fn_resellar_dia(pg_temp.p('15'), '2026-07-15');
select is(fn_dia_incoherente(pg_temp.p('15'), '2026-07-14'), true, 'D5. Falta el regreso: el día roto es el 14');

-- El 16: cerró de madrugada y el día siguiente está roto DE VERDAD, con dos entradas.
select pg_temp.toca('16', 'entrada',      '2026-07-14T15:00:00-05:00');
select pg_temp.toca('16', 'salida_final', '2026-07-15T00:20:00-05:00');
select pg_temp.marca('16', 'entrada',      '2026-07-15T14:10:00-05:00');
select pg_temp.marca('16', 'entrada',      '2026-07-15T14:11:00-05:00');
update marcajes set estado_revision = 'pendiente_revision' where persona_id = pg_temp.p('16') and (timestamp_marca at time zone 'America/Lima')::date = '2026-07-15';

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000054209","role":"authenticated"}', true);

select results_eq(
  $$select fecha, motivo from fn_dias_por_revisar(200) where persona_id = pg_temp.p('15')$$,
  $$values ('2026-07-14'::date, 'secuencia_imposible'::text)$$,
  'D6. En la cola sale una vez, en su día, y no en el siguiente');
select lives_ok(
  $$select fn_agregar_marcaje(pg_temp.p('15'), 'retorno_almuerzo', '2026-07-14T19:00:00-05:00', 'olvidó marcar')$$,
  'D7. Se agrega el regreso que faltaba');
select is(pg_temp.sellos('15'), 0::bigint, 'D8. Y el sello se levanta de todo el turno, también de la salida de madrugada');

-- El día siguiente roto DE VERDAD (dos entradas) sella también la salida de madrugada; al arreglarlo se levantan los dos días.
select is((select count(*) from fn_dias_por_revisar(200) where persona_id = pg_temp.p('16') and motivo = 'secuencia_imposible'), 1::bigint, 'D9. Un día roto de verdad se sigue viendo');
select lives_ok(
  $$select fn_anular_marcaje((select id from marcajes where persona_id = pg_temp.p('16') and timestamp_marca = '2026-07-15T14:11:00-05:00'), 'marcó dos veces')$$,
  'D10. Se anula la repetida');
select is(pg_temp.sellos('16'), 0::bigint, 'D11. Se levantan los dos días, no solo el del reloj');

-- La salida de madrugada anulada se puede devolver aunque el día siguiente tenga la suya.
select fn_anular_marcaje((select id from marcajes where persona_id = pg_temp.p('14') and fecha_jornada = '2026-07-14'), 'prueba');
select lives_ok(
  $$select fn_reactivar_marcaje((select id from marcajes where persona_id = pg_temp.p('14') and fecha_jornada = '2026-07-14'), 'sí era')$$,
  'D12. Devolver la salida de las 00:20 no choca con la salida del día siguiente');

-- ── A · La segunda entrada ───────────────────────────────────────────────────────────────────────────────────────────────
select pg_temp.marca('11', 'entrada',      '2026-07-14T09:25:00-05:00');
select pg_temp.marca('11', 'salida_final', '2026-07-14T18:00:00-05:00');
select is((select minutos_tarde from jornadas where persona_id = pg_temp.p('11') and fecha = '2026-07-14'), 25, 'A1. Punto de partida: 25 min tarde');
select throws_like(
  $$select fn_agregar_marcaje(pg_temp.p('11'), 'entrada', '2026-07-14T09:00:00-05:00', 'olvidó marcar')$$,
  '%ya tiene una entrada a las 09:25%', 'A2. Agregar otra se rechaza y dice la hora de la que hay');
select is((select minutos_tarde from jornadas where persona_id = pg_temp.p('11') and fecha = '2026-07-14'), 25, 'A3. La tardanza sigue siendo la real');
select is((select horas_trabajadas from jornadas where persona_id = pg_temp.p('11') and fecha = '2026-07-14'), 8.58::numeric, 'A4. Y las horas también');

insert into marcas_apartadas (id, client_uuid, persona_id, tipo, timestamp_cliente, terminal_id, ultimo_error) values
  ('00000000-0000-0000-0000-000000054281', gen_random_uuid(), pg_temp.p('11'), 'entrada', '2026-07-14T09:20:00-05:00', '00000000-0000-0000-0000-000000054290', 'sin señal'),
  ('00000000-0000-0000-0000-000000054282', gen_random_uuid(), pg_temp.p('12'), 'entrada', '2026-07-14T09:05:00-05:00', '00000000-0000-0000-0000-000000054290', 'sin señal');
select throws_like(
  $$select fn_marca_apartada_resolver('00000000-0000-0000-0000-000000054281', 'repuesta', 'la señal se cayó')$$,
  '%ya tiene una entrada a las 09:25%', 'A5. Reponer la del terminal sobre una entrada activa se rechaza');
select is((select resuelta_at from marcas_apartadas where id = '00000000-0000-0000-0000-000000054281'), null, 'A6. Y la marca apartada sigue pendiente: no se pierde');
select lives_ok(
  $$select fn_marca_apartada_resolver('00000000-0000-0000-0000-000000054281', 'improcedente', 'ya estaba la buena')$$, 'A7. Descartarla sí se puede');

-- ── B · Lo legítimo ──────────────────────────────────────────────────────────────────────────────────────────────────────
select lives_ok(
  $$select fn_marca_apartada_resolver('00000000-0000-0000-0000-000000054282', 'repuesta', 'la señal se cayó')$$, 'B1. Reponer la entrada de un día que no tiene entra');
insert into marcas_apartadas (id, client_uuid, persona_id, tipo, timestamp_cliente, terminal_id, ultimo_error)
select '00000000-0000-0000-0000-000000054283', client_uuid, persona_id, 'entrada', timestamp_marca, '00000000-0000-0000-0000-000000054290', 'sin señal'
  from marcajes where persona_id = pg_temp.p('11') and tipo = 'entrada';
select lives_ok(
  $$select fn_marca_apartada_resolver('00000000-0000-0000-0000-000000054283', 'repuesta', 'era la misma')$$, 'B2. Si es la MISMA marca, que el terminal al final envió, no hay choque');
select is((select count(*) from marcajes where persona_id = pg_temp.p('11') and tipo = 'entrada' and anulada_at is null), 1::bigint, 'B3. Y sigue habiendo una sola');

select pg_temp.marca('13', 'entrada', '2026-07-14T09:40:00-05:00');
select fn_anular_marcaje((select id from marcajes where persona_id = pg_temp.p('13')), 'tocó otro nombre');
select lives_ok(
  $$select fn_agregar_marcaje(pg_temp.p('13'), 'entrada', '2026-07-14T09:00:00-05:00', 'la real')$$, 'B4. Con la anterior anulada, agregar la buena entra');
select throws_like(
  $$select fn_reactivar_marcaje((select id from marcajes where persona_id = pg_temp.p('13') and anulada_at is not null), 'era esa')$$,
  '%ya tiene una entrada a las 09:00%', 'A8. Y devolver la anulada, con otra activa, se rechaza');

-- ── C · El terminal no se frena ──────────────────────────────────────────────────────────────────────────────────────────
select set_config('request.jwt.claims', '', true);
select pg_temp.toca('17', 'entrada', '2026-07-14T09:30:00-05:00');
select lives_ok($$select pg_temp.toca('17', 'entrada', '2026-07-14T08:55:00-05:00')$$, 'C1. Una entrada atrasada de la cola sin conexión entra igual');
select is(pg_temp.sellos('17'), 2::bigint, 'C2. Y el día queda por revisar');

-- ── E · Lo interno es interno ────────────────────────────────────────────────────────────────────────────────────────────
select ok(not has_function_privilege('authenticated', 'fn_exigir_una_sola_entrada(uuid,date)', 'EXECUTE'), 'E1. La regla no se llama desde la app');
select ok(not has_function_privilege('authenticated', 'fn_jornadas_que_toca(uuid,date)', 'EXECUTE'), 'E2. Ni la lista de jornadas');

select * from finish();
rollback;
