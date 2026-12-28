-- ============================================================================
-- 0649 · Roles de acceso: qué módulos ve cada rol se enciende y se apaga
-- ============================================================================
--
-- QUÉ PROMETE
--   · Que la dirección y DO puedan decidir, módulo por módulo, qué puede abrir
--     cada rol del panel, y crear roles a medida («Contador», «Líder sin
--     disciplina») sin pedir código. Lo pidió Felipe el 2026-12-28: «las mismas
--     funciones que existen en retail, que son lo de los roles y poder elegir en
--     base a un switch qué pueden y no hacer cada rol».
--   · Que PEGARLA NO CAMBIE NADA. Se guarda lo que está APAGADO, no lo
--     encendido, y la tabla de apagados nace vacía: cada quien ve lo de siempre
--     hasta que alguien mueva el primer interruptor.
--
-- LA IDEA EN UNA LÍNEA
--   Nivel + interruptores. El NIVEL es el rol de siempre (`personas.rol`): dice
--   hasta dónde llega una cuenta y es lo que ya protegen las políticas y las
--   funciones de la base. Los INTERRUPTORES solo RECORTAN dentro de ese nivel.
--   Un interruptor nunca puede dar más de lo que el nivel ya daba, así que un
--   error al configurarlo quita de más, jamás regala un sueldo.
--
-- POR QUÉ NO SE PUEDE DAR «PLANILLA» A UNA LÍDER DE EQUIPO CON UN INTERRUPTOR
--   Porque 312 funciones de la base y 133 políticas de `public` preguntan por el
--   nivel (medido en producción el 2026-12-28). Encender el menú sin abrirlas
--   daría una pantalla que falla al cargar; abrirlas todas de una vez es la
--   clase de cambio que filtra plata. Retail llegó a lo mismo y le llama «Solo
--   líder por ahora» (su ADR-0150): aquí se ve con su candado y su motivo.
--
-- LAS TABLAS
--   modulos_panel          · qué se puede encender o apagar. Lo que se lee en
--                            pantalla (grupo, qué incluye, ícono) vive en
--                            packages/shared/src/modulos.ts, porque un módulo
--                            solo existe si la web lo dibuja.
--                            `tests/modulos.test.ts` compara las dos listas.
--   roles_acceso           · los roles. Cuatro son «del sistema», uno por nivel.
--   roles_acceso_apagados  · rol + módulo = apagado. Es la única que decide.
--   roles_acceso_personas  · quién tiene un rol A MEDIDA. Sin fila, a la persona
--                            le toca el del sistema de su nivel: por eso no hay
--                            que cargar a nadie al pegar esto.
--   roles_acceso_historial · quién cambió qué. Solo se agrega.
--
-- POR QUÉ `roles_acceso_personas` Y NO UNA COLUMNA EN `personas`
--   Para no pedir un candado exclusivo sobre la tabla más usada del sistema, y
--   porque una columna ahí obliga a su propio trigger guardián (0296, 0342): la
--   política de UPDATE de `personas` filtra filas, no columnas. Una tabla sin
--   política de escritura se cierra sola.
--
-- LAS REGLAS, Y QUÉ LAS HACE CUMPLIR
--   · Dirección no se recorta. Es quien puede devolver lo que se quite; si se
--     pudiera apagar, un clic dejaría a la empresa sin nadie que lo arregle.
--     Quien no deba verlo todo no va de Dirección: va con un rol a medida de
--     nivel Desarrollo Organizacional ............... fn_rol_acceso_exigir_tocar
--   · Cada quien toca solo roles por DEBAJO de su nivel, y nadie se cambia el
--     suyo: el mismo escalafón de `fn_set_rol` (0295) .................. ídem
--   · Solo das lo que tienes: quien tiene un módulo apagado no se lo enciende a
--     otro rol ni asigna un rol que lo tenga ......... fn_rol_acceso_exigir_mio
--   · Un rol a medida es de nivel líder de equipo o DO. De integrante no hay
--     nada que recortar ................................... check de la tabla
--   · Un rol con gente no se archiva ................ fn_rol_acceso_archivar
--   · Hay módulos que no se apagan: la política salarial, las normas y los
--     anuncios (hay que poder probar que se informó: Ley 30709 y el RIT) y
--     Casos (quién atiende un reporte lo decide su procedimiento, 0483: si un
--     interruptor lo escondiera, alguien reportaría y nadie lo leería)
--     ........................................................ modulos_panel.fijo
--   · Dos personas editando el mismo rol: gana la primera y la segunda se
--     entera ................................................ roles_acceso.version
--   · Un módulo nuevo nace ENCENDIDO en los roles del sistema (se ve como se ve
--     hoy) y APAGADO en los roles a medida (que «Contador» no reciba una
--     pantalla que nadie decidió darle) .. trigger fn_modulo_panel_nace_apagado
--   · Si alguien cambia de nivel por otro camino (Equipo, Cuentas), pierde el
--     rol a medida: era de un nivel que ya no tiene
--     ................................. trigger fn_persona_suelta_rol_de_acceso
--
-- ASIGNAR UN ROL DE OTRO NIVEL cambia también `personas.rol`, y no por su cuenta:
--   llama a `fn_set_rol`, con su escalafón y su rastro. Eso mueve lo que el nivel
--   mueve (cuenta como líder en la cobertura, puede firmar, recibe avisos), y la
--   pantalla lo dice antes de guardar.
--
-- LO QUE ESTO TODAVÍA NO HACE
--   Cerrar la base. Con esta migración un módulo apagado desaparece del menú y
--   su pantalla no abre; que la base también lo niegue es la 0650, aparte porque
--   reescribe `fn_rol_actual`, de la que cuelgan todos los permisos.
--
-- ORDEN
--   Se pega ANTES de fusionar el PR que trae la pantalla. Sola no rompe nada: el
--   panel de hoy no la conoce.
--
-- CANDADOS
--   Crea cinco tablas nuevas y un trigger en `personas`. Una sola tabla en uso,
--   así que va en una pegada; con `lock_timeout` para no hacer cola delante de
--   una marcación. Si falla por eso, no se aplicó nada: se vuelve a pegar.
--
-- md5 DE PARTIDA: no reescribe ninguna función existente.
--
-- CÓMO SE REVIERTE
--   drop trigger if exists trg_personas_suelta_rol_de_acceso on personas;
--   drop function if exists fn_persona_suelta_rol_de_acceso(), fn_modulo_panel_nace_apagado(),
--     fn_mi_acceso(), fn_roles_acceso_listar(), fn_roles_acceso_cuentas(), fn_roles_acceso_actividad(int),
--     fn_rol_acceso_crear(text, text, rol_usuario, uuid), fn_rol_acceso_guardar(uuid, text[], text, int),
--     fn_rol_acceso_renombrar(uuid, text, text), fn_rol_acceso_archivar(uuid), fn_rol_acceso_restaurar(uuid),
--     fn_rol_acceso_asignar(uuid, uuid), fn_rol_acceso_exigir_tocar(uuid), fn_rol_acceso_exigir_mio(text[]),
--     fn_rol_acceso_nombre_libre(text, uuid), fn_modulos_de_rol(uuid), fn_rol_acceso_de(uuid, rol_usuario) cascade;
--   drop table if exists roles_acceso_historial, roles_acceso_personas, roles_acceso_apagados, roles_acceso, modulos_panel cascade;
--   Si ya se pegó la 0650, primero se revierte ella.
-- ============================================================================

