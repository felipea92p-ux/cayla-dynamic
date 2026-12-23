-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así, en esta Mac:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 529_las_politicas_preguntan_quien_eres_una_vez.test.sql
-- ============================================================================
-- Una política como `persona_id = fn_persona_actual_id()` llama a la función
-- por cada fila que mira. Medido en producción el 2026-12-22: contar `jornadas`
-- como integrante tardaba 528 ms y leía 43.229 bloques; con la misma política
-- escrita `persona_id = (select fn_persona_actual_id())`, 5,6 ms y 750 bloques.
-- La 0645 envolvió las 172 políticas que lo hacían.
--
-- Estas pruebas fijan tres cosas:
--   · EL VIGÍA. Ninguna política de `public` vuelve a preguntar quién eres fila
--     por fila. Una política nueva escrita sin `(select …)` pone esto en rojo y
--     el mensaje dice cuál es. Se arregla escribiéndola con `(select fn())`.
--   · NADIE VE OTRA COSA. Con las políticas envueltas, cada cuenta ve
--     exactamente lo mismo que con las políticas sin envolver.
--   · EL CONTROL. Sin envolver, el vigía salta: no es un vigía que siempre pasa.
-- ============================================================================
begin;
select plan(22);

-- ── El laboratorio: dos sedes, cinco personas y el terminal de la sede A ─────
insert into sedes (id, codigo, nombre, activa) values
  ('00000000-0000-0000-0000-00000052900a', 'ZZ529A', 'Sede de laboratorio A', true),
  ('00000000-0000-0000-0000-00000052900b', 'ZZ529B', 'Sede de laboratorio B', true);

set session_replication_role = replica;

insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado) values
  ('00000000-0000-0000-0000-000000529001', 'Admin529',    'Lab', '00000000-0000-0000-0000-00000052900a', 'admin',           'x', '00000000-0000-0000-0000-0000005290a1', '2024-01-01', 'activo'),
  ('00000000-0000-0000-0000-000000529002', 'Encargada529','Lab', '00000000-0000-0000-0000-00000052900a', 'supervisor_sede', 'x', '00000000-0000-0000-0000-0000005290a2', '2024-01-01', 'activo'),
  ('00000000-0000-0000-0000-000000529003', 'Ana529',      'Lab', '00000000-0000-0000-0000-00000052900a', 'integrante',      'x', '00000000-0000-0000-0000-0000005290a3', '2024-01-01', 'activo'),
  ('00000000-0000-0000-0000-000000529004', 'Bea529',      'Lab', '00000000-0000-0000-0000-00000052900a', 'integrante',      'x', '00000000-0000-0000-0000-0000005290a4', '2024-01-01', 'activo'),
  ('00000000-0000-0000-0000-000000529005', 'Caro529',     'Lab', '00000000-0000-0000-0000-00000052900b', 'integrante',      'x', '00000000-0000-0000-0000-0000005290a5', '2024-01-01', 'activo');

insert into terminales (id, sede_id, nombre_dispositivo, auth_user_id, activo) values
  ('00000000-0000-0000-0000-0000005290f1', '00000000-0000-0000-0000-00000052900a', 'Mac mini lab 529', '00000000-0000-0000-0000-0000005290b1', true);

-- Una fila por integrante en cada tabla que el terminal, la encargada y la propia persona leen.
insert into jornadas (persona_id, sede_id, fecha) values
  ('00000000-0000-0000-0000-000000529003', '00000000-0000-0000-0000-00000052900a', date '2026-03-02'),
  ('00000000-0000-0000-0000-000000529004', '00000000-0000-0000-0000-00000052900a', date '2026-03-02'),
  ('00000000-0000-0000-0000-000000529005', '00000000-0000-0000-0000-00000052900b', date '2026-03-02');

insert into marcajes (client_uuid, persona_id, sede_id, tipo, timestamp_marca) values
  (gen_random_uuid(), '00000000-0000-0000-0000-000000529003', '00000000-0000-0000-0000-00000052900a', 'entrada', timestamptz '2026-03-02 09:00-05'),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000529004', '00000000-0000-0000-0000-00000052900a', 'entrada', timestamptz '2026-03-02 09:00-05'),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000529005', '00000000-0000-0000-0000-00000052900b', 'entrada', timestamptz '2026-03-02 09:00-05');

insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida) values
  ('00000000-0000-0000-0000-000000529003', date '2024-01-01', '09:00', '18:00'),
  ('00000000-0000-0000-0000-000000529004', date '2024-01-01', '09:00', '18:00'),
  ('00000000-0000-0000-0000-000000529005', date '2024-01-01', '09:00', '18:00');

