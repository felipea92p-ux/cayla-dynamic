-- Una semana de tienda inventada para Horarios: turnos de mañana, largos y de tarde, con su meta y sus almuerzos,
-- en Tienda TRU, para la semana en curso y las dos siguientes.
--
-- Por qué hace falta: la base local trae a todo el equipo con el mismo horario (10:00 a 18:30) y sin metas. Con eso
-- el mapa de Horarios sale todo «sin meta» y de un solo color: no se puede ver si el diseño dice lo que tiene que decir.
--
-- Escribe directo en las tablas, no por las funciones: las funciones no dejan planificar días que ya pasaron, y la
-- semana en curso tiene días pasados. Solo toca Tienda TRU. Se puede repetir.
--   (source scripts/local/comun.sh && psql -f scripts/local/datos-horarios.sql)
begin;

create temporary table _quien on commit drop as
select p.id, split_part(p.nombres, ' ', 1) as nombre from personas p join sedes s on s.id = p.sede_base_id
 where s.codigo = 'TRU' and p.estado = 'activo' and split_part(p.nombres, ' ', 1) in ('Luz','Ana','Rosa','Elena','Marta','María','Camila');
create temporary table _admin on commit drop as select id from personas where rol = 'admin' and estado = 'activo' order by id limit 1;
update personas set es_encargada_piso = true where id = (select id from _quien where nombre = 'Rosa');

-- entrada–salida–almuerzo de lunes a domingo; «-» = descanso.
create temporary table _plan (nombre text, dias text[]) on commit drop;
insert into _plan values
 ('Luz',    '{07:45 20:45 12:00,07:45 14:15,-,07:45 14:15,07:45 14:15,07:45 16:30 12:00,07:45 18:45 13:00}'),
 ('Rosa',   '{-,14:00 20:45,14:00 20:45,14:00 20:45,14:00 20:45,14:00 20:45,12:45 18:45}'),
 ('Ana',    '{07:45 14:15,07:45 14:15,07:45 14:15,07:45 14:15,-,07:45 19:45 13:00,07:45 14:15}'),
 ('Elena',  '{12:45 20:45,-,07:45 20:45 13:00,12:45 20:45,07:45 16:30 12:00,12:45 20:45,07:45 14:15}'),
 ('Marta',  '{07:45 14:15,07:45 16:30 12:00,07:45 16:30 12:00,-,07:45 14:15,10:00 20:45 14:00,08:15 18:45 14:00}'),
 ('María',  '{14:15 20:45,10:00 20:45 13:00,-,10:00 20:45 14:00,14:15 20:45,07:45 20:45 13:00,13:15 18:45}'),
 ('Camila', '{14:00 20:45,14:00 20:45,12:45 20:45,07:45 14:15,14:00 20:45,-,-}');

-- El horario base trae el refrigerio de los días largos: de ahí sale cuánto dura el almuerzo.
update horarios_asignados h
   set horario_por_dia = x.dias, almuerzo_min_minutos = 0
  from (select q.id, jsonb_object_agg((d.i % 7)::text,
               case when split_part(d.t, ' ', 3) <> '' then jsonb_build_object('e', split_part(d.t,' ',1), 's', split_part(d.t,' ',2), 'r', 60)
                    else jsonb_build_object('e', split_part(d.t,' ',1), 's', split_part(d.t,' ',2)) end) filter (where d.t <> '-') as dias
          from _quien q join _plan p using (nombre), unnest(p.dias) with ordinality d(t, i) group by q.id) x
 where h.persona_id = x.id and h.vigente_hasta is null;

create temporary table _dias on commit drop as
select q.id as persona_id, date_trunc('week', fn_hoy_lima())::date + (s.n * 7 + d.i - 1)::int as fecha, d.t
  from _quien q join _plan p using (nombre), unnest(p.dias) with ordinality d(t, i), generate_series(0, 2) s(n);

