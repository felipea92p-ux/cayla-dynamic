-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 532_aprobar_no_borra_lo_de_otros_meses.test.sql
-- ============================================================================
-- La 0648. El caso que la motivó: con la del mes que viene ya aprobada, un
-- cambio solo para lo que queda de este mes no puede borrarla. Y lo de siempre
-- sigue: la que se cruza sí se reemplaza, la que rige se corta el día antes, y
-- una vencida no se aprueba (ni corta nada al intentarlo). Desde la 0656 todo
-- límite lleva fecha de fin y quien aprueba dice si vio la constancia.
-- ============================================================================
begin;
select plan(14);

insert into sedes (id, codigo, nombre, activa, tipo)
values ('00000000-0000-0000-0000-000000053200', 'ZZAPR', 'Sede de laboratorio', true, 'tienda');

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado)
values
  ('00000000-0000-0000-0000-000000053211', 'AprLider', 'Lab', '00000000-0000-0000-0000-000000053200', 'supervisor_sede', 'x',
   '00000000-0000-0000-0000-0000000532a1', '2024-01-01', 'activo'),
  ('00000000-0000-0000-0000-000000053213', 'AprX', 'Lab', '00000000-0000-0000-0000-000000053200', 'integrante', 'x',
   '00000000-0000-0000-0000-0000000532a3', '2024-01-01', 'activo'),
  ('00000000-0000-0000-0000-000000053214', 'AprY', 'Lab', '00000000-0000-0000-0000-000000053200', 'integrante', 'x',
   '00000000-0000-0000-0000-0000000532a4', '2024-01-01', 'activo');
set session_replication_role = origin;

create temporary table _ids (clave text primary key, id uuid);

-- Lo que hacen las dos: ella la manda, su líder la aprueba.
create function pg_temp.mandar(p_clave text, p_sub text, p_desde int, p_hasta int, p_dia int) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_sub, true);
  insert into _ids select p_clave, fn_disponibilidad_enviar('parcial', 'estudios', fn_hoy_lima() + p_desde, fn_hoy_lima() + p_hasta,
    jsonb_build_array(jsonb_build_object('dia_semana', p_dia, 'estado', 'no_puede')));
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000532a1', true);
end;
$$;
create function pg_temp.estado(p_clave text) returns text language sql as $$
  select d.estado || ' ' || (d.vigente_desde - fn_hoy_lima()) || '..' || coalesce((d.vigente_hasta - fn_hoy_lima())::text, 'sin fin')
    from disponibilidades d join _ids i on i.id = d.id where i.clave = p_clave;
$$;

-- ── 1-6 · Tres seguidas: la que rige, la del mes que viene y un cambio en medio ─
select pg_temp.mandar('rige', '00000000-0000-0000-0000-0000000532a3', 0, 150, 1);
select fn_disponibilidad_resolver((select id from _ids where clave = 'rige'), 'aprobar', null, false, 'visto');
select pg_temp.mandar('proxima', '00000000-0000-0000-0000-0000000532a3', 30, 180, 2);
select fn_disponibilidad_resolver((select id from _ids where clave = 'proxima'), 'aprobar', null, false, 'visto');
select is(pg_temp.estado('rige'), 'aprobada 0..29', 'la que rige se corta el día antes de la que viene, como siempre');

select pg_temp.mandar('temporal', '00000000-0000-0000-0000-0000000532a3', 5, 29, 3);
select lives_ok(format('select fn_disponibilidad_resolver(%L, ''aprobar'', null, false, ''visto'')', (select id from _ids where clave = 'temporal')),
  'un cambio solo para lo que queda del mes se aprueba');
select is(pg_temp.estado('proxima'), 'aprobada 30..180', 'y la del mes que viene sigue aprobada, sin tocarle nada');
select is(pg_temp.estado('rige'), 'aprobada 0..4', 'la que regía se corta el día antes del cambio');
select is((select count(*)::int from fn_disponibilidad_vigente(fn_hoy_lima() + 30, fn_hoy_lima() + 36, '00000000-0000-0000-0000-000000053200')
            where extract(dow from fecha) = 2 and estado = 'no_puede'),
  1, 'la sugerencia de turnos sigue leyendo su martes del mes que viene');
select is((select count(*)::int from fn_disponibilidad_vigente(fn_hoy_lima() + 7, fn_hoy_lima() + 13, '00000000-0000-0000-0000-000000053200')
            where estado = 'no_puede'),
  1, 'y en medio vale solo el cambio');

-- ── 7-9 · Lo que sí se cruza se reemplaza ────────────────────────────────────
select pg_temp.mandar('toca', '00000000-0000-0000-0000-0000000532a3', 10, 30, 4);
select fn_disponibilidad_resolver((select id from _ids where clave = 'toca'), 'aprobar', null, false, 'visto');
select is(pg_temp.estado('proxima'), 'reemplazada 30..180', 'si termina el mismo día en que empieza la otra, se cruzan: la reemplaza');
select is(pg_temp.estado('temporal'), 'aprobada 5..9', 'y corta la que venía de antes');
select pg_temp.mandar('larga', '00000000-0000-0000-0000-0000000532a3', 0, 170, 5);
select fn_disponibilidad_resolver((select id from _ids where clave = 'larga'), 'aprobar', null, false, 'visto');
select is((select string_agg(clave, ',' order by clave) from _ids i join disponibilidades d on d.id = i.id where d.estado = 'aprobada'),
  'larga', 'una que empieza hoy y las cubre las reemplaza a todas');

-- ── 10-14 · Una vencida ──────────────────────────────────────────────────────
select pg_temp.mandar('y_rige', '00000000-0000-0000-0000-0000000532a4', 0, 150, 1);
select fn_disponibilidad_resolver((select id from _ids where clave = 'y_rige'), 'aprobar', null, false, 'visto');
select pg_temp.mandar('y_vencida', '00000000-0000-0000-0000-0000000532a4', 0, 3, 2);
-- Pasó el tiempo sin que nadie respondiera.
update disponibilidades set vigente_desde = fn_hoy_lima() - 40 where id = (select id from _ids where clave = 'y_rige');
update disponibilidades set vigente_desde = fn_hoy_lima() - 20, vigente_hasta = fn_hoy_lima() - 1 where id = (select id from _ids where clave = 'y_vencida');
select throws_like(format('select fn_disponibilidad_resolver(%L, ''aprobar'', null, false, ''visto'')', (select id from _ids where clave = 'y_vencida')),
  '%ya venció%', 'una que ya venció no se aprueba, y dice qué hacer');
select is(pg_temp.estado('y_rige'), 'aprobada -40..150', 'y la que rige no se corta');
select lives_ok(format('select fn_disponibilidad_resolver(%L, ''conversar'', ''Mándame la de ahora, por favor'')', (select id from _ids where clave = 'y_vencida')),
  'pero sí se le puede contestar que mande otra');

select pg_temp.mandar('y_hoy', '00000000-0000-0000-0000-0000000532a4', 0, 3, 2);
update disponibilidades set vigente_desde = fn_hoy_lima() - 5, vigente_hasta = fn_hoy_lima() where id = (select id from _ids where clave = 'y_hoy');
select lives_ok(format('select fn_disponibilidad_resolver(%L, ''aprobar'', null, false, ''visto'')', (select id from _ids where clave = 'y_hoy')),
  'la que termina hoy todavía se aprueba: hoy cuenta');
select is(pg_temp.estado('y_rige'), 'aprobada -40..-6', 'y ahí sí se corta la que regía');

select * from finish();
rollback;
