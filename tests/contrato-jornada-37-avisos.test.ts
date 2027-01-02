// ============================================================================
// contrato-jornada-37-avisos.test.ts — los dos avisos del formulario de la
// variante «jornada de 37 horas»
// ============================================================================
// 1) RENOVACIÓN A MANO. Quien firmó la jornada de 37 horas no se renueva sola
//    (renovaciones.ts la salta), así que la prepara una persona. Si esa persona
//    no marca la casilla, el contrato sale NORMAL, con las 48 horas, y le quita
//    en silencio lo que firmó. El aviso lo dice antes de generar; la casilla NO
//    se marca sola (la decisión de qué se firma es de quien prepara el papel).
// 2) AVISO DE FICHA. El contrato dice que no se pagan movilidad, educación ni
//    bono de cumpleaños; la planilla sigue pagando los tres hasta que alguien
//    los apague en la ficha, y eso se hace DESPUÉS de la firma. Apagarlos antes
//    le quitaría plata a una persona que todavía no firmó la renuncia.
// ============================================================================
import { describe, expect, it } from "vitest";
import {
  AVISO_FICHA_37,
  ETIQUETA_CASILLA_JORNADA_37,
  avisoRenovacionA37,
} from "../apps/web/lib/admin/jornada-37-avisos";

describe("etiqueta de la casilla", () => {
  it("es la que ve quien prepara el contrato", () => {
    expect(ETIQUETA_CASILLA_JORNADA_37).toBe("Jornada de 37 horas, con remuneración fija y sin movilidad ni educación");
  });
});

describe("avisoRenovacionA37 — el contrato anterior era de 37 horas", () => {
  const base = { tipo: "renovacion", anteriorEra37: true, marcadaAhora: false };

  it("renovación, anterior de 37 horas y casilla sin marcar: avisa", () => {
    const aviso = avisoRenovacionA37(base);
    expect(aviso).not.toBeNull();
    expect(aviso).toContain("Su contrato anterior era de 37 horas");
    expect(aviso).toContain(ETIQUETA_CASILLA_JORNADA_37);
    expect(aviso).toContain("saldrá el contrato normal de 48 horas");
  });

  it("con la casilla ya marcada no avisa: ya hizo lo que el aviso pide", () => {
    expect(avisoRenovacionA37({ ...base, marcadaAhora: true })).toBeNull();
  });

  it("si el anterior no era de 37 horas no avisa", () => {
    expect(avisoRenovacionA37({ ...base, anteriorEra37: false })).toBeNull();
  });

  it("solo una renovación: un contrato nuevo, un adendum o un convenio no tienen «anterior» que mantener", () => {
    for (const tipo of ["nuevo", "adendum", "convenio_practicas", "indefinido"]) {
      expect(avisoRenovacionA37({ ...base, tipo }), tipo).toBeNull();
    }
  });
});

describe("AVISO_FICHA_37 — lo que la planilla sigue pagando", () => {
  const todo = `${AVISO_FICHA_37.titulo} ${AVISO_FICHA_37.texto}`;

  it("nombra los tres conceptos: movilidad, educación y bono de cumpleaños", () => {
    expect(todo).toMatch(/movilidad/i);
    expect(todo).toMatch(/educaci[oó]n/i);
    expect(todo).toMatch(/cumplea[ñn]os/i);
  });

  it("dice que se apagan en la ficha DESPUÉS de que firme, no antes", () => {
    expect(AVISO_FICHA_37.texto).toMatch(/despu[eé]s de que firme/);
    expect(AVISO_FICHA_37.texto).toMatch(/no antes/);
    expect(AVISO_FICHA_37.texto).toMatch(/ficha/);
  });

  it("dice que este contrato no cambia la ficha y que la planilla sigue pagando", () => {
    expect(AVISO_FICHA_37.texto).toMatch(/planilla/i);
    expect(AVISO_FICHA_37.texto).toMatch(/no cambia la ficha/);
  });

  it("sin montos y con el vocabulario de la casa", () => {
    expect(todo).not.toMatch(/S\/|\d{2,}/);
    expect(todo).not.toMatch(/empleado|jefe|supervisor|sucursal|RRHH/i);
  });
});
