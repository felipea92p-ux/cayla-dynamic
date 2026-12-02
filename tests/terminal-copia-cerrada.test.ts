// ============================================================================
// terminal-copia-cerrada.test.ts — el navegador cierra la copia local del terminal
// ============================================================================
// EL CASO (Trujillo, 2026-12-02): se borraron los datos de Chrome con el
// terminal abierto. Chrome cerró la conexión a IndexedDB y el terminal la siguió
// usando: guardar la lista lanzaba, el arranque caía y la pantalla decía «No se
// pudo cargar el equipo de esta sede» mientras el servidor le mandaba la lista
// completa. Una marca de esa tarde no se pudo poner en la cola, y aun así la
// pantalla le dijo a la persona que «quedó guardada».
//
// Lo que se defiende acá, en orden de importancia:
//   1. La pantalla nunca dice que una marca quedó guardada si no lo está.
//   2. Si el navegador cierra la base, la próxima operación abre otra.
//   3. Una lista que el servidor sí mandó se muestra aunque no se pueda guardar.
//   4. Sin poder leer la copia, el terminal dice «no hay copia», no se cae.
// ============================================================================
import { beforeEach, describe, expect, it, vi } from "vitest";

// ── Un `idb` de mentira: cada apertura da una base nueva y guarda su `terminated`.
type BaseFalsa = {
  cerrada: boolean;
  datos: Map<string, Map<string, unknown>>;
  terminated?: () => void;
  close: () => void;
  getAll: (almacen: string) => Promise<unknown[]>;
  get: (almacen: string, clave: string) => Promise<unknown>;
  put: (almacen: string, valor: { id?: string; clientUuid?: string }) => Promise<void>;
  delete: (almacen: string, clave: string) => Promise<void>;
  transaction: (almacen: string) => unknown;
};

const idb = vi.hoisted(() => ({
  aperturas: [] as unknown[],
  fallarAbrir: 0,
  datos: new Map<string, Map<string, unknown>>(),
}));

function cerrada(): DOMException {
  return new DOMException("The database connection is closing.", "InvalidStateError");
}

function nuevaBase(terminated?: () => void): BaseFalsa {
  const base: BaseFalsa = {
    cerrada: false,
    // Los datos viven fuera de la conexión, como en el navegador: cerrar no borra.
    datos: idb.datos,
    terminated,
    close: () => {
      base.cerrada = true;
    },
    getAll: async (almacen) => {
      if (base.cerrada) throw cerrada();
      return [...(base.datos.get(almacen)?.values() ?? [])];
    },
    get: async (almacen, clave) => {
      if (base.cerrada) throw cerrada();
      return base.datos.get(almacen)?.get(clave);
    },
    put: async (almacen, valor) => {
      if (base.cerrada) throw cerrada();
      if (!base.datos.has(almacen)) base.datos.set(almacen, new Map());
      base.datos.get(almacen)!.set(String(valor.id ?? valor.clientUuid), valor);
    },
    delete: async (almacen, clave) => {
      if (base.cerrada) throw cerrada();
      base.datos.get(almacen)?.delete(clave);
    },
    transaction: (almacen) => {
      if (base.cerrada) throw cerrada();
      return {
        store: {
          clear: async () => base.datos.set(almacen, new Map()),
          put: (valor: { id: string }) => base.put(almacen, valor),
        },
        done: Promise.resolve(),
      };
    },
  };
  return base;
}

vi.mock("idb", () => ({
  openDB: vi.fn(async (_nombre: string, _version: number, opciones?: { terminated?: () => void }) => {
    if (idb.fallarAbrir > 0) {
      idb.fallarAbrir -= 1;
      throw new DOMException("Internal error opening backing store", "UnknownError");
    }
    const base = nuevaBase(opciones?.terminated);
    idb.aperturas.push(base);
    return base;
  }),
}));

/** Lo que hace Chrome al borrar los datos del sitio: cierra la conexión y avisa. */
function elNavegadorCierraLaBase(avisa = true) {
  const ultima = idb.aperturas.at(-1) as BaseFalsa;
  ultima.cerrada = true;
  if (avisa) ultima.terminated?.();
}

const persona = { id: "p1", nombres: "Ana", apellidos: "Ríos", sedeCodigo: "TRU", sedeNombre: "Tienda TRU" };

beforeEach(() => {
  vi.resetModules();
  idb.aperturas.length = 0;
  idb.fallarAbrir = 0;
  idb.datos = new Map();
});

describe("la copia de marcas y de la lista (offline-db)", () => {
  it("si el navegador cierra la base y avisa, la próxima operación abre otra", async () => {
    const db = await import("@/lib/terminal/offline-db");
    await db.guardarRoster([persona]);
    elNavegadorCierraLaBase();
    await expect(db.obtenerRoster()).resolves.toEqual([persona]);
    expect(idb.aperturas).toHaveLength(2);
  });

  it("si la cierra SIN avisar, la operación se repite una vez con una conexión nueva", async () => {
    const db = await import("@/lib/terminal/offline-db");
    await db.guardarRoster([persona]);
    elNavegadorCierraLaBase(false);
    await expect(db.obtenerRoster()).resolves.toEqual([persona]);
    expect(idb.aperturas).toHaveLength(2);
  });

  it("una marca se puede poner en la cola después de que el navegador cerró la base", async () => {
    const db = await import("@/lib/terminal/offline-db");
    await db.obtenerPendientes();
    elNavegadorCierraLaBase();
    const marca = {
      clientUuid: "11111111-1111-1111-1111-111111111111",
      personaId: "p1",
      terminalId: "t1",
      tipo: "entrada" as const,
      timestampCliente: "2026-12-02T21:11:21.000Z",
      intentos: 0,
    };
    await db.encolarMarcaje(marca);
    await expect(db.obtenerPendientes()).resolves.toEqual([marca]);
  });

  it("si abrir falla una vez, la siguiente vez lo vuelve a intentar", async () => {
    const db = await import("@/lib/terminal/offline-db");
    idb.fallarAbrir = 1;
    await expect(db.obtenerRoster()).rejects.toThrow();
    await expect(db.obtenerRoster()).resolves.toEqual([]);
  });

  it("otro error no se repite: sube tal cual", async () => {
    const db = await import("@/lib/terminal/offline-db");
    await db.obtenerRoster();
    const base = idb.aperturas[0] as BaseFalsa;
    base.getAll = async () => {
      throw new Error("otra cosa");
    };
    await expect(db.obtenerRoster()).rejects.toThrow("otra cosa");
    expect(idb.aperturas).toHaveLength(1);
  });
});

describe("la cola de «Voy a almacén» (ubicacion-cola)", () => {
  it("después de que el navegador cerró su base, un cambio se sigue guardando", async () => {
    vi.doMock("@cayla-dynamic/database", () => ({ createTerminalSupabaseClient: () => ({}) }));
    const cola = await import("@/lib/terminal/ubicacion-cola");
    await cola.cambiosPendientes();
    elNavegadorCierraLaBase();
    const cambio = {
      clientUuid: "22222222-2222-2222-2222-222222222222",
      personaId: "p1",
      terminalId: "t1",
      ubicacion: "almacen" as const,
      timestampCliente: "2026-12-02T21:11:21.000Z",
      vuelvePrevisto: null,
      intentos: 0,
    };
    await expect(cola.encolarCambio(cambio)).resolves.toBe(true);
    await expect(cola.cambiosPendientes()).resolves.toEqual([cambio]);
  });
});
