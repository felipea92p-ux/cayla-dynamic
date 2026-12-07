-- ============================================================================
-- 0631 — La política salarial lee el monto del bono de la base
-- ============================================================================
--
-- QUÉ PROMETE
--
--   Que `fn_cuadro_categorias()` —lo que lee la política salarial para armar su
--   texto— devuelva también `bono_cumpleanos`: el monto vigente del bono de
--   cumpleaños, tal como lo paga la firma (`fn_bono_monto_vigente`, 0477).
--   Nada más cambia: categorías, movilidad y brecha salen igual que en la 0145.
--
-- POR QUÉ
--
--   La política escribía «S/ 180» a mano en dos lugares mientras el monto que
--   se paga vive en `parametros_laborales`. Si el bono subía, el documento
--   seguía diciendo 180, y como el texto no cambiaba, `documentoTieneCambios`
--   no pedía volver a publicarlo: el equipo habría seguido dejando constancia
--   de un monto falso. Ahora el texto se arma con el número de la base, y un
--   monto distinto vuelve la versión publicada «Desactualizada».
--
-- QUÉ ASUME
--
--   · `fn_bono_monto_vigente()` (0477) existe y es `security definer`.
--   · El cuerpo de producción es el de la 0145 (el freno lo comprueba).
--
-- DECIDÍ:     agregar una clave al jsonb que la política ya lee, como hacen las
--             tarifas de movilidad desde la 0145.
-- DESCARTÉ:   que la pantalla lea `parametros_laborales` por su cuenta: es una
--             segunda consulta, con su propia regla de vigencia, para un dato
--             que ya tiene una función que lo dice. Dos lecturas del mismo
--             monto es la forma de que la política y la constancia no coincidan.
-- SE ROMPE SI: alguien vuelve a pegar la 0145. Su `create or replace` quitaría
--             la clave y la política dejaría de mencionar el bono (no inventa
--             un monto: lo calla). Se nota en «Versiones y publicación».
--
-- ORDEN: se pega ANTES de fusionar el PR que cambia la política. Si el código
-- llegara primero, la política callaría el bono hasta que esto se pegue.
--
-- MD5 DE PARTIDA — fn_cuadro_categorias (0145, 3959 caracteres), medido en
-- PRODUCCIÓN el 2026-12-07 (coincide con el repositorio):
--   tal cual        cf790aadc2695bdcf2ce6194646e7065
--   sin comentarios c0f547bcb551f2543f64305b9e30f816
--
-- CÓMO SE REVIERTE
--
--   Volver a pegar `fn_cuadro_categorias` de la 0145 (`create or replace`,
--   misma firma). La política deja de mencionar el bono hasta que se corrija.
--
-- Idempotente: se puede pegar dos veces (la segunda, el freno se salta solo).
-- ============================================================================


-- ── 0 · EL FRENO ────────────────────────────────────────────────────────────
do $freno$
begin
  if exists (select 1 from migraciones_aplicadas
              where numero = 631 and nombre = 'la_politica_salarial_lee_el_monto_del_bono') then
    raise notice '0631 ya estaba aplicada: no se comprueba el md5 de partida.';
    return;
  end if;
  if not exists (
    select 1
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
           lateral (values (p.prosrc), (replace(p.prosrc, chr(13), ''))) as v(src)
     where n.nspname = 'public' and p.proname = 'fn_cuadro_categorias'
       and (md5(v.src) = 'cf790aadc2695bdcf2ce6194646e7065'
            or md5(array_to_string(array(
                 select regexp_replace(l, '[[:space:]]*--.*$', '')
                 from unnest(string_to_array(v.src, chr(10))) as l
                 where btrim(l) not like '--%'
               ), chr(10))) = 'c0f547bcb551f2543f64305b9e30f816'))
  then
    raise exception E'PARA. Producción no tiene el cuerpo de fn_cuadro_categorias del que se copió esta migración (0145).\nCorre ./scripts/donde-vive.sh fn_cuadro_categorias y reconstrúyela desde la versión de producción. (Nada se ha modificado.)';
  end if;
end
$freno$;