insert into turnos (persona_id, fecha, es_descanso) values
  ('00000000-0000-0000-0000-000000529003', date '2026-03-02', true),
  ('00000000-0000-0000-0000-000000529004', date '2026-03-02', true),
  ('00000000-0000-0000-0000-000000529005', date '2026-03-02', true);

insert into cambios_ubicacion (client_uuid, persona_id, sede_id, ubicacion, timestamp_cambio, origen, terminal_id) values
  (gen_random_uuid(), '00000000-0000-0000-0000-000000529003', '00000000-0000-0000-0000-00000052900a', 'tienda',
   timestamptz '2026-03-02 10:00-05', 'terminal', '00000000-0000-0000-0000-0000005290f1');

insert into alertas (persona_id, tipo, canal, payload) values
  ('00000000-0000-0000-0000-000000529003', 'tardanza', 'push', '{}'::jsonb),
  ('00000000-0000-0000-0000-000000529004', 'tardanza', 'push', '{}'::jsonb);

set session_replication_role = origin;

-- Lo que ve la cuenta de la sesión, solo de las filas del laboratorio. `security_invoker`
-- hace que la vista lea con los permisos y las políticas de quien la consulta.
create temp view _foto with (security_invoker = true) as
select format('jornadas=%s marcajes=%s horarios=%s turnos=%s cambios=%s alertas=%s personas=%s',
         (select count(*) from jornadas           where persona_id::text like '00000000-0000-0000-0000-0000005290%'),
         (select count(*) from marcajes           where persona_id::text like '00000000-0000-0000-0000-0000005290%'),
         (select count(*) from horarios_asignados where persona_id::text like '00000000-0000-0000-0000-0000005290%'),
         (select count(*) from turnos             where persona_id::text like '00000000-0000-0000-0000-0000005290%'),
         (select count(*) from cambios_ubicacion  where persona_id::text like '00000000-0000-0000-0000-0000005290%'),
         (select count(*) from alertas            where persona_id::text like '00000000-0000-0000-0000-0000005290%'),
         (select count(*) from personas           where id::text         like '00000000-0000-0000-0000-0000005290%')) as ve;
grant select on _foto to authenticated;

create temp table _ve (politicas text, cuenta text, ve text);
grant insert, select on _ve to authenticated;
create temp table _cuentas (cuenta text, sub uuid);
insert into _cuentas values
  ('admin',     '00000000-0000-0000-0000-0000005290a1'),
  ('encargada', '00000000-0000-0000-0000-0000005290a2'),
  ('ana',       '00000000-0000-0000-0000-0000005290a3'),
  ('caro',      '00000000-0000-0000-0000-0000005290a5'),
  ('terminal',  '00000000-0000-0000-0000-0000005290b1'),
  ('nadie',     '00000000-0000-0000-0000-0000005290ee');
grant select on _cuentas to authenticated;

-- Toma la foto de las seis cuentas con las políticas como estén en ese momento.
create function pg_temp.tomar_fotos(p_politicas text) returns void language plpgsql as $$
declare c record;
begin
  for c in select cuenta, sub from _cuentas order by cuenta loop
    perform set_config('request.jwt.claim.sub', c.sub::text, true);
    execute 'set local role authenticated';
    insert into _ve select p_politicas, c.cuenta, ve from _foto;
    execute 'reset role';
  end loop;
  perform set_config('request.jwt.claim.sub', '', true);
end $$;

-- Las llamadas a funciones de identidad que siguen sin envolver, política por política.
create temp view _sin_envolver as
select p.polrelid::regclass::text || '.' || p.polname as politica
  from pg_policy p
  join pg_class c on c.oid = p.polrelid
 where c.relnamespace = 'public'::regnamespace
   and (coalesce(pg_get_expr(p.polqual, p.polrelid), '') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), ''))
       ~ '(?<!SELECT )(?<![.\w])((?:public\.)?(?:fn_es_admin_o_lider|fn_persona_actual_id|fn_rol_actual|fn_sede_actual_persona|fn_sede_actual_terminal)|(?:auth\.)?uid)\(\)';

-- ── 1. EL VIGÍA ──────────────────────────────────────────────────────────────
select is(
  (select string_agg(politica, ', ' order by politica) from _sin_envolver),
  null,
  'VIGÍA · ninguna política de public pregunta quién eres fila por fila: se escribe (select fn_persona_actual_id()), no fn_persona_actual_id()');

select is(
  (select string_agg(p.polrelid::regclass::text || '.' || p.polname, ', ')
     from pg_policy p join pg_class c on c.oid = p.polrelid
    where c.relnamespace = 'public'::regnamespace
      and (coalesce(pg_get_expr(p.polqual, p.polrelid), '') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), ''))
          ~ 'fn_persona_en_roster_terminal\('),
  null,
  'VIGÍA · ninguna política del terminal pregunta persona por persona: compara contra fn_roster_terminal_actual()');

