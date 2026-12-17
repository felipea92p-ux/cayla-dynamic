-- ============================================================================
-- 0634 — La escala 2027 parte de S/ 1,300
-- ============================================================================
--
-- QUÉ PROMETE (decidido por Felipe el 2026-12-17)
--   Desde el 2027-01-01, y solo desde ahí:
--     · colibrí 1,230 → 1,300 · cayla 1,245 → 1,315 · support 1,260 → 1,330,
--       en el sueldo y en la base declarada, para quien está en planilla;
--     · los practicantes que hoy cobran S/ 1,230 o más (y menos de 1,300)
--       pasan a S/ 1,300;
--     · la Política salarial publica esos tres montos.
--   Aurora (1,360), oráculo (1,440) y archicayla (1,500) no cambian. Los
--   honorarios no cambian: no tienen sueldo mínimo. Solo sube.
--
-- QUÉ NO HACE, A PROPÓSITO
--   No toca la RMV ni la asignación familiar. El segundo tramo (S/ 1,300) lo
--   tiene que fijar otro decreto supremo (D.S. 015-2026-TR) que a la fecha no
--   ha salido. Subir sueldos antes es voluntario; subir la asignación a S/ 130
--   sin decreto no se podría deshacer. Cuando salga, va en otra migración.
--
-- CUÁNDO SE PEGA: desde el 2027-01-01 y ANTES de calcular la planilla de enero.
--   Antes de enero se niega: la Política salarial, la base legal y «el sueldo
--   vigente» de las pantallas no llevan fecha y mostrarían 2027 en 2026. El
--   sueldo rige desde el 01/01 aunque se pegue después (la planilla paga por
--   día con el tramo de cada jornada). Los días 29 al 31 de diciembre del
--   periodo de enero se pagan al sueldo anterior.
--
-- QUÉ ASUME
--   · Nadie a quien se le sube tiene sueldo fijo, base_provision propia, base
--     declarada sin confirmar ni un cambio de sueldo programado DESPUÉS del
--     01/01. Si alguno lo tiene, se detiene sin tocar nada.
--   · Un tramo que empieza justo el 01/01 (un cambio de rango que rige con el
--     año, como los dos pasos a Support registrados el 2026-12-17) no la
--     detiene: ese tramo se reemplaza con el monto 2027 de SU rango.
--
-- CÓMO SE REVIERTE
--   Un sueldo ya pagado no se baja (art. 30 inc. b, D.S. 003-97-TR). Antes del
--   primer pago: fn_set_salario por persona con el monto anterior desde el
--   2027-01-01, fn_set_sueldo_base_legal, y fn_set_categoria para la Política.
--
-- Idempotente: repegarla no abre tramos nuevos.
-- ============================================================================

begin;

do $mig$
declare
  c_desde constant date := date '2027-01-01';
  -- Solo para probar la migración antes de enero, dentro de begin … rollback.
  c_ensayo constant boolean := coalesce(current_setting('cayla.ensayo_0634', true), '') = 'si';
  v_c       record;
  v_admin   uuid;
  v_auth    uuid;
  v_subidos int := 0;
