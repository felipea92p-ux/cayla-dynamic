import { describe, expect, it } from "vitest";
import { cuantasSeSuman, seSumaEl, seSumaTodaLaSemana, textoDeQuienesSeSuman } from "@/lib/admin/quienes-se-suman";
import type { Ventana } from "@/lib/admin/ventanas-horario";

// Los casos de Tienda TRU a fin de 2026: tres personas por honorarios pasan a planilla el 1 de enero.
const semana = (lunes: string) => Array.from({ length: 7 }, (_, i) => new Date(Date.parse(`${lunes}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
const DIC28 = semana("2026-12-28"), ENE4 = semana("2027-01-04");
const v = (id: string, x: Partial<Ventana> = {}): Ventana => ({
  persona_id: id, desde: null, hasta: null, entra_por: null, situacion: "sin_fecha", vence: null, puede_decidir: false, ...x,
});
const pase = v("pasa", { desde: "2027-01-01", entra_por: "pase" });

describe("quién no cuenta un día, y por qué", () => {
  it("quien pasa a planilla es de honorarios hasta la víspera", () => {
    expect(seSumaEl("rxh", pase, "2026-12-31")).toBe("honorarios");
    expect(seSumaEl("rxh", pase, "2027-01-01")).toBeNull();
  });
  it("y sigue siendo así cuando el pase ya se aplicó: esa semana no cambia de historia", () => {
    expect(seSumaEl("planilla", pase, "2026-12-31")).toBe("honorarios");
    expect(seSumaEl("planilla", pase, "2027-01-01")).toBeNull();
  });
  it("por honorarios sin pase, todos los días; en preselección, también", () => {
    expect(seSumaEl("rxh", undefined, "2027-06-01")).toBe("honorarios");
    expect(seSumaEl("prueba", v("p"), "2027-06-01")).toBe("preseleccion");
  });
  it("DEBE CONTAR: planilla, prácticas, quien ingresa más adelante y quien no tiene vínculo leído", () => {
    expect(seSumaEl("planilla", undefined, "2026-12-31")).toBeNull();
    expect(seSumaEl("practicante", v("p"), "2026-12-31")).toBeNull();
    expect(seSumaEl("planilla", v("p", { desde: "2027-01-04", entra_por: "ingreso" }), "2026-12-31")).toBeNull();
    expect(seSumaEl(null, undefined, "2026-12-31")).toBeNull();
  });
});

describe("la semana", () => {
  it("la fila lleva el ícono solo si es así todos los días", () => {
    expect(seSumaTodaLaSemana("rxh", undefined, DIC28)).toBe("honorarios");
    expect(seSumaTodaLaSemana("rxh", pase, DIC28)).toBeNull();
    expect(seSumaTodaLaSemana("rxh", pase, semana("2026-12-21"))).toBe("honorarios");
    expect(seSumaTodaLaSemana("planilla", undefined, DIC28)).toBeNull();
  });
  it("cuenta a cada persona una vez, y deja de contar a quien ya pasó", () => {
    const gente = [{ id: "pasa", vinculo: "rxh" }, { id: "rxh", vinculo: "rxh" }, { id: "nueva", vinculo: "prueba" }, { id: "fija", vinculo: "planilla" }];
    const ventanas = new Map([["pasa", pase]]);
    expect(cuantasSeSuman(gente, ventanas, DIC28)).toEqual({ honorarios: 2, preseleccion: 1 });
    expect(cuantasSeSuman(gente, ventanas, ENE4)).toEqual({ honorarios: 1, preseleccion: 1 });
  });
  it("el botón dice a quiénes, y no sale si no hay nadie", () => {
    expect(textoDeQuienesSeSuman({ honorarios: 3, preseleccion: 1 })).toBe("3 por honorarios y 1 en preselección");
    expect(textoDeQuienesSeSuman({ honorarios: 0, preseleccion: 2 })).toBe("2 en preselección");
    expect(textoDeQuienesSeSuman({ honorarios: 0, preseleccion: 0 })).toBe("");
  });
});