select is(
  (select string_agg(p.oid::regprocedure::text, ', ')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where ((n.nspname = 'public' and p.proname in ('fn_es_admin_o_lider', 'fn_persona_actual_id', 'fn_rol_actual',
                                                   'fn_sede_actual_persona', 'fn_sede_actual_terminal', 'fn_roster_terminal_actual'))
        or (n.nspname = 'auth' and p.proname = 'uid'))
      and (p.provolatile = 'v' or p.pronargs <> 0)),
  null,
  'SUPUESTO · las funciones de identidad siguen dando una sola respuesta por consulta (ni VOLATILE ni con argumentos): solo así envolverlas es lo mismo');

-- ── 2. Lo que ve cada cuenta, con las políticas envueltas ────────────────────
select pg_temp.tomar_fotos('envueltas');

select is((select ve from _ve where politicas = 'envueltas' and cuenta = 'admin'),
          'jornadas=3 marcajes=3 horarios=3 turnos=3 cambios=1 alertas=2 personas=5',
          'ADMIN · ve a todo el laboratorio');
select is((select ve from _ve where politicas = 'envueltas' and cuenta = 'encargada'),
          'jornadas=2 marcajes=2 horarios=2 turnos=2 cambios=1 alertas=2 personas=4',
          'ENCARGADA · ve su sede y nada de la otra');
select is((select ve from _ve where politicas = 'envueltas' and cuenta = 'ana'),
          'jornadas=1 marcajes=1 horarios=1 turnos=1 cambios=0 alertas=1 personas=1',
          'INTEGRANTE · ve solo lo suyo');
select is((select ve from _ve where politicas = 'envueltas' and cuenta = 'caro'),
          'jornadas=1 marcajes=1 horarios=1 turnos=1 cambios=0 alertas=0 personas=1',
          'INTEGRANTE de la otra sede · ve solo lo suyo');
select is((select ve from _ve where politicas = 'envueltas' and cuenta = 'terminal'),
          'jornadas=2 marcajes=2 horarios=2 turnos=2 cambios=1 alertas=0 personas=0',
          'TERMINAL · ve a quienes marcan en su sede, armando la lista una vez');
select is((select ve from _ve where politicas = 'envueltas' and cuenta = 'nadie'),
          'jornadas=0 marcajes=0 horarios=0 turnos=0 cambios=0 alertas=0 personas=0',
          'CUENTA SIN PERSONA · no ve nada');

-- ── 3. Las escrituras siguen igual de cerradas ───────────────────────────────
-- pgTAP no se llama con el rol de la sesión puesto: el intento se anota y se mira después.
create temp table _intentos (quien text, que text, resultado text);
grant insert on _intentos to authenticated;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005290a3', true);
set role authenticated;
do $intento$
begin
  insert into documentos_tipos (codigo, nombre) values ('zz_lab_529', 'Laboratorio 529');
  insert into _intentos values ('ana', 'alta de un tipo de documento', 'pasó');
exception when insufficient_privilege then
  insert into _intentos values ('ana', 'alta de un tipo de documento', 'rechazada');
end $intento$;
do $intento$
declare v_n int;
begin
  with cambiadas as (
    update alertas set leido_at = now()
     where persona_id::text like '00000000-0000-0000-0000-0000005290%'
    returning 1)
  select count(*) into v_n from cambiadas;
  insert into _intentos values ('ana', 'alertas marcadas como leídas', v_n::text);
end $intento$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005290a1', true);
set role authenticated;
do $intento$
begin
  insert into documentos_tipos (codigo, nombre) values ('zz_lab_529', 'Laboratorio 529');
  insert into _intentos values ('admin', 'alta de un tipo de documento', 'pasó');
exception when insufficient_privilege then
  insert into _intentos values ('admin', 'alta de un tipo de documento', 'rechazada');
end $intento$;
reset role;

select is((select resultado from _intentos where quien = 'ana' and que = 'alta de un tipo de documento'), 'rechazada',
          'INTEGRANTE · no puede dar de alta un tipo de documento (la política de alta sigue preguntando si es Admin o Líder)');
select is((select resultado from _intentos where quien = 'ana' and que = 'alertas marcadas como leídas'), '1',
          'INTEGRANTE · marca como leída su alerta y no la de su compañera');
select is((select resultado from _intentos where quien = 'admin' and que = 'alta de un tipo de documento'), 'pasó',
          'ADMIN · sí puede dar de alta un tipo de documento');

