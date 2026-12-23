// ============================================================================
// mi-pago-en-vivo.test.ts — «Cómo va tu pago» se calcula una vez por visita
// ============================================================================
// `fn_planilla_calcular_persona` corre el motor de planilla (527 ms de media en
// la base, medido el 2026-12-22). «Lo mío» la pedía al abrir, otra vez cada vez
// que la persona volvía al Resumen, y otra más en «Tus últimos periodos».
//
// Lo que se defiende:
// 1. DOS PIEZAS, UN CÁLCULO, mientras el anterior tenga menos de un minuto.
// 2. PASADO EL MINUTO SE CALCULA DE NUEVO: la cifra dice «en vivo».
// 3. UN FALLO NO SE GUARDA, y vuelve como `error`, igual que la consulta directa.
// 4. CADA VISITA EMPIEZA DE CERO: no es una memoria del módulo. Quien salió a
//    firmar su bono y volvió no puede encontrarse la cifra de antes.
// ============================================================================
import { describe, expect, it, vi } from "vitest";
import type { ClienteCayla } from "@cayla-dynamic/database";
import { crearPagoEnVivo, VIGENCIA_MI_PAGO_MS } from "@/lib/mi-pago-en-vivo";

const ANA = "11111111-1111-1111-1111-111111111111";
const DICIEMBRE = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const NOVIEMBRE = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

/** Un cliente de mentira: cada cálculo queda pendiente hasta que la prueba lo contesta. */
function base() {
  const pendientes: { args: unknown; contestar: (r: { data: unknown; error: { message: string } | null }) => void }[] = [];
  const rpc = vi.fn((_nombre: string, args: unknown) =>
    new Promise<{ data: unknown; error: { message: string } | null }>((contestar) => { pendientes.push({ args, contestar }); }));
  let t = 1_000_000;
  return {
    supabase: { rpc } as unknown as ClienteCayla,
    rpc, pendientes,
    ahora: () => t,
    avanzar: (ms: number) => { t += ms; },
  };
}

