-- ============================================================================
-- 0646 · Tres índices repetidos y un search_path que faltaba
-- ============================================================================
--
-- QUÉ PROMETE
--   · `turnos`, `tardanzas_justificadas` y `feriados_descanso_sustitutorio`
--     dejan de mantener dos índices idénticos sobre las mismas columnas. Se
--     queda el ÚNICO, que es el que además impide el duplicado; se va su gemelo.
--   · `fn_set_rol` queda con su `search_path` fijo, como todas las demás
--     funciones `security definer` de `public`.
--   · Ninguna consulta cambia de resultado.
--
-- LO QUE SE MIDIÓ (producción, 2026-12-22)
--   Las tres tablas tienen, cada una, dos índices con las mismas columnas en el
--   mismo orden: uno único (el de la restricción) y otro igual, sin serlo:
--     turnos                          turnos_persona_id_fecha_key   = idx_turnos_persona_fecha
--     tardanzas_justificadas          tardanzas_…_persona_id_fecha_key = idx_tardanza_justif
--     feriados_descanso_sustitutorio  uq_dcs_feriado                = idx_dcs_persona_feriado
--   El planificador venía eligiendo el gemelo (141 mil, 76 mil y 3,8 millones de
--   usos en 40 días, contra 305, 4 y 0 del único). Como son idénticos, al quitar
--   el gemelo usa el único: mismo plan, mismo costo.
--   NO ACELERA NADA MEDIBLE. Lo que se gana es que cada escritura en esas tablas
--   deja de mantener un índice de más. Es higiene, y se dice así.
--
-- POR QUÉ ASÍ
--   · Se quita el que no es único: el único no se puede quitar (es la
--     restricción que impide dos turnos de la misma persona el mismo día).
--   · Antes de quitar cada gemelo se comprueba, AL PEGAR, que su pareja única
--     existe y es idéntica (columnas, orden, sin filtro ni expresiones). Si no,
--     ese gemelo se queda y la migración lo dice.
--   · Los candados de las tres tablas se piden sin esperar (molde: 0604).
--
-- LO QUE NO SE HACE, Y POR QUÉ
--   · Purgar `cron.job_run_details`: 15.936 filas y 2,5 MB desde julio; crece
--     unos 6 MB al año. No pesa en ninguna consulta y sería borrar un registro.
--   · Quitar índices «sin uso»: los que hay están en tablas de pocas filas, donde
--     Postgres prefiere recorrer la tabla. Van a servir cuando crezcan.
--
-- ORDEN: no depende de ningún PR ni de la 0645.
--
-- SE REVIERTE con:
--   create index if not exists idx_turnos_persona_fecha on public.turnos (persona_id, fecha);
--   create index if not exists idx_tardanza_justif on public.tardanzas_justificadas (persona_id, fecha);
--   create index if not exists idx_dcs_persona_feriado on public.feriados_descanso_sustitutorio (persona_id, fecha_feriado);
--   alter function public.fn_set_rol(uuid, rol_usuario) reset search_path;
-- ============================================================================

-- ── 1. Los candados, sin esperar con ninguno en la mano ──────────────────────
do $$
declare
  v_intentos int := 0;
begin
  loop
    begin
      lock table public.turnos, public.tardanzas_justificadas, public.feriados_descanso_sustitutorio
        in access exclusive mode nowait;
      exit;
    exception when lock_not_available then
      v_intentos := v_intentos + 1;
      if v_intentos >= 50 then
        raise exception '0646: no se pudieron tomar los candados en 10 s: hay mucho movimiento en este momento. No se aplicó nada; vuelve a pegarla en un rato.';
      end if;
      perform pg_sleep(0.2);
    end;
  end loop;
end $$;

-- ── 2. Quitar cada gemelo, solo si su pareja única existe y es idéntica ──────
do $$
declare
  r record;
  v_iguales boolean;
begin
  for r in
    select * from (values
      ('public.idx_turnos_persona_fecha', 'public.turnos_persona_id_fecha_key'),
      ('public.idx_tardanza_justif',      'public.tardanzas_justificadas_persona_id_fecha_key'),
      ('public.idx_dcs_persona_feriado',  'public.uq_dcs_feriado')
    ) as v(gemelo, unico)
  loop
    if to_regclass(r.gemelo) is null then
      raise notice '0646: % ya no existe.', r.gemelo;
      continue;
    end if;
    select g.indrelid = u.indrelid
       and u.indisunique and u.indisvalid
       and g.indkey::text = u.indkey::text
       and g.indclass::text = u.indclass::text
       and g.indoption::text = u.indoption::text
       and g.indcollation::text = u.indcollation::text
       and g.indpred is null and u.indpred is null
       and g.indexprs is null and u.indexprs is null
      into v_iguales
      from pg_index g, pg_index u
     where g.indexrelid = to_regclass(r.gemelo)
       and u.indexrelid = to_regclass(r.unico);
    if v_iguales is not true then
      raise exception '0646: % no tiene un índice único idéntico (%): no se quita. No se aplicó nada.', r.gemelo, r.unico;
    end if;
    execute format('drop index %s', r.gemelo);
  end loop;
end $$;

-- ── 3. El search_path que faltaba ────────────────────────────────────────────
-- `alter function … set` no toca el cuerpo: la función es la de la 0295.
alter function public.fn_set_rol(uuid, rol_usuario) set search_path = public;

insert into migraciones_aplicadas (numero, nombre)
values (646, 'tres_indices_repetidos_y_un_search_path')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

-- Una fila. Lo que tiene que decir: gemelos_que_quedan = 0 · unicos = 3 ·
-- definer_sin_search_path = 0 · registro = '646 tres_indices_repetidos_y_un_search_path'
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname in ('idx_turnos_persona_fecha', 'idx_tardanza_justif', 'idx_dcs_persona_feriado')) as gemelos_que_quedan,
  (select count(*) from pg_index i join pg_class c on c.oid = i.indexrelid join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and i.indisunique
      and c.relname in ('turnos_persona_id_fecha_key', 'tardanzas_justificadas_persona_id_fecha_key', 'uq_dcs_feriado')) as unicos,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')) as definer_sin_search_path,
  (select numero || ' ' || nombre from migraciones_aplicadas where numero = 646) as registro;
