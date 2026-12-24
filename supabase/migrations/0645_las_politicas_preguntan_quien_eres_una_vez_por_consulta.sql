-- ============================================================================
-- 0645 · Las políticas preguntan «quién eres» una vez por consulta
-- ============================================================================
--
-- QUÉ PROMETE
--   · Cada política de `public` que pregunta quién es la cuenta (su persona, su
--     rol, su sede, si es Admin o Líder de DO, la sede de su terminal) lo
--     pregunta UNA vez por consulta y no una vez por cada fila que mira.
--   · Nadie ve ni una fila más ni una fila menos que antes. No cambia ninguna
--     regla: cambia cuántas veces se evalúa la misma respuesta.
--   · Las políticas del terminal que preguntaban, fila por fila, «¿esta persona
--     marca en mi sede?» pasan a comparar contra la lista de la sede, armada una
--     vez (`fn_roster_terminal_actual`).
--
-- EL DEFECTO (medido en producción el 2026-12-22)
--   Una política como `persona_id = fn_persona_actual_id()` llama a la función
--   por CADA fila de la tabla. Esas funciones son `security definer`, así que
--   Postgres no las puede pegar dentro de la consulta, y en Postgres 17 una
--   función `language sql` se vuelve a planificar en cada llamada.
--     · `select count(*) from jornadas` como integrante: 528 ms y 43.229 bloques
--       leídos, con cuatro funciones por fila. La misma consulta con la política
--       escrita con `(select …)`: 5,6 ms y 750 bloques. Las mismas 270 filas.
--     · `marcajes`, la única tabla ya corregida (2026-10-30, a mano): 10,6 ms.
--     · 237 llamadas sin envolver en 172 políticas de 104 tablas.
--   El aviso de Supabase (`auth_rls_initplan`) solo mira `auth.uid()`: a estas
--   funciones propias no las ve, por eso nunca saltó.
--
-- POR QUÉ ASÍ
--   · `(select fn())` es la forma que documenta Supabase: Postgres la evalúa una
--     vez por consulta y reutiliza el valor. Es lo mismo SOLO si la función da
--     una sola respuesta por consulta: las seis son STABLE y no reciben nada de
--     la fila. Se comprueba al pegar (bloque 0); si alguna dejó de serlo, PARA.
--   · La migración LEE cada política viva y la envuelve; no trae las 172
--     copiadas. Copiadas, una política que otra sesión cambió entre el análisis
--     y la pegada volvería en silencio a su versión vieja. Así, lo que no sea
--     una de estas llamadas queda tal cual, letra por letra.
--   · Se puede pegar dos veces: lo ya envuelto no se vuelve a envolver.
--   · No se tocan las políticas que preguntan por la fila con otras funciones
--     (`fn_reporte_puede_ver(id)`, `fn_reporte_puede_gestionar(reporte_id)`,
--     `fn_reporte_es_autor(reporte_id)`, `fn_prueba_puede_actuar(persona_id)`,
--     `fn_anuncio_le_llega(audiencia, …)`): dependen de la fila de verdad y sus
--     tablas tienen decenas de filas. Lo que sí se envuelve dentro de ellas es la
--     pregunta de identidad que reciben como argumento.
--
-- QUÉ ASUME
--   · Que `fn_es_admin_o_lider`, `fn_persona_actual_id`, `fn_rol_actual`,
--     `fn_sede_actual_persona`, `fn_sede_actual_terminal` y `auth.uid` no son
--     VOLATILE y no reciben argumentos. Comprobado al pegar.
--   · `fn_roster_terminal_actual()` ya está en producción desde el 2026-10-30
--     (se pegó a mano junto con las cuatro políticas de `marcajes`, desde el repo
--     de Retail, y nunca quedó aquí). Este archivo la deja versionada con el
--     MISMO cuerpo, byte por byte (md5 65c964c36ee9242a7a0aee3f9321eb19): en
--     producción el `create or replace` no cambia nada.
--
-- UNA SOLA PEGADA, CON LOS CANDADOS TOMADOS SIN ESPERA (molde: 0604)
--   `alter policy` toma su tabla en exclusiva, y son 104 tablas. El bloque 3
--   pide todos los candados con NOWAIT; si una sola tabla está ocupada, deshace
--   el intento —y con él los candados que ya tenía— y reintenta a los 0,2 s,
--   hasta 10 s. Nunca espera con un candado en la mano, así que no puede cerrar
--   un deadlock con una pantalla. Medido en local: `alter policy` toma SOLO el
--   candado de su tabla (ninguno en `auth` ni en `storage`).
--   Mientras corre (menos de un segundo), las lecturas de esas tablas esperan.
--   Conviene pegarla fuera de la hora de entrada o de salida de las tiendas.
--
-- ORDEN: no depende de ningún PR. Se puede pegar sola, antes o después.
--
-- SE REVIERTE con el bloque del final de este archivo (está comentado): vuelve a
-- dejar las llamadas sin envolver. La función `fn_roster_terminal_actual` se
-- queda: la usa `marcajes` desde octubre.
-- ============================================================================

