import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  armarEquipo, DESFASES, diaDelEquipo, diaInicial, diasConCambio, etiquetaDeSemana, porQueNoSeCambia, rangoDeSemana, SEMANAS_ADELANTE,
  type FilaDelEquipo,
} from "@/lib/equipo-semana";
import { DIAS_ADELANTE } from "@/lib/pedidos-turno";

const fila = (persona_id: string, fecha: string, que: Partial<FilaDelEquipo> & { h?: string } = {}): FilaDelEquipo => {
  const { h, ...resto } = que;
  const [entrada, salida] = h ? h.split("-") : [null, null];
  return {
    persona_id, nombres: persona_id, apellidos: "Lab", es_lider: false, soy_yo: false, fecha,
    estado: h ? "turno" : "descanso", entrada: entrada && `${entrada}:00`, salida: salida && `${salida}:00`, se_puede_cambiar: false, ...resto,
  };
};
const LUN = "2027-01-11", MAR = "2027-01-12";
const EQUIPO = armarEquipo([
  fila("Ana", LUN, { h: "08:30-14:30", soy_yo: true }), fila("Ana", MAR, { soy_yo: true }),
  fila("Luz", LUN, { h: "10:00-18:00", es_lider: true }), fila("Luz", MAR, { h: "08:00-16:00", es_lider: true }),
  fila("Eva", LUN, { h: "14:00-20:00", se_puede_cambiar: true }), fila("Eva", MAR, { estado: "vacaciones" }),
  fila("Mía Sol", LUN), fila("Mía Sol", MAR, { estado: "motivo_personal" }),
  fila("Zoe", LUN, { h: "08:30-14:30" }), fila("Zoe", MAR, { estado: "sin_horario" }),
]);

describe("qué semana se mira", () => {
  it("las tres de siempre por su nombre y las demás por sus fechas", () => {
    expect(DESFASES.map((d) => etiquetaDeSemana(d, "2026-12-28")))
      .toEqual(["Anterior", "Esta semana", "Próxima", "11 al 17 ene", "18 al 24 ene", "25 al 31 ene"]);
  });
  it("dice los dos meses solo si cambia", () => {
    expect(rangoDeSemana("2027-02-22")).toBe("22 al 28 feb");
    expect(rangoDeSemana("2026-12-28")).toBe("28 dic al 3 ene");
  });
  it("llega hasta donde la base deja mirar, y se pide hasta donde deja pedir", () => {
    const sql = readFileSync(`supabase/migrations/${readdirSync("supabase/migrations").find((f) => f.startsWith("0662_"))}`, "utf8");
    expect(sql).toContain(`p_lunes > v_este + ${7 * SEMANAS_ADELANTE} `);
    expect(sql).toContain(`between v_hoy and v_hoy + ${DIAS_ADELANTE}`);
    expect(Math.max(...DESFASES)).toBe(SEMANAS_ADELANTE);
  });
});

describe("la tabla del equipo", () => {
  it("una persona por fila, en el orden en que llegan, con su nombre corto y sin segundos", () => {
    expect(EQUIPO.map((p) => p.corto)).toEqual(["Ana L.", "Luz L.", "Eva L.", "Mía L.", "Zoe L."]);
    expect(EQUIPO[0].dias.get(LUN)).toMatchObject({ entrada: "08:30", salida: "14:30" });
  });
  it("marca los días en que puede pedir un cambio", () => {
    expect([...diasConCambio(EQUIPO)]).toEqual([LUN]);
  });
});

describe("el día elegido", () => {
  it("quién trabaja, por hora de entrada, sin contarse a ella", () => {
    const d = diaDelEquipo(EQUIPO, LUN);
    expect(d.trabajan.map((t) => t.persona.corto)).toEqual(["Zoe L.", "Luz L.", "Eva L."]);
    expect(d.yo?.entrada).toBe("08:30");
    expect(d.descansan.map((p) => p.corto)).toEqual(["Mía L."]);
  });
  it("quien falta sale con el motivo general, y quien no tiene horario no se inventa descansando", () => {
    const d = diaDelEquipo(EQUIPO, MAR);
    expect(d.noVienen.map((x) => `${x.persona.corto} ${x.porque}`)).toEqual(["Eva L. vacaciones", "Mía L. motivo personal"]);
    expect(d.descansan).toEqual([]);
    expect(d.trabajan.map((t) => t.persona.corto)).toEqual(["Luz L."]);
  });
  it("se abre en hoy; si la semana es otra, en el primer día con quién cambiar; si no, el lunes", () => {
    expect(diaInicial(EQUIPO, [LUN, MAR], MAR)).toBe(MAR);
    expect(diaInicial(EQUIPO, [MAR, LUN], "2027-01-01")).toBe(LUN);
    expect(diaInicial([], [LUN, MAR], "2027-01-01")).toBe(LUN);
  });
});

describe("por qué no se puede pedir un cambio ese día", () => {
  const porque = (fecha: string, hoy: string, equipo = EQUIPO) => porQueNoSeCambia(diaDelEquipo(equipo, fecha), fecha, hoy, DIAS_ADELANTE);
  const sinNadie = armarEquipo([fila("Ana", LUN, { h: "08:30-14:30", soy_yo: true }), fila("Zoe", LUN, { h: "10:00-18:00" })]);
  it("si hay con quién, no dice nada", () => expect(porque(LUN, "2027-01-04")).toBeNull());
  it("si ese día descansa", () => expect(porque(MAR, "2027-01-04")).toContain("no trabajas"));
  it("si ya pasó", () => expect(porque(LUN, "2027-01-13", sinNadie)).toContain("ya pasó"));
  it("si está a más de tres semanas", () => expect(porque(LUN, "2026-12-20", sinNadie)).toContain("tres semanas"));
  it("si nadie tiene un turno del mismo largo", () => expect(porque(LUN, "2027-01-04", sinNadie)).toContain("mismo largo"));
});
