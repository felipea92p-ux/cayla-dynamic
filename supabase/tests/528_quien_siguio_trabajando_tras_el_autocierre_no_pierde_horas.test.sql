-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- ============================================================================
-- 528_quien_siguio_trabajando_tras_el_autocierre_no_pierde_horas.test.sql
-- ============================================================================
-- LO QUE CUIDA (0644): que un día que el auto-cierre cerró a mitad de turno no le
-- quite ni le regale horas a quien siguió trabajando y marca en el terminal.
--
-- EL CASO (2026-12-22): el horario cargado era el de otra semana, el robot cerró a
-- las 14:09 y la persona siguió. Al pulsar «Sí, volví a entrar» a las 17:50, el
-- sistema le contó 3 h 41 min como ausencia. Y si en vez de eso marcaba un
-- refrigerio, la salida se aceptaba con el día todavía cerrado, el regreso se
-- rechazaba, y el refrigerio no se descontaba.
--
-- CÓMO ESTÁ ARMADA: el laboratorio es el día de AYER, con horario 09:00–14:00, y
-- el robot es el de verdad (`fn_auto_cierre`), no un insert que lo imita. Se le
-- llama también ENTRE marca y marca: en producción corre cada 15 minutos y vuelve
-- a cerrar el día que una marca acaba de abrir, así que un arreglo que solo
-- aguante una pasada no sirve.
--
-- LOS LÍMITES PESAN TANTO COMO EL ARREGLO: una del robot ya REVISADA, una salida
-- REAL, una marca ANTERIOR a la hora del robot y un periodo PAGADO no se tocan.
-- ============================================================================
begin;
select plan(28);

insert into sedes (id, codigo, nombre, activa, tipo)
values ('00000000-0000-0000-0000-000000528000', 'ZZ528', 'Sede de laboratorio', true, 'tienda');

set session_replication_role = replica;
insert into terminales (id, sede_id, nombre_dispositivo, auth_user_id, activo)
values ('00000000-0000-0000-0000-0000005280e1', '00000000-0000-0000-0000-000000528000',
        'Mac mini de laboratorio', '00000000-0000-0000-0000-0000005280ff', true);
set session_replication_role = origin;

insert into personas (id, nombres, apellidos, sede_base_id, pin_hash, fecha_ingreso, tipo_vinculo)
select ('00000000-0000-0000-0000-0000005280' || n)::uuid, 'Lab528-' || n, 'Lab',
       '00000000-0000-0000-0000-000000528000', 'x', '2024-01-01', 'planilla'
  from unnest(array['01','02','03','04','05','06','07','08','11','12']) n;
insert into horarios_asignados (persona_id, vigente_desde, hora_entrada, hora_salida, dias_laborables)
select id, '2024-01-01', '09:00', '14:00', array[0,1,2,3,4,5,6]
  from personas where nombres like 'Lab528-%';

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000005280ff', true);

-- Marcar en el terminal, a una hora de AYER.
create function pg_temp.marcar(p_n text, p_tipo tipo_marca, p_hora time) returns void language sql as $f$
  select fn_registrar_marcaje(('00000000-0000-0000-0000-0000005280' || p_n)::uuid, p_tipo,
         ((fn_hoy_lima() - 1)::timestamp + p_hora) at time zone 'America/Lima',
         gen_random_uuid(), 'terminal', '00000000-0000-0000-0000-0000005280e1',
         '00000000-0000-0000-0000-000000528000',
         case when p_tipo = 'salida_otro' then 'motivo de prueba' end);
$f$;
-- Cuántas salidas del robot tiene, vivas o anuladas.
create function pg_temp.robots(p_n text, p_vivas boolean) returns int language sql as $f$
  select count(*)::int from marcajes
   where persona_id = ('00000000-0000-0000-0000-0000005280' || p_n)::uuid
     and origen = 'auto_cierre' and (anulada_at is null) = p_vivas;
$f$;
create function pg_temp.horas(p_n text) returns numeric language sql as $f$
  select horas_trabajadas from jornadas
   where persona_id = ('00000000-0000-0000-0000-0000005280' || p_n)::uuid and fecha = fn_hoy_lima() - 1;
