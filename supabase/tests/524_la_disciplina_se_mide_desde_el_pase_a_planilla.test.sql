-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. En producción
-- falla con "function plan(integer) does not exist" — y falla a propósito.
-- Se corre así, en esta Mac:   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/ y scripts/sql-manual/.
-- ============================================================================
-- 524_la_disciplina_se_mide_desde_el_pase_a_planilla.test.sql
-- ============================================================================
-- La 0640: a quien pasó de honorarios a planilla no se le cuentan las
-- tardanzas ni las faltas de cuando cobraba por honorarios. Su fecha de
-- ingreso NO se mueve con el pase (sus beneficios cuentan desde el primer día),
-- así que el corte no puede ser el ingreso: es el día de su pase.
--
-- Dos personas con la MISMA asistencia, día por día, desde el 01/06/2026:
--   · Pasó    — por honorarios en junio, pase a planilla aplicado desde el 01/07.
--   · Siempre — en planilla desde el 01/06. Es el control: lo que a ella se le
--               cuenta prueba que el corte de Pasó viene del pase y de nada más.
--   Junio (honorarios para Pasó): tardanzas el 2, 3 y 4; faltas del 22 al 26.
--   Julio (planilla para las dos): tardanzas el 7 y el 8; falta el 15.
--
-- Fechas fijas (junio y julio de 2026) y el horario termina el 31/07, para que
-- nada dependa del día en que corra.
--
-- Las aserciones marcadas DEBE EXCLUIR son las que se ponen en rojo sin la 0640
-- (comprobado: ese es el control de esta prueba).
-- ============================================================================
begin;
select plan(21);

insert into sedes (id, codigo, nombre, activa) values
  ('00000000-0000-0000-0000-000000524001', 'ZZ524', 'Sede de laboratorio 524', true);

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, auth_user_id, fecha_ingreso, estado, tipo_vinculo, sueldo_fijo) values
  ('00000000-0000-0000-0000-000000524a01', 'DoDisciplina', 'Lab', '00000000-0000-0000-0000-000000524001', 'admin',      'x', '00000000-0000-0000-0000-000000524b01', '2020-01-01', 'activo', 'planilla', false),
  ('00000000-0000-0000-0000-000000524a02', 'Paso',         'Lab', '00000000-0000-0000-0000-000000524001', 'integrante', 'x', '00000000-0000-0000-0000-000000524b02', '2026-06-01', 'activo', 'planilla', false),
  ('00000000-0000-0000-0000-000000524a03', 'Siempre',      'Lab', '00000000-0000-0000-0000-000000524001', 'integrante', 'x', '00000000-0000-0000-0000-000000524b03', '2026-06-01', 'activo', 'planilla', false),
  ('00000000-0000-0000-0000-000000524a04', 'Programada',   'Lab', '00000000-0000-0000-0000-000000524001', 'integrante', 'x', '00000000-0000-0000-0000-000000524b04', '2026-06-01', 'activo', 'rxh',      false);

-- El pase de Pasó, ya aplicado: el 01/07 dejó de cobrar por honorarios.
-- Y uno de Programada, todavía sin aplicar: ese no corta nada.
insert into pases_a_planilla (id, persona_id, desde, programado_por, aplicado_at, aplicado_por) values
  ('00000000-0000-0000-0000-000000524c01', '00000000-0000-0000-0000-000000524a02', '2026-07-01',
   '00000000-0000-0000-0000-000000524a01', '2026-07-01 05:10-05', '00000000-0000-0000-0000-000000524a01'),
  ('00000000-0000-0000-0000-000000524c02', '00000000-0000-0000-0000-000000524a04', '2026-07-01',
   '00000000-0000-0000-0000-000000524a01', null, null);
set session_replication_role = origin;

-- Lunes a viernes, del 01/06 al 31/07 (después no le toca nada: así ninguna
-- cuenta depende de hoy).
insert into horarios_asignados (persona_id, hora_entrada, hora_salida, dias_laborables, vigente_desde, vigente_hasta)
select id, '09:00', '18:00', array[1,2,3,4,5], '2026-06-01', '2026-07-31'
  from personas where id in ('00000000-0000-0000-0000-000000524a02', '00000000-0000-0000-0000-000000524a03');

