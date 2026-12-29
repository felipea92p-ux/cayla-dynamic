-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 540_la_disponibilidad_es_solo_limites_con_sustento.test.sql
-- ============================================================================
-- La 0656. Lo que importa: que ya no entre una preferencia ni un «Otro»; que
-- todo límite termine, y a los meses que diga Parámetros; que nadie apruebe sin
-- decir si vio la constancia; que las preferencias guardadas antes dejen de
-- contar sin borrarse; y que el cierre de las que esperaban toque solo esas.
-- ============================================================================
begin;
select plan(31);

insert into sedes (id, codigo, nombre, activa, tipo)
values ('00000000-0000-0000-0000-000000054000', 'ZZLIM', 'Sede de laboratorio', true, 'tienda');

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado)
select ('00000000-0000-0000-0000-0000000540' || n)::uuid, 'Lim' || n, 'Lab', '00000000-0000-0000-0000-000000054000', r::rol_usuario, 'x',
       ('00000000-0000-0000-0000-00000005a0' || n)::uuid, '2024-01-01', 'activo'
  from (values ('11', 'supervisor_sede'), ('13', 'integrante'), ('14', 'integrante'), ('15', 'integrante'), ('16', 'integrante'), ('17', 'integrante')) x(n, r);
set session_replication_role = origin;

