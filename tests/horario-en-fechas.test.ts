// Lo que la ventana de Horarios dice antes de guardar un cambio «de aquí en adelante» o «entre fechas» (0650).
import { describe, expect, it } from "vitest";
import { diaYFecha, hastaPorDefecto, losDias, resumenDelPlan as resumenTalCual, type FilaDelPlan } from "@/lib/admin/horario-en-fechas";

/** Los espacios que no se parten son para la pantalla: aquí se comparan las palabras. */
const plano = (t: string) => t.replaceAll("\u00a0", " ").replaceAll("\u2060", "");
const resumenDelPlan = (...a: Parameters<typeof resumenTalCual>) => {
  const r = resumenTalCual(...a);
  return { ...r, hace: plano(r.hace), ademas: r.ademas.map(plano) };
};

const f = (dia: string, que: string, antes: string | null = null): FilaDelPlan => ({ dia, que, antes });
const LUNES = { dias: [1], desde: "2026-12-28", hasta: "2027-01-24", abierto: "2026-12-28" };

describe("las palabras", () => {
  it("nombra los días en el orden de la semana, con el domingo al final", () => {
    expect(losDias([1])).toBe("los lunes");
    expect(losDias([0, 6, 1])).toBe("los lunes, sábados y domingos");
    expect(plano(diaYFecha("2027-01-04"))).toBe("lun 4 ene");
    expect(plano(diaYFecha("2027-01-03"))).toBe("dom 3 ene");
  });
  it("el rango nace con cuatro semanas justas", () => {
    expect(hastaPorDefecto("2026-12-28")).toBe("2027-01-24");
  });
});

describe("de aquí en adelante", () => {
  it("una fecha o un rango de horas no se parte entre dos renglones", () => {
    expect(resumenTalCual([f("2027-01-04", "libera", "07:45–14:15")], { alcance: "adelante", ...LUNES }).ademas[0]).toContain("lun\u00a04\u00a0ene (07:45\u2060–\u206014:15)");
  });
  it("sin nada en medio, una sola frase", () => {
    expect(resumenDelPlan([f("2026-12-28", "horario"), f("2026-12-28", "libera", "07:45–14:15")], { alcance: "adelante", ...LUNES }))
      .toEqual({ hace: "Cambia su horario base de los lunes, desde el 28 dic.", ademas: [], nada: false, descansos: 0 });
  });
  it("EL DEFECTO: los días que ya tenían turno se nombran, con la hora que tenían", () => {
    const r = resumenDelPlan([
      f("2026-12-28", "horario"), f("2026-12-28", "libera", "07:45–14:15"),
      f("2027-01-04", "libera", "07:45–14:15"), f("2027-01-11", "cambia", "14:00–20:45"), f("2027-01-18", "igual", "10:00–18:00"),
    ], { alcance: "adelante", ...LUNES });
    expect(r.ademas).toEqual(["Ya estaban puestos y también cambian: lun 4 ene (07:45–14:15) y lun 11 ene (14:00–20:45)."]);
  });
  it("dice que el descanso se queda y que también cambia el horario ya cargado para después", () => {
    const r = resumenDelPlan([f("2026-12-28", "horario"), f("2027-01-04", "horario"), f("2027-01-11", "descanso", "descanso"), f("2027-01-18", "libera", "08:00–14:00")],
      { alcance: "adelante", ...LUNES });
    expect(r.ademas).toEqual([
      "Ya estaba puesto y también cambia: lun 18 ene (08:00–14:00).",
      "También cambia el horario que ya estaba listo para el 4 ene.",
      "Se queda su descanso: lun 11 ene.",
    ]);
  });
  it("«Hacer permanente» un descanso: esos días salen de su horario", () => {
    const r = resumenDelPlan([f("2026-12-28", "horario"), f("2026-12-28", "igual", "descanso"), f("2027-01-04", "libera", "07:45–14:15")], { alcance: "adelante", ...LUNES, descansa: true });
    expect(r.hace).toBe("Descansa los lunes, desde el 28 dic: ese día sale de su horario base.");
    expect(r.ademas).toEqual(["Ya estaba puesto y también cambia: lun 4 ene (07:45–14:15)."]);
    expect(resumenDelPlan([], { alcance: "adelante", ...LUNES, dias: [1, 2], descansa: true }).hace).toBe("Descansa los lunes y martes, desde el 28 dic: esos días salen de su horario base.");
  });
  it("si el día abierto queda fuera, lo dice", () => {
    const plan = [f("2026-12-28", "horario")];
    expect(resumenDelPlan(plan, { alcance: "adelante", ...LUNES, abierto: "2026-12-21" }).ademas).toEqual(["El lun 21 dic no cambia."]);
    expect(resumenDelPlan(plan, { alcance: "adelante", ...LUNES, dias: [2, 3] }).ademas).toEqual(["El lun 28 dic no cambia."]);
  });
});

describe("entre fechas", () => {
  it("cuenta y nombra los días, y dice qué pasa al terminar", () => {
    const r = resumenDelPlan([f("2026-12-28", "cambia"), f("2027-01-04", "cambia"), f("2027-01-11", "descanso"), f("2027-01-18", "feriado")], { alcance: "fechas", ...LUNES });
    expect(r.hace).toBe("Cambia 2 días: lun 28 dic y lun 4 ene. Después vuelve a su horario base.");
    expect(r.descansos).toBe(1);
    expect(r.ademas).toEqual(["Se queda su descanso: lun 11 ene.", "Feriado sin turno, se queda así: lun 18 ene."]);
  });
  it("pasadas seis fechas, cuenta las demás en vez de escribirlas", () => {
    const plan = Array.from({ length: 10 }, (_, i) => f(`2027-01-${String(4 + i).padStart(2, "0")}`, "cambia"));
    expect(resumenDelPlan(plan, { alcance: "fechas", ...LUNES }).hace)
      .toBe("Cambia 10 días: lun 4 ene, mar 5 ene, mié 6 ene, jue 7 ene, vie 8 ene y 5 más. Después vuelve a su horario base.");
  });
  it("si no cambia nada, no deja guardar y dice por qué", () => {
    expect(resumenDelPlan([f("2026-12-28", "igual")], { alcance: "fechas", ...LUNES })).toMatchObject({ hace: "Ya tiene esas horas en esos días.", nada: true });
    expect(resumenDelPlan([f("2027-01-11", "descanso")], { alcance: "fechas", ...LUNES, abierto: "2027-01-04" })).toMatchObject({ hace: "Ningún día cambiaría.", nada: true });
  });
  it("el día abierto, si cae después del final, no cambia", () => {
    expect(resumenDelPlan([f("2026-12-28", "cambia")], { alcance: "fechas", ...LUNES, hasta: "2027-01-03", abierto: "2027-01-04" }).ademas).toEqual(["El lun 4 ene no cambia."]);
  });
});
