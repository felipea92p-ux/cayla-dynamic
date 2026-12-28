-- ============================================================================
-- 0652 · Un módulo apagado también se cierra en la base
-- ============================================================================
--
-- QUÉ PROMETE
--   · Que apagar un módulo en Roles (0651) no sea solo esconder su renglón: las
--     funciones de ese módulo tratan a la cuenta como a una integrante. Ni desde
--     la dirección directa, ni llamando a la API a mano, se puede hacer lo que su
--     rol tiene apagado.
--   · Que PEGARLA NO CAMBIE NADA mientras no haya un módulo apagado. Con la tabla
--     de apagados vacía, `fn_rol_actual` devuelve lo mismo que hoy, siempre
--     (prueba 536, que compara las dos versiones cuenta por cuenta).
--
-- CÓMO
--   Todos los permisos de la base salen de UNA función: `fn_rol_actual`.
--   `fn_es_admin_o_lider` y `fn_es_admin` se definen sobre ella, y entre las tres
--   las consultan 312 funciones y 133 políticas (medido el 2026-12-28). Esa es
--   la única puerta que se toca: si la petición en curso llama a un recurso de un
--   módulo que su rol tiene apagado, contesta 'integrante' en vez de su nivel.
--
--   Contesta 'integrante' y no vacío a propósito. Un vacío rompería las guardas
--   escritas como `if rol not in (…)`, que con null dejan pasar; y «Lo mío» usa
--   varias de estas mismas funciones para lo propio: una líder sin el módulo de
--   Disciplina sigue pudiendo leer SU memo, como cualquier integrante.
--
--   Qué se está llamando lo dice `request.path`, que PostgREST pone en cada
--   petición y el navegador no puede cambiar. Sin él —pg_cron, el SQL Editor,
--   las funciones de Retail por su propio esquema— nada se recorta.
--
-- CUÁNDO ESTÁ APAGADO UN RECURSO PARA UN ROL
--   Un recurso es una función (`rpc/fn_…`), una tabla que se lee (`turnos`) o que
--   se escribe (`personas:escribir`). `modulos_panel_recursos` dice qué módulos
--   lo usan. Está apagado si TODOS los módulos que lo usan, de los que llegan al
--   nivel de ese rol, están apagados. Con uno encendido, sigue abierto: apagar
--   Horarios no puede romper el Dashboard, que lee los mismos turnos.
--   · Los módulos por ENCIMA del nivel no cuentan: ahí ya decidía la función.
--   · La Bandeja no cuenta para lo que es de otro módulo: junta lo de los demás.
--     Quien no tiene Contratos no los ve tampoco en la Bandeja.
--
-- LO QUE NO CIERRA, dicho para que nadie lo descubra después
--   · Leer una TABLA a través de otra (`/personas?select=…,contratos(…)`): la
--     dirección dice «personas». Ahí manda la política de siempre, la del nivel.
--     Escribir no: ninguna tabla se escribe así, y los sueldos salen por función.
--   · Los archivos (contratos en PDF, fotos): los sirve Storage, con la política
--     del nivel.
--   Quien no deba llegar a algo NUNCA no va en un nivel que llega: va en uno menor.
--
-- LAS OCHO FUNCIONES QUE LEÍAN EL ROL POR SU CUENTA
--   Leían `personas.rol` directo en vez de preguntar a `fn_rol_actual`, así que el
--   recorte no las alcanzaba: entre ellas `fn_verificar_corrector`, por la que
--   pasan las correcciones de marcaje, los turnos y las ausencias. Se cambia solo
--   ese fragmento, leyendo la función VIVA (`pg_get_functiondef`) y exigiendo
--   encontrarlo exactamente una vez: no se copia ningún cuerpo, así que no se
--   puede revertir lo que otra migración haya cambiado. Si el fragmento no está,
--   PARA y no aplica nada.
--   De paso, `fn_verificar_corrector` no miraba si quien corrige sigue activa: el
--   token de alguien dada de baja valía hasta una hora. Ahora no.
--
-- EL RESUMEN `roles_acceso_recursos_apagados`
--   Es derivado, como `jornadas`: lo mantienen dos triggers y no se escribe a
--   mano. Existe por velocidad: varias funciones preguntan por el rol una vez por
--   persona, y calcular el recorte en vivo llevaba cada pregunta de 6 a 60 µs. Con el
--   resumen, once pantallas pesadas medidas en local (56 personas, 16 800 jornadas, con
--   un rol recortado) tardan entre lo mismo y 4 ms más.
--
-- md5 DE PARTIDA (PRODUCCIÓN, 2026-12-28): fn_rol_actual a14223b8ccd048dc8d033cd7ba4ef0c9,
--   83 caracteres: idéntica a la de la 0374. Se comprueba al pegar.
--
-- ORDEN: después de la 0651 y ANTES de fusionar. Se niega a correr sin ella.
--
-- CÓMO SE ABRE TODO DE URGENCIA, sin revertir nada ni perder lo configurado:
--   delete from roles_acceso_recursos_apagados;
--   La base deja de recortar en el acto; el menú sigue mostrando lo de cada rol.
--   Para volver a cerrarla: select fn_roles_acceso_recalcular();
--
-- CÓMO SE REVIERTE
--   Repegar `fn_rol_actual` de la 0374. Con eso solo ya nada se recorta; lo demás
--   puede quedarse (las ocho preguntan a `fn_rol_actual` y reciben lo de siempre).
-- ============================================================================

set local lock_timeout = '3s';

do $$
declare
  v_md5 text;
