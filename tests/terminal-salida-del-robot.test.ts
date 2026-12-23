// ============================================================================
// terminal-salida-del-robot.test.ts — el terminal PIDE quién puso cada salida
// ============================================================================
// La regla «una salida del auto-cierre sin revisar no cierra el día» vive en
// `jornadaEnCursoPorPersona` y se prueba en jornada-en-curso.test.ts. Pero no
// sirve de nada si la consulta no trae `origen` y `estado_revision`: ese fue el
// defecto (2026-12-22). Aquí el servidor de mentira devuelve SOLO las columnas
// que se le piden, como PostgREST, así que quitarlas del `select` pone esto en
// rojo. Y se comprueban los DOS caminos que leen el día: la carga general y la
// confirmación puntual al tocar un nombre.
// ============================================================================
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let filas: Record<string, unknown>[] = [];

vi.mock("@cayla-dynamic/database", () => {
  const cadena = (columnas: string[] | null): unknown =>
    new Proxy(
      {},
      {
        get: (_t, prop) => {
          if (prop === "then") {
            const data = filas.map((f) =>
              columnas ? Object.fromEntries(columnas.map((c) => [c, f[c]])) : f,
            );
            return (ok: (v: unknown) => void) => ok({ data, error: null });
          }
          if (prop === "select") return (cols: string) => cadena(cols.split(",").map((c) => c.trim()));
          return () => cadena(columnas);
        },
      },
    );
  return { createTerminalSupabaseClient: () => cadena(null) };
});
vi.mock("@/lib/terminal/offline-db", () => ({ obtenerPendientes: async () => [] }));

import { cargarMarcajesHoyPorPersona, confirmarEstadoPuntual, siguienteAccionPara } from "@/lib/terminal/estado-dia";

const fila = (tipo: string, hora: string, extra: Record<string, unknown> = {}) => ({
  persona_id: "p1",
  tipo,
  timestamp_marca: `2026-12-22T${hora}:00-05:00`,
  fecha_jornada: null,
  origen: "terminal",
  estado_revision: "normal",
  ...extra,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-22T17:50:00-05:00"));
  Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
});
afterEach(() => vi.useRealTimers());

const CAMINOS = [
  ["la carga del equipo", async () => (await cargarMarcajesHoyPorPersona()).mapa.get("p1") ?? []],
  ["la confirmación al tocar un nombre", async () => (await confirmarEstadoPuntual("p1")) ?? []],
] as const;

describe.each(CAMINOS)("%s", (_nombre, marcasDeHoy) => {
  it("con la salida del robot sin revisar, ofrece las salidas de siempre", async () => {
    filas = [
      fila("entrada", "09:00"),
      fila("salida_final", "14:09", { origen: "auto_cierre", estado_revision: "pendiente_revision" }),
    ];
    expect(siguienteAccionPara(await marcasDeHoy()).modo).toBe("elegir_salida");
  });

  it("con una salida real, el día sigue cerrado", async () => {
    filas = [fila("entrada", "09:00"), fila("salida_final", "14:09")];
    expect(siguienteAccionPara(await marcasDeHoy()).modo).toBe("cerrado");
  });
});
