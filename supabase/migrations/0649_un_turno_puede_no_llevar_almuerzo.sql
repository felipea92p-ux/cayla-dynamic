-- ============================================================================
-- 0649 — Un turno puede no llevar almuerzo
-- ============================================================================
--
-- QUÉ PROMETE
--   Que la líder de equipo (o DO) pueda decir, para UN día, si la persona almuerza
--   o no dentro de su turno. Quien sale a las 14:15 almuerza después, en su casa:
--   ese día su turno es corrido y las horas que le tocan son las del turno entero.
--   Y al revés: a quien su horario no le da almuerzo, dárselo el día que se queda
--   más tiempo.
--
-- POR QUÉ HACE FALTA
--   El refrigerio vive en el horario base, por día de la semana (`horario_por_dia
--   [día].r`), y un turno puntual no puede cambiarlo: solo pisa la entrada y la
--   salida. Un turno puntual de 07:45 a 14:15 sobre un horario con 60 min de
--   refrigerio se contaba de 5.5 h, y son 6.5.
--
-- ESTO SÍ TOCA PLATA, PARA QUIEN TIENE JORNADA PACTADA (0641, 0642)
--   Su pago se divide entre las horas que le tocaban en el periodo, y el tope de
--   cada día es lo que le tocaba ESE día: las dos cosas salen de
--   `fn_horas_programadas_dia`. Con el refrigerio del horario restado a un turno
--   corrido, una hora de tardanza ese día no se descontaba (trabajó 5.5 de «5.5»)
--   y cada hora del periodo valía de más. Para todos los demás el pago sale de lo
--   marcado y esto no mueve ni un céntimo.
--
-- QUÉ CAMBIA
--   1. `almuerzos_planificados.minutos`: null = lo dice su horario (como hasta
--      hoy) · 0 = ese día no almuerza · 45 a 120 = cuánto almuerza ese día.
--      `desde` pasa a admitir null: «almuerza, pero no se sabe a qué hora».
--   2. `fn_set_almuerzo_del_dia` gana un cuarto argumento, `p_minutos`, con valor
--      por defecto: la pantalla que hoy está publicada la llama con tres y sigue
--      funcionando igual entre que esto se pega y que se fusiona la nueva.
--   3. `fn_horas_programadas_dia` pregunta primero por esos minutos. Es el espejo
--      de `esperadoDelDia` (jornada-esperada.ts), que cambia en el mismo PR.
--
-- QUÉ ASUME
--   · Que la pantalla escribe además el turno puntual cuando cambia si almuerza.
--     `fn_recalcular_jornada` no lee esta tabla: en un día con turno puntual ya
--     mide contra el turno entero (0446), y en uno sin turno restaría el
--     refrigerio del horario y diría «1 h de tiempo adicional» a quien hizo
--     exactamente su turno. Así no se reescribe la función más delicada del
--     sistema para esto.
--   · 45 minutos es el mínimo legal del refrigerio (D.S. 007-2002-TR, art. 7).
--
-- DECIDÍ
--   · Un solo número que pisa al del horario, igual que un turno pisa la entrada
--     y la salida. No es «la duración escrita en dos sitios» que la 0647 evitó:
--     mientras nadie lo decide queda en null y manda el horario.
--   · Cambiar los minutos pide lo mismo que cambiar un turno: la líder no puede
--     en el suyo, y nadie en un periodo ya pagado. Mover solo la hora sigue libre.
--
-- DESCARTÉ
--   · Una marca sí/no: no servía para dar almuerzo el día que el horario no lo
--     lleva, porque faltaba saber de cuánto.
--   · Una columna en `turnos`: lo mismo que ya descartó la 0647 (cuatro funciones
--     que escriben turnos, y «Copiar la semana anterior»).
--
-- ESTADOS QUE NUNCA DEBEN EXISTIR (y quién lo impide)
--   · «No almuerza» con hora de almuerzo, o una fila que no dice nada → los check.
--
-- SE ROMPE SI
--   · Cambia la cascada en TypeScript y no aquí, o al revés (0641).
--   · Alguien copia una semana: los almuerzos no se copian (pendiente de la 0647),
--     y con ellos se queda el «no almuerza». Si es de todas las semanas, va en el
--     horario base con «De aquí en adelante».
--
-- md5 de partida (PRODUCCIÓN, 2026-12-28, iguales a los del repositorio):
--   fn_horas_programadas_dia  0451efc3699ce2925cd9db3045de5b46  (3273, de la 0641)
--   fn_set_almuerzo_del_dia   05ea47faa2dabb2bdb50773ffd07fe61  (2680, de la 0647)
--
-- CÓMO SE REVIERTE
--   Repegar `fn_horas_programadas_dia` de la 0641; `drop function
--   fn_set_almuerzo_del_dia(uuid, date, time, int);` y repegar la de la 0647;
--   `delete from almuerzos_planificados where desde is null;` y volver la columna:
--   `alter table almuerzos_planificados drop column minutos, alter column desde set
--   not null;`. Los días marcados «no almuerza» vuelven a restar el refrigerio.
--
-- CÓMO SE COMPRUEBA
--   La consulta del final: todo en true y «649 · un_turno_puede_no_llevar_almuerzo».
--
-- Altera una sola tabla en uso: se pega entera.
-- ============================================================================

