// Con qué se abre el editor de turnos en un día libre, y qué hora a medias no deja guardar (2026-12-28).
import { describe, expect, it } from "vitest";
import { problemaDeHoras, type HoraEscrita } from "@/lib/admin/hora-de-marca";
import { almuerzaConEseTurno, turnoHabitual, type DiaConTurno } from "@/lib/admin/turno-habitual";

const dia = (fecha: string, entrada: string, salida: string, refrigerioMin = 0): DiaConTurno => ({ fecha, entrada, salida, refrigerioMin });
// Lunes 4 libre. Dos mañanas, dos tardes y un sábado largo con almuerzo.
const SEMANA = [
  dia("2027-01-05", "07:45", "14:15"), dia("2027-01-06", "14:00", "20:45"), dia("2027-01-07", "14:00", "20:45"),
  dia("2027-01-08", "07:45", "14:15"), dia("2027-01-09", "07:45", "16:30", 60),
];

describe("turnoHabitual", () => {
  it("propone el turno que más se repite", () => {
    expect(turnoHabitual([...SEMANA, dia("2027-01-10", "14:00", "20:45")], "2027-01-04")).toEqual({ entrada: "14:00", salida: "20:45" });
  });
  it("en un empate, el del día más cercano, sin depender del orden de la lista", () => {
    expect(turnoHabitual(SEMANA, "2027-01-04")).toEqual({ entrada: "07:45", salida: "14:15" });
    expect(turnoHabitual([...SEMANA].reverse(), "2027-01-04")).toEqual({ entrada: "07:45", salida: "14:15" });
  });
  it("si su horario base trabaja ese día y le pusieron descanso, las de ese día", () => {
    expect(turnoHabitual([dia("2027-01-04", "10:00", "18:30"), ...SEMANA], "2027-01-04")).toEqual({ entrada: "10:00", salida: "18:30" });
  });
  it("sin ningún día con turno no inventa horas", () => {
    expect(turnoHabitual([], "2027-01-04")).toBeNull();
  });
});

describe("almuerzaConEseTurno", () => {
  it("un turno de tres horas no hereda el almuerzo de sus días largos", () => {
    expect(almuerzaConEseTurno("15:30", "18:30", SEMANA)).toBe(false);
  });
  it("uno tan largo como su día con almuerzo sí lo lleva", () => {
    expect(almuerzaConEseTurno("07:45", "16:30", SEMANA)).toBe(true);
    expect(almuerzaConEseTurno("09:00", "20:45", SEMANA)).toBe(true);
    expect(almuerzaConEseTurno("07:45", "16:15", SEMANA)).toBe(false);
  });
  it("quien no almuerza ningún día, tampoco ese; y sin semana no opina", () => {
    expect(almuerzaConEseTurno("07:45", "20:45", SEMANA.slice(0, 4))).toBe(false);
    expect(almuerzaConEseTurno("07:45", "20:45", [])).toBeNull();
  });
});

describe("problemaDeHoras", () => {
  const VACIA: HoraEscrita = { valor: "", aMedias: false }, A_MEDIAS: HoraEscrita = { valor: "", aMedias: true };
  const hora = (valor: string): HoraEscrita => ({ valor, aMedias: false });

  it("el caso que lo originó: la entrada se ve «03:30 p.m.» y está a medias", () => {
    expect(problemaDeHoras({ entrada: A_MEDIAS, salida: A_MEDIAS, almuerzo: VACIA }, false)).toEqual({
      campo: "entrada", texto: "Escríbela completa aunque ya se vea: hora, minutos y a.\u00a0m. o p.\u00a0m.",
    });
  });
  it("una salida o un almuerzo a medias no se guardan como si no estuvieran", () => {
    expect(problemaDeHoras({ entrada: hora("15:30"), salida: A_MEDIAS, almuerzo: VACIA }, false)?.campo).toBe("salida");
    expect(problemaDeHoras({ entrada: hora("15:30"), salida: hora("18:30"), almuerzo: A_MEDIAS }, false)?.campo).toBe("almuerzo");
  });
  it("vacías a propósito, la salida solo hace falta para el horario base y el almuerzo nunca", () => {
    expect(problemaDeHoras({ entrada: hora("15:30"), salida: VACIA, almuerzo: VACIA }, false)).toBeNull();
    expect(problemaDeHoras({ entrada: hora("15:30"), salida: VACIA, almuerzo: VACIA }, true)?.campo).toBe("salida");
    expect(problemaDeHoras({ entrada: VACIA, salida: hora("18:30"), almuerzo: VACIA }, false)?.texto).toBe("Escribe la hora de entrada.");
  });
});
