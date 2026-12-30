-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 543 — La pantalla puede preguntar si un día cuadra (0659)
-- ============================================================================
-- La 0658 pasó sus 28 pruebas y aun así rompió Correcciones en producción: corrían como dueña de la base, y la pantalla entra como
-- `authenticated`. Aquí se pregunta como pregunta la pantalla.
--
--   A. DO y la líder de la sede reciben la respuesta; quien no puede ver esas marcas no se entera de nada; sin sesión, cerrado.
--   B. La regla general: ninguna función que corre con el permiso de quien la llama usa otra que esa cuenta no puede ejecutar.
-- ============================================================================
begin;
select plan(7);

insert into sedes (id, codigo, nombre, activa) values ('00000000-0000-0000-0000-000000054300', 'ZZ543', 'Sede de laboratorio 543', true);

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id) values
  ('00000000-0000-0000-0000-000000054301', 'PruebaAdmin543', 'Laboratorio', '00000000-0000-0000-0000-000000054300', 'admin',           'test-hash', '00000000-0000-0000-0000-000000054391'),
  ('00000000-0000-0000-0000-000000054302', 'PruebaLider543', 'Laboratorio', '00000000-0000-0000-0000-000000054300', 'supervisor_sede', 'test-hash', '00000000-0000-0000-0000-000000054392'),
  ('00000000-0000-0000-0000-000000054303', 'PruebaOtra543',  'Laboratorio', '00000000-0000-0000-0000-000000054300', 'integrante',      'test-hash', '00000000-0000-0000-0000-000000054393');
set session_replication_role = origin;
insert into personas (id, nombres, apellidos, sede_base_id, pin_hash) values
  ('00000000-0000-0000-0000-000000054311', 'Prueba543', 'Laboratorio', '00000000-0000-0000-0000-000000054300', 'test-hash');

-- El 14 salió a almorzar y no marcó el regreso. El 15 está completo.
insert into marcajes (client_uuid, persona_id, sede_id, tipo, timestamp_marca, origen)
select gen_random_uuid(), '00000000-0000-0000-0000-000000054311', '00000000-0000-0000-0000-000000054300', v.tipo::tipo_marca, v.ts::timestamptz, 'terminal'
  from (values ('entrada',          '2026-07-14T09:00:00-05:00'),
               ('salida_almuerzo',  '2026-07-14T13:00:00-05:00'),
               ('salida_final',     '2026-07-14T18:00:00-05:00'),
               ('entrada',          '2026-07-15T09:00:00-05:00'),
               ('salida_almuerzo',  '2026-07-15T13:00:00-05:00'),
               ('retorno_almuerzo', '2026-07-15T14:00:00-05:00'),
               ('salida_final',     '2026-07-15T18:00:00-05:00')) as v(tipo, ts);

create function pg_temp.entra(n text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-0000000543' || n, 'role', 'authenticated')::text, true) $$;
grant execute on function pg_temp.entra(text) to authenticated;

-- ── A · Como entra la pantalla ───────────────────────────────────────────────────────────────────────────────────────────
select pg_temp.entra('91');
set local role authenticated;
select lives_ok(
  $$select fn_dia_incoherente('00000000-0000-0000-0000-000000054311', '2026-07-14')$$, 'A1. DO pregunta desde el panel y la base contesta');
select results_eq(
  $$select fn_dia_incoherente('00000000-0000-0000-0000-000000054311', '2026-07-14'), fn_dia_incoherente('00000000-0000-0000-0000-000000054311', '2026-07-15')$$,
  $$values (true, false)$$, 'A2. El día sin regreso sale roto y el completo no');
reset role;

select pg_temp.entra('92');
set local role authenticated;
select results_eq(
  $$select fn_dia_incoherente('00000000-0000-0000-0000-000000054311', '2026-07-14')$$, $$values (true)$$, 'A3. La líder de la sede recibe la misma respuesta');
reset role;

select pg_temp.entra('93');
set local role authenticated;
select results_eq(
  $$select fn_dia_incoherente('00000000-0000-0000-0000-000000054311', '2026-07-14')$$, $$values (false)$$,
  'A4. Quien no puede ver esas marcas no se entera de que el día está roto');
reset role;

select is(has_function_privilege('anon', 'public.fn_dia_incoherente(uuid, date)', 'EXECUTE'), false, 'A5. Sin sesión no se puede preguntar por un día');
select is(has_function_privilege('anon', 'public.fn_fecha_de_jornada(timestamptz, date)', 'EXECUTE'), false, 'A6. Ni usar la regla de la jornada');

-- ── B · Que no vuelva a pasar con otra ───────────────────────────────────────────────────────────────────────────────────
-- Una función sin `security definer` hereda el permiso de quien la llama. Si adentro usa una que `authenticated` no puede ejecutar,
-- pasa todas las pruebas que corren como dueña y falla en la pantalla. Si esta línea se pone en rojo: da el permiso a la de adentro
-- (si no lee datos) o piensa si la de afuera tiene que ser `security definer`.
--
-- La excepción: `fn_recalcular_jornada` no se llama desde la app. La corren los triggers de `marcajes` y funciones `security definer`,
-- y nadie puede escribir marcajes por fuera de ellas.
select is(
  (select string_agg(f.proname || ' usa ' || g.proname, ', ' order by f.proname, g.proname)
     from pg_proc f
     join pg_proc g on g.pronamespace = f.pronamespace and g.oid <> f.oid
    where f.pronamespace = 'public'::regnamespace
      and not f.prosecdef
      and f.prorettype <> 'trigger'::regtype
      and f.proname <> 'fn_recalcular_jornada'
      and has_function_privilege('authenticated', f.oid, 'EXECUTE')
      and not has_function_privilege('authenticated', g.oid, 'EXECUTE')
      and regexp_replace(f.prosrc, '--[^' || chr(10) || ']*', '', 'g') ~ ('\m' || g.proname || '\s*\(')),
  null, 'B1. Ninguna función que la app puede llamar usa por dentro otra que la app no puede ejecutar');

select * from finish();
rollback;
