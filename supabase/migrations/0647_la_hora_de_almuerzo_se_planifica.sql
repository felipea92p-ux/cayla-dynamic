-- ============================================================================
-- 0647 — La hora de almuerzo se planifica
-- ============================================================================
--
-- QUÉ PROMETE
--   Que la líder de equipo (o DO) pueda dejar escrito a qué hora almuerza una
--   persona un día. Con eso, el mapa de Horarios deja de contar en piso a quien
--   está en refrigerio y el mediodía dice cuánta gente hay de verdad.
--
--   Es un PLAN. No cambia horas, turnos, jornadas ni pago: no llama a
--   fn_recalcular_jornada ni toca la tabla turnos. El refrigerio que se descuenta
--   en la planilla sigue saliendo de donde salía.
--
-- POR QUÉ HACE FALTA
--   Dynamic guardaba cuántos MINUTOS dura el refrigerio de cada quien, nunca a
--   qué HORA empieza. Medido el 2026-12-26 con el horario de diciembre de Tienda
--   TRU (12 personas, 14 al 31): sin restar el almuerzo, 47 de las 68 casillas de
--   12:00 a 16:00 dicen más gente de la que hay, hasta cinco personas de más.
--
-- QUÉ ASUME
--   · Un almuerzo por día y por persona.
--   · Cuánto dura lo sigue diciendo su horario (`horario_por_dia[día].r`, y si no,
--     `almuerzo_min_minutos`). Aquí se guarda SOLO la hora en que empieza: con la
--     duración escrita en dos sitios, un día dirían cosas distintas.
--
-- DECIDÍ (con Felipe, 2026-12-26)
--   · Guardarla antes de construir el mapa, y no después.
--   · De hoy en adelante, y las mismas reglas de quién puede que el almacén
--     (0579): la líder planifica a toda su sede, incluida ella; admin y Líder DO,
--     cualquier sede; nadie el de un admin o Líder DO salvo ellos mismos.
--
-- DESCARTÉ
--   · Una columna en turnos: el turno decide tardanzas, faltas y auto-cierre. Ahí
--     obligaba a reescribir fn_set_turno, fn_set_descanso y fn_quitar_turno, y a
--     pedir su md5 a producción, para algo que no toca el pago.
--   · Validar aquí que caiga dentro del turno: la cascada turno → horario base vive
--     en fn_recalcular_jornada y en jornada-esperada.ts, y escribirla otra vez es
--     la quinta copia que CLAUDE.md prohíbe. La pantalla lo valida al guardar, y
--     un almuerzo fuera del turno se IGNORA al leer, como el almacén.
--   · Copiarlo con «Copiar semana anterior»: esa función no se toca aquí.
--
-- ESTADOS QUE NUNCA DEBEN EXISTIR (y quién lo impide)
--   · Dos almuerzos de una persona el mismo día → la llave primaria.
--   · Una fila sin hora → NOT NULL. Sin fila = no se sabe a qué hora almuerza.
--   · Un plan escrito sin pasar por la función → nadie tiene privilegio de
--     escritura (revoke all).
--
-- SE ROMPE SI
--   · Alguien lee esta tabla para calcular horas o pago: es un plan, no lo que pasó.
--
-- CÓMO SE REVIERTE
--   drop function if exists fn_set_almuerzo_del_dia(uuid, date, time);
--   drop table if exists almuerzos_planificados;
--   delete from migraciones_aplicadas where numero = 647;
--   (Las filas de correcciones_auditoria con campo 'turnos.almuerzo' se quedan:
--   son historia.)
--
-- CÓMO SE COMPRUEBA
--   La consulta del final devuelve una fila con todo en true y
--   «647 · la_hora_de_almuerzo_se_planifica».
--
-- No reescribe ninguna función existente: no lleva md5 de partida. Crea una sola
-- tabla nueva y no altera ninguna en uso: se pega entera.
-- ============================================================================

-- ── 1 · La tabla ─────────────────────────────────────────────────────────────

create table if not exists almuerzos_planificados (
  persona_id  uuid not null references personas(id),
  fecha       date not null,
  desde       time not null,
  creado_por  uuid not null references personas(id),
  created_at  timestamptz not null default now(),
  primary key (persona_id, fecha)
);

comment on table almuerzos_planificados is
  'A qué hora empieza el almuerzo PLANIFICADO de una persona en un día. Cuánto dura lo dice su horario. '
  'Sin fila = no se sabe. No toca horas ni pago. Se escribe solo por fn_set_almuerzo_del_dia (0647).';

create index if not exists idx_almuerzos_planificados_fecha on almuerzos_planificados (fecha);

-- ── 2 · Quién la lee (RLS) y quién la escribe (nadie, salvo la función) ──────
-- Cada política pregunta quién es la cuenta con (select …): una vez por consulta
-- y no una por fila (0645, ADR 0009).

alter table almuerzos_planificados enable row level security;

drop policy if exists almuerzos_select_admin_lider on almuerzos_planificados;
create policy almuerzos_select_admin_lider on almuerzos_planificados
  for select to authenticated
  using ((select fn_es_admin_o_lider()));

drop policy if exists almuerzos_select_supervisor on almuerzos_planificados;
create policy almuerzos_select_supervisor on almuerzos_planificados
  for select to authenticated
  using ((select fn_rol_actual()) = 'supervisor_sede'
         and persona_id in (select id from personas where sede_base_id = (select fn_sede_actual_persona())));

