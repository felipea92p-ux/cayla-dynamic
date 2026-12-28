-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así, en esta Mac:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 536_un_modulo_apagado_se_cierra_en_la_base.test.sql  (migración 0652)
-- ============================================================================
-- Cuatro cosas, en este orden de importancia:
--
--   1. CON TODO ENCENDIDO, NADA CAMBIA. `fn_rol_actual` contesta lo mismo que
--      antes para los cuatro niveles y para cada recurso de la lista.
--   2. LO APAGADO SE CIERRA de verdad: se llama a las funciones, no se mira el
--      menú. Cada caso lleva su control con el módulo encendido.
--   3. LO QUE NO SE PUEDE ROMPER: lo propio de cada quien, lo que comparten dos
--      módulos, los trabajos sin petición (pg_cron) y los archivos.
--   4. LOS GUARDIANES. Una función que pregunta por el rol y no está en la lista
--      de recursos se queda abierta aunque su módulo esté apagado, sin que nada
--      avise. Si te frenó a ti, no es un error de tu función: dile a qué módulo
--      pertenece, en tu migración:
--          insert into modulos_panel_recursos (modulo, recurso)
--          values ('tu_modulo', 'rpc/fn_tu_funcion') on conflict do nothing;
--      Y si no es de ningún módulo (contesta sobre quien pregunta, o la usa una
--      política), súmala a `sin_modulo`, aquí abajo, con su porqué.
-- ============================================================================
begin;
select plan(38);

create temp table sin_modulo (funcion text primary key, porque text not null);
insert into sin_modulo values
  ('fn_es_admin', 'es la pregunta misma'),
  ('fn_es_admin_o_lider', 'es la pregunta misma'),
  ('fn_boleta_puede_ver', 'solo contesta sí o no; la usa la política del archivo'),
  ('fn_contrato_puede_ver', 'solo contesta sí o no; la usa la política del archivo'),
  ('fn_documento_puede_ver', 'solo contesta sí o no; la usa la política del archivo'),
  ('fn_educacion_puede_ver', 'solo contesta sí o no; la usa la política del archivo'),
  ('fn_foto_perfil_puede_escribir', 'solo contesta sí o no; la usa la política del archivo'),
  ('fn_solicitud_perfil_puede_escribir', 'solo contesta sí o no; la usa la política del archivo'),
  ('fn_solicitud_perfil_puede_leer', 'solo contesta sí o no; la usa la política del archivo'),
  ('fn_expediente_puede_actuar', 'solo contesta sí o no; la usan las funciones de Disciplina'),
  ('fn_personas_de_alcance', 'la usan otras funciones para saber a quién alcanza cada quien'),
  ('fn_prueba_puede_actuar', 'solo contesta sí o no; la usan las funciones de preselección'),
  ('fn_puede_resolver_disponibilidad', 'solo contesta sí o no; la usan las funciones de Horarios'),
  ('fn_verificar_corrector', 'es la guarda que llaman Correcciones, Horarios y Ausencias'),
  ('fn_puede_gestionar_objetivos', 'solo contesta sí o no; la usan las funciones de Objetivos'),
  ('fn_tiempo_real_puede_escuchar', 'solo contesta sí o no; el aviso no lleva datos'),
  ('fn_actualizar_foto_perfil', 'cada quien cambia su foto desde Lo mío'),
  ('fn_marca_apartada_reportar', 'la llama el terminal, que no tiene rol'),
  ('fn_registrar_cambio_ubicacion', 'la llama el terminal, que no tiene rol');

-- Lo que ya haya configurado en esta base no cuenta.
delete from roles_acceso_personas;
delete from roles_acceso_apagados;

-- ── Gente de laboratorio ─────────────────────────────────────────────────────
insert into sedes (id, codigo, nombre, activa) values ('00000000-0000-0000-0000-00000053400a', 'ZZ534', 'Sede 536', true);
set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado) values
  ('00000000-0000-0000-0000-000000534001', 'Admin534', 'Lab', '00000000-0000-0000-0000-00000053400a', 'admin',           'x', '00000000-0000-0000-0000-0000005340a1', '2024-01-01', 'activo'),
  ('00000000-0000-0000-0000-000000534002', 'Do534',    'Lab', '00000000-0000-0000-0000-00000053400a', 'lider_do',        'x', '00000000-0000-0000-0000-0000005340a2', '2024-01-01', 'activo'),
  ('00000000-0000-0000-0000-000000534003', 'Lider534', 'Lab', '00000000-0000-0000-0000-00000053400a', 'supervisor_sede', 'x', '00000000-0000-0000-0000-0000005340a3', '2024-01-01', 'activo'),
  ('00000000-0000-0000-0000-000000534004', 'Inte534',  'Lab', '00000000-0000-0000-0000-00000053400a', 'integrante',      'x', '00000000-0000-0000-0000-0000005340a4', '2024-01-01', 'activo');