set local lock_timeout = '3s';

-- ── 0 · Guardia ──────────────────────────────────────────────────────────────
do $guardia$
begin
  if to_regclass('public.almuerzos_planificados') is null then
    raise exception 'Falta la 0647 (la hora de almuerzo planificada): esta migración no entra sin ella.';
  end if;
  if to_regprocedure('fn_horas_programadas_dia(uuid,date)') is null then
    raise exception 'Falta la 0641 (la jornada pactada): esta migración no entra sin ella.';
  end if;
end
$guardia$;

-- ── 1 · Cuánto almuerza ese día ──────────────────────────────────────────────
alter table almuerzos_planificados
  add column if not exists minutos int,
  alter column desde drop not null,
  drop constraint if exists almuerzos_minutos_validos,
  drop constraint if exists almuerzos_la_fila_dice_algo,
  drop constraint if exists almuerzos_sin_almuerzo_no_lleva_hora,
  add constraint almuerzos_minutos_validos check (minutos is null or minutos = 0 or minutos between 45 and 120),
  add constraint almuerzos_la_fila_dice_algo check (desde is not null or minutos is not null),
  add constraint almuerzos_sin_almuerzo_no_lleva_hora check (minutos is distinct from 0 or desde is null);

comment on table almuerzos_planificados is
  'El almuerzo PLANIFICADO de una persona en un día: a qué hora empieza (`desde`) y, solo si ese día es distinto de su '
  'horario, cuánto dura (`minutos`). Sin fila = lo que diga su horario. Se escribe solo por fn_set_almuerzo_del_dia (0647, 0649).';
comment on column almuerzos_planificados.desde is
  'A qué hora empieza. Es solo un plan: no cambia horas ni pago. null = no se sabe, o ese día no almuerza.';
comment on column almuerzos_planificados.minutos is
  'null = lo dice su horario · 0 = ese día no almuerza · 45 a 120 = cuánto almuerza ese día. SÍ cambia las horas que le '
  'tocan (fn_horas_programadas_dia), y con ellas el pago de quien tiene jornada pactada. 0649.';

-- ── 2 · La única puerta de escritura, con los minutos ────────────────────────
-- Se retira la de tres argumentos: con las dos vivas, una llamada con tres encajaría en ambas y Postgres se negaría.
drop function if exists fn_set_almuerzo_del_dia(uuid, date, time);

