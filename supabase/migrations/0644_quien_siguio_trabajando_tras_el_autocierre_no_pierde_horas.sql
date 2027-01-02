-- ============================================================================
-- 0644 · Quien siguió trabajando tras el auto-cierre no pierde horas
-- ============================================================================
--
-- QUÉ PROMETE
--   · Si el auto-cierre cerró el día de alguien que seguía trabajando, marcar en
--     el terminal un refrigerio, otra salida temporal o un regreso retira esa
--     salida supuesta (se anula, no se borra) y la secuencia sigue: el regreso
--     se acepta y el refrigerio se descuenta.
--   · «Sí, volví a entrar» sobre una salida del auto-cierre sin revisar reabre el
--     día SIN inventar una ausencia desde la hora que supuso el robot.
--   · Nada más cambia: una salida real, una del robot ya `revisada`, un periodo
--     pagado, el cruce de medianoche (0320) y la salida final del mismo día
--     (que ya reemplazaba a la del robot) siguen idénticos.
--
-- EL DEFECTO (2026-12-22, una tienda, tres integrantes)
--   El horario cargado era el de otra semana y el robot cerró a mitad de turno.
--     · A quien pulsó «Sí, volví a entrar», fn_reabrir_dia le convirtió la salida
--       del robot en `salida_otro` a esa hora y le puso el regreso ahora: 3 h
--       41 min trabajados contados como ausencia.
--     · Quien marca refrigerio veía aceptada su salida con el día todavía
--       cerrado; el regreso se rechazaba y la hora no se descontaba.
--   Medido en local antes de esta migración con la prueba 528: 12.00 h donde
--   correspondían 11.00 (refrigerio sin descontar) y dos marcas inventadas al
--   reabrir. Falla 10 de 28 sin esto; pasa 28 de 28 con esto.
--
-- POR QUÉ ASÍ
--   · Se amplía el bloque de la 0320 en vez de escribir otro: es la misma regla
--     («la marca real gana a la que adivinó el robot») con los mismos límites.
--   · No se usa fn_retirar_salida_del_robot (0605): esa migración dejó dicho que
--     pasar el terminal a ella va aparte.
--   · fn_auto_cierre no se toca. Vuelve a cerrar el día en su siguiente pasada
--     (cada 15 min) y cada marca real lo vuelve a retirar: las horas quedan bien,
--     y si la persona olvida marcar al irse, el día no se queda abierto.
--
-- QUÉ ASUME
--   · Que en producción fn_registrar_marcaje es la de la 0366 y fn_reabrir_dia la
--     de la 0327. Se comprueba AL PEGAR, abajo, con su md5: si no coincide, PARA
--     sin aplicar nada.
--   · No altera tablas: solo reescribe dos funciones, con la misma firma. No hace
--     falta pegarla en partes.
--
-- ORDEN: se pega ANTES de fusionar el PR. Pegada sola no rompe el terminal que
-- está hoy en el aire: ese sigue mostrando «¿Volviste a entrar?», y la respuesta
-- «sí» deja de descontar horas desde ese momento.
--
-- NO TOCA LOS DÍAS PASADOS: lo que ya se descontó se corrige en Correcciones.
--
-- SE REVIERTE volviendo a pegar los cuerpos de la 0366 (fn_registrar_marcaje) y
-- de la 0327 (fn_reabrir_dia).
--
-- md5 DE LLEGADA (tal cual, este archivo)
--   fn_registrar_marcaje  66643e4d3e8be72012926a1aa71994d4 · 18866
--   fn_reabrir_dia        3abcb8e4065c1beccb0c6c790994f101 · 6202
-- ============================================================================

do $$
declare
  r record;
  -- Por función: [tal cual, sin comentarios], sobre el cuerpo SIN \r, así el
  -- mismo código pegado desde Windows (0401) coincide igual.
  v_esperado jsonb := '{
    "fn_registrar_marcaje": ["3227830addec16661f6b5c453565011a", "1b8db5187e9a2dcfef680aad34d37fcd"],
    "fn_reabrir_dia":       ["c78a70d75826257cad7c4c742bc7e041", "85568c3e9cd3399d29f7f47a65fb1c6f"]
  }'::jsonb;