begin
  if to_regclass('public.roles_acceso_apagados') is null then
    raise exception '0652 · PARA. Falta la 0651: pégala primero. No se aplicó nada.';
  end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc
   where oid = 'public.fn_rol_actual()'::regprocedure and position('(0652)' in prosrc) = 0;
  if v_md5 is not null and v_md5 <> 'a14223b8ccd048dc8d033cd7ba4ef0c9' then
    raise exception '0652 · PARA. fn_rol_actual no es la de la 0374 (md5 %). Alguien la cambió: hay que partir de esa. No se aplicó nada.', v_md5;
  end if;
end;
$$;

-- ── 1. Qué usa cada módulo ───────────────────────────────────────────────────

create table if not exists modulos_panel_recursos (
  recurso text not null check (recurso ~ '^(rpc/)?[a-z][a-z0-9_]*(:escribir)?$'),
  modulo  text not null references modulos_panel(clave) on delete cascade,
  primary key (recurso, modulo)
);
comment on table modulos_panel_recursos is
  'Qué función o tabla usa cada módulo del panel (0652). Una función nueva que pregunta por el rol se anota aquí: la prueba 536 falla si falta, y tests/modulos-recursos.test.ts compara esta lista con lo que llama cada pantalla.';

create table if not exists roles_acceso_recursos_apagados (
  recurso text not null,
  rol_id  uuid not null references roles_acceso(id) on delete cascade,
  primary key (recurso, rol_id)
);
comment on table roles_acceso_recursos_apagados is
  'DERIVADA (0652): qué recursos están apagados para cada rol. La mantienen los triggers sobre roles_acceso_apagados y modulos_panel_recursos; no se escribe a mano.';

alter table modulos_panel_recursos enable row level security;
alter table roles_acceso_recursos_apagados enable row level security;
revoke all on modulos_panel_recursos, roles_acceso_recursos_apagados from anon, authenticated;

-- Rehace el resumen de un rol, o de todos.
create or replace function fn_roles_acceso_recalcular(p_rol_id uuid default null)
returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from roles_acceso_recursos_apagados where p_rol_id is null or rol_id = p_rol_id;
  insert into roles_acceso_recursos_apagados (recurso, rol_id)
  select mr.recurso, r.id
    from roles_acceso r
    join modulos_panel m on m.nivel_minimo <= r.nivel
    join modulos_panel_recursos mr on mr.modulo = m.clave
    left join roles_acceso_apagados a on a.rol_id = r.id and a.modulo = m.clave
   where p_rol_id is null or r.id = p_rol_id
   group by mr.recurso, r.id
  having bool_and(a.modulo is not null)
  union all
  -- Dos caminos por los que se podría pedir lo mismo con otro nombre: GraphQL, que
  -- llega a cualquier función o tabla desde una sola dirección, y una dirección
  -- escrita con % o con barras de más. Dynamic no usa ninguno; a un rol recortado se
  -- le cierran.
  select x.recurso, r.id
    from roles_acceso r cross join (values ('rpc/graphql'), ('%')) x (recurso)
   where (p_rol_id is null or r.id = p_rol_id)
     and exists (select 1 from roles_acceso_apagados a where a.rol_id = r.id);
end;
$$;

create or replace function fn_roles_acceso_apagados_cambio()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_rol uuid;
begin
  if tg_op = 'TRUNCATE' or tg_table_name = 'modulos_panel_recursos' then
    perform fn_roles_acceso_recalcular();
  else
    for v_rol in select distinct rol_id from cambiadas loop
      perform fn_roles_acceso_recalcular(v_rol);
    end loop;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_apagados_alta on roles_acceso_apagados;
create trigger trg_apagados_alta after insert on roles_acceso_apagados
  referencing new table as cambiadas for each statement execute function fn_roles_acceso_apagados_cambio();
drop trigger if exists trg_apagados_baja on roles_acceso_apagados;
create trigger trg_apagados_baja after delete on roles_acceso_apagados
  referencing old table as cambiadas for each statement execute function fn_roles_acceso_apagados_cambio();
drop trigger if exists trg_apagados_vaciar on roles_acceso_apagados;
create trigger trg_apagados_vaciar after truncate on roles_acceso_apagados
  for each statement execute function fn_roles_acceso_apagados_cambio();
drop trigger if exists trg_recursos_cambio on modulos_panel_recursos;
create trigger trg_recursos_cambio after insert or update or delete on modulos_panel_recursos
  for each statement execute function fn_roles_acceso_apagados_cambio();

