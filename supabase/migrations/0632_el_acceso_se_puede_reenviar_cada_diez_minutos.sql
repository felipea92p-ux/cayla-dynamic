-- ============================================================================
-- 0632_el_acceso_se_puede_reenviar_cada_diez_minutos.sql
-- ============================================================================
-- QUÉ PROMETE
--   Que los botones «Reenviar» e «Invitar» de Cuentas se puedan usar las veces
--   que haga falta con el MISMO correo, con al menos 10 minutos entre un correo
--   de acceso y el siguiente a la misma persona en el mismo buzón. Hasta hoy la
--   0572 dejaba UNO manual por correo en toda la vida: después el botón quedaba
--   en «Ya reenviado» y la única salida era cambiarle el correo a la persona.
--
--   Lo pidió Felipe el 2026-12-10, con dos personas que tenían su invitación
--   automática y su reenvío y seguían sin entrar: «debería poder enviar más
--   veces, no solo 2 y bloquearse». Eligió los 10 minutos entre tres opciones
--   (sin espera · 10 minutos · hasta 3 por día).
--
--   La automática NO cambia: sigue saliendo una vez en la vida
--   (`invitaciones_cuenta_una_automatica` se queda como está).
--
-- QUÉ ASUME
--   · La 0572: la tabla `invitaciones_cuenta` y su índice
--     `invitaciones_cuenta_una_manual_por_correo`, que esta migración retira.
--   · Que `/api/admin/cuentas` sigue en el orden RESERVAR → ENVIAR → CERRAR y lee
--     el código 23505 como «ese envío ya salió». El freno nuevo responde con ese
--     mismo código a propósito: la ruta vieja lo entiende sin cambiar una línea,
--     así que pegar esto antes de fusionar el PR no rompe nada (solo dice un
--     texto que ya no es del todo cierto, «una sola vez», hasta que llega el
--     código nuevo).
--   · Que nadie del navegador escribe en esta tabla: la 0572 le quitó los
--     permisos a `authenticated`. Lo que pasa por este trigger es la llave de
--     servicio de la ruta (y el SQL Editor).
--
-- ── POR QUÉ 10 MINUTOS Y NO «SIN ESPERA» ─────────────────────────────────────
--   Cada correo nuevo deja inservible el enlace del anterior: Supabase Auth
--   guarda un solo enlace vivo por cuenta (`confirmation_token` para la
--   invitación, `recovery_token` para «recuperar acceso») y el segundo envío lo
--   reemplaza. Sin espera, un doble clic —o apretar «Reenviar a todas» dos veces
--   seguidas— manda dos correos y rompe el primero, que puede ser justo el que
--   la persona está abriendo con el teléfono en la mano. Diez minutos alcanzan
--   para que eso no pase, y son poco para quien llama diciendo «no me llegó».
--
-- ── POR QUÉ UN TRIGGER Y NO UN ÍNDICE ────────────────────────────────────────
--   Un índice único no sabe de tiempo. «Uno cada 10 minutos» no se escribe como
--   `unique`: `creada_at + interval` no es inmutable y no puede ir en un índice.
--   Una exclusión por rangos necesitaría `btree_gist` y una columna nueva solo
--   para guardar el fin de la espera. El trigger es lo más chico que hace el
--   trabajo, y la promesa sigue viviendo en la base: también alcanza a dos
--   pedidos simultáneos y al SQL Editor.
--
--   Dos pedidos a la vez (doble clic, dos pantallas): el trigger toma un
--   candado consultivo por (persona, correo) ANTES de mirar. El segundo espera a
--   que el primero termine; como esta función es VOLATILE, su consulta toma una
--   foto nueva al soltarse el candado, ve la fila del primero y se niega. Sin el
--   candado, los dos mirarían a la vez, no verían nada y saldrían dos correos.
--   El candado lo toman también las automáticas: así una manual ve la
--   automática que se está guardando en ese mismo momento.
--
-- ── QUÉ CUENTA COMO «EL CORREO ANTERIOR» ─────────────────────────────────────
--   Cualquier envío a la misma persona y al mismo correo que no haya fallado,
--   automático o manual, invitación o «recuperar acceso». Así un «Reenviar»
--   apretado dos minutos después de que salió la automática también espera:
--   rompería el enlace recién llegado igual que un doble clic.
--   · Un envío FALLIDO no cuenta (no llegó ningún correo), igual que en la 0572.
--   · Otro correo de la misma persona no cuenta: corregir un correo mal escrito
--     abre el envío al correo nuevo en el acto, como hasta ahora.
--   · Una reserva colgada más vieja que 10 minutos tampoco: una función de
--     Vercel no dura tanto, así que ya no hay correo en camino.
--
-- ── ESTADOS QUE NUNCA DEBEN EXISTIR (y qué los hace imposibles) ──────────────
--   · dos correos manuales a la misma persona y el mismo buzón con menos de 10
--     minutos entre sí, o uno manual a menos de 10 minutos de una automática
--     ................................ `fn_invitaciones_cuenta_espera_manual`
--   · dos automáticas para la misma persona .... `invitaciones_cuenta_una_automatica`
--     (de la 0572, sin cambios)
--   Solo se vigila el INSERT: la ruta nunca reabre una fila, solo cierra la que
--   reservó (reservada → enviada o fallida), y cerrar no acerca dos correos.
--
-- ── CÓMO SE REVIERTE ─────────────────────────────────────────────────────────
--   drop trigger if exists invitaciones_cuenta_espera_manual on invitaciones_cuenta;
--   drop function if exists fn_invitaciones_cuenta_espera_manual();
--   create unique index invitaciones_cuenta_una_manual_por_correo
--     on invitaciones_cuenta (persona_id, correo)
--     where origen = 'manual' and estado <> 'fallida';
--   Ojo: si ya salieron dos manuales al mismo correo, ese índice NO se puede
--   volver a crear. Antes hay que decidir qué hacer con esas filas — y no se
--   borran: son la prueba de a quién se le mandó el acceso (Ley 30709).
--
-- ── CÓMO SE COMPRUEBA QUE QUEDÓ BIEN ────────────────────────────────────────
--   La consulta del final. Va la última porque el SQL Editor solo muestra el
--   resultado de la última.
-- ============================================================================

