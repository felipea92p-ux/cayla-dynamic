// ============================================================================
// terminal-arranque-en-paralelo.test.ts — Lo que el terminal pide al abrirse ya no hace fila
// ============================================================================
// Hasta el 2026-12-22 el terminal, al abrirse, hacía cinco rondas en fila: la
// ficha, la lista de tiendas, y dentro de la carga las tres consultas de las
// sugerencias una detrás de otra. Ninguna usa la respuesta de la anterior. Con la
// red colgada cada una esperaba su tope de 8 s antes de dejar pasar a la siguiente.
//
// Lo que se defiende:
// 1. SALEN A LA VEZ: todas están pedidas antes de que conteste la primera.
// 2. EL RESULTADO ES EL MISMO que cuando iban en fila.
// 3. CADA UNA SIGUE FALLANDO SOLA: que una no conteste no tumba a las demás, y
//    nada lanza —el terminal nunca se queda sin poder marcar por esto—.
// ============================================================================
import { beforeEach, describe, expect, it, vi } from "vitest";

type Respuesta = { data: unknown; error: unknown };

const m = vi.hoisted(() => ({
  /** Cada consulta pedida, en orden, con cómo contestarla. */
  pedidas: [] as { tabla: string; filtros: [string, string, unknown][]; contestar: (r: Respuesta) => void; lanzar: (e: unknown) => void }[],
}));

vi.mock("@cayla-dynamic/database", () => ({
  createTerminalSupabaseClient: () => ({
    from(tabla: string) {
      const filtros: [string, string, unknown][] = [];
      let promesa: Promise<Respuesta> | null = null;
      const consulta: unknown = new Proxy({}, {
        get: (_t, prop: string) => {
          if (prop === "then") {
            // La petición sale cuando alguien la espera, como en postgrest-js.
            promesa ??= new Promise<Respuesta>((contestar, lanzar) => { m.pedidas.push({ tabla, filtros, contestar, lanzar }); });
            return promesa.then.bind(promesa);
          }
          return (...args: unknown[]) => {
            if (["eq", "is", "gte", "lte", "or"].includes(prop)) filtros.push([prop, String(args[0]), args[1]]);
            return consulta;
          };
        },
      });
      return consulta;
    },
  }),
}));

import { cargarEstadisticasSugerenciaPorPersona } from "@/lib/terminal/sugerencias";
import { leerInfoTerminalCacheada, refrescarInfoTerminal } from "@/lib/terminal/terminal-info";
import { hoyLima, sumarDias } from "@cayla-dynamic/shared";

const respiro = () => new Promise<void>((r) => setTimeout(r, 0));
const pedida = (tabla: string) => m.pedidas.find((p) => p.tabla === tabla)!;

const HOY = hoyLima();
const tramo = (persona_id: string, vigente_desde: string, vigente_hasta: string | null, entrada: string, salida: string) => ({
  persona_id, vigente_desde, vigente_hasta, hora_entrada: entrada, hora_salida: salida,
  dias_laborables: [0, 1, 2, 3, 4, 5, 6], horario_por_dia: null, almuerzo_min_minutos: 60,
});

beforeEach(() => {
  m.pedidas.length = 0;
  const guardado = new Map<string, string>();
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("window", {
    localStorage: { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => { guardado.set(k, v); } },
  });
});

