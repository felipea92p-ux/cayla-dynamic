-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así, en esta Mac:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 534_roles_de_acceso.test.sql  (migración 0650)
-- ============================================================================
-- Quién puede tocar qué rol, qué pasa al asignarlo, y que pegarla no le quita
-- nada a nadie. Lo que la base CIERRA cuando un módulo está apagado es la 535.
-- ============================================================================
begin;
select plan(52);

-- Lo que ya haya configurado en esta base no cuenta: se parte de roles recién nacidos.
delete from roles_acceso_personas;
delete from roles_acceso_apagados;
delete from roles_acceso_historial;
delete from roles_acceso where not es_sistema;
update roles_acceso set version = 1, pantalla_al_entrar = null;

-- ── Gente de laboratorio ─────────────────────────────────────────────────────
insert into sedes (id, codigo, nombre, activa) values ('00000000-0000-0000-0000-00000053300a', 'ZZ533', 'Sede 534', true);
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000005330a' || n)::uuid, 'lab533-' || n || '@dynamic.local' from generate_series(1, 7) n;
set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado, fecha_cese, cuenta_de_servicio) values
  ('00000000-0000-0000-0000-000000533001', 'Admin533', 'Lab', '00000000-0000-0000-0000-00000053300a', 'admin',           'x', '00000000-0000-0000-0000-0000005330a1', '2024-01-01', 'activo', null, false),
  ('00000000-0000-0000-0000-000000533002', 'Do533',    'Lab', '00000000-0000-0000-0000-00000053300a', 'lider_do',        'x', '00000000-0000-0000-0000-0000005330a2', '2024-01-01', 'activo', null, false),
  ('00000000-0000-0000-0000-000000533003', 'Lider533', 'Lab', '00000000-0000-0000-0000-00000053300a', 'supervisor_sede', 'x', '00000000-0000-0000-0000-0000005330a3', '2024-01-01', 'activo', null, false),
  ('00000000-0000-0000-0000-000000533004', 'Inte533',  'Lab', '00000000-0000-0000-0000-00000053300a', 'integrante',      'x', '00000000-0000-0000-0000-0000005330a4', '2024-01-01', 'activo', null, false),
  ('00000000-0000-0000-0000-000000533005', 'Admin2',   'Lab', '00000000-0000-0000-0000-00000053300a', 'admin',           'x', '00000000-0000-0000-0000-0000005330a5', '2024-01-01', 'activo', null, false),
  ('00000000-0000-0000-0000-000000533006', 'Baja533',  'Lab', '00000000-0000-0000-0000-00000053300a', 'supervisor_sede', 'x', '00000000-0000-0000-0000-0000005330a6', '2024-01-01', 'inactivo', '2025-01-01', false),
  ('00000000-0000-0000-0000-000000533007', 'Caja533',  'Lab', '00000000-0000-0000-0000-00000053300a', 'integrante',      'x', '00000000-0000-0000-0000-0000005330a7', '2024-01-01', 'activo', null, true);
set session_replication_role = origin;

