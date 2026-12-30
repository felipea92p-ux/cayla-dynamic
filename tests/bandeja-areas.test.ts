// ============================================================================
// bandeja-areas.test.ts — los módulos de la Bandeja, ordenados como el menú
// ============================================================================
// Hasta el 2026-12-30 eran catorce chips sueltos en un orden propio. Lo que se cuida: que ningún módulo se pierda al agruparlos,
// que el orden salga del menú y no de otra lista escrita a mano, y que un módulo que no cargó nunca se lea «Al día».
// ============================================================================
import { describe, expect, it } from "vitest";
import { GRUPOS } from "@/app/(admin)/admin/nav-items";
import { areasDeLaBandeja, estadoDeModulo, primeroLoPendiente } from "@/lib/admin/bandeja-areas";
import { MODULOS_BANDEJA, modulosDeLaBandeja } from "@/lib/admin/bandeja-fuentes";

const urg = (grupo: "vencido" | "hoy" | "proximo" | "sin_plazo", n = 1) => Array.from({ length: n }, () => ({ urgencia: { grupo } }));

describe("areasDeLaBandeja", () => {
  it("no pierde ni repite ningún módulo", () => {
    const juntos = areasDeLaBandeja(modulosDeLaBandeja("admin")).flatMap((a) => a.modulos);
    expect([...juntos].sort()).toEqual(MODULOS_BANDEJA.map((m) => m.clave).sort());
  });
  it("las áreas son las del menú y van en su orden", () => {
    const areas = areasDeLaBandeja(modulosDeLaBandeja("admin")).map((a) => a.area);
    expect(areas).toEqual(["Asistencia", "Personas", "Pago"]);
    const delMenu = GRUPOS.map((g) => g.label);
    expect(areas.every((a) => delMenu.includes(a))).toBe(true);
  });
  it("adentro de un área, el orden del menú", () => {
    const de = (area: string) => areasDeLaBandeja(modulosDeLaBandeja("admin")).find((a) => a.area === area)!.modulos;
    expect(de("Asistencia")).toEqual(["correcciones", "horarios", "ausencias"]);
    expect(de("Pago")).toEqual(["liquidaciones", "educacion", "feriados"]);
  });
  it("un área sin módulos para ese rol no aparece", () => {
    expect(areasDeLaBandeja(modulosDeLaBandeja("supervisor_sede")).map((a) => a.area)).toEqual(["Asistencia", "Personas"]);
    expect(areasDeLaBandeja([])).toEqual([]);
  });
});

describe("estadoDeModulo", () => {
  it("cuenta los vencidos y los de hoy", () => {
    expect(estadoDeModulo([...urg("vencido", 2), ...urg("hoy"), ...urg("sin_plazo", 3)], false)).toEqual({ n: 6, vencidos: 2, hoy: 1, estado: "vencido" });
    expect(estadoDeModulo([...urg("hoy"), ...urg("proximo")], false).estado).toBe("hoy");
    expect(estadoDeModulo(urg("proximo"), false).estado).toBe("tranquilo");
  });
  it("en cero está al día; si no cargó, NO está al día", () => {
    expect(estadoDeModulo([], false).estado).toBe("al_dia");
    expect(estadoDeModulo([], true).estado).toBe("fallo");
    expect(estadoDeModulo(urg("vencido"), true).estado).toBe("fallo");
  });
});

describe("primeroLoPendiente", () => {
  it("en la fila del teléfono lo que está al día va al final, y lo demás conserva su orden", () => {
    const estado = { a: "al_dia", b: "vencido", c: "fallo", d: "al_dia", e: "tranquilo" } as const;
    expect(primeroLoPendiente(["a", "b", "c", "d", "e"] as const, (m) => estado[m])).toEqual(["b", "c", "e", "a", "d"]);
  });
});