set local lock_timeout = '3s';

-- ── 1. El catálogo ───────────────────────────────────────────────────────────

create table if not exists modulos_panel (
  clave        text primary key check (clave ~ '^[a-z][a-z_]*$'),
  nombre       text not null check (length(btrim(nombre)) > 0),
  -- Desde qué nivel existe este módulo. Es el que ya pedían sus funciones.
  nivel_minimo rol_usuario not null,
  -- No se apaga. El porqué está en el encabezado y, para quien mira, en la web.
  fijo         boolean not null default false
);
comment on table modulos_panel is
  'Qué se puede encender o apagar en un rol de acceso (0649). Un módulo es una entrada del menú del panel; lo de adentro no es otro módulo. Sus textos viven en packages/shared/src/modulos.ts.';

create table if not exists roles_acceso (
  id                 uuid primary key default gen_random_uuid(),
  nombre             text not null check (length(btrim(nombre)) between 2 and 40),
  descripcion        text check (descripcion is null or length(descripcion) <= 160),
  nivel              rol_usuario not null,
  es_sistema         boolean not null default false,
  -- A qué módulo entra al iniciar sesión. Sin valor: el primero que vea.
  pantalla_al_entrar text references modulos_panel(clave),
  version            integer not null default 1,
  archivado_at       timestamptz,
  creado_at          timestamptz not null default now(),
  creado_por         uuid references personas(id),
  constraint roles_acceso_nivel_a_medida check (es_sistema or nivel in ('supervisor_sede', 'lider_do')),
  constraint roles_acceso_sistema_no_se_archiva check (not es_sistema or archivado_at is null)
);
create unique index if not exists roles_acceso_uno_de_sistema_por_nivel on roles_acceso (nivel) where es_sistema;
create unique index if not exists roles_acceso_nombre_vigente on roles_acceso (lower(btrim(nombre))) where archivado_at is null;
comment on table roles_acceso is
  'Los roles del panel (0649): cuatro del sistema, uno por nivel de personas.rol, y los que se crean a medida. El nivel es el techo; los módulos apagados lo recortan.';

