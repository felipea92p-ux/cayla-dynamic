-- ============================================================================
-- 512_una_asignacion_anulada_no_se_paga.test.sql
-- ============================================================================
-- La 0627: «Anular» deja de pagar todo lo que todavía no se pagó.
--
-- El caso que la obligó (2026-11-28): Diego, Tecsup del 05/11 al 27/11, S/ 90,
-- con constancia. Anularlo no podía cortar noviembre: la planilla paga el mes
-- entero con un solo día vigente, y una asignación siempre tiene un día. Acá se
-- repite en 2027, lejos de cualquier dato real, con tres periodos:
--   P1 29/08–27/09 PAGADO · P2 28/09–28/10 abierto · P3 29/10–28/11 abierto.
--
-- Una persona por caso:
--   1 · nunca pagada (Diego)      → se anula entera, P2 paga 0 y la boleta calla
--   2 · pagada en P1 y sigue      → se corta el 27/09; P1 sigue en S/90
--   3 · todo pagado                → no hay nada que anular
--   4 · la anulada no tapa a otra  → el estudio válido de la misma institución cobra
--   5 · los candados               → nadie la anula por UPDATE
--   6 · cese con una anulada       → el cese no se cae
--
-- Todo en begin/rollback.
-- ============================================================================
begin;
select plan(41);

insert into sedes (id, codigo, nombre, activa)
values ('00000000-0000-0000-0000-000000627000', 'ZZ625', 'Sede de laboratorio', true);

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso)
values ('00000000-0000-0000-0000-000000627001', 'AdminAnula', 'Laboratorio',
        '00000000-0000-0000-0000-000000627000', 'admin', 'test-hash',
        '00000000-0000-0000-0000-000000627009', '2020-01-01');

create temp table _p as
  select n, ('00000000-0000-0000-0000-0000006271' || lpad(n::text, 2, '0'))::uuid as id,
            ('00000000-0000-0000-0000-0000006272' || lpad(n::text, 2, '0'))::uuid as cuenta
  from generate_series(1, 6) n;

insert into personas (id, nombres, apellidos, sede_base_id, pin_hash, fecha_ingreso, tipo_vinculo, auth_user_id)
select id, 'Anula' || n, 'Laboratorio', '00000000-0000-0000-0000-000000627000',
       'test-hash', '2020-01-01', 'planilla',
       case when n = 1 then cuenta end   -- solo Diego entra al sistema (historial y guard)
from _p;

-- Rango colibrí: techo de S/90, como Diego.
insert into asignaciones_salario (persona_id, rango, salario_mensual_soles, vigente_desde)
select id, 'colibri', 1500.00, '2020-01-01' from _p;

insert into periodos_planilla (id, fecha_ini, fecha_fin, estado, pagado_at) values
  ('00000000-0000-0000-0000-000000627f01', '2027-08-29', '2027-09-27', 'pagado', '2027-10-01'),
  ('00000000-0000-0000-0000-000000627f02', '2027-09-28', '2027-10-28', 'abierto', null),
  ('00000000-0000-0000-0000-000000627f03', '2027-10-29', '2027-11-28', 'abierto', null);

-- Las filas van directo, con su comprobante, como en la 418: acá se prueba
-- cómo se anula y cómo LEE la planilla, no cómo escribe la pantalla.
create function pg_temp._a(n int, inst text, desde date, hasta date, papel boolean default true)
returns uuid language sql as $$
  insert into asignaciones_educacion
    (persona_id, monto, institucion, costo_declarado, cobertura_pct, beneficiario,
     vigente_desde, vigente_hasta, comprobante_url, familia_id)
  select id, 90.00, inst, 360.00, 75, 'trabajador', desde, hasta,
         case when papel then 'educacion/x.pdf' end, gen_random_uuid()
    from _p where _p.n = $1
  returning id
$$;

create temp table _a as select
  pg_temp._a(1, 'Tecsup',    '2027-10-05', '2027-10-27') as a1,
  pg_temp._a(2, 'UPN',       '2027-09-01', '2028-03-31') as a2,
  pg_temp._a(3, 'Duolingo',  '2027-09-01', '2027-09-20') as a3,
  pg_temp._a(4, 'Britanico', '2027-09-29', '2027-10-02') as a4x,
  pg_temp._a(4, 'Britanico', '2027-10-10', '2028-01-31') as a4y,
  pg_temp._a(5, 'Cibertec',  '2027-10-05', '2027-12-31') as a5,
  pg_temp._a(6, 'Senati',    '2027-10-05', '2027-12-31') as a6;
