// Lo que la ventana de corrección enseña antes de guardar: el día con el cambio puesto, y si cuadraría.
import { describe, expect, it } from "vitest";
import type { TipoMarca } from "@cayla-dynamic/shared";
import { ID_NUEVA, asiQueda, quizaDeLaTarde } from "@/lib/admin/asi-queda";

const F = "2026-12-28";
const m = (tipo: TipoMarca, hhmm: string) => ({ id: `${tipo}-${hhmm}`, tipo, timestamp_marca: `${F}T${hhmm}:00-05:00` });
const SIN_REGRESO = [m("entrada", "14:13"), m("salida_almuerzo", "18:02"), m("salida_final", "22:18")];

describe("asiQueda", () => {
  it("la marca nueva entra en su sitio y el día queda en orden", () => {
    const r = asiQueda(SIN_REGRESO, { modo: "agregar", tipo: "retorno_almuerzo", hora: "18:32" }, F);
    expect(r.pasos.map((p) => p.clave)).toEqual(["entrada-14:13", "salida_almuerzo-18:02", ID_NUEVA, "salida_final-22:18"]);
    expect(r.pasos[2].estado).toBe("cambia");
    expect(r).toMatchObject({ completo: true, problema: null });
  });

  it("sin hora todavía, se dibuja en el hueco y no se opina", () => {
    const r = asiQueda(SIN_REGRESO, { modo: "agregar", tipo: "retorno_almuerzo", hora: null }, F);
    expect(r.pasos[2]).toMatchObject({ clave: ID_NUEVA, marca: null });
    expect(r).toMatchObject({ completo: false, problema: null });
  });

  it("anular la repetida deja el día en orden, y la anulada se sigue viendo", () => {
    const r = asiQueda([m("entrada", "09:00"), m("entrada", "09:01"), m("salida_final", "18:00")], { modo: "anular", id: "entrada-09:01" }, F);
    expect(r.pasos.map((p) => p.estado)).toEqual(["igual", "se_anula", "igual"]);
    expect(r.problema).toBeNull();
  });

  it("un arreglo a medias lo dice", () => {
    const cruzadas = [m("entrada", "08:00"), m("salida_almuerzo", "12:30"), m("salida_final", "13:00"), m("retorno_almuerzo", "13:30")];
    const a = asiQueda(cruzadas, { modo: "editar", id: "salida_final-13:00", tipo: "salida_final", hora: "13:10", anularTambien: [] }, F);
    expect(a.problema?.corto).toBe("Marcas cruzadas");
    const b = asiQueda(cruzadas, { modo: "editar", id: "salida_final-13:00", tipo: "salida_final", hora: "17:00", anularTambien: [] }, F);
    expect(b.problema).toBeNull();
    expect(b.pasos.at(-1)?.clave).toBe("salida_final-13:00");
  });
});

describe("quizaDeLaTarde", () => {
  it("06:32 no cuadra y 18:32 sí: lo ofrece", () => {
    expect(quizaDeLaTarde(SIN_REGRESO, { modo: "agregar", tipo: "retorno_almuerzo", hora: "06:32" }, F)).toBe("18:32");
  });
  it("si la hora ya cuadra, o en la tarde tampoco cuadraría, calla", () => {
    expect(quizaDeLaTarde(SIN_REGRESO, { modo: "agregar", tipo: "retorno_almuerzo", hora: "18:32" }, F)).toBeNull();
    expect(quizaDeLaTarde(SIN_REGRESO, { modo: "agregar", tipo: "retorno_almuerzo", hora: "11:00" }, F)).toBeNull();
    expect(quizaDeLaTarde(SIN_REGRESO, { modo: "agregar", tipo: "retorno_almuerzo", hora: null }, F)).toBeNull();
  });
});