drop policy if exists almuerzos_select_propia on almuerzos_planificados;
create policy almuerzos_select_propia on almuerzos_planificados
  for select to authenticated
  using (persona_id = (select fn_persona_actual_id()));

revoke all on almuerzos_planificados from anon, authenticated, public;
grant select on almuerzos_planificados to authenticated;

-- ── 3 · La única puerta de escritura ─────────────────────────────────────────

create or replace function fn_set_almuerzo_del_dia(
  p_persona_id uuid,
  p_fecha      date,
  p_desde      time
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_editor_id   uuid;
  v_editor_rol  rol_usuario;
  v_editor_sede uuid;
  v_obj_rol     rol_usuario;
  v_obj_sede    uuid;
  v_obj_activa  boolean;
  v_antes       time;
begin
  -- Un solo plan a la vez por persona y día.
  perform pg_advisory_xact_lock(hashtext('fn_set_almuerzo_del_dia:' || p_persona_id::text || ':' || p_fecha::text));

  -- Quién planifica: activa, y con un rol que puede.
  select id, rol, sede_base_id into v_editor_id, v_editor_rol, v_editor_sede
    from personas where auth_user_id = auth.uid() and estado = 'activo';
  if v_editor_rol is null then
    raise exception 'No autorizado.';
  end if;

  select rol, sede_base_id, (estado = 'activo') into v_obj_rol, v_obj_sede, v_obj_activa
    from personas where id = p_persona_id;
  if v_obj_activa is not true then
    raise exception 'Esa persona no está activa: no se le puede planificar el almuerzo.';
  end if;

  if v_editor_rol in ('admin', 'lider_do') then
    null; -- cualquier sede
  elsif v_editor_rol = 'supervisor_sede' then
    if v_obj_sede is distinct from v_editor_sede then
      raise exception 'Solo puedes planificar el almuerzo de tu propia sede.';
    end if;
    if v_obj_rol in ('admin', 'lider_do') and p_persona_id is distinct from v_editor_id then
      raise exception 'No puedes planificar el almuerzo de un administrador.';
    end if;
  else
    raise exception 'Tu rol no permite planificar el almuerzo.';
  end if;

  if p_fecha is null or p_fecha < fn_hoy_lima() then
    raise exception 'El almuerzo se planifica de hoy en adelante: ese día ya pasó.';
  end if;

  select desde into v_antes from almuerzos_planificados where persona_id = p_persona_id and fecha = p_fecha;
  if v_antes is not distinct from p_desde then
    return; -- nada cambió: ni se escribe ni se deja rastro
  end if;

  if p_desde is null then
    delete from almuerzos_planificados where persona_id = p_persona_id and fecha = p_fecha;
  else
    insert into almuerzos_planificados (persona_id, fecha, desde, creado_por)
    values (p_persona_id, p_fecha, p_desde, v_editor_id)
    on conflict (persona_id, fecha)
      do update set desde = excluded.desde, creado_por = excluded.creado_por, created_at = now();
  end if;

  insert into correcciones_auditoria
    (marcaje_id, persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
  values (null, p_persona_id, 'turnos.almuerzo',
          coalesce(to_char(v_antes, 'HH24:MI'), 'Sin hora'), coalesce(to_char(p_desde, 'HH24:MI'), 'Sin hora'), v_editor_id,
          'Almuerzo del ' || to_char(p_fecha, 'DD/MM/YYYY')
          || ' planificado desde Horarios. No cambia sus horas, su turno ni su pago.');
end;
$$;

comment on function fn_set_almuerzo_del_dia(uuid, date, time) is
  'Anota a qué hora almuerza una persona un día, o la borra con null. De hoy en adelante. Deja rastro en '
  'correcciones_auditoria (turnos.almuerzo). No toca turnos ni jornadas. 0647.';

revoke execute on function fn_set_almuerzo_del_dia(uuid, date, time) from public, anon;
grant execute on function fn_set_almuerzo_del_dia(uuid, date, time) to authenticated;

-- ── 4 · El mapa se entera al instante (0604) ─────────────────────────────────
select fn_tiempo_real_vigilar('public.almuerzos_planificados', 'horarios');

-- ── 5 · Registro ─────────────────────────────────────────────────────────────
insert into migraciones_aplicadas (numero, nombre) values (647, 'la_hora_de_almuerzo_se_planifica')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

select
  to_regclass('public.almuerzos_planificados') is not null                                      as la_tabla_existe,
  (select relrowsecurity from pg_class where oid = 'public.almuerzos_planificados'::regclass)   as tiene_rls,
  (select count(*) = 3 from pg_policy where polrelid = 'public.almuerzos_planificados'::regclass) as tres_politicas,
  not has_table_privilege('authenticated', 'public.almuerzos_planificados', 'INSERT')           as nadie_escribe_directo,
  to_regprocedure('fn_set_almuerzo_del_dia(uuid,date,time)') is not null                        as la_funcion_existe,
  (select count(*) = 3 from pg_trigger where tgrelid = 'public.almuerzos_planificados'::regclass and tgname like 'tiempo_real_%') as avisa_al_instante,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 647)              as registro;
