// Lo que Horario base dice antes y después de guardar (2026-12-29).
import { describe, expect, it } from "vitest";
import {
  avisosDeLaSemana, baseEl, diaTipo, fechasQueCambian, SEMANA_TIPO, semanaDe, turnoDe, HORARIO_DE_PARTIDA, horarioParaEmpezar, horasDeLaSemana, queCambia, turnosQueQuedaronAtras, type PorDia, type TurnoPuesto,
} from "@/lib/admin/horario-base";
import { fijoDesde } from "@/lib/admin/ventanas-horario";
import type { HorarioTramo } from "@/lib/admin/jornada-esperada";

const semana = (dias: number[], e = "10:00", s = "20:00", r = 45): PorDia => Object.fromEntries(dias.map((d) => [d, { e, s, r }]));
const LV = [1, 2, 3, 4, 5];

describe("lo que dice un horario guardado", () => {
  const tramo = { horario_por_dia: null, dias_laborables: [1, 2], hora_entrada: "09:00:00", hora_salida: "18:00:00", almuerzo_min_minutos: 45 };
  it("un día que no dice su refrigerio lleva el del tramo, no una hora inventada", () => {
    expect(semanaDe({ ...tramo, almuerzo_min_minutos: 0, horario_por_dia: { 1: { e: "07:45", s: "14:15" }, 2: { e: "10:00", s: "20:00", r: 60 } } }))
      .toEqual({ 1: { e: "07:45", s: "14:15", r: 0 }, 2: { e: "10:00", s: "20:00", r: 60 } });
  });
  it("un día sin hora de entrada es descanso", () => {
    expect(semanaDe({ ...tramo, horario_por_dia: { 1: {}, 2: { e: "10:00", s: "20:00", r: 0 } } })).toEqual({ 2: { e: "10:00", s: "20:00", r: 0 } });
  });
  it("los horarios viejos, de una sola hora, se leen igual", () => {
    expect(semanaDe(tramo)).toEqual({ 1: { e: "09:00", s: "18:00", r: 45 }, 2: { e: "09:00", s: "18:00", r: 45 } });
  });
  it("en cada fecha rige su tramo, y antes del primero no hay ninguno", () => {
    const t = { ...tramo, persona_id: "ana" };
    const tramos = [{ ...t, vigente_desde: "2026-01-01", vigente_hasta: "2027-01-03" }, { ...t, dias_laborables: [3], vigente_desde: "2027-01-04", vigente_hasta: null }];
    expect(Object.keys(baseEl(tramos, "2027-01-03")!)).toEqual(["1", "2"]);
    expect(Object.keys(baseEl(tramos, "2027-01-04")!)).toEqual(["3"]);
    expect(baseEl(tramos, "2025-12-31")).toBeNull();
  });
  it("dice en qué fechas cambia el de alguien, y no cuenta el que se guardó igual", () => {
    const t = { ...tramo, hora_salida: "18:00:00" };
    const equipo = new Map([
      ["ana", [{ ...t, persona_id: "ana", vigente_desde: "2026-01-01", vigente_hasta: "2027-01-03" }, { ...t, persona_id: "ana", dias_laborables: [3], vigente_desde: "2027-01-04", vigente_hasta: null }]],
      ["eva", [{ ...t, persona_id: "eva", vigente_desde: "2026-01-01", vigente_hasta: "2027-01-03" }, { ...t, persona_id: "eva", vigente_desde: "2027-01-04", vigente_hasta: null }]],
      ["luz", [{ ...t, persona_id: "luz", vigente_desde: "2027-01-02", vigente_hasta: null }]],
    ]);
    expect(fechasQueCambian(equipo, "2026-12-29")).toEqual([{ desde: "2027-01-02", quienes: ["luz"] }, { desde: "2027-01-04", quienes: ["ana"] }]);
    expect(fechasQueCambian(equipo, "2027-01-04")).toEqual([]);
  });
  it("la semana sin fechas va de lunes a domingo", () => {
    expect(SEMANA_TIPO.map(diaTipo)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(turnoDe({ e: "07:45", s: "14:15", r: 0 })).toEqual({ entrada: 465, salida: 855 });
    expect(turnoDe(undefined)).toBeNull();
  });
});

describe("con qué horario se abre el formulario", () => {
  it("sin nada de dónde partir son 45 h con dos días libres, nunca las 54 de antes", () => {
    const { horario, deLaSede } = horarioParaEmpezar([], []);
    expect(horasDeLaSemana(horario)).toBe(45);
    expect(avisosDeLaSemana(horasDeLaSemana(horario), Object.keys(horario).length)).toEqual([]);
    expect(deLaSede).toBe(false);
  });
  it("si las elegidas tienen el mismo, parte de ese, aunque en la sede se repita otro", () => {
    const suyo = semana([2, 3, 4, 5, 6, 0], "14:00", "21:00", 0);
    expect(horarioParaEmpezar([suyo, { ...suyo }], [semana(LV), semana(LV), semana(LV)])).toEqual({ horario: suyo, deLaSede: false });
  });
  it("si no tienen, parte del que más se repite en su sede, y lo dice", () => {
    expect(horarioParaEmpezar([], [semana([1, 2]), semana(LV), semana(LV)])).toEqual({ horario: semana(LV), deLaSede: true });
  });
  it("el horario de una sola persona no es «el de la sede»", () => {
    expect(horarioParaEmpezar([], [semana([1, 2]), semana(LV)])).toEqual({ horario: HORARIO_DE_PARTIDA, deLaSede: false });
  });
  it("el refrigerio también distingue un horario de otro", () => {
    expect(horarioParaEmpezar([], [semana(LV, "10:00", "20:00", 45), semana(LV, "10:00", "20:00", 0)]).deLaSede).toBe(false);
  });
});

describe("lo que conviene mirar antes de guardar", () => {
  it("48 h justas no avisan; pasar de ahí, sí", () => {
    expect(avisosDeLaSemana(48, 6)).toEqual([]);
    expect(avisosDeLaSemana(48.25, 6)).toEqual(["Pasa de 48 h por semana, el máximo legal."]);
  });
  it("siete días de trabajo no dejan ninguno libre", () => {
    expect(avisosDeLaSemana(42, 7)).toEqual(["No le queda ningún día libre en la semana."]);
  });
});

describe("qué cambia el horario programado", () => {
  it("cambiar solo el día libre se ve, aunque las horas sean las mismas", () => {
    expect(queCambia(semana(LV), semana([2, 3, 4, 5, 6]))).toBe("lun libre, sáb 10:00–20:00");
  });
  it("varios días libres van en plural", () => {
    expect(queCambia(semana([1, 2, 3, 4, 5, 6, 0]), semana([1, 2, 3, 4, 5]))).toBe("sáb y dom libres (46.25 h por semana)");
  });
  it("si es el mismo horario, lo dice", () => {
    expect(queCambia(semana(LV), semana(LV))).toBe("igual que el de hoy");
  });
  it("los días seguidos se juntan, y si la semana suma otras horas también se dice", () => {
    expect(queCambia(semana(LV), semana(LV, "08:00", "16:00", 45))).toBe("lun a vie 8:00–16:00 (36.25 h por semana)");
  });
  it("un cambio solo de refrigerio no pasa por «igual»", () => {
    expect(queCambia(semana(LV), semana(LV, "10:00", "20:00", 0))).toBe("lun a vie sin refrigerio (50 h por semana)");
    expect(queCambia(semana([6, 0]), semana([6, 0], "10:00", "20:00", 60))).toBe("sáb y dom con 60 min de refrigerio (18 h por semana)");
  });
  it("si cambian las horas y el refrigerio, dice los dos", () => {
    expect(queCambia(semana([1]), semana([1], "14:00", "20:00", 0))).toBe("lun 14:00–20:00 sin refrigerio (6 h por semana)");
  });
  it("muchos cambios distintos se resumen en qué días", () => {
    const nuevo: PorDia = { 1: { e: "07:45", s: "14:15", r: 0 }, 2: { e: "14:00", s: "20:45", r: 0 }, 3: { e: "10:00", s: "18:00", r: 0 }, 5: { e: "09:00", s: "17:00", r: 0 } };
    expect(queCambia(semana([1, 2, 3, 4, 5]), nuevo)).toBe("cambia lun a vie (29.25 h por semana)");
  });
  it("sin horario hoy, dice el nuevo entero", () => {
    expect(queCambia(null, semana(LV))).toBe("lun a vie 10:00–20:00 (46.25 h por semana)");
  });
});

describe("los turnos que se quedaron con la hora de antes", () => {
  const tramo = (persona_id: string, porDia: PorDia, vigente_desde: string, vigente_hasta: string | null): HorarioTramo => ({
    persona_id, vigente_desde, vigente_hasta, hora_entrada: "10:00", hora_salida: "20:00", dias_laborables: Object.keys(porDia).map(Number),
    horario_por_dia: Object.fromEntries(Object.entries(porDia)), almuerzo_min_minutos: 0,
  });
  const turno = (persona_id: string, fecha: string, e: string | null, s: string | null): TurnoPuesto =>
    ({ persona_id, fecha, hora_entrada: e ? `${e}:00` : "00:00:00", hora_salida: s ? `${s}:00` : null, es_descanso: e === null });
  // Desde el lunes 4 de enero, Ana pasa de lunes a viernes 10–20 a martes a sábado 10–20. Eva no cambia.
  const tramos = [
    tramo("ana", semana(LV), "2026-01-01", "2027-01-03"), tramo("ana", semana([2, 3, 4, 5, 6]), "2027-01-04", null),
    tramo("eva", semana(LV), "2026-01-01", null),
  ];
  it("el turno que repite el horario viejo cuenta; el que también coincide con el nuevo, no", () => {
    const puestos = [
      turno("ana", "2027-01-04", "10:00", "20:00"), // lunes: ahora es libre
      turno("ana", "2027-01-05", "10:00", "20:00"), // martes: igual en los dos
      turno("ana", "2027-01-09", null, null),       // sábado: antes libre, ahora trabaja
      turno("ana", "2027-01-10", null, null),       // domingo: libre en los dos
    ];
    expect(turnosQueQuedaronAtras(puestos, tramos)).toEqual(new Map([["ana", ["2027-01-04", "2027-01-09"]]]));
  });
  it("lo que alguien escribió a propósito no se cuenta", () => {
    expect(turnosQueQuedaronAtras([turno("ana", "2027-01-04", "14:00", "18:00")], tramos).size).toBe(0);
  });
  it("cada persona se mira contra su propio horario", () => {
    expect(turnosQueQuedaronAtras([turno("eva", "2027-01-04", "10:00", "20:00"), turno("eva", "2027-01-09", null, null)], tramos).size).toBe(0);
  });
});

describe("«fijo desde», bajo cada nombre en «Siempre»", () => {
  it("con el día si es reciente, también al cruzar el año; si es de hace mucho, solo el mes", () => {
    expect(fijoDesde("2026-12-28", "2026-12-29")).toBe("fijo desde el 28 dic");
    expect(fijoDesde("2026-12-28", "2027-01-15")).toBe("fijo desde el 28 dic");
    expect(fijoDesde("2025-08-31", "2026-12-29")).toBe("fijo desde ago 2025");
  });
});