-- ── 4. Se pregunta una vez: el plan lo dice ──────────────────────────────────
create temp table _plan (linea text);
grant insert on _plan to authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005290a3', true);
set role authenticated;
do $plan$
declare l text;
begin
  for l in execute 'explain (costs off) select count(*) from jornadas' loop
    insert into _plan values (l);
  end loop;
end $plan$;
reset role;
select ok((select count(*) from _plan where linea like '%InitPlan%') >= 1,
          'PLAN · contar jornadas como integrante arma la identidad en un InitPlan (una vez), no en un filtro por fila');

-- ── 5. EL CONTROL: las mismas políticas, sin envolver ────────────────────────
-- Es el bloque de «cómo se revierte» de la 0645. Aquí sirve para dos cosas:
-- probar que revertir funciona y comparar lo que ve cada cuenta de las dos formas.
create function pg_temp.desenvolver(p_expresion text) returns text language sql immutable as $$
  select regexp_replace(
           regexp_replace(
             p_expresion,
             '\(([a-z_][a-z0-9_.]*) = ANY \(\( SELECT fn_roster_terminal_actual\(\) AS fn_roster_terminal_actual\)::uuid\[\]\)\)',
             'fn_persona_en_roster_terminal(\1)',
             'g'),
           '\( SELECT ((?:(?:auth\.)?uid|fn_es_admin_o_lider|fn_persona_actual_id|fn_rol_actual|fn_sede_actual_persona|fn_sede_actual_terminal)\(\)) AS [a-z_]+\)',
           '\1',
           'g');
$$;

do $$
declare r record; v_usando text; v_check text;
begin
  perform set_config('search_path', 'public, extensions', true);
  for r in
    select p.polname, p.polrelid::regclass::text as tabla,
           pg_get_expr(p.polqual, p.polrelid) as usando, pg_get_expr(p.polwithcheck, p.polrelid) as con_check
      from pg_policy p join pg_class c on c.oid = p.polrelid
     where c.relnamespace = 'public'::regnamespace
  loop
    v_usando := pg_temp.desenvolver(r.usando);
    v_check := pg_temp.desenvolver(r.con_check);
    if v_usando is distinct from r.usando or v_check is distinct from r.con_check then
      execute format('alter policy %I on %s%s%s', r.polname, r.tabla,
                     case when v_usando is not null then format(' using (%s)', v_usando) else '' end,
                     case when v_check is not null then format(' with check (%s)', v_check) else '' end);
    end if;
  end loop;
end $$;

select ok((select count(*) from _sin_envolver) >= 150,
          'CONTROL · sin envolver, el vigía salta (y son más de 150 políticas): no es un vigía que siempre pasa');
select ok((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid
            where c.relnamespace = 'public'::regnamespace
              and coalesce(pg_get_expr(p.polqual, p.polrelid), '') ~ 'fn_persona_en_roster_terminal\(') >= 4,
          'CONTROL · y las políticas del terminal vuelven a preguntar persona por persona');

select pg_temp.tomar_fotos('sin envolver');

select is((select ve from _ve where politicas = 'sin envolver' and cuenta = 'admin'),
          (select ve from _ve where politicas = 'envueltas' and cuenta = 'admin'),
          'ADMIN · ve lo mismo con las políticas sin envolver');
select is((select ve from _ve where politicas = 'sin envolver' and cuenta = 'encargada'),
          (select ve from _ve where politicas = 'envueltas' and cuenta = 'encargada'),
          'ENCARGADA · ve lo mismo con las políticas sin envolver');
select is((select ve from _ve where politicas = 'sin envolver' and cuenta = 'ana'),
          (select ve from _ve where politicas = 'envueltas' and cuenta = 'ana'),
          'INTEGRANTE · ve lo mismo con las políticas sin envolver');
select is((select ve from _ve where politicas = 'sin envolver' and cuenta = 'caro'),
          (select ve from _ve where politicas = 'envueltas' and cuenta = 'caro'),
          'INTEGRANTE de la otra sede · ve lo mismo con las políticas sin envolver');
select is((select ve from _ve where politicas = 'sin envolver' and cuenta = 'terminal'),
          (select ve from _ve where politicas = 'envueltas' and cuenta = 'terminal'),
          'TERMINAL · ve lo mismo preguntando persona por persona que comparando contra la lista');
select is((select ve from _ve where politicas = 'sin envolver' and cuenta = 'nadie'),
          (select ve from _ve where politicas = 'envueltas' and cuenta = 'nadie'),
          'CUENTA SIN PERSONA · sigue sin ver nada');

select is((select count(*)::int from _ve), 12, 'Se tomaron las doce fotos (seis cuentas, dos formas)');

select * from finish();
rollback;