$f$;
create function pg_temp.estado(p_n text) returns text language sql as $f$
  select estado::text from jornadas
   where persona_id = ('00000000-0000-0000-0000-0000005280' || p_n)::uuid and fecha = fn_hoy_lima() - 1;
$f$;

select pg_temp.marcar(n, 'entrada', '09:00') from unnest(array['01','02','03','04','05','06','07','08']) n;
select pg_temp.marcar('02', 'salida_almuerzo', '13:30');  -- 02 y 06: el robot llega con la pausa abierta
select pg_temp.marcar('06', 'salida_almuerzo', '13:30');
select pg_temp.marcar('04', 'salida_final', '14:05');     -- 04: salida REAL
select fn_auto_cierre();

-- ── 0 · El laboratorio es el que creo ───────────────────────────────────────
select is(pg_temp.estado('01'), 'auto_cerrada_pendiente', 'LAB · el robot cerró el día de 01 a mitad de turno');
select is(pg_temp.horas('01'), 5.00::numeric, 'LAB · con las 5 h del horario cargado, no con las trabajadas');

-- ── 1 · Refrigerio, regreso y salida final, con el robot pasando en medio ───
select lives_ok($$ select pg_temp.marcar('01', 'salida_almuerzo', '17:50') $$, '01 · su salida a refrigerio de las 17:50 entra');
select is(pg_temp.robots('01', true), 0, '01 · y retira la salida que había supuesto el robot');
select is(pg_temp.robots('01', false), 1, '01 · anulada, no borrada');
select is(pg_temp.estado('01'), 'en_pausa', '01 · el día deja de estar cerrado: está en refrigerio');
select is(
  (select valor_nuevo from correcciones_auditoria
    where persona_id = '00000000-0000-0000-0000-000000528001' and campo_modificado = 'auto_cierre_reemplazado'),
  'salida_almuerzo @ ' || (((fn_hoy_lima() - 1)::timestamp + time '17:50') at time zone 'America/Lima')::text,
  '01 · la auditoría dice QUÉ marca la retiró: no la hace pasar por una salida final');

select fn_auto_cierre();
select is(pg_temp.robots('01', true), 1, 'LAB · en producción el robot vuelve a cerrar a los 15 minutos');
select lives_ok($$ select pg_temp.marcar('01', 'retorno_almuerzo', '18:50') $$, '01 · y aun así su regreso se acepta');
select fn_auto_cierre();
select lives_ok($$ select pg_temp.marcar('01', 'salida_final', '21:00') $$, '01 · y su salida final también');
select is(pg_temp.horas('01'), 11.00::numeric, '01 · cobra 11 h: de 09:00 a 21:00 menos su hora de refrigerio');
select is(pg_temp.estado('01'), 'cerrada', '01 · y el día queda cerrado por su marca, no por el robot');

-- ── 2 · El robot cerró DURANTE el refrigerio ────────────────────────────────
select lives_ok($$ select pg_temp.marcar('02', 'retorno_almuerzo', '14:30') $$, '02 · vuelve de su refrigerio aunque el robot cerrara en medio');
select pg_temp.marcar('02', 'salida_final', '18:00');
select is(pg_temp.horas('02'), 8.00::numeric, '02 · cobra 8 h: de 09:00 a 18:00 menos su hora de refrigerio');

-- ── 3 · Los límites ─────────────────────────────────────────────────────────
update marcajes set estado_revision = 'revisada'
 where persona_id = '00000000-0000-0000-0000-000000528003' and origen = 'auto_cierre';
select pg_temp.marcar('03', 'salida_almuerzo', '17:50');
select is(pg_temp.robots('03', true), 1, 'REVISADA · lo que una persona confirmó no lo retira una marca del terminal');

select pg_temp.marcar('04', 'salida_almuerzo', '17:50');
select is(
  (select count(*)::int from marcajes where persona_id = '00000000-0000-0000-0000-000000528004'
      and tipo = 'salida_final' and anulada_at is null),
  1, 'REAL · una salida que marcó una persona no se toca');