set session_replication_role = origin;

create function pg_temp.pide(p_quien text, p_ruta text, p_metodo text default 'POST') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005340a' || p_quien, true),
         set_config('request.path', coalesce(p_ruta, ''), true), set_config('request.method', p_metodo, true); $$;
create function pg_temp.apaga(p_nivel rol_usuario, p_modulos text[]) returns void language sql as $$
  delete from roles_acceso_apagados;
  insert into roles_acceso_apagados select r.id, unnest(p_modulos) from roles_acceso r where r.es_sistema and r.nivel = p_nivel; $$;
-- Cuántas veces, sobre todos los recursos y los cuatro niveles, la respuesta no es el nivel de la persona.
create function pg_temp.distintas() returns int language plpgsql as $$
declare r record; q int; n int := 0; v_metodo text;
begin
  for r in select distinct recurso from modulos_panel_recursos loop
    v_metodo := case when r.recurso like 'rpc/%' or r.recurso like '%:escribir' then 'POST' else 'GET' end;
    for q in 1..4 loop
      perform pg_temp.pide(q::text, '/' || replace(r.recurso, ':escribir', ''), v_metodo);
      if fn_rol_actual() is distinct from (array['admin', 'lider_do', 'supervisor_sede', 'integrante'])[q]::rol_usuario then n := n + 1; end if;
    end loop;
  end loop;
  return n;
end; $$;

-- ── 1. Con todo encendido, nada cambia ───────────────────────────────────────
select cmp_ok((select count(distinct recurso)::int from modulos_panel_recursos), '>', 400, 'Hay más de 400 recursos en la lista: la comparación compara algo');
select is(pg_temp.distintas(), 0, 'Los cuatro niveles valen lo de siempre en cada uno de los recursos');
select pg_temp.pide('9', '/rpc/fn_seguros_tablero');
select is(fn_rol_actual(), null, 'Quien no es una persona sigue sin rol');

-- ── 2. Lo apagado se cierra ──────────────────────────────────────────────────
-- Control: encendido, la líder pasa el permiso y la frena otra cosa (el motivo, el turno que no existe).
select pg_temp.pide('3', '/rpc/fn_set_turno');
select lives_ok($$ select fn_set_turno('00000000-0000-0000-0000-000000534004', fn_hoy_lima() + 7, '09:00', '15:00') $$, 'CONTROL · Con Horarios encendido, la líder pone un turno');
select pg_temp.pide('3', '/rpc/fn_agregar_marcaje');
select lives_ok($$ select fn_verificar_corrector('00000000-0000-0000-0000-000000534004') $$, 'CONTROL · Con Correcciones encendido, puede corregir');

select pg_temp.apaga('supervisor_sede', array['horarios', 'correcciones', 'disciplina', 'equipo']);
select pg_temp.pide('3', '/rpc/fn_set_turno');
select throws_ok($$ select fn_set_turno('00000000-0000-0000-0000-000000534004', fn_hoy_lima() + 8, '09:00', '15:00') $$, 'P0001', 'Tu rol no permite corregir marcajes.', 'Con Horarios apagado, la misma llamada se niega');
select pg_temp.pide('3', '/rpc/fn_agregar_marcaje');
select throws_ok($$ select fn_verificar_corrector('00000000-0000-0000-0000-000000534004') $$, 'P0001', 'Tu rol no permite corregir marcajes.', 'Y Correcciones también');
select pg_temp.pide('3', '/rpc/fn_publicar_semana');
select throws_like($$ select fn_publicar_semana('00000000-0000-0000-0000-00000053400a', '2030-01-07', '[{}]') $$, 'Solo la líder de equipo de esta sede%', 'Ni publica la semana');
select pg_temp.pide('3', '/rpc/fn_expediente_generar_falta');
select is(fn_rol_actual(), 'integrante', 'En una función de Disciplina vale como integrante');

-- Un nivel no afecta a otro.
select pg_temp.pide('2', '/rpc/fn_set_turno');
select is(fn_rol_actual(), 'lider_do', 'Apagarlo a las líderes no se lo apaga a DO');

