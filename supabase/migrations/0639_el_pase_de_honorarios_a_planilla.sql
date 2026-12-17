-- ============================================================================
-- 0639_el_pase_de_honorarios_a_planilla.sql
-- ============================================================================
-- QUÉ PROMETE
--   Que pasar a alguien de recibo por honorarios (RxH) a planilla sea UN paso,
--   con fecha, y que ese paso no pueda dejar un mes pagado a medias.
--   Pedido por Felipe el 2026-12-17: dos personas de tienda que venían por
--   honorarios entran a planilla, y Contratos no ofrecía cómo hacerlo.
--
--   Hasta hoy el único camino era Equipo → «Tipo de vínculo», un desplegable
--   sin fecha ni vista previa. Y ahí está el problema de fondo: el vínculo es
--   UN valor sin fecha en la ficha, y la planilla calcula el periodo ENTERO con
--   el que la persona tenga el día en que se paga (`fn_planilla_calcular_nucleo`
--   lo lee una vez por persona). Cambiarlo a mitad de mes recalcula el mes
--   completo con el vínculo nuevo; cambiarlo con un grupo ya pagado y el otro
--   no (0323: planilla y honorarios se pagan por separado) deja a la persona en
--   la foto de un grupo y en el cálculo vivo del otro.
--
-- ── LAS FECHAS POSIBLES NO SON LIBRES ───────────────────────────────────────
--
--   Como cada periodo se paga entero con un solo vínculo, un pase solo puede
--   empezar en tres momentos, y la base no acepta otro:
--     · su primer día (su fecha de ingreso): todo lo trabajado va por planilla;
--     · el primer día de un periodo de pago: ese periodo va por planilla y los
--       anteriores quedan como se pagaron, por honorarios;
--     · el día siguiente al último periodo creado: el periodo que viene.
--   Y dos reglas, que `fn_pase_a_planilla_revisar` dice una sola vez:
--     A · todo periodo anterior a la fecha, desde que la persona ingresó, tiene
--         que estar PAGADO DEL TODO (`periodos_planilla.estado = 'pagado'`, que
--         desde la 0323 significa todos los grupos). Mientras no lo esté, el
--         pase queda programado y la persona sigue por honorarios.
--     B · de la fecha en adelante no puede haber NINGÚN pago hecho: ni un
--         grupo pagado (0323) ni la persona marcada en el «ya le transferí»
--         de Planilla (0562), que se marca durante el mes, antes de cerrar el
--         grupo. Si un grupo ya está pagado, esa fecha no se ofrece: habría
--         que deshacer un pago. Si lo que hay es la marca de la persona, la
--         fecha se muestra bloqueada con su porqué, porque tiene salida:
--         desmarcar ese pago en Planilla si no se hizo.
--   Una fecha a mitad de periodo incumple siempre una de las dos. No es un
--   caso especial: es la consecuencia.
--
-- QUÉ ASUME
--   · La 0323 (`periodo_grupo_pago`), la 0562 (`planilla_pago_persona_eventos`)
--     y la 0615 (`contratos_locacion` con sus columnas de documento generado).
--     El bloque 0 lo comprueba.
--   · `personas.fecha_ingreso` NO se mueve con el pase (decisión de Felipe,
--     2026-12-17): CTS, gratificación, vacaciones y periodo de prueba cuentan
--     desde el primer día, como ya pasa con la preselección. Por eso esta
--     migración no toca ninguna función de beneficios ni de pago.
--   · El pase llega directo a `planilla`, no a `prueba` (ídem).
--
-- ── ESTADOS QUE NUNCA DEBEN EXISTIR (y qué los hace imposibles) ──────────────
--
--   · dos pases abiertos de la misma persona ...... índice único parcial
--   · un pase aplicado Y cancelado ................ check
--   · cancelado sin quién o sin porqué ............ check
--   · un pase editado o borrado ................... trigger (molde de la 0610)
--   · un pase aplicado con el vínculo sin cambiar . una sola transacción
--   · un mes pagado a medias por el pase .......... reglas A y B, al programar
--                                                   Y otra vez al aplicar
--
-- LO QUE NO HACE, A PROPÓSITO
--   · No le pone fecha al vínculo. Lo correcto a largo plazo es que la planilla
--     lea el vínculo que regía en cada periodo (como Workday con sus cambios
--     con fecha efectiva); eso es reescribir `fn_planilla_calcular_nucleo` y
--     `fn_planilla_congelar`, y no se hace a dos semanas de un cierre.
--   · No impide DESHACER el pago de un periodo viejo después de aplicado el
--     pase. Si pasa, ese periodo se recalcula con el vínculo de hoy (planilla).
--     Es el mismo riesgo que ya tiene cualquier cambio de vínculo.
--
-- CÓMO SE REVIERTE
--   drop function if exists
--     fn_pases_a_planilla_tablero(), fn_pase_a_planilla_cancelar(uuid, text),
--     fn_pase_a_planilla_programar(uuid, date), fn_pase_a_planilla_opciones(uuid),
--     fn_pase_a_planilla_revisar(uuid, date);
--   drop table if exists pases_a_planilla;   -- solo si no se aplicó ninguno
--   drop function if exists fn_pases_a_planilla_inmutables();
--
-- CÓMO SE COMPRUEBA QUE ENTRÓ
--   El select del final: una tabla, cinco funciones y el registro.
-- ============================================================================