select pg_temp.marcar('05', 'salida_almuerzo', '13:00');
select is(pg_temp.robots('05', true), 1,
  'ATRASADA · una marca de ANTES de la hora del robot (cola offline) no dice que siguiera después');

select throws_like($$ select pg_temp.marcar('06', 'salida_tramite', '17:50') $$, '%se esperaba retorno_almuerzo%',
  'SECUENCIA · con el refrigerio abierto, salir otra vez se rechaza');
select is(pg_temp.robots('06', true), 1, 'SECUENCIA · y el rechazo no deja la salida del robot retirada');

select pg_temp.marcar('07', 'salida_final', '21:00');
select is(pg_temp.horas('07'), 12.00::numeric, 'FINAL · irse sin refrigerio sigue como antes: su hora reemplaza a la del robot');

-- El periodo pagado va al final: tapa el día para todos.
insert into periodos_planilla (id, fecha_ini, fecha_fin, estado)
values ('00000000-0000-0000-0000-0000005280aa', fn_hoy_lima() - 25, fn_hoy_lima() - 1, 'pagado');
select pg_temp.marcar('08', 'salida_almuerzo', '17:50');
select is(pg_temp.robots('08', true), 1, 'PAGADO · en un periodo pagado no se retira nada solo');

-- ── 4 · «Sí, volví a entrar» sobre una salida del robot ─────────────────────
-- Esta función trabaja sobre HOY, así que el laboratorio también. Las horas van
-- pegadas a la medianoche para que «ahora» caiga siempre después.
insert into marcajes (client_uuid, persona_id, sede_id, tipo, timestamp_marca, origen, estado_revision)
select gen_random_uuid(), p, '00000000-0000-0000-0000-000000528000', t,
       (fn_hoy_lima()::timestamp + h) at time zone 'America/Lima', o::origen_marca, r::estado_revision
  from (values
    ('00000000-0000-0000-0000-000000528011'::uuid, 'entrada'::tipo_marca, time '00:00:01', 'terminal', 'normal'),
    ('00000000-0000-0000-0000-000000528011', 'salida_final', time '00:00:02', 'auto_cierre', 'pendiente_revision'),
    ('00000000-0000-0000-0000-000000528012', 'entrada', time '00:00:01', 'terminal', 'normal'),
    ('00000000-0000-0000-0000-000000528012', 'salida_final', time '00:00:02', 'auto_cierre', 'revisada')
  ) v(p, t, h, o, r);

select is(fn_reabrir_dia('00000000-0000-0000-0000-000000528011', 'Seguiré laborando')->>'ok', 'true',
  'REABRIR · se puede reabrir un día que cerró el robot');
select is(
  (select count(*)::int from marcajes where persona_id = '00000000-0000-0000-0000-000000528011'
      and tipo in ('salida_otro', 'retorno_otro')),
  0, 'REABRIR · y NO se inventa una ausencia desde la hora que supuso el robot');
select is(pg_temp.robots('11', true), 0, 'REABRIR · la salida del robot queda retirada');
select is(
  (select estado::text from jornadas where persona_id = '00000000-0000-0000-0000-000000528011' and fecha = fn_hoy_lima()),
  'abierta', 'REABRIR · y el día, abierto');
select is(
  (select motivo from correcciones_auditoria where persona_id = '00000000-0000-0000-0000-000000528011'
      and campo_modificado = 'dia_reabierto_desde_terminal'),
  'Seguiré laborando', 'REABRIR · con su rastro y el motivo que eligió la persona');

select fn_reabrir_dia('00000000-0000-0000-0000-000000528012', 'Seguiré laborando');
select is(
  (select count(*)::int from marcajes where persona_id = '00000000-0000-0000-0000-000000528012'
      and tipo in ('salida_otro', 'retorno_otro') and anulada_at is null),
  2, 'REABRIR · si DO ya la había revisado, esa hora es buena: el rato de afuera se descuenta como siempre');

-- ── 5 · Una sola de cada: una sobrecarga deja el terminal sin poder marcar ──
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('fn_registrar_marcaje', 'fn_reabrir_dia')),
  2, 'CATÁLOGO · una sola fn_registrar_marcaje y una sola fn_reabrir_dia');

select * from finish();
rollback;