-- La lista. Salió de leer qué llama cada pantalla del panel (y lo que importa), no
-- de memoria. Un recurso puede estar en varios módulos.
insert into modulos_panel_recursos (modulo, recurso)
select v.modulo, r.recurso from (values
  ('dashboard', array[
    'rpc/fn_areas', 'rpc/fn_asistencia_serie', 'rpc/fn_casos_resumen', 'rpc/fn_cobertura_por_venta', 'rpc/fn_compras_por_hora',
    'rpc/fn_contratos_por_vencer', 'rpc/fn_costos_planilla', 'rpc/fn_documentos_vigentes', 'rpc/fn_faltas', 'rpc/fn_faltas_resumen',
    'rpc/fn_jornadas_extra', 'rpc/fn_memos_recientes_respuesta_sancionado', 'rpc/fn_metas_cobertura', 'rpc/fn_personas_funciones',
    'rpc/fn_politica_salarial_vigente', 'rpc/fn_puestos_resueltos', 'rpc/fn_reportes_mios', 'rpc/fn_sede_ventana_semanal', 'rpc/fn_tardanzas_resumen',
    'rpc/fn_ve_casos', 'ausencias', 'contratos_generados', 'expediente_adjuntos', 'expediente_disciplinario', 'feriados', 'horarios_asignados',
    'jornadas', 'marcajes', 'metas_cobertura', 'periodos_planilla', 'personas', 'puestos_planificados', 'renovaciones_decision', 'sedes',
    'tardanzas_justificadas', 'tipos_ausencia', 'turnos']),
  ('bandeja', array[
    'rpc/fn_alertas_despacho_resumen', 'rpc/fn_alertas_resolver_fallidas', 'rpc/fn_renovacion_proponer', 'rpc/fn_renovaciones_de_mi_sede',
    'rpc/fn_responder_mensaje_encargada']),
  ('incidencias', array[
    'rpc/fn_aceptar_incidencia', 'rpc/fn_anular_ausencia', 'rpc/fn_anular_cambio_ubicacion', 'rpc/fn_atender_revision', 'rpc/fn_contratos_tablero',
    'rpc/fn_dias_por_revisar', 'rpc/fn_faltas', 'rpc/fn_jornadas_extra', 'rpc/fn_marcas_apartadas', 'rpc/fn_metas_cobertura',
    'rpc/fn_puestos_resueltos', 'rpc/fn_quitar_aceptacion', 'rpc/fn_revisiones_pedidas', 'rpc/fn_set_justificacion', 'rpc/fn_ubicaciones_del_dia',
    'ausencias', 'correcciones_auditoria', 'horarios_asignados', 'incidencias_aceptadas', 'jornadas', 'marcajes', 'metas_cobertura', 'personas',
    'puestos_planificados', 'revisiones_pedidas', 'sedes', 'tardanzas_justificadas', 'tipos_ausencia', 'turnos']),
  ('correcciones', array[
    'rpc/fn_agregar_marcaje', 'rpc/fn_anular_cambio_ubicacion', 'rpc/fn_anular_marcaje', 'rpc/fn_atender_revision', 'rpc/fn_confirmar_auto_cierre',
    'rpc/fn_corregir_marca', 'rpc/fn_corregir_marcaje', 'rpc/fn_dia_incoherente', 'rpc/fn_dias_por_revisar', 'rpc/fn_levantar_tardanza', 'rpc/fn_marca_apartada_resolver',
    'rpc/fn_marcas_apartadas', 'rpc/fn_quitar_levantamiento', 'rpc/fn_reactivar_marcaje', 'rpc/fn_revisiones_pedidas', 'rpc/fn_ubicaciones_del_dia',
    'correcciones_auditoria', 'horarios_asignados', 'jornadas', 'marcajes', 'personas', 'revisiones_pedidas', 'sedes', 'tardanzas_justificadas',
    'turnos']),
  ('horarios', array[
    'rpc/fn_anular_meta_cobertura', 'rpc/fn_areas', 'rpc/fn_ausencias', 'rpc/fn_autorizar_horas', 'rpc/fn_cobertura_por_venta',
    'rpc/fn_compras_por_hora', 'rpc/fn_copiar_semana_anterior', 'rpc/fn_corregir_horario_retroactivo', 'rpc/fn_disponibilidad_registrar',
    'rpc/fn_disponibilidad_resolver', 'rpc/fn_disponibilidad_vigente', 'rpc/fn_guardar_meta_cobertura', 'rpc/fn_horario_retroactivo_preview',
    'rpc/fn_metas_cobertura', 'rpc/fn_personas_funciones', 'rpc/fn_personas_sin_horario_vigente', 'rpc/fn_pruebas_abiertas', 'rpc/fn_publicar_semana',
    'rpc/fn_puestos_del_dia', 'rpc/fn_puestos_resueltos', 'rpc/fn_quitar_turno', 'rpc/fn_sede_ventana_semanal', 'rpc/fn_set_almacen_del_dia',
    'rpc/fn_set_almuerzo_del_dia', 'rpc/fn_set_descanso', 'rpc/fn_set_horario_semanal', 'rpc/fn_set_jornada', 'rpc/fn_set_jornada_pactada',
    'rpc/fn_set_meta_cobertura', 'rpc/fn_set_meta_encargadas', 'rpc/fn_set_puesto_base', 'rpc/fn_set_turno', 'rpc/fn_turno_cambio_candidatas',
    'rpc/fn_turno_cambio_proponer_por_pedido', 'rpc/fn_turno_cambio_resolver', 'rpc/fn_turno_pedido_responder', 'rpc/fn_turnos_borrador_descartar',
    'rpc/fn_turnos_borrador_guardar', 'rpc/fn_turnos_borrador_publicar', 'almuerzos_planificados', 'correcciones_auditoria', 'disponibilidades',
    'feriados', 'horarios_asignados', 'horarios_asignados:escribir', 'horas_autorizadas', 'jornadas', 'jornadas_pactadas', 'marcajes',
    'metas_cobertura', 'periodos_planilla', 'personas', 'puestos_planificados', 'sedes', 'turno_cambios', 'turno_pedidos', 'turnos',
    'turnos_borradores']),
  ('desempeno', array[
    'rpc/fn_areas', 'rpc/fn_ausencias_resumen', 'rpc/fn_faltas', 'rpc/fn_jornadas_extra', 'rpc/fn_levantar_tardanza', 'rpc/fn_objetivos_checklist',
    'rpc/fn_pruebas_abiertas', 'rpc/fn_quitar_justificacion', 'rpc/fn_set_justificacion', 'almuerzos_planificados', 'horarios_asignados', 'jornadas', 'marcajes',
    'periodos_planilla', 'personas', 'tardanzas_justificadas', 'turnos']),
  ('ausencias', array[
    'rpc/fn_anular_ausencia', 'rpc/fn_aprobar_ausencia', 'rpc/fn_ausencia_adjuntar_certificado', 'rpc/fn_ausencia_dias_con_jornada',
    'rpc/fn_ausencias', 'rpc/fn_ausencias_alerta', 'rpc/fn_ausencias_subsidio', 'rpc/fn_personas_funciones', 'rpc/fn_quitar_vacaciones',
    'rpc/fn_registrar_ausencia', 'rpc/fn_resolver_solicitud_vacaciones', 'rpc/fn_set_vacaciones', 'rpc/fn_solicitudes_vacaciones',
    'rpc/fn_tipos_ausencia', 'rpc/fn_vacaciones_por_atender', 'rpc/fn_vacaciones_por_vencer', 'rpc/fn_vacaciones_resumen', 'personas', 'sedes',
    'solicitudes_vacaciones']),
  ('equipo', array[
    'rpc/fn_areas', 'rpc/fn_borrar_dni_de', 'rpc/fn_cesar_persona', 'rpc/fn_conducta_antecedentes', 'rpc/fn_contratos_por_vencer',
    'rpc/fn_crear_persona', 'rpc/fn_expediente_crear_conducta', 'rpc/fn_fijar_base_declarada', 'rpc/fn_historial_salario', 'rpc/fn_ingresos',
    'rpc/fn_jornadas_extra', 'rpc/fn_mi_firma', 'rpc/fn_mi_firma_config', 'rpc/fn_objetivos_checklist', 'rpc/fn_personas_funciones',
    'rpc/fn_personas_parecidas', 'rpc/fn_prueba_cargar_dni', 'rpc/fn_prueba_cerrar', 'rpc/fn_pruebas_abiertas', 'rpc/fn_pruebas_cierres_recientes',
    'rpc/fn_reactivar_persona', 'rpc/fn_regenerar_pin', 'rpc/fn_salarios_vigentes', 'rpc/fn_set_cargo', 'rpc/fn_set_con_hijos',
    'rpc/fn_set_cuenta_de_servicio', 'rpc/fn_set_encargada_piso', 'rpc/fn_set_fecha_ingreso', 'rpc/fn_set_fin_contrato', 'rpc/fn_set_funcion',
    'rpc/fn_set_mi_firma', 'rpc/fn_set_practicante_modalidad', 'rpc/fn_set_prueba_pactada', 'rpc/fn_set_retencion_4ta', 'rpc/fn_set_rol',
    'rpc/fn_set_salario', 'rpc/fn_set_sede_base', 'rpc/fn_set_sueldo_base_legal', 'rpc/fn_set_tipo_vinculo', 'rpc/fn_set_visible_todas_sedes',
    'rpc/fn_sin_constancia_del_reglamento', 'rpc/fn_vacaciones_saldo', 'configuracion', 'correcciones_auditoria', 'datos_personales',
    'expediente_disciplinario', 'faltas_catalogo', 'faltas_rotulos', 'jornadas', 'parametros_laborales', 'periodos_planilla', 'personas',
    'personas:escribir', 'sedes', 'tardanzas_justificadas']),
  ('organigrama', array[
    'rpc/fn_organigrama', 'rpc/fn_organigrama_guardar', 'rpc/fn_organigrama_linea', 'rpc/fn_organigrama_publicar', 'rpc/fn_organigrama_quitar']),
  ('datos_personales', array[
    'rpc/fn_cambiar_regimen_pension', 'rpc/fn_cerrar_derechohabiente', 'rpc/fn_periodos', 'rpc/fn_personas_funciones',
    'rpc/fn_resolver_solicitud_perfil', 'rpc/fn_set_datos_personales', 'rpc/fn_set_derechohabiente', 'rpc/fn_set_documento', 'rpc/fn_set_email',
    'rpc/fn_solicitudes_perfil_pendientes', 'datos_personales', 'derechohabientes', 'personas', 'sedes', 'solicitudes_cambio_perfil']),
  ('contratos', array[
    'rpc/fn_atender_revision_contrato', 'rpc/fn_causa_sede_guardar', 'rpc/fn_contrato_anular', 'rpc/fn_contrato_editar', 'rpc/fn_contrato_liberar',
    'rpc/fn_contrato_marcar_tramite', 'rpc/fn_contrato_registrar', 'rpc/fn_contrato_revisiones_pedidas', 'rpc/fn_contratos_desnaturalizados',
    'rpc/fn_contratos_listar', 'rpc/fn_contratos_tablero', 'rpc/fn_firma_empresa', 'rpc/fn_firmantes_disponibles', 'rpc/fn_locacion_anular',
    'rpc/fn_locacion_documento', 'rpc/fn_locacion_generar', 'rpc/fn_locacion_registrar', 'rpc/fn_locacion_terminar', 'rpc/fn_locaciones_listar',
    'rpc/fn_locaciones_tablero', 'rpc/fn_pase_a_planilla_aplicar', 'rpc/fn_pase_a_planilla_cancelar', 'rpc/fn_pase_a_planilla_opciones',
    'rpc/fn_pase_a_planilla_programar', 'rpc/fn_pases_a_planilla_tablero', 'rpc/fn_prueba_cargar_dni', 'rpc/fn_prueba_cerrar',
    'rpc/fn_pruebas_abiertas', 'rpc/fn_pruebas_cierres_recientes', 'rpc/fn_renovacion_bloqueo', 'rpc/fn_renovacion_decidir',
    'rpc/fn_renovacion_deshacer', 'rpc/fn_renovacion_proponer', 'rpc/fn_renovacion_registrar_borrador', 'rpc/fn_renovaciones_de_mi_sede',
    'rpc/fn_renovaciones_tablero', 'rpc/fn_set_practicante_modalidad', 'rpc/fn_set_tipo_vinculo', 'asignaciones_salario', 'causas_objetivas_sede',
    'configuracion', 'contratos_generados', 'datos_personales', 'documentos_institucionales', 'escala_salarial_fechada', 'parametros_laborales',
    'personas', 'renovaciones_decision', 'sedes']),
  ('documentacion', array[
    'rpc/fn_areas', 'rpc/fn_atender_revision_movilidad', 'rpc/fn_bonos_cumpleanos_del_anio', 'rpc/fn_bonos_por_transferir',
    'rpc/fn_confirmar_entrega_bono', 'rpc/fn_documento_anular', 'rpc/fn_documento_registrar', 'rpc/fn_documentos_estado_politica',
    'rpc/fn_documentos_listar', 'rpc/fn_documentos_tablero', 'rpc/fn_firma_empresa', 'rpc/fn_movilidad_revisiones_pedidas',
    'rpc/fn_permitir_bono_regular', 'rpc/fn_persona_actual_id', 'rpc/fn_politica_firmar_con_firma_empresa', 'configuracion', 'documentos_firmados',
    'parametros_laborales', 'personas', 'sedes']),
  ('seguros', array[
    'rpc/fn_seguro_adjuntar', 'rpc/fn_seguro_anular', 'rpc/fn_seguro_archivos', 'rpc/fn_seguro_asegurados', 'rpc/fn_seguro_asignar',
    'rpc/fn_seguro_cambio_marcar', 'rpc/fn_seguro_corregir', 'rpc/fn_seguro_historial', 'rpc/fn_seguro_marcar_paso', 'rpc/fn_seguro_registrar',
    'rpc/fn_seguro_registrar_varias', 'rpc/fn_seguro_retirar_archivo', 'rpc/fn_seguro_tipo_activar', 'rpc/fn_seguro_tipo_crear',
    'rpc/fn_seguro_tipo_editar', 'rpc/fn_seguro_volver_al_automatico', 'rpc/fn_seguros_cambios', 'rpc/fn_seguros_equipo', 'rpc/fn_seguros_tablero',
    'rpc/fn_seguros_tipos', 'personas']),
  ('objetivos', array[
    'rpc/fn_mes_planilla_pagado', 'rpc/fn_objetivo_agregar', 'rpc/fn_objetivo_editar', 'rpc/fn_objetivo_eliminar', 'rpc/fn_objetivo_marcar',
    'rpc/fn_objetivos_checklist', 'rpc/fn_objetivos_copiar_mes_anterior', 'rpc/fn_objetivos_historial', 'rpc/fn_objetivos_resumen',
    'rpc/fn_quitar_rendimiento', 'rpc/fn_set_objetivos', 'rpc/fn_set_rendimiento', 'personas']),
  ('casos', array[
    'rpc/fn_mis_medidas', 'rpc/fn_organo_titulo_x_cerrar', 'rpc/fn_organo_titulo_x_guardar', 'rpc/fn_organos_titulo_x', 'rpc/fn_reporte_abrir',
    'rpc/fn_reporte_adjuntar', 'rpc/fn_reporte_adjuntos', 'rpc/fn_reporte_anotar_accion', 'rpc/fn_reporte_cerrar', 'rpc/fn_reporte_derivar',
    'rpc/fn_reporte_detalle', 'rpc/fn_reporte_en_revision', 'rpc/fn_reporte_escalar', 'rpc/fn_reporte_eventos', 'rpc/fn_reporte_expedientes',
    'rpc/fn_reporte_hilo', 'rpc/fn_reporte_indicios_delito', 'rpc/fn_reporte_lideres', 'rpc/fn_reporte_medida', 'rpc/fn_reporte_medida_cumplida',
    'rpc/fn_reporte_medidas', 'rpc/fn_reporte_mensaje', 'rpc/fn_reporte_padron', 'rpc/fn_reporte_personas', 'rpc/fn_reporte_plazo_cumplir',
    'rpc/fn_reporte_plazos', 'rpc/fn_reporte_reclasificar', 'rpc/fn_reportes_bandeja', 'rpc/fn_reportes_mios', 'rpc/fn_ve_casos', 'personas',
    'reportes', 'sedes']),
  ('disciplina', array[
    'rpc/fn_areas', 'rpc/fn_bandeja_marcar_visto', 'rpc/fn_cargo_de_rol', 'rpc/fn_cargos_detalle', 'rpc/fn_conducta_antecedentes',
    'rpc/fn_expediente_adjuntar', 'rpc/fn_expediente_anular', 'rpc/fn_expediente_cerrar_sin_entrega', 'rpc/fn_expediente_comunicar_cargos',
    'rpc/fn_expediente_crear_conducta', 'rpc/fn_expediente_devolver_caso', 'rpc/fn_expediente_editar_borrador', 'rpc/fn_expediente_entregar',
    'rpc/fn_expediente_enviar_a_info', 'rpc/fn_expediente_firmantes', 'rpc/fn_expediente_firmar', 'rpc/fn_expediente_generar_falta',
    'rpc/fn_expediente_generar_tardanza', 'rpc/fn_expediente_reabrir', 'rpc/fn_expediente_resolver', 'rpc/fn_expediente_retirar_de_info',
    'rpc/fn_expediente_set_suspension', 'rpc/fn_expediente_tomar_caso', 'rpc/fn_expediente_valorar_descargo', 'rpc/fn_faltas_resumen',
    'rpc/fn_firma_de_memo', 'rpc/fn_sin_constancia_del_reglamento', 'rpc/fn_tardanzas_resumen', 'ausencias', 'configuracion', 'descargos_presentados',
    'expediente_adjuntos', 'expediente_disciplinario', 'expediente_traspasos', 'faltas_catalogo', 'faltas_rotulos', 'jornadas', 'lecturas_memo',
    'personas', 'recepciones_cargos', 'sedes', 'tardanzas_justificadas', 'tipos_ausencia']),
  ('planilla', array[
    'rpc/fn_agregar_movimiento', 'rpc/fn_boleta_depositos', 'rpc/fn_crear_periodo', 'rpc/fn_eliminar_periodo', 'rpc/fn_feriados',
    'rpc/fn_grati_cts_agregar_pendientes', 'rpc/fn_grati_cts_periodo', 'rpc/fn_liquidaciones_del_periodo', 'rpc/fn_pago_persona_desmarcar',
    'rpc/fn_pago_persona_marcar', 'rpc/fn_pago_personas_estado', 'rpc/fn_periodo_grupos_estado', 'rpc/fn_periodo_pagado', 'rpc/fn_periodos',
    'rpc/fn_planilla_calcular_persona', 'rpc/fn_planilla_congelar_pendientes', 'rpc/fn_planilla_foto_diferencias', 'rpc/fn_planilla_variacion',
    'rpc/fn_proyeccion_periodo', 'rpc/fn_proyeccion_planilla', 'rpc/fn_pruebas_abiertas', 'rpc/fn_quitar_feriado', 'rpc/fn_quitar_movimiento',
    'rpc/fn_registrar_desembolso', 'rpc/fn_repagar_periodo', 'rpc/fn_resolver_seguimiento_planilla', 'rpc/fn_revertir_pago', 'rpc/fn_set_feriado',
    'rpc/fn_set_sueldo_base_legal', 'rpc/fn_simular_planilla', 'rpc/fn_subvenciones_practicante', 'datos_personales', 'personas',
    'planilla_pago_persona_eventos', 'reversas_pago']),
  ('boletas', array[
    'rpc/fn_boleta_anulaciones', 'rpc/fn_boleta_anular', 'rpc/fn_boleta_constancia', 'rpc/fn_boleta_datos_de_constancia',
    'rpc/fn_boleta_guardar_version', 'rpc/fn_boleta_marcar_papel', 'rpc/fn_boleta_partes', 'rpc/fn_boleta_restablecer', 'rpc/fn_boleta_versiones',
    'rpc/fn_boletas_publicar', 'rpc/fn_boletas_tablero', 'rpc/fn_periodos', 'boletas', 'personas']),
  ('provisiones', array[
    'rpc/fn_beneficio_decidir', 'rpc/fn_beneficio_decision_vigente', 'rpc/fn_provisiones', 'rpc/fn_subvenciones_practicante',
    'desembolsos_beneficios', 'personas']),
  ('costos', array[
    'rpc/fn_costos_planilla', 'rpc/fn_periodos', 'personas']),
  ('liquidaciones', array[
    'rpc/fn_avisos_vinculo', 'rpc/fn_cts_trunca', 'rpc/fn_firma_empresa', 'rpc/fn_grati_trunca', 'rpc/fn_liquidacion', 'rpc/fn_liquidacion_anular',
    'rpc/fn_liquidacion_constancia_estado', 'rpc/fn_liquidacion_constatar', 'rpc/fn_liquidacion_descuentos_del_cese',
    'rpc/fn_liquidacion_diferencias', 'rpc/fn_liquidacion_pagar', 'rpc/fn_liquidacion_periodos_anteriores', 'rpc/fn_liquidaciones_lista',
    'rpc/fn_liquidaciones_pendientes', 'rpc/fn_liquidaciones_vencidas_bandeja', 'rpc/fn_mi_firma', 'rpc/fn_papeles_cese', 'rpc/fn_periodos',
    'rpc/fn_remuneracion_computable', 'rpc/fn_vacaciones_truncas', 'configuracion', 'datos_personales', 'personas', 'sedes']),
  ('educacion', array[
    'rpc/fn_educacion_adjuntar_comprobante', 'rpc/fn_educacion_anular', 'rpc/fn_educacion_anular_efecto', 'rpc/fn_educacion_apoyo_pagado',
    'rpc/fn_educacion_aprobadas_del_periodo', 'rpc/fn_educacion_atender_aviso_fin', 'rpc/fn_educacion_avisos_fin_pendientes',
    'rpc/fn_educacion_candidatos', 'rpc/fn_educacion_cerrar', 'rpc/fn_educacion_coberturas', 'rpc/fn_educacion_configurar',
    'rpc/fn_educacion_entregas', 'rpc/fn_educacion_entregas_pendientes', 'rpc/fn_educacion_enviar_entrega', 'rpc/fn_educacion_fijar_calendario',
    'rpc/fn_educacion_historial', 'rpc/fn_educacion_limite_comprobante', 'rpc/fn_educacion_listar', 'rpc/fn_educacion_meses_sin_papel',
    'rpc/fn_educacion_papeles', 'rpc/fn_educacion_por_atender', 'rpc/fn_educacion_quitar_comprobante', 'rpc/fn_educacion_registrar',
    'rpc/fn_educacion_resolver_entrega', 'rpc/fn_educacion_resolver_solicitud', 'rpc/fn_educacion_revertir_aprobacion',
    'rpc/fn_educacion_revertir_efecto', 'rpc/fn_educacion_saldo', 'rpc/fn_educacion_situacion', 'rpc/fn_educacion_solicitudes_pendientes',
    'rpc/fn_personas_funciones', 'configuracion', 'educacion_entregas', 'educacion_solicitudes', 'periodos_planilla', 'personas']),
  ('feriados', array[
    'rpc/fn_acta_descanso', 'rpc/fn_acta_descanso_ubicacion', 'rpc/fn_actas_descanso', 'rpc/fn_feriados_laborados',
    'rpc/fn_otorgar_descanso_sustitutorio', 'rpc/fn_quitar_descanso_sustitutorio', 'rpc/fn_registrar_acta_descanso', 'rpc/fn_subir_acta_descanso',
    'feriados', 'feriados_descanso_sustitutorio', 'personas', 'sedes']),
  ('politica_salarial', array[
    'rpc/fn_acusar_politica_salarial', 'rpc/fn_acuses_politica_salarial', 'rpc/fn_cuadro_categorias', 'rpc/fn_firma_empresa',
    'rpc/fn_mi_rango_actual', 'rpc/fn_politica_salarial_vigente', 'rpc/fn_publicar_politica_salarial', 'rpc/fn_set_categoria', 'datos_personales',
    'personas', 'politica_salarial', 'politica_salarial_acuses', 'sedes']),
  ('normas', array[
    'rpc/fn_acusar_documento', 'rpc/fn_acuses_documento', 'rpc/fn_documentos_vigentes', 'rpc/fn_publicar_documento', 'rpc/fn_registrar_acuse_papel',
    'rpc/fn_restaurar_documento', 'datos_personales', 'documentos_acuses', 'documentos_institucionales', 'documentos_tipos',
    'documentos_tipos:escribir', 'personas']),
  ('anuncios', array[
    'rpc/fn_anular_anuncio', 'rpc/fn_anuncio_publicar_borrador', 'rpc/fn_anuncios_vigentes', 'rpc/fn_comunicado_borrador',
    'rpc/fn_marcar_anuncio_leido', 'rpc/fn_marcar_novedad_vista', 'rpc/fn_publicar_anuncio', 'novedades_vistas', 'personas', 'sedes']),
  ('hoja_sede', array[
    'rpc/fn_areas', 'rpc/fn_faltas_resumen', 'rpc/fn_jornadas_extra', 'rpc/fn_metas_cobertura', 'rpc/fn_personas_funciones',
    'rpc/fn_puestos_resueltos', 'rpc/fn_tardanzas_resumen', 'feriados', 'horarios_asignados', 'jornadas', 'marcajes', 'metas_cobertura', 'personas',
    'puestos_planificados', 'sedes', 'turnos']),
  ('exportar', array[
    'rpc/fn_jornadas_extra', 'correcciones_auditoria', 'jornadas', 'marcajes', 'personas']),
  ('archivo', array[
    'rpc/fn_archivo_empresa', 'rpc/fn_archivo_retirar', 'rpc/fn_archivo_subir', 'personas', 'sedes']),
  ('areas', array[
    'rpc/fn_area_activa', 'rpc/fn_areas', 'rpc/fn_guardar_area', 'personas']),
  ('sedes', array[
    'rpc/fn_guardar_sede', 'rpc/fn_sede_activa', 'personas', 'sedes']),
  ('cuentas', array[
    'rpc/fn_set_rol', 'personas']),
  ('roles', array[
    'rpc/fn_rol_acceso_archivar', 'rpc/fn_rol_acceso_asignar', 'rpc/fn_rol_acceso_crear', 'rpc/fn_rol_acceso_guardar', 'rpc/fn_rol_acceso_renombrar',
    'rpc/fn_rol_acceso_restaurar', 'rpc/fn_roles_acceso_actividad', 'rpc/fn_roles_acceso_cuentas', 'rpc/fn_roles_acceso_listar',
    'personas']),
  ('apariencia', array[
    'configuracion', 'configuracion:escribir', 'personas']),
  ('parametros', array[
    'rpc/fn_ausencias_subsidio', 'rpc/fn_parametro_cambiar', 'rpc/fn_parametro_cambiar_vigencia', 'rpc/fn_parametro_comunicado',
    'rpc/fn_parametro_vista_previa', 'rpc/fn_parametros_historial', 'rpc/fn_parametros_listar', 'rpc/fn_pruebas_abiertas',
    'rpc/fn_sueldo_grupo_cambiar', 'rpc/fn_sueldo_grupo_vista_previa', 'periodos_planilla', 'personas'])
) as v (modulo, recursos), unnest(v.recursos) as r (recurso)
on conflict do nothing;