-- Con los triggers apagados la familia no se pone sola: cada fila es su familia.
update asignaciones_educacion set familia_id = id where persona_id in (select id from _p);

-- Una constancia ya aprobada del estudio de Senati, revisada en octubre (P2).
insert into educacion_entregas (id, asignacion_id, fecha_pago, tipo, estado, origen, enviada_por, revisada_at, revisada_por)
select '00000000-0000-0000-0000-000000627e06', a6, '2027-10-01', 'otro', 'aprobada', 'do',
       '00000000-0000-0000-0000-000000627001', '2027-10-10 12:00:00-05', '00000000-0000-0000-0000-000000627001'
  from _a;

-- Una constancia pendiente del estudio de Diego.
insert into educacion_entregas (id, asignacion_id, fecha_pago, tipo, estado, origen, enviada_por)
select '00000000-0000-0000-0000-000000627e01', a1, '2027-10-01', 'otro', 'pendiente', 'colaboradora',
       (select id from _p where n = 1)
  from _a;
set session_replication_role = origin;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000627009', true);

create function pg_temp._edu(n int, ini date, fin date, clave text default 'monto_educacion')
returns text language sql as $$
  select f->>clave
    from jsonb_array_elements(fn_planilla_calcular(ini, fin) -> 'filas') f
   where (f->>'persona_id')::uuid = (select id from _p where _p.n = $1)
$$;


-- ── 1 · Nunca pagada: el caso de Diego ─────────────────────────────────────
select is(pg_temp._edu(1, '2027-09-28', '2027-10-28')::numeric, 90.00::numeric,
  'DIEGO · antes de anular, octubre le paga S/90 (es lo que hay que cortar)');

select is((select fn_educacion_saldo((select id from _p where n = 1), '2027-10-05', '2027-10-27')), 0.00::numeric,
  'DIEGO · y ocupa todo el techo de su rango: no queda saldo');

select results_eq(
  $$ select se_puede, anula, corta from fn_educacion_anular_efecto((select a1 from _a)) $$,
  $$ values (true, 1, 0) $$,
  'DIEGO · la vista previa dice: se anula entera, no se corta nada');

select ok((select fn_educacion_anular((select a1 from _a), 'El apoyo ya no es válido')) like 'Asignación anulada%',
  'DIEGO · se anula, con su motivo');

select is(pg_temp._edu(1, '2027-09-28', '2027-10-28')::numeric, 0.00::numeric,
  'DIEGO · octubre ya no le paga nada: S/0');

select is(pg_temp._edu(1, '2027-09-28', '2027-10-28', 'educacion_registrada')::boolean, false,
  'DIEGO · y la boleta no dibuja la línea (no dice «falta el comprobante» de un apoyo que no existe)');

select ok((select anulada_at is not null and anulada_motivo = 'El apoyo ya no es válido'
                  and vigente_hasta = '2027-10-27'
             from asignaciones_educacion where id = (select a1 from _a)),
  'DIEGO · la fila queda marcada con su motivo y sus fechas intactas: es historia, no se reescribe');

select results_eq(
  $$ select estado, motivo_categoria, motivo_comentario like 'Se anuló el apoyo de este estudio:%'
       from educacion_entregas where id = '00000000-0000-0000-0000-000000627e01' $$,
  $$ values ('rechazada'::text, 'otro'::text, true) $$,
  'DIEGO · su constancia pendiente pasa a rechazada, con el motivo a la vista');

select is((select fn_educacion_saldo((select id from _p where n = 1), '2027-10-05', '2027-10-27')), 90.00::numeric,
  'DIEGO · la anulada deja libre el techo de su rango');

select is((select count(*)::int from fn_educacion_situacion() where persona_id = (select id from _p where n = 1)), 0,
  'DIEGO · el estudio sale de la lista de Educación');

select ok((select count(*) = 0 from fn_educacion_listar() where id = (select a1 from _a)),
  'DIEGO · y del listado de asignaciones');

select is((select count(*)::int from correcciones_auditoria
            where persona_id = (select id from _p where n = 1) and campo_modificado = 'educacion_anulacion'
              and valor_nuevo = 'anulada' and motivo = 'El apoyo ya no es válido'), 1,
  'DIEGO · queda el rastro, con quién, cuándo y por qué');