describe("las sugerencias del terminal", () => {
  it("piden sus tres consultas a la vez, no una detrás de otra", async () => {
    const carga = cargarEstadisticasSugerenciaPorPersona();
    await respiro();
    expect(m.pedidas.map((p) => p.tabla).sort()).toEqual(["horarios_asignados", "marcajes", "turnos"]);
    for (const p of m.pedidas) p.contestar({ data: [], error: null });
    expect((await carga).size).toBe(0);
  });

  it("arman lo mismo que antes: el horario vigente de hoy, el turno de hoy por encima, y la media de refrigerio", async () => {
    const carga = cargarEstadisticasSugerenciaPorPersona();
    await respiro();
    pedida("horarios_asignados").contestar({ data: [tramo("ana", "2026-01-01", null, "08:00", "17:00"), tramo("luz", "2026-01-01", null, "09:00", "18:00")], error: null });
    pedida("turnos").contestar({ data: [{ persona_id: "luz", hora_entrada: "12:00:00", hora_salida: "20:00:00", es_descanso: false }], error: null });
    // Tres salidas a refrigerio a las 13:00 de Lima (18:00 UTC): con menos de tres no hay «patrón».
    pedida("marcajes").contestar({
      data: [1, 2, 3].map((d) => ({ persona_id: "ana", timestamp_marca: `${sumarDias(HOY, -d)}T18:00:00.000Z` })),
      error: null,
    });
    const mapa = await carga;
    expect(mapa.get("ana")).toMatchObject({ horaSalidaEsperada: 17, entradaEsperada: "08:00", libreHoy: false, horaMediaRefrigerio: 13 });
    expect(mapa.get("luz")).toMatchObject({ horaSalidaEsperada: 20, entradaEsperada: "12:00", libreHoy: false, horaMediaRefrigerio: null });
  });

  it("si una no contesta —ni siquiera si lanza—, las otras dos valen y nada revienta", async () => {
    const carga = cargarEstadisticasSugerenciaPorPersona();
    await respiro();
    pedida("marcajes").lanzar(new Error("signal timed out"));
    pedida("turnos").lanzar(new Error("signal timed out"));
    pedida("horarios_asignados").contestar({ data: [tramo("ana", "2026-01-01", null, "08:00", "17:00")], error: null });
    const mapa = await carga;
    expect(mapa.get("ana")).toMatchObject({ horaSalidaEsperada: 17, horaMediaRefrigerio: null });
  });

  it("sin red no pide nada", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect((await cargarEstadisticasSugerenciaPorPersona()).size).toBe(0);
    expect(m.pedidas).toEqual([]);
  });
});

describe("la ficha del terminal", () => {
  const FICHA = { id: "t1", sedes: { codigo: "TRU", nombre: "Tienda TRU" } };

  it("pide la ficha y la lista de tiendas a la vez", async () => {
    const carga = refrescarInfoTerminal();
    await respiro();
    expect(m.pedidas.map((p) => p.tabla).sort()).toEqual(["sedes", "terminales"]);
    pedida("sedes").contestar({ data: [{ codigo: "TRU" }, { codigo: "AQP" }], error: null });
    pedida("terminales").contestar({ data: FICHA, error: null });
    const info = await carga;
    expect(info).toEqual({ id: "t1", sedeCodigo: "TRU", sedeNombre: "Tienda TRU", sedesTienda: ["TRU", "AQP"] });
    expect(leerInfoTerminalCacheada()).toEqual(info); // y queda guardada para arrancar sin red
  });

  it("si la ficha no contesta devuelve null y no guarda nada, haya contestado o no lo de las tiendas", async () => {
    const carga = refrescarInfoTerminal();
    await respiro();
    pedida("sedes").contestar({ data: [{ codigo: "TRU" }], error: null });
    pedida("terminales").contestar({ data: null, error: { message: "permission denied" } });
    expect(await carga).toBeNull();
    expect(leerInfoTerminalCacheada()).toBeNull();
  });

  it("si la ficha se cuelga hasta el tope (postgrest lanza), también es null y no una excepción", async () => {
    const carga = refrescarInfoTerminal();
    await respiro();
    pedida("terminales").lanzar(new Error("signal timed out"));
    pedida("sedes").lanzar(new Error("signal timed out"));
    expect(await carga).toBeNull();
  });

  it("si lo de las tiendas no contesta, la ficha vale igual y se conserva la lista que ya había", async () => {
    const primera = refrescarInfoTerminal();
    await respiro();
    pedida("terminales").contestar({ data: FICHA, error: null });
    pedida("sedes").contestar({ data: [{ codigo: "TRU" }], error: null });
    await primera;

    m.pedidas.length = 0;
    const segunda = refrescarInfoTerminal();
    await respiro();
    pedida("terminales").contestar({ data: FICHA, error: null });
    pedida("sedes").lanzar(new Error("signal timed out"));
    expect((await segunda)?.sedesTienda).toEqual(["TRU"]);
  });
});