-- ── 0. Lo que asume, comprobado al pegar ─────────────────────────────────────
do $$
declare
  v_mal text;
begin
  select string_agg(p.oid::regprocedure::text || ' (' || p.provolatile::text || ', ' || p.pronargs::text || ' argumentos)', ', ')
    into v_mal
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where ((n.nspname = 'public' and p.proname in ('fn_es_admin_o_lider', 'fn_persona_actual_id', 'fn_rol_actual',
                                                  'fn_sede_actual_persona', 'fn_sede_actual_terminal'))
       or (n.nspname = 'auth' and p.proname = 'uid'))
     and (p.provolatile = 'v' or p.pronargs <> 0);
  if v_mal is not null then
    raise exception '0645: estas funciones ya no dan una sola respuesta por consulta y no se pueden envolver: %. No se aplicó nada.', v_mal;
  end if;

  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public'
         and p.proname in ('fn_es_admin_o_lider', 'fn_persona_actual_id', 'fn_rol_actual', 'fn_sede_actual_persona',
                           'fn_sede_actual_terminal', 'fn_persona_en_roster_terminal')) <> 6 then
    raise exception '0645: falta alguna de las seis funciones de identidad, o alguna tiene más de una versión. No se aplicó nada.';
  end if;
end $$;

-- ── 1. La lista de quienes marcan en la sede del terminal, armada una vez ────
-- El mismo cuerpo que está en producción desde el 2026-10-30. Para una cuenta
-- que no es un terminal activo, la lista sale vacía.
create or replace function public.fn_roster_terminal_actual()
returns uuid[]
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce(array_agg(p.id), '{}'::uuid[])
    from personas p
   where fn_sede_actual_terminal() is not null
     and p.estado = 'activo'
     and fn_persona_en_roster_terminal(p.id);
$$;

revoke all on function public.fn_roster_terminal_actual() from public, anon;
grant execute on function public.fn_roster_terminal_actual() to authenticated, service_role;

comment on function public.fn_roster_terminal_actual() is
  'Las personas activas que marcan en la sede del terminal de la sesión (vacía si la cuenta no es un terminal activo). La usan las políticas del terminal para comparar contra una lista armada una vez, en vez de preguntar fila por fila (0645).';

-- ── 2. Cómo se envuelve una expresión ────────────────────────────────────────
-- Vive solo mientras dura esta pegada (`pg_temp`). Dos pasos, en este orden:
--   a) `fn_persona_en_roster_terminal(col)` → `col = any((select fn_roster_terminal_actual())::uuid[])`.
--      El `::uuid[]` no es adorno: sin él, Postgres lee `= any((select …))` como
--      «igual a alguna FILA de la subconsulta» y compara un uuid contra un arreglo.
--   b) cada función de identidad sin argumentos → `( SELECT fn())`. Lo que ya va
--      detrás de un `SELECT ` no se toca: por eso pegar dos veces es inocuo. Y
--      tampoco la cola de un nombre con esquema (`uid()` dentro de `auth.uid()`).
create or replace function pg_temp.envolver_0645(p_expresion text)
returns text
language sql
immutable
as $$
  select regexp_replace(
           regexp_replace(
             p_expresion,
             '(?<![.\w])(?:public\.)?fn_persona_en_roster_terminal\(([a-z_][a-z0-9_.]*)\)',
             '(\1 = ANY ((( SELECT fn_roster_terminal_actual()))::uuid[]))',
             'g'),
           '(?<!SELECT )(?<![.\w])((?:public\.)?(?:fn_es_admin_o_lider|fn_persona_actual_id|fn_rol_actual|fn_sede_actual_persona|fn_sede_actual_terminal)|(?:auth\.)?uid)\(\)',
           '( SELECT \1())',
           'g');