describe("crearPagoEnVivo", () => {
  it("llama a fn_planilla_calcular_persona con la persona y el periodo, y devuelve lo que contesta", async () => {
    const b = base();
    const pago = crearPagoEnVivo(b.supabase, b.ahora);
    const r = pago.calcular(ANA, DICIEMBRE);
    expect(b.rpc).toHaveBeenCalledWith("fn_planilla_calcular_persona", { p_persona_id: ANA, p_periodo_id: DICIEMBRE });
    b.pendientes[0].contestar({ data: { total: 1300, horas_mes: 148 }, error: null });
    expect(await r).toEqual({ data: { total: 1300, horas_mes: 148 }, error: null });
  });

  it("la tarjeta y «Tus últimos periodos» comparten el cálculo: una sola llamada", async () => {
    const b = base();
    const pago = crearPagoEnVivo(b.supabase, b.ahora);
    const tarjeta = pago.calcular(ANA, DICIEMBRE);
    b.pendientes[0].contestar({ data: { total: 1300 }, error: null });
    await tarjeta;

    b.avanzar(20_000); // va a Historial veinte segundos después
    expect(await pago.calcular(ANA, DICIEMBRE)).toEqual({ data: { total: 1300 }, error: null });
    expect(b.rpc).toHaveBeenCalledTimes(1);
  });

  it("dos que piden a la vez, antes de que vuelva el primero, también comparten", async () => {
    const b = base();
    const pago = crearPagoEnVivo(b.supabase, b.ahora);
    const a = pago.calcular(ANA, DICIEMBRE);
    const c = pago.calcular(ANA, DICIEMBRE);
    expect(b.rpc).toHaveBeenCalledTimes(1);
    b.pendientes[0].contestar({ data: { total: 1300 }, error: null });
    expect(await a).toEqual(await c);
  });

  it("pasado el minuto se calcula de nuevo: la cifra dice «en vivo»", async () => {
    const b = base();
    const pago = crearPagoEnVivo(b.supabase, b.ahora);
    const primera = pago.calcular(ANA, DICIEMBRE);
    b.pendientes[0].contestar({ data: { total: 1300 }, error: null });
    await primera;

    b.avanzar(VIGENCIA_MI_PAGO_MS - 1);
    await pago.calcular(ANA, DICIEMBRE);
    expect(b.rpc).toHaveBeenCalledTimes(1);

    b.avanzar(2); // … y marcó su salida mientras tanto
    const segunda = pago.calcular(ANA, DICIEMBRE);
    expect(b.rpc).toHaveBeenCalledTimes(2);
    b.pendientes[1].contestar({ data: { total: 1352 }, error: null });
    expect(await segunda).toEqual({ data: { total: 1352 }, error: null });
  });

  it("la vigencia es un minuto: la misma de un contador del menú", () => {
    expect(VIGENCIA_MI_PAGO_MS).toBe(60_000);
  });

  it("otro periodo es otro cálculo", async () => {
    const b = base();
    const pago = crearPagoEnVivo(b.supabase, b.ahora);
    const dic = pago.calcular(ANA, DICIEMBRE);
    const nov = pago.calcular(ANA, NOVIEMBRE);
    expect(b.rpc).toHaveBeenCalledTimes(2);
    b.pendientes[0].contestar({ data: { horas_mes: 148 }, error: null });
    b.pendientes[1].contestar({ data: { horas_mes: 160 }, error: null });
    expect((await dic).data).toEqual({ horas_mes: 148 });
    expect((await nov).data).toEqual({ horas_mes: 160 });
  });

  it("un fallo vuelve como `error`, nunca como excepción, y NO se guarda: el siguiente vuelve a intentar", async () => {
    const b = base();
    const pago = crearPagoEnVivo(b.supabase, b.ahora);
    const falla = pago.calcular(ANA, DICIEMBRE);
    b.pendientes[0].contestar({ data: null, error: { message: "canceling statement due to statement timeout" } });
    expect(await falla).toEqual({ data: null, error: { message: "canceling statement due to statement timeout" } });

    b.avanzar(1_000);
    const otra = pago.calcular(ANA, DICIEMBRE);
    expect(b.rpc).toHaveBeenCalledTimes(2);
    b.pendientes[1].contestar({ data: { total: 1300 }, error: null });
    expect(await otra).toEqual({ data: { total: 1300 }, error: null });
  });

  it("si la red revienta también es un `error`", async () => {
    const supabase = { rpc: () => Promise.reject(new Error("Load failed")) } as unknown as ClienteCayla;
    expect(await crearPagoEnVivo(supabase).calcular(ANA, DICIEMBRE)).toEqual({ data: null, error: { message: "Load failed" } });
  });

  it("sin datos (la base contesta null) se devuelve null, y eso sí es una respuesta", async () => {
    const b = base();
    const pago = crearPagoEnVivo(b.supabase, b.ahora);
    const r = pago.calcular(ANA, DICIEMBRE);
    b.pendientes[0].contestar({ data: null, error: null });
    expect(await r).toEqual({ data: null, error: null });
    await pago.calcular(ANA, DICIEMBRE);
    expect(b.rpc).toHaveBeenCalledTimes(1);
  });

  it("cada visita a «Lo mío» empieza de cero: otro calculador no hereda nada", async () => {
    const b = base();
    const visita1 = crearPagoEnVivo(b.supabase, b.ahora);
    const r1 = visita1.calcular(ANA, DICIEMBRE);
    b.pendientes[0].contestar({ data: { total: 1300 }, error: null });
    await r1;

    // Salió a firmar su bono de cumpleaños y volvió, todo dentro del mismo minuto.
    b.avanzar(15_000);
    const visita2 = crearPagoEnVivo(b.supabase, b.ahora);
    const r2 = visita2.calcular(ANA, DICIEMBRE);
    expect(b.rpc).toHaveBeenCalledTimes(2);
    b.pendientes[1].contestar({ data: { total: 1500 }, error: null });
    expect((await r2).data).toEqual({ total: 1500 });
  });
});
