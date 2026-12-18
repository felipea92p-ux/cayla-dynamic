import { describe, expect, it } from "vitest";
import { cartaNoRenovacion, fechasDeRenovacion, textoBloqueo, tocaPreparar, type FilaRenovacion } from "../apps/web/lib/admin/renovaciones";

const fila: FilaRenovacion = {
  persona_id: "p", persona: "P", cargo: "Asesora de Tienda", sede_id: "s", sede: "S", vence: "2027-01-31",
  propuesta: true, propuesta_motivo: null, propuesta_por: null, decision: "renovar", meses: 6, bloqueo: null,
  borrador_id: null, borrador_liberado: null, borrador_firmado: null,
};

describe("renovaciones", () => {
  it("empieza al día siguiente y dura los meses pedidos", () => {
    expect(fechasDeRenovacion("2026-12-31", 6)).toEqual({ inicio: "2027-01-01", fin: "2027-06-30" });
  });

  it("recorta a fin de mes como la base", () => {
    expect(fechasDeRenovacion("2027-08-30", 6)).toEqual({ inicio: "2027-08-31", fin: "2028-02-28" });
  });

  it("prepara desde 30 días antes, no desde 31", () => {
    expect(tocaPreparar(fila, "2027-01-01")).toBe(true);
    expect(tocaPreparar(fila, "2026-12-31")).toBe(false);
  });

  it("no prepara lo bloqueado, lo ya preparado ni lo que no se renueva", () => {
    expect(tocaPreparar({ ...fila, bloqueo: "sin_causa" }, "2027-01-20")).toBe(false);
    expect(tocaPreparar({ ...fila, borrador_id: "c" }, "2027-01-20")).toBe(false);
    expect(tocaPreparar({ ...fila, decision: "no_renovar" }, "2027-01-20")).toBe(false);
  });

  it("dice por qué no, también con un código nuevo", () => {
    expect(textoBloqueo("sin_causa")).toContain("causa objetiva");
    // Quien firmó la jornada de 37 horas no se renueva sola con las 48 horas de siempre.
    expect(textoBloqueo("jornada_37")).toContain("37 horas");
    expect(textoBloqueo("otro")).toBe("No se puede preparar.");
    expect(textoBloqueo(null)).toBe("");
  });

  it("la carta escapa el nombre", () => {
    const h = cartaNoRenovacion({ nombre: "<b>x</b>", sede: "S", vence: "2027-01-31", hoy: "2027-01-10", firmante: "F", cargoFirmante: "G" });
    expect(h).not.toContain("<b>x</b>");
    expect(h).toContain("31 de enero de 2027");
  });
});
