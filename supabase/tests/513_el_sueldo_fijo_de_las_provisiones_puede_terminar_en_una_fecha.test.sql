-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local.
-- ============================================================================
-- 513 · la 0628: `provision_fija_hasta`
-- ============================================================================
-- Tres gemelas idénticas —mismo ingreso, mismo sueldo (con un aumento en
-- septiembre), mismas marcas desde el 01-jul, mismos descansos médicos, mismas
-- vacaciones, feriados trabajados— que solo difieren en una cosa:
--   Fija  → sueldo_fijo = true
--   Fecha → sueldo_fijo = false, provision_fija_hasta = 2026-10-28
--   Horas → sueldo_fijo = false, sin fecha
-- La promesa: hasta la fecha, Fecha devenga EXACTAMENTE como Fija (todas las
-- claves); desde el día siguiente, suma lo mismo que Horas.
-- ============================================================================
begin;
select plan(6);
insert into sedes (id, codigo, nombre, activa)
values ('00000000-0000-0000-0000-000000628000', 'ZZ628', 'Sede 628', true);
set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso)
values ('00000000-0000-0000-0000-0000006280ad', 'Admin', 'B628', '00000000-0000-0000-0000-000000628000',
        'admin', 'x', '00000000-0000-0000-0000-0000006280a9', '2020-01-01');
set session_replication_role = origin;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000006280a9","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000006280a9', true);

-- Tres gemelas por par (con y sin hijos): Fija, Fecha, Horas.
insert into personas (id, nombres, apellidos, sede_base_id, pin_hash, fecha_ingreso, sueldo_fijo, tipo_vinculo, con_hijos)
values
 ('00000000-0000-0000-0000-00000062800a','Fija' ,'B628','00000000-0000-0000-0000-000000628000','x','2024-03-15',true ,'planilla',false),
 ('00000000-0000-0000-0000-00000062800b','Fecha','B628','00000000-0000-0000-0000-000000628000','x','2024-03-15',false,'planilla',false),
 ('00000000-0000-0000-0000-00000062800c','Horas','B628','00000000-0000-0000-0000-000000628000','x','2024-03-15',false,'planilla',false),
 ('00000000-0000-0000-0000-00000062801a','FijaH' ,'B628','00000000-0000-0000-0000-000000628000','x','2025-02-03',true ,'planilla',true),
 ('00000000-0000-0000-0000-00000062801b','FechaH','B628','00000000-0000-0000-0000-000000628000','x','2025-02-03',false,'planilla',true),
 ('00000000-0000-0000-0000-00000062801c','HorasH','B628','00000000-0000-0000-0000-000000628000','x','2025-02-03',false,'planilla',true);

update personas set provision_fija_hasta = '2026-10-28'
 where id in ('00000000-0000-0000-0000-00000062800b','00000000-0000-0000-0000-00000062801b');

insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, dias_laborables)
select id, fecha_ingreso, '09:00', '18:00', array[1,2,3,4,5] from personas where apellidos='B628' and nombres<>'Admin';
insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde, vigente_hasta)
select id, 'colibri', 1500.00, fecha_ingreso, '2026-08-31' from personas where apellidos='B628' and nombres<>'Admin';
-- Un aumento a mitad de camino, para que el sueldo por día importe.
insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
select id, 'colibri', 1650.00, '2026-09-01' from personas where apellidos='B628' and nombres<>'Admin';

-- Marcas solo desde el 01-jul-2026 (antes: nada, como quien no marcaba), con horas
-- que varían por día, incluido un sábado de vez en cuando.
insert into jornadas (persona_id, fecha, sede_id, horas_trabajadas, estado)
select p.id, d::date, p.sede_base_id,
       case when extract(dow from d) = 6 then 4.0 else 6.0 + (extract(day from d)::int % 3) * 0.75 end,
       'cerrada'
