// ============================================================================
// marcas-del-dia.ts — cuáles marcas son de ese día, y si se están viendo todas
// ============================================================================
// QUÉ PROMETE
//   · `repartir`: de las marcas de un día, cuáles son de SU jornada y cuáles son la salida de madrugada de la jornada anterior.
//     Manda `fecha_jornada` si la hay y, solo si no, el calendario: la regla de la 0240, la misma con la que
//     `fn_recalcular_jornada` cuenta las horas y con la que el terminal decide qué día está en curso.
//   · `faltanMarcasPorVer`: si hay marcas de ese día que quien mira no tiene en su lista. Solo se le pregunta por una líder de
//     equipo: administración y DO leen todas las sedes.
// POR QUÉ
//   · `fn_dia_incoherente` (0082) recorre las marcas por calendario. A quien cerró tienda a las 00:20 le marca como imposible el día
//     SIGUIENTE, que está bien (medido el 2026-12-29). Sin repartir, la pantalla ofrecería «corregir» una salida correcta.
//   · Una líder de equipo solo lee las marcas hechas en su sede (`marcajes_select_supervisor`). Si alguien de su equipo marcó la
//     entrada en otra tienda, ella vería «Falta la entrada» y podría agregar una segunda.
// ============================================================================
import { fechaLima } from "@cayla-dynamic/shared";

export const jornadaDe = (m: { timestamp_marca: string; fecha_jornada: string | null }): string => m.fecha_jornada ?? fechaLima(m.timestamp_marca);

export function repartir<M extends { timestamp_marca: string; fecha_jornada: string | null }>(marcas: readonly M[], fecha: string): { propias: M[]; deAyer: M[] } {
  return {
    propias: marcas.filter((m) => jornadaDe(m) === fecha),
    deAyer: marcas.filter((m) => jornadaDe(m) < fecha),
  };
}

export interface ExtremosDeJornada { entrada_ts: string | null; salida_final_ts: string | null }

/**
 * `activas`: las de esa jornada, sin las anuladas. Dos señales: la jornada usó una entrada o una salida que no está en la lista; o
 * hay marcas y no hay jornada, porque la jornada también se lee por sede y quedó en la otra (visto contra la base real: la primera
 * marca del día decide su sede).
 */
export function faltanMarcasPorVer(activas: readonly { timestamp_marca: string }[], jornada: ExtremosDeJornada | null | undefined): boolean {
  if (!jornada) return activas.length > 0;
  const vistas = new Set(activas.map((m) => Date.parse(m.timestamp_marca)));
  return [jornada.entrada_ts, jornada.salida_final_ts].some((ts) => ts !== null && !vistas.has(Date.parse(ts)));
}
