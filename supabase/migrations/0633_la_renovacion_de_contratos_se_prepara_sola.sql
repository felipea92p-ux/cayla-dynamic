-- 0633 · La renovación de un contrato se prepara sola, y no se firma sin liberarla
--
-- QUÉ PROMETE
--   · La líder de equipo propone renovar o no a quien le vence en 60 días, sin ver sueldos ni contratos.
--   · DO decide (y el plazo, 6 meses por defecto) y escribe la causa objetiva de cada sede.
--   · Desde 30 días antes, el borrador de una renovación decidida se registra UNA vez.
--   · Ese borrador no lo ve ni lo firma la persona hasta que DO lo libera.
--
-- QUÉ ASUME
--   · `personas.fecha_fin_contrato` es el vencimiento vigente (0287/0312).
--   · El texto del contrato lo arma la pantalla (`contrato-texto.ts`); la base no escribe contratos.
--
-- POR QUÉ ASÍ
--   · El registro reusa `fn_contrato_registrar` (mismas validaciones, misma firma de CAYLA congelada) y
--     después deja la fila sin liberar. La firma se frena con un trigger, no reescribiendo la función de firma.
--   · La decisión se guarda por persona Y fecha de vencimiento: si el contrato cambia, la decisión vieja no vale.
--   · `borrador_id` en la decisión evita que anular un borrador lo haga renacer al abrir la pantalla.
--
-- CÓMO SE REVIERTE
--   drop trigger trg_contrato_sin_liberar on contratos_generados;
--   drop function fn_renovacion_proponer(uuid,boolean,text), fn_renovaciones_de_mi_sede(), fn_renovacion_decidir(uuid,text,int),
--     fn_causa_sede_guardar(uuid,text), fn_renovaciones_tablero(), fn_renovacion_bloqueo(uuid,int),
--     fn_renovacion_registrar_borrador(uuid,text,jsonb,text,numeric,date,date), fn_contrato_liberar(uuid), fn_contrato_no_firmar_sin_liberar();
--   restaurar la política `contratos_lectura` de la 0272. Las tablas y columnas nuevas pueden quedarse.

-- Si alguien está usando las tablas, mejor fallar y repegar que quedar en cola frenando a todos.
set local lock_timeout = '3s';

-- ── A · Datos ───────────────────────────────────────────────────────────────
alter table contratos_generados add column if not exists liberado_at timestamptz default now();
alter table contratos_generados add column if not exists liberado_por uuid references personas(id);

comment on column contratos_generados.liberado_at is
  'Cuándo quedó visible para la persona. Null = borrador preparado solo, pendiente de que DO lo revise (0633).';

create table if not exists renovaciones_decision (
  id               uuid primary key default gen_random_uuid(),
  persona_id       uuid not null references personas(id),
  vence            date not null,
  propuesta        boolean,
  propuesta_motivo text,
  propuesta_por    uuid references personas(id),
  propuesta_at     timestamptz,
  decision         text check (decision in ('renovar', 'no_renovar')),
  meses            int not null default 6 check (meses between 1 and 36),
  decision_por     uuid references personas(id),
  decision_at      timestamptz,
  borrador_id      uuid references contratos_generados(id),
  unique (persona_id, vence)
);

create table if not exists causas_objetivas_sede (
  sede_id        uuid primary key references sedes(id),
  texto          text not null check (length(btrim(texto)) >= 80),
  confirmada_por uuid not null references personas(id),
  confirmada_at  timestamptz not null default now()
);

-- Sin políticas de escritura: todo entra por función.
alter table renovaciones_decision enable row level security;
alter table causas_objetivas_sede enable row level security;

drop policy if exists renovaciones_lectura on renovaciones_decision;
create policy renovaciones_lectura on renovaciones_decision
  for select to authenticated using (fn_es_admin_o_lider() is true);
drop policy if exists causas_lectura on causas_objetivas_sede;
create policy causas_lectura on causas_objetivas_sede
  for select to authenticated using (fn_es_admin_o_lider() is true);

-- ── B · Lo no liberado no se ve ni se firma ─────────────────────────────────
drop policy if exists contratos_lectura on contratos_generados;
create policy contratos_lectura on contratos_generados
  for select to authenticated
  using (
    fn_es_admin_o_lider() is true
    or (persona_id = fn_persona_actual_id() and (liberado_at is not null or fecha_firma is not null))
  );

