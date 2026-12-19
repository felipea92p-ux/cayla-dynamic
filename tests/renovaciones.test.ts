import { describe, expect, it } from "vitest";
import { cartaNoRenovacion, fechasDeRenovacion, finDePlazo, plazoDe, PLAZOS_EN_MESES, sedesQuePidenCausa, situacionDeRenovacion, textoBloqueo, tocaPreparar, type FilaRenovacion } from "../apps/web/lib/admin/renovaciones";

const fila: FilaRenovacion = {
  persona_id: "p", persona: "P", cargo: "Asesora de Tienda", sede_id: "s", sede: "S", vence: "2027-01-31",
  propuesta: true, propuesta_motivo: null, propuesta_por: null, decision: "renovar", meses: 6, bloqueo: null,
  borrador_id: null, borrador_liberado: null, borrador_firmado: null,
};

describe("situacionDeRenovacion", () => {
  const s = (x: Partial<FilaRenovacion>) => situacionDeRenovacion({ ...fila, decision: null, ...x });

  it("sin decidir, o decidido sin contrato todavía, está pendiente", () => {
    expect(s({})).toBe("pendiente");
    expect(s({ bloqueo: "sin_causa" })).toBe("pendiente");
    expect(s({ decision: "renovar" })).toBe("pendiente");
    expect(s({ decision: "renovar", bloqueo: "sin_causa" })).toBe("pendiente");
  });
  it("el borrador sin liberar espera a DO; liberado, ya tiene su contrato", () => {
    expect(s({ decision: "renovar", borrador_id: "c", borrador_liberado: false })).toBe("pendiente");
    expect(s({ decision: "renovar", borrador_id: "c", borrador_liberado: true })).toBe("con_contrato");
  });
  it("un contrato nuevo hecho a mano cuenta, aunque nadie tocara «Renovar»", () => {
    expect(s({ bloqueo: "ya_hay_borrador" })).toBe("con_contrato");
  });
  it("«No continúa» manda sobre lo demás", () => {
    expect(s({ decision: "no_renovar", bloqueo: "ya_hay_borrador" })).toBe("no_continua");
  });
  it("la causa solo se pide en la sede donde queda alguien por renovar", () => {
    expect(sedesQuePidenCausa([
      { ...fila, sede_id: "a", sede: "A", decision: null, bloqueo: "ya_hay_borrador" },
      { ...fila, sede_id: "b", sede: "B", decision: "no_renovar" },
      { ...fila, sede_id: "c", sede: "C", decision: null, bloqueo: "sin_causa" },
      { ...fila, sede_id: "c", sede: "C", decision: null },
    ])).toEqual([["c", "C"]]);
  });
});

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

describe("plazo en meses", () => {
  it("6 meses desde el 1 de enero termina el 30 de junio, no en un 31 que no existe", () => {
    expect(finDePlazo("2027-01-01", 6)).toBe("2027-06-30");
    expect(finDePlazo("2027-01-01", 3)).toBe("2027-03-31");
  });

  it("si empieza a fin de mes recorta como Postgres, sin pasarse al mes siguiente", () => {
    expect(finDePlazo("2026-08-31", 6)).toBe("2027-02-27");
  });

  it("reconoce cuántos meses hay entre las dos fechas", () => {
    for (const m of PLAZOS_EN_MESES) expect(plazoDe("2027-01-01", finDePlazo("2027-01-01", m))).toBe(m);
  });

  it("una fecha que no es un plazo exacto, o vacía, no es ningún plazo", () => {
    expect(plazoDe("2027-01-01", "2027-06-29")).toBeNull();
    expect(plazoDe("2027-01-01", "")).toBeNull();
    expect(plazoDe("", "2027-06-30")).toBeNull();
  });
});
