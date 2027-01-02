-- ============================================================================
-- 0654 — El borrador de la semana acepta a quien ya pasó a planilla
-- ============================================================================
--
-- QUÉ PROMETE
--   Que «Guardar borrador», en Horarios, funcione en una semana en que alguien pasa
--   de honorarios a planilla. Desde la fecha de su pase, esa persona va en el
--   borrador como cualquiera del equipo.
--
-- QUÉ PASABA (defecto de la 0653, visto el 2026-12-29)
--   Con la 0653, quien tiene su pase programado entra a la propuesta de la semana
--   desde esa fecha. Pero su ficha dice «rxh» hasta que el pase se APLIQUE, y eso
--   espera a que el mes anterior esté pagado del todo. `fn_turnos_borrador_guardar`
--   (0593) miraba la ficha y rechazaba el borrador ENTERO: «A … no le corresponde
--   horario». Publicar directo sí funcionaba. No se perdió ningún dato: el borrador
--   simplemente no se guardaba.
--
-- CÓMO
--   El mismo cuerpo de la 0593 con una condición más, marcada «CAMBIO 0654»: por
--   honorarios se rechaza, salvo que tenga un pase abierto cuya fecha ya llegó ese
--   día. El día anterior al pase se sigue rechazando: ahí no tiene jornada.
--
-- QUÉ ASUME
--   La 0593 (el borrador) y la 0639 (el pase). El bloque 0 comprueba las dos, y que
--   producción tenga el cuerpo del que se partió.
--
-- MD5 DE PARTIDA de fn_turnos_borrador_guardar (0593), medido en PRODUCCIÓN el
-- 2026-12-29: 156a426537ef37d0de93e929e064d427 · 4765 caracteres, igual al repo.
--
-- PLATA
--   Ninguna: un borrador no es un turno hasta que alguien lo publica.
--
-- CÓMO SE REVIERTE
--   Volver a pegar fn_turnos_borrador_guardar de la 0593 (misma firma) y
--   delete from migraciones_aplicadas where numero = 654;
--
-- CÓMO SE COMPRUEBA
--   La consulta del final devuelve una fila con todo en true.
-- ============================================================================


-- ── 0 · Lo que tiene que estar antes ─────────────────────────────────────────
do $$
begin
  if to_regclass('public.pases_a_planilla') is null then
    raise exception '0654 · PARA. Falta la 0639 (el pase a planilla). No se aplicó nada.';
  end if;
  if exists (select 1 from migraciones_aplicadas
              where numero = 654 and nombre = 'el_borrador_acepta_a_quien_ya_paso_a_planilla') then
    return; -- se está repegando
  end if;
  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'fn_turnos_borrador_guardar'
       and md5(replace(p.prosrc, chr(13), '')) = '156a426537ef37d0de93e929e064d427')
  then
    raise exception E'0654 · PARA. Producción no tiene el cuerpo de fn_turnos_borrador_guardar del que se copió esta migración (0593).\nCorre ./scripts/donde-vive.sh fn_turnos_borrador_guardar. (Nada se ha modificado.)';
  end if;
end
$$;


