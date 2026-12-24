-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así, en esta Mac:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 530_ni_indices_repetidos_ni_definer_sin_search_path.test.sql
-- ============================================================================
-- La 0646 quitó tres índices que repetían, columna por columna, al índice único
-- de su misma tabla, y le fijó el `search_path` a la única función
-- `security definer` de `public` que no lo tenía.
--
-- Estas pruebas fijan que no vuelvan: una tabla no lleva dos índices iguales, y
-- una función `security definer` nueva nace con su `search_path`.
-- ============================================================================
begin;
select plan(9);

-- ── 1. Lo que hizo la 0646 ───────────────────────────────────────────────────
select is(to_regclass('public.idx_turnos_persona_fecha')::text, null,
          'turnos · el índice repetido ya no está');
select is(to_regclass('public.idx_tardanza_justif')::text, null,
          'tardanzas_justificadas · el índice repetido ya no está');
select is(to_regclass('public.idx_dcs_persona_feriado')::text, null,
          'feriados_descanso_sustitutorio · el índice repetido ya no está');

select is(
  (select count(*)::int from pg_index i join pg_class c on c.oid = i.indexrelid join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and i.indisunique and i.indisvalid
      and c.relname in ('turnos_persona_id_fecha_key', 'tardanzas_justificadas_persona_id_fecha_key', 'uq_dcs_feriado')),
  3,
  'Los tres índices únicos siguen ahí: son los que impiden el duplicado');

-- ── 2. El único sigue haciendo su trabajo ────────────────────────────────────
insert into sedes (id, codigo, nombre, activa)
values ('00000000-0000-0000-0000-00000053000a', 'ZZ530', 'Sede de laboratorio', true);

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado)
values ('00000000-0000-0000-0000-000000530001', 'Turno530', 'Lab', '00000000-0000-0000-0000-00000053000a',
        'integrante', 'x', '00000000-0000-0000-0000-0000005300a1', '2024-01-01', 'activo');
insert into turnos (persona_id, fecha, es_descanso)
values ('00000000-0000-0000-0000-000000530001', date '2026-03-02', true);
set session_replication_role = origin;

select throws_ok(
  $$ insert into turnos (persona_id, fecha, es_descanso)
     values ('00000000-0000-0000-0000-000000530001', date '2026-03-02', true) $$,
  '23505', null,
  'turnos · un segundo turno de la misma persona el mismo día sigue rechazado');

-- Buscar por persona y fecha sigue teniendo un índice que le sirve. Con pocas filas Postgres prefiere recorrer la
-- tabla: se le quita esa opción solo para ver que el índice existe y encaja.
create temp table _plan (linea text);
set local enable_seqscan = off;
do $plan$
declare l text;
begin
  for l in execute $q$ explain (costs off) select 1 from turnos
                        where persona_id = '00000000-0000-0000-0000-000000530001' and fecha = date '2026-03-02' $q$ loop
    insert into _plan values (l);
  end loop;
end $plan$;
reset enable_seqscan;
select ok((select count(*) from _plan where linea like '%turnos_persona_id_fecha_key%') >= 1,
          'turnos · la búsqueda por persona y fecha usa el índice único');

-- ── 3. LOS VIGÍAS ────────────────────────────────────────────────────────────
select is(
  (select string_agg(a.indexrelid::regclass::text || ' = ' || b.indexrelid::regclass::text, ', ')
     from pg_index a
     join pg_index b on a.indrelid = b.indrelid and a.indexrelid < b.indexrelid
      and a.indkey::text = b.indkey::text and a.indclass::text = b.indclass::text
      and a.indoption::text = b.indoption::text and a.indcollation::text = b.indcollation::text
      and coalesce(pg_get_expr(a.indpred, a.indrelid), '') = coalesce(pg_get_expr(b.indpred, b.indrelid), '')
      and coalesce(pg_get_expr(a.indexprs, a.indrelid), '') = coalesce(pg_get_expr(b.indexprs, b.indrelid), '')
     join pg_class c on c.oid = a.indrelid
    where c.relnamespace = 'public'::regnamespace),
  null,
  'VIGÍA · ninguna tabla de public lleva dos índices idénticos (una restricción única ya trae el suyo: no hace falta otro igual)');

select is(
  (select string_agg(p.oid::regprocedure::text, ', ' order by p.proname)
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  null,
  'VIGÍA · toda función security definer de public fija su search_path (set search_path = public)');

select ok(
  (select exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')
     from pg_proc p where p.oid = 'public.fn_set_rol(uuid, rol_usuario)'::regprocedure),
  'fn_set_rol · quedó con su search_path fijo');

select * from finish();
rollback;