create or replace function fn_set_almuerzo_del_dia(
  p_persona_id uuid,
  p_fecha      date,
  p_desde      time,
  p_minutos    int default null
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
  v_antes       almuerzos_planificados;
  v_txt_antes   text;
  v_txt_ahora   text;
  v_cambia_horas boolean;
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

  if p_minutos is not null and p_minutos <> 0 and p_minutos not between 45 and 120 then
    raise exception 'El almuerzo dura entre 45 y 120 minutos, o 0 si ese día no almuerza.';
  end if;
  if p_minutos = 0 and p_desde is not null then
    raise exception 'Si ese día no almuerza, no lleva hora de almuerzo.';
  end if;

  select * into v_antes from almuerzos_planificados where persona_id = p_persona_id and fecha = p_fecha;
  if v_antes.desde is not distinct from p_desde and v_antes.minutos is not distinct from p_minutos then
    return; -- nada cambió: ni se escribe ni se deja rastro
  end if;

  -- CAMBIO 0649 · la HORA del almuerzo es solo un plan; CUÁNTO almuerza cambia las horas que le tocan ese día, y de
  -- ahí sale el pago de quien tiene jornada pactada (0642). Por eso pide lo mismo que cambiar un turno (fn_set_turno).
  v_cambia_horas := v_antes.minutos is distinct from p_minutos;
  if v_cambia_horas then
    if v_editor_rol = 'supervisor_sede' and p_persona_id = v_editor_id then
      raise exception 'No puedes decidir si almuerzas en tu propio turno: cambia las horas que te tocan. Pídeselo a DO o a un administrador.';
    end if;
    if fn_fecha_en_periodo_pagado(p_fecha, p_persona_id) then
      raise exception 'Esa fecha cae en un periodo ya PAGADO: cambiar si almuerza alteraría una planilla ya pagada. Reabre el periodo primero.';
    end if;
  end if;

  if p_desde is null and p_minutos is null then
    delete from almuerzos_planificados where persona_id = p_persona_id and fecha = p_fecha;
  else
    insert into almuerzos_planificados (persona_id, fecha, desde, minutos, creado_por)
    values (p_persona_id, p_fecha, p_desde, p_minutos, v_editor_id)
    on conflict (persona_id, fecha)
      do update set desde = excluded.desde, minutos = excluded.minutos, creado_por = excluded.creado_por, created_at = now();
  end if;

  v_txt_antes := case when v_antes.minutos = 0 then 'No almuerza'
                      else coalesce(to_char(v_antes.desde, 'HH24:MI'), 'Sin hora') || coalesce(' (' || v_antes.minutos || ' min)', '') end;
  v_txt_ahora := case when p_minutos = 0 then 'No almuerza'
                      else coalesce(to_char(p_desde, 'HH24:MI'), 'Sin hora') || coalesce(' (' || p_minutos || ' min)', '') end;

  -- El motivo empieza con «Almuerzo del DD/MM/YYYY»: el Historial saca el día de ahí (diaDelMotivo).
  insert into correcciones_auditoria
    (marcaje_id, persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
  values (null, p_persona_id, 'turnos.almuerzo', v_txt_antes, v_txt_ahora, v_editor_id,
          'Almuerzo del ' || to_char(p_fecha, 'DD/MM/YYYY') || ' planificado desde Horarios. '
          || case when v_cambia_horas
                  then 'Cambia las horas que le tocan ese día.'
                  else 'No cambia sus horas, su turno ni su pago.' end);
end;
$$;

comment on function fn_set_almuerzo_del_dia(uuid, date, time, int) is
  'Anota a qué hora almuerza una persona un día y, si ese día es distinto de su horario, cuánto (0 = no almuerza). Con los '
  'dos en null la borra. De hoy en adelante, con rastro en correcciones_auditoria (turnos.almuerzo). Cambiar los minutos '
  'cambia las horas que le tocan: la líder no puede en el suyo, ni nadie en un periodo pagado. 0647, 0649.';

revoke execute on function fn_set_almuerzo_del_dia(uuid, date, time, int) from public, anon;
grant execute on function fn_set_almuerzo_del_dia(uuid, date, time, int) to authenticated;

-- ── 3 · Las horas que le tocaban ese día ─────────────────────────────────────
-- El cuerpo de la 0641 con UNA pregunta más (CAMBIO 0649). Los permisos no se tocan: sigue interna.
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
  -- CAMBIO 0649 · si para ESE día alguien decidió cuánto almuerza (0 = no almuerza), manda sobre su horario.
  -- Va en un coalesce y no en un `select … into`: sin fila, el `into` dejaría v_r en null.
  v_r   := coalesce((select ap.minutos from almuerzos_planificados ap
                      where ap.persona_id = p_persona and ap.fecha = p_fecha), v_r);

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
  'Horas que le tocaban a una persona un día (ya sin refrigerio): turno del día → horario por día → resumen legacy. El refrigerio es el que se decidió para ese día (almuerzos_planificados.minutos, 0649) y, si nadie decidió, el de su horario. Espejo SQL de esperadoDelDia (jornada-esperada.ts); si cambia una, cambia la otra. 0 si descansa o si no hay horario. Interna: solo la llaman la planilla y el feriado. 0641.';

-- ── 4 · Registro ─────────────────────────────────────────────────────────────
insert into migraciones_aplicadas (numero, nombre) values (649, 'un_turno_puede_no_llevar_almuerzo')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

select
  (select count(*) = 3 from pg_constraint where conrelid = 'public.almuerzos_planificados'::regclass and conname like 'almuerzos\_%' and contype = 'c') as los_tres_check,
  to_regprocedure('fn_set_almuerzo_del_dia(uuid,date,time,int)') is not null                    as la_puerta_nueva_existe,
  to_regprocedure('fn_set_almuerzo_del_dia(uuid,date,time)') is null                            as la_vieja_ya_no_esta,
  has_function_privilege('authenticated', 'fn_set_almuerzo_del_dia(uuid,date,time,int)', 'EXECUTE') as la_llama_el_panel,
  not has_function_privilege('anon', 'fn_set_almuerzo_del_dia(uuid,date,time,int)', 'EXECUTE')  as anon_no,
  not has_function_privilege('authenticated', 'fn_horas_programadas_dia(uuid,date)', 'EXECUTE') as las_horas_siguen_internas,
  position('CAMBIO 0649' in (select prosrc from pg_proc where oid = 'fn_horas_programadas_dia(uuid,date)'::regprocedure)) > 0 as las_horas_leen_el_plan,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 649)              as registro;
