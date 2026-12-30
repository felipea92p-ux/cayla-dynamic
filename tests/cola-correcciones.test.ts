// La cola de Correcciones: una línea por persona y día, lo que se paga mal primero, y ningún día que desaparezca.
import { describe, expect, it } from "vitest";
import { armarCola as armar, claveDeDia, enTandas, siguientePendiente, type DiaPorRevisar, type MarcaApartada, type MarcasLeidas } from "@/lib/admin/cola-correcciones";

const dia = (persona_id: string, fecha: string, motivo: DiaPorRevisar["motivo"], extra: Partial<DiaPorRevisar> = {}): DiaPorRevisar =>
  ({ persona_id, nombre: `Persona ${persona_id}`, sede: "Tienda TRU", fecha, marcas: 1, periodo_pagado: false, motivo, ...extra });
const apartada = (id: string, persona_id: string, fecha: string): MarcaApartada =>
  ({ id, client_uuid: id, persona_id, persona: `Persona ${persona_id}`, sede: "Tienda TRU", tipo: "entrada", timestamp_cliente: `${fecha}T14:10:00-05:00`, fecha, ultimo_error: null, reportada_at: `${fecha}T14:30:00-05:00` });
/** Como la ve una líder de equipo, que es a quien le pueden faltar marcas. */
const armarCola = (p: Omit<Parameters<typeof armar>[0], "veTodasLasSedes">) => armar({ ...p, veTodasLasSedes: false });
const sinMarcas = new Map<string, MarcasLeidas>();
const leidas = (propias: MarcasLeidas["propias"], extra: Partial<MarcasLeidas> = {}): MarcasLeidas => ({ propias, conMadrugada: false, parcial: false, ...extra });

describe("armarCola", () => {
  it("ordena por lo que se paga mal: sin registrar, desordenado, por confirmar; dentro, lo más reciente", () => {
    const { pendientes } = armarCola({
      porRevisar: [dia("a", "2026-12-28", "auto_cierre_sin_confirmar"), dia("b", "2026-12-01", "secuencia_imposible"), dia("c", "2026-12-27", "secuencia_imposible")],
      apartadas: [apartada("x", "d", "2026-11-15")],
      marcas: sinMarcas,
    });
    expect(pendientes.map((p) => p.personaId)).toEqual(["d", "c", "b", "a"]);
  });

  it("nombra el problema con las marcas, y si no llegaron lo dice en general en vez de callarlo", () => {
    const marcas = new Map([[claveDeDia("a", "2026-12-28"), leidas([{ id: "1", tipo: "salida_final", timestamp_marca: "2026-12-28T22:00:00-05:00" }])]]);
    const { pendientes } = armarCola({ porRevisar: [dia("a", "2026-12-28", "secuencia_imposible"), dia("b", "2026-12-27", "secuencia_imposible")], apartadas: [], marcas });
    expect(pendientes.map((p) => p.texto)).toEqual(["Falta la entrada", "Marcas desordenadas"]);
  });

  it("un día que la base ve roto solo por la salida de madrugada de ayer no se pide corregir", () => {
    const bien = leidas([{ id: "1", tipo: "entrada", timestamp_marca: "2026-12-27T14:10:00-05:00" }, { id: "2", tipo: "salida_final", timestamp_marca: "2026-12-27T22:15:00-05:00" }], { conMadrugada: true });
    const { pendientes, avisos } = armarCola({ porRevisar: [dia("a", "2026-12-27", "secuencia_imposible")], apartadas: [], marcas: new Map([[claveDeDia("a", "2026-12-27"), bien]]) });
    expect(pendientes).toHaveLength(0);
    expect(avisos[0].texto).toBe("Ya cuadra");
  });

  it("si quien mira no ve todas las marcas, no se inventa que falta una", () => {
    const a_medias = leidas([{ id: "1", tipo: "salida_final", timestamp_marca: "2026-12-28T22:15:00-05:00" }], { parcial: true });
    const { pendientes, avisos } = armarCola({ porRevisar: [dia("a", "2026-12-28", "secuencia_imposible")], apartadas: [], marcas: new Map([[claveDeDia("a", "2026-12-28"), a_medias]]) });
    expect(pendientes).toHaveLength(0);
    expect(avisos[0].texto).toBe("Marcó en otra sede");
    // Administración sí las ve todas: para ella el día está roto de verdad.
    const deAdmin = armar({ porRevisar: [dia("a", "2026-12-28", "secuencia_imposible")], apartadas: [], marcas: new Map([[claveDeDia("a", "2026-12-28"), a_medias]]), veTodasLasSedes: true });
    expect(deAdmin.pendientes[0].texto).toBe("Falta la entrada");
  });

  it("una persona con dos marcas sin registrar el mismo día es una sola línea", () => {
    const { pendientes } = armarCola({ porRevisar: [dia("a", "2026-12-28", "secuencia_imposible")], apartadas: [apartada("x", "a", "2026-12-28"), apartada("y", "a", "2026-12-28")], marcas: sinMarcas });
    expect(pendientes).toHaveLength(1);
    expect(pendientes[0]).toMatchObject({ clase: "sin_registrar", texto: "2 marcas sin registrar" });
  });

  it("sin motivo (base sin la 0384) se trata como el caso grave", () => {
    expect(armarCola({ porRevisar: [dia("a", "2026-12-28", null)], apartadas: [], marcas: sinMarcas }).pendientes[0].clase).toBe("desordenado");
  });

  it("un motivo que la pantalla no conoce no hace desaparecer el día", () => {
    const raro = dia("a", "2026-12-28", "motivo_del_futuro" as DiaPorRevisar["motivo"]);
    const { pendientes, avisos } = armarCola({ porRevisar: [raro, dia("b", "2026-12-28", "grupo_pagado_periodo_abierto")], apartadas: [], marcas: sinMarcas });
    expect(pendientes).toHaveLength(0);
    expect(avisos.map((a) => a.texto)).toEqual(["Día señalado", "Su grupo ya se pagó"]);
  });

  it("un periodo ya pagado no entra: desde aquí no se puede corregir", () => {
    const r = armarCola({ porRevisar: [dia("a", "2026-12-28", "secuencia_imposible", { periodo_pagado: true })], apartadas: [], marcas: sinMarcas });
    expect([...r.pendientes, ...r.avisos]).toHaveLength(0);
  });
});

it("el siguiente nunca es el mismo día que se acaba de guardar", () => {
  const { pendientes } = armarCola({ porRevisar: [dia("a", "2026-12-28", "secuencia_imposible"), dia("b", "2026-12-27", "secuencia_imposible")], apartadas: [], marcas: sinMarcas });
  expect(siguientePendiente(pendientes, pendientes[0].clave)?.personaId).toBe("b");
  expect(siguientePendiente(pendientes.slice(0, 1), pendientes[0].clave)).toBeNull();
});

it("enTandas no pierde ni repite", () => {
  const l = Array.from({ length: 23 }, (_, i) => i);
  expect(enTandas(l, 10).map((t) => t.length)).toEqual([10, 10, 3]);
  expect(enTandas(l, 10).flat()).toEqual(l);
  expect(enTandas([], 10)).toEqual([]);
});