-- ── 0 · Lo que tiene que estar antes ─────────────────────────────────────────
do $$
begin
  if to_regclass('public.periodo_grupo_pago') is null then
    raise exception '0639 · PARA. Falta la tabla periodo_grupo_pago (migración 0323). No se aplicó nada.';
  end if;
  if to_regclass('public.planilla_pago_persona_eventos') is null then
    raise exception '0639 · PARA. Falta la tabla planilla_pago_persona_eventos (migración 0562). No se aplicó nada.';
  end if;
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'contratos_locacion' and column_name = 'documento_html') then
    raise exception '0639 · PARA. Falta la 0615 (contratos de locación generados). No se aplicó nada.';
  end if;
end
$$;


-- ── 1 · La tabla ─────────────────────────────────────────────────────────────
create table if not exists pases_a_planilla (
  id               uuid primary key default gen_random_uuid(),
  persona_id       uuid not null references personas(id),
  -- El primer día por planilla. No es libre: ver «las fechas posibles».
  desde            date not null,
  programado_por   uuid not null references personas(id),
  programado_at    timestamptz not null default now(),
  aplicado_at      timestamptz,
  -- Quien apretó «Aplicar ahora». Vacío en un pase aplicado = lo aplicó la
  -- tarea de la madrugada, a nombre de quien lo programó.
  aplicado_por     uuid references personas(id),
  cancelado_at     timestamptz,
  cancelado_por    uuid references personas(id),
  cancelado_motivo text,
  constraint pase_aplicado_o_cancelado check (aplicado_at is null or cancelado_at is null),
  constraint pase_quien_aplico_solo_si_se_aplico check (aplicado_por is null or aplicado_at is not null),
  constraint pase_cancelacion_completa check (
    (cancelado_at is null and cancelado_por is null and cancelado_motivo is null)
    or (cancelado_at is not null and cancelado_por is not null and char_length(btrim(cancelado_motivo)) >= 5)
  )
);

comment on table pases_a_planilla is
  'El pase de una persona de recibo por honorarios a planilla, con su fecha (0639). Solo DO. Una fila no se edita ni se borra: después de creada solo se escribe que se aplicó o que se canceló, por las funciones de la 0639. La fecha de ingreso de la persona no se mueve.';

-- Un solo pase abierto por persona: el segundo «programar» choca aquí aunque
-- lleguen dos a la vez.
create unique index if not exists pases_a_planilla_uno_abierto
  on pases_a_planilla (persona_id) where aplicado_at is null and cancelado_at is null;
create index if not exists idx_pases_a_planilla_persona on pases_a_planilla (persona_id);


