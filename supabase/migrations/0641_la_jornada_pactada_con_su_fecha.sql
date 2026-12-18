-- ============================================================================
-- 0641 — La jornada pactada, con su fecha
-- ============================================================================
--
-- QUÉ PROMETE
--   Que Dynamic pueda saber, con fecha y con rastro, que una integrante de
--   planilla tiene PACTADA una jornada menor a la de siempre (hoy: 37 horas
--   semanales por S/ 1,300 en tres personas de Tienda TRU desde el 2027-01-01),
--   y que esa verdad se pueda preguntar desde un solo sitio. Esta migración NO
--   mueve plata: la planilla todavía no la lee (eso es la 0642, aparte, para
--   que cada una se pueda leer, probar y pegar por su cuenta).
--
--   Cinco piezas:
--     1. `jornadas_pactadas`: una fila por cada fecha en que se pacta o se deshace
--        una jornada; la vigente es la más reciente que ya empezó. Pactar de nuevo
--        la MISMA fecha sustituye esa fila (horas y motivo), y el valor anterior
--        queda en correcciones_auditoria.
--     2. `fn_set_jornada_pactada`: la ÚNICA puerta para escribirla. Solo DO o
--        admin, con motivo y rastro en correcciones_auditoria.
--     3. `fn_horas_programadas_dia(persona, fecha)`: cuántas horas le tocaban a
--        esa persona ese día. Es la cascada de siempre (turno del día → horario
--        por día → resumen legacy) escrita en SQL, porque hasta hoy solo existía
--        en TypeScript (`apps/web/lib/admin/jornada-esperada.ts`).
--     4. `fn_jornada_pactada_en(persona, desde, días)`: si esa persona tiene
--        jornada pactada en ese periodo, y cuántas horas le tocaban en total.
--        Es lo que la 0642 le va a preguntar a la planilla y al feriado: una sola
--        respuesta para los dos, que no se pueda escribir dos veces.
--     5. `horas_autorizadas` + `fn_autorizar_horas`: las horas que DO acuerda por
--        escrito con ella fuera de su horario (recuperar una hora, o un día
--        adicional). Son las únicas horas extra que la 0642 paga sola.
--
-- QUÉ ASUME
--   · Quien tiene jornada pactada cobra un sueldo mensual FIJO por esas horas
--     (S/ 1,300), y se le resta lo que no trabajó sin justificar. Cómo se resta
--     es de la 0642; aquí solo se guarda el pacto.
--   · Un periodo entero se rige por la jornada vigente a su CIERRE (la misma
--     lógica con que gratificación y CTS usan el sueldo del cierre, 0338). Por
--     eso un pacto «desde el 1 de enero» rige el periodo 29-dic → 28-ene entero.
--   · Solo vínculo `planilla`: no `sueldo_fijo` (ese ya cobra completo y no se le
--     resta nada), no practicante (tiene su propia base, 0573-0577) y no
--     preselección (`prueba`, que aunque cuenta como `en_planilla` se paga lo
--     trabajado: 0537/0555).
--   · «Ya se pagó» se mira POR GRUPO (periodo_grupo_pago), no solo por la marca del
--     periodo entero: el grupo de la persona puede estar pagado y congelado con el
--     periodo todavía abierto.
--   · «Qué le tocaba» DESPUÉS DEL CESE (que cierra el horario) es lo que decía el último
--     horario que hubo; así el divisor es el periodo ENTERO y quien cesa a mitad de
--     mes cobra lo trabajado hasta el cese entre el mes completo. Un hueco entre dos
--     horarios de alguien que sigue activa no se rellena: sin horario no le tocaba
--     nada (igual que en la pantalla y en las faltas) y no se la descuenta por eso.
--     Si no hay NINGÚN horario vigente al EMPEZAR el periodo, o solo turnos sueltos, no
--     hay divisor fiable: base 0 y la planilla paga como siempre. Por eso el horario de
--     enero se carga con fecha del primer día del periodo (29 de diciembre), no del
--     día del pacto.
--   · Quien entró a mitad del periodo no entra: su divisor tendría días sin
--     horario. Esa persona se paga como siempre hasta el periodo siguiente.
--   · Las horas autorizadas (`fn_autorizar_horas`) se piden ANTES de que ocurran: no se
--     acepta una fecha pasada ni a más de 90 días, ni anterior al ingreso. «Pacto
--     vigente» se mira como la planilla: el que rige el periodo (29 → 28) que
--     contiene esa fecha, así que el 30 de diciembre cuenta con un pacto «desde el 1 de
--     enero». Cualquier cambio —horas, tipo o motivo— deja rastro con lo anterior
--     completo, y `created_at` no se pisa: es la marca de cuándo se autorizó.
--   · Las dos tablas solo se escriben por sus funciones: un trigger rechaza todo
--     lo que no venga de un dueño de la base (como `fn_set_rol`, 0296). `service_role`
--     conserva el permiso de tabla, y sin el trigger saltaba el tope de 48 h y el rastro.
--   · Un horario con entrada = salida cuenta 24 h ese día, igual que en TypeScript:
--     es una captura equivocada, no una regla, y mueve plata con pacto. Se revisa en
--     Turnos, no aquí.
--   · `personas.jornada_semanal_horas` (0584) NO es esto. Esa es la referencia
--     de «Tu semana» y de disponibilidad, no tiene fecha, y la 0584 dice con
--     todas sus letras que no entra a planilla. Un número sin fecha que
--     reescribe periodos ya pagados es el accidente de `tasa_afp`.
--
-- DECIDÍ: una tabla propia con fecha de inicio y sin fecha de fin.
-- DESCARTÉ: una columna nueva en `asignaciones_salario`. Mezcla dos cosas que
--   cambian por separado (el sueldo y las horas), obliga a tocar `fn_set_salario`,
--   el cese y la reactivación, y toca una tabla que la planilla lee a cada rato.
--   Y descarté `fecha de fin`: con solo «desde» dos pactos nunca se solapan —el
--   estado imposible no se puede escribir—; deshacer un pacto es otra fila con
--   horas vacías.
-- SE ROMPE SI: DO carga el pacto de 37 h pero deja en Turnos un horario que suma
--   39 h. La 0642 divide por lo PROGRAMADO, así que la persona cobraría sus
--   S/ 1,300 por 39 h (cumpliendo 37, le descontaría 2). Por eso la 0642 deja
--   dicho en la fila de planilla cuántas horas se pactaron y cuántas se
--   programaron.
--
-- CÓMO SE REVIERTE
--   No hay nada que deshacer en la planilla, porque esta migración no la toca.
--   Para dejar a alguien sin pacto: desde la pantalla Disponibilidad con una sesión
--   de DO o admin («Cambiar» → «Deshacer el pacto»). La función exige sesión de la
--   app, así que NO se puede llamar desde el SQL Editor; en una emergencia ahí va:
--   `insert into jornadas_pactadas (persona_id, horas_semana, vigente_desde,
--   motivo) values (<persona>, null, <fecha>, '<motivo>')`. Para quitar todo: `drop function
--   fn_autorizar_horas(uuid,date,numeric,text,text); drop table horas_autorizadas; drop function
--   fn_jornada_pactada_en(uuid,date,int); drop function
--   fn_horas_programadas_dia(uuid,date); drop function
--   fn_set_jornada_pactada(uuid,numeric,date,text); drop table
--   jornadas_pactadas;` —solo mientras la 0642 no esté pegada.
-- ============================================================================