$$;

-- ── 3. Los candados, sin esperar con ninguno en la mano ──────────────────────
do $$
declare
  v_intentos int := 0;
  v_tablas text;
begin
  -- Cómo se IMPRIME una expresión depende del search_path de quien pega: con `auth` en él, `auth.uid()` sale como
  -- `uid()`. Se fija para esta transacción, así lo que se lee y lo que se reescribe se entienden siempre igual.
  perform set_config('search_path', 'public, extensions', true);
  select string_agg(distinct p.polrelid::regclass::text, ', ')
    into v_tablas
    from pg_policy p
    join pg_class c on c.oid = p.polrelid
   where c.relnamespace = 'public'::regnamespace
     and (pg_temp.envolver_0645(pg_get_expr(p.polqual, p.polrelid)) is distinct from pg_get_expr(p.polqual, p.polrelid)
       or pg_temp.envolver_0645(pg_get_expr(p.polwithcheck, p.polrelid)) is distinct from pg_get_expr(p.polwithcheck, p.polrelid));
  if v_tablas is null then
    raise notice '0645: no queda ninguna política por envolver.';
    return;
  end if;
  loop
    begin
      execute format('lock table %s in access exclusive mode nowait', v_tablas);
      exit;
    exception when lock_not_available then
      v_intentos := v_intentos + 1;
      if v_intentos >= 50 then
        raise exception '0645: no se pudieron tomar los candados en 10 s: hay mucho movimiento en este momento. No se aplicó nada; vuelve a pegarla en un rato.';
      end if;
      perform pg_sleep(0.2);
    end;
  end loop;
end $$;

-- ── 4. Envolver cada política viva ───────────────────────────────────────────
do $$
declare
  r record;
  v_usando text;
  v_check text;
  v_cuantas int := 0;
  v_quedan text;
begin
  perform set_config('search_path', 'public, extensions', true);
  for r in
    select p.polname,
           p.polrelid::regclass::text as tabla,
           pg_get_expr(p.polqual, p.polrelid) as usando,
           pg_get_expr(p.polwithcheck, p.polrelid) as con_check
      from pg_policy p
      join pg_class c on c.oid = p.polrelid
     where c.relnamespace = 'public'::regnamespace
     order by c.relname, p.polname
  loop
    v_usando := pg_temp.envolver_0645(r.usando);
    v_check := pg_temp.envolver_0645(r.con_check);
    if v_usando is distinct from r.usando or v_check is distinct from r.con_check then
      execute format('alter policy %I on %s%s%s',
                     r.polname,
                     r.tabla,
                     case when v_usando is not null then format(' using (%s)', v_usando) else '' end,
                     case when v_check is not null then format(' with check (%s)', v_check) else '' end);
      v_cuantas := v_cuantas + 1;
    end if;
  end loop;

  -- Si quedó alguna sin envolver, la expresión tiene una forma que el paso 2 no
  -- conoce: mejor no aplicar nada que dejar la mitad.
  select string_agg(p.polrelid::regclass::text || '.' || p.polname, ', ')
    into v_quedan
    from pg_policy p
    join pg_class c on c.oid = p.polrelid
   where c.relnamespace = 'public'::regnamespace
     and (coalesce(pg_get_expr(p.polqual, p.polrelid), '') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), ''))
         ~ '((?<!SELECT )(?<![.\w])((?:public\.)?(?:fn_es_admin_o_lider|fn_persona_actual_id|fn_rol_actual|fn_sede_actual_persona|fn_sede_actual_terminal)|(?:auth\.)?uid)\(\))|fn_persona_en_roster_terminal\(';
  if v_quedan is not null then
    raise exception '0645: quedaron políticas sin envolver: %. No se aplicó nada.', v_quedan;
  end if;

  raise notice '0645: % políticas envueltas.', v_cuantas;
end $$;

insert into migraciones_aplicadas (numero, nombre)
values (645, 'las_politicas_preguntan_quien_eres_una_vez_por_consulta')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