-- ── 3. Lo que no se puede romper ─────────────────────────────────────────────
select pg_temp.pide('3', '/turnos', 'GET');
select is(fn_rol_actual(), 'supervisor_sede', 'Los turnos también los lee el Dashboard, que sigue encendido: abiertos');
select pg_temp.pide('3', '/rpc/fn_seguros_tablero');
select is(fn_rol_actual(), 'supervisor_sede', 'En un módulo que su nivel no alcanza decide la función, como siempre');
select pg_temp.pide('3', null);
select is(fn_rol_actual(), 'supervisor_sede', 'Sin petición (pg_cron, SQL Editor) no se recorta nada');
select pg_temp.pide('3', '/object/sign/fotos-perfil/a%20b.jpg');
select is(fn_rol_actual(), 'supervisor_sede', 'Un archivo con espacios en el nombre no se confunde con una función');
select pg_temp.pide('3', '/rpc/fn_funcion_que_nadie_anoto');
select is(fn_rol_actual(), 'supervisor_sede', 'Una función sin anotar se queda como hoy (por eso existe el guardián de abajo)');

-- Los otros nombres de lo mismo.
select pg_temp.pide('3', '/rest/v1/rpc/fn_set_turno');
select is(fn_rol_actual(), 'integrante', 'Con el prefijo de la puerta de Supabase, igual de cerrado');
select pg_temp.pide('3', '/rpc/fn%5Fset_turno');
select is(fn_rol_actual(), 'integrante', 'Escribir la dirección con % no lo abre');
select pg_temp.pide('3', '/rpc//fn_set_turno');
select is(fn_rol_actual(), 'integrante', 'Ni con una barra de más');
select pg_temp.pide('3', '/rpc/graphql');
select is(fn_rol_actual(), 'integrante', 'Ni pedirlo por GraphQL');
select pg_temp.pide('2', '/rpc/graphql');
select is(fn_rol_actual(), 'lider_do', 'A quien no tiene nada apagado, GraphQL le sigue igual');

-- Leer y escribir una tabla son dos recursos.
select pg_temp.pide('3', '/personas', 'PATCH');
select is(fn_rol_actual(), 'integrante', 'Con Equipo apagado no se escribe en personas');
select pg_temp.pide('3', '/personas', 'GET');
select is(fn_rol_actual(), 'supervisor_sede', 'Pero se leen: las usa medio panel');

-- Compartido por dos: se cierra cuando se apagan los dos, no antes.
select pg_temp.apaga('lider_do', array['equipo']);
select pg_temp.pide('2', '/rpc/fn_set_rol');
select is(fn_rol_actual(), 'lider_do', 'fn_set_rol la usan Equipo y Cuentas: con uno encendido, abierta');
select pg_temp.apaga('lider_do', array['equipo', 'cuentas']);
select is(fn_rol_actual(), 'integrante', 'Con los dos apagados, cerrada');
select throws_like($$ select fn_set_rol('00000000-0000-0000-0000-000000534004', 'supervisor_sede') $$, 'Solo un administrador o líder%', 'Y de verdad no cambia el rol de nadie');

-- El rol a medida manda sobre el del sistema.
select pg_temp.apaga('lider_do', array['seguros']);
insert into roles_acceso (id, nombre, nivel) values ('00000000-0000-0000-0000-0000005340f1', 'Medida534', 'lider_do');
insert into roles_acceso_personas (persona_id, rol_id) values ('00000000-0000-0000-0000-000000534002', '00000000-0000-0000-0000-0000005340f1');
insert into roles_acceso_apagados values ('00000000-0000-0000-0000-0000005340f1', 'planilla');
select pg_temp.pide('2', '/rpc/fn_seguros_tablero');
select is(fn_rol_actual(), 'lider_do', 'Con rol a medida, lo apagado en el del sistema no le toca');
select pg_temp.pide('2', '/rpc/fn_crear_periodo');
select is(fn_rol_actual(), 'integrante', 'Y lo apagado en el suyo, sí');

-- `fn_rol_actual` busca el rol de la persona por su cuenta, por velocidad: tiene que dar el mismo que `fn_rol_acceso_de`.
create function pg_temp.desacuerdos() returns int language plpgsql as $$
declare r record; p record; n int := 0; v_metodo text;
begin
  for p in select id, rol, right(auth_user_id::text, 1) as q from personas where nombres like '%536' loop
    for r in select distinct recurso from modulos_panel_recursos loop
      v_metodo := case when r.recurso like 'rpc/%' or r.recurso like '%:escribir' then 'POST' else 'GET' end;
      perform pg_temp.pide(p.q, '/' || replace(r.recurso, ':escribir', ''), v_metodo);
      if (fn_rol_actual() is distinct from p.rol)
         is distinct from (p.rol <> 'integrante' and exists (select 1 from roles_acceso_recursos_apagados x where x.recurso = r.recurso and x.rol_id = fn_rol_acceso_de(p.id, p.rol)))
      then n := n + 1; end if;
    end loop;
  end loop;
  return n;
