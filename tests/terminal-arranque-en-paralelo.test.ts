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
            if (["eq", "is", "gte", "lte", "or", "in"].includes(prop)) filtros.push([prop, String(args[0]), args[1]]);
            return consulta;
          };
        },
      });
      return consulta;
    },
  }),
}));

import { cargarEstadisticasSugerenciaPorPersona, type EstadisticasTerminal } from "@/lib/terminal/sugerencias";
import { leerInfoTerminalCacheada, refrescarInfoTerminal } from "@/lib/terminal/terminal-info";
import { horaDecimalDeHHMM } from "@/lib/terminal/presencia";
import { esperadoDelDia, horarioVigente, type HorarioTramo, type TurnoDia } from "@/lib/admin/jornada-esperada";
import { calcularHoraMediaRefrigerio, hoyLima, sumarDias } from "@cayla-dynamic/shared";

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

// ── De los horarios, solo los vigentes hoy — y el mapa es el mismo ───────────
// Hasta el 2026-12-22 la consulta de horarios traía la tabla ENTERA. Ahora pide solo los tramos que cubren hoy.
// Lo que se defiende es que para la pantalla no cambió nada: se arma una sede con todas las combinaciones de
// tramos, turno de hoy y patrón de refrigerio, y se compara lo que sale ahora contra lo que salía con la tabla entera.
describe("los horarios del terminal: solo los vigentes hoy, con el mismo resultado", () => {
  const AYER = sumarDias(HOY, -1);
  const MANANA = sumarDias(HOY, 1);

  /** Cada forma en que una persona puede tener (o no) tramos de horario respecto de hoy. */
  const TRAMOS: Record<string, (id: string) => HorarioTramo[]> = {
    ninguno: () => [],
    soloVencido: (id) => [tramo(id, "2026-01-01", AYER, "07:00", "15:00")],
    soloFuturo: (id) => [tramo(id, MANANA, null, "07:00", "15:00")],
    vigenteAbierto: (id) => [tramo(id, "2026-01-01", null, "08:00", "17:00")],
    vigenteQueTerminaHoy: (id) => [tramo(id, "2026-01-01", HOY, "08:00", "17:00")],
    vigenteQueEmpiezaHoy: (id) => [tramo(id, HOY, null, "08:00", "17:00")],
    vencidoYVigente: (id) => [tramo(id, "2026-01-01", "2026-06-30", "07:00", "15:00"), tramo(id, "2026-07-01", null, "08:00", "17:00")],
    vigenteYFuturo: (id) => [tramo(id, "2026-01-01", null, "08:00", "17:00"), tramo(id, MANANA, null, "10:00", "19:00")],
    // Dos que cubren hoy: manda el que empezó más tarde.
    dosVigentes: (id) => [tramo(id, "2026-01-01", null, "07:00", "15:00"), tramo(id, "2026-07-01", null, "09:00", "18:00")],
    // Su horario de hoy es descanso: `horario_por_dia` sin ningún día.
    vigenteSinDias: (id) => [{ ...tramo(id, "2026-01-01", null, "08:00", "17:00"), horario_por_dia: {} }],
  };
  const TURNOS: Record<string, TurnoDia | null> = {
    sinTurno: null,
    trabaja: { hora_entrada: "12:00:00", hora_salida: "20:00:00", es_descanso: false },
    trabajaSinSalida: { hora_entrada: "12:00:00", hora_salida: null, es_descanso: false },
    descansa: { hora_entrada: null, hora_salida: null, es_descanso: true },
  };

  const personas = Object.keys(TRAMOS).flatMap((t) => Object.keys(TURNOS).flatMap((u) => [true, false].map((conPatron) => ({
    id: `${t}/${u}/${conPatron ? "conPatron" : "sinPatron"}`, tramos: t, turno: u, conPatron,
  }))));
  const TABLAS = {
    horarios_asignados: personas.flatMap((p) => TRAMOS[p.tramos](p.id)),
    turnos: personas.flatMap((p) => (TURNOS[p.turno] ? [{ persona_id: p.id, fecha: HOY, ...TURNOS[p.turno] }] : [])),
    marcajes: personas.filter((p) => p.conPatron).flatMap((p) =>
      [1, 2, 3].map((d) => ({ persona_id: p.id, tipo: "salida_almuerzo", anulada_at: null, timestamp_marca: `${sumarDias(HOY, -d)}T18:00:00.000Z` }))),
  };

  /** Contesta cada consulta pendiente aplicando sus filtros sobre las tablas, hasta que la carga termine. */
  async function cargarContra(tablas: Record<string, Record<string, unknown>[]>) {
    const carga = cargarEstadisticasSugerenciaPorPersona();
    let terminada = false;
    void carga.then(() => { terminada = true; });
    let contestadas = 0;
    while (!terminada) {
      await respiro();
      for (const q of m.pedidas.slice(contestadas)) {
        const pasa = (f: Record<string, unknown>) => q.filtros.every(([op, col, v]) => {
          if (op === "eq") return f[col] === v;
          if (op === "is") return f[col] === v;
          if (op === "lte") return String(f[col]) <= String(v);
          if (op === "gte") return String(f[col]) >= String(v);
          if (op === "in") return (v as unknown[]).includes(f[col]);
          // El único `or` de este archivo: «no tiene fin, o termina hoy o después».
          const mm = /^vigente_hasta\.is\.null,vigente_hasta\.gte\.(\d{4}-\d{2}-\d{2})$/.exec(col);
          if (op === "or" && mm) return f.vigente_hasta === null || String(f.vigente_hasta) >= mm[1];
          throw new Error(`filtro que la prueba no sabe aplicar: ${op} ${col}`);
        });
        q.contestar({ data: (tablas[q.tabla] ?? []).filter(pasa), error: null });
        contestadas += 1;
      }
    }
    return carga;
  }

  /** Lo que salía con la tabla ENTERA: el cálculo de antes, sobre los mismos datos sin filtrar. */
  function comoAntes(): Map<string, EstadisticasTerminal> {
    const porPersona = <T extends { persona_id: string }>(filas: T[]) => {
      const mapa = new Map<string, T[]>();
      for (const f of filas) mapa.set(f.persona_id, [...(mapa.get(f.persona_id) ?? []), f]);
      return mapa;
    };
    const marcas = porPersona(TABLAS.marcajes);
    const medias = new Map([...marcas].map(([id, ms]) => [id, calcularHoraMediaRefrigerio(ms.map((x) => x.timestamp_marca))?.media ?? null] as const));
    const horarios = porPersona(TABLAS.horarios_asignados);
    const turnos = new Map(TABLAS.turnos.map((t) => [t.persona_id, t] as const));
    const mapa = new Map<string, EstadisticasTerminal>();
    for (const id of new Set([...medias.keys(), ...horarios.keys()])) {
      const esperado = esperadoDelDia(HOY, turnos.get(id) ?? null, horarioVigente(horarios.get(id) ?? [], HOY));
      mapa.set(id, {
        horaMediaRefrigerio: medias.get(id) ?? null,
        horaSalidaEsperada: esperado.trabaja && esperado.salida ? horaDecimalDeHHMM(esperado.salida) : null,
        entradaEsperada: esperado.trabaja ? esperado.entrada : null,
        libreHoy: !esperado.trabaja && esperado.origen !== "sin_horario",
      });
    }
    return mapa;
  }

  // Para la casilla y para la sugerencia, no estar en el mapa y estar con todo nulo es lo mismo: las dos leen
  // con `?.` y `!= null` (`presenciaDeLaCasilla`, `sugerirSalidaPrincipal`, `planDeHoy`).
  const NADA: EstadisticasTerminal = { horaMediaRefrigerio: null, horaSalidaEsperada: null, entradaEsperada: null, libreHoy: false };

  it("la sede de prueba cubre todas las combinaciones (80 personas)", () => {
    expect(personas).toHaveLength(80);
  });

  it("cada persona recibe lo mismo que cuando se traía la tabla entera", async () => {
    const ahora = await cargarContra(TABLAS);
    const antes = comoAntes();
    for (const p of personas) {
      expect(ahora.get(p.id) ?? NADA, p.id).toEqual(antes.get(p.id) ?? NADA);
    }
    // Y no aparece nadie que antes no estuviera.
    for (const id of ahora.keys()) expect(antes.has(id), id).toBe(true);
  });

  it("los únicos que ya no entran al mapa son los que entraban con todo nulo", async () => {
    const ahora = await cargarContra(TABLAS);
    const antes = comoAntes();
    const salieron = [...antes.keys()].filter((id) => !ahora.has(id));
    expect(salieron.sort()).toEqual(["soloFuturo/sinTurno/sinPatron", "soloVencido/sinTurno/sinPatron"]);
    for (const id of salieron) expect(antes.get(id)).toEqual(NADA);
  });

  it("la consulta de horarios pide solo los tramos que cubren hoy", async () => {
    await cargarContra(TABLAS);
    const [principal] = m.pedidas.filter((p) => p.tabla === "horarios_asignados");
    expect(principal.filtros).toEqual([
      ["lte", "vigente_desde", HOY],
      ["or", `vigente_hasta.is.null,vigente_hasta.gte.${HOY}`, undefined],
    ]);
  });

  it("y pregunta aparte solo por quien tiene turno hoy y no salió por ningún otro lado", async () => {
    await cargarContra(TABLAS);
    const consultas = m.pedidas.filter((p) => p.tabla === "horarios_asignados");
    expect(consultas).toHaveLength(2);
    const [, , ids] = consultas[1].filtros[0];
    // Con turno hoy, sin patrón de refrigerio, y sin tramo vigente: nunca tuvo, se le venció, o le empieza después.
    expect((ids as string[]).sort()).toEqual(
      ["ninguno", "soloFuturo", "soloVencido"].flatMap((t) => ["descansa", "trabaja", "trabajaSinSalida"].map((u) => `${t}/${u}/sinPatron`)).sort(),
    );
  });

  it("si nadie está en ese caso —lo normal— no hay segunda consulta", async () => {
    const sinCasoRaro = { ...TABLAS, turnos: TABLAS.turnos.filter((t) => t.persona_id.startsWith("vigente")) };
    await cargarContra(sinCasoRaro);
    expect(m.pedidas.map((p) => p.tabla).sort()).toEqual(["horarios_asignados", "marcajes", "turnos"]);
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