-- ── 2 · Lo que no se edita ni se borra ───────────────────────────────────────
-- Molde de campo sensible (0261, 0295, 0342, 0610): un cliente por PostgREST
-- conecta como `authenticated`; una función `security definer` de esta
-- migración corre como `postgres`.
create or replace function fn_pases_a_planilla_inmutables()
returns trigger language plpgsql as $fn$
begin
  if tg_op = 'DELETE' then
    raise exception 'Un pase a planilla no se borra: si no va, se cancela con su motivo.';
  end if;
  if current_user <> 'postgres' then
    raise exception 'Un pase a planilla solo se modifica desde el sistema.';
  end if;
  if old.aplicado_at is not null then
    raise exception 'Ese pase ya se aplicó.';
  end if;
  if old.cancelado_at is not null then
    raise exception 'Ese pase ya se canceló.';
  end if;
  if (new.id, new.persona_id, new.desde, new.programado_por, new.programado_at)
     is distinct from (old.id, old.persona_id, old.desde, old.programado_por, old.programado_at) then
    raise exception 'Un pase a planilla no se edita: se cancela y se programa otro.';
  end if;
  return new;
end;
$fn$;

drop trigger if exists trg_pases_a_planilla_inmutables on pases_a_planilla;
create trigger trg_pases_a_planilla_inmutables
  before update or delete on pases_a_planilla
  for each row execute function fn_pases_a_planilla_inmutables();


-- ── 3 · Nadie la lee ni la escribe a mano ────────────────────────────────────
-- Todo entra y sale por las funciones de abajo, que comprueban quién llama.
alter table pases_a_planilla enable row level security;
revoke all on pases_a_planilla from anon, authenticated, public;


-- ── 4 · La regla de las fechas, dicha una sola vez ───────────────────────────
-- Contrato: dada una persona y una fecha de pase, dice qué clase de fecha es,
-- si es imposible (y por qué, y con qué periodo choca), qué periodos falta
-- pagar del todo antes de aplicarla y si la fecha todavía no llegó. No mira
-- el vínculo de la persona: eso lo comprueba quien la llama. La usan opciones,
-- programar, aplicar y el tablero, para que las cuatro contesten lo mismo.
-- Sin fila si la persona no existe.
create or replace function fn_pase_a_planilla_revisar(p_persona_id uuid, p_desde date)
returns table (clase text, imposible text, por_pagar jsonb, falta_fecha boolean,
               periodo_ini date, periodo_fin date, choca_ini date, choca_fin date)
language plpgsql stable security definer set search_path = public
as $fn$
declare
  v_ingreso    date;
  v_ultimo_fin date;
  v_choque     text;
