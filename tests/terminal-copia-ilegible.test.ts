// ============================================================================
// terminal-copia-ilegible.test.ts — la copia local falla y el terminal sigue
// ============================================================================
// EL CASO (Trujillo, 2026-12-02): el servidor mandó la lista de 19 personas
// siete veces y la pantalla dijo siete veces «No se pudo cargar el equipo de
// esta sede»: guardar la copia lanzaba, y ese error tiraba también la lista
// buena. Aquí la copia local (IndexedDB) falla a propósito en cada punto donde
// el arranque la toca, y se exige que el terminal siga con lo que el servidor sí
// dijo, o que diga «sin copia» sin caerse.
// ============================================================================
import { beforeEach, describe, expect, it, vi } from "vitest";

let respuesta: { data: unknown[] | null; error: { message: string } | null } = { data: [], error: null };
const local = { guardarFalla: false, leerFalla: false, pendientesFalla: false, copia: [] as unknown[] };

function cerrada() {
  return new DOMException("The database connection is closing.", "InvalidStateError");
}

vi.mock("@cayla-dynamic/database", () => {
  // Cadena de PostgREST de mentira: cualquier filtro devuelve la misma cadena, y
  // al esperarla resuelve con la respuesta preparada.
  const cadena = (): unknown =>
    new Proxy(
      {},
      {
        get: (_t, prop) => {
          if (prop === "then") return (ok: (v: unknown) => void) => ok(respuesta);
          return () => cadena();
        },
      },
    );
  return { createTerminalSupabaseClient: () => cadena() };
});
vi.mock("@/lib/terminal/offline-db", () => ({
  guardarRoster: async () => {
    if (local.guardarFalla) throw cerrada();
  },
  obtenerRoster: async () => {
    if (local.leerFalla) throw cerrada();
    return local.copia;
  },
  obtenerPendientes: async () => {
    if (local.pendientesFalla) throw cerrada();
    return [];
  },
}));

import { cargarRoster } from "@/lib/terminal/roster";
import { cargarMarcajesHoyPorPersona, confirmarEstadoPuntual } from "@/lib/terminal/estado-dia";

const fila = { id: "p1", nombres: "Ana", apellidos: "Ríos", sede_codigo: "TRU", sede_nombre: "Trujillo", foto_url: null };

function enLinea(si: boolean) {
  Object.defineProperty(globalThis, "navigator", { value: { onLine: si }, configurable: true });
}

beforeEach(() => {
  respuesta = { data: [], error: null };
  Object.assign(local, { guardarFalla: false, leerFalla: false, pendientesFalla: false, copia: [] });
  enLinea(true);
});

describe("la lista del equipo (roster)", () => {
  it("si el servidor la manda y guardarla falla, igual se muestra", async () => {
    respuesta = { data: [fila], error: null };
    local.guardarFalla = true;
    const r = await cargarRoster();
    expect(r.fuente).toBe("servidor");
    expect(r.entradas).toHaveLength(1);
    expect(r.entradas[0]).toMatchObject({ id: "p1", nombres: "Ana" });
  });

  it("sin red y sin poder leer la copia: «sin copia», sin caerse", async () => {
    enLinea(false);
    local.leerFalla = true;
    await expect(cargarRoster()).resolves.toEqual({ entradas: [], fuente: "ninguna" });
  });

  it("el servidor falla y la copia no se puede leer: «sin copia», sin caerse", async () => {
    respuesta = { data: null, error: { message: "boom" } };
    local.leerFalla = true;
    await expect(cargarRoster()).resolves.toEqual({ entradas: [], fuente: "ninguna" });
  });

  it("el servidor contesta cero filas y la copia no se puede leer: sigue siendo una respuesta", async () => {
    local.leerFalla = true;
    await expect(cargarRoster()).resolves.toEqual({ entradas: [], fuente: "servidor" });
  });

  it("sin red y con copia legible, la usa (lo de siempre)", async () => {
    enLinea(false);
    local.copia = [{ id: "p1" }];
    await expect(cargarRoster()).resolves.toEqual({ entradas: [{ id: "p1" }], fuente: "cache" });
  });
});

describe("el estado del día", () => {
  it("si la cola local no se puede leer, el arranque no se cae", async () => {
    enLinea(false);
    local.pendientesFalla = true;
    const r = await cargarMarcajesHoyPorPersona();
    expect(r.mapa.size).toBe(0);
    expect(r.confiable).toBe(false);
  });

  it("la confirmación puntual se queda con lo que dijo el servidor si la cola no se puede leer", async () => {
    local.pendientesFalla = true;
    respuesta = { data: [], error: null };
    await expect(confirmarEstadoPuntual("p1")).resolves.toEqual([]);
  });
});