create table if not exists roles_acceso_apagados (
  rol_id uuid not null references roles_acceso(id) on delete cascade,
  modulo text not null references modulos_panel(clave) on delete cascade,
  primary key (rol_id, modulo)
);
comment on table roles_acceso_apagados is
  'Rol + módulo = apagado (0649). Se guarda lo que se QUITA: vacía, todo el mundo ve lo que su nivel permite.';

create table if not exists roles_acceso_personas (
  persona_id   uuid primary key references personas(id) on delete cascade,
  rol_id       uuid not null references roles_acceso(id),
  asignado_at  timestamptz not null default now(),
  asignado_por uuid references personas(id)
);
create index if not exists roles_acceso_personas_rol on roles_acceso_personas (rol_id);
comment on table roles_acceso_personas is
  'Quién tiene un rol a medida (0649). Sin fila, a la persona le toca el rol del sistema de su nivel.';

create table if not exists roles_acceso_historial (
  id         bigint generated always as identity primary key,
  rol_id     uuid not null references roles_acceso(id),
  accion     text not null check (accion in ('crear', 'modulos', 'renombrar', 'archivar', 'restaurar')),
  detalle    jsonb not null default '{}'::jsonb,
  hecho_por  uuid not null references personas(id),
  hecho_at   timestamptz not null default now()
);
create index if not exists roles_acceso_historial_reciente on roles_acceso_historial (hecho_at desc, id desc);
comment on table roles_acceso_historial is
  'Quién creó, cambió, renombró o archivó un rol, y qué encendió o apagó (0649). Quién recibió un rol va a correcciones_auditoria, como todo cambio sobre una persona.';

-- Sin políticas a propósito: nadie las lee ni las escribe directo, ni DO. Todo
-- pasa por las funciones de abajo.
alter table modulos_panel          enable row level security;
alter table roles_acceso           enable row level security;
alter table roles_acceso_apagados  enable row level security;
alter table roles_acceso_personas  enable row level security;
alter table roles_acceso_historial enable row level security;
revoke all on modulos_panel, roles_acceso, roles_acceso_apagados, roles_acceso_personas, roles_acceso_historial from anon, authenticated;

-- Un módulo nuevo nace apagado en los roles a medida.
create or replace function fn_modulo_panel_nace_apagado()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not new.fijo then
    insert into roles_acceso_apagados (rol_id, modulo)
    select r.id, new.clave from roles_acceso r
     where not r.es_sistema and r.nivel >= new.nivel_minimo
    on conflict do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_modulos_panel_nace_apagado on modulos_panel;
create trigger trg_modulos_panel_nace_apagado
  after insert on modulos_panel
  for each row execute function fn_modulo_panel_nace_apagado();

insert into modulos_panel (clave, nombre, nivel_minimo, fijo) values
  ('dashboard',         'Dashboard',          'supervisor_sede', false),
  ('bandeja',           'Bandeja',            'supervisor_sede', false),
  ('incidencias',       'Incidencias',        'supervisor_sede', false),
  ('correcciones',      'Correcciones',       'supervisor_sede', false),
  ('horarios',          'Horarios',           'supervisor_sede', false),
  ('desempeno',         'Desempeño',          'supervisor_sede', false),
  ('ausencias',         'Ausencias',          'supervisor_sede', false),
  ('equipo',            'Equipo',             'supervisor_sede', false),
  ('organigrama',       'Organigrama',        'supervisor_sede', false),
  ('datos_personales',  'Datos personales',   'supervisor_sede', false),
  ('contratos',         'Contratos',          'lider_do',        false),
  ('documentacion',     'Documentación',      'lider_do',        false),
  ('seguros',           'Seguros',            'lider_do',        false),
  ('objetivos',         'Objetivos',          'supervisor_sede', false),
  ('casos',             'Casos',              'supervisor_sede', true),
  ('disciplina',        'Disciplina',         'supervisor_sede', false),
  ('planilla',          'Planilla',           'lider_do',        false),
  ('boletas',           'Boletas',            'lider_do',        false),
  ('provisiones',       'Provisiones',        'lider_do',        false),
  ('costos',            'Costos',             'lider_do',        false),
  ('liquidaciones',     'Liquidaciones',      'lider_do',        false),
  ('educacion',         'Educación',          'lider_do',        false),
  ('feriados',          'Feriados',           'lider_do',        false),
  ('politica_salarial', 'Política salarial',  'integrante',      true),
  ('normas',            'Normas',             'integrante',      true),
  ('anuncios',          'Anuncios',           'integrante',      true),
  ('hoja_sede',         'Hoja de sede',       'supervisor_sede', false),
  ('exportar',          'Exportar CSV',       'supervisor_sede', false),
  ('archivo',           'Archivo',            'lider_do',        false),
  ('areas',             'Áreas',              'lider_do',        false),
  ('sedes',             'Sedes',              'lider_do',        false),
  ('cuentas',           'Cuentas',            'lider_do',        false),
  ('roles',             'Roles',              'lider_do',        false),
  ('apariencia',        'Apariencia',         'lider_do',        false),
  ('parametros',        'Parámetros',         'lider_do',        false)
