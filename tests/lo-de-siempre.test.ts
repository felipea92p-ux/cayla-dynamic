// Qué días de la semana no siguen el horario base (ADR 0010, punto 19).
import { describe, expect, it } from "vitest";
import { loDeSiempre } from "@/lib/admin/lo-de-siempre";
import type { HorarioTramo } from "@/lib/admin/jornada-esperada";

const tramo = (vigente_desde: string, vigente_hasta: string | null, horario_por_dia: HorarioTramo["horario_por_dia"]): HorarioTramo => ({
  persona_id: "ana", hora_entrada: "07:45", hora_salida: "14:15", dias_laborables: [1, 2, 3, 4, 5], almuerzo_min_minutos: 0, almuerzo_max_minutos: 0, vigente_desde, vigente_hasta, horario_por_dia,
}) as HorarioTramo;
const MANANA = { entrada: 465, salida: 855 }, LARGO = { entrada: 465, salida: 1125 };
/** Lunes y martes de 7:45 a 14:15. El lunes 4 de enero de 2027 cae en lunes. */
const SUYO = [tramo("2026-01-01", null, { "1": { e: "07:45", s: "14:15" }, "2": { e: "07:45", s: "14:15" } })];
const mira = (fecha: string, seVe: typeof MANANA | null, mas: Partial<Parameters<typeof loDeSiempre>[0]> = {}) => loDeSiempre({ fecha, seVe, tramos: SUYO, esFeriado: false, ...mas });

describe("lo de siempre", () => {
  it("si ese día es lo mismo, no dice nada", () => {
    expect(mira("2027-01-04", MANANA)).toBeUndefined();
    expect(mira("2027-01-06", null)).toBeUndefined(); // un miércoles que siempre descansa
  });
  it("si es otra hora, descansa o trabaja su día libre, dice cuál es la de siempre", () => {
    expect(mira("2027-01-05", LARGO)).toBe("7:45–14:15");
    expect(mira("2027-01-04", null)).toBe("7:45–14:15");
    expect(mira("2027-01-06", LARGO)).toBe("descanso");
  });
  it("compara con el horario que regía ESE día, no con el de hoy", () => {
    const dos = [tramo("2026-01-01", "2027-01-03", { "1": { e: "09:00", s: "15:00" } }), tramo("2027-01-04", null, { "1": { e: "07:45", s: "14:15" } })];
    expect(mira("2026-12-28", MANANA, { tramos: dos })).toBe("9:00–15:00");
    expect(mira("2027-01-04", MANANA, { tramos: dos })).toBeUndefined();
  });
  it("un feriado, o alguien sin horario base, no se marca: no hay con qué comparar", () => {
    expect(mira("2027-01-04", null, { esFeriado: true })).toBeUndefined();
    expect(mira("2027-01-04", MANANA, { tramos: [] })).toBeUndefined();
    expect(mira("2025-12-29", MANANA)).toBeUndefined();
  });
});
