// El almuerzo planificado (0647, 0649): cuándo cuenta, cuándo se ignora, qué se guarda cuando alguien decide si almuerza, y que el
// mapa deje de contar en piso a quien almuerza.
import { describe, expect, it } from "vitest";
import { minutosSiAlmuerza, planParaGuardar, problemaDelAlmuerzo, tramoDelAlmuerzo } from "@/lib/admin/almuerzo-planificado";
import { esperadoDelDia, type HorarioTramo } from "@/lib/admin/jornada-esperada";
import { celdaConNombres, type TurnoConNombre } from "@/lib/admin/semana-con-nombres";

const TURNO = { desde: 7.75, hasta: 20.75 };

describe("tramoDelAlmuerzo", () => {
  it("junta la hora con los minutos de su horario", () => {
    expect(tramoDelAlmuerzo("13:00", 60, TURNO)).toEqual({ desde: 13, hasta: 14 });
    expect(tramoDelAlmuerzo("12:00:00", 75, TURNO)).toEqual({ desde: 12, hasta: 13.25 });
  });
  it("sin hora, sin refrigerio o fuera del turno, no hay almuerzo", () => {
    expect(tramoDelAlmuerzo(null, 60, TURNO)).toBeNull();
    expect(tramoDelAlmuerzo("13:00", 0, TURNO)).toBeNull();
    // Le cambiaron el turno a la tarde y el almuerzo quedó de antes: se ignora entero, no se recorta.
    expect(tramoDelAlmuerzo("13:30", 60, { desde: 14, hasta: 20.75 })).toBeNull();
    expect(tramoDelAlmuerzo("20:00", 60, TURNO)).toBeNull();
  });
  it("vale justo en los bordes", () => {
    expect(tramoDelAlmuerzo("07:45", 60, TURNO)).not.toBeNull();
    expect(tramoDelAlmuerzo("19:45", 60, TURNO)).not.toBeNull();
  });
});

describe("problemaDelAlmuerzo", () => {
  it("dice entre qué horas sirve", () => {
    expect(problemaDelAlmuerzo("13:00", 60, TURNO)).toBeNull();
    expect(problemaDelAlmuerzo("20:00", 60, TURNO)).toBe("Tiene que caer dentro de su turno: entre las 07:45 y las 19:45.");
    expect(problemaDelAlmuerzo("13:00", 0, TURNO)).toBe("Su horario de ese día no lleva refrigerio.");
    expect(problemaDelAlmuerzo("13:00", 60, { desde: 13, hasta: 13.5 })).toBe("Su turno es más corto que su refrigerio.");
  });
});

// Martes largo con 60 min, miércoles corto sin almuerzo, y un resumen de tramo que no manda.
const HORARIO: HorarioTramo = {
  persona_id: "p", vigente_desde: "2026-01-01", vigente_hasta: null, hora_entrada: null, hora_salida: null, dias_laborables: [2, 3],
  horario_por_dia: { "2": { e: "07:45", s: "16:30", r: 60 }, "3": { e: "07:45", s: "14:15", r: 0 } }, almuerzo_min_minutos: 0,
};
const MARTES = "2026-12-29", MIERCOLES = "2026-12-30";

describe("minutosSiAlmuerza", () => {
  it("lo de su horario; si ese día no lo lleva, lo de otros días; si ninguno, una hora", () => {
    expect(minutosSiAlmuerza(MARTES, HORARIO)).toBe(60);
    expect(minutosSiAlmuerza(MIERCOLES, { ...HORARIO, horario_por_dia: { ...HORARIO.horario_por_dia, "2": { e: "07:45", s: "16:30", r: 75 } } })).toBe(75);
    expect(minutosSiAlmuerza(MIERCOLES, { ...HORARIO, horario_por_dia: { "3": { e: "07:45", s: "14:15", r: 0 } } })).toBe(60);
    expect(minutosSiAlmuerza(MIERCOLES, null)).toBe(60);
  });
  it("un refrigerio de menos de 45 min en otro día no se propone: la base lo rechazaría", () => {
    expect(minutosSiAlmuerza(MIERCOLES, { ...HORARIO, horario_por_dia: { ...HORARIO.horario_por_dia, "2": { e: "07:45", s: "16:30", r: 6 } } })).toBe(60);
  });
});