-- La misma asistencia para las dos: marca todos los días que le tocan menos
-- las faltas, con tardanza en los días señalados.
insert into jornadas (persona_id, fecha, entrada_ts, minutos_tarde)
select p.id, d::date, (d::date + time '09:15') at time zone 'America/Lima',
       case when d::date in ('2026-06-02', '2026-06-03', '2026-06-04', '2026-07-07', '2026-07-08') then 15 else 0 end
  from personas p
 cross join generate_series('2026-06-01'::date, '2026-07-31'::date, interval '1 day') d
 where p.id in ('00000000-0000-0000-0000-000000524a02', '00000000-0000-0000-0000-000000524a03')
   and extract(dow from d) between 1 and 5
   and d::date not between '2026-06-22' and '2026-06-26'
   and d::date <> '2026-07-15';

create function pg_temp.como(p_auth uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_auth::text, true);
$$;

-- ═══ 1 · LA REGLA ════════════════════════════════════════════════════════════
select is(fn_disciplina_desde('00000000-0000-0000-0000-000000524a02'), '2026-07-01'::date,
  'LA REGLA · a quien pasó a planilla se le mide desde el día de su pase, no desde su ingreso');
select is(fn_disciplina_desde('00000000-0000-0000-0000-000000524a03'), '2026-06-01'::date,
  'LA REGLA · a quien nunca tuvo un pase, desde su ingreso: lo que ya se usaba');
select is(fn_disciplina_desde('00000000-0000-0000-0000-000000524a04'), '2026-06-01'::date,
  'LA REGLA · un pase programado y sin aplicar no corta nada');
select ok(not has_function_privilege('authenticated', 'public.fn_disciplina_desde(uuid)', 'EXECUTE'),
  'LA REGLA · ninguna pantalla la llama directo: diría la fecha de ingreso de cualquiera');

-- ═══ 2 · TARDANZAS, como las ve Desarrollo Organizacional ═══════════════════
select pg_temp.como('00000000-0000-0000-0000-000000524b01');
create temp table _junio as select * from fn_tardanzas_resumen('2026-06-30'::date);
create temp table _julio as select * from fn_tardanzas_resumen('2026-07-31'::date);

select is((select count(*)::int from _junio where persona_id = '00000000-0000-0000-0000-000000524a02'), 0,
  'DEBE EXCLUIR · Disciplina no le cuenta a Pasó las tres tardanzas de junio, cuando cobraba por honorarios');
select is((select tardanzas_mes from _junio where persona_id = '00000000-0000-0000-0000-000000524a03'), 3,
  'CONTROL · a Siempre, con la misma asistencia, sí se le cuentan las tres');
select is((select tardanzas_mes from _julio where persona_id = '00000000-0000-0000-0000-000000524a02'), 2,
  'Y LO DE PLANILLA SÍ CUENTA · en julio, a Pasó se le cuentan sus dos tardanzas');

-- ═══ 3 · TARDANZAS, como las ve la persona en «Lo mío» ══════════════════════
select pg_temp.como('00000000-0000-0000-0000-000000524b02');
select is((fn_mi_cuenta_de_tardanzas('2026-06-30')->>'tardanzas_mes')::int, 0,
  'DEBE EXCLUIR · «Lo mío» tampoco le muestra a Pasó las de junio');
select is((fn_mi_cuenta_de_tardanzas('2026-07-31')->>'tardanzas_mes')::int,
          (select tardanzas_mes from _julio where persona_id = '00000000-0000-0000-0000-000000524a02'),
  'LA MISMA CUENTA · lo que ve Pasó en julio es lo que ve Disciplina');
select pg_temp.como('00000000-0000-0000-0000-000000524b03');
select is((fn_mi_cuenta_de_tardanzas('2026-06-30')->>'tardanzas_mes')::int, 3,
  'CONTROL · a Siempre «Lo mío» le muestra sus tres de junio');