create function pg_temp.soy(p_n text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000005a0' || p_n, true);
$$;
create function pg_temp.persona(p_n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000540' || p_n)::uuid $$;
/** Manda un límite de los martes en la tarde, cambiando lo que haga falta. */
create function pg_temp.mandar(p_motivo text, p_hasta date, p_estado text default 'no_puede', p_desde date default fn_hoy_lima()) returns uuid language sql as $$
  select fn_disponibilidad_enviar('parcial', p_motivo, p_desde, p_hasta,
    jsonb_build_array(jsonb_build_object('dia_semana', 2, 'desde', '14:30', 'hasta', '20:00', 'estado', p_estado)));
$$;
create function pg_temp.seis_meses(p_desde date) returns date language sql as $$ select (p_desde + interval '6 months')::date $$;

-- ── 1-8 · Qué se acepta al enviar ────────────────────────────────────────────
select pg_temp.soy('13');
select throws_like($$select pg_temp.mandar('otro', fn_hoy_lima() + 30)$$, 'Un límite de horario va por estudios%', '«Otro» ya no es un motivo');
select throws_like($$select pg_temp.mandar('preferencia', fn_hoy_lima() + 30)$$, 'Un límite de horario va por estudios%', '«preferencia» tampoco');
select throws_like($$select pg_temp.mandar('estudios', fn_hoy_lima() + 30, 'prefiere_no')$$, 'Aquí va solo lo que no se puede%', '«prefiero no» no entra');
select throws_like($$select pg_temp.mandar('estudios', fn_hoy_lima() + 30, 'prefiere_trabajar')$$, 'Aquí va solo lo que no se puede%', '«prefiero trabajar» no entra');
select throws_like($$select pg_temp.mandar('estudios', null)$$, 'Falta hasta cuándo%6 meses%', 'sin fecha de fin, no');
select throws_like($$select pg_temp.mandar('estudios', pg_temp.seis_meses(fn_hoy_lima()) + 1)$$, 'Un límite dura 6 meses%', 'un día más de seis meses, no');
select lives_ok($$select pg_temp.mandar('estudios', pg_temp.seis_meses(fn_hoy_lima()))$$, 'seis meses justos, sí');
select lives_ok($$select pg_temp.mandar('estudios', pg_temp.seis_meses(fn_hoy_lima() + 20), 'no_puede', fn_hoy_lima() + 20)$$,
  'los seis meses se cuentan desde que empieza, no desde hoy');

-- ── 9-10 · «Puedo todo» solo para quitar un límite ───────────────────────────
select pg_temp.soy('14');
select throws_like($$select fn_disponibilidad_enviar('total', null, fn_hoy_lima(), null, '[]')$$, 'No tienes ningún límite%', 'sin límites, no hay nada que enviar');
select pg_temp.soy('13');
select throws_like($$select fn_disponibilidad_enviar('total', null, fn_hoy_lima(), null, '[]')$$, 'No tienes ningún límite%', 'uno que todavía espera no cuenta: ese se retira');

-- ── 11-15 · La constancia ────────────────────────────────────────────────────
create temporary table _l as select id from disponibilidades where persona_id = pg_temp.persona('13') and estado = 'enviada';
select pg_temp.soy('11');
select throws_like(format('select fn_disponibilidad_resolver(%L, ''aprobar'')', (select id from _l)), 'Falta decir si viste su constancia%', 'no se aprueba sin decirlo');
select throws_like(format('select fn_disponibilidad_resolver(%L, ''aprobar'', null, false, ''quizas'')', (select id from _l)), 'Falta decir si viste su constancia%', 'ni con otra respuesta');
select lives_ok(format('select fn_disponibilidad_resolver(%L, ''aprobar'', null, false, ''visto'')', (select id from _l)), 'con la constancia vista, sí');
select ok((select sustento = 'visto' and resuelta_por = pg_temp.persona('11') and resuelta_at is not null from disponibilidades where id = (select id from _l)),
  'queda escrito qué dijo, quién y cuándo');
select pg_temp.soy('13');
select lives_ok($$select fn_disponibilidad_enviar('total', null, fn_hoy_lima() + 30, fn_hoy_lima() + 60, '[]')$$, 'con un límite aprobado, sí puede pedir quitarlo');

-- ── 16-18 · Quitar un límite no lleva constancia ni fin ──────────────────────
select is((select vigente_hasta from disponibilidades where persona_id = pg_temp.persona('13') and estado = 'enviada'), null::date, 'quitar los límites no vence');
select pg_temp.soy('11');
select lives_ok(format('select fn_disponibilidad_resolver(%L, ''aprobar'')',
  (select id from disponibilidades where persona_id = pg_temp.persona('13') and estado = 'enviada')), 'y se aprueba sin preguntar por la constancia');
select is((select vigente_hasta from disponibilidades where id = (select id from _l)), fn_hoy_lima() + 29, 'el límite termina el día antes');

-- ── 19-21 · Registrar por alguien ────────────────────────────────────────────
create temporary table _q as select $q$select fn_disponibilidad_registrar(%L, 'parcial', 'salud', fn_hoy_lima(), fn_hoy_lima() + 30,
  '[{"dia_semana":4,"estado":"no_puede"}]', false, null, 'en_persona', null, %L)$q$ as sql;
select throws_like(format((select sql from _q), pg_temp.persona('14'), null), 'Falta decir si viste su constancia%', 'registrar un límite también lo pide');
select lives_ok(format((select sql from _q), pg_temp.persona('14'), 'no_hace_falta'), '«no hace falta» vale, y queda dicho');
select is((select sustento from disponibilidades where persona_id = pg_temp.persona('14') and estado = 'aprobada'), 'no_hace_falta', 'con lo que eligió quien registró');

-- ── 22-25 · Lo guardado antes de la 0656 ─────────────────────────────────────
-- Una sin fin y con una preferencia al lado, como las que esperaban en producción.
set session_replication_role = replica;
insert into disponibilidades (id, persona_id, tipo, motivo, vigente_desde, vigente_hasta, registrada_por)
values ('00000000-0000-0000-0000-0000000540a1', pg_temp.persona('15'), 'parcial', 'estudios', fn_hoy_lima() - 20, null, pg_temp.persona('15')),
       ('00000000-0000-0000-0000-0000000540a2', pg_temp.persona('16'), 'parcial', 'otro', fn_hoy_lima() - 20, null, pg_temp.persona('16')),
       ('00000000-0000-0000-0000-0000000540a3', pg_temp.persona('17'), 'total', null, fn_hoy_lima() - 20, null, pg_temp.persona('17'));
insert into disponibilidad_bloques (disponibilidad_id, dia_semana, desde, hasta, estado)
values ('00000000-0000-0000-0000-0000000540a1', 1, null, null, 'no_puede'),
       ('00000000-0000-0000-0000-0000000540a1', 3, '08:00', '14:00', 'prefiere_trabajar');
set session_replication_role = origin;
select pg_temp.soy('11');
select lives_ok($$select fn_disponibilidad_resolver('00000000-0000-0000-0000-0000000540a1', 'aprobar', null, false, 'visto')$$, 'la que llegó sin fin se aprueba');
select is((select vigente_hasta from disponibilidades where id = '00000000-0000-0000-0000-0000000540a1'), pg_temp.seis_meses(fn_hoy_lima()),
  'y recibe el máximo, contado desde hoy porque ya había empezado');
select is((select string_agg(distinct estado, ',') from fn_disponibilidad_vigente(fn_hoy_lima(), fn_hoy_lima() + 6, '00000000-0000-0000-0000-000000054000')
            where persona_id = pg_temp.persona('15')), 'no_puede', 'su preferencia de antes no sale en el contrato de lectura');
select is((select count(*)::int from disponibilidad_bloques where disponibilidad_id = '00000000-0000-0000-0000-0000000540a1'), 2, 'pero sigue guardada');

-- ── 26-27 · El cierre: la misma orden de la migración ────────────────────────
update disponibilidades set estado = 'cerrada', resuelta_at = now(), respuesta = 'Mándala de nuevo'
 where estado = 'enviada' and (tipo = 'total' or motivo not in ('estudios', 'hijos', 'salud', 'otro_trabajo'));
select is((select string_agg(right(id::text, 2), ',' order by id) from disponibilidades where estado = 'cerrada' and persona_id in (select pg_temp.persona(n) from unnest(array['13', '14', '15', '16', '17']) n)),
  'a2,a3', 'se cierran la de «Otro» y la de «puede todo», y ninguna más');
select throws_ok($$update disponibilidades set respuesta = null where id = '00000000-0000-0000-0000-0000000540a2'$$, '23514', null, 'una cerrada siempre dice por qué');

-- ── 28-31 · El máximo sale de Parámetros, y no hay sobrecargas ───────────────
select is((select clase || ' ' || valor_min || '..' || valor_max || ' ' || valor_defecto || ' ' || array_to_string(roles_cambia, ',') from parametros_catalogo
            where parametro = 'limite_horario_meses' and editable), 'operativo 1..12 6 admin,lider_do', 'DO y administración lo cambian en Parámetros, de 1 a 12 meses');
select set_config('cayla.parametro_motivo', 'Prueba 540', true);
update configuracion set valor = '3'::jsonb where clave = 'limite_horario_meses';
select is(fn_limite_meses_maximo(), 3, 'el máximo es el de Parámetros');
select pg_temp.soy('16');
select throws_like($$select pg_temp.mandar('estudios', fn_hoy_lima() + 100)$$, 'Un límite dura 3 meses%', 'y la puerta lo respeta en el acto');
select is((select string_agg(proname || ' ' || n, ', ' order by proname) from (select proname, count(*) n from pg_proc
            where proname in ('fn_disponibilidad_resolver', 'fn_disponibilidad_registrar') group by 1) x),
  'fn_disponibilidad_registrar 1, fn_disponibilidad_resolver 1', 'una sola versión de cada puerta');

select * from finish();
rollback;
