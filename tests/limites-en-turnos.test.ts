import { describe, expect, it } from "vitest";
import { choqueAlRepetirse, choqueCon, limitesPorDia, resumenDeChoques, turnosEncima } from "@/lib/admin/limites-en-turnos";

// Un turno puesto encima de lo que alguien no puede (0656). Lo que importa: que no se calle uno de verdad, y que no invente ninguno.
const h = (hm: string) => { const [a, b] = hm.split(":").map(Number); return a * 60 + b; };
const T = (e: string, s: string) => ({ entrada: h(e), salida: h(s) });
const fila = (fecha: string, desde: string | null, hasta: string | null, estado = "no_puede", persona_id = "ana") => ({ persona_id, fecha, desde, hasta, estado });
// Los martes en la tarde tiene clases; el sábado no puede.
const L = limitesPorDia([fila("2027-01-05", "14:30:00", "24:00:00"), fila("2027-01-09", null, null), fila("2027-01-12", "14:30:00", "24:00:00")]);

describe("choqueCon", () => {
  it("dice qué no puede, con sus horas", () => {
    expect(choqueCon(L, "ana", "2027-01-05", T("14:00", "20:15"))).toBe("no puede desde las 14:30");
    expect(choqueCon(L, "ana", "2027-01-09", T("08:00", "14:15"))).toBe("no puede todo el día");
  });
  it("tocarse no es cruzarse; un cuarto de hora, sí", () => {
    expect(choqueCon(L, "ana", "2027-01-05", T("07:45", "14:30"))).toBeNull();
    expect(choqueCon(L, "ana", "2027-01-05", T("07:45", "14:45"))).toBe("no puede desde las 14:30");
  });
  it("ni otro día, ni otra persona, ni un descanso", () => {
    expect(choqueCon(L, "ana", "2027-01-06", T("14:00", "20:15"))).toBeNull();
    expect(choqueCon(L, "luz", "2027-01-05", T("14:00", "20:15"))).toBeNull();
    expect(choqueCon(L, "ana", "2027-01-09", null)).toBeNull();
  });
  it("dos límites el mismo día: dice los que pisa", () => {
    const dos = limitesPorDia([fila("2027-01-05", "08:00:00", "10:00:00"), fila("2027-01-05", "18:00:00", "20:00:00")]);
    expect(choqueCon(dos, "ana", "2027-01-05", T("09:00", "19:00"))).toBe("no puede de 08:00 a 10:00 ni de 18:00 a 20:00");
    expect(choqueCon(dos, "ana", "2027-01-05", T("09:00", "17:00"))).toBe("no puede de 08:00 a 10:00");
  });
  it("el horario fijo no es un límite, ni una preferencia guardada antes", () => {
    const otros = limitesPorDia([fila("2027-01-05", null, null, "horario_fijo"), fila("2027-01-05", null, null, "prefiere_no")]);
    expect(otros.size).toBe(0);
  });
});

describe("turnosEncima: los que ya están puestos", () => {
  it("en orden de fecha, y sin los que ya pasaron", () => {
    const puestos = [["2027-01-12", "14:00", "20:15"], ["2027-01-05", "14:00", "20:15"], ["2027-01-09", "08:00", "14:15"], ["2027-01-06", "14:00", "20:15"]]
      .map(([fecha, e, s]) => ({ personaId: "ana", fecha, turno: T(e, s) }));
    expect(turnosEncima(puestos, L, "2027-01-06").map((x) => `${x.fecha} ${x.limite}`)).toEqual(["2027-01-09 no puede todo el día", "2027-01-12 no puede desde las 14:30"]);
  });
});

describe("resumenDeChoques: un horario para varias fechas", () => {
  it("cuenta los días y junta los que dicen lo mismo; calla si no pisa nada", () => {
    const fechas = ["2027-01-05", "2027-01-09", "2027-01-12"];
    expect(resumenDeChoques(L, "ana", fechas, T("14:00", "20:15"))).toBe("Encima de un límite aprobado: 2 días en que no puede desde las 14:30 y un día en que no puede todo el día.");
    expect(resumenDeChoques(L, "ana", ["2027-01-05"], T("14:00", "20:15"), true)).toBe("Encima de un límite aprobado, en los próximos dos meses: un día en que no puede desde las 14:30.");
    expect(resumenDeChoques(L, "ana", ["2027-01-06"], T("14:00", "20:15"))).toBeNull();
  });
});

describe("choqueAlRepetirse: un horario que se repite cada semana", () => {
  it("lo de todas las semanas va sin fecha; lo de una sola vez, con ella", () => {
    expect(choqueAlRepetirse(L, "ana", "2027-01-01", 2, T("14:00", "20:15"))).toBe("no puede desde las 14:30");
    expect(choqueAlRepetirse(L, "ana", "2027-01-06", 2, T("14:00", "20:15"))).toBe("el 12 ene no puede desde las 14:30");
  });
  it("calla otro día, otra persona, un turno que no lo pisa o un límite que ya terminó", () => {
    expect(choqueAlRepetirse(L, "ana", "2027-01-01", 3, T("14:00", "20:15"))).toBeNull();
    expect(choqueAlRepetirse(L, "luz", "2027-01-01", 2, T("14:00", "20:15"))).toBeNull();
    expect(choqueAlRepetirse(L, "ana", "2027-01-01", 2, T("08:00", "14:15"))).toBeNull();
    expect(choqueAlRepetirse(L, "ana", "2027-01-13", 2, T("14:00", "20:15"))).toBeNull();
  });
});
