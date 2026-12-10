-- 517 · El acceso se puede reenviar cada diez minutos (migración 0632)
--
-- Lo que se protege: que el botón «Reenviar» de Cuentas se pueda usar las veces
-- que haga falta, y que entre un correo de acceso y el siguiente a la misma
-- persona en el mismo buzón pasen al menos 10 minutos. La ruta reserva la fila
-- ANTES de mandar el correo, así que si la base deja pasar una reserva antes de
-- tiempo, sale el correo y rompe el enlace del anterior. Por eso estas
-- aserciones miran la base y no la ruta.
--
-- El tiempo se simula moviendo `creada_at` hacia atrás: dentro de una prueba
-- `now()` no avanza, y esperar diez minutos de verdad no es una prueba.
--
-- Lo que esta prueba NO puede ver: dos pedidos simultáneos. Eso lo cubre el
-- candado consultivo del trigger y se comprobó a mano con dos sesiones al
-- escribir la 0632 (ver su encabezado).
--
-- Control: sin la 0632, la aserción «el segundo, pasados 10 minutos» falla con
-- 23505 — el índice viejo de la 0572 frenaba ese envío para siempre.

begin;
select plan(14);

insert into sedes (id, codigo, nombre, activa)
values ('00000000-0000-0000-0000-000000005171', 'ZZREE', 'Sede de laboratorio', true);

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id) values
  ('00000000-0000-0000-0000-000000005172', 'ReeAdmin', 'Lab', '00000000-0000-0000-0000-000000005171', 'admin', 'x', '00000000-0000-0000-0000-000000005182'),
  ('00000000-0000-0000-0000-000000005173', 'ReeConCuenta', 'Lab', '00000000-0000-0000-0000-000000005171', 'integrante', 'x', '00000000-0000-0000-0000-000000005183'),
  ('00000000-0000-0000-0000-000000005174', 'ReeNueva', 'Lab', '00000000-0000-0000-0000-000000005171', 'integrante', 'x', null);
set session_replication_role = origin;

-- Mueve hacia atrás todos los envíos de la persona a ese correo, como si
-- hubieran pasado esos minutos.
create or replace function pg_temp.pasan(p_persona uuid, p_correo text, p_min int) returns void
language sql as $$
  update invitaciones_cuenta set creada_at = creada_at - make_interval(mins => p_min),
                                 resuelta_at = resuelta_at - make_interval(mins => p_min)
   where persona_id = p_persona and correo = p_correo;
$$;

-- ── EL ÍNDICE VIEJO SE FUE Y EL TRIGGER ESTÁ ────────────────────────────────
select is((select count(*)::int from pg_indexes
            where tablename = 'invitaciones_cuenta' and indexname = 'invitaciones_cuenta_una_manual_por_correo'), 0,
  'ESQUEMA · ya no está el «uno manual por correo» de la 0572');
select is((select count(*)::int from pg_trigger
            where tgname = 'invitaciones_cuenta_espera_manual' and not tgisinternal), 1,
  'ESQUEMA · el freno de los 10 minutos está puesto');

-- ── LA MANUAL: SIN TOPE, CON ESPERA ─────────────────────────────────────────
select lives_ok($$ insert into invitaciones_cuenta (persona_id, correo, origen, tipo, enviada_por)
                   values ('00000000-0000-0000-0000-000000005173', 'concuenta@lab.pe', 'manual', 'recuperacion', '00000000-0000-0000-0000-000000005172') $$,
  'MANUAL · el primer reenvío se reserva');
select throws_ok($$ insert into invitaciones_cuenta (persona_id, correo, origen, tipo, enviada_por)
                    values ('00000000-0000-0000-0000-000000005173', 'concuenta@lab.pe', 'manual', 'invitacion', '00000000-0000-0000-0000-000000005172') $$,
  '23505', null, 'MANUAL · otro al mismo correo en el acto choca (doble clic), sea invitación o recuperar acceso');

select pg_temp.pasan('00000000-0000-0000-0000-000000005173', 'concuenta@lab.pe', 9);
select throws_ok($$ insert into invitaciones_cuenta (persona_id, correo, origen, tipo, enviada_por)
                    values ('00000000-0000-0000-0000-000000005173', 'concuenta@lab.pe', 'manual', 'recuperacion', '00000000-0000-0000-0000-000000005172') $$,
  '23505', null, 'MANUAL · a los 9 minutos todavía no');

