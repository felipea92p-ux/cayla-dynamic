// El almuerzo planificado (0647): cuándo cuenta, cuándo se ignora, y que el mapa deje de contar en piso a quien almuerza.
import { describe, expect, it } from "vitest";
import { problemaDelAlmuerzo, tramoDelAlmuerzo } from "@/lib/admin/almuerzo-planificado";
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
