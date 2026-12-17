-- 0638 · «No continúa» se puede deshacer sin decidir una renovación
--
-- QUÉ PROMETE
--   · DO quita una decisión «no renovar» y la persona vuelve a quedar SIN decisión.
--   · No toca la propuesta de su líder, ni prepara ningún borrador, ni registra ni quita bajas.
--
-- QUÉ ASUME
--   · La 0633 (tabla `renovaciones_decision`).
--
-- POR QUÉ ASÍ
--   · La única forma de deshacer era decidir «renovar», y esa decisión hace que la pantalla registre sola un
--     borrador firmado por CAYLA. Corregir un toque equivocado no puede crear un contrato.
--   · Solo deshace un «no renovar»: un «renovar» con su borrador se corrige en Renovaciones.
--
-- CÓMO SE REVIERTE
--   drop function fn_renovacion_deshacer(uuid);

create or replace function fn_renovacion_deshacer(p_persona uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_vence date;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo Desarrollo Organizacional decide una renovación.';
  end if;

  update renovaciones_decision r
     set decision = null, decision_por = null, decision_at = null
    from personas p
   where p.id = p_persona and r.persona_id = p.id and r.vence = p.fecha_fin_contrato
     and r.decision = 'no_renovar'
  returning r.vence into v_vence;
  if v_vence is null then
    raise exception 'Esa persona no tiene un «no continúa» que deshacer.';
  end if;

  insert into correcciones_auditoria (persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
  values (p_persona, 'contrato_renovacion', 'no_renovar · vence ' || v_vence::text, null,
          fn_persona_actual_id(), 'Se deshizo «no continúa»');
end;
$$;

revoke all on function fn_renovacion_deshacer(uuid) from public, anon;
grant execute on function fn_renovacion_deshacer(uuid) to authenticated;

insert into migraciones_aplicadas (numero, nombre) values (638, 'deshacer no continua')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();
