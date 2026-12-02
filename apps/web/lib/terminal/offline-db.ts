import type { TipoMarca } from "@cayla-dynamic/shared";
import { baseQueSeReabre } from "./base-local";

const DB_NAME = "cayla-terminal";
const DB_VERSION = 1;

export interface RosterEntry {
  id: string;
  nombres: string;
  apellidos: string;
  sedeCodigo: string;
  sedeNombre: string;
  /** Ruta en el bucket público «fotos-perfil» (0381), o ausente si nunca subió una. */
  fotoUrl?: string | null;
  /**
   * Días de prueba que lleva y cuánto dura la prueba (0539); ausentes o null si no está de prueba.
   * Viajan en la misma fila para que se guarden en el dispositivo con el resto: sin red, la etiqueta
   * «Prueba · 2 de 3» sale igual que con red (con los días de la última vez que hubo conexión).
   */
  pruebaDias?: number | null;
  pruebaPlazo?: number | null;
}

export interface OutboxEntry {
  clientUuid: string;
  personaId: string;
  terminalId: string;
  tipo: TipoMarca;
  motivoOtro?: string;
  timestampCliente: string;
  intentos: number;
  ultimoError?: string;
  /** Apartada tras rechazos repetidos. NO se borra: queda recuperable. */
  descartada?: boolean;
  /**
   * El servidor YA contestó que no (`llego && !ok`, una regla de negocio real
   * — no un corte de red). Distinto de `descartada`: sigue en la cola y sigue
   * reintentándose hasta el tope de 6 fallos confirmados de sync.ts, por si el
   * rechazo se debía a un estado transitorio que un reintento sí resuelve.
   * Lo que SÍ cambia de inmediato: mientras esta bandera esté puesta, la
   * marca deja de contar como "de hoy" en `cargarMarcajesHoyPorPersona` —
   * antes de esto, quedaba contando hasta 90 segundos (el tiempo que tarda
   * sync.ts en acumular 6 fallos y recién ahí llamar a `marcarComoDescartada`),
   * y el terminal podía ofrecer una acción sobre una salida que el servidor
   * nunca aceptó.
   */
  rechazadaPorServidor?: boolean;
  /**
   * Solo en un `salida_final` cuando el terminal preguntó por la ambigüedad
   * de "salida a refrigerio sin retorno" (0353). Ausente en todo lo demás.
   */
  confirmoSinRefrigerio?: boolean;
}

// Se vuelve a abrir sola si el navegador la cierra (borrar los datos del sitio
// con el terminal abierto: Trujillo, 2026-12-02). Ver base-local.ts.
const usar = baseQueSeReabre(DB_NAME, DB_VERSION, (db) => {
  db.createObjectStore("roster", { keyPath: "id" });
  db.createObjectStore("outbox", { keyPath: "clientUuid" });
});

export async function guardarRoster(entries: RosterEntry[]) {
  // Vaciar y volver a poner en la misma transacción: si se repite, queda igual.
  await usar(async (db) => {
    const tx = db.transaction("roster", "readwrite");
    await tx.store.clear();
    await Promise.all(entries.map((e) => tx.store.put(e)));
    await tx.done;
  });
}

export async function obtenerRoster(): Promise<RosterEntry[]> {
  return usar((db) => db.getAll("roster"));
}

export async function encolarMarcaje(entry: OutboxEntry) {
  await usar((db) => db.put("outbox", entry));
}

