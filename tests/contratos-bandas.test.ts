import { describe, expect, it } from "vitest";
import { bandaDe, continuidadDe, ORDEN_BANDAS, pideAtencion, racimoDeVencimientos, TEXTO_BANDA } from "../apps/web/lib/admin/contratos-bandas";

describe("bandaDe", () => {
  it("el art. 77 y el vencido son «ya pasó el plazo»", () => {
    expect(bandaDe({ estado: "desnaturalizado", fecha_fin_contrato: "2026-10-01" })).toBe("paso");
    expect(bandaDe({ estado: "vencido", fecha_fin_contrato: "2026-10-01" })).toBe("paso");
  });
  it("por vencer es «pronto»", () => expect(bandaDe({ estado: "por_vencer", fecha_fin_contrato: "2026-12-01" })).toBe("pronto"));
  it("sin firmar y falta la copia son «firma»", () => {
    expect(bandaDe({ estado: "sin_firmar", fecha_fin_contrato: null })).toBe("firma");
    expect(bandaDe({ estado: "tramite_pendiente", fecha_fin_contrato: null })).toBe("firma");
  });
  it("sin contrato y SIN fecha de fin pide atención; con fecha («en papel») es historia", () => {
    expect(bandaDe({ estado: "sin_contrato", fecha_fin_contrato: null })).toBe("sin_contrato");
    expect(bandaDe({ estado: "sin_contrato", fecha_fin_contrato: "2026-12-31" })).toBe("al_dia");
  });
  it("ok, sin vencimiento y un estado que no conoce caen en «al día»: lo seguro es no gritar", () => {
    expect(bandaDe({ estado: "ok", fecha_fin_contrato: "2027-06-30" })).toBe("al_dia");
    expect(bandaDe({ estado: "sin_vencimiento", fecha_fin_contrato: null })).toBe("al_dia");
    expect(bandaDe({ estado: "algo_nuevo", fecha_fin_contrato: null })).toBe("al_dia");
  });
});

describe("racimoDeVencimientos", () => {
  it("avisa cuando 3 o más vencen el mismo día", () => {
    expect(racimoDeVencimientos(["2026-12-31", "2026-12-31", "2026-12-31", "2026-11-20", null])).toEqual({ fecha: "2026-12-31", cuantos: 3 });
  });
  it("dos el mismo día no es un racimo", () => {
    expect(racimoDeVencimientos(["2026-12-31", "2026-12-31", "2026-11-20"])).toBeNull();
  });
  it("sin fechas, nada", () => expect(racimoDeVencimientos([null, null])).toBeNull());
});

describe("quien no continúa", () => {
  const fila = (estado: string, dias_restantes: number) => ({ estado, fecha_fin_contrato: "2026-12-31", dias_restantes, no_continua: true });

  it("con contrato firmado por vencer, sale de «Para atender» hasta su último día inclusive", () => {
    expect(bandaDe(fila("por_vencer", 14))).toBe("se_va");
    expect(bandaDe(fila("por_vencer", 0))).toBe("se_va");
    expect(pideAtencion("se_va")).toBe(false);
  });

  it("con el contrato en papel también se va, y sin ninguna fecha sigue pidiendo atención", () => {
    expect(bandaDe(fila("sin_contrato", 12))).toBe("se_va");
    expect(bandaDe({ ...fila("sin_contrato", 12), fecha_fin_contrato: null })).toBe("sin_contrato");
  });

  it("quien sigue no se mezcla con quien se va", () => {
    expect(bandaDe({ estado: "ok", fecha_fin_contrato: "2027-06-30", dias_restantes: 193 })).toBe("al_dia");
    expect(bandaDe({ ...fila("sin_contrato", 12), no_continua: false })).toBe("al_dia");
  });

  it("todas las bandas se dibujan en algún sitio", () => {
    expect([...ORDEN_BANDAS].sort()).toEqual(Object.keys(TEXTO_BANDA).sort());
  });

  it("si falta la firma o la copia, la marca no lo esconde", () => {
    expect(bandaDe(fila("sin_firmar", 14))).toBe("firma");
    expect(bandaDe(fila("tramite_pendiente", 14))).toBe("firma");
  });

  it("vuelve a pedir atención si la fecha pasó y sigue activa", () => {
    expect(bandaDe(fila("vencido", -1))).toBe("paso");
    expect(bandaDe(fila("desnaturalizado", -1))).toBe("paso");
    expect(bandaDe(fila("sin_firmar", -1))).toBe("firma");
    expect(bandaDe(fila("sin_contrato", -1))).toBe("paso");
  });
});

describe("continuidadDe (dashboard: qué falta decidir de lo que vence)", () => {
  const vence = "2026-12-31";
  const sinNada = { decisiones: new Map<string, "renovar" | "no_renovar">(), siguientes: [] as { persona_id: string; fecha_inicio: string }[] };
  const c = (dias: number) => ({ persona_id: "p1", fecha_fin_contrato: vence, dias_restantes: dias });

  it("sin decisión ni contrato que siga: falta decidir", () => {
    expect(continuidadDe(c(13), sinNada)).toBe("por_decidir");
  });
  it("«No continúa» guardado para ESA fecha: ya está decidido", () => {
    const decisiones = new Map([[`p1|${vence}`, "no_renovar" as const]]);
    expect(continuidadDe(c(13), { ...sinNada, decisiones })).toBe("no_continua");
  });
  it("una decisión de OTRA fecha de fin no vale (la decisión es por persona y vencimiento, 0633)", () => {
    const decisiones = new Map([["p1|2026-06-30", "no_renovar" as const]]);
    expect(continuidadDe(c(13), { ...sinNada, decisiones })).toBe("por_decidir");
  });
  it("un contrato vivo que empieza después del vencimiento: renueva", () => {
    expect(continuidadDe(c(13), { ...sinNada, siguientes: [{ persona_id: "p1", fecha_inicio: "2027-01-01" }] })).toBe("renueva");
  });
  it("«Renovar» decidido SIN contrato que siga no basta: sigue pendiente (borrador bloqueado o anulado)", () => {
    const decisiones = new Map([[`p1|${vence}`, "renovar" as const]]);
    expect(continuidadDe(c(13), { ...sinNada, decisiones })).toBe("por_decidir");
    expect(
      continuidadDe(c(13), { decisiones, siguientes: [{ persona_id: "p1", fecha_inicio: "2027-01-01" }] }),
    ).toBe("renueva");
  });
  it("un contrato que empezó ANTES del vencimiento es el que vence, no uno que sigue", () => {
    expect(continuidadDe(c(13), { ...sinNada, siguientes: [{ persona_id: "p1", fecha_inicio: "2026-07-01" }] })).toBe("por_decidir");
    expect(continuidadDe(c(13), { ...sinNada, siguientes: [{ persona_id: "otra", fecha_inicio: "2027-01-01" }] })).toBe("por_decidir");
  });
  it("pasada la fecha y todavía de alta, vuelve a gritar decida lo que se haya decidido (art. 77)", () => {
    const decisiones = new Map([[`p1|${vence}`, "no_renovar" as const]]);
    expect(continuidadDe(c(-1), { ...sinNada, decisiones })).toBe("por_decidir");
  });
  it("el día del vencimiento todavía cuenta lo decidido", () => {
    const decisiones = new Map([[`p1|${vence}`, "no_renovar" as const]]);
    expect(continuidadDe(c(0), { ...sinNada, decisiones })).toBe("no_continua");
  });
});
