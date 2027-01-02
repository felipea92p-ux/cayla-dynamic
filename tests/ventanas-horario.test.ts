import { describe, expect, it } from "vitest";
import {
  cambioDelEquipo, diaCorto, estaEnLaSemana, fraseDeFechas, fueraDeSusFechas, lineaDeFechas, pendienteDeSuContrato, porDecidir,
  semanaCortada, textoDelCambio, type SituacionDeVentana, type Ventana,
} from "@/lib/admin/ventanas-horario";

// La 0653 decide las fechas; aquí se prueba lo que la pantalla hace con ellas. Los casos son los de Tienda TRU a fin de 2026:
// tres personas pasan de honorarios a planilla el 1 de enero y dos terminan el 31 de diciembre.

const LUNES = "2026-12-28";
const dias = (lunes: string) => Array.from({ length: 7 }, (_, i) => new Date(Date.parse(`${lunes}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
const v = (persona_id: string, x: Partial<Ventana> = {}): Ventana => ({
  persona_id, desde: null, hasta: null, entra_por: null, situacion: "sin_fecha", vence: null, puede_decidir: false, ...x,
});
const pasa = (id: string) => v(id, { desde: "2027-01-01", hasta: "2027-03-31", entra_por: "pase", situacion: "sin_firmar" });
const termina = (id: string) => v(id, { hasta: "2026-12-31", situacion: "no_continua", vence: "2026-12-31", puede_decidir: true });
const mapa = (...xs: Ventana[]) => new Map(xs.map((x) => [x.persona_id, x]));

describe("a quién se programa cada día", () => {
  it("quien pasa a planilla el 1 de enero no va antes, y va desde ese día", () => {
    expect(fueraDeSusFechas(pasa("a"), "2026-12-31")).toBe("antes");
    expect(fueraDeSusFechas(pasa("a"), "2027-01-01")).toBeNull();
  });
  it("quien termina el 31 trabaja ese día y desde el siguiente ya no va", () => {
    expect(fueraDeSusFechas(termina("a"), "2026-12-31")).toBeNull();
    expect(fueraDeSusFechas(termina("a"), "2027-01-01")).toBe("despues");
  });
  it("sin fila no hay límite: si la lectura falla nadie desaparece", () => {
    expect(fueraDeSusFechas(undefined, "2027-01-01")).toBeNull();
    expect(estaEnLaSemana(undefined, dias(LUNES))).toBe(true);
    expect(semanaCortada(undefined, dias(LUNES))).toBe(false);
  });
  it("las dos salen en la semana del cambio, con la semana cortada; en la siguiente queda solo quien entró", () => {
    for (const x of [pasa("a"), termina("b")]) {
      expect(estaEnLaSemana(x, dias(LUNES))).toBe(true);
      expect(semanaCortada(x, dias(LUNES))).toBe(true);
    }
    expect(estaEnLaSemana(pasa("a"), dias("2027-01-04"))).toBe(true);
    expect(semanaCortada(pasa("a"), dias("2027-01-04"))).toBe(false);
    expect(estaEnLaSemana(termina("b"), dias("2027-01-04"))).toBe(false);
    expect(estaEnLaSemana(pasa("a"), dias("2026-12-21"))).toBe(false);
  });
});

describe("de cuántas a cuántas pasa la sede", () => {
  const ids = ["fija", "sale1", "sale2", "entra1", "entra2", "entra3"];
  const ventanas = mapa(termina("sale1"), termina("sale2"), pasa("entra1"), pasa("entra2"), pasa("entra3"));
  it("cuenta a quien entra y a quien sale", () => {
    const c = cambioDelEquipo(ids, ventanas, LUNES);
    expect([c.antes, c.despues, c.entran.length, c.salen.length]).toEqual([3, 4, 3, 2]);
    expect(textoDelCambio(c)).toBe("Entran 3, salen 2: de 3 a 4");
  });
  it("la cuenta cuadra siempre: antes + entran − salen = después", () => {
    for (const lunes of ["2026-12-21", LUNES, "2027-01-04", "2027-03-29", "2027-04-05"]) {
      const c = cambioDelEquipo(ids, ventanas, lunes);
      // Quien entra el lunes siguiente o termina la víspera se anuncia en las dos semanas que toca, pero nunca descuadra la suya.
      expect(c.despues - c.antes).toBe(c.entran.length - c.salen.filter((s) => s.dia >= new Date(Date.parse(`${lunes}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)).length);
    }
  });
  it("quien termina un domingo se anuncia esa semana y la siguiente", () => {
    const domingo = mapa(v("a", { hasta: "2027-01-03", situacion: "no_continua" }));
    expect(textoDelCambio(cambioDelEquipo(["a", "b"], domingo, LUNES))).toBe("Sale 1: de 2 a 1");
    expect(textoDelCambio(cambioDelEquipo(["a", "b"], domingo, "2027-01-04"))).toBe("Sale 1: de 2 a 1");
    expect(textoDelCambio(cambioDelEquipo(["a", "b"], domingo, "2027-01-11"))).toBe("");
  });
  it("sin cambios no dice nada", () => {
    expect(textoDelCambio(cambioDelEquipo(["a"], new Map(), LUNES))).toBe("");
  });
});

