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
--   · Reescribe UNA función que ya existía, `fn_contratos_tablero`, para que
--     el contrato de trabajo se pueda generar y firmar antes de que el pase se
--     aplique. MD5 DE PARTIDA (cuerpo de la 0491, 4401 caracteres), medido en
--     PRODUCCIÓN el 2026-12-17:
--       tal cual  3e13956d6d6c7d8a3667f94e5051323d
--     Es el mismo cuerpo del repositorio (a603c05d40e74aaa409ab33866bdd484)
--     pegado desde Windows: 4489 caracteres, 88 de ellos `\r`, uno por línea.
--     El bloque 0 lo comprueba y se niega si producción tiene otra versión.
--   · Y una segunda, `fn_set_tipo_vinculo`: deja de aceptar el cambio de
--     honorarios a planilla, y el de honorarios a preselección, que llegaba a
--     lo mismo en dos pasos (los manda al pase). Los demás cambios de vínculo
--     no se tocan: de honorarios a practicante sigue permitido. MD5 DE PARTIDA (cuerpo de la 0504, 2624 caracteres), medido
--     en PRODUCCIÓN el 2026-12-17 (coincide con el repositorio):
--       tal cual        da6490ac5d12722e38fcba0a2d47dea9
--       sin comentarios 9788a588a0087e372c0f9322310c3ed9
--
-- ── ESTADOS QUE NUNCA DEBEN EXISTIR (y qué los hace imposibles) ──────────────
--
--   · dos pases abiertos de la misma persona ...... índice único parcial
--   · un pase aplicado Y cancelado ................ check
--   · cancelado sin quién o sin porqué ............ check
--   · un pase editado o borrado ................... trigger (molde de la 0610)
--   · un pase aplicado con el vínculo sin cambiar . una sola transacción
--   · planilla con una locación todavía valiendo .. aplicar la cierra antes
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
-- ── QUÉ HACE «APLICAR», EN UNA SOLA TRANSACCIÓN ─────────────────────────────
--
--   1 · vuelve a comprobar las dos reglas (entre programar y aplicar pudo
--       pagarse un grupo o marcarse un pago);
--   2 · ninguna locación queda valiendo desde la fecha del pase: la firmada se
--       termina la víspera, la generada sin firmar se anula;
--   3 · si la ficha tenía una fecha de término y la persona no tiene un
--       contrato de trabajo firmado, la fecha se quita: era de su etapa por
--       honorarios, y dejarla la haría figurar como «desnaturalizada» (0231)
--       al primer marcaje;
--   4 · el vínculo pasa a `planilla`, con su fila en `correcciones_auditoria`;
--   5 · el pase queda aplicado.
--   Se aplica de tres formas y las tres pasan por el mismo núcleo: al
--   programar, si ya se puede; con el botón «Aplicar ahora»; o sola, cada
--   madrugada (pg_cron), a nombre de quien la programó. La tarea no tiene
--   sesión: por eso el núcleo recibe a nombre de quién va, y por eso no se
--   concede a `authenticated`.
--
-- CÓMO SE REVIERTE
--   select cron.unschedule('aplicar-pases-a-planilla');
--   drop function if exists
--     fn_pases_a_planilla_aplicar_pendientes(), fn_pase_a_planilla_aplicar(uuid),
--     fn_pase_a_planilla_aplicar_interno(uuid, uuid, boolean),
--     fn_pases_a_planilla_tablero(), fn_pase_a_planilla_cancelar(uuid, text),
--     fn_pase_a_planilla_programar(uuid, date), fn_pase_a_planilla_opciones(uuid),
--     fn_pase_a_planilla_revisar(uuid, date);
--   drop table if exists pases_a_planilla;   -- solo si no se aplicó ninguno
--   drop function if exists fn_pases_a_planilla_inmutables();
--   Y `fn_contratos_tablero`: volver a pegar la de la 0491 (misma firma).
--   Y `fn_set_tipo_vinculo`: volver a pegar la de la 0504 (misma firma).
--   Un pase ya aplicado no se deshace borrando: el vínculo se devuelve con
--   `fn_set_tipo_vinculo`, que deja su propio rastro.
--
-- CÓMO SE COMPRUEBA QUE ENTRÓ
--   El select del final: una tabla, ocho funciones, una tarea y el registro.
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

  -- Las funciones que ya existían y esta migración reescribe: tienen que ser
  -- las del cuerpo del que se copió. Al repegar, el freno se salta solo.
  if exists (select 1 from migraciones_aplicadas
              where numero = 639 and nombre = 'el_pase_de_honorarios_a_planilla') then
    raise notice '0639 ya estaba aplicada: no se comprueba el md5 de partida.';
    return;
  end if;
  if not exists (
    select 1
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
           lateral (values (p.prosrc), (replace(p.prosrc, chr(13), ''))) as v(src)
     where n.nspname = 'public' and p.proname = 'fn_contratos_tablero'
       and (md5(v.src) = 'a603c05d40e74aaa409ab33866bdd484'
            or md5(array_to_string(array(
                 select regexp_replace(l, '[[:space:]]*--.*$', '')
                 from unnest(string_to_array(v.src, chr(10))) as l
                 where btrim(l) not like '--%'
               ), chr(10))) = '691a66004c7f81fa6ee2757887a4dd93'))
  then
    raise exception E'0639 · PARA. Producción no tiene el cuerpo de fn_contratos_tablero del que se copió esta migración (0491).\nCorre ./scripts/donde-vive.sh fn_contratos_tablero y reconstrúyela desde la versión de producción. (Nada se ha modificado.)';
  end if;
  if not exists (
    select 1
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
           lateral (values (p.prosrc), (replace(p.prosrc, chr(13), ''))) as v(src)
     where n.nspname = 'public' and p.proname = 'fn_set_tipo_vinculo'
       and (md5(v.src) = 'da6490ac5d12722e38fcba0a2d47dea9'
            or md5(array_to_string(array(
                 select regexp_replace(l, '[[:space:]]*--.*$', '')
                 from unnest(string_to_array(v.src, chr(10))) as l
                 where btrim(l) not like '--%'
               ), chr(10))) = '9788a588a0087e372c0f9322310c3ed9'))
  then
    raise exception E'0639 · PARA. Producción no tiene el cuerpo de fn_set_tipo_vinculo del que se copió esta migración (0504).\nCorre ./scripts/donde-vive.sh fn_set_tipo_vinculo y reconstrúyela desde la versión de producción. (Nada se ha modificado.)';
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
-- en una de sus fechas posibles, y si ya se puede aplicar lo aplica en la
-- misma transacción. Devuelve {id, aplicado}.
create or replace function fn_pase_a_planilla_programar(p_persona_id uuid, p_desde date)
returns jsonb
language plpgsql security definer set search_path = public
as $fn$
declare
  v_quien uuid := fn_persona_actual_id();
  v_p     personas%rowtype;
  v_r     record;
  v_id    uuid;
  v_ya    boolean;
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

  -- Si no hay nada que esperar, no se hace esperar a la madrugada.
  v_ya := jsonb_array_length(v_r.por_pagar) = 0 and not v_r.falta_fecha;
  if v_ya then
    perform fn_pase_a_planilla_aplicar_interno(v_id, v_quien, false);
  end if;

  return jsonb_build_object('id', v_id, 'aplicado', v_ya);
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
     -- El aplicado se muestra catorce días, y solo mientras la persona siga
     -- fuera de honorarios: si alguien la devolvió, «pasó a planilla» ya no es
     -- cierto. Y uno por persona, el último: quien pasó, volvió y pasó otra vez
     -- no sale dos veces (el `id` desempata dos aplicados en el mismo instante).
     and (x.aplicado_at is null
          or (x.aplicado_at >= now() - interval '14 days' and p.tipo_vinculo <> 'rxh'
              and not exists (select 1 from pases_a_planilla y
                               where y.persona_id = x.persona_id and y.aplicado_at is not null
                                 and (y.aplicado_at, y.id) > (x.aplicado_at, x.id))))
     and fn_es_admin_o_lider() is true
   order by (x.aplicado_at is not null), x.desde, p.apellidos, x.id;
