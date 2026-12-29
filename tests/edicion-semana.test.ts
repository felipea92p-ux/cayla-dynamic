// La semana por persona, editada como una hoja de cálculo (ADR 0010).
import { describe, expect, it } from "vitest";
import { diasIguales, nombreDelTramo } from "@/lib/admin/edicion-semana";

const ABR = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const mismos = (a: string, b: string) => a === b && a !== "";
const tramos = (semana: string[]) => diasIguales(semana, mismos).map((t) => [t.desde, t.hasta]);

describe("diasIguales: qué se une en un bloque", () => {
  it("une los días seguidos con lo mismo", () => expect(tramos(["T", "T", "T", "T", "", "L", "M"])).toEqual([[0, 3], [4, 4], [5, 5], [6, 6]]));
  it("un día distinto en medio parte el bloque en dos", () => expect(tramos(["T", "T", "M", "T", "T", "T", "T"])).toEqual([[0, 1], [2, 2], [3, 6]]));
  it("dos descansos seguidos no se unen: ahí no hay un turno que leer", () => expect(tramos(["", "", "T", "", "", "", ""])).toHaveLength(7));
  it("ningún día se pierde ni se repite", () => {
    for (const s of [["T"], [], ["T", "T"], ["T", "", "T", "T", "M", "M", "T"]]) {
      const dias = diasIguales(s, mismos).flatMap((t) => Array.from({ length: t.hasta - t.desde + 1 }, (_, i) => t.desde + i));
      expect(dias).toEqual(s.map((_, i) => i));
    }
  });
});

describe("nombreDelTramo", () => {
  it("dice los días como se dicen", () => {
    expect(nombreDelTramo({ desde: 0, hasta: 3 }, ABR)).toBe("lun a jue");
    expect(nombreDelTramo({ desde: 5, hasta: 6 }, ABR)).toBe("sáb y dom");
    expect(nombreDelTramo({ desde: 2, hasta: 2 }, ABR)).toBe("mié");
  });
});