from personas p
cross join lateral generate_series('2026-07-01'::timestamp, '2026-11-30'::timestamp, interval '1 day') d
where p.apellidos='B628' and p.nombres<>'Admin'
  and (extract(dow from d)::int between 1 and 5 or extract(day from d)::int % 7 = 0);

-- Un descanso médico ANTES de la fecha y otro DESPUÉS (quitando sus jornadas).
delete from jornadas where persona_id in (select id from personas where apellidos='B628')
  and (fecha between '2026-09-14' and '2026-09-18' or fecha between '2026-11-09' and '2026-11-11');
insert into ausencias (persona_id, tipo, fecha_inicio, fecha_fin, registrada_por, aprobada_por, aprobada_at)
select id, 'descanso_medico'::text, date '2026-09-14', date '2026-09-18', '00000000-0000-0000-0000-0000006280ad'::uuid, '00000000-0000-0000-0000-0000006280ad'::uuid, now()
from personas where apellidos='B628' and nombres<>'Admin'
union all
select id, 'descanso_medico'::text, date '2026-11-09', date '2026-11-11', '00000000-0000-0000-0000-0000006280ad'::uuid, '00000000-0000-0000-0000-0000006280ad'::uuid, now()
from personas where apellidos='B628' and nombres<>'Admin';

-- Vacaciones tomadas en agosto (antes de la fecha).
insert into vacaciones (persona_id, fecha_inicio, fecha_fin, creado_por)
select id, date '2026-08-10', date '2026-08-14', '00000000-0000-0000-0000-0000006280ad'::uuid from personas where apellidos='B628' and nombres<>'Admin';

create temp table f513 as
select d.f, p.nombres, e as fila
from (values ('2026-10-28'::date), ('2026-11-30')) d(f)
cross join lateral jsonb_array_elements(fn_provisiones(d.f) -> 'personas') e
join personas p on p.id = (e->>'persona_id')::uuid and p.apellidos = 'B628';

select is(
  (select fila - 'persona_id' - 'nombre' from f513 where f = '2026-10-28' and nombres = 'Fecha'),
  (select fila - 'persona_id' - 'nombre' from f513 where f = '2026-10-28' and nombres = 'Fija'),
  'Al 28-oct, quien tiene fecha devenga exactamente como sueldo fijo (todas las claves)');

select is(
  (select fila - 'persona_id' - 'nombre' from f513 where f = '2026-10-28' and nombres = 'FechaH'),
  (select fila - 'persona_id' - 'nombre' from f513 where f = '2026-10-28' and nombres = 'FijaH'),
  'Lo mismo con asignación familiar');

select ok(
  abs( (select (fila->>'grati_s2')::numeric from f513 where f='2026-11-30' and nombres='Fecha')
     - ( (select (fila->>'grati_s2')::numeric from f513 where f='2026-10-28' and nombres='Fija')
       + (select (fila->>'grati_s2')::numeric from f513 where f='2026-11-30' and nombres='Horas')
       - (select (fila->>'grati_s2')::numeric from f513 where f='2026-10-28' and nombres='Horas') ) ) <= 0.02,
  'Desde el día siguiente la gratificación suma lo mismo que por horas');

select ok(
  (select (fila->>'grati_s2')::numeric from f513 where f='2026-11-30' and nombres='Fecha')
  < (select (fila->>'grati_s2')::numeric from f513 where f='2026-11-30' and nombres='Fija'),
  'Y no es sueldo fijo: después de la fecha devenga menos que la gemela fija (marca menos que la jornada completa)');

select throws_ok(
  $$update personas set sueldo_fijo = true where nombres = 'Fecha' and apellidos = 'B628'$$,
  '23514', null,
  'Fecha y sueldo fijo a la vez es un estado imposible (CHECK)');

select is(
  (select (e->>'factor')::numeric from jsonb_array_elements(fn_vacaciones_resumen('2026-10-28')) e
    where e->>'persona_id' = '00000000-0000-0000-0000-00000062800b'),
  1.0::numeric,
  'El estimado de vacaciones cuenta el tramo hasta la fecha como jornada completa');

select * from finish();
rollback;