$fn$;


-- ── 9 · Aplicar: el núcleo ───────────────────────────────────────────────────
-- Contrato: aplica UN pase, a nombre de `p_quien`, o no hace nada y dice por
-- qué. Todo o nada: las locaciones, la fecha de término, el vínculo y el pase
-- cambian en la misma transacción. No comprueba quién llama: eso es de quien
-- la llama, y por eso no se concede a `authenticated`.
create or replace function fn_pase_a_planilla_aplicar_interno(p_id uuid, p_quien uuid, p_solo boolean)
returns void
language plpgsql security definer set search_path = public
as $fn$
declare
  v_x     pases_a_planilla%rowtype;
  v_p     personas%rowtype;
  v_r     record;
  v_dia   text;
  v_falta jsonb;
begin
  if p_quien is null then
    raise exception 'Falta a nombre de quién se aplica el pase.';
  end if;

  -- El pase y después la ficha, siempre en ese orden: dos «aplicar» a la vez,
  -- o un «cancelar» en el mismo instante, esperan su turno.
  select * into v_x from pases_a_planilla x where x.id = p_id for update;
  if not found then
    raise exception 'Ese pase no existe.';
  end if;
  if v_x.aplicado_at is not null then
    raise exception 'Ese pase ya se aplicó.';
  end if;
  if v_x.cancelado_at is not null then
    raise exception 'Ese pase se canceló: no se aplica.';
  end if;

  select * into v_p from personas p where p.id = v_x.persona_id for update;
  if v_p.estado <> 'activo' or v_p.tipo_vinculo <> 'rxh' then
    raise exception 'Esa persona ya no figura por honorarios: el pase no se aplica. Cancélalo.';
  end if;

  -- 1 · Las dos reglas, otra vez: lo que valía al programar pudo cambiar.
  v_dia := to_char(v_x.desde, 'DD/MM/YYYY');
  select * into v_r from fn_pase_a_planilla_revisar(v_x.persona_id, v_x.desde);
  if v_r.imposible = 'mes_con_pago' then
    raise exception 'Este pase ya no se puede aplicar: en el periodo del % al % ya hay pagos hechos. Cancélalo y programa otro.',
      to_char(v_r.choca_ini, 'DD/MM/YYYY'), to_char(v_r.choca_fin, 'DD/MM/YYYY');
  elsif v_r.imposible = 'pago_marcado' then
    raise exception 'Este pase no se puede aplicar: en el periodo del % al % la persona ya figura marcada como pagada. Si ese pago no se hizo, desmárcalo en Planilla; si se hizo, cancela el pase y programa otro.',
      to_char(v_r.choca_ini, 'DD/MM/YYYY'), to_char(v_r.choca_fin, 'DD/MM/YYYY');
  elsif v_r.imposible is not null then
    raise exception 'Este pase ya no se puede aplicar: el % dejó de ser una fecha posible. Cancélalo y programa otro.', v_dia;
  end if;
  if jsonb_array_length(v_r.por_pagar) > 0 then
    v_falta := v_r.por_pagar -> 0;
    raise exception 'Todavía no se puede aplicar: falta pagar del todo el periodo del % al % (honorarios y planilla).',
      to_char((v_falta ->> 'fecha_ini')::date, 'DD/MM/YYYY'), to_char((v_falta ->> 'fecha_fin')::date, 'DD/MM/YYYY');
  end if;
  if v_r.falta_fecha then
    raise exception 'Todavía no se puede aplicar: el pase es para el %.', v_dia;
  end if;

  -- 2 · Ninguna locación queda valiendo desde la fecha del pase. La generada
  -- que nadie firmó nunca valió: se anula (0615). La firmada se termina la
  -- víspera; si empezaba después, la víspera de su inicio.
  update contratos_locacion c
     set anulado_at = now(), anulado_por = p_quien,
         anulado_motivo = 'Pasa a planilla desde el ' || v_dia || ': este contrato no llegó a firmarse.'
   where c.persona_id = v_x.persona_id
     and c.anulado_at is null and c.terminado_el is null
     and c.fecha_firma is null and c.fecha_fin >= v_x.desde;
  update contratos_locacion c
     set terminado_el = greatest(v_x.desde - 1, c.fecha_inicio - 1),
         terminado_motivo = 'Pasa a planilla desde el ' || v_dia || '.',
         terminado_por = p_quien, terminado_at = now()
   where c.persona_id = v_x.persona_id
     and c.anulado_at is null and c.terminado_el is null
     and c.fecha_firma is not null and c.fecha_fin >= v_x.desde;

  -- 3 · La fecha de término que traía era de su etapa por honorarios. Si ya
  -- firmó el contrato de trabajo de esta etapa (uno que llega hasta el pase o
  -- más allá), esa fecha la puso ese contrato y se queda. Un contrato de una
  -- etapa anterior, ya terminado, no cuenta.
  if v_p.fecha_fin_contrato is not null
     and not exists (select 1 from contratos_generados c
                      where c.persona_id = v_x.persona_id and c.anulado_at is null
                        and c.fecha_firma is not null and c.fecha_fin >= v_x.desde) then
    update personas set fecha_fin_contrato = null where id = v_x.persona_id;
    insert into correcciones_auditoria
      (persona_id, campo_modificado, valor_anterior, valor_nuevo, motivo, corregido_por)
    values (v_x.persona_id, 'personas.fecha_fin_contrato', to_char(v_p.fecha_fin_contrato, 'YYYY-MM-DD'), null,
            'Pasa a planilla desde el ' || v_dia || ': la fecha de término que tenía era de su etapa por honorarios.',
            p_quien);
  end if;

  -- 4 · El vínculo, con su rastro.
  update personas set tipo_vinculo = 'planilla', practicante_modalidad = null where id = v_x.persona_id;
  insert into correcciones_auditoria
    (persona_id, campo_modificado, valor_anterior, valor_nuevo, motivo, corregido_por)
  values (v_x.persona_id, 'personas.tipo_vinculo', 'rxh', 'planilla',
          'Pase de honorarios a planilla desde el ' || v_dia
            || '. Su fecha de ingreso no cambia: gratificación, CTS y vacaciones cuentan desde su primer día.'
            || case when p_solo then ' Se aplicó solo, al cumplirse su fecha y el pago del periodo anterior, a nombre de quien lo programó.' else '' end,
          p_quien);

  -- 5 · Y el pase, en la misma transacción que el vínculo.
  update pases_a_planilla
     set aplicado_at = now(), aplicado_por = case when p_solo then null else p_quien end
   where id = p_id;