-- ═══ 4 · EL MEMO DE TARDANZAS ═══════════════════════════════════════════════
select pg_temp.como('00000000-0000-0000-0000-000000524b01');
select throws_ok(
  $$ select fn_expediente_generar_tardanza('00000000-0000-0000-0000-000000524a02', '2026-06-01') $$,
  'P0001',
  'En junio de 2026 no se le mide disciplina a esta persona: se le mide desde el 01/07/2026.',
  'DEBE EXCLUIR · no se arma un memo de tardanzas con el mes que trabajó por honorarios, y dice por qué');
select lives_ok(
  $$ select fn_expediente_generar_tardanza('00000000-0000-0000-0000-000000524a03', '2026-06-01') $$,
  'CONTROL · a Siempre sí se le arma, con las mismas tres tardanzas');
select is((select jsonb_array_length(hechos) from expediente_disciplinario
            where persona_id = '00000000-0000-0000-0000-000000524a03' and tipo_causal = 'tardanza' and estado = 'borrador'), 3,
  'CONTROL · y su borrador cita los tres días');

-- ═══ 5 · FALTAS ═════════════════════════════════════════════════════════════
select is((select array_agg(fecha order by fecha) from fn_faltas('2026-06-01', '2026-07-31')
            where persona_id = '00000000-0000-0000-0000-000000524a02'),
          array['2026-07-15']::date[],
  'DEBE EXCLUIR · a Pasó solo se le lista la falta de julio, no las cinco de junio');
select is((select count(*)::int from fn_faltas('2026-06-01', '2026-07-31')
            where persona_id = '00000000-0000-0000-0000-000000524a03'), 6,
  'CONTROL · a Siempre se le listan las seis');

create temp table _faltas as select * from fn_faltas_resumen('2026-08-01'::date);
select is((select count(*)::int from _faltas where persona_id = '00000000-0000-0000-0000-000000524a02'), 0,
  'DEBE EXCLUIR · el resumen de faltas no pinta a Pasó por las de junio: con una sola falta no aparece');
select is((select en_30 from _faltas where persona_id = '00000000-0000-0000-0000-000000524a03'), 6,
  'CONTROL · a Siempre sí, con seis en treinta días');

-- ═══ 6 · EL MEMO DE FALTAS (sus días salen de fn_falta_contadores) ══════════
select is((select fechas from fn_falta_contadores('00000000-0000-0000-0000-000000524a02', '2026-06-01')),
          array['2026-07-15']::date[],
  'DEBE EXCLUIR · el memo de faltas de Pasó no podría citar sus días por honorarios');
select is((select en_180 from fn_falta_contadores('00000000-0000-0000-0000-000000524a03', '2026-06-01')), 6,
  'CONTROL · el de Siempre cuenta las seis');

-- ═══ 7 · LAS SEIS FUNCIONES PREGUNTAN A LA MISMA REGLA ══════════════════════
-- Si alguien reescribe una de ellas desde una versión anterior a la 0640 (el
-- accidente de la 0261), esta cae antes de que la pantalla vuelva a acusar.
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public'
              and p.proname in ('fn_tardanzas_resumen', 'fn_mi_cuenta_de_tardanzas', 'fn_expediente_generar_tardanza',
                                'fn_faltas', 'fn_faltas_resumen', 'fn_falta_contadores')
              and p.prosrc like '%fn_disciplina_desde(%'), 6,
  'UNA SOLA REGLA · las seis funciones que cuentan tardanzas y faltas preguntan a fn_disciplina_desde');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public'
              and p.proname in ('fn_tardanzas_resumen', 'fn_mi_cuenta_de_tardanzas', 'fn_expediente_generar_tardanza',
                                'fn_faltas', 'fn_faltas_resumen', 'fn_falta_contadores')
              and p.prosrc ~ 'fecha_ingreso'), 0,
  'UNA SOLA REGLA · y ninguna vuelve a contar desde la fecha de ingreso por su cuenta');

select * from finish();
rollback;