begin
  select p.fecha_ingreso into v_ingreso from personas p where p.id = p_persona_id;
  if not found then
    return;
  end if;

  select max(pp.fecha_fin) into v_ultimo_fin from periodos_planilla pp;
  select pp.fecha_ini, pp.fecha_fin into periodo_ini, periodo_fin
    from periodos_planilla pp
   where p_desde between pp.fecha_ini and pp.fecha_fin;

  clase := case
    when p_desde = v_ingreso                                        then 'primer_dia'
    when periodo_ini = p_desde                                      then 'inicio_de_periodo'
    when v_ultimo_fin is not null and p_desde = v_ultimo_fin + 1    then 'periodo_siguiente'
  end;

  -- Regla B: de la fecha en adelante, ningún pago hecho. El primer periodo que
  -- choca, y por cuál de las dos cosas: un grupo pagado manda sobre la marca.
  select pp.fecha_ini, pp.fecha_fin,
         case when pp.estado = 'pagado' or g.pagado then 'mes_con_pago' else 'pago_marcado' end
    into choca_ini, choca_fin, v_choque
    from periodos_planilla pp
    cross join lateral (select exists (select 1 from periodo_grupo_pago x
                                        where x.periodo_id = pp.id and x.estado = 'pagado') as pagado) g
    cross join lateral (select (select e.tipo from planilla_pago_persona_eventos e
                                 where e.periodo_id = pp.id and e.persona_id = p_persona_id
                                 order by e.secuencia desc limit 1) = 'marcado' as marcada) m
   where pp.fecha_fin >= p_desde
     and (pp.estado = 'pagado' or g.pagado or m.marcada is true)
   order by pp.fecha_ini
   limit 1;

  imposible := case
    when p_desde < v_ingreso then 'antes_del_ingreso'
    when clase is null       then 'a_mitad_de_periodo'
    else v_choque
  end;
  if imposible is distinct from v_choque then
    choca_ini := null;
    choca_fin := null;
  end if;

  -- Regla A: lo anterior a la fecha, desde que ingresó, pagado del todo. Con
  -- la fecha en su primer día no hay «anterior» que mirar.
  select coalesce(jsonb_agg(jsonb_build_object('fecha_ini', pp.fecha_ini, 'fecha_fin', pp.fecha_fin)
                            order by pp.fecha_ini), '[]'::jsonb)
    into por_pagar
    from periodos_planilla pp
   where p_desde > v_ingreso
     and pp.fecha_ini < p_desde and pp.fecha_fin >= v_ingreso
     and pp.estado <> 'pagado';

  falta_fecha := fn_hoy_lima() < p_desde;
  return next;
end;
$fn$;

comment on function fn_pase_a_planilla_revisar(uuid, date) is
  'La regla de fechas del pase a planilla (0639), en un solo sitio: clase de fecha, si es imposible y con qué periodo choca, qué periodos falta pagar del todo y si la fecha no llegó. Interna: la llaman las demás funciones del pase.';


-- ── 5 · Las fechas que se le pueden ofrecer a una persona ────────────────────
-- Contrato: para una persona activa por honorarios, devuelve las fechas en que
-- puede empezar por planilla, cada una con lo que hay que esperar, MÁS las que
-- solo bloquea su propia marca de pago (`imposible = 'pago_marcado'`): esas se
-- muestran sin poder elegirse, porque tienen salida. `aplicable_hoy` = se puede
-- aplicar en este momento.
create or replace function fn_pase_a_planilla_opciones(p_persona_id uuid)
returns table (desde date, clase text, periodo_ini date, periodo_fin date, por_pagar jsonb,
               falta_fecha boolean, aplicable_hoy boolean, imposible text, choca_ini date, choca_fin date)
language plpgsql stable security definer set search_path = public
as $fn$
declare
  v_p personas%rowtype;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo Desarrollo Organizacional pasa a alguien de honorarios a planilla.';
  end if;
  select * into v_p from personas p where p.id = p_persona_id;
  if not found then
    raise exception 'Esa persona no existe.';
  end if;
  if v_p.estado <> 'activo' or v_p.tipo_vinculo <> 'rxh' then
    raise exception 'Esa persona no figura por honorarios: no hay pase que programar.';
  end if;

  return query
  with candidatas as (
    select v_p.fecha_ingreso as d
    union
    select pp.fecha_ini from periodos_planilla pp where pp.fecha_ini > v_p.fecha_ingreso
    union
    select max(pp.fecha_fin) + 1 from periodos_planilla pp having max(pp.fecha_fin) + 1 > v_p.fecha_ingreso
  )
  select c.d, r.clase, r.periodo_ini, r.periodo_fin, r.por_pagar, r.falta_fecha,
         (r.imposible is null and jsonb_array_length(r.por_pagar) = 0 and not r.falta_fecha),
         r.imposible, r.choca_ini, r.choca_fin
    from candidatas c
    cross join lateral fn_pase_a_planilla_revisar(p_persona_id, c.d) r
   where r.imposible is null or r.imposible = 'pago_marcado'
   order by c.d;
end;
$fn$;