on conflict (clave) do update
  set nombre = excluded.nombre, nivel_minimo = excluded.nivel_minimo, fijo = excluded.fijo;

insert into roles_acceso (nombre, descripcion, nivel, es_sistema) values
  ('Dirección',       'Ve todo y administra los roles de todos.',                       'admin',           true),
  ('Líder DO',        'Desarrollo Organizacional: las cuatro sedes y el pago.',         'lider_do',        true),
  ('Líder de equipo', 'El día a día de su sede.',                                       'supervisor_sede', true),
  ('Integrante',      'Lo suyo en «Lo mío», y las publicaciones para todo el equipo.',  'integrante',      true)
on conflict (nivel) where es_sistema do nothing;

-- ── 2. Las preguntas ─────────────────────────────────────────────────────────

-- El rol de acceso que hoy vale para esta persona. El `nivel` se compara también
-- aquí, y no solo en el trigger: si algún día una fila quedara colgada de otro
-- nivel, esta lectura la ignora en vez de aplicar un recorte que no le toca.
create or replace function fn_rol_acceso_de(p_persona_id uuid, p_nivel rol_usuario)
returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select r.id from roles_acceso_personas rp join roles_acceso r on r.id = rp.rol_id
      where rp.persona_id = p_persona_id and r.nivel = p_nivel),
    (select r.id from roles_acceso r where r.es_sistema and r.nivel = p_nivel));
$$;

-- Los módulos encendidos de un rol: los de su nivel, menos los apagados.
create or replace function fn_modulos_de_rol(p_rol_id uuid)
returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(m.clave order by m.clave), '{}')
    from roles_acceso r
    join modulos_panel m on m.nivel_minimo <= r.nivel
   where r.id = p_rol_id
     and not exists (select 1 from roles_acceso_apagados a where a.rol_id = r.id and a.modulo = m.clave);
$$;

-- Lo que el panel pregunta al entrar. Cualquiera, sobre sí misma.
create or replace function fn_mi_acceso()
returns table (rol_id uuid, rol_nombre text, nivel rol_usuario, es_sistema boolean, modulos text[], pantalla_al_entrar text)
language sql stable security definer set search_path = public as $$
  select r.id, r.nombre, r.nivel, r.es_sistema, fn_modulos_de_rol(r.id), r.pantalla_al_entrar
    from personas p
    join roles_acceso r on r.id = fn_rol_acceso_de(p.id, p.rol)
   where p.auth_user_id = auth.uid() and p.estado = 'activo';
$$;

-- ── 3. Los guardianes ────────────────────────────────────────────────────────

-- ¿Puede quien llama tocar este rol? Devuelve a la persona, para el rastro.
create or replace function fn_rol_acceso_exigir_tocar(p_rol_id uuid)
returns uuid
language plpgsql stable security definer set search_path = public as $$
declare
  v_yo   personas;
  v_rol  roles_acceso;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo la dirección o Desarrollo Organizacional administran los roles.' using errcode = '42501';
  end if;
  select * into v_yo from personas where auth_user_id = auth.uid() and estado = 'activo';
  if v_yo.id is null then
    raise exception 'No puedo identificar quién hace el cambio. Vuelve a iniciar sesión.' using errcode = '42501';
  end if;
  select * into v_rol from roles_acceso where id = p_rol_id;
  if v_rol.id is null then
    raise exception 'Ese rol no existe.';
  end if;
  if v_rol.nivel = 'admin' then
    raise exception 'Dirección ve todo y no se recorta. Para dar menos, usa un rol a medida.';
  end if;
  if v_rol.nivel = 'integrante' then
    raise exception 'Integrante no abre módulos del panel: no hay nada que encender ni apagar.';
  end if;
  if (v_yo.rol = 'admin' or v_yo.rol > v_rol.nivel) is not true then
    raise exception 'Solo cambias roles por debajo del tuyo. Pídeselo a la dirección.' using errcode = '42501';
  end if;
  return v_yo.id;
end;
$$;

-- «Solo das lo que tienes»: los módulos de la lista tienen que estar encendidos
-- para quien llama.
create or replace function fn_rol_acceso_exigir_mio(p_modulos text[])
returns void
language plpgsql stable security definer set search_path = public as $$
declare
  v_faltan text;
begin
  select string_agg(m.nombre, ', ' order by m.nombre) into v_faltan
    from modulos_panel m
   where m.clave = any(p_modulos)
     and not exists (select 1 from fn_mi_acceso() a where m.clave = any(a.modulos));
  if v_faltan is not null then
    raise exception 'Solo puedes dar lo que tú ves, y no ves: %. Pídeselo a la dirección.', v_faltan using errcode = '42501';
  end if;