-- Las dos de la 0650, que viajó en otro PR el mismo día: se anotan si ya están en esta base.
insert into modulos_panel_recursos (modulo, recurso)
select v.modulo, v.recurso
  from (values ('horarios', 'rpc/fn_horario_en_fechas_plan'), ('horarios', 'rpc/fn_set_horario_en_fechas')) as v (modulo, recurso)
 where to_regproc('public.' || substr(v.recurso, 5)) is not null
on conflict do nothing;

-- ── 2. La puerta ─────────────────────────────────────────────────────────────

-- (0652) Mismo contrato que siempre: el nivel de la cuenta, o null si no es una
-- persona activa. Lo único nuevo es el recorte.
create or replace function fn_rol_actual()
returns rol_usuario
language plpgsql stable security definer set search_path = public as $$
declare
  -- (0652)
  v_id      uuid;
  v_nivel   rol_usuario;
  v_recurso text;
  v_rol     uuid;
begin
  select id, rol into v_id, v_nivel from personas where auth_user_id = auth.uid() and estado = 'activo';
  if v_nivel is null or v_nivel = 'integrante' then
    return v_nivel;
  end if;

  v_recurso := ltrim(current_setting('request.path', true), '/');
  if v_recurso is null or v_recurso = '' then
    return v_nivel;
  end if;
  if starts_with(v_recurso, 'rest/v1/') then
    v_recurso := substr(v_recurso, 9);
  end if;
  if starts_with(v_recurso, 'rpc/') then
    if position('%' in v_recurso) > 0 or position('//' in v_recurso) > 0 then v_recurso := '%'; end if;
  elsif position('/' in v_recurso) = 0 then
    if position('%' in v_recurso) > 0 then
      v_recurso := '%';
    elsif coalesce(current_setting('request.method', true), 'GET') not in ('GET', 'HEAD') then
      v_recurso := v_recurso || ':escribir';
    end if;
  end if;

  -- Primero si ALGÚN rol lo tiene apagado, que casi nunca; solo entonces, qué rol tiene
  -- esta persona. Es la misma cuenta de `fn_rol_acceso_de`, escrita aquí porque llamarla
  -- costaba 150 µs por vez: a una función SQL Postgres le rehace el plan en cada consulta,
  -- y a esta se le guarda. La prueba 536 compara las dos.
  if exists (select 1 from roles_acceso_recursos_apagados where recurso = v_recurso) then
    select r.id into v_rol from roles_acceso_personas rp join roles_acceso r on r.id = rp.rol_id
     where rp.persona_id = v_id and r.nivel = v_nivel;
    if v_rol is null then
      select r.id into v_rol from roles_acceso r where r.es_sistema and r.nivel = v_nivel;
    end if;
    if exists (select 1 from roles_acceso_recursos_apagados where recurso = v_recurso and rol_id = v_rol) then
      return 'integrante';
    end if;
  end if;
  return v_nivel;