create or replace function fn_invitaciones_cuenta_espera_manual()
returns trigger
language plpgsql
volatile
set search_path = public
as $$
declare
  -- El mismo número vive en `apps/web/lib/admin/espera-reenvio.ts`
  -- (`MINUTOS_ENTRE_CORREOS_DE_ACCESO`), que es lo que la pantalla usa para
  -- decir «otra vez en 7 min». `tests/espera-reenvio.test.ts` compara los dos.
  v_espera constant interval := interval '10 minutes';
  v_ultimo timestamptz;
begin
  -- El candado va primero y para todos los envíos, no solo los manuales: ver
  -- «Dos pedidos a la vez» en el encabezado.
  perform pg_advisory_xact_lock(
    hashtext('invitaciones_cuenta|' || new.persona_id::text || '|' || new.correo)
  );

  if new.origen <> 'manual' then
    return new;
  end if;

  select max(creada_at) into v_ultimo
    from invitaciones_cuenta
   where persona_id = new.persona_id
     and correo = new.correo
     and estado <> 'fallida'
     and creada_at > now() - v_espera;

  if v_ultimo is not null then
    -- 23505 a propósito: la ruta ya lo lee como «ese envío ya salió» desde la
    -- 0572, y para quien apretó el botón es exactamente eso.
    raise exception using
      errcode = 'unique_violation',
      message = format(
        'A %s ya le salió un correo de acceso hace menos de %s minutos; el siguiente se puede mandar desde las %s.',
        new.correo, extract(epoch from v_espera)::int / 60,
        to_char((v_ultimo + v_espera) at time zone 'America/Lima', 'HH24:MI')
      ),
      hint = 'Cada correo nuevo deja sin efecto el enlace del anterior: la espera evita romper el que la persona puede estar abriendo.';
  end if;

  return new;
end;
$$;

comment on function fn_invitaciones_cuenta_espera_manual() is
  'Deja pasar un correo de acceso manual al mismo correo de la misma persona solo si el anterior que no falló salió hace 10 minutos o más (0632). Reemplaza el «uno manual por correo» de la 0572.';

drop trigger if exists invitaciones_cuenta_espera_manual on invitaciones_cuenta;
create trigger invitaciones_cuenta_espera_manual
  before insert on invitaciones_cuenta
  for each row execute function fn_invitaciones_cuenta_espera_manual();

-- Va DESPUÉS del trigger: si algo de arriba falla, el SQL Editor deshace todo
-- y el índice viejo sigue frenando. No hay un instante sin freno.
drop index if exists invitaciones_cuenta_una_manual_por_correo;

comment on table invitaciones_cuenta is
  'Cada correo de acceso (invitación o recuperar acceso) que se le mandó a una persona. Una automática por persona (0572) y manuales sin tope, con 10 minutos entre dos correos al mismo buzón (0632); lo escribe /api/admin/cuentas con la llave de servicio.';

insert into migraciones_aplicadas (numero, nombre)
values (632, 'el_acceso_se_puede_reenviar_cada_diez_minutos')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

-- ── Comprobación ─────────────────────────────────────────────────────────
-- Esperado: indice_viejo 0 · trigger 1 · automatica_intacta 1 · registro «632 · …».
select
  (select count(*) from pg_indexes where tablename = 'invitaciones_cuenta' and indexname = 'invitaciones_cuenta_una_manual_por_correo') as indice_viejo,
  (select count(*) from pg_trigger where tgname = 'invitaciones_cuenta_espera_manual' and not tgisinternal) as trigger,
  (select count(*) from pg_indexes where tablename = 'invitaciones_cuenta' and indexname = 'invitaciones_cuenta_una_automatica') as automatica_intacta,
  (select numero || ' · ' || nombre from migraciones_aplicadas where numero = 632) as registro;