-- Si el apoyo vuelve, se registra otra vez con las MISMAS fechas: ni el índice
-- único ni el techo cuentan a la anulada.
select lives_ok(
  $$ insert into asignaciones_educacion
       (persona_id, monto, institucion, costo_declarado, cobertura_pct, beneficiario, vigente_desde, vigente_hasta, comprobante_url)
     values ((select id from _p where n = 1), 90.00, 'Tecsup', 360.00, 75, 'trabajador', '2027-10-05', '2027-10-27', 'educacion/y.pdf') $$,
  'DIEGO · si el apoyo vuelve, se registra de nuevo con las mismas fechas y el mismo techo');

-- La anulada y la nueva son el mismo estudio para la 0524 y tienen el mismo día
-- de referencia: si la planilla solo la sacara del día de referencia, la anulada
-- volvería a cobrar al lado de la nueva.
select is(pg_temp._edu(1, '2027-09-28', '2027-10-28')::numeric, 90.00::numeric,
  'DIEGO · y se paga UNA vez: S/90, la anulada no suma a la nueva');


-- ── 1 · Una anulada no se toca ──────────────────────────────────────────────
select throws_like($$ update asignaciones_educacion set vigente_hasta = '2027-10-10' where id = (select a1 from _a) $$,
  '%está anulada%', 'CANDADO · no se le mueve la fecha');
select throws_like($$ update asignaciones_educacion set anulada_at = null, anulada_por = null, anulada_motivo = null
                       where id = (select a1 from _a) $$,
  '%está anulada%', 'CANDADO · no se desanula');
select throws_like($$ delete from asignaciones_educacion where id = (select a1 from _a) $$,
  '%no se borra%', 'CANDADO · no se borra');
select throws_like($$ select fn_educacion_cerrar((select a1 from _a), '2027-10-06', 'x') $$,
  '%está anulada%', 'CANDADO · «Cerrar» tampoco la mueve');
select throws_like($$ select fn_educacion_anular((select a1 from _a), 'otra vez') $$,
  '%ya está anulada%', 'CANDADO · no se anula dos veces');
select lives_ok($$ update asignaciones_educacion set comprobante_url = null where id = (select a1 from _a) $$,
  'CANDADO · lo que se recalcula por familia (el comprobante espejo) sí pasa: no mueve plata');

-- El rango de Diego sube de techo: la realineación tiene que saltarse la anulada
-- (sin la 0627 intentaba moverle el monto y el candado tumbaba el cambio de rango).
update topes_educacion_rango set tope_mensual = 180.00 where rango = 'colibri';
select lives_ok($$ select fn_educacion_realinear((select id from _p where n = 1), '2027-10-01') $$,
  'REALINEAR · un cambio de techo no tropieza con la anulada');
select is((select monto from asignaciones_educacion where id = (select a1 from _a)), 90.00::numeric,
  'REALINEAR · y la anulada queda con su monto de siempre');
update topes_educacion_rango set tope_mensual = 90.00 where rango = 'colibri';


-- ── 2 · Pagada en P1 y sigue: se corta, no se anula ────────────────────────
select results_eq(
  $$ select se_puede, anula, corta, corte from fn_educacion_anular_efecto((select a2 from _a)) $$,
  $$ values (true, 0, 1, '2027-09-27'::date) $$,
  'CORTE · la vista previa dice: se corta en el último día pagado (27/09)');

select ok((select fn_educacion_anular((select a2 from _a), 'Dejó el curso')) like 'Anulada desde el 28/09/2027%',
  'CORTE · se anula desde el día siguiente a lo pagado');

select results_eq(
  $$ select vigente_hasta, anulada_at is null from asignaciones_educacion where id = (select a2 from _a) $$,
  $$ values ('2027-09-27'::date, true) $$,
  'CORTE · la fila sigue viva hasta el 27/09: lo pagado queda como se pagó');

select is(pg_temp._edu(2, '2027-09-28', '2027-10-28')::numeric, 0.00::numeric,
  'CORTE · octubre (abierto) ya no le paga');

select is(pg_temp._edu(2, '2027-08-29', '2027-09-27')::numeric, 90.00::numeric,
  'CORTE · septiembre (pagado) sigue diciendo S/90: no se reescribe');


-- ── 3 · Todo pagado: nada que anular ───────────────────────────────────────
select is((select se_puede from fn_educacion_anular_efecto((select a3 from _a))), false,
  'TODO PAGADO · la vista previa avisa que no queda nada por anular');