end;
$fn$;

comment on function fn_pase_a_planilla_aplicar_interno(uuid, uuid, boolean) is
  'Aplica un pase a planilla a nombre de quien se le diga (0639): cierra la locación abierta, cambia el vínculo y deja rastro, todo o nada. NUNCA concedida a authenticated: la llaman programar, el botón y la tarea de la madrugada.';


-- ── 10 · Aplicar ahora (el botón) ────────────────────────────────────────────
-- Contrato: DO aplica en el momento un pase que ya se puede aplicar. Si todavía
-- falta algo, no hace nada y dice qué.
create or replace function fn_pase_a_planilla_aplicar(p_id uuid)
returns void
language plpgsql security definer set search_path = public
as $fn$
declare
  v_quien uuid := fn_persona_actual_id();
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo Desarrollo Organizacional aplica un pase a planilla.';
  end if;
  if v_quien is null then
    raise exception 'Tu cuenta todavía no está enlazada con tu ficha.';
  end if;
  perform fn_pase_a_planilla_aplicar_interno(p_id, v_quien, false);
end;
$fn$;


-- ── 11 · Aplicar los pendientes (la tarea de la madrugada) ───────────────────
-- Contrato: aplica cada pase abierto que YA se puede aplicar, a nombre de quien
-- lo programó, y devuelve cuántos aplicó. Los que todavía esperan algo se
-- saltan en silencio: no son un error. Si uno falla, los demás siguen.
create or replace function fn_pases_a_planilla_aplicar_pendientes()
returns integer
language plpgsql security definer set search_path = public
as $fn$
declare
  v_x record;
  v_n integer := 0;