-- ── 6 · Programar ────────────────────────────────────────────────────────────
-- Contrato: deja el pase programado para una persona activa por honorarios,
-- en una de sus fechas posibles. Devuelve {id, aplicado}.
create or replace function fn_pase_a_planilla_programar(p_persona_id uuid, p_desde date)
returns jsonb
language plpgsql security definer set search_path = public
as $fn$
declare
  v_quien uuid := fn_persona_actual_id();
  v_p     personas%rowtype;
  v_r     record;
  v_id    uuid;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo Desarrollo Organizacional pasa a alguien de honorarios a planilla.';
  end if;
  if v_quien is null then
    raise exception 'Tu cuenta todavía no está enlazada con tu ficha.';
  end if;
  if p_desde is null then
    raise exception 'Falta desde qué día pasa a planilla.';
  end if;

  -- Con la ficha tomada: dos «programar» a la vez, o un cambio de vínculo por
  -- Equipo en el mismo instante, esperan su turno.
  select * into v_p from personas p where p.id = p_persona_id for update;
  if not found then
    raise exception 'Esa persona no existe.';
  end if;
  if v_p.estado <> 'activo' or v_p.tipo_vinculo <> 'rxh' then
    raise exception 'Esa persona no figura por honorarios: no hay pase que programar.';
  end if;
  if exists (select 1 from pases_a_planilla x
              where x.persona_id = p_persona_id and x.aplicado_at is null and x.cancelado_at is null) then
    raise exception 'Esa persona ya tiene un pase a planilla programado. Cancélalo antes de programar otro.';
  end if;

  select * into v_r from fn_pase_a_planilla_revisar(p_persona_id, p_desde);
  if v_r.imposible = 'antes_del_ingreso' then
    raise exception 'No puede pasar a planilla antes de su primer día (%).', to_char(v_p.fecha_ingreso, 'DD/MM/YYYY');
  elsif v_r.imposible = 'a_mitad_de_periodo' then
    raise exception 'El % cae a mitad de un periodo de pago, y cada periodo se paga entero con un solo vínculo. Elige su primer día o el inicio de un periodo.', to_char(p_desde, 'DD/MM/YYYY');
  elsif v_r.imposible = 'mes_con_pago' then
    raise exception 'Desde el % ya hay un periodo con pagos hechos: pasarla desde ese día la dejaría pagada a medias. Elige el inicio del periodo siguiente.', to_char(p_desde, 'DD/MM/YYYY');
  elsif v_r.imposible = 'pago_marcado' then
    raise exception 'En el periodo del % al % ya figura marcada como pagada. Si ese pago no se hizo, desmárcalo en Planilla; si se hizo, elige el periodo siguiente.',
      to_char(v_r.choca_ini, 'DD/MM/YYYY'), to_char(v_r.choca_fin, 'DD/MM/YYYY');
  elsif v_r.imposible is not null then
    raise exception 'Esa fecha no sirve para el pase (%).', v_r.imposible;
  end if;

  insert into pases_a_planilla (persona_id, desde, programado_por)
  values (p_persona_id, p_desde, v_quien)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'aplicado', false);
end;
$fn$;


-- ── 7 · Cancelar ─────────────────────────────────────────────────────────────
-- Contrato: un pase programado que todavía no se aplicó se cancela con motivo.
-- La persona sigue por honorarios, como estaba.
create or replace function fn_pase_a_planilla_cancelar(p_id uuid, p_motivo text)
returns void
language plpgsql security definer set search_path = public
as $fn$
declare
  v_quien uuid := fn_persona_actual_id();
  v_x     pases_a_planilla%rowtype;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo Desarrollo Organizacional cancela un pase a planilla.';
  end if;
  if v_quien is null then
    raise exception 'Tu cuenta todavía no está enlazada con tu ficha.';
  end if;
  if p_motivo is null or char_length(btrim(p_motivo)) < 5 then
    raise exception 'Escribe por qué se cancela (al menos 5 letras): queda anotado junto al pase.';
  end if;

  select * into v_x from pases_a_planilla x where x.id = p_id for update;
  if not found then
    raise exception 'Ese pase no existe.';
  end if;
  if v_x.aplicado_at is not null then
    raise exception 'Ese pase ya se aplicó: la persona ya está en planilla.';
  end if;
  if v_x.cancelado_at is not null then
    raise exception 'Ese pase ya se canceló.';
  end if;

  update pases_a_planilla
     set cancelado_at = now(), cancelado_por = v_quien, cancelado_motivo = btrim(p_motivo)
   where id = p_id;