end;
$$;

-- ── 3. Las que leían el rol por su cuenta ────────────────────────────────────

do $$
declare
  c record;
  v_def text;
  v_veces int;
begin
  for c in
    select * from (values
      ('fn_verificar_corrector(uuid)',
       'select id, rol, sede_base_id into v_corr_id, v_corr_rol, v_corr_sede',
       'select id, fn_rol_actual(), sede_base_id into v_corr_id, v_corr_rol, v_corr_sede'),
      ('fn_puede_resolver_disponibilidad(uuid)',
       'select rol, sede_base_id into v_yo_rol, v_yo_sede from personas where id = v_yo',
       'select fn_rol_actual(), sede_base_id into v_yo_rol, v_yo_sede from personas where id = v_yo'),
      ('fn_set_puesto_base',
       'select id, rol, sede_base_id into v_editor_id, v_editor_rol, v_editor_sede',
       'select id, fn_rol_actual(), sede_base_id into v_editor_id, v_editor_rol, v_editor_sede'),
      ('fn_set_almacen_del_dia',
       'select id, rol, sede_base_id into v_editor_id, v_editor_rol, v_editor_sede',
       'select id, fn_rol_actual(), sede_base_id into v_editor_id, v_editor_rol, v_editor_sede'),
      ('fn_set_almuerzo_del_dia',
       'select id, rol, sede_base_id into v_editor_id, v_editor_rol, v_editor_sede',
       'select id, fn_rol_actual(), sede_base_id into v_editor_id, v_editor_rol, v_editor_sede'),
      ('fn_publicar_semana',
       'select * into v_editor from personas where auth_user_id = auth.uid() and estado = ''activo'';',
       'select * into v_editor from personas where auth_user_id = auth.uid() and estado = ''activo''; v_editor.rol := fn_rol_actual();'),
      ('fn_turnos_borrador_puede',
       'select * into v_editor from personas where auth_user_id = auth.uid() and estado = ''activo'';',
       'select * into v_editor from personas where auth_user_id = auth.uid() and estado = ''activo''; v_editor.rol := fn_rol_actual();'),
      ('fn_renovaciones_de_mi_sede',
       'and yo.rol = ''supervisor_sede''',
       'and fn_rol_actual() = ''supervisor_sede''')
    ) as x (funcion, antes, despues)
  loop
    select count(*) into v_veces from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = split_part(c.funcion, '(', 1);
    if v_veces <> 1 then
      raise exception '0652 · PARA. Esperaba una sola % y hay %. No se aplicó nada.', split_part(c.funcion, '(', 1), v_veces;
    end if;
    select pg_get_functiondef(p.oid) into v_def from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = split_part(c.funcion, '(', 1);
    if position(c.despues in v_def) > 0 then
      raise notice '0652 · % ya preguntaba a fn_rol_actual.', c.funcion;
      continue;
    end if;
    v_veces := (length(v_def) - length(replace(v_def, c.antes, ''))) / length(c.antes);
    if v_veces <> 1 then
      raise exception '0652 · PARA. En % el fragmento a cambiar aparece % veces y esperaba 1. No se aplicó nada.', c.funcion, v_veces;
    end if;
    execute replace(v_def, c.antes, c.despues);
  end loop;
