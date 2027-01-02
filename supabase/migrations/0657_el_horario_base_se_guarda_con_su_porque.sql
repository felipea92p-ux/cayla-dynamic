-- ============================================================================
-- 0657 — El horario base se guarda a varias personas, con su porqué
-- ============================================================================
--
-- QUÉ PROMETE
--   Que lo que se cambió arrastrando en Horario base (ADR 0010, punto 18) quede fijo
--   desde una fecha, a todas o a ninguna, y que quien lo cambia pueda escribir por
--   qué. Una función nueva:
--
--   · fn_horario_base_guardar — guarda con fn_cambios_de_semana_guardar (0655) y,
--     si hay un motivo, lo pone delante de la frase que ya queda en el rastro:
--     «Cambio de temporada. Horario de los martes cambiado desde Horarios, vigente
--     desde el 04/01/2027.»
--
-- POR QUÉ HACE FALTA
--   La 0655 escribe sola qué cambió y desde cuándo, pero no por qué. La ventana de
--   Horario base siempre lo pidió, y es lo que se lee en Historial meses después.
--   Aquí es opcional (decisión de Felipe, 2026-12-29).
--
-- CÓMO FUNCIONA
--   · No decide nada del horario: el permiso, el candado de periodo pagado, los
--     turnos puestos que se retiran y el recálculo son los de la 0655.
--   · Los días van sin fecha: «los martes», no un martes. Se escriben con las fechas
--     de una semana que ya pasó, y se comprueba. Con una fecha que todavía no llega,
--     la 0655 le pondría turno a ese feriado en particular y le quitaría su descanso
--     de ese día: es lo correcto en Semana, donde alguien lo eligió, y no aquí.
--   · El motivo se agrega a las filas del rastro que esta misma llamada acaba de
--     escribir, antes de que nadie las vea. Una fila de antes no se toca.
--
-- QUÉ ASUME
--   · La 0655 y la 0652 (el bloque 0 lo comprueba).
--   · Que `corregido_at` es la hora de la transacción (default now(), 0001).
--
-- DESCARTÉ
--   · Pasar el motivo por fn_set_horario_en_fechas y fn_cambios_de_semana_guardar:
--     son dos funciones que mueven tardanzas, y no se reescriben para una frase.
--   · Una fila aparte en el rastro con el motivo: Historial mostraría dos cambios
--     donde hubo uno.
--
-- NO TOCA PLATA por su cuenta. El efecto en el pago es el de la 0655: solo a quien
-- tiene jornada pactada (0641, 0642).
--
-- SE ROMPE SI
--   · fn_set_horario_semanal deja de escribir su rastro con el campo
--     «horarios_asignados»: el motivo no se agregaría a nada. Lo vigila la prueba 541.
--
-- CÓMO SE REVIERTE
--   drop function if exists fn_horario_base_guardar(jsonb, date, text, boolean);
--   delete from modulos_panel_recursos where recurso = 'rpc/fn_horario_base_guardar';
--   delete from migraciones_aplicadas where numero = 657;
--   (Antes hay que volver la pantalla a su versión anterior: la nueva la llama.)
--
-- CÓMO SE COMPRUEBA
--   La consulta del final devuelve una fila con todo en true.
--
-- No reescribe ninguna función: no lleva md5 de partida. No crea ni altera tablas.
-- Se pega entera, a cualquier hora, DESPUÉS de la 0655.
-- ============================================================================

-- ── 0 · Lo que tiene que estar antes ─────────────────────────────────────────
do $guardia$
begin
  if to_regprocedure('public.fn_cambios_de_semana_guardar(uuid,date,jsonb,date,date,boolean)') is null then
    raise exception '0657 · PARA. Falta la 0655 (los cambios de la semana se dejan fijos a varias personas). No se aplicó nada.';
  end if;
  if to_regclass('public.modulos_panel_recursos') is null then
    raise exception '0657 · PARA. Falta la 0652 (un módulo apagado se cierra en la base). No se aplicó nada.';
  end if;
end
$guardia$;

-- ── 1 · Guardarlo ────────────────────────────────────────────────────────────
-- `p_cambios` es la lista de la 0655: {persona_id, fecha, entrada, salida, refrigerio}. Devuelve cuántos turnos ya puestos cambiaron.
create or replace function fn_horario_base_guardar(p_cambios jsonb, p_desde date, p_motivo text default null, p_descansos boolean default false)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_motivo text := nullif(btrim(p_motivo), '');
  v_gente  uuid[];
  v_previo uuid[];
  v_n      integer;
begin
  if p_desde is null then
    raise exception 'Elige desde qué fecha.';
  end if;
  if length(v_motivo) not between 3 and 250 then
    raise exception 'El motivo lleva entre 3 y 250 letras, o va vacío.';
  end if;
  if p_cambios is not null and jsonb_typeof(p_cambios) = 'array' then
    if exists (select 1 from jsonb_array_elements(p_cambios) x where (x ->> 'fecha')::date >= p_desde) then
      raise exception 'Los días del horario base se repiten todas las semanas: no llevan la fecha de uno en particular.';
    end if;
    select array_agg(distinct (x ->> 'persona_id')::uuid) into v_gente from jsonb_array_elements(p_cambios) x;
  end if;

  -- Lo que esta misma transacción ya hubiera escrito de estas personas no es de este guardado.
  select coalesce(array_agg(c.id), '{}') into v_previo
    from correcciones_auditoria c where c.persona_id = any (v_gente) and c.corregido_at = now();

  v_n := fn_cambios_de_semana_guardar(null, null, p_cambios, p_desde, null, p_descansos);

  if v_motivo is not null then
    update correcciones_auditoria c
       set motivo = rtrim(v_motivo, '. ') || '. ' || c.motivo
     where c.persona_id = any (v_gente) and c.corregido_at = now() and c.campo_modificado = 'horarios_asignados' and c.id <> all (v_previo);
  end if;
  return v_n;
end;
$$;

comment on function fn_horario_base_guardar(jsonb, date, text, boolean) is
  'Deja fijo, todo o nada, el horario de unos días de la semana a varias personas desde una fecha, con el motivo de quien lo cambia. Guarda con '
  'fn_cambios_de_semana_guardar (0655). Los días van sin fecha: con la de una semana que ya pasó. 0657.';

revoke all on function fn_horario_base_guardar(jsonb, date, text, boolean) from public, anon;
grant execute on function fn_horario_base_guardar(jsonb, date, text, boolean) to authenticated;

-- ── 2 · Es del módulo Horarios (0652) ────────────────────────────────────────
insert into modulos_panel_recursos (modulo, recurso) values ('horarios', 'rpc/fn_horario_base_guardar') on conflict do nothing;

-- ── 3 · Registro ─────────────────────────────────────────────────────────────
insert into migraciones_aplicadas (numero, nombre) values (657, 'el_horario_base_se_guarda_con_su_porque')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

select
  has_function_privilege('authenticated', 'fn_horario_base_guardar(jsonb,date,text,boolean)', 'EXECUTE')     as el_panel_guarda,
  not has_function_privilege('anon', 'fn_horario_base_guardar(jsonb,date,text,boolean)', 'EXECUTE')          as anon_no,
  (select count(*) from pg_proc where proname = 'fn_horario_base_guardar') = 1                               as una_sola_version,
  exists (select 1 from modulos_panel_recursos where modulo = 'horarios' and recurso = 'rpc/fn_horario_base_guardar') as anotada_en_su_modulo,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 657)                           as registro;