-- ── 1 · La tabla ─────────────────────────────────────────────────────────────
create table if not exists jornadas_pactadas (
  id            uuid primary key default gen_random_uuid(),
  persona_id    uuid not null references personas(id),
  -- null = «sin pacto desde esta fecha»: deshace el anterior.
  horas_semana  numeric(5,2) check (horas_semana is null or (horas_semana > 0 and horas_semana <= 48)),
  vigente_desde date not null,
  motivo        text not null check (length(btrim(motivo)) >= 5),
  asignado_por  uuid references personas(id),
  created_at    timestamptz not null default now(),
  -- Una sola fila por persona y fecha: dos pactos el mismo día no pueden existir.
  constraint jornadas_pactadas_una_por_dia unique (persona_id, vigente_desde)
);

comment on table jornadas_pactadas is
  'Jornada semanal PACTADA por contrato con una integrante de planilla (p. ej. 37 h por S/ 1,300). Una fila por cada cambio; la vigente es la más reciente que ya empezó, y horas_semana null la deshace. Solo se escribe con fn_set_jornada_pactada. La planilla la lee desde la 0642. 0641.';

alter table jornadas_pactadas enable row level security;

drop policy if exists jornadas_pactadas_select_admin_lider on jornadas_pactadas;
create policy jornadas_pactadas_select_admin_lider on jornadas_pactadas
  for select to authenticated using (fn_es_admin_o_lider() is true);