begin
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname in ('fn_registrar_marcaje', 'fn_reabrir_dia')) <> 2 then
    raise exception '0644 · PARA. Esperaba exactamente una fn_registrar_marcaje y una fn_reabrir_dia (sin sobrecargas). No se aplicó nada.';
  end if;

  for r in
    select q.proname, q.largo, q.retornos, q.cuerpo,
           md5(q.cuerpo) as tal_cual,
           md5(array_to_string(array(
             select regexp_replace(l, '[[:space:]]*--.*$', '')
               from unnest(string_to_array(q.cuerpo, chr(10))) as l
              where btrim(l) not like '--%'), chr(10))) as sin_comentarios
      from (select p.proname,
                   replace(p.prosrc, chr(13), '') as cuerpo,
                   length(p.prosrc) as largo,
                   length(p.prosrc) - length(replace(p.prosrc, chr(13), '')) as retornos
              from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public'
               and p.proname in ('fn_registrar_marcaje', 'fn_reabrir_dia')) q
  loop
    -- '(0644)' va dentro de un texto y no solo en un comentario: así repegar
    -- funciona también si la primera vez se pegó sin comentarios.
    if position('(0644)' in r.cuerpo) > 0 then
      raise notice '0644 · % ya es la de esta migración: se vuelve a pegar.', r.proname;
    elsif r.tal_cual <> (v_esperado -> r.proname ->> 0)
       and r.sin_comentarios <> (v_esperado -> r.proname ->> 1) then
      raise exception '0644 · PARA. % en esta base es % (% caracteres, % retornos \r; sin comentarios %) y no es la esperada. Producción tiene otra versión: no se aplicó nada. Compruébalo con ./scripts/donde-vive.sh %.',
        r.proname, r.tal_cual, r.largo, r.retornos, r.sin_comentarios, r.proname;
    end if;
  end loop;
end
$$;

CREATE OR REPLACE FUNCTION public.fn_registrar_marcaje(p_persona_id uuid, p_tipo tipo_marca, p_timestamp_cliente timestamp with time zone, p_client_uuid uuid, p_origen origen_marca DEFAULT 'terminal'::origen_marca, p_terminal_id uuid DEFAULT NULL::uuid, p_sede_id uuid DEFAULT NULL::uuid, p_motivo_otro text DEFAULT NULL::text, p_confirmo_sin_refrigerio boolean DEFAULT NULL::boolean)
 RETURNS marcajes
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_sede_id uuid;
  v_marcaje marcajes;
  v_existente marcajes;
  v_fecha date;
  v_esperado tipo_marca;
  v_caller_rol rol_usuario;
  v_terminal_auth uuid;
  v_ultimo_ts timestamptz;
  v_atrasada boolean;
  v_en_pagado boolean;     -- 0207: ¿esta marca cae dentro de un periodo ya pagado?
  v_cruzo_medianoche boolean := false;  -- 0240: ¿cierra una jornada del día anterior?
  v_jornada_abierta date;               -- 0240: y de qué día es esa jornada
  v_jornada_estado text;                -- 0320: ¿la cerró el robot o sigue abierta?
  v_sintetica marcajes;                 -- 0320: la salida_final que puso el auto-cierre