end;
$fn$;


-- ── 8 · El tablero ───────────────────────────────────────────────────────────
-- Contrato: los pases abiertos, cada uno con en qué está, y los aplicados en
-- los últimos 14 días (para que quien no estuvo mirando vea que pasó). Solo DO.
--   lista · espera_pago · espera_fecha · imposible · ya_no_es_honorarios · aplicado
create or replace function fn_pases_a_planilla_tablero()
returns table (id uuid, persona_id uuid, persona text, sede text, desde date, clase text, estado text,
               imposible text, por_pagar jsonb, falta_fecha boolean, programado_at timestamptz,
               programado_por text, aplicado_at timestamptz, aplicado_solo boolean, choca_ini date, choca_fin date)
language sql stable security definer set search_path = public
as $fn$
  select x.id, x.persona_id, p.nombres || ' ' || p.apellidos, coalesce(s.codigo, '—'), x.desde, r.clase,
         case
           when x.aplicado_at is not null                              then 'aplicado'
           when not (p.estado = 'activo' and p.tipo_vinculo = 'rxh')   then 'ya_no_es_honorarios'
           when r.imposible is not null                                then 'imposible'
           when jsonb_array_length(r.por_pagar) > 0                    then 'espera_pago'
           when r.falta_fecha                                          then 'espera_fecha'
           else 'lista'
         end,
         r.imposible, r.por_pagar, r.falta_fecha, x.programado_at,
         q.nombres || ' ' || q.apellidos, x.aplicado_at,
         (x.aplicado_at is not null and x.aplicado_por is null), r.choca_ini, r.choca_fin
    from pases_a_planilla x
    join personas p on p.id = x.persona_id
    join personas q on q.id = x.programado_por
    left join sedes s on s.id = p.sede_base_id
    cross join lateral fn_pase_a_planilla_revisar(x.persona_id, x.desde) r
   where x.cancelado_at is null
     and (x.aplicado_at is null or x.aplicado_at >= now() - interval '14 days')
     and fn_es_admin_o_lider() is true
   order by (x.aplicado_at is not null), x.desde, p.apellidos, x.id;
$fn$;


-- ── 9 · Quién puede llamar qué ───────────────────────────────────────────────
revoke all on function fn_pase_a_planilla_revisar(uuid, date) from public, anon, authenticated;
revoke all on function
  fn_pase_a_planilla_opciones(uuid), fn_pase_a_planilla_programar(uuid, date),
  fn_pase_a_planilla_cancelar(uuid, text), fn_pases_a_planilla_tablero()
  from public, anon;
grant execute on function
  fn_pase_a_planilla_opciones(uuid), fn_pase_a_planilla_programar(uuid, date),
  fn_pase_a_planilla_cancelar(uuid, text), fn_pases_a_planilla_tablero()
  to authenticated;


-- ── 10 · Registro ────────────────────────────────────────────────────────────
insert into migraciones_aplicadas (numero, nombre) values (639, 'el_pase_de_honorarios_a_planilla')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

-- ── Comprobación ─────────────────────────────────────────────────────────────
-- Va la última: el SQL Editor solo muestra la última consulta.
select
  (select count(*) from information_schema.tables
    where table_schema = 'public' and table_name = 'pases_a_planilla') as tabla_de_1,
  (select count(*) from pg_proc where proname in (
     'fn_pase_a_planilla_revisar', 'fn_pase_a_planilla_opciones', 'fn_pase_a_planilla_programar',
     'fn_pase_a_planilla_cancelar', 'fn_pases_a_planilla_tablero')) as funciones_de_5,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 639) as registro;