describe("planParaGuardar", () => {
  it("si coincide con su horario, los minutos van en null: el día sigue al horario", () => {
    expect(planParaGuardar({ almuerza: true, hora: "12:30", minutos: 60, delHorario: 60 })).toEqual({ desde: "12:30", minutos: null });
    expect(planParaGuardar({ almuerza: false, hora: "", minutos: 0, delHorario: 0 })).toEqual({ desde: null, minutos: null });
  });
  it("apagado sobre un día con almuerzo guarda 0, y sin la hora que hubiera escrita", () => {
    expect(planParaGuardar({ almuerza: false, hora: "12:30", minutos: 60, delHorario: 60 })).toEqual({ desde: null, minutos: 0 });
  });
  it("encendido sobre un día sin almuerzo guarda cuánto, aunque no se sepa la hora", () => {
    expect(planParaGuardar({ almuerza: true, hora: "", minutos: 60, delHorario: 0 })).toEqual({ desde: null, minutos: 60 });
  });
});

describe("las horas que le tocan ese día", () => {
  const corto = { hora_entrada: "07:45:00", hora_salida: "14:15:00", es_descanso: false };
  it("un turno corrido se cuenta entero, no con el refrigerio del horario", () => {
    expect(esperadoDelDia(MARTES, corto, HORARIO).horas).toBe(5.5);
    expect(esperadoDelDia(MARTES, corto, HORARIO, 0)).toMatchObject({ horas: 6.5, refrigerioMin: 0 });
  });
  it("y al revés: almuerzo el día que su horario no lo lleva", () => {
    expect(esperadoDelDia(MIERCOLES, { ...corto, hora_salida: "16:30:00" }, HORARIO, 60)).toMatchObject({ horas: 7.75, refrigerioMin: 60 });
  });
  it("sin decisión, como siempre; y un descanso sigue siendo descanso", () => {
    expect(esperadoDelDia(MARTES, null, HORARIO, null).horas).toBe(7.75);
    expect(esperadoDelDia(MARTES, { ...corto, es_descanso: true }, HORARIO, 0)).toMatchObject({ trabaja: false, horas: 0 });
  });
});

describe("el mapa descuenta el almuerzo", () => {
  const p = (id: string, mas: Partial<TurnoConNombre> = {}): TurnoConNombre =>
    ({ id, nombre: id, entrada: 8, salida: 20, cuenta: true, lider: false, ...mas });
  const celda = (turnos: TurnoConNombre[], hora = 13, metaLideres = 0) => celdaConNombres({ turnos, hora, metaEn: () => 3, metaLideres });

  it("quien almuerza no está en piso; sin hora planificada, sigue contada", () => {
    const almuerza = { almuerzo: { desde: 13, hasta: 14 } };
    expect(celda([p("a"), p("b"), p("c", almuerza)]).enPiso).toBe(2);
    expect(celda([p("a"), p("b"), p("c")]).enPiso).toBe(3);
    expect(celda([p("a"), p("b"), p("c", almuerza)], 14).enPiso).toBe(3);
  });
  it("manda el peor momento: media hora de almuerzo baja la hora entera", () => {
    const c = celda([p("a"), p("b"), p("c", { almuerzo: { desde: 12.5, hasta: 13.5 } })]);
    expect(c.enPiso).toBe(2);
    expect(c.gente.find((g) => g.id === "c")).toMatchObject({ almuerzo: { desde: 13, hasta: 13.5 }, soloAlmuerzo: false });
  });
  it("con la única líder almorzando, la hora queda sin líder", () => {
    const c = celda([p("a"), p("l", { lider: true, almuerzo: { desde: 13, hasta: 14 } })], 13, 1);
    expect(c.sinLider).toBe(true);
    expect(c.gente[0]).toMatchObject({ id: "l", soloAlmuerzo: true });
  });
  it("almorzar no se resta dos veces si además estaba en almacén", () => {
    const c = celda([p("a"), p("b"), p("c", { almacen: [{ desde: 13, hasta: 15 }], almuerzo: { desde: 13, hasta: 14 } })]);
    expect(c.enPiso).toBe(2);
  });
});
