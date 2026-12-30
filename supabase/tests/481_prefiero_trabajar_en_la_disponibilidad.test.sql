-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 481_prefiero_trabajar_en_la_disponibilidad.test.sql
-- ============================================================================
-- La 0591 dejó guardar «prefiero trabajar» y el motivo 'preferencia'. Desde la
-- 0656 ya no se envían ni cuentan (la 540 prueba que se rechazan y que no salen
-- por el contrato de lectura). Lo que sigue importando de la 0591: que lo que se
-- guardó mientras valían siga cabiendo en la tabla —el historial lo muestra—,
-- que un estado o un motivo inventado se rechacen, que un cruce se rechace sea
-- cual sea el estado, y que haya un solo CHECK de cada uno.
-- ============================================================================
begin;
select plan(8);

insert into sedes (id, codigo, nombre, activa, tipo)
values ('00000000-0000-0000-0000-000000048100', 'ZZPTA', 'Sede de laboratorio PT', true, 'tienda');

-- Con cuenta (auth_user_id) que no existe en auth.users: con los disparadores
-- apagados, como en la 474.
set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado, fecha_cese)
values
  ('00000000-0000-0000-0000-000000048111', 'PtLider', 'Lab', '00000000-0000-0000-0000-000000048100', 'supervisor_sede', 'x',
   '00000000-0000-0000-0000-0000000481a1', '2024-01-01', 'activo', null),
  ('00000000-0000-0000-0000-000000048113', 'PtX', 'Lab', '00000000-0000-0000-0000-000000048100', 'integrante', 'x',
   '00000000-0000-0000-0000-0000000481a3', '2024-01-01', 'activo', null);
set session_replication_role = origin;

-- ── 1-2 · Lo guardado con la 0591 sigue cabiendo ─────────────────────────────
select lives_ok($$insert into disponibilidades (id, persona_id, tipo, motivo, vigente_desde, registrada_por)
  values ('00000000-0000-0000-0000-0000000481b1', '00000000-0000-0000-0000-000000048113', 'parcial', 'preferencia', fn_hoy_lima(),
          '00000000-0000-0000-0000-000000048113')$$, 'una fila con el motivo «preferencia» es válida');
select lives_ok($$insert into disponibilidad_bloques (disponibilidad_id, dia_semana, desde, hasta, estado)
  values ('00000000-0000-0000-0000-0000000481b1', 4, '14:00', '18:00', 'prefiere_trabajar')$$, 'y su bloque «prefiero trabajar» también');

-- ── 3-5 · Lo inventado y los cruces ──────────────────────────────────────────
select throws_ok($$insert into disponibilidad_bloques (disponibilidad_id, dia_semana, estado)
  values ('00000000-0000-0000-0000-0000000481b1', 5, 'siempre')$$, '23514', null, 'un estado inventado se rechaza');
select throws_ok($$insert into disponibilidades (persona_id, tipo, motivo, vigente_desde, registrada_por)
  values ('00000000-0000-0000-0000-000000048111', 'parcial', 'capricho', fn_hoy_lima(), '00000000-0000-0000-0000-000000048111')$$,
  '23514', null, 'un motivo inventado se rechaza');
select throws_ok($$insert into disponibilidad_bloques (disponibilidad_id, dia_semana, desde, hasta, estado)
  values ('00000000-0000-0000-0000-0000000481b1', 4, '16:00', '19:00', 'no_puede')$$, '23P01', null,
  '«prefiero trabajar» y «no puedo» en la misma hora son un cruce: se rechaza');

-- ── 6-8 · Los CHECK viejos quedaron reemplazados ───────────────────────────
select is((select count(*)::int from pg_constraint
            where conrelid in ('disponibilidad_bloques'::regclass, 'disponibilidades'::regclass)
              and conname in ('disponibilidad_bloques_estado_check', 'disponibilidades_motivo_check')),
  0, 'los CHECK automáticos de dos y cinco valores ya no están');
select is((select count(*)::int from pg_constraint
            where conrelid = 'disponibilidad_bloques'::regclass and conname = 'disponibilidad_bloque_estado_valido'),
  1, 'hay uno solo para el estado del bloque, con nombre propio');
select is((select count(*)::int from pg_constraint
            where conrelid = 'disponibilidades'::regclass and conname = 'disponibilidad_motivo_valido'),
  1, 'y uno solo para el motivo');

select * from finish();
rollback;