drop policy if exists jornadas_pactadas_select_propia on jornadas_pactadas;
create policy jornadas_pactadas_select_propia on jornadas_pactadas
  for select to authenticated using (persona_id = fn_persona_actual_id());

revoke all on jornadas_pactadas from anon, authenticated, public;
grant select on jornadas_pactadas to authenticated;

-- ── 2 · La puerta ────────────────────────────────────────────────────────────
create or replace function fn_set_jornada_pactada(p_persona_id uuid, p_horas numeric, p_desde date, p_motivo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_quien   uuid;
  v_antes   numeric;
  v_p       record;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo Desarrollo Organizacional o un administrador fija la jornada pactada.';
  end if;
  if p_motivo is null or length(btrim(p_motivo)) < 5 then
    raise exception 'Escribe el motivo del cambio (al menos 5 caracteres).';
  end if;
  if p_desde is null then
    raise exception 'Di desde qué fecha rige.';
  end if;
  if p_horas is not null and (p_horas <= 0 or p_horas > 48) then
    raise exception 'La jornada pactada va de más de 0 a 48 horas por semana.';
  end if;

  select id, estado, en_planilla, sueldo_fijo, tipo_vinculo into v_p from personas where id = p_persona_id;
  if not found then
    raise exception 'Persona inválida.';
  end if;
  if p_horas is not null then
    if v_p.estado = 'inactivo' then
      raise exception 'Esa persona ya no está activa.';
    end if;
    if v_p.tipo_vinculo is distinct from 'planilla' or v_p.sueldo_fijo is true then
      raise exception 'La jornada pactada es de quien está en planilla y cobra por horas: no de alguien en preselección, un practicante, un recibo por honorarios ni un sueldo fijo.';
    end if;
  end if;

  -- Un pacto con efecto sobre un periodo ya pagado reescribiría lo cobrado. «Pagado» es POR GRUPO
  -- desde la 0323: el periodo entero solo se marca pagado cuando lo están todos los grupos con gente,
  -- y mientras tanto el grupo de esta persona ya pudo cobrar y congelarse (así lo mira también
  -- `fn_fecha_en_periodo_pagado`). Se mira el periodo entero y el grupo de ella, y el estado legado.
  perform pg_advisory_xact_lock(hashtext('jornada_pactada:' || p_persona_id::text));
  if exists (select 1 from periodos_planilla pp
              where pp.fecha_fin >= p_desde
                and (pp.pagado_at is not null
                     or (pp.estado = 'pagado'
                         and not exists (select 1 from periodo_grupo_pago g where g.periodo_id = pp.id))
                     or exists (select 1 from periodo_grupo_pago g
                                 where g.periodo_id = pp.id and g.grupo = v_p.tipo_vinculo and g.estado = 'pagado'))) then
    raise exception 'Esa fecha toca un periodo que ya se pagó. Usa una fecha posterior al último periodo pagado.';
  end if;

  v_quien := fn_persona_actual_id();
  if v_quien is null then
    raise exception 'No puedo identificar quién hace el cambio, así que no puedo auditarlo.';
  end if;

  select jp.horas_semana into v_antes
    from jornadas_pactadas jp
   where jp.persona_id = p_persona_id and jp.vigente_desde <= p_desde
   order by jp.vigente_desde desc limit 1;

  insert into jornadas_pactadas (persona_id, horas_semana, vigente_desde, motivo, asignado_por)
  values (p_persona_id, p_horas, p_desde, btrim(p_motivo), v_quien)
  on conflict (persona_id, vigente_desde)
  do update set horas_semana = excluded.horas_semana, motivo = excluded.motivo,
                asignado_por = excluded.asignado_por, created_at = now();

  insert into correcciones_auditoria (persona_id, campo_modificado, valor_anterior, valor_nuevo, motivo, corregido_por)
  values (p_persona_id, 'jornadas_pactadas.horas_semana', v_antes::text, p_horas::text,
          btrim(p_motivo) || ' — Rige desde ' || to_char(p_desde, 'DD/MM/YYYY') || '.', v_quien);
end;
$$;

comment on function fn_set_jornada_pactada(uuid, numeric, date, text) is
  'Pacta (o deshace, con horas null) la jornada semanal de una integrante de planilla desde una fecha. Solo DO o admin, con motivo y rastro; no se puede fijar sobre un periodo ya pagado. 0641.';

revoke all on function fn_set_jornada_pactada(uuid, numeric, date, text) from public, anon;
grant execute on function fn_set_jornada_pactada(uuid, numeric, date, text) to authenticated;

-- ── 3 · Cuántas horas le tocaban ese día ─────────────────────────────────────
-- Espejo de esperadoDelDia (apps/web/lib/admin/jornada-esperada.ts), que es la
-- cascada canónica: el turno puntual del día manda; si no hay turno, el horario
-- base por día (un día AUSENTE del jsonb es descanso, y eso es una respuesta);
-- y solo si el horario no tiene jsonb, el resumen legacy con sus días
-- laborables. El refrigerio es el del día en el horario base, y si el día no lo
-- dice, el resumen del tramo. Si la salida no es posterior a la entrada se
-- asume que cruza la medianoche. Sin horario cargado: 0 (y es una respuesta
-- distinta de «descanso» para quien la lee, porque la 0642 avisa).
create or replace function fn_horas_programadas_dia(p_persona uuid, p_fecha date)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_h     record;
  v_t     record;
  v_dow   text := extract(dow from p_fecha)::int::text;   -- 0 = domingo … 6 = sábado
  v_dia   jsonb;
  v_e     time;
  v_s     time;
  v_r     int;
  v_min   int;
begin
  select ha.horario_por_dia, ha.hora_entrada, ha.hora_salida, ha.dias_laborables, ha.almuerzo_min_minutos
    into v_h
    from horarios_asignados ha
   where ha.persona_id = p_persona
     and ha.vigente_desde <= p_fecha
     and (ha.vigente_hasta is null or ha.vigente_hasta >= p_fecha)
   order by ha.vigente_desde desc limit 1;
  if not found then
    -- Después del CESE el horario se cierra (fn_cese_aplicar): rige el último que hubo, para que el divisor sea el
    -- periodo ENTERO y quien cesa a mitad de mes cobre lo trabajado hasta el cese entre el mes completo.
    -- Un hueco de una persona que sigue activa NO se rellena: sin horario no le tocaba nada, igual que en la pantalla,
    -- en las faltas y en TypeScript (`horarioVigente`). Rellenarlo la descontaría por días que nadie le programó.
    if not exists (select 1 from personas pe where pe.id = p_persona and pe.fecha_cese is not null and p_fecha > pe.fecha_cese) then
      return 0;
    end if;
    select ha.horario_por_dia, ha.hora_entrada, ha.hora_salida, ha.dias_laborables, ha.almuerzo_min_minutos
      into v_h
      from horarios_asignados ha
     where ha.persona_id = p_persona and ha.vigente_desde <= p_fecha
     order by ha.vigente_desde desc limit 1;
    if not found then
      return 0;
    end if;
  end if;

  v_dia := case when v_h.horario_por_dia is not null then v_h.horario_por_dia -> v_dow end;
  v_r   := coalesce(nullif(v_dia ->> 'r', '')::int, v_h.almuerzo_min_minutos, 0);

  -- 1 · El turno del día manda.
  select t.hora_entrada, t.hora_salida, t.es_descanso into v_t
    from turnos t where t.persona_id = p_persona and t.fecha = p_fecha;
  if found then
    if v_t.es_descanso then return 0; end if;
    if v_t.hora_entrada is not null then
      v_e := v_t.hora_entrada;
      v_s := coalesce(v_t.hora_salida, nullif(v_dia ->> 's', '')::time, v_h.hora_salida);
      if v_s is null then return 0; end if;
    end if;
  end if;

  if v_e is null then
    if v_h is null or (v_h.horario_por_dia is null and v_h.hora_entrada is null) then
      return 0;                                           -- sin horario: no se sabe
    end if;
    -- 2 · El horario base por día. Un día ausente es descanso.
    if v_h.horario_por_dia is not null then
      -- Una entrada o una salida VACÍA ("") es «no hay», igual que en TypeScript: el RPC del
      -- horario la deja guardar, y un cast de "" a time tiraría abajo la planilla de todos.
      if v_dia is null or nullif(v_dia ->> 'e', '') is null then return 0; end if;
      v_e := (v_dia ->> 'e')::time;
      v_s := nullif(v_dia ->> 's', '')::time;
    else
      -- 3 · El resumen legacy.
      if v_h.dias_laborables is null or not (v_dow::int = any (v_h.dias_laborables)) then return 0; end if;
      v_e := v_h.hora_entrada;
      v_s := v_h.hora_salida;
    end if;
    if v_s is null then return 0; end if;
  end if;

  v_min := (extract(epoch from (v_s - v_e)) / 60)::int;
  if v_min <= 0 then v_min := v_min + 24 * 60; end if;
  return greatest(0, (v_min - greatest(0, v_r))::numeric / 60.0);
end;
$$;

comment on function fn_horas_programadas_dia(uuid, date) is
  'Horas que le tocaban a una persona un día (ya sin refrigerio): turno del día → horario por día → resumen legacy. Espejo SQL de esperadoDelDia (jornada-esperada.ts); si cambia una, cambia la otra. 0 si descansa o si no hay horario. Interna: solo la llaman la planilla y el feriado. 0641.';

-- ── 4 · ¿Tiene jornada pactada este periodo, y de cuántas horas en total? ───
-- Devuelve UNA fila si la persona tiene un pacto vigente al cierre del periodo y
-- cumple las condiciones de arriba; ninguna si no. `base_periodo` es la suma de
-- las horas que le tocaban cada día del periodo ENTERO: es el divisor del
-- sueldo. Si es 0 (no hay horario cargado) la 0642 no aplica el pacto y avisa.
create or replace function fn_jornada_pactada_en(p_persona uuid, p_ini date, p_dias int)
returns table (horas_semana numeric, base_periodo numeric)
language sql
stable
rows 1   -- una fila a lo sumo: sin esto el planificador cree que son mil por persona y encarece el plan de toda la planilla
security definer
set search_path = public
as $$
  select jp.horas_semana,
         -- Sin ningún horario vigente al empezar el periodo (cargado tarde, o solo hay turnos sueltos) el
         -- divisor sería de la mitad del mes: base 0, y la 0642 paga como siempre y lo avisa.
         case when exists (select 1 from horarios_asignados ha
                            where ha.persona_id = p_persona and ha.vigente_desde <= p_ini)
              then (select coalesce(sum(fn_horas_programadas_dia(p_persona, g::date)), 0)
                      from generate_series(p_ini, p_ini + p_dias - 1, interval '1 day') g)
              else 0 end as base_periodo
    from personas pe
    cross join lateral (
      select j.horas_semana
        from jornadas_pactadas j
       where j.persona_id = pe.id and j.vigente_desde <= (p_ini + p_dias - 1)
       order by j.vigente_desde desc limit 1
    ) jp
   where pe.id = p_persona
     and jp.horas_semana is not null
     and pe.tipo_vinculo = 'planilla'
     and pe.sueldo_fijo is not true
     and pe.fecha_ingreso <= p_ini;
$$;

comment on function fn_jornada_pactada_en(uuid, date, int) is
  'Si la persona tiene jornada pactada en el periodo que empieza en p_ini y dura p_dias: sus horas semanales pactadas y la suma de horas que le tocaban en el periodo entero. Ninguna fila si no aplica. Interna: la 0642 la usa desde la planilla y desde el feriado. 0641.';

-- ── 5 · Las horas que se autorizan por escrito ──────────────────────────────
-- El contrato dice que quien tiene jornada pactada no trabaja fuera de su horario
-- salvo acuerdo escrito previo: recuperar una hora que debía (cláusula de permisos)
-- o un día adicional autorizado. Esas horas SE PAGAN a la hora base de su periodo —
-- y por eso compensan lo descontado—, pero solo las que alguien autorizó aquí. Lo que
-- marque sin acuerdo se informa y no se paga solo (0642).
--   · Una fila por persona y fecha: sustituirla es corregirla, y el valor anterior queda
--     en correcciones_auditoria. Anularla es mandar las horas en null.
--   · Tope: lo programado más lo autorizado de esa semana (lunes a domingo) no pasa
--     de 48 h. Pasadas las 48 h ya no es una hora base sino sobretiempo, y ese camino
--     tiene su propio recargo (0185): no se abre por esta puerta.
--   · No se registra sobre un grupo ya pagado ni sobre quien no tiene pacto vigente
--     ese día: sin pacto, la planilla ya paga lo marcado y esto no significa nada.
create table if not exists horas_autorizadas (
  id           uuid primary key default gen_random_uuid(),
  persona_id   uuid not null references personas(id),
  fecha        date not null,
  horas        numeric(4,2) not null check (horas > 0 and horas <= 12),
  tipo         text not null check (tipo in ('recuperacion', 'dia_adicional')),
  motivo       text not null check (length(btrim(motivo)) >= 5),
  asignado_por uuid references personas(id),
  created_at   timestamptz not null default now(),
  constraint horas_autorizadas_una_por_dia unique (persona_id, fecha)
);

comment on table horas_autorizadas is
  'Horas que se pueden pagar a quien tiene jornada pactada además de las que le programaron: recuperación de horas o día adicional, acordadas por escrito antes. Una fila por persona y fecha; solo se escribe con fn_autorizar_horas. 0641.';

alter table horas_autorizadas enable row level security;

drop policy if exists horas_autorizadas_select_admin_lider on horas_autorizadas;
create policy horas_autorizadas_select_admin_lider on horas_autorizadas
  for select to authenticated using (fn_es_admin_o_lider() is true);

drop policy if exists horas_autorizadas_select_propia on horas_autorizadas;
create policy horas_autorizadas_select_propia on horas_autorizadas
  for select to authenticated using (persona_id = fn_persona_actual_id());

revoke all on horas_autorizadas from anon, authenticated, public;
grant select on horas_autorizadas to authenticated;

create or replace function fn_autorizar_horas(p_persona_id uuid, p_fecha date, p_horas numeric, p_tipo text, p_motivo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_quien  uuid;
  v_p      record;
  v_antes  numeric;
  v_sem    date;
  v_prog   numeric;
  v_aut    numeric;
  v_fin    date;
  v_tipo_antes text;
  v_mot_antes  text;
  v_ing    date;
  v_hoy    date := (now() at time zone 'America/Lima')::date;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo Desarrollo Organizacional o un administrador autoriza horas.';
  end if;
  if p_motivo is null or length(btrim(p_motivo)) < 5 then
    raise exception 'Escribe el motivo, con lo que se acordó por escrito (al menos 5 caracteres).';
  end if;
  if p_fecha is null or p_fecha in ('infinity', '-infinity') then
    raise exception 'Di para qué fecha son las horas.';
  end if;
  p_horas := round(p_horas, 2);   -- la tabla guarda 2 decimales: el rastro y la tope hablan de lo MISMO
  if p_horas is not null then
    if p_fecha < v_hoy then
      raise exception 'Las horas se autorizan antes de que ocurran: esa fecha ya pasó. Si hay que pagar algo de un día pasado, DO lo agrega como bono.';
    end if;
    if p_fecha > v_hoy + 90 then
      raise exception 'Esa fecha está a más de 90 días: revisa el año.';
    end if;
    if p_horas <= 0 or p_horas > 12 then
      raise exception 'Las horas autorizadas van de más de 0 a 12 por día.';
    end if;
    if p_tipo is null or p_tipo not in ('recuperacion', 'dia_adicional') then
      raise exception 'Di si son horas recuperadas o un día adicional.';
    end if;
  end if;

  select id, estado, tipo_vinculo, fecha_ingreso into v_p from personas where id = p_persona_id;
  if not found then
    raise exception 'Persona inválida.';
  end if;

  perform pg_advisory_xact_lock(hashtext('jornada_pactada:' || p_persona_id::text));

  if p_horas is not null then
    if v_p.estado = 'inactivo' then
      raise exception 'Esa persona ya no está activa.';
    end if;
    if v_p.fecha_ingreso is not null and p_fecha < v_p.fecha_ingreso then
      raise exception 'Esa fecha es anterior a su ingreso.';
    end if;
    -- Solo quien tiene pacto en el periodo que contiene ese día. La planilla rige el periodo ENTERO por el pacto
    -- vigente al día en que TERMINA (29 → 28), así que el 30 de diciembre cuenta con un pacto «desde el 1 de enero».
    v_fin := case when extract(day from p_fecha) <= 28
                  then date_trunc('month', p_fecha)::date + 27
                  else (date_trunc('month', p_fecha) + interval '1 month')::date + 27 end;
    if coalesce((select j.horas_semana from jornadas_pactadas j
                  where j.persona_id = p_persona_id and j.vigente_desde <= v_fin
                  order by j.vigente_desde desc limit 1), 0) <= 0 then
      raise exception 'Esa persona no tiene jornada pactada en ese periodo: sin pacto se le paga lo que marca, y esto no hace falta.';
    end if;
  end if;

  -- El periodo que contiene la fecha ya pagado, por grupo (misma lectura que fn_set_jornada_pactada).
  if exists (select 1 from periodos_planilla pp
              where p_fecha between pp.fecha_ini and pp.fecha_fin
                and (pp.pagado_at is not null
                     or (pp.estado = 'pagado'
                         and not exists (select 1 from periodo_grupo_pago g where g.periodo_id = pp.id))
                     or exists (select 1 from periodo_grupo_pago g
                                 where g.periodo_id = pp.id and g.grupo = v_p.tipo_vinculo and g.estado = 'pagado'))) then
    raise exception 'Esa fecha está en un periodo que ya se pagó.';
  end if;

  if p_horas is not null then
    v_sem := p_fecha - (extract(isodow from p_fecha)::int - 1);
    select coalesce(sum(fn_horas_programadas_dia(p_persona_id, (v_sem + g)::date)), 0)
      into v_prog from generate_series(0, 6) g;
    select coalesce(sum(a.horas), 0) into v_aut from horas_autorizadas a
     where a.persona_id = p_persona_id and a.fecha between v_sem and v_sem + 6 and a.fecha <> p_fecha;
    if round(v_prog, 2) + v_aut + p_horas > 48 then
      raise exception 'Con estas horas esa semana pasaría de 48 h (% programadas + % ya autorizadas + % nuevas). Pasadas las 48 h es sobretiempo y no se autoriza por aquí.',
        round(v_prog, 2), round(v_aut, 2), p_horas;
    end if;
  end if;

  v_quien := fn_persona_actual_id();
  if v_quien is null then
    raise exception 'No puedo identificar quién hace el cambio, así que no puedo auditarlo.';
  end if;

  select a.horas, a.tipo, a.motivo into v_antes, v_tipo_antes, v_mot_antes
    from horas_autorizadas a where a.persona_id = p_persona_id and a.fecha = p_fecha;

  if p_horas is null then
    delete from horas_autorizadas where persona_id = p_persona_id and fecha = p_fecha;
  else
    insert into horas_autorizadas (persona_id, fecha, horas, tipo, motivo, asignado_por)
    values (p_persona_id, p_fecha, p_horas, p_tipo, btrim(p_motivo), v_quien)
    on conflict (persona_id, fecha)
    -- created_at NO se pisa: es la única marca de cuándo se autorizó por primera vez (la autorización es previa).
    do update set horas = excluded.horas, tipo = excluded.tipo, motivo = excluded.motivo,
                  asignado_por = excluded.asignado_por;
  end if;

  -- Cualquier cambio deja rastro —horas, tipo o motivo—, con lo anterior completo: el motivo guarda lo acordado por escrito.
  if v_antes is distinct from p_horas or v_tipo_antes is distinct from p_tipo or v_mot_antes is distinct from btrim(p_motivo) then
    insert into correcciones_auditoria (persona_id, campo_modificado, valor_anterior, valor_nuevo, motivo, corregido_por)
    values (p_persona_id, 'horas_autorizadas.horas',
            case when v_antes is null then null else v_antes::text || ' h (' || v_tipo_antes || '): ' || v_mot_antes end,
            case when p_horas is null then null else p_horas::text || ' h (' || p_tipo || ')' end,
            btrim(p_motivo) || ' — Para el ' || to_char(p_fecha, 'DD/MM/YYYY') ||
            case when p_horas is null then ' (anulada).' else '.' end, v_quien);
  end if;
end;
$$;

comment on function fn_autorizar_horas(uuid, date, numeric, text, text) is
  'Autoriza (o anula, con horas null) horas que una integrante con jornada pactada puede trabajar fuera de su horario ese día: recuperación o día adicional, acordadas por escrito. Solo DO o admin, con motivo y rastro; tope de 48 h semanales; no sobre un periodo ya pagado. La 0642 las paga a la hora base. 0641.';

revoke all on function fn_autorizar_horas(uuid, date, numeric, text, text) from public, anon;
grant execute on function fn_autorizar_horas(uuid, date, numeric, text, text) to authenticated;

-- Las dos tablas de la jornada se escriben SOLO por sus funciones (molde de 0261/0295/0342): un trigger rechaza
-- cualquier escritura que no venga de un dueño de la base. Sin esto, service_role (que conserva INSERT en ambas)
-- saltaba el tope de 48 h, la exigencia de pacto, el periodo pagado y el rastro, y la planilla lo pagaba (medido).
-- `current_user` distingue «lo hizo una función interna» (SECURITY DEFINER, dueña postgres) de «lo hizo un cliente por la
-- API». El SQL Editor corre como postgres y pasa: es la salida de emergencia que documenta el encabezado.
create or replace function fn_bloquear_escritura_directa_jornada()
returns trigger
language plpgsql
as $$
begin
  if current_user <> 'postgres' then
    raise exception 'La escritura directa en % no está permitida: se cambia con fn_set_jornada_pactada o fn_autorizar_horas, que dejan rastro y respetan los topes.', tg_table_name;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_jornadas_pactadas_solo_por_funcion on jornadas_pactadas;
create trigger trg_jornadas_pactadas_solo_por_funcion
  before insert or update or delete on jornadas_pactadas
  for each row execute function fn_bloquear_escritura_directa_jornada();
drop trigger if exists trg_jornadas_pactadas_sin_truncate on jornadas_pactadas;
create trigger trg_jornadas_pactadas_sin_truncate
  before truncate on jornadas_pactadas
  for each statement execute function fn_bloquear_escritura_directa_jornada();

drop trigger if exists trg_horas_autorizadas_solo_por_funcion on horas_autorizadas;
create trigger trg_horas_autorizadas_solo_por_funcion
  before insert or update or delete on horas_autorizadas
  for each row execute function fn_bloquear_escritura_directa_jornada();
drop trigger if exists trg_horas_autorizadas_sin_truncate on horas_autorizadas;
create trigger trg_horas_autorizadas_sin_truncate
  before truncate on horas_autorizadas
  for each statement execute function fn_bloquear_escritura_directa_jornada();

-- Internas: ni la API ni el navegador las llaman. Misma defensa que el núcleo de
-- planilla (0269): revoke + la lista que lee una prueba.
revoke all on function fn_horas_programadas_dia(uuid, date) from public, anon, authenticated;
revoke all on function fn_jornada_pactada_en(uuid, date, int) from public, anon, authenticated;

insert into funciones_nunca_para_authenticated (funcion, motivo) values
  ('fn_horas_programadas_dia', 'Revela el horario de cualquier persona. Solo la llaman la planilla y el feriado, que ya verificaron quién es.'),
  ('fn_jornada_pactada_en',    'Revela la jornada pactada de cualquier persona. Solo la llaman la planilla y el feriado, que ya verificaron quién es.')
on conflict (funcion) do nothing;

insert into migraciones_aplicadas (numero, nombre)
values (641, 'la_jornada_pactada_con_su_fecha')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

-- ── COMPROBACIÓN ────────────────────────────────────────────────────────────
-- Una fila. Lo que tiene que decir:
--   tabla = true · tabla_horas = true · filas = 0 · internas_cerradas = true · registro = '641 la_jornada_pactada_con_su_fecha'
select
  to_regclass('public.jornadas_pactadas') is not null as tabla,
  to_regclass('public.horas_autorizadas') is not null as tabla_horas,
  (select count(*) from jornadas_pactadas) as filas,
  not has_function_privilege('authenticated', 'fn_horas_programadas_dia(uuid, date)', 'execute')
    and not has_function_privilege('authenticated', 'fn_jornada_pactada_en(uuid, date, int)', 'execute') as internas_cerradas,
  (select numero || ' ' || nombre from migraciones_aplicadas where numero = 641) as registro;