-- ── 1 · El cuadro, con el monto del bono ────────────────────────────────────
-- Cuerpo de la 0145; el único cambio es el bloque marcado CAMBIO 0631.
create or replace function fn_cuadro_categorias()
returns jsonb
language plpgsql stable security definer set search_path = public
as $fn$
declare v_out jsonb; v_hay_topes boolean;
begin
  -- CAMBIO 0631 (marcador): devuelve también el monto vigente del bono de cumpleaños.
  -- Sin guard de rol: la ley obliga a informarlo a todo el equipo. Solo trae
  -- categorías, funciones y el monto declarado por categoría — nunca cuánto
  -- gana una persona concreta.
  if fn_persona_actual_id() is null then
    raise exception 'Inicia sesion para ver el cuadro de categorias.';
  end if;

  v_hay_topes := to_regclass('public.topes_educacion_rango') is not null;

  select jsonb_build_object(
    'categorias', coalesce((
      select jsonb_agg(jsonb_build_object(
        'rango',       c.rango,
        'orden',       c.orden,
        'proposito',   c.proposito,
        'funciones',   c.funciones,
        'requisitos',  c.requisitos,
        'criterio',    c.criterio,
        'personas',    coalesce(b.n, 0),
        -- Lo que se publica. Sale de la política, no de los contratos.
        'salario_declarado', c.salario_declarado,
        -- Se siguen trayendo para la pantalla de administracion (permiten ver
        -- si alguien quedó por debajo del monto declarado de su categoría),
        -- pero YA NO son lo que el documento publica.
        'salario_min', b.minimo,
        'salario_max', b.maximo,
        'tope_educacion', case when v_hay_topes then te.tope else null end,
        'factores', coalesce((
          select jsonb_agg(jsonb_build_object('factor', f.factor, 'nivel', f.nivel)
                           order by f.factor_orden)
          from factores_categoria f where f.rango = c.rango
        ), '[]'::jsonb)
      ) order by c.orden)
      from categorias_laborales c
      left join lateral (
        select count(*)::int as n,
               min(a.salario_mensual_soles) as minimo,
               max(a.salario_mensual_soles) as maximo
        from asignaciones_salario a
        join personas p on p.id = a.persona_id
        where a.rango = c.rango
          and a.vigente_hasta is null
          and p.estado = 'activo'
          -- LA CORRECCIÓN. Un locador está activo y tiene rango, pero su
          -- honorario no es una remuneración: contarlo inflaba la categoría y
          -- desordenaba la escala publicada.
          and p.tipo_vinculo = 'planilla'
      ) b on true
      left join lateral (
        select case when v_hay_topes then (
          select t.tope_mensual from topes_educacion_rango t where t.rango = c.rango
        ) end as tope
      ) te on true
    ), '[]'::jsonb),

    -- Las tarifas de movilidad vigentes. Se leen igual que todo lo demás: si
    -- mañana sube el pasaje, el documento lo dice solo.
    --
    -- POR QUÉ `to_jsonb(pl.*)->>'sede_codigo'` Y NO `pl.sede_codigo`: la columna
    -- puede no existir todavía en una base que no aplicó la tarifa por sede.
    -- Buscada por nombre en tiempo de ejecución, ausente devuelve null y el
    -- documento habla de una tarifa única en vez de reventar.
    'movilidad', coalesce((
      select jsonb_agg(jsonb_build_object(
               'sede',  to_jsonb(pl.*)->>'sede_codigo',
               'valor', pl.valor)
             order by pl.vigente_desde desc)
      from parametros_laborales pl
      where pl.clave = 'movilidad_diaria'
        and pl.vigente_desde <= fn_hoy_lima()
        and (pl.vigente_hasta is null or pl.vigente_hasta >= fn_hoy_lima())
    ), '[]'::jsonb),

    -- La proporción entre lo más alto y lo más bajo que se paga hoy. Mismo
    -- filtro que arriba, y por la misma razón: un honorario alto de un locador
    -- hacía que el documento declarara una desigualdad que no existe entre
    -- las remuneraciones de la empresa.
    'brecha', (
      select case when min(a.salario_mensual_soles) > 0
                  then round(max(a.salario_mensual_soles) / min(a.salario_mensual_soles), 2)
             end
      from asignaciones_salario a
      join personas p on p.id = a.persona_id
      where a.vigente_hasta is null
        and p.estado = 'activo'
        and p.tipo_vinculo = 'planilla'
    ),

    -- ⇩⇩⇩ CAMBIO 0631 ⇩⇩⇩ El monto del bono de cumpleaños, de la misma fuente
    -- que lo paga (`fn_bono_monto_vigente`, 0477: `parametros_laborales`, clave
    -- `bono_onomastico`). Hasta hoy la política escribía «S/ 180» a mano: si el
    -- bono subía, el documento seguía diciendo 180 y nadie se enteraba de que
    -- había que volver a publicarlo. Null si no hay monto vigente: la política
    -- entonces no promete el bono, en vez de inventar una suma.
    'bono_cumpleanos', fn_bono_monto_vigente()
    -- ⇧⇧⇧ CAMBIO 0631 ⇧⇧⇧
  ) into v_out;

  return v_out;
end;
$fn$;

grant  execute on function fn_cuadro_categorias() to authenticated;
revoke execute on function fn_cuadro_categorias() from public, anon;

insert into migraciones_aplicadas (numero, nombre)
values (631, 'la_politica_salarial_lee_el_monto_del_bono')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

-- ── Comprobación ─────────────────────────────────────────────────────────
select
  (select position('CAMBIO 0631' in prosrc) > 0 from pg_proc where proname = 'fn_cuadro_categorias') as cuadro_al_dia,
  (select count(*) from pg_proc where proname = 'fn_cuadro_categorias') = 1                           as sin_sobrecargas,
  fn_bono_monto_vigente()                                                                            as monto_que_va_a_decir,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 631)                  as registro;