begin
  -- ⇩⇩⇩ CAMBIO 0366 ⇩⇩⇩ CANDADO DE TRANSACCIÓN POR PERSONA.
  --
  -- Dos toques seguidos llegan como dos llamadas RPC casi simultáneas, y cada
  -- llamada es su propia transacción. Sin esto, las dos leen el día ANTES de
  -- que la otra escriba, las dos pasan la máquina de estados, y quedan dos
  -- marcas. Con esto, la segunda espera a que la primera haga commit y recién
  -- entonces lee: ya ve la marca de la primera, y el bloque de abajo se la
  -- devuelve en vez de insertar otra.
  --
  -- La clave lleva el id de la persona: personas distintas no se estorban, y
  -- dos llamadas de la misma persona se ponen en fila. Se suelta solo al
  -- terminar la transacción, que es lo que se quiere. Va antes incluso de la
  -- idempotencia por client_uuid, para que dos reintentos con el MISMO
  -- client_uuid tampoco choquen entre sí contra la unique de esa columna.
  perform pg_advisory_xact_lock(hashtext('fn_registrar_marcaje:' || p_persona_id::text));

  -- Idempotencia: reintentos offline con el mismo client_uuid no duplican.
  select * into v_existente from marcajes where client_uuid = p_client_uuid;
  if found then
    return v_existente;
  end if;

  if p_origen = 'terminal' then
    if p_terminal_id is null then
      raise exception 'p_terminal_id es obligatorio cuando origen = terminal';
    end if;
    select sede_id, auth_user_id into v_sede_id, v_terminal_auth
    from terminales where id = p_terminal_id and activo;
    if v_sede_id is null then
      raise exception 'terminal % no encontrado o inactivo', p_terminal_id;
    end if;
    if auth.uid() is not null and v_terminal_auth is not null and auth.uid() <> v_terminal_auth then
      raise exception 'el terminal autenticado no coincide con p_terminal_id';
    end if;
  else
    if p_sede_id is null then
      raise exception 'p_sede_id es obligatorio cuando origen != terminal';
    end if;
    select rol into v_caller_rol from personas where auth_user_id = auth.uid();
    if v_caller_rol is null or v_caller_rol not in ('admin', 'lider_do', 'supervisor_sede') then
      raise exception 'no autorizado para registrar marcajes con origen %', p_origen;
    end if;
    if v_caller_rol = 'supervisor_sede' then
      if not exists (
        select 1 from personas
        where auth_user_id = auth.uid() and sede_base_id = p_sede_id
      ) then
        raise exception 'un supervisor_sede solo puede corregir marcajes de su propia sede';
      end if;
    end if;
    v_sede_id := p_sede_id;
  end if;

  if p_tipo = 'salida_otro' and (p_motivo_otro is null or length(trim(p_motivo_otro)) < 3) then
    raise exception 'motivo_otro es obligatorio para salida_otro';
  end if;

  -- ⇩⇩⇩ CAMBIO 0366 ⇩⇩⇩ DOS TOQUES SEGUIDOS SON LA MISMA MARCA.
  --
  -- Si esta persona ya tiene, del terminal y sin anular, una marca del MISMO
  -- tipo a dos minutos o menos de esta, esta es un toque repetido: se devuelve
  -- aquella, no se inserta ni se lanza. Misma semántica que la idempotencia
  -- por client_uuid de arriba — el segundo toque ES la misma marca.
  --
  -- POR QUÉ DOS MINUTOS: ningún tipo puede repetirse de verdad en ese plazo.
  -- entrada→entrada exige un día cerrado entre medias; salida_X→retorno_X→
  -- salida_X en 120 s no existe; y salida_final→salida_final es justamente el
  -- hueco que la máquina de estados deja abierto (con la jornada cerrada,
  -- v_esperado es null y salida_final se acepta con null). Dos minutos cubren
  -- un terminal lento o una cola offline que reenvía, y no alcanzan a nada
  -- real.
  --
  -- Y NADA ENTRE MEDIAS: si entre aquella marca y esta hay OTRA marca viva de
  -- la persona (salida_personal 10:00:00 → retorno_personal 10:00:40 →
  -- salida_personal 10:01:30), la tercera no es un rebote: la persona volvió a
  -- salir. Sin esta condición se devolvía la de las 10:00 y la persona quedaba
  -- «dentro» estando fuera — medido en la revisión del paquete. Con ella,
  -- «mismo tipo a dos minutos» pasa a ser «toque repetido de la ÚLTIMA marca»,
  -- que es lo que el encabezado promete. Un doble toque nunca tiene nada en
  -- medio, así que el alcance del hallazgo 21 no se estrecha.
  --
  -- POR QUÉ SOLO TERMINAL, y solo contra marcas del terminal: una corrección la
  -- hace una persona con sesión, a propósito, y hoy tampoco pasa por la
  -- máquina de estados — su comportamiento no se toca. Y la salida_final del
  -- robot (auto_cierre) no es un toque: es lo que la 0320 y la reconciliación
  -- de más abajo tienen que reemplazar por la marca real, no lo que hay que
  -- devolver en su lugar.
  --
  -- POR QUÉ DEVOLVER EN VEZ DE LANZAR: el terminal reintenta seis veces un
  -- error y acaba descartando la marca. Un éxito silencioso es lo que un doble
  -- toque significa —«ya está marcado»—, y el terminal solo mira `error`.
  if p_origen = 'terminal' then
    select * into v_existente
    from marcajes m
    where m.persona_id = p_persona_id
      and m.tipo = p_tipo
      and m.origen = 'terminal'
      and m.anulada_at is null
      and m.timestamp_marca between p_timestamp_cliente - interval '2 minutes'
                                and p_timestamp_cliente + interval '2 minutes'
      and not exists (
        select 1 from marcajes x
        where x.persona_id = p_persona_id
          and x.anulada_at is null
          and x.timestamp_marca > least(m.timestamp_marca, p_timestamp_cliente)
          and x.timestamp_marca < greatest(m.timestamp_marca, p_timestamp_cliente)
      )
    order by greatest(m.timestamp_marca - p_timestamp_cliente,
                      p_timestamp_cliente - m.timestamp_marca)
    limit 1;
    if found then
      return v_existente;
    end if;
  end if;

  v_fecha := (p_timestamp_cliente at time zone 'America/Lima')::date;

  -- ⇩⇩⇩ CAMBIO 0240 ⇩⇩⇩ LA JORNADA MANDA, NO EL CALENDARIO.
  --
  -- Quien cierra tienda a las 00:30 no podía marcar su salida: el sistema miraba
  -- el día NUEVO, no encontraba ninguna entrada y esperaba una `entrada`. La
  -- salida real se rechazaba en la puerta —medido: «tipo salida_final no válido
  -- en el estado actual (se esperaba entrada)»— y de ahí salían DOS errores de
  -- signo contrario: el día anterior lo cerraba el cron con la hora programada
  -- (le faltaban 1.5 h de las que trabajó) y nacía un día fantasma que el cron
  -- cerraba en 22.5 h. En una sola noche: 30.5 h registradas donde hubo 9.5.
  --
  -- Con esto, esa marca pertenece a la JORNADA que sigue abierta, aunque el
  -- calendario ya haya cambiado de día. No se inventa nada: se usan las dos
  -- marcas reales y se dice que son del mismo turno, que es como lo cuenta una
  -- persona — «anoche salí tarde».
  --
  -- SOLO PARA SALIDAS Y RETORNOS. Una `entrada` a las 00:30 abre un día nuevo
  -- como siempre: puede ser alguien empezando su turno, y confundir eso sería
  -- cambiar un error por otro.
  --
  -- EL TOPE DE 16 HORAS es lo que impide que una jornada que alguien olvidó
  -- cerrar se coma el día siguiente. Pasado ese tope, la marca vuelve a ser del
  -- día que dice el calendario y el auto-cierre hace su trabajo.
  if p_tipo::text like 'salida\_%' escape '\' or p_tipo::text like 'retorno\_%' escape '\' then
    -- ⇩⇩⇩ CAMBIO 0320 ⇩⇩⇩ TAMBIÉN SI EL ROBOT LLEGÓ PRIMERO.
    --
    -- Acá decía `j.estado in ('abierta', 'en_pausa')`, y con eso la promesa nº1
    -- de la 0240 —«que quien cierra tienda pasada la medianoche PUEDA marcar su
    -- salida»— solo se cumplía durante las 3 horas siguientes a su hora
    -- programada. `fn_auto_cierre` corre cada 15 minutos y cierra cualquier
    -- jornada abierta pasado ese plazo; a partir de ahí esta rama no encontraba
    -- nada y la salida REAL se rechazaba con el mismo error que la 0240 cita en
    -- su encabezado como lo que resuelve.
    --
    -- Medido el 2026-08-26 contra el Postgres local, horario 13:00–21:00:
    -- trabajó de 13:00 a 00:30 —11,50 h— y le quedaban 8,00 h puestas por el
    -- robot. Su salida: «tipo salida_final no válido en el estado actual (se
    -- esperaba entrada)». Y el agravante: el terminal le ofrecía ENTRADA, se
    -- aceptaba, y nacía el día fantasma que la 0240 existe para evitar.
    --
    -- `auto_cerrada_pendiente` se llama así justamente porque el robot ADIVINÓ:
    -- puso la hora programada, no la real. Una marca de una persona es mejor
    -- evidencia que una suposición, y por eso gana.
    select j.fecha, j.estado into v_jornada_abierta, v_jornada_estado
    from jornadas j
    where j.persona_id = p_persona_id
      and j.fecha < v_fecha
      and j.estado in ('abierta', 'en_pausa', 'auto_cerrada_pendiente')
      and j.entrada_ts is not null
      and p_timestamp_cliente <= j.entrada_ts + interval '16 hours'
    order by j.fecha desc
    limit 1;

    if found then
      v_fecha := v_jornada_abierta;
      v_cruzo_medianoche := true;
    end if;
  end if;

  -- ⇩⇩⇩ CAMBIO 0207 ⇩⇩⇩ ¿Cae dentro de un periodo ya pagado?
  -- Se calcula acá arriba, una sola vez, porque hace falta en los DOS caminos
  -- por los que esta función deja una marca: el insert del final y la
  -- reconciliación del auto-cierre, que retorna antes de llegar a él.
  --
  -- Lo que NO se hace con esto es rechazar. La 0068 ya lo dejó escrito: la
  -- terminal reintenta seis veces y acaba descartando la marca. Perder el
  -- registro de alguien que sí estuvo es peor que un día pagado que no cuadra.
  select fn_fecha_en_periodo_pagado(v_fecha, p_persona_id) into v_en_pagado;

  -- ⇩⇩⇩ CAMBIO 0320 ⇩⇩⇩ LA MARCA REAL GANA A LA QUE ADIVINÓ EL ROBOT.
  --
  -- Adoptar la jornada no basta: la `salida_final` sintética del auto-cierre
  -- sigue ahí, así que `fn_siguiente_tipo_esperado` volvería a esperar una
  -- `entrada` y la salida real se rechazaría igual. Hay que retirarla.
  --
  -- SE ANULA, NO SE BORRA — los marcajes son append-only, y esto deja su rastro
  -- en `correcciones_auditoria` como cualquier otra corrección.
  --
  -- ES MUY ACOTADO, y cada condición está por algo:
  --   · `origen = 'auto_cierre'`  → solo lo que puso el robot. Una marca de una
  --     persona no se toca nunca por esta vía.
  --   · `estado_revision <> 'revisada'` → si alguien de DO ya la confirmó, es
  --     una decisión humana y manda sobre esto.
  --   · `not v_en_pagado` → en un mes ya pagado no se cambia nada. Ahí se
  --     mantiene el comportamiento de antes, que rechaza: es preferible que la
  --     marca no entre a que cambie sola una planilla que ya salió del banco.
  --     Se corrige reabriendo el periodo, como todo lo demás.
  --   · el tope de 16 h de la 0240 sigue mandando: viene heredado del `select`
  --     de arriba, que es el único que puede poner `v_jornada_estado`.
  --
  -- `corregido_por` es la propia persona porque el terminal no tiene sesión
  -- —marca sin PIN, y es a propósito— y porque es honesto: su marca real es la
  -- evidencia que corrige la suposición.
  --
  -- ⇩⇩⇩ CAMBIO 0644 ⇩⇩⇩ TAMBIÉN EL MISMO DÍA, SI SIGUE TRABAJANDO.
  --
  -- La 0320 solo entraba aquí pasada la medianoche (`v_jornada_estado` no tiene
  -- valor en otro caso), porque del mismo día se ocupaba la reconciliación de
  -- abajo — que solo mira la salida FINAL. Si lo que marcaba era un refrigerio,
  -- la salida entraba con el día todavía cerrado, el regreso se rechazaba («la
  -- jornada ya está cerrada») y esa hora no se descontaba.
  --
  -- La salida final del mismo día NO entra aquí a propósito: sigue por la
  -- reconciliación, que cambia la hora en la misma fila, como siempre.
  --
  -- La condición de la hora es solo para el mismo día: una marca ANTERIOR a la
  -- hora del robot (cola offline) no dice que la persona siguiera después.
  -- Si la marca resulta inválida, la excepción de más abajo deshace también esto.
  if (v_jornada_estado = 'auto_cerrada_pendiente'
      or (not v_cruzo_medianoche and p_tipo not in ('entrada', 'salida_final')))
     and not v_en_pagado then
    select * into v_sintetica
    from marcajes m
    where m.persona_id = p_persona_id
      and m.tipo = 'salida_final'
      and m.origen = 'auto_cierre'
      and m.anulada_at is null
      and m.estado_revision is distinct from 'revisada'
      and fn_fecha_de_jornada(m.timestamp_marca, m.fecha_jornada) = v_fecha
      and (v_cruzo_medianoche or m.timestamp_marca <= p_timestamp_cliente)   -- CAMBIO 0644
    order by m.timestamp_marca desc
    limit 1
    for update;

    if found then
      update marcajes
         set anulada_at     = now(),
             anulada_por    = p_persona_id,
             -- CAMBIO 0644: el motivo dice qué pasó de verdad en cada caso.
             anulada_motivo = case when p_tipo = 'salida_final'
               then 'La persona marcó su salida real: el auto-cierre había '
                    || 'supuesto la hora programada (0320).'
               else 'La persona seguía trabajando: marcó después de la hora que '
                    || 'supuso el auto-cierre (0644).' end
       where id = v_sintetica.id;

      insert into correcciones_auditoria
        (marcaje_id, persona_id, campo_modificado, valor_anterior, valor_nuevo,
         corregido_por, motivo)
      values (v_sintetica.id, p_persona_id, 'auto_cierre_reemplazado',
              'salida_final @ ' || v_sintetica.timestamp_marca::text,
              p_tipo::text || ' @ ' || p_timestamp_cliente::text,   -- CAMBIO 0644: decía 'salida_final' fijo
              p_persona_id,
              case when p_tipo = 'salida_final'
                then 'Cerró tienda después de la ventana del auto-cierre y marcó su '
                     || 'salida real. La marca del robot se retira (0320).'
                else 'El sistema cerró el día y la persona seguía trabajando. '
                     || 'La marca del robot se retira (0644).' end);
    end if;
  end if;

  -- ¿LLEGA ATRASADA? Su hora es anterior a la última ya registrada de ese día:
  -- viene de la cola offline. No se le puede aplicar la validación de secuencia
  -- (se juzgaría contra un presente que no le corresponde, se rechazaría, y la
  -- terminal acabaría borrándola tras 6 reintentos). Se acepta siempre.
  select max(timestamp_marca) into v_ultimo_ts
  from marcajes
  where persona_id = p_persona_id
    and (timestamp_marca at time zone 'America/Lima')::date = v_fecha
    and anulada_at is null;

  v_atrasada := v_ultimo_ts is not null and p_timestamp_cliente < v_ultimo_ts;

  -- Marcas EN VIVO: candado anti-doble-marcado de siempre, intacto.
  if p_origen = 'terminal' and not v_atrasada then
    v_esperado := fn_siguiente_tipo_esperado(p_persona_id, v_fecha);
    if v_esperado is not null and v_esperado <> p_tipo then
      raise exception 'tipo % no válido en el estado actual (se esperaba %)', p_tipo, v_esperado;
    end if;
    if v_esperado is null and p_tipo not in (
      'salida_final', 'salida_almuerzo', 'salida_personal', 'salida_tramite', 'salida_medico', 'salida_otro'
    ) then
      raise exception 'tipo % no válido: la jornada ya está cerrada o requiere elegir un tipo de salida', p_tipo;
    end if;
  end if;

  -- Reconciliación: una salida_final real que llega después de un auto-cierre
  -- sintético del mismo día reemplaza el registro sintético, no lo duplica.
  if p_tipo = 'salida_final' then
    select * into v_existente
    from marcajes
    where persona_id = p_persona_id
      and tipo = 'salida_final'
      and origen = 'auto_cierre'
      and (timestamp_marca at time zone 'America/Lima')::date = v_fecha
      and anulada_at is null;

    if found then
      update marcajes set
        timestamp_marca = p_timestamp_cliente,
        origen = p_origen,
        -- ⇩⇩⇩ CAMBIO 0207 ⇩⇩⇩ Este es el camino delicado, y el que se olvida:
        -- cambia la HORA de una marca que ya existía dentro del periodo pagado,
        -- y además ponía 'normal' a secas, borrando cualquier sello previo.
        estado_revision = case when v_en_pagado then 'pendiente_revision'::estado_revision
                               else 'normal'::estado_revision end,
        client_uuid = p_client_uuid,
        terminal_id = p_terminal_id,
        server_received_at = now(),
        -- ⇩⇩⇩ CAMBIO 0353 ⇩⇩⇩ este camino también deja un marcaje real de
        -- salida_final: si el terminal preguntó, la respuesta se guarda igual
        -- que en el camino del insert de abajo.
        confirmo_sin_refrigerio = p_confirmo_sin_refrigerio
      where id = v_existente.id
      returning * into v_marcaje;

      return v_marcaje;
    end if;
  end if;

  insert into marcajes (
    client_uuid, persona_id, sede_id, terminal_id, tipo, motivo_otro, timestamp_marca, origen,
    -- 0240: solo lleva valor cuando la marca pertenece a la jornada de OTRO día.
    -- Null en todo lo demás, que es el 99 % de los casos: así la columna dice
    -- «esto es una excepción» en vez de repetir lo que el timestamp ya sabe.
    fecha_jornada,
    -- 0353: null salvo que el terminal haya preguntado (ver encabezado).
    confirmo_sin_refrigerio
  ) values (
    p_client_uuid, p_persona_id, v_sede_id, p_terminal_id, p_tipo, p_motivo_otro, p_timestamp_cliente, p_origen,
    case when v_cruzo_medianoche then v_fecha else null end,
    p_confirmo_sin_refrigerio
  )
  returning * into v_marcaje;

  -- ⇩⇩⇩ CAMBIO 0207 ⇩⇩⇩ La marca entra, pero no entra muda.
  -- Solo se sella ELLA y no el día entero: el día ya se pagó y su jornada es
  -- correcta como foto de lo que se pagó — lo anómalo es la recién llegada.
  if v_en_pagado then
    update marcajes set estado_revision = 'pendiente_revision' where id = v_marcaje.id;
    select * into v_marcaje from marcajes where id = v_marcaje.id;
  end if;

  -- ¿El día quedó IMPOSIBLE al ordenarlo por hora? Entonces se sella para que
  -- aparezca en Correcciones. No se pierde nada, pero deja de estar en silencio.
  -- Solo se sella si de verdad quedó roto: una marca atrasada que encaja bien
  -- en la secuencia no genera ninguna alarma.
  if fn_dia_incoherente(p_persona_id, v_fecha) then
    update marcajes
      set estado_revision = 'pendiente_revision'
    where persona_id = p_persona_id
      and (timestamp_marca at time zone 'America/Lima')::date = v_fecha
      and estado_revision = 'normal';
    select * into v_marcaje from marcajes where id = v_marcaje.id;
  end if;

  return v_marcaje;