-- ── 1 · Guardar ──────────────────────────────────────────────────────────────
create or replace function fn_turnos_borrador_guardar(
  p_sede_id uuid,
  p_lunes   date,
  p_dias    jsonb,
  p_notas   jsonb default '[]'::jsonb,
  p_origen  text  default 'manual'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yo  uuid := fn_turnos_borrador_puede(p_sede_id);
  v_id  uuid;
  r     record;
  v_obj personas;
begin
  if p_lunes is null or extract(isodow from p_lunes) <> 1 then
    raise exception 'El borrador es de una semana, desde su lunes.';
  end if;
  if p_lunes + 6 <= fn_hoy_lima() then
    raise exception 'Esa semana ya pasó: no tiene días que planificar.';
  end if;
  if coalesce(p_origen, '') not in ('sugerido', 'manual') then
    raise exception 'El origen del borrador es «sugerido» o «manual».';
  end if;
  if p_dias is null or jsonb_typeof(p_dias) <> 'array' then
    raise exception 'Los días del borrador van en una lista.';
  end if;
  if p_notas is null or jsonb_typeof(p_notas) <> 'array' then
    raise exception 'Las notas del borrador van en una lista.';
  end if;

  -- Cada día: de la semana, que todavía no llega, de alguien activo de esta sede al que le corresponde horario.
  for r in
    select (x->>'persona_id')::uuid as persona_id, (x->>'fecha')::date as fecha,
           nullif(x->>'entrada', '')::time as entrada, nullif(x->>'salida', '')::time as salida
      from jsonb_array_elements(p_dias) x
  loop
    if r.persona_id is null or r.fecha is null then
      raise exception 'Cada día del borrador lleva persona y fecha.';
    end if;
    if r.fecha < p_lunes or r.fecha > p_lunes + 6 then
      raise exception 'El día % no es de la semana que empieza el %.', to_char(r.fecha, 'DD/MM'), to_char(p_lunes, 'DD/MM');
    end if;
    if r.fecha <= fn_hoy_lima() then
      raise exception 'El borrador planifica días que todavía no llegan (el % ya llegó).', to_char(r.fecha, 'DD/MM');
    end if;
    if (r.entrada is null) <> (r.salida is null) or (r.entrada is not null and r.salida <= r.entrada) then
      raise exception 'Un turno lleva entrada y salida, y la salida va después de la entrada.';
    end if;
    select * into v_obj from personas where id = r.persona_id;
    if v_obj.id is null or v_obj.estado <> 'activo' or v_obj.sede_base_id is distinct from p_sede_id then
      raise exception 'Uno de los días es de alguien que no está activo en esta sede.';
    end if;
    -- CAMBIO 0654 — por honorarios, salvo que ese día ya sea de planilla: su pase (0639) está programado y su fecha llegó.
    if v_obj.tipo_vinculo in ('rxh', 'no_trabajador')
       and not exists (select 1 from pases_a_planilla x
                        where x.persona_id = v_obj.id and x.aplicado_at is null and x.cancelado_at is null and x.desde <= r.fecha) then
      raise exception 'A % no le corresponde horario (no tiene jornada): déjale una nota en el borrador.', v_obj.nombres;
    end if;
  end loop;
  if (select count(*) from jsonb_array_elements(p_dias) x)
     <> (select count(distinct (x->>'persona_id') || '|' || (x->>'fecha')) from jsonb_array_elements(p_dias) x) then
    raise exception 'Hay un día repetido para la misma persona.';
  end if;

  -- Cada nota: de alguien activo de esta sede, con texto, una por persona.
  for r in
    select (x->>'persona_id')::uuid as persona_id, trim(coalesce(x->>'nota', '')) as nota
      from jsonb_array_elements(p_notas) x
  loop
    if r.persona_id is null then
      raise exception 'Cada nota del borrador lleva persona.';
    end if;
    if length(r.nota) not between 1 and 300 then
      raise exception 'Una nota lleva texto, hasta 300 caracteres.';
    end if;
    if not exists (select 1 from personas where id = r.persona_id and estado = 'activo' and sede_base_id = p_sede_id) then
      raise exception 'Una de las notas es de alguien que no está activo en esta sede.';
    end if;
  end loop;
  if (select count(*) from jsonb_array_elements(p_notas) x)
     <> (select count(distinct x->>'persona_id') from jsonb_array_elements(p_notas) x) then
    raise exception 'Hay dos notas para la misma persona.';
  end if;

  perform pg_advisory_xact_lock(hashtext('turnos_borrador|' || p_sede_id::text || '|' || p_lunes::text));

  select id into v_id from turnos_borradores
   where sede_id = p_sede_id and lunes = p_lunes and publicado_at is null and descartado_at is null
   for update;
  if v_id is null then
    insert into turnos_borradores (sede_id, lunes, origen, creado_por, actualizado_por)
    values (p_sede_id, p_lunes, p_origen, v_yo, v_yo)
    returning id into v_id;
  else
    update turnos_borradores
       set origen = p_origen, actualizado_por = v_yo, actualizado_at = now()
     where id = v_id;
  end if;

  -- Guardar reemplaza: el borrador queda exactamente como lo mandó la pantalla.
  delete from turnos_borrador_dias  where borrador_id = v_id;
  delete from turnos_borrador_notas where borrador_id = v_id;
  insert into turnos_borrador_dias (borrador_id, persona_id, fecha, entrada, salida)
  select v_id, (x->>'persona_id')::uuid, (x->>'fecha')::date,
         nullif(x->>'entrada', '')::time, nullif(x->>'salida', '')::time
    from jsonb_array_elements(p_dias) x;
  insert into turnos_borrador_notas (borrador_id, persona_id, nota)
  select v_id, (x->>'persona_id')::uuid, trim(x->>'nota')
    from jsonb_array_elements(p_notas) x;

  return v_id;
end;
$$;

comment on function fn_turnos_borrador_guardar(uuid, date, jsonb, jsonb, text) is
  'Guarda el borrador vivo de la semana de una sede (lo crea si no hay): reemplaza sus días y sus notas. Admin, Líder DO o la líder de la sede. Quien pasa de honorarios a planilla va desde la fecha de su pase. 0593, 0654.';
revoke all on function fn_turnos_borrador_guardar(uuid, date, jsonb, jsonb, text) from public, anon;
grant execute on function fn_turnos_borrador_guardar(uuid, date, jsonb, jsonb, text) to authenticated;


-- ── 2 · Registro ─────────────────────────────────────────────────────────────
insert into migraciones_aplicadas (numero, nombre) values (654, 'el_borrador_acepta_a_quien_ya_paso_a_planilla')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

select
  (select prosrc like '%CAMBIO 0654%' from pg_proc where proname = 'fn_turnos_borrador_guardar')             as acepta_desde_su_pase,
  (select count(*) from pg_proc where proname = 'fn_turnos_borrador_guardar') = 1                              as una_sola_version,
  has_function_privilege('authenticated', 'fn_turnos_borrador_guardar(uuid,date,jsonb,jsonb,text)', 'EXECUTE') as el_panel_guarda,
  not has_function_privilege('anon', 'fn_turnos_borrador_guardar(uuid,date,jsonb,jsonb,text)', 'EXECUTE')      as anon_no,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 654)                             as registro;