end;
$$;

revoke all on function fn_roles_acceso_recalcular(uuid), fn_roles_acceso_apagados_cambio() from public, anon, authenticated;
grant execute on function fn_rol_actual() to authenticated;

select fn_roles_acceso_recalcular();

insert into migraciones_aplicadas (numero, nombre)
values (652, 'un_modulo_apagado_se_cierra_en_la_base')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

-- ── Comprobación ─────────────────────────────────────────────────────────────
-- Esperado: recursos 470 (468 si la 0650 no está) · la_puerta true · las_ocho 8 · recortados 0 si nadie
-- apagó nada todavía · registro «652 · …».
select
  (select count(distinct recurso) from modulos_panel_recursos) as recursos,
  (select position('(0652)' in prosrc) > 0 from pg_proc where oid = 'public.fn_rol_actual()'::regprocedure) as la_puerta,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosrc ~ 'fn_rol_actual\(\)'
      and p.proname in ('fn_verificar_corrector', 'fn_puede_resolver_disponibilidad', 'fn_set_puesto_base', 'fn_set_almacen_del_dia',
                        'fn_set_almuerzo_del_dia', 'fn_publicar_semana', 'fn_turnos_borrador_puede', 'fn_renovaciones_de_mi_sede')) as las_ocho,
  (select count(*) from roles_acceso_recursos_apagados) as recortados,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 652) as registro;
