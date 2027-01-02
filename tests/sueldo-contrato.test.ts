// ============================================================================
// sueldo-contrato.test.ts — qué sueldo dice un contrato según CUÁNDO rige
// ============================================================================
// El generador proponía el tramo abierto, sin mirar la fecha de inicio: un
// contrato de 2027 redactado en diciembre salía con el monto de 2026. La escala
// con fecha vive en la base (0635); los montos de acá son de prueba.
// ============================================================================
import { describe, expect, it } from "vitest";
import { sueldosDelContrato, type PasoEscala, type TramoSueldo } from "../apps/web/lib/admin/sueldo-contrato";

const ESCALA: PasoEscala[] = [
  { rango: "colibri", vigente_desde: "2027-01-01", monto: 1300, desde_sueldo: null },
  { rango: "practicante", vigente_desde: "2027-01-01", monto: 1300, desde_sueldo: 1230 },
];

const tramo = (monto: number, desde = "2025-01-01", hasta: string | null = null, rango = "colibri"): TramoSueldo => ({
  rango,
  salario_mensual_soles: monto,
  vigente_desde: desde,
  vigente_hasta: hasta,
});

const planilla = { practicante: false, enPlanilla: true, jornadaReducida: false };
const practicante = { practicante: true, enPlanilla: false, jornadaReducida: false };
const con = (tramos: TramoSueldo[], quien = planilla, inicio = "2027-01-01", fin: string | null = "2027-12-31") =>
  sueldosDelContrato(tramos, ESCALA, quien, inicio, fin);

describe("sueldosDelContrato", () => {
  it("un contrato que inicia en 2027 lleva el monto 2027 aunque se redacte antes", () => {
    expect(con([tramo(1230)])).toEqual({ alInicio: 1300, cambios: [] });
  });

  it("un contrato que cruza de año dice los dos montos", () => {
    expect(con([tramo(1230)], planilla, "2026-08-06", "2027-08-05")).toEqual({
      alInicio: 1230,
      cambios: [{ desde: "2027-01-01", monto: 1300 }],
    });
  });

  it("un indefinido también cruza de año", () => {
    expect(con([tramo(1230)], planilla, "2026-08-06", null)?.cambios).toEqual([{ desde: "2027-01-01", monto: 1300 }]);
  });

  it("un contrato que termina en 2026 no menciona 2027", () => {
    expect(con([tramo(1230)], planilla, "2026-07-01", "2026-12-31")).toEqual({ alInicio: 1230, cambios: [] });
  });

  it("la escala solo sube", () => {
    expect(con([tramo(1500)])?.alInicio).toBe(1500);
  });

  it("un rango sin paso en la escala no cambia", () => {
    expect(con([tramo(1360, "2025-01-01", null, "aurora")])?.alInicio).toBe(1360);
  });

  it("respeta un cambio de sueldo ya programado", () => {
    expect(con([tramo(1230, "2025-01-01", "2026-12-31"), tramo(1400, "2027-01-01")])?.alInicio).toBe(1400);
  });

  it("practicante: sube desde el umbral, no por debajo, ni con jornada reducida", () => {
    expect(con([tramo(1230)], practicante)?.alInicio).toBe(1300);
    expect(con([tramo(900)], practicante)?.alInicio).toBe(900);
    expect(con([tramo(1230)], { ...practicante, jornadaReducida: true })?.alInicio).toBe(1230);
  });

  it("quien no está en planilla ni es practicante no sigue la escala", () => {
    expect(con([tramo(1230)], { ...planilla, enPlanilla: false })?.alInicio).toBe(1230);
  });

  it("antes del primer tramo registrado usa el primero; sin tramos, nada", () => {
    expect(con([tramo(1230, "2026-03-01")], planilla, "2026-01-01", "2026-06-30")?.alInicio).toBe(1230);
    expect(con([])).toBeNull();
  });
});

describe("rango elegido en el contrato", () => {
  const escala: PasoEscala[] = [...ESCALA, { rango: "support", vigente_desde: "2027-01-01", monto: 1330, desde_sueldo: null }];
  const conRango = (inicio: string, fin: string) =>
    sueldosDelContrato([tramo(1230)], escala, { ...planilla, rangoElegido: "support" }, inicio, fin);

  it("quien pasa a Support en enero lleva el monto de Support", () => {
    expect(conRango("2027-01-01", "2027-12-31")).toEqual({ alInicio: 1330, cambios: [] });
  });

  it("antes de que rija la escala no cambia nada", () => {
    expect(conRango("2026-07-01", "2026-12-31")).toEqual({ alInicio: 1230, cambios: [] });
  });
});
