// Lo que la sección «Semana» de Horarios decide antes de dibujar.
import { describe, expect, it } from "vitest";
import { celdaConNombres, type TurnoConNombre } from "@/lib/admin/semana-con-nombres";
import { cuentaEnPalabras, enElEje, genteDeLaHora, horaCorta, iniciales, lugarInicial, notaDeLaHora, porAtender, puntos, vozDeLaCelda, yaPaso, type DiaVista } from "@/lib/admin/vista-horarios";

const p = (id: string, entrada: number, salida: number, mas: Partial<TurnoConNombre> = {}): TurnoConNombre =>
  ({ id, nombre: id, entrada, salida, cuenta: true, lider: false, ...mas });
const HORAS = [8, 9, 10, 11];
const dia = (iso: string, turnos: TurnoConNombre[], meta = 2, metaLideres = 0): DiaVista => ({
  iso, abr: "Lun", largo: "Lunes", num: iso.slice(8), hoy: false, turnos,
  celdas: HORAS.map((hora) => celdaConNombres({ turnos, hora, metaEn: () => meta, metaLideres })),
});
const DOS = [p("a", 8, 12), p("b", 8, 12)], UNA_Y_MEDIA = [p("a", 8, 12), p("b", 8, 10)];

describe("porAtender", () => {
  const dias = [dia("2026-12-14", UNA_Y_MEDIA), dia("2026-12-15", UNA_Y_MEDIA), dia("2026-12-16", DOS)];
  it("cuenta solo lo que todavía se puede arreglar", () => {
    expect(porAtender(dias, { iso: "2026-12-15", hora: 10.5 }).falta).toEqual([{ dia: 1, hora: 2 }, { dia: 1, hora: 3 }]);
    expect(porAtender(dias, { iso: "2026-12-15", hora: 11 }).falta).toEqual([{ dia: 1, hora: 3 }]);
    expect(porAtender(dias, { iso: "2026-12-20", hora: 0 }).falta).toEqual([]);
    expect(porAtender(dias, { iso: "2026-12-01", hora: 0 }).falta).toHaveLength(4);
  });
  it("sin líder va aparte: puede sobrar gente y no haber quien lidere", () => {
    const d = [dia("2026-12-16", [...DOS, p("c", 8, 12)], 2, 1)];
    expect(porAtender(d, { iso: "2026-12-01", hora: 0 })).toMatchObject({ falta: [], sinLider: [{ dia: 0, hora: 0 }, { dia: 0, hora: 1 }, { dia: 0, hora: 2 }, { dia: 0, hora: 3 }] });
  });
  it("una hora sin meta no falta ni sobra", () => {
    expect(porAtender([dia("2026-12-16", UNA_Y_MEDIA, 0)], { iso: "2026-12-01", hora: 0 }).falta).toEqual([]);
  });
});

describe("lugarInicial", () => {
  const dias = [dia("2026-12-14", UNA_Y_MEDIA), dia("2026-12-15", DOS)];
  it("la hora de ahora, si la sede está abierta", () => expect(lugarInicial(dias, { iso: "2026-12-15", hora: 9.2 })).toEqual({ dia: 1, hora: 1 }));
  it("cerrada o en otra semana, lo primero que falta", () => expect(lugarInicial(dias, { iso: "2026-12-01", hora: 9 })).toEqual({ dia: 0, hora: 2 }));
  it("si nada falta, la primera hora con gente", () => expect(lugarInicial([dia("x", []), dia("2026-12-15", DOS)], { iso: "2026-12-01", hora: 9 })).toEqual({ dia: 1, hora: 0 }));
  it("sin nadie en la semana, nada", () => expect(lugarInicial([dia("x", [])], { iso: "2026-12-01", hora: 9 })).toBeNull());
});

describe("quién está dónde", () => {
  const turnos = [p("a", 8, 12), p("al", 8, 12, { almuerzo: { desde: 9, hasta: 10 } }), p("bo", 8, 12, { almacen: [{ desde: 9, hasta: 11 }] }), p("me", 8, 12, { almuerzo: { desde: 9.5, hasta: 10.5 } }), p("ll", 9.5, 12)];
  const c = celdaConNombres({ turnos, hora: 9, metaEn: () => 2, metaLideres: 0 });
  it("cada quien en un solo lugar", () => {
    const g = genteDeLaHora(c);
    expect(g.almuerzo.map((x) => x.id)).toEqual(["al"]);
    expect(g.almacen.map((x) => x.id)).toEqual(["bo"]);
    expect(g.piso.map((x) => x.id).sort()).toEqual(["a", "ll", "me"]);
  });
  it("dice hasta cuándo o desde cuándo está quien no está toda la hora", () => {
    const nota = (id: string, cel = c) => notaDeLaHora(cel.gente.find((x) => x.id === id)!, cel.desde);
    expect(nota("a")).toBeNull();
    expect(nota("ll")).toBe("desde 9:30");
    expect(nota("me")).toBe("hasta 9:30");
    expect(nota("me", celdaConNombres({ turnos, hora: 10, metaEn: () => 2, metaLideres: 0 }))).toBe("desde 10:30");
  });
});

describe("lo que se lee y dónde se dibuja", () => {
  it("un punto por persona, vacío por cada una que falta", () => {
    expect(puntos(1, 3)).toEqual(["en_piso", "falta", "falta"]);
    expect(puntos(3, 2)).toEqual(["en_piso", "en_piso", "de_mas"]);
    expect(puntos(2, 0)).toEqual(["en_piso", "en_piso"]); // sin meta nadie sobra
    expect(puntos(0, 0)).toEqual([]);
  });
  it("las palabras de la cuenta", () => {
    const con = (n: number, meta: number) => cuentaEnPalabras(celdaConNombres({ turnos: Array.from({ length: n }, (_, i) => p(`${i}`, 8, 12)).concat(p("x", 8, 12, { cuenta: false, lider: true })), hora: 9, metaEn: () => meta, metaLideres: 0 }));
    expect([con(1, 2), con(1, 3), con(3, 2), con(2, 0)]).toEqual(["Falta 1", "Faltan 2", "3 de 2", "2 en piso"]);
  });
  it("la voz de una casilla dice lo mismo que su color", () => {
    const d = dia("2026-12-14", UNA_Y_MEDIA, 2, 1);
    expect(vozDeLaCelda(d, d.celdas[2])).toBe("Lunes 14, 10:00 a 11:00: 1 en piso, falta 1, sin líder en algún momento");
  });
  it("horas, eje e iniciales", () => {
    expect([horaCorta(7.75), horaCorta(13), horaCorta(24)]).toEqual(["7:45", "13:00", "0:00"]);
    expect(enElEje({ desde: 8, hasta: 12 }, 9, 11)).toEqual({ left: "25%", width: "50%" });
    expect(enElEje({ desde: 8, hasta: 12 }, 6, 20)).toEqual({ left: "0%", width: "100%" });
    expect([iniciales("Luz Q."), iniciales("Ana"), iniciales("ñusta huamán"), iniciales("")]).toEqual(["LQ", "An", "ÑH", "?"]);
    expect([yaPaso("2026-12-14", 9, { iso: "2026-12-14", hora: 9 }), yaPaso("2026-12-14", 10, { iso: "2026-12-14", hora: 9 })]).toEqual([true, false]);
  });
});