begin
  perform pg_advisory_xact_lock(hashtext('migracion 0634'));

  create temporary table t0634 on commit drop as
  select p.id as persona_id,
         p.tipo_vinculo,
         a.rango,
         a.salario_mensual_soles as sal,
         p.sueldo_base_legal as base,
         a.base_provision as bp,
         p.sueldo_fijo as sfijo,
         x.monto,
         exists (select 1 from asignaciones_salario f
                  where f.persona_id = p.id and f.vigente_desde > c_desde) as programado
    from personas p
    join asignaciones_salario a on a.persona_id = p.id and a.vigente_hasta is null
    cross join lateral (
      select case
        when p.tipo_vinculo = 'practicante'
          then case when a.salario_mensual_soles >= 1230 then 1300::numeric end
        when p.en_planilla
          then case a.rango when 'colibri' then 1300 when 'cayla' then 1315 when 'support' then 1330 end::numeric
      end as monto
    ) x
   where p.estado = 'activo'
     and coalesce(p.cuenta_de_servicio, false) = false
     and x.monto is not null
     and (a.salario_mensual_soles < x.monto
          or (a.salario_mensual_soles = x.monto and p.sueldo_base_legal < x.monto));

  if exists (select 1 from t0634) then
    if fn_hoy_lima() < c_desde and not c_ensayo then
      raise exception '0634 · esta migración se pega desde el 01/01/2027. No se toca nada.';
    end if;
    if exists (select 1 from t0634 where programado) then
      raise exception '0634 · hay un integrante con un cambio de sueldo ya registrado después del 01/01/2027; subirlo lo borraría. No se toca nada.';
    end if;
    if exists (select 1 from t0634 where bp is not null or sfijo is true) then
      raise exception '0634 · hay un integrante con sueldo fijo o base de provisión propia: se decide a mano. No se toca nada.';
    end if;
    if exists (select 1 from t0634 where base is null and tipo_vinculo <> 'practicante') then
      raise exception '0634 · hay un integrante en planilla con la base declarada sin confirmar. No se toca nada.';
    end if;

    select p.id, p.auth_user_id into v_admin, v_auth
      from personas p
     where p.rol = 'admin' and p.estado = 'activo' and p.auth_user_id is not null
     order by p.fecha_ingreso nulls last, p.id
     limit 1;
    if v_admin is null then
      raise exception '0634 · no hay un admin activo con usuario que firme el cambio. No se toca nada.';
    end if;
    perform set_config('request.jwt.claim.sub', v_auth::text, true);
    if fn_es_admin_o_lider() is not true then
      raise exception '0634 · la identidad prestada no dio sesión de administrador. No se toca nada.';
    end if;

    for v_c in select * from t0634 order by persona_id loop
      if v_c.sal < v_c.monto then
        perform fn_set_salario(v_c.persona_id, v_c.rango, v_c.monto, c_desde,
          'Escala 2027: el sueldo pasa a S/ ' || v_c.monto::text
          || ' desde el 01/01/2027. Decidido por Felipe el 2026-12-17. Migración 0634.');
      end if;
      if v_c.base < v_c.monto then
        perform fn_set_sueldo_base_legal(v_c.persona_id, v_c.monto);
        insert into correcciones_auditoria
          (persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
        values
          (v_c.persona_id, 'personas.sueldo_base_legal',
           'S/' || v_c.base::text, 'S/' || v_c.monto::text, v_admin,
           'Migración 0634: escala 2027, base declarada desde el 01/01/2027.');
      end if;
      v_subidos := v_subidos + 1;
    end loop;
  end if;

  -- La Política salarial y la base de las altas futuras. Solo suben.
  update categorias_laborales c
     set salario_declarado = v.monto,
         actualizado_por = coalesce(v_admin, c.actualizado_por),
         actualizado_at = now()
    from (values ('colibri', 1300.00), ('cayla', 1315.00), ('support', 1330.00)) as v(rango, monto)
   where c.rango = v.rango and coalesce(c.salario_declarado, 0) < v.monto;

  alter table personas alter column sueldo_base_legal set default 1300.00;

  raise notice '0634 · integrantes con sueldo o base actualizados: %', v_subidos;
end
$mig$;

insert into migraciones_aplicadas (numero, nombre)
values (634, 'la_escala_2027_parte_de_1300')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

commit;

-- Comprobación: cuántos quedaron en cada monto, sin nombres.
select p.tipo_vinculo, a.rango, a.salario_mensual_soles as sueldo,
       p.sueldo_base_legal as base_declarada, count(*) as personas
  from asignaciones_salario a join personas p on p.id = a.persona_id
 where a.vigente_hasta is null and p.estado = 'activo'
   and p.tipo_vinculo in ('planilla', 'practicante')
 group by 1, 2, 3, 4 order by 3, 1;