/**
 * Solo lo que todavía debe intentarse. Lo apartado se conserva, pero no se reintenta.
 *
 * VAN EN ORDEN DE HORA, y eso no es cosmética. `getAll` devuelve por el keyPath
 * del almacén, que es `clientUuid` —un UUID aleatorio—, así que la cola se
 * reenviaba en un orden que no tiene nada que ver con el que ocurrió. Si la
 * salida llega antes que la entrada, fn_registrar_marcaje toma la rama de marca
 * atrasada, fn_dia_incoherente da true y TODAS las marcas de ese día quedan
 * selladas como `pendiente_revision`. Cuando después llega la que faltaba el día
 * vuelve a cuadrar, pero el sello NO se levanta solo: quitarlo es cosa de
 * fn_resellar_dia, y a esa solo la llaman las correcciones manuales.
 *
 * Ordenar no descarta ni retrasa nada: la cola se envía igual de completa.
 *
 * Se comparan como texto porque `timestampCliente` lo escribe `toISOString()`
 * (marcar/page.tsx), que siempre da UTC con `Z` y ancho fijo — ahí el orden
 * alfabético ES el cronológico. Si algún día se guardara con el offset de Lima,
 * esto habría que pasarlo a Date.
 */
export async function obtenerPendientes(): Promise<OutboxEntry[]> {
  const todas: OutboxEntry[] = await usar((db) => db.getAll("outbox"));
  return todas
    .filter((e) => !e.descartada)
    .sort((a, b) => a.timestampCliente.localeCompare(b.timestampCliente));
}

/**
 * El intento INMEDIATO (marcar/page.tsx) ya sabe, en el momento, que el
 * servidor contestó que no — no hace falta esperar a sync.ts para saberlo.
 * Marca la entrada como rechazada sin apartarla: sigue en la cola y sigue
 * reintentándose, pero deja de contar como "de hoy" mientras tanto.
 */
export async function marcarComoRechazadaPorServidor(clientUuid: string, error: string) {
  await usar(async (db) => {
    const entry: OutboxEntry | undefined = await db.get("outbox", clientUuid);
    if (entry) {
      entry.rechazadaPorServidor = true;
      entry.ultimoError = error;
      await db.put("outbox", entry);
    }
  });
}

/**
 * Una marca que el servidor rechaza una y otra vez NO se borra: se APARTA.
 * Antes se hacía db.delete() y la marca desaparecía del sistema sin dejar rastro
 * — si el rechazo venía de un bug (y venía: marcas atrasadas, ver mig. 0068), se
 * perdía asistencia real en silencio. Ahora queda guardada y recuperable.
 */
export async function marcarComoDescartada(clientUuid: string, error: string) {
  await usar(async (db) => {
    const entry: OutboxEntry | undefined = await db.get("outbox", clientUuid);
    if (entry) {
      entry.descartada = true;
      entry.ultimoError = error;
      await db.put("outbox", entry);
    }
  });
}

/** Marcas apartadas: sirven para diagnosticar y, si hace falta, reponerlas a mano. */
export async function obtenerDescartadas(): Promise<OutboxEntry[]> {
  const todas: OutboxEntry[] = await usar((db) => db.getAll("outbox"));
  return todas.filter((e) => e.descartada === true);
}

export async function eliminarDeOutbox(clientUuid: string) {
  await usar((db) => db.delete("outbox", clientUuid));
}

/**
 * Anota un envío que falló. `cuentaParaElTope` es true solo si el servidor
 * CONTESTÓ (`llego` de `enviarMarcaje`): el tope de seis apartaba marcas
 * leyendo `intentos`, pero ese contador subía también con los cortes de red,
 * así que cinco ticks sin internet dejaban la marca a un rechazo de ser
 * apartada. Un fallo sin respuesta guarda el último error —para que Correcciones
 * diga qué pasó— y no suma.
 */
export async function registrarIntentoFallido(clientUuid: string, error: string, cuentaParaElTope = true) {
  // Leer y escribir en la misma vuelta: si la conexión se cae en medio, la
  // repetición vuelve a leer el contador, no suma dos veces.
  await usar(async (db) => {
    const entry: OutboxEntry | undefined = await db.get("outbox", clientUuid);
    if (entry) {
      if (cuentaParaElTope) entry.intentos += 1;
      entry.ultimoError = error;
      await db.put("outbox", entry);
    }
  });
}
