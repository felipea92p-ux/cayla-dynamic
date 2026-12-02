// ============================================================================
// base-local.ts — una base IndexedDB del terminal que se vuelve a abrir sola
// ============================================================================
//
// EL CASO (Trujillo, 2026-12-02)
//   A las 15:23 se borraron los datos de Chrome en la Mac de la sede con el
//   terminal abierto. Chrome cerró por su cuenta la conexión a `cayla-terminal`,
//   pero el módulo la tenía guardada en una variable y la siguió usando: desde
//   ese momento TODA lectura o escritura de la copia local lanzaba
//   «InvalidStateError: The database connection is closing», y nada la volvía
//   a abrir hasta recargar la página.
//
//   Lo que se vio en la sede: a las 16:11 una marca no se pudo guardar en la
//   cola, y a las 17:25, ya vinculada de nuevo la Mac, el servidor le mandó la
//   lista de 19 personas siete veces y la pantalla dijo siempre «No se pudo
//   cargar el equipo de esta sede»: la lista llegaba, guardarla lanzaba, y el
//   error tumbaba el arranque entero. «Volver a intentar» no lo arreglaba
//   porque reusaba la misma conexión muerta; volver de /terminal/vincular
//   tampoco, porque `router.replace` no recarga los módulos.
//
// QUÉ HACE
//   1. Escucha el cierre anormal (`terminated` de idb, el evento `close` del
//      navegador) y olvida la conexión: la próxima operación abre otra.
//   2. Si una operación igual se topa con la conexión cerrándose
//      (`InvalidStateError`, p. ej. porque el aviso todavía no llegó), la
//      repite UNA vez con una conexión nueva. Las operaciones de las dos colas
//      son idempotentes —poner por clave, leer, borrar por clave—, así que
//      repetirlas no duplica nada.
//   3. Si abrir falla, tampoco se queda con la promesa rechazada: la próxima
//      vez lo vuelve a intentar.
//
//   Cualquier otro error sube tal cual: no es trabajo de este archivo decidir
//   qué hace el terminal sin copia local, eso lo decide cada llamador.
// ============================================================================
import { openDB, type IDBPDatabase } from "idb";

type Mejora = (db: IDBPDatabase) => void;

/** ¿Es el error de una conexión que el navegador ya cerró o está cerrando? */
export function esConexionCerrada(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { name?: unknown }).name === "InvalidStateError";
}

/**
 * Devuelve `usar(fn)`: corre `fn` con la base abierta, reabriéndola si el
 * navegador la cerró. Una instancia por base, creada una vez a nivel de módulo.
 */
export function baseQueSeReabre(nombre: string, version: number, mejorar: Mejora) {
  let abierta: Promise<IDBPDatabase> | null = null;

  function abrir(): Promise<IDBPDatabase> {
    if (abierta) return abierta;
    const esta: Promise<IDBPDatabase> = openDB(nombre, version, {
      upgrade: (db) => mejorar(db),
      // Solo olvida si sigue siendo la vigente: un cierre tardío de una
      // conexión vieja no puede tirar la que ya se abrió en su lugar.
      terminated: () => {
        if (abierta === esta) abierta = null;
      },
    }).catch((e: unknown) => {
      if (abierta === esta) abierta = null;
      throw e;
    });
    abierta = esta;
    return esta;
  }

  return async function usar<T>(fn: (db: IDBPDatabase) => Promise<T>): Promise<T> {
    const db = await abrir();
    try {
      return await fn(db);
    } catch (e) {
      if (!esConexionCerrada(e)) throw e;
      // La conexión que falló se cierra y se olvida, aunque el navegador
      // todavía no haya avisado: la siguiente apertura no puede devolverla.
      if (abierta && (await abierta.catch(() => null)) === db) abierta = null;
      try {
        db.close();
      } catch {
        // Ya estaba cerrada: es justo el caso.
      }
      return fn(await abrir());
    }
  };
}
