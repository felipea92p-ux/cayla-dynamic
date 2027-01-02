import { describe, expect, it } from "vitest";
import { cuantasHacen, haceTurno } from "@/lib/admin/filtro-de-turno";
import { CLASE_DEL_TURNO, QUE_ES_CADA_TURNO, claseDelTurno, tipoDeTurno } from "@/lib/turno-color";

const MANANA = { entrada: 7.75, salida: 14.25 };
const LARGO = { entrada: 7.75, salida: 16.5 };
const TARDE = { entrada: 14, salida: 20.75 };

describe("haceTurno", () => {
  it("deja a quien hace ese turno al menos un día, aunque los otros días haga otro", () => {
    const rota = [MANANA, null, TARDE, TARDE, null, null, null];
    expect(haceTurno(rota, "manana")).toBe(true);
    expect(haceTurno(rota, "tarde")).toBe(true);
    expect(haceTurno(rota, "largo")).toBe(false);
  });
  it("un día largo no es ni mañana ni tarde: tiene su propio botón", () => {
    expect(haceTurno([LARGO], "largo")).toBe(true);
    expect(haceTurno([LARGO], "manana")).toBe(false);
    expect(haceTurno([LARGO], "tarde")).toBe(false);
  });
  it("quien no trabaja no hace ningún turno, pero sin filtro sí se ve", () => {
    for (const nada of [[], [null, null]]) {
      expect(haceTurno(nada, "manana")).toBe(false);
      expect(haceTurno(nada, null)).toBe(true);
    }
  });
});

describe("cuantasHacen", () => {
  it("cuenta personas, no días, y a quien rota la cuenta en los dos", () => {
    expect(cuantasHacen([[MANANA, MANANA, MANANA], [MANANA, TARDE], [LARGO, null], [null]])).toEqual({ manana: 2, largo: 1, tarde: 1 });
  });
  it("el número de cada botón es cuántas filas quedan al tocarlo", () => {
    const equipo = [[MANANA], [TARDE, LARGO], [LARGO], [TARDE], [null]];
    const n = cuantasHacen(equipo);
    for (const t of ["manana", "largo", "tarde"] as const) expect(equipo.filter((x) => haceTurno(x, t))).toHaveLength(n[t]);
  });
});

describe("lo que se ve con un turno elegido", () => {
  it("los otros turnos pierden su color; el elegido, y todos si no hay filtro, lo conservan", () => {
    expect(claseDelTurno("tarde")).toBe(CLASE_DEL_TURNO.tarde);
    expect(claseDelTurno("tarde", "tarde")).toBe(CLASE_DEL_TURNO.tarde);
    expect(claseDelTurno("tarde", "manana")).not.toBe(CLASE_DEL_TURNO.tarde);
  });
  it("la explicación dice los mismos cortes que deciden el tipo", () => {
    expect(QUE_ES_CADA_TURNO).toContain("sale a las 15:00 o antes");
    expect(tipoDeTurno(8, 15)).toBe("manana");
    expect(QUE_ES_CADA_TURNO).toContain("entra desde las 12:00");
    expect(tipoDeTurno(12, 20)).toBe("tarde");
  });
});