begin
  for v_x in
    select x.id, x.programado_por
      from pases_a_planilla x
      join personas p on p.id = x.persona_id
      cross join lateral fn_pase_a_planilla_revisar(x.persona_id, x.desde) r
     where x.aplicado_at is null and x.cancelado_at is null
       and p.estado = 'activo' and p.tipo_vinculo = 'rxh'
       and r.imposible is null and jsonb_array_length(r.por_pagar) = 0 and not r.falta_fecha
     order by x.desde, x.id
  loop
    begin
      perform fn_pase_a_planilla_aplicar_interno(v_x.id, v_x.programado_por, true);
      v_n := v_n + 1;
    exception when others then
      -- Entre la consulta y el candado pudo cambiar algo (se pagó un grupo, se
      -- canceló el pase). Queda para la próxima madrugada o para una persona.
      raise warning '0639 · el pase % no se aplicó solo: %', v_x.id, sqlerrm;
    end;
  end loop;
  return v_n;
end;
$fn$;

comment on function fn_pases_a_planilla_aplicar_pendientes() is
  'La tarea de la madrugada del pase a planilla (0639): aplica los pases abiertos que ya se pueden aplicar, a nombre de quien los programó. Solo la llama pg_cron.';


-- ── 12 · El tablero de contratos deja entrar a quien tiene un pase ───────────
-- Cuerpo de la 0491; los únicos cambios son los dos bloques marcados
-- CAMBIO 0639. Misma firma y mismas columnas: `create or replace`.
CREATE OR REPLACE FUNCTION public.fn_contratos_tablero()
 RETURNS TABLE(persona_id uuid, persona text, sede text, fecha_fin_contrato date, dias_restantes integer, contrato_id uuid, tipo text, fecha_firma date, copia_entregada_at date, comunicado_mtpe_at date, copia_vence date, mtpe_vence date, dias_marcados_despues integer, estado text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with ultimo as (
    -- El contrato que manda por persona: el más reciente sin anular.
    select distinct on (c.persona_id)
           c.persona_id, c.id, c.tipo, c.fecha_firma, c.fecha_inicio,
           c.copia_entregada_at, c.comunicado_mtpe_at
      from contratos_generados c
     where c.anulado_at is null
     order by c.persona_id, c.generado_at desc,
              c.fecha_inicio desc, c.fecha_fin desc, c.id desc
  ),
  -- Marcó días DESPUÉS de su fecha de fin: el riesgo del art. 77 que la 0231
  -- ya sabe calcular y que hasta hoy no miraba ninguna pantalla.
  desn as (select * from fn_contratos_desnaturalizados()),
  -- La fecha que gobierna, para una practicante, nunca pasa del tope legal de
  -- 12 meses desde que ingresó — aunque su convenio diga otra cosa o no tenga
  -- fecha puesta (0336).
  gobierna as (
    select p.id as persona_id,
           case
             when p.tipo_vinculo <> 'practicante' then p.fecha_fin_contrato
             when p.fecha_fin_contrato is null
               then (p.fecha_ingreso + interval '12 months')::date
             else least(p.fecha_fin_contrato, (p.fecha_ingreso + interval '12 months')::date)
           end as fecha_efectiva
      from personas p
  )
  select
    p.id,
    p.nombres || ' ' || p.apellidos,
    coalesce(s.codigo, '—'),
    g.fecha_efectiva,
    (g.fecha_efectiva - fn_hoy_lima())::int,
    u.id, u.tipo, u.fecha_firma,
    u.copia_entregada_at, u.comunicado_mtpe_at,
    -- Los dos plazos de la cláusula décima octava. El de la copia corre desde
    -- el inicio de la prestación y es en días HÁBILES; se aproxima con días
    -- calendario + 2, que es lo que puede hacer una consulta sin calendario de
    -- feriados delante — y para avisar con tiempo basta.
    (u.fecha_inicio + 5)::date,
    (u.fecha_firma + 15)::date,
    coalesce(d.dias_marcados_despues, 0),
    case
      when d.persona_id is not null                     then 'desnaturalizado'
      when u.id is null                                 then 'sin_contrato'
      when u.fecha_firma is null                        then 'sin_firmar'
      -- Un indefinido se resuelve ACÁ, antes del chequeo genérico de
      -- vencimiento: su fecha efectiva es SIEMPRE null (no tiene fecha de
      -- término), así que si se dejara caer al chequeo de abajo quedaría en
      -- 'sin_vencimiento' para siempre — un falso positivo permanente.
      when u.tipo = 'indefinido' and u.copia_entregada_at is null then 'tramite_pendiente'
      when u.tipo = 'indefinido'                        then 'ok'
      when g.fecha_efectiva is null                      then 'sin_vencimiento'
      when g.fecha_efectiva < fn_hoy_lima()               then 'vencido'
      when g.fecha_efectiva - fn_hoy_lima() <= 60         then 'por_vencer'
      -- ⇩⇩⇩ CAMBIO 0470 ⇩⇩⇩ ya no exige `comunicado_mtpe_at`: el Decreto
      -- Legislativo N.° 1246 (vigente desde 2016-11-11) eliminó esa
      -- comunicación a la Autoridad Administrativa de Trabajo tanto para
      -- contratos sujetos a modalidad (modificó el art. 73, D.S. 003-97-TR)
      -- como para convenios de modalidad formativa (derogó el último párrafo
      -- del art. 46, Ley 28518). No queda ningún tipo de contrato al que
      -- este trámite le corresponda — la columna sigue existiendo por si se
      -- quiere anotar algo ahí, pero ya no bloquea 'ok'.
      when u.copia_entregada_at is null                 then 'tramite_pendiente'
      else 'ok'
    end
  from personas p
  join gobierna g on g.persona_id = p.id
  left join sedes s on s.id = p.sede_base_id
  left join ultimo u on u.persona_id = p.id
  -- ⇩⇩⇩ CAMBIO 0639 ⇩⇩⇩ el art. 77 es de quien tiene un vínculo laboral o
  -- formativo, o ya firmó su contrato de trabajo. A quien entra solo por su
  -- pase, la fecha de término que trae es de su etapa por honorarios.
  left join desn d on d.persona_id = p.id
                  and (p.en_planilla or p.tipo_vinculo = 'practicante' or u.fecha_firma is not null)
  -- ⇧⇧⇧ FIN CAMBIO 0639 ⇧⇧⇧
  where p.estado = 'activo'
    and not p.cuenta_de_servicio   -- CAMBIO 0491: una cuenta de servicio (estación de retail) no es una persona
    -- Una practicante también entra al tablero (0333). El guarda es
    -- `tipo_vinculo = 'practicante'` y NO `not en_planilla`: un locador RxH no
    -- tiene contrato ni convenio que generar y sigue fuera, igual que antes.
    -- ⇩⇩⇩ CAMBIO 0639 ⇩⇩⇩ quien tiene un pase a planilla programado entra
    -- también, aunque todavía cobre por honorarios: su contrato de trabajo se
    -- genera y se firma ANTES de que el pase se aplique.
    and (p.en_planilla or p.tipo_vinculo = 'practicante'
         or exists (select 1 from pases_a_planilla x
                     where x.persona_id = p.id and x.aplicado_at is null and x.cancelado_at is null))
    -- ⇧⇧⇧ FIN CAMBIO 0639 ⇧⇧⇧
    and fn_es_admin_o_lider() is true
  -- Lo que urge primero: quien ya está en riesgo, y después por vencimiento.
  order by
    case
      when d.persona_id is not null then 0
      when u.id is null then 1
      when u.fecha_firma is null then 2
      else 3
    end,
    g.fecha_efectiva nulls last,
    p.apellidos;
$function$
;


-- ── 13 · Equipo ya no pasa a nadie de honorarios a planilla ──────────────────
-- Cuerpo de la 0504; el único cambio es el bloque marcado CAMBIO 0639. Misma
-- firma: `create or replace`, los permisos que ya tenía se conservan.
create or replace function fn_set_tipo_vinculo(p_persona_id uuid, p_tipo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antes  text;
  v_estado text;
  v_quien  uuid;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo un administrador o líder puede cambiar el tipo de vínculo.';
  end if;

  if p_tipo is null or p_tipo not in ('planilla', 'prueba', 'rxh', 'no_trabajador', 'practicante') then
    raise exception 'Tipo de vínculo inválido: %. Los válidos son planilla, prueba, rxh, no_trabajador y practicante.', p_tipo;
  end if;

  select tipo_vinculo, estado into v_antes, v_estado
  from personas where id = p_persona_id;

  if not found then
    raise exception 'Persona inválida.';
  end if;

  if v_estado = 'inactivo' then
    raise exception 'No se puede cambiar el vínculo de una persona ya cesada: su liquidación se calculó con el vínculo anterior.';
  end if;

  if v_antes = p_tipo then
    return;
  end if;

  -- ⇩⇩⇩ CAMBIO 0639 ⇩⇩⇩ de honorarios a planilla no se pasa de golpe. La
  -- planilla calcula cada periodo ENTERO con el vínculo de hoy: cambiarlo a
  -- mitad de un mes reescribe como planilla lo que se trabajó —y a veces ya se
  -- pagó— por honorarios. Se pasa con fecha, por el pase (`fn_pase_a_planilla_*`),
  -- que además cierra la locación.
  --
  -- Y tampoco por preselección: preselección → planilla es el camino normal de
  -- quien estuvo a prueba, así que honorarios → preselección → planilla hacía en
  -- dos pasos lo mismo que se cierra aquí (reproducido el 2026-12-17: planilla a
  -- mitad de mes, la locación firmada viva y sin pase). Preselección es para
  -- quien todavía no trabaja en CAYLA, y quien cobra por honorarios ya trabaja.
  -- En producción nunca se usó (medido ese día: desde honorarios solo se pasó a
  -- practicante, tres veces). Los demás cambios siguen por aquí.
  if v_antes = 'rxh' and p_tipo in ('planilla', 'prueba') then
    raise exception '%', case p_tipo
      when 'planilla' then 'De honorarios a planilla se pasa con fecha, para no dejar un mes pagado a medias: en Contratos › Recibo por honorarios, abre a la persona y elige «Pasa a planilla».'
      else 'De honorarios a preselección no se pasa: quien cobra por honorarios ya trabaja en CAYLA. Para que entre a planilla, en Contratos › Recibo por honorarios, abre a la persona y elige «Pasa a planilla».'
    end;
  end if;
  -- ⇧⇧⇧ FIN CAMBIO 0639 ⇧⇧⇧

  -- CAMBIO 0324 ⇩ limpia la modalidad si deja de ser practicante, para que el
  -- CHECK de coherencia nunca la deje colgada de un vínculo que ya no es ese.
  update personas
     set tipo_vinculo = p_tipo,
         practicante_modalidad = case when p_tipo = 'practicante' then practicante_modalidad else null end
   where id = p_persona_id;

  v_quien := fn_persona_actual_id();
  if v_quien is null then
    raise exception 'No puedo identificar quién hace el cambio, así que no puedo auditarlo. Iniciá sesión con tu usuario.';
  end if;

  insert into correcciones_auditoria
    (persona_id, campo_modificado, valor_anterior, valor_nuevo, motivo, corregido_por)
  values (p_persona_id, 'personas.tipo_vinculo', v_antes, p_tipo,
          case
            when p_tipo = 'planilla'
              then 'Pasa a planilla: vuelve a acumular gratificación, CTS y vacaciones, y a recibir movilidad y EsSalud.'
            when p_tipo = 'prueba'
              then 'Periodo de prueba: se le mide asistencia y se le pagan sus horas, pero no acumula beneficios (decisión de Felipe registrada en la 0085).'
            when p_tipo = 'rxh'
              then 'Recibo por honorarios: deja de acumular beneficios, de recibir movilidad y de generar EsSalud. Tampoco se le mide disciplina.'
            when p_tipo = 'practicante'
              then 'Practicante (modalidad formativa, Ley 28518): no es relación laboral. No acumula gratificación, CTS ni vacaciones, ni aporta a pensión. No genera EsSalud: CAYLA lo asegura con un seguro privado FOLA (art. 42.8). Se le paga por sus horas, pero no se le mide disciplina — igual que a un RxH, es lo que sostiene que no sea un vínculo laboral.'
            else 'No trabajador: ni asistencia ni beneficios.'
          end,
          v_quien);
end;
$$;


-- ── 14 · Quién puede llamar qué ──────────────────────────────────────────────
revoke all on function
  fn_pase_a_planilla_revisar(uuid, date),
  fn_pase_a_planilla_aplicar_interno(uuid, uuid, boolean),
  fn_pases_a_planilla_aplicar_pendientes()
  from public, anon, authenticated;
revoke all on function
  fn_pase_a_planilla_opciones(uuid), fn_pase_a_planilla_programar(uuid, date),
  fn_pase_a_planilla_cancelar(uuid, text), fn_pase_a_planilla_aplicar(uuid),
  fn_pases_a_planilla_tablero()
  from public, anon;
grant execute on function
  fn_pase_a_planilla_opciones(uuid), fn_pase_a_planilla_programar(uuid, date),
  fn_pase_a_planilla_cancelar(uuid, text), fn_pase_a_planilla_aplicar(uuid),
  fn_pases_a_planilla_tablero()
  to authenticated;


-- ── 15 · La tarea de la madrugada ────────────────────────────────────────────
-- 10:10 UTC = 05:10 en Lima: el día en que el pase empieza, la persona ya
-- amanece en planilla, antes de la primera marca. Se quita la anterior antes
-- de registrarla, para que pegar esto dos veces no deje dos tareas.
select cron.unschedule(j.jobid) from cron.job j where j.jobname = 'aplicar-pases-a-planilla';
select cron.schedule('aplicar-pases-a-planilla', '10 10 * * *', $$select fn_pases_a_planilla_aplicar_pendientes()$$);


-- ── 16 · Registro ────────────────────────────────────────────────────────────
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
     'fn_pase_a_planilla_cancelar', 'fn_pases_a_planilla_tablero', 'fn_pase_a_planilla_aplicar_interno',
     'fn_pase_a_planilla_aplicar', 'fn_pases_a_planilla_aplicar_pendientes')) as funciones_de_8,
  (select count(*) from cron.job where jobname = 'aplicar-pases-a-planilla') as tarea_de_1,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 639) as registro;
