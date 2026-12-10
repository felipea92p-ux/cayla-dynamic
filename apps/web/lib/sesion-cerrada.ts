import { CLAVE_SESION_PANEL, type createAdminSupabaseClient } from "@cayla-dynamic/database";

// ============================================================================
// Cuando la sesión del panel se cierra con la pantalla abierta
// ============================================================================
//
// QUÉ PASABA. El 2026-12-10 Felipe armó el horario de una colaboradora en
// /admin/horarios, apretó «Guardar horario» y recibió «No tienes permiso para
// hacer esto.», con su propia cuenta de admin. Se midió en producción: el
// permiso estaba bien (`authenticated` puede ejecutar fn_set_horario_semanal) y
// el mismo guardado, hecho con su cuenta dentro de `begin … rollback`, pasó. Lo
// que había pasado es que el navegador ya no tenía sesión: supabase-js, sin
// sesión, firma con la llave anónima, y `anon` no puede ejecutar esa función
// → Postgres devuelve 42501 → `mensajeDeError` lo traduce como falta de permiso.
//
// Nada en el panel se enteraba. `GuardaDeAcceso` deja pasar sin sesión (para eso
// están el login y las pantallas que redirigen al cargar), y ningún componente
// escuchaba cuando la sesión se iba con la página ya abierta. Así que la
// pantalla seguía mostrando todo igual y cada guardado fallaba con un aviso que
// mandaba a buscar el problema en el lugar equivocado.
//
// CÓMO SE VA UNA SESIÓN SIN QUE NADIE APRIETE «CERRAR SESIÓN» AQUÍ
//   · Se cerró sesión en otra pestaña del mismo navegador: comparten
//     localStorage, así que esta pestaña se queda sin sesión en el acto.
//   · El token no se pudo renovar (una baja hecha con `scope: "global"`, una
//     sesión revocada): supabase-js la borra y avisa con SIGNED_OUT.
//   · Alguien borró los datos del sitio.
//
// LO QUE HACE ESTE ARCHIVO
//   `siguienteEstado` decide, a partir de lo que se sabía y de quién tiene la
//   sesión ahora, si hay que avisar. `AvisoSesionCerrada` (components/) lo
//   escucha y pinta la barra. `haySesionDelPanel` le permite a `mensajeDeError`
//   decir «tu sesión se cerró» en vez de «no tienes permiso» cuando ese es el
//   caso. `salirDeLaSesion` es la salida A PROPÓSITO: la que no debe avisar.
//
// LO QUE NO HACE: no recarga, no redirige y no reintenta nada. Quien tiene la
// pantalla abierta puede tener medio formulario escrito — el mismo criterio que
// `AvisoVersionNueva`.
// ============================================================================

type ClienteAdmin = ReturnType<typeof createAdminSupabaseClient>;

export type EstadoSesion =
  /** Todavía no se vio ninguna sesión en esta pestaña. No se avisa nada: si se
   * abrió sin sesión, el login y las pantallas que redirigen ya se encargan. */
  | { tipo: "sin_saber" }
  | { tipo: "abierta"; uid: string }
  /** La sesión que había se fue sin que nadie saliera desde esta pestaña. */
  | { tipo: "cerrada"; uid: string }
  /** Se volvió a entrar, pero con otra cuenta: lo que muestra la pantalla
   * —y los permisos con que se dibujó— son de la anterior. */
  | { tipo: "otra_cuenta"; uid: string; uidNuevo: string };

/**
 * El paso de un estado al siguiente. Pura a propósito: aquí está toda la
 * decisión de «avisar o no», y se prueba sin navegador (tests/sesion-cerrada.test.ts).
 *
 * `uidAhora` es el usuario de la sesión que hay en este momento (null = no hay).
 * `aProposito` es true cuando la sesión se cerró con `salirDeLaSesion`.
 *
 * Devuelve el MISMO objeto cuando nada cambia, para no redibujar por nada.
 */
export function siguienteEstado(
  antes: EstadoSesion,
  uidAhora: string | null,
  aProposito: boolean,
): EstadoSesion {
  if (uidAhora === null) {
    if (aProposito) return antes.tipo === "sin_saber" ? antes : { tipo: "sin_saber" };
    switch (antes.tipo) {
      case "sin_saber":
      case "cerrada":
        return antes;
      case "abierta":
      case "otra_cuenta":
        // En `otra_cuenta` la pantalla sigue siendo de `uid`: si esa otra sesión
        // también se va, lo que falta es volver a entrar, no recargar.
        return { tipo: "cerrada", uid: antes.uid };
    }
  }
  switch (antes.tipo) {
    case "sin_saber":
      return { tipo: "abierta", uid: uidAhora };
    case "abierta":
      return antes.uid === uidAhora ? antes : { tipo: "otra_cuenta", uid: antes.uid, uidNuevo: uidAhora };
    case "cerrada":
      return antes.uid === uidAhora ? { tipo: "abierta", uid: uidAhora } : { tipo: "otra_cuenta", uid: antes.uid, uidNuevo: uidAhora };
    case "otra_cuenta":
      if (antes.uid === uidAhora) return { tipo: "abierta", uid: uidAhora };
      return antes.uidNuevo === uidAhora ? antes : { tipo: "otra_cuenta", uid: antes.uid, uidNuevo: uidAhora };
  }
}

/**
 * ¿Hay una sesión del panel guardada en este navegador? `null` si no se puede
 * saber: en el servidor (las rutas de `app/api` también usan `mensajeDeError`)
 * o con un localStorage que no deja leer. Quien llama trata `null` como «no sé»
 * y se queda con lo de siempre.
 *
 * Por qué basta mirar la clave: sin sesión en el almacén, supabase-js firma
 * con la llave anónima; y cuando una sesión se cierra o no se puede renovar, la
 * borra del almacén. Las dos cosas van juntas.
 */
export function haySesionDelPanel(): boolean | null {
  try {
    // `window` y no `localStorage`: Node 25 trae un `localStorage` propio en el
    // servidor, que no es el del navegador de nadie.
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(CLAVE_SESION_PANEL) !== null;
  } catch {
    return null;
  }
}

/** True desde que alguien sale a propósito hasta que se vuelve a ver una sesión. */
let saliendoAProposito = false;

export function salidaAProposito(): boolean {
  return saliendoAProposito;
}

/** Lo llama el aviso cada vez que ve una sesión: una salida a propósito ya terminó. */
export function olvidarSalidaAProposito(): void {
  saliendoAProposito = false;
}

/**
 * Cerrar la sesión A PROPÓSITO, desde esta pestaña. Toda salida voluntaria del
 * panel y de «Lo mío» pasa por aquí; si no, el aviso de «tu sesión se cerró»
 * saldría un instante, justo antes de ir al login, a quien acaba de apretar
 * «Cerrar sesión».
 */
export async function salirDeLaSesion(supabase: ClienteAdmin, scope: "local" | "global" = "local"): Promise<void> {
  saliendoAProposito = true;
  await supabase.auth.signOut({ scope });
}
