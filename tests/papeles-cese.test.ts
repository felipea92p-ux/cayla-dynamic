import { describe, expect, it } from "vitest";
import { faltaElCargoEnElPapel } from "../apps/web/lib/admin/papeles-cese";

// El certificado de trabajo dice «desempeñando el cargo de …». Sin cargo en la ficha salía «el cargo de —», sin que nada avisara.
describe("faltaElCargoEnElPapel", () => {
  it("frena el certificado cuando la ficha no tiene cargo", () => {
    expect(faltaElCargoEnElPapel("certificado", { cargo: null })).toBe(true);
    expect(faltaElCargoEnElPapel("certificado", { cargo: "" })).toBe(true);
    expect(faltaElCargoEnElPapel("certificado", { cargo: "   " })).toBe(true);
  });

  it("deja salir el certificado con cargo", () => {
    expect(faltaElCargoEnElPapel("certificado", { cargo: "Vendedora" })).toBe(false);
  });

  it("no frena los papeles que no imprimen el cargo", () => {
    expect(faltaElCargoEnElPapel("constancia", { cargo: null })).toBe(false);
    expect(faltaElCargoEnElPapel("liquidacion", { cargo: null })).toBe(false);
  });

  it("sin documento abierto o sin datos cargados no hay nada que frenar", () => {
    expect(faltaElCargoEnElPapel(null, { cargo: null })).toBe(false);
    expect(faltaElCargoEnElPapel("certificado", null)).toBe(false);
  });
});