select throws_like($$ select fn_educacion_anular((select a3 from _a), 'Dejó el curso') $$,
  '%no queda nada por anular%', 'TODO PAGADO · y anular se niega');


-- ── 4 · La anulada no le quita el mes a otro estudio ───────────────────────
-- Británico del 29/09 al 02/10 (se anula) y Británico del 10/10 en adelante (otra
-- familia, mismo estudio para la 0524). Si la anulada siguiera contando para el
-- día de referencia, el 29/09 le ganaría al 10/10 y octubre pagaría 0.
select lives_ok($$ select fn_educacion_anular((select a4x from _a), 'Se registró por error') $$,
  'NO TAPA · se anula el tramo corto');
select is(pg_temp._edu(4, '2027-09-28', '2027-10-28')::numeric, 90.00::numeric,
  'NO TAPA · el estudio válido de la misma institución cobra su octubre: S/90');


-- ── 5 · Una sola puerta ────────────────────────────────────────────────────
select throws_like($$ select fn_educacion_anular((select a5 from _a), ' ') $$,
  '%por qué se anula%', 'PUERTA · sin motivo no se anula');

set local role service_role;   -- salta la RLS: así se ve el candado y no la política
select throws_like($$ update asignaciones_educacion set anulada_at = now(), anulada_motivo = 'a mano'
                       where persona_id = '00000000-0000-0000-0000-000000627105' $$,
  '%desde Educación%', 'PUERTA · nadie la anula con un UPDATE');
reset role;

select set_config('request.jwt.claim.sub', (select cuenta::text from _p where n = 1), true);
select throws_like($$ select fn_educacion_anular((select a5 from _a), 'No me gusta') $$,
  '%Solo Desarrollo Organizacional%', 'PUERTA · una integrante no anula');
select ok(exists (select 1 from fn_educacion_historial()
                   where campo = 'educacion_anulacion' and motivo = 'El apoyo ya no es válido'),
  'HISTORIAL · la integrante lee el motivo de su anulación, como lee el de un rechazo');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000627009', true);


-- ── 6 · El cese no tropieza con una anulada ────────────────────────────────
select ok(exists (select 1 from fn_educacion_aprobadas_del_periodo('00000000-0000-0000-0000-000000627f02')
                   where entrega_id = '00000000-0000-0000-0000-000000627e06'),
  'APROBADAS · antes de anular, su constancia aprobada sale en «Aprobadas del ciclo»');
select lives_ok($$ select fn_educacion_anular((select a6 from _a), 'Cambió de carrera') $$,
  'CESE · se anula su estudio');
select ok(not exists (select 1 from fn_educacion_aprobadas_del_periodo('00000000-0000-0000-0000-000000627f02')
                       where entrega_id = '00000000-0000-0000-0000-000000627e06'),
  'APROBADAS · y después ya no: no sostiene ningún pago');

-- Senati se anuló con su constancia APROBADA, así que conserva el comprobante
-- (el espejo de la 0450 solo lo quita cuando a la familia no le queda ninguna
-- aprobada). Si el apoyo vuelve con las mismas fechas, los dos tramos son el
-- mismo estudio y tienen el mismo día de referencia: solo el filtro del pago
-- impide que la anulada cobre al lado de la nueva.
select ok((select comprobante_url is not null from asignaciones_educacion where id = (select a6 from _a)),
  'SENATI · la anulada conserva su comprobante (el caso que de verdad pone a prueba el pago)');
insert into asignaciones_educacion
  (persona_id, monto, institucion, costo_declarado, cobertura_pct, beneficiario, vigente_desde, vigente_hasta, comprobante_url)
values ((select id from _p where n = 6), 90.00, 'Senati', 360.00, 75, 'trabajador', '2027-10-05', '2027-12-31', 'educacion/z.pdf');
select is(pg_temp._edu(6, '2027-09-28', '2027-10-28')::numeric, 90.00::numeric,
  'SENATI · si el apoyo vuelve, se paga UNA vez: S/90, no S/180');
select lives_ok($$ update personas set estado = 'inactivo', fecha_cese = '2027-10-15', motivo_cese = 'renuncia'
                    where id = (select id from _p where n = 6) $$,
  'CESE · y su cese pasa: el cierre automático no intenta cerrar la anulada');

select * from finish();
rollback;