create or replace function fn_contrato_no_firmar_sin_liberar()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.liberado_at is null
     and new.firma_persona_confirmada_at is distinct from old.firma_persona_confirmada_at then
    raise exception 'Este contrato todavía no está liberado para firmar.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_contrato_sin_liberar on contratos_generados;
create trigger trg_contrato_sin_liberar before update on contratos_generados
  for each row execute function fn_contrato_no_firmar_sin_liberar();

-- ── C · La líder propone ────────────────────────────────────────────────────
create or replace function fn_renovaciones_de_mi_sede()
returns table (persona_id uuid, persona text, cargo text, vence date, propuesta boolean, propuesta_motivo text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nombres || ' ' || p.apellidos, p.cargo, p.fecha_fin_contrato, r.propuesta, r.propuesta_motivo
    from personas yo
    join personas p on p.sede_base_id = yo.sede_base_id and p.id <> yo.id
    left join renovaciones_decision r on r.persona_id = p.id and r.vence = p.fecha_fin_contrato
   where yo.id = fn_persona_actual_id() and yo.rol = 'supervisor_sede' and yo.estado = 'activo'
     and p.estado = 'activo' and not p.cuenta_de_servicio and p.en_planilla
     and p.fecha_fin_contrato between fn_hoy_lima() and fn_hoy_lima() + 60
   order by p.fecha_fin_contrato, 2, 1;
$$;

create or replace function fn_renovacion_proponer(p_persona uuid, p_propone boolean, p_motivo text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_yo    uuid := fn_persona_actual_id();
  v_vence date;
begin
  if (fn_es_admin_o_lider() is true
      or exists (select 1 from fn_renovaciones_de_mi_sede() m where m.persona_id = p_persona)) is not true then
    raise exception 'Solo puedes proponer por tu equipo, cuando su contrato vence en los próximos 60 días.';
  end if;
  if p_propone is null or length(btrim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Cuenta en una línea por qué propones eso.';
  end if;
  select fecha_fin_contrato into v_vence from personas where id = p_persona and estado = 'activo';
  if v_vence is null then raise exception 'Esa persona no tiene un contrato con fecha de fin.'; end if;

  insert into renovaciones_decision (persona_id, vence, propuesta, propuesta_motivo, propuesta_por, propuesta_at)
  values (p_persona, v_vence, p_propone, btrim(p_motivo), v_yo, now())
  on conflict (persona_id, vence) do update
    set propuesta = excluded.propuesta, propuesta_motivo = excluded.propuesta_motivo,
        propuesta_por = excluded.propuesta_por, propuesta_at = excluded.propuesta_at;
end;
$$;

-- ── D · DO decide y escribe la causa ────────────────────────────────────────
create or replace function fn_renovacion_decidir(p_persona uuid, p_decision text, p_meses int default 6)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_yo    uuid := fn_persona_actual_id();
  v_vence date;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo Desarrollo Organizacional decide una renovación.';
  end if;
  if p_decision is null or p_decision not in ('renovar', 'no_renovar') then
    raise exception 'Decisión inválida.';
  end if;
  if p_meses is null or p_meses not between 1 and 36 then
    raise exception 'El plazo tiene que estar entre 1 y 36 meses.';
  end if;
  select fecha_fin_contrato into v_vence from personas where id = p_persona and estado = 'activo';
  if v_vence is null then raise exception 'Esa persona no tiene un contrato con fecha de fin.'; end if;

  insert into renovaciones_decision (persona_id, vence, decision, meses, decision_por, decision_at)
  values (p_persona, v_vence, p_decision, p_meses, v_yo, now())
  on conflict (persona_id, vence) do update
    set decision = excluded.decision, meses = excluded.meses,
        decision_por = excluded.decision_por, decision_at = excluded.decision_at,
        -- Volver a decidir permite preparar otro borrador SOLO si el anterior se anuló.
        borrador_id = case when exists (
            select 1 from contratos_generados c
             where c.id = renovaciones_decision.borrador_id and c.anulado_at is null)
          then renovaciones_decision.borrador_id end;

  insert into correcciones_auditoria (persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
  values (p_persona, 'contrato_renovacion', null,
          p_decision || ' · vence ' || v_vence::text || case when p_decision = 'renovar' then ' · ' || p_meses || ' meses' else '' end,
          v_yo, 'Decisión de renovación de contrato');
end;
$$;

create or replace function fn_causa_sede_guardar(p_sede uuid, p_texto text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo Desarrollo Organizacional escribe la causa objetiva.';
  end if;
  if length(btrim(coalesce(p_texto, ''))) < 80 then
    raise exception 'La causa objetiva tiene que contar hechos: qué creció, desde cuándo y con qué cifras.';
  end if;
  insert into causas_objetivas_sede (sede_id, texto, confirmada_por, confirmada_at)
  values (p_sede, btrim(p_texto), fn_persona_actual_id(), now())
  on conflict (sede_id) do update
    set texto = excluded.texto, confirmada_por = excluded.confirmada_por, confirmada_at = excluded.confirmada_at;
end;
$$;

-- ── E · Por qué no se puede preparar (null = se puede) ──────────────────────
create or replace function fn_renovacion_bloqueo(p_persona uuid, p_meses int)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  p        personas%rowtype;
  v_fin    date;
  v_sueldo numeric;
  v_rmv    numeric;
  v_causa  timestamptz;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo Desarrollo Organizacional ve las renovaciones.';
  end if;
  select * into p from personas where id = p_persona;
  if p.fecha_fin_contrato < fn_hoy_lima() then return 'vencido'; end if;

  if exists (select 1 from contratos_generados c
              where c.persona_id = p_persona and c.anulado_at is null and c.fecha_firma is null
                and c.tipo = 'renovacion') then
    return 'ya_hay_borrador';
  end if;
  -- El contrato que vence, si está en el sistema, tiene que estar firmado. Los firmados en papel no tienen fila.
  if exists (select 1 from contratos_generados c
              where c.persona_id = p_persona and c.anulado_at is null
                and c.fecha_fin = p.fecha_fin_contrato and c.fecha_firma is null) then
    return 'sin_firma';
  end if;

  v_fin := ((p.fecha_fin_contrato + 1) + make_interval(months => p_meses))::date - 1;
  if v_fin >= (p.fecha_ingreso + interval '3 years')::date then return 'maximo_3_anios'; end if;

  select salario_mensual_soles into v_sueldo
    from asignaciones_salario where persona_id = p_persona and vigente_hasta is null
   order by vigente_desde desc, id desc limit 1;
  if p.documento is null or v_sueldo is null or not exists (
       select 1 from datos_personales d
        where d.persona_id = p_persona and btrim(coalesce(d.nombre_dni, '')) <> ''
          and btrim(coalesce(d.direccion, '')) <> '') then
    return 'faltan_datos';
  end if;

  select valor::numeric into v_rmv
    from parametros_laborales
   where clave = 'rmv' and vigente_desde <= fn_hoy_lima()
     and (vigente_hasta is null or vigente_hasta >= fn_hoy_lima())
   order by vigente_desde desc, id desc limit 1;
  if v_sueldo < v_rmv then return 'bajo_rmv'; end if;

  select confirmada_at into v_causa from causas_objetivas_sede where sede_id = p.sede_base_id;
  if v_causa is null then return 'sin_causa'; end if;
  if v_causa < now() - interval '6 months' then return 'causa_vieja'; end if;
  return null;
end;
$$;

-- ── F · El tablero de DO ────────────────────────────────────────────────────
create or replace function fn_renovaciones_tablero()
returns table (
  persona_id uuid, persona text, cargo text, sede_id uuid, sede text, vence date,
  propuesta boolean, propuesta_motivo text, propuesta_por text,
  decision text, meses int, bloqueo text, borrador_id uuid, borrador_liberado boolean, borrador_firmado boolean
)
language plpgsql stable security definer set search_path = public as $$
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo Desarrollo Organizacional ve las renovaciones.';
  end if;
  return query
  select p.id, p.nombres || ' ' || p.apellidos, p.cargo, s.id, s.nombre, p.fecha_fin_contrato,
         r.propuesta, r.propuesta_motivo, q.nombres || ' ' || q.apellidos,
         r.decision, coalesce(r.meses, 6),
         case when c.id is null then fn_renovacion_bloqueo(p.id, coalesce(r.meses, 6)) end,
         c.id, c.liberado_at is not null, c.fecha_firma is not null
    from personas p
    join sedes s on s.id = p.sede_base_id
    left join renovaciones_decision r on r.persona_id = p.id and r.vence = p.fecha_fin_contrato
    left join personas q on q.id = r.propuesta_por
    left join contratos_generados c on c.id = r.borrador_id and c.anulado_at is null
   where p.estado = 'activo' and not p.cuenta_de_servicio and p.en_planilla
     and p.fecha_fin_contrato <= fn_hoy_lima() + 60
     and (p.fecha_fin_contrato >= fn_hoy_lima() or r.decision = 'renovar')
   order by p.fecha_fin_contrato, 2, 1;
end;
$$;

-- ── G · Registrar el borrador (una vez) y liberarlo ─────────────────────────
create or replace function fn_renovacion_registrar_borrador(
  p_persona uuid, p_html text, p_datos jsonb, p_cargo text, p_remuneracion numeric, p_inicio date, p_fin date
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  r      renovaciones_decision%rowtype;
  p      personas%rowtype;
  v_id   uuid;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo Desarrollo Organizacional genera contratos.';
  end if;
  select * into p from personas where id = p_persona and estado = 'activo';
  -- `for update`: dos pestañas abiertas a la vez no preparan dos.
  select * into r from renovaciones_decision
   where persona_id = p_persona and vence = p.fecha_fin_contrato for update;
  if r.decision is distinct from 'renovar' or r.borrador_id is not null or r.vence > fn_hoy_lima() + 30 then
    return null;
  end if;
  if fn_renovacion_bloqueo(p_persona, r.meses) is not null then return null; end if;
  if p_inicio is distinct from r.vence + 1
     or p_fin is distinct from ((r.vence + 1) + make_interval(months => r.meses))::date - 1 then
    raise exception 'Las fechas del borrador no coinciden con la decisión.';
  end if;

  v_id := fn_contrato_registrar(
    p_persona_id => p_persona, p_tipo => 'renovacion', p_cargo => p_cargo, p_sede_id => p.sede_base_id,
    p_remuneracion_mensual => p_remuneracion, p_fecha_inicio => p_inicio, p_fecha_fin => p_fin,
    p_documento_html => p_html, p_datos_formulario => p_datos);
  update contratos_generados set liberado_at = null where id = v_id;
  update renovaciones_decision set borrador_id = v_id where id = r.id;
  return v_id;
end;
$$;

create or replace function fn_contrato_liberar(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_persona uuid;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo Desarrollo Organizacional libera un contrato.';
  end if;
  update contratos_generados
     set liberado_at = now(), liberado_por = fn_persona_actual_id()
   where id = p_id and liberado_at is null and anulado_at is null
   returning persona_id into v_persona;
  if v_persona is null then raise exception 'Ese borrador ya no está pendiente de liberar.'; end if;

  insert into correcciones_auditoria (persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
  values (v_persona, 'contrato_liberado', null, 'Liberado para firma', fn_persona_actual_id(), 'Borrador de renovación revisado');
end;
$$;

revoke all on function fn_renovaciones_de_mi_sede(), fn_renovacion_proponer(uuid,boolean,text), fn_renovacion_decidir(uuid,text,int),
  fn_causa_sede_guardar(uuid,text), fn_renovacion_bloqueo(uuid,int), fn_renovaciones_tablero(),
  fn_renovacion_registrar_borrador(uuid,text,jsonb,text,numeric,date,date), fn_contrato_liberar(uuid) from public, anon;
grant execute on function fn_renovaciones_de_mi_sede(), fn_renovacion_proponer(uuid,boolean,text), fn_renovacion_decidir(uuid,text,int),
  fn_causa_sede_guardar(uuid,text), fn_renovacion_bloqueo(uuid,int), fn_renovaciones_tablero(),
  fn_renovacion_registrar_borrador(uuid,text,jsonb,text,numeric,date,date), fn_contrato_liberar(uuid) to authenticated;

insert into migraciones_aplicadas (numero, nombre) values (633, 'la renovacion de contratos se prepara sola')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();