end;
$$;

create or replace function fn_rol_acceso_nombre_libre(p_nombre text, p_salvo uuid)
returns text
language plpgsql stable security definer set search_path = public as $$
declare
  v_nombre text := regexp_replace(btrim(coalesce(p_nombre, '')), '[[:space:]]+', ' ', 'g');
begin
  if length(v_nombre) not between 2 and 40 then
    raise exception 'El nombre del rol lleva entre 2 y 40 letras.';
  end if;
  if exists (select 1 from roles_acceso where archivado_at is null and lower(btrim(nombre)) = lower(v_nombre) and id is distinct from p_salvo) then
    raise exception 'Ya hay un rol que se llama «%».', v_nombre;
  end if;
  return v_nombre;
end;
$$;

-- ── 4. Lo que lee la pantalla ────────────────────────────────────────────────

create or replace function fn_roles_acceso_listar()
returns table (
  id uuid, nombre text, descripcion text, nivel rol_usuario, es_sistema boolean, archivado boolean,
  modulos text[], pantalla_al_entrar text, version integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo la dirección o Desarrollo Organizacional ven los roles.' using errcode = '42501';
  end if;
  return query
    select r.id, r.nombre, r.descripcion, r.nivel, r.es_sistema, r.archivado_at is not null,
           fn_modulos_de_rol(r.id), r.pantalla_al_entrar, r.version
      from roles_acceso r
     order by r.es_sistema desc, r.nivel desc, r.creado_at, r.id;
end;
$$;

-- Las personas activas con su rol. No las estaciones de Retail: no entran aquí (0490).
create or replace function fn_roles_acceso_cuentas()
returns table (persona_id uuid, nombre text, sede text, nivel rol_usuario, rol_id uuid, con_cuenta boolean, foto_url text)
language plpgsql stable security definer set search_path = public as $$
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo la dirección o Desarrollo Organizacional ven quién tiene cada rol.' using errcode = '42501';
  end if;
  return query
    select p.id, p.nombres || ' ' || p.apellidos, s.nombre, p.rol, fn_rol_acceso_de(p.id, p.rol),
           p.auth_user_id is not null, p.foto_url
      from personas p left join sedes s on s.id = p.sede_base_id
     where p.estado = 'activo' and p.cuenta_de_servicio is not true
     order by p.nombres, p.apellidos, p.id;
end;
$$;

-- Lo último que pasó: los cambios de los roles y quién recibió cuál. Lo segundo
-- sale de correcciones_auditoria, así que también cuenta lo que se cambió desde
-- Equipo o Cuentas, y lo de antes de que esta pantalla existiera.
create or replace function fn_roles_acceso_actividad(p_limite int default 50)
returns table (clave text, hecho_at timestamptz, quien text, accion text, rol text, persona text, antes text, despues text, detalle jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo la dirección o Desarrollo Organizacional ven esta actividad.' using errcode = '42501';
  end if;
  return query
    select * from (
      select 'r' || h.id::text, h.hecho_at, q.nombres || ' ' || q.apellidos, h.accion, r.nombre,
             null::text, null::text, null::text, h.detalle
        from roles_acceso_historial h
        join roles_acceso r on r.id = h.rol_id
        join personas q on q.id = h.hecho_por
      union all
      select 'a' || c.id::text, c.corregido_at, q.nombres || ' ' || q.apellidos,
             case when c.campo_modificado = 'personas.rol' then 'nivel' else 'asignar' end,
             null::text, p.nombres || ' ' || p.apellidos, c.valor_anterior, c.valor_nuevo, '{}'::jsonb
        from correcciones_auditoria c
        join personas p on p.id = c.persona_id
        join personas q on q.id = c.corregido_por
       where c.campo_modificado in ('personas.rol', 'personas.rol_acceso')
    ) x (a, b, c, d, e, f, g, h, i)
    order by x.b desc, x.a desc
    limit least(greatest(coalesce(p_limite, 50), 1), 200);
end;
$$;

-- ── 5. Lo que cambia ─────────────────────────────────────────────────────────

-- Un rol nuevo nace con todo apagado, o como copia de otro.
create or replace function fn_rol_acceso_crear(p_nombre text, p_descripcion text, p_nivel rol_usuario, p_copiar_de uuid default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_yo     personas;
  v_nombre text;
  v_id     uuid;
  v_de     roles_acceso;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo la dirección o Desarrollo Organizacional crean roles.' using errcode = '42501';
  end if;
  select * into v_yo from personas where auth_user_id = auth.uid() and estado = 'activo';
  if p_nivel is null or p_nivel not in ('supervisor_sede', 'lider_do') then
    raise exception 'Un rol a medida es de nivel líder de equipo o Desarrollo Organizacional.';
  end if;
  if (v_yo.rol = 'admin' or v_yo.rol > p_nivel) is not true then
    raise exception 'Solo creas roles por debajo del tuyo. Pídeselo a la dirección.' using errcode = '42501';
  end if;
  v_nombre := fn_rol_acceso_nombre_libre(p_nombre, null);

  if p_copiar_de is not null then
    select * into v_de from roles_acceso where id = p_copiar_de;
    if v_de.id is null then
      raise exception 'El rol que quieres copiar no existe.';
    end if;
    perform fn_rol_acceso_exigir_mio(array(
      select m.clave from modulos_panel m
       where m.clave = any(fn_modulos_de_rol(v_de.id)) and m.nivel_minimo <= p_nivel and not m.fijo));
  end if;

  insert into roles_acceso (nombre, descripcion, nivel, creado_por)
  values (v_nombre, nullif(btrim(coalesce(p_descripcion, '')), ''), p_nivel, v_yo.id)
  returning id into v_id;

  insert into roles_acceso_apagados (rol_id, modulo)
  select v_id, m.clave from modulos_panel m
   where m.nivel_minimo <= p_nivel and not m.fijo
     and (v_de.id is null or not (m.clave = any(fn_modulos_de_rol(v_de.id))));

  if v_de.pantalla_al_entrar is not null and v_de.pantalla_al_entrar = any(fn_modulos_de_rol(v_id)) then
    update roles_acceso set pantalla_al_entrar = v_de.pantalla_al_entrar where id = v_id;
  end if;

  insert into roles_acceso_historial (rol_id, accion, detalle, hecho_por)
  values (v_id, 'crear', jsonb_strip_nulls(jsonb_build_object('copia_de', v_de.nombre, 'nivel', p_nivel)), v_yo.id);
  return v_id;
end;
$$;

-- Guarda QUÉ QUEDA ENCENDIDO y a dónde entra. Devuelve la versión nueva.
create or replace function fn_rol_acceso_guardar(p_rol_id uuid, p_modulos text[], p_pantalla text, p_version integer)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_yo       uuid := fn_rol_acceso_exigir_tocar(p_rol_id);
  v_rol      roles_acceso;
  v_antes    text[];
  v_despues  text[];
  v_prende   text[];
  v_apaga    text[];
  v_malo     text;
  v_pantalla text;
begin
  -- El candado de fila antes de leer: dos guardados a la vez se ordenan aquí.
  select * into v_rol from roles_acceso where id = p_rol_id for update;
  if v_rol.archivado_at is not null then
    raise exception 'Este rol está archivado. Restáuralo para cambiarlo.';
  end if;
  if p_version is distinct from v_rol.version then
    raise exception 'Alguien más cambió este rol mientras lo editabas. Vuelve a cargar la página para ver cómo quedó.' using hint = 'version_cambiada';
  end if;

  select string_agg(x, ', ') into v_malo from unnest(coalesce(p_modulos, '{}')) x
   where not exists (select 1 from modulos_panel m where m.clave = x);
  if v_malo is not null then
    raise exception 'Hay módulos que no existen: %.', v_malo;
  end if;
  select string_agg(m.nombre, ', ' order by m.nombre) into v_malo from modulos_panel m
   where m.clave = any(p_modulos) and m.nivel_minimo > v_rol.nivel;
  if v_malo is not null then
    raise exception 'Este rol es de nivel líder de equipo y no llega a: %.', v_malo;
  end if;

  v_antes := fn_modulos_de_rol(p_rol_id);
  -- Los fijos quedan encendidos aunque no vengan en la lista.
  select coalesce(array_agg(m.clave order by m.clave), '{}') into v_despues from modulos_panel m
   where m.nivel_minimo <= v_rol.nivel and (m.fijo or m.clave = any(coalesce(p_modulos, '{}')));
  select coalesce(array_agg(x order by x), '{}') into v_prende from unnest(v_despues) x where not (x = any(v_antes));
  select coalesce(array_agg(x order by x), '{}') into v_apaga  from unnest(v_antes) x where not (x = any(v_despues));
  perform fn_rol_acceso_exigir_mio(v_prende);

  v_pantalla := nullif(btrim(coalesce(p_pantalla, '')), '');
  if v_pantalla is not null and not (v_pantalla = any(v_despues)) then
    raise exception 'La pantalla al entrar tiene que ser un módulo encendido.';
  end if;
  if v_prende = '{}' and v_apaga = '{}' and v_pantalla is not distinct from v_rol.pantalla_al_entrar then
    return v_rol.version;  -- nada que hacer, y así no se ensucia la actividad
  end if;

  delete from roles_acceso_apagados where rol_id = p_rol_id and modulo = any(v_prende);
  insert into roles_acceso_apagados (rol_id, modulo) select p_rol_id, unnest(v_apaga) on conflict do nothing;
  update roles_acceso set pantalla_al_entrar = v_pantalla, version = version + 1 where id = p_rol_id;

  insert into roles_acceso_historial (rol_id, accion, detalle, hecho_por)
  values (p_rol_id, 'modulos', jsonb_strip_nulls(jsonb_build_object(
            'prende', case when v_prende <> '{}' then to_jsonb(v_prende) end,
            'apaga',  case when v_apaga <> '{}' then to_jsonb(v_apaga) end,
            'entra_en', case when v_pantalla is distinct from v_rol.pantalla_al_entrar then coalesce(v_pantalla, 'automatica') end)), v_yo);
  return v_rol.version + 1;
end;
$$;

create or replace function fn_rol_acceso_renombrar(p_rol_id uuid, p_nombre text, p_descripcion text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_yo     uuid := fn_rol_acceso_exigir_tocar(p_rol_id);
  v_rol    roles_acceso;
  v_nombre text;
  v_desc   text := nullif(btrim(coalesce(p_descripcion, '')), '');
begin
  select * into v_rol from roles_acceso where id = p_rol_id for update;
  if v_rol.es_sistema then
    raise exception 'Los roles del sistema no cambian de nombre: así se llaman en todo Dynamic.';
  end if;
  v_nombre := fn_rol_acceso_nombre_libre(p_nombre, p_rol_id);
  if v_nombre = v_rol.nombre and v_desc is not distinct from v_rol.descripcion then
    return;
  end if;
  update roles_acceso set nombre = v_nombre, descripcion = v_desc where id = p_rol_id;
  insert into roles_acceso_historial (rol_id, accion, detalle, hecho_por)
  values (p_rol_id, 'renombrar', jsonb_build_object('antes', v_rol.nombre, 'despues', v_nombre), v_yo);
end;
$$;

create or replace function fn_rol_acceso_archivar(p_rol_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_yo  uuid := fn_rol_acceso_exigir_tocar(p_rol_id);
  v_rol roles_acceso;
  v_n   integer;
begin
  -- `for update` choca con el `for share` de fn_rol_acceso_asignar: nadie recibe
  -- este rol mientras se archiva.
  select * into v_rol from roles_acceso where id = p_rol_id for update;
  if v_rol.es_sistema then
    raise exception 'Los roles del sistema no se archivan.';
  end if;
  if v_rol.archivado_at is not null then
    return;
  end if;
  select count(*) into v_n from roles_acceso_personas rp join personas p on p.id = rp.persona_id
   where rp.rol_id = p_rol_id and p.estado = 'activo';
  if v_n > 0 then
    raise exception 'Este rol lo % % todavía. Dales otro antes de archivarlo.',
      case when v_n = 1 then 'tiene' else 'tienen' end,
      case when v_n = 1 then '1 persona' else v_n || ' personas' end;
  end if;
  update roles_acceso set archivado_at = now(), version = version + 1 where id = p_rol_id;
  insert into roles_acceso_historial (rol_id, accion, hecho_por) values (p_rol_id, 'archivar', v_yo);
end;
$$;

create or replace function fn_rol_acceso_restaurar(p_rol_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_yo  uuid := fn_rol_acceso_exigir_tocar(p_rol_id);
  v_rol roles_acceso;
begin
  select * into v_rol from roles_acceso where id = p_rol_id for update;
  if v_rol.archivado_at is null then
    return;
  end if;
  perform fn_rol_acceso_nombre_libre(v_rol.nombre, p_rol_id);
  update roles_acceso set archivado_at = null, version = version + 1 where id = p_rol_id;
  insert into roles_acceso_historial (rol_id, accion, hecho_por) values (p_rol_id, 'restaurar', v_yo);
end;
$$;

-- Darle un rol a alguien. Si es de otro nivel, `fn_set_rol` cambia el nivel con
-- su escalafón y su rastro; aquí solo se guarda qué rol de ese nivel.
create or replace function fn_rol_acceso_asignar(p_rol_id uuid, p_persona_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_yo      personas;
  v_persona personas;
  v_rol     roles_acceso;
  v_antes   text;
begin
  if fn_es_admin_o_lider() is not true then
    raise exception 'Solo la dirección o Desarrollo Organizacional asignan roles.' using errcode = '42501';
  end if;
  select * into v_yo from personas where auth_user_id = auth.uid() and estado = 'activo';
  select * into v_persona from personas where id = p_persona_id for update;
  if v_persona.id is null or v_persona.estado <> 'activo' then
    raise exception 'Esa persona no existe o ya no está activa.';
  end if;
  if v_persona.id = v_yo.id then
    raise exception 'Nadie se cambia su propio rol. Pídeselo a otra persona de la dirección.' using errcode = '42501';
  end if;
  if v_persona.cuenta_de_servicio then
    raise exception 'Es una estación de Retail, no una persona: no entra a Dynamic.';
  end if;
  select * into v_rol from roles_acceso where id = p_rol_id for share;
  if v_rol.id is null then
    raise exception 'Ese rol no existe.';
  end if;
  if v_rol.archivado_at is not null then
    raise exception 'Ese rol está archivado.';
  end if;
  if (v_yo.rol = 'admin' or (v_yo.rol > v_persona.rol and v_yo.rol > v_rol.nivel)) is not true then
    raise exception 'Solo cambias a quien está por debajo de tu nivel, y a un rol por debajo del tuyo.' using errcode = '42501';
  end if;
  if v_yo.rol <> 'admin' then
    perform fn_rol_acceso_exigir_mio(fn_modulos_de_rol(v_rol.id));
  end if;

  select nombre into v_antes from roles_acceso where id = fn_rol_acceso_de(v_persona.id, v_persona.rol);
  if v_antes = v_rol.nombre and v_persona.rol = v_rol.nivel then
    return;
  end if;

  if v_persona.rol <> v_rol.nivel then
    perform fn_set_rol(p_persona_id, v_rol.nivel);
  end if;
  if v_rol.es_sistema then
    delete from roles_acceso_personas where persona_id = p_persona_id;
  else
    insert into roles_acceso_personas (persona_id, rol_id, asignado_por) values (p_persona_id, p_rol_id, v_yo.id)
    on conflict (persona_id) do update set rol_id = excluded.rol_id, asignado_por = excluded.asignado_por, asignado_at = now();
  end if;

  -- El cambio de nivel ya lo anotó fn_set_rol. Entre dos roles del sistema no hay
  -- nada más que decir.
  if not (v_rol.es_sistema and v_persona.rol <> v_rol.nivel and v_antes in (select nombre from roles_acceso where es_sistema)) then
    insert into correcciones_auditoria (persona_id, campo_modificado, valor_anterior, valor_nuevo, motivo, corregido_por)
    values (p_persona_id, 'personas.rol_acceso', v_antes, v_rol.nombre, 'Cambio de rol desde Roles.', v_yo.id);
  end if;
end;
$$;

-- Quien cambia de nivel suelta el rol a medida que tenía.
create or replace function fn_persona_suelta_rol_de_acceso()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from roles_acceso_personas rp using roles_acceso r
   where rp.persona_id = new.id and r.id = rp.rol_id and r.nivel <> new.rol;
  return null;
end;
$$;
drop trigger if exists trg_personas_suelta_rol_de_acceso on personas;
create trigger trg_personas_suelta_rol_de_acceso
  after update of rol on personas
  for each row when (old.rol is distinct from new.rol)
  execute function fn_persona_suelta_rol_de_acceso();

-- ── 6. Quién puede llamar qué ────────────────────────────────────────────────

revoke all on function
  fn_modulo_panel_nace_apagado(), fn_persona_suelta_rol_de_acceso(), fn_rol_acceso_de(uuid, rol_usuario), fn_modulos_de_rol(uuid),
  fn_rol_acceso_exigir_tocar(uuid), fn_rol_acceso_exigir_mio(text[]), fn_rol_acceso_nombre_libre(text, uuid),
  fn_mi_acceso(), fn_roles_acceso_listar(), fn_roles_acceso_cuentas(), fn_roles_acceso_actividad(int),
  fn_rol_acceso_crear(text, text, rol_usuario, uuid), fn_rol_acceso_guardar(uuid, text[], text, integer),
  fn_rol_acceso_renombrar(uuid, text, text), fn_rol_acceso_archivar(uuid), fn_rol_acceso_restaurar(uuid),
  fn_rol_acceso_asignar(uuid, uuid)
  from public, anon, authenticated;
grant execute on function
  fn_mi_acceso(), fn_roles_acceso_listar(), fn_roles_acceso_cuentas(), fn_roles_acceso_actividad(int),
  fn_rol_acceso_crear(text, text, rol_usuario, uuid), fn_rol_acceso_guardar(uuid, text[], text, integer),
  fn_rol_acceso_renombrar(uuid, text, text), fn_rol_acceso_archivar(uuid), fn_rol_acceso_restaurar(uuid),
  fn_rol_acceso_asignar(uuid, uuid)
  to authenticated;

insert into migraciones_aplicadas (numero, nombre)
values (649, 'roles_de_acceso_con_modulos_que_se_encienden_y_se_apagan')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

-- ── Comprobación ─────────────────────────────────────────────────────────────
-- Esperado: modulos 35 · fijos 4 · roles_del_sistema 4 · apagados 0 (nadie pierde
-- nada al pegar) · personas_sin_rol 0 · registro «649 · …».
select
  (select count(*) from modulos_panel) as modulos,
  (select count(*) from modulos_panel where fijo) as fijos,
  (select count(*) from roles_acceso where es_sistema) as roles_del_sistema,
  (select count(*) from roles_acceso_apagados) as apagados,
  (select count(*) from personas p where fn_rol_acceso_de(p.id, p.rol) is null) as personas_sin_rol,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 649) as registro;
