// A qué día pertenece cada marca, y cuándo quien mira no las ve todas. Los dos casos salieron de probar contra la base real.
import { describe, expect, it } from "vitest";
import { faltanMarcasPorVer, repartir } from "@/lib/admin/marcas-del-dia";

const m = (iso: string, fecha_jornada: string | null = null) => ({ timestamp_marca: iso, fecha_jornada });

describe("repartir", () => {
  const madrugada = m("2026-12-27T00:20:00-05:00", "2026-12-26");
  const entrada27 = m("2026-12-27T14:10:00-05:00");
  it("la salida de las 00:20 es del día anterior, y no ensucia el siguiente", () => {
    expect(repartir([madrugada, entrada27], "2026-12-27")).toEqual({ propias: [entrada27], deAyer: [madrugada] });
    expect(repartir([m("2026-12-26T14:15:00-05:00"), madrugada], "2026-12-26").propias).toHaveLength(2);
  });
});

describe("faltanMarcasPorVer", () => {
  const vistas = [m("2026-12-28T18:00:00-05:00"), m("2026-12-28T22:15:00-05:00")];
  it("la jornada tiene una entrada que quien mira no ve: marcó en otra sede", () => {
    expect(faltanMarcasPorVer(vistas, { entrada_ts: "2026-12-28T19:15:00+00:00", salida_final_ts: "2026-12-29T03:15:00+00:00" })).toBe(true);
  });
  it("hay marcas y no se ve la jornada: quedó en la sede de la primera marca", () => {
    expect(faltanMarcasPorVer(vistas, null)).toBe(true);
  });
  it("si se ven las dos, o no hay marcas, no falta nada por ver", () => {
    expect(faltanMarcasPorVer(vistas, { entrada_ts: null, salida_final_ts: "2026-12-29T03:15:00+00:00" })).toBe(false);
    expect(faltanMarcasPorVer([], null)).toBe(false);
  });
});