end; $$;
insert into roles_acceso_apagados select id, unnest(array['horarios', 'ausencias']) from roles_acceso where es_sistema and nivel = 'supervisor_sede';
select is(pg_temp.desacuerdos(), 0, 'La búsqueda del rol escrita dentro de fn_rol_actual coincide con fn_rol_acceso_de');
-- Una asignación colgada de otro nivel (no debería existir: la borra un trigger). Las dos la ignoran.
set session_replication_role = replica;
update personas set rol = 'supervisor_sede' where id = '00000000-0000-0000-0000-000000534002';
set session_replication_role = origin;
select is(pg_temp.desacuerdos(), 0, 'También con una asignación de un nivel que la persona ya no tiene');
set session_replication_role = replica;
update personas set rol = 'lider_do' where id = '00000000-0000-0000-0000-000000534002';
set session_replication_role = origin;

-- ── 4. El resumen es fiel ────────────────────────────────────────────────────
create function pg_temp.resumen_de_verdad() returns table (recurso text, rol_id uuid) language sql as $$
  select mr.recurso, r.id from roles_acceso r cross join (select distinct x.recurso from modulos_panel_recursos x) mr
   where exists (select 1 from modulos_panel_recursos x join modulos_panel m on m.clave = x.modulo where x.recurso = mr.recurso and m.nivel_minimo <= r.nivel)
     and not exists (select 1 from modulos_panel_recursos x join modulos_panel m on m.clave = x.modulo where x.recurso = mr.recurso and m.nivel_minimo <= r.nivel
                       and not exists (select 1 from roles_acceso_apagados a where a.rol_id = r.id and a.modulo = x.modulo)); $$;
select set_eq($$ select recurso, rol_id from roles_acceso_recursos_apagados where recurso not in ('%', 'rpc/graphql') $$,
              $$ select * from pg_temp.resumen_de_verdad() $$, 'El resumen dice lo mismo que la definición');
delete from modulos_panel_recursos where recurso = 'rpc/fn_crear_periodo';
select is_empty($$ select 1 from roles_acceso_recursos_apagados where recurso = 'rpc/fn_crear_periodo' $$, 'Y se rehace si cambia la lista de recursos');
truncate roles_acceso_apagados;
select is_empty($$ select 1 from roles_acceso_recursos_apagados $$, 'Y si se vacían los apagados');
select is(pg_temp.distintas(), 0, 'Volver a encender todo devuelve exactamente lo de antes');

-- ── 5. Los guardianes ────────────────────────────────────────────────────────
create function pg_temp.sin_comentarios(t text) returns text language sql immutable as $$ select regexp_replace(t, '--[^\n]*', '', 'g') $$;
select is_empty($$
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prorettype <> 'trigger'::regtype and has_function_privilege('authenticated', p.oid, 'execute')
     and pg_temp.sin_comentarios(p.prosrc) ~ '\m(fn_rol_actual|fn_es_admin_o_lider|fn_es_admin|fn_verificar_corrector|fn_puede_resolver_disponibilidad|fn_turnos_borrador_puede)\M'
     and not exists (select 1 from modulos_panel_recursos r where r.recurso = 'rpc/' || p.proname)
     and not exists (select 1 from sin_modulo s where s.funcion = p.proname)
     and p.proname not in ('fn_crear_periodo')  -- la quitó de la lista esta misma prueba, arriba
   order by 1 $$, 'Toda función que pregunta por el rol dice de qué módulo es');
select is_empty($$ select recurso from modulos_panel_recursos r where recurso like 'rpc/%'
   and not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and 'rpc/' || p.proname = r.recurso) $$,
   'Y toda función de la lista existe');
select is_empty($$ select recurso from modulos_panel_recursos where recurso not like 'rpc/%' and to_regclass('public.' || split_part(recurso, ':', 1)) is null $$, 'Y toda tabla');
select is_empty($$ select funcion from sin_modulo s where not exists (select 1 from pg_proc p where p.proname = s.funcion) $$, 'Y toda excepción');
-- Leer `personas.rol` por auth.uid() se salta el recorte. Estas cuatro pueden: el terminal no tiene rol, y las otras tres
-- preguntan antes a fn_es_admin_o_lider o ya no las llama nadie.
select is_empty($$
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and pg_temp.sin_comentarios(p.prosrc) ~ 'select[^;]*\mrol\M[^;]*\mfrom\M[^;]*auth_user_id = auth\.uid\(\)'
     and p.proname not in ('fn_rol_actual', 'fn_registrar_marcaje', 'fn_set_rol', 'fn_crear_persona', 'fn_exigir_admin')
   order by 1 $$, 'Ninguna función lee el rol de quien llama por su cuenta');

select * from finish();
rollback;