-- Una fila. Lo que tiene que decir: sin_envolver = 0 · envueltas >= 240 ·
-- la_lista_del_terminal = '65c964c36ee9242a7a0aee3f9321eb19' ·
-- registro = '645 las_politicas_preguntan_quien_eres_una_vez_por_consulta'
with llamadas as (
  select m[1] as detras_de_select
    from pg_policy p
    join pg_class c on c.oid = p.polrelid,
         lateral regexp_matches(
           coalesce(pg_get_expr(p.polqual, p.polrelid), '') || ' ### ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), ''),
           '(SELECT )?(?<![.\w])(?:(?:public\.)?(?:fn_es_admin_o_lider|fn_persona_actual_id|fn_rol_actual|fn_sede_actual_persona|fn_sede_actual_terminal|fn_roster_terminal_actual)|(?:auth\.)?uid)\(\)',
           'g') m
   where c.relnamespace = 'public'::regnamespace
)
select
  (select count(*) from llamadas where detras_de_select is null) as sin_envolver,
  (select count(*) from llamadas where detras_de_select is not null) as envueltas,
  (select md5(p.prosrc) from pg_proc p where p.oid = 'public.fn_roster_terminal_actual()'::regprocedure) as la_lista_del_terminal,
  (select numero || ' ' || nombre from migraciones_aplicadas where numero = 645) as registro;

-- ── CÓMO SE REVIERTE (no se pega junto con lo de arriba) ─────────────────────
-- Vuelve a dejar cada llamada sin envolver. Toma los mismos candados.
--
--   do $$
--   declare r record; v_usando text; v_check text; v_tablas text; v_intentos int := 0;
--   begin
--     perform set_config('search_path', 'public, extensions', true);
--     select string_agg(distinct p.polrelid::regclass::text, ', ') into v_tablas
--       from pg_policy p join pg_class c on c.oid = p.polrelid
--      where c.relnamespace = 'public'::regnamespace
--        and (coalesce(pg_get_expr(p.polqual, p.polrelid), '') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), ''))
--            ~ 'SELECT ((?:auth\.)?uid|fn_es_admin_o_lider|fn_persona_actual_id|fn_rol_actual|fn_sede_actual_persona|fn_sede_actual_terminal|fn_roster_terminal_actual)\(\)';
--     if v_tablas is null then return; end if;
--     loop
--       begin
--         execute format('lock table %s in access exclusive mode nowait', v_tablas); exit;
--       exception when lock_not_available then
--         v_intentos := v_intentos + 1;
--         if v_intentos >= 50 then raise exception 'No se pudieron tomar los candados en 10 s. No se aplicó nada.'; end if;
--         perform pg_sleep(0.2);
--       end;
--     end loop;
--     for r in
--       select p.polname, p.polrelid::regclass::text as tabla,
--              pg_get_expr(p.polqual, p.polrelid) as usando, pg_get_expr(p.polwithcheck, p.polrelid) as con_check
--         from pg_policy p join pg_class c on c.oid = p.polrelid
--        where c.relnamespace = 'public'::regnamespace
--     loop
--       v_usando := regexp_replace(regexp_replace(r.usando,
--         '\(([a-z_][a-z0-9_.]*) = ANY \(\( SELECT fn_roster_terminal_actual\(\) AS fn_roster_terminal_actual\)::uuid\[\]\)\)', 'fn_persona_en_roster_terminal(\1)', 'g'),
--         '\( SELECT ((?:(?:auth\.)?uid|fn_es_admin_o_lider|fn_persona_actual_id|fn_rol_actual|fn_sede_actual_persona|fn_sede_actual_terminal)\(\)) AS [a-z_]+\)', '\1', 'g');
--       v_check := regexp_replace(regexp_replace(r.con_check,
--         '\(([a-z_][a-z0-9_.]*) = ANY \(\( SELECT fn_roster_terminal_actual\(\) AS fn_roster_terminal_actual\)::uuid\[\]\)\)', 'fn_persona_en_roster_terminal(\1)', 'g'),
--         '\( SELECT ((?:(?:auth\.)?uid|fn_es_admin_o_lider|fn_persona_actual_id|fn_rol_actual|fn_sede_actual_persona|fn_sede_actual_terminal)\(\)) AS [a-z_]+\)', '\1', 'g');
--       if v_usando is distinct from r.usando or v_check is distinct from r.con_check then
--         execute format('alter policy %I on %s%s%s', r.polname, r.tabla,
--           case when v_usando is not null then format(' using (%s)', v_usando) else '' end,
--           case when v_check is not null then format(' with check (%s)', v_check) else '' end);
--       end if;
--     end loop;
--   end $$;