select pg_temp.pasan('00000000-0000-0000-0000-000000005173', 'concuenta@lab.pe', 1);
select lives_ok($$ insert into invitaciones_cuenta (persona_id, correo, origen, tipo, enviada_por)
                   values ('00000000-0000-0000-0000-000000005173', 'concuenta@lab.pe', 'manual', 'recuperacion', '00000000-0000-0000-0000-000000005172') $$,
  'MANUAL · el segundo, pasados 10 minutos, sí sale (antes de la 0632 era «nunca más»)');

select pg_temp.pasan('00000000-0000-0000-0000-000000005173', 'concuenta@lab.pe', 10);
select lives_ok($$ insert into invitaciones_cuenta (persona_id, correo, origen, tipo, enviada_por)
                   values ('00000000-0000-0000-0000-000000005173', 'concuenta@lab.pe', 'manual', 'recuperacion', '00000000-0000-0000-0000-000000005172') $$,
  'MANUAL · y el tercero: no hay tope de cantidad');
select is((select count(*)::int from invitaciones_cuenta
            where persona_id = '00000000-0000-0000-0000-000000005173' and correo = 'concuenta@lab.pe' and estado <> 'fallida'), 3,
  'MANUAL · quedan los tres anotados: cada envío es parte de la prueba de que se le mandó el acceso');

-- Un envío que falló no llegó: no hace esperar al siguiente.
update invitaciones_cuenta set estado = 'fallida', detalle = 'tope de correos', resuelta_at = now()
 where persona_id = '00000000-0000-0000-0000-000000005173' and estado = 'reservada' and creada_at = now();
select lives_ok($$ insert into invitaciones_cuenta (persona_id, correo, origen, tipo, enviada_por)
                   values ('00000000-0000-0000-0000-000000005173', 'concuenta@lab.pe', 'manual', 'recuperacion', '00000000-0000-0000-0000-000000005172') $$,
  'FALLIDO · si el último falló, se puede reintentar en el acto');

-- Corregir un correo mal escrito no espera: es otro buzón.
select lives_ok($$ insert into invitaciones_cuenta (persona_id, correo, origen, tipo, enviada_por)
                   values ('00000000-0000-0000-0000-000000005173', 'corregido@lab.pe', 'manual', 'recuperacion', '00000000-0000-0000-0000-000000005172') $$,
  'OTRO CORREO · al correo corregido sale en el acto');

-- Una reserva colgada más vieja que la espera ya no tiene correo en camino.
select pg_temp.pasan('00000000-0000-0000-0000-000000005173', 'corregido@lab.pe', 11);
select lives_ok($$ insert into invitaciones_cuenta (persona_id, correo, origen, tipo, enviada_por)
                   values ('00000000-0000-0000-0000-000000005173', 'corregido@lab.pe', 'manual', 'recuperacion', '00000000-0000-0000-0000-000000005172') $$,
  'COLGADA · una reserva que nunca se cerró no frena para siempre');

-- ── LA AUTOMÁTICA CUENTA COMO «EL CORREO ANTERIOR» ──────────────────────────
select lives_ok($$ insert into invitaciones_cuenta (persona_id, correo, origen, tipo)
                   values ('00000000-0000-0000-0000-000000005174', 'nueva@lab.pe', 'automatica', 'invitacion') $$,
  'AUTOMÁTICA · sale, como siempre');
select throws_ok($$ insert into invitaciones_cuenta (persona_id, correo, origen, tipo, enviada_por)
                    values ('00000000-0000-0000-0000-000000005174', 'nueva@lab.pe', 'manual', 'invitacion', '00000000-0000-0000-0000-000000005172') $$,
  '23505', null, 'AUTOMÁTICA · un «Invitar» en el acto espera: rompería el enlace que acaba de llegar');
select pg_temp.pasan('00000000-0000-0000-0000-000000005174', 'nueva@lab.pe', 10);
select throws_ok($$ insert into invitaciones_cuenta (persona_id, correo, origen, tipo)
                    values ('00000000-0000-0000-0000-000000005174', 'nueva@lab.pe', 'automatica', 'invitacion') $$,
  '23505', null, 'AUTOMÁTICA · sigue siendo una en la vida (el índice de la 0572 no cambió)');

select * from finish();
rollback;