create function pg_temp.soy(p text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', case when p = '' then '' else '00000000-0000-0000-0000-0000005330a' || p end, true); $$;
create function pg_temp.rol(p_nombre text) returns uuid language sql as $$ select id from roles_acceso where nombre = p_nombre and archivado_at is null; $$;
create function pg_temp.version(p_nombre text) returns int language sql as $$ select version from roles_acceso where nombre = p_nombre and archivado_at is null; $$;

-- ── 1. Pegarla no cambia nada ────────────────────────────────────────────────
select is((select count(*)::int from roles_acceso_recursos_apagados), 0, 'Sin nada apagado, no hay nada cerrado');
select is((select count(*)::int from roles_acceso where es_sistema), 4, 'Un rol del sistema por nivel');
select pg_temp.soy('3');
select is((select rol_nombre || '/' || nivel from fn_mi_acceso()), 'Líder de equipo/supervisor_sede', 'Sin rol a medida, a cada quien le toca el de su nivel');
select is((select modulos from fn_mi_acceso()), (select array_agg(clave order by clave) from modulos_panel where nivel_minimo <= 'supervisor_sede'), 'Y ve todos los módulos de su nivel');
select ok(not ('planilla' = any((select modulos from fn_mi_acceso())::text[])), 'Pero ninguno por encima: Planilla no');
select pg_temp.soy('1');
select is((select cardinality(modulos) from fn_mi_acceso()), (select count(*)::int from modulos_panel), 'Admin ve todos');
select pg_temp.soy('6');
select is_empty('select * from fn_mi_acceso()', 'Quien ya no está activa no tiene acceso');
select pg_temp.soy('');
select is_empty('select * from fn_mi_acceso()', 'Sin sesión, tampoco');

-- ── 2. Quién administra los roles ────────────────────────────────────────────
select pg_temp.soy('3');
select throws_ok($$ select * from fn_roles_acceso_listar() $$, '42501', null, 'Una líder de equipo no ve los roles');
select throws_ok($$ select * from fn_roles_acceso_cuentas() $$, '42501', null, 'Ni quién tiene cada uno');
select throws_ok($$ select * from fn_roles_acceso_actividad() $$, '42501', null, 'Ni la actividad');
select throws_ok($$ select fn_rol_acceso_crear('Mío', null, 'supervisor_sede') $$, '42501', null, 'Ni crea roles');
select throws_ok($$ select fn_rol_acceso_asignar(pg_temp.rol('Admin'), '00000000-0000-0000-0000-000000533003') $$, '42501', null, 'Ni se da otro');

select pg_temp.soy('2');
select throws_ok($$ select fn_rol_acceso_guardar(pg_temp.rol('Líder DO'), '{}', null, 1) $$, '42501', null, 'DO no edita su propio rol');
select throws_ok($$ select fn_rol_acceso_crear('Otro DO', null, 'lider_do') $$, '42501', null, 'Ni crea uno de su mismo nivel');
select lives_ok($$ select fn_rol_acceso_guardar(pg_temp.rol('Líder de equipo'), array_remove(fn_modulos_de_rol(pg_temp.rol('Líder de equipo')), 'exportar'), null, 1) $$, 'Sí edita el de líder de equipo');

select pg_temp.soy('1');
select throws_like($$ select fn_rol_acceso_guardar(pg_temp.rol('Admin'), '{}', null, 1) $$, 'Admin ve todo%', 'Admin no se recorta, ni desde Admin');
select throws_like($$ select fn_rol_acceso_guardar(pg_temp.rol('Integrante'), '{}', null, 1) $$, 'Integrante no abre%', 'Integrante no tiene qué apagar');
select throws_like($$ select fn_rol_acceso_crear('Socio', null, 'admin') $$, 'Un rol a medida es de nivel%', 'No hay roles a medida de nivel Admin');

-- ── 3. Encender y apagar ─────────────────────────────────────────────────────
select ok(not ('exportar' = any(fn_modulos_de_rol(pg_temp.rol('Líder de equipo')))), 'Lo apagado sale de su lista');
select is(pg_temp.version('Líder de equipo'), 2, 'Guardar sube la versión');
select throws_like($$ select fn_rol_acceso_guardar(pg_temp.rol('Líder de equipo'), '{}', null, 1) $$, 'Alguien más cambió%', 'Con la versión vieja no se pisa lo de otra persona');
select throws_like($$ select fn_rol_acceso_guardar(pg_temp.rol('Líder de equipo'), array['planilla'], null, 2) $$, '%no llega a: Planilla%', 'Un interruptor no da más que el nivel');
select throws_like($$ select fn_rol_acceso_guardar(pg_temp.rol('Líder de equipo'), array['no_existe'], null, 2) $$, 'Hay módulos que no existen%', 'Ni un módulo inventado');
select throws_like($$ select fn_rol_acceso_guardar(pg_temp.rol('Líder de equipo'), array['equipo'], 'horarios', 2) $$, 'La pantalla al entrar%', 'No se entra a un módulo apagado');
select is(fn_rol_acceso_guardar(pg_temp.rol('Líder de equipo'), fn_modulos_de_rol(pg_temp.rol('Líder de equipo')), null, 2), 2, 'Guardar lo mismo no hace nada');
select is((select count(*)::int from roles_acceso_historial where accion = 'modulos'), 1, 'Y no ensucia la actividad');
select is((select detalle ->> 'apaga' from roles_acceso_historial where accion = 'modulos'), '["exportar"]', 'La actividad dice qué se apagó');
select lives_ok($$ select fn_rol_acceso_guardar(pg_temp.rol('Líder de equipo'), array['horarios'], 'horarios', 2) $$, 'Dejar uno solo');
select is(fn_modulos_de_rol(pg_temp.rol('Líder de equipo')), array['anuncios', 'casos', 'horarios', 'normas', 'politica_salarial'], 'Los que no se apagan siguen encendidos aunque no vengan');

-- ── 4. Roles a medida ────────────────────────────────────────────────────────
select lives_ok($$ select fn_rol_acceso_crear('  Contador   externo ', 'Solo el pago', 'lider_do') $$, 'Crear un rol');
select is(fn_modulos_de_rol(pg_temp.rol('Contador externo')), (select array_agg(clave order by clave) from modulos_panel where fijo), 'Nace con todo apagado, menos lo que no se apaga');
select throws_like($$ select fn_rol_acceso_crear('contador EXTERNO', null, 'lider_do') $$, 'Ya hay un rol%', 'Dos roles vigentes no se llaman igual');
select lives_ok($$ select fn_rol_acceso_guardar(pg_temp.rol('Contador externo'), array['planilla', 'provisiones', 'cuentas', 'roles'], 'planilla', 1) $$, 'Encenderle lo suyo');
select lives_ok($$ select fn_rol_acceso_crear('Copia', null, 'lider_do', pg_temp.rol('Contador externo')) $$, 'Duplicarlo');
select is(fn_modulos_de_rol(pg_temp.rol('Copia')), fn_modulos_de_rol(pg_temp.rol('Contador externo')), 'La copia ve lo mismo');
insert into modulos_panel (clave, nombre, nivel_minimo) values ('recien_llegado', 'Recién llegado', 'lider_do');
select ok('recien_llegado' = any(fn_modulos_de_rol(pg_temp.rol('Líder DO'))), 'Un módulo nuevo aparece solo en el rol del sistema');
select ok(not ('recien_llegado' = any(fn_modulos_de_rol(pg_temp.rol('Contador externo')))), 'Y nace apagado en el rol a medida');

-- ── 5. Asignar ───────────────────────────────────────────────────────────────
select throws_like($$ select fn_rol_acceso_asignar(pg_temp.rol('Contador externo'), '00000000-0000-0000-0000-000000533001') $$, 'Nadie se cambia su propio rol%', 'Nadie se cambia el suyo');
select throws_like($$ select fn_rol_acceso_asignar(pg_temp.rol('Contador externo'), '00000000-0000-0000-0000-000000533007') $$, 'Es una estación de Retail%', 'Una caja de Retail no recibe rol');
select lives_ok($$ select fn_rol_acceso_asignar(pg_temp.rol('Contador externo'), '00000000-0000-0000-0000-000000533005') $$, 'De Admin a un rol a medida de DO');
select is((select rol::text from personas where id = '00000000-0000-0000-0000-000000533005'), 'lider_do', 'Baja también su nivel');
select is((select count(*)::int from correcciones_auditoria where persona_id = '00000000-0000-0000-0000-000000533005' and campo_modificado in ('personas.rol', 'personas.rol_acceso')), 2, 'Con rastro del nivel y del rol');
select pg_temp.soy('5');
select is((select array[rol_nombre, pantalla_al_entrar] from fn_mi_acceso()), array['Contador externo', 'planilla'], 'Y al entrar ve lo suyo');
-- «Solo das lo que tienes»: tiene el módulo Roles, pero no Equipo.
select throws_like($$ select fn_rol_acceso_guardar(pg_temp.rol('Líder de equipo'), array['horarios', 'equipo'], 'horarios', 3) $$, 'Solo puedes dar lo que tú ves%Equipo%', 'No enciende a otro lo que ella no ve');
select throws_like($$ select fn_rol_acceso_asignar(pg_temp.rol('Líder de equipo'), '00000000-0000-0000-0000-000000533004') $$, 'Solo puedes dar lo que tú ves%', 'Ni asigna un rol que ve más que ella');

select pg_temp.soy('1');
select throws_like($$ select fn_rol_acceso_archivar(pg_temp.rol('Contador externo')) $$, 'Este rol lo tiene 1 persona%', 'Un rol con gente no se archiva');
select lives_ok($$ select fn_set_rol('00000000-0000-0000-0000-000000533005', 'admin') $$, 'Si alguien le cambia el nivel desde Equipo');
select is_empty($$ select * from roles_acceso_personas $$, '…suelta el rol a medida');
select lives_ok($$ select fn_rol_acceso_archivar(pg_temp.rol('Contador externo')) $$, 'Y entonces sí se archiva');

-- ── 6. Nadie las toca por fuera ──────────────────────────────────────────────
set local role authenticated;
select throws_ok($$ delete from roles_acceso_apagados $$, '42501', null, 'Ni un admin borra apagados por la API');
select throws_ok($$ select * from roles_acceso_personas $$, '42501', null, 'Ni las lee directo');
reset role;

select * from finish();
rollback;