delete from turnos t using _dias d where t.persona_id = d.persona_id and t.fecha = d.fecha;
insert into turnos (persona_id, fecha, hora_entrada, hora_salida, es_descanso, creado_por)
select persona_id, fecha, case when t = '-' then time '00:00' else split_part(t,' ',1)::time end,
       case when t <> '-' then split_part(t,' ',2)::time end, t = '-', (select id from _admin) from _dias;

delete from almuerzos_planificados a using _dias d where a.persona_id = d.persona_id and a.fecha = d.fecha;
insert into almuerzos_planificados (persona_id, fecha, desde, creado_por)
select persona_id, fecha, split_part(t,' ',3)::time, (select id from _admin) from _dias where split_part(t,' ',3) <> '';

-- La meta predeterminada: tres rangos por día, más gente el sábado.
delete from metas_cobertura_rangos where periodo_id in (select m.id from metas_cobertura_periodos m join sedes s on s.id = m.sede_id where s.codigo = 'TRU' and m.es_predeterminada);
delete from metas_cobertura_periodos m using sedes s where s.id = m.sede_id and s.codigo = 'TRU' and m.es_predeterminada;
with p as (insert into metas_cobertura_periodos (sede_id, nombre, es_predeterminada) select id, 'Predeterminada', true from sedes where codigo = 'TRU' returning id)
insert into metas_cobertura_rangos (periodo_id, dia_semana, desde_min, hasta_min, personal, lideres)
select p.id, d.dia, r.desde, r.hasta, r.n + (case when d.dia = 6 then 1 else 0 end), 1
  from p, generate_series(0, 6) d(dia), (values (465, 720, 2), (720, 900, 3), (900, 1245, 3)) r(desde, hasta, n);

-- Límites de horario (0656): uno aprobado, uno por aprobar y un día que no le calza a alguien. Y tres cambios para el Historial.
delete from disponibilidad_bloques where disponibilidad_id in (select id from disponibilidades where nota = 'dato de prueba');
delete from disponibilidades where nota = 'dato de prueba';
with d as (
  insert into disponibilidades (persona_id, tipo, motivo, nota, vigente_desde, vigente_hasta, estado, registrada_por, resuelta_por, resuelta_at, sustento)
  select q.id, 'parcial', 'estudios', 'dato de prueba', fn_hoy_lima(), fn_hoy_lima() + 120, v.estado, q.id,
         case when v.estado = 'aprobada' then (select id from _admin) end, case when v.estado = 'aprobada' then now() end,
         case when v.estado = 'aprobada' then 'visto' end
    from (values ('Camila', 'aprobada'), ('Elena', 'enviada')) v(nombre, estado) join _quien q using (nombre)
  returning id, estado)
insert into disponibilidad_bloques (disponibilidad_id, dia_semana, desde, hasta, estado)
select d.id, b.dia, b.desde::time, b.hasta::time, b.estado
  from d join (values ('aprobada', 1, '16:30', '21:00', 'no_puede'), ('aprobada', 3, '16:30', '21:00', 'no_puede'), ('aprobada', 0, null, null, 'no_puede'),
                      ('enviada', 2, '08:00', '14:00', 'no_puede'), ('enviada', 4, '08:00', '14:00', 'no_puede')) b(estado_d, dia, desde, hasta, estado)
    on b.estado_d = d.estado;
delete from turno_pedidos where comentario = 'Tengo un examen en el instituto (dato de prueba)';
insert into turno_pedidos (persona_id, fecha, motivo, propuesta, comentario)
select id, date_trunc('week', fn_hoy_lima())::date + 10, 'estudios', 'tarde', 'Tengo un examen en el instituto (dato de prueba)' from _quien where nombre = 'Ana'
on conflict do nothing;

commit;
select count(*) as turnos_puestos from turnos t join personas p on p.id = t.persona_id join sedes s on s.id = p.sede_base_id
 where s.codigo = 'TRU' and t.fecha >= date_trunc('week', fn_hoy_lima())::date;