describe("lo que se lee", () => {
  it("el año solo cuando hace falta", () => {
    expect(diaCorto("2027-06-30", LUNES)).toBe("30 jun");
    expect(diaCorto("2027-12-31", LUNES)).toBe("31 dic 2027");
    expect(diaCorto("2026-12-31", LUNES)).toBe("31 dic");
  });
  it("bajo el nombre: cuándo entra mientras no ha entrado, y después hasta cuándo", () => {
    expect(lineaDeFechas(pasa("a"), LUNES)).toBe("desde el 1 ene");
    expect(lineaDeFechas(pasa("a"), "2027-01-04")).toBe("hasta el 31 mar");
    expect(lineaDeFechas(v("a"), LUNES)).toBe("");
    expect(lineaDeFechas(undefined, LUNES)).toBe("");
  });
  it("la frase completa de cada situación", () => {
    expect(fraseDeFechas(pasa("a"), "2026-12-28")).toBe("Pasa a planilla el 1 ene. Contrato hasta el 31 mar, sin firmar todavía.");
    expect(fraseDeFechas(termina("a"), "2026-12-28")).toBe("No continúa: su último día es el 31 dic.");
    expect(fraseDeFechas(v("a", { hasta: "2027-01-31", situacion: "por_decidir" }), "2026-12-28")).toBe("Su contrato termina el 31 ene y falta decidir si sigue.");
    expect(fraseDeFechas(v("a", { situacion: "vencido" }), "2026-12-28")).toBe("Su contrato ya venció y sigue de alta.");
    expect(fraseDeFechas(v("a", { desde: "2027-01-04", entra_por: "ingreso" }), "2026-12-28")).toBe("Ingresa el 4 ene.");
    expect(fraseDeFechas(v("a", { desde: "2027-01-01", entra_por: "pase", situacion: "sin_contrato" }), "2026-12-28")).toBe("Pasa a planilla el 1 ene. Falta hacer su contrato de trabajo.");
    expect(fraseDeFechas(v("a"), "2026-12-28")).toBe("");
  });
  it("lo que la líder recibe no dice que alguien no continúa ni que falta una firma", () => {
    // La base le manda siempre «contrato» o «sin_fecha» (prueba 537).
    const deLider = v("a", { hasta: "2026-12-31", situacion: "contrato" });
    expect(fraseDeFechas(deLider, "2026-12-28")).toBe("Contrato hasta el 31 dic.");
    expect(pendienteDeSuContrato(deLider)).toBe("");
    expect(porDecidir(["a"], mapa(deLider))).toEqual([]);
  });
  it("pide decisión solo lo que vence sin decidir y lo que ya venció", () => {
    const todas: SituacionDeVentana[] = ["no_continua", "contrato", "sin_firmar", "renovar", "sin_fecha", "sin_contrato", "vencido", "por_decidir"];
    expect(porDecidir(todas, mapa(...todas.map((s) => v(s, { situacion: s }))))).toEqual(["vencido", "por_decidir"]);
  });
});