end;
$function$;

CREATE OR REPLACE FUNCTION public.fn_reabrir_dia(p_persona_id uuid, p_motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_term_id   uuid;
  v_term_sede uuid;
  v_cierre    marcajes;
  v_hoy       date;
  v_retorno   uuid;
begin
  if p_motivo is null or length(trim(p_motivo)) < 3 then
    raise exception 'El motivo del regreso es obligatorio.';
  end if;

  -- El terminal se deriva de la sesión (ver punto 3 del encabezado).
  select t.id, t.sede_id into v_term_id, v_term_sede
  from terminales t
  where t.auth_user_id = auth.uid()
    and t.activo is true;
  if v_term_id is null then
    raise exception 'Esta operación solo se hace desde una terminal activa.';
  end if;

  -- `fn_hoy_lima()` y no `current_date`: el servidor corre en UTC, y a partir de
  -- las 19:00 de Lima `current_date` ya devuelve el día siguiente. Lo blinda la
  -- prueba 92.
  v_hoy := fn_hoy_lima();

  select * into v_cierre
  from marcajes m
  where m.persona_id = p_persona_id
    and m.tipo = 'salida_final'
    and m.anulada_at is null
    -- ⇩⇩⇩ CAMBIO 0318 ⇩⇩⇩ LA JORNADA MANDA SOBRE EL CALENDARIO.
    --
    -- Acá decía solo `(m.timestamp_marca at time zone 'America/Lima')::date =
    -- v_hoy`, y con eso esta función ANULABA LA SALIDA REAL DE ANOCHE.
    --
    -- Quien cierra tienda a las 00:30 tiene su salida guardada con la
    -- `fecha_jornada` del día anterior — eso lo hace bien la 0240. Pero por
    -- calendario esa marca ES de hoy, así que era la que encontraba este
    -- `select`, y el `update` de abajo la anulaba.
    --
    -- Medido contra el Postgres local, con el caso del informe de agosto: Ana
    -- entra el martes 15:00 y cierra a las 00:30 del miércoles. Jornada del
    -- martes: 9,50 h cerradas, S/109,62. Tras pulsar «Sí, volví a entrar»: sin
    -- horas, abierta, S/0,00.
    --
    -- `coalesce` y no `fecha_jornada = v_hoy` a secas: las marcas normales NO
    -- llevan esa columna —solo la lleva la salida que cruza medianoche— así que
    -- exigirla dejaría sin poder reabrir a todo el mundo. El caso corriente es
    -- el null.
    --
    -- ESTA ES LA SEGUNDA BARRERA, no la primera. El terminal ya no muestra esa
    -- pantalla desde que reparte por `fecha_jornada`
    -- (`jornadaEnCursoPorPersona`), así que el botón no se pulsa. Esto cubre lo
    -- que quede: una pestaña vieja abierta desde ayer, o la cola offline
    -- reenviando algo. Las dos mitades del par se arreglan juntas, que es la
    -- lección que este repo lleva pagando todo agosto.
    and coalesce(m.fecha_jornada,
                 (m.timestamp_marca at time zone 'America/Lima')::date) = v_hoy
  order by m.timestamp_marca desc
  limit 1
  for update;

  if not found then
    raise exception 'No hay una salida final de hoy para reabrir.';
  end if;

  -- Cada sede reabre lo suyo. Se compara contra la sede DEL MARCAJE y no contra
  -- la sede base de la persona: quien viaja entre sedes marcó su salida donde
  -- estaba, y es esa terminal la que puede corregirla.
  if v_cierre.sede_id <> v_term_sede then
    raise exception 'Esa marca es de otra sede: se reabre desde la terminal donde se marcó.';
  end if;

  if fn_fecha_en_periodo_pagado(v_hoy, p_persona_id) then
    raise exception 'Ese día cae en un periodo ya PAGADO: reabrirlo alteraría una planilla pagada. Reabre el periodo primero.';
  end if;

  -- ⇩⇩⇩ CAMBIO 0644 ⇩⇩⇩ UNA SALIDA QUE NADIE MARCÓ NO ES UNA AUSENCIA.
  --
  -- Lo de abajo descuenta el rato entre la salida y el regreso, y eso es correcto
  -- cuando la persona SE FUE. Pero si la salida la puso el auto-cierre, esa hora
  -- es una suposición (la del horario cargado): el 2026-12-22 le contó 3 h 41 min
  -- de ausencia a quien nunca salió. Se retira la del robot y el día vuelve a
  -- estar abierto, sin inventar ni una salida ni un regreso.
  --
  -- Si DO ya la revisó (`revisada`), esa hora la confirmó una persona: sigue el
  -- camino de siempre, igual que una salida real.
  if v_cierre.origen = 'auto_cierre' and v_cierre.estado_revision is distinct from 'revisada' then
    update marcajes
       set anulada_at     = now(),
           anulada_por    = p_persona_id,
           anulada_motivo = 'Día reabierto desde terminal: la salida la había supuesto el auto-cierre (0644).'
     where id = v_cierre.id;

    insert into correcciones_auditoria
      (marcaje_id, persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
    values
      (v_cierre.id, p_persona_id, 'dia_reabierto_desde_terminal',
       'salida_final @ ' || v_cierre.timestamp_marca::text,
       'sin salida final: la había puesto el auto-cierre',
       p_persona_id, trim(p_motivo));

    perform fn_recalcular_jornada(p_persona_id, v_hoy);

    return jsonb_build_object('ok', true, 'marcaje_retorno_id', null);
  end if;

  update marcajes
     set anulada_at     = now(),
         anulada_por    = p_persona_id,
         anulada_motivo = 'Día reabierto desde terminal: ' || trim(p_motivo)
   where id = v_cierre.id;

  -- La salida vuelve a emitirse como temporal, en el MISMO instante que la
  -- original: el rato de afuera tiene que descontarse desde que se fue, no desde
  -- que el sistema se enteró.
  insert into marcajes
    (client_uuid, persona_id, sede_id, terminal_id, tipo, motivo_otro, timestamp_marca, origen)
  values
    (gen_random_uuid(), p_persona_id, v_cierre.sede_id, v_term_id,
     'salida_otro', trim(p_motivo), v_cierre.timestamp_marca, 'terminal');

  insert into marcajes
    (client_uuid, persona_id, sede_id, terminal_id, tipo, timestamp_marca, origen)
  values
    (gen_random_uuid(), p_persona_id, v_cierre.sede_id, v_term_id,
     'retorno_otro', now(), 'terminal')
  returning id into v_retorno;

  insert into correcciones_auditoria
    (marcaje_id, persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_por, motivo)
  values
    (v_cierre.id, p_persona_id, 'dia_reabierto_desde_terminal',
     'salida_final @ ' || v_cierre.timestamp_marca::text,
     'salida_otro (mismo instante) + retorno_otro',
     p_persona_id, trim(p_motivo));

  -- El trigger de marcajes ya recalcula; esto lo deja explícito para quien lea
  -- la función sin conocerlo, y es idempotente.
  perform fn_recalcular_jornada(p_persona_id, v_hoy);

  return jsonb_build_object('ok', true, 'marcaje_retorno_id', v_retorno);
end;
$function$;

-- (create or replace conserva los permisos de las dos funciones: no se tocan.)

insert into migraciones_aplicadas (numero, nombre)
values (644, 'quien_siguio_trabajando_tras_el_autocierre_no_pierde_horas')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

notify pgrst, 'reload schema';

-- ── COMPROBACIÓN ────────────────────────────────────────────────────────────
-- Una fila. Lo que tiene que decir: cuerpos_nuevos = true · una_de_cada = true ·
-- registro = '644 quien_siguio_trabajando_tras_el_autocierre_no_pierde_horas'
select
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('fn_registrar_marcaje', 'fn_reabrir_dia')
      and position('(0644)' in p.prosrc) > 0) = 2 as cuerpos_nuevos,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('fn_registrar_marcaje', 'fn_reabrir_dia')) = 2 as una_de_cada,
  (select string_agg(p.proname || ' ' || md5(p.prosrc) || ' · ' || length(p.prosrc), ' | ' order by p.proname)
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('fn_registrar_marcaje', 'fn_reabrir_dia')) as md5_largo,
  (select numero || ' ' || nombre from migraciones_aplicadas where numero = 644) as registro;
