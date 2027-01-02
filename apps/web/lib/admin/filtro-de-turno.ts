// Filtrar Horarios por mañana, día largo o tarde (2026-12-28).
//
// PROMETE: quién hace un tipo de turno y cuántas lo hacen. La misma respuesta en Semana, en un día abierto, en el teléfono y en Horario base.
// ASUME:   los turnos que ya se están mirando: los siete días de una persona, o uno solo si se mira un día. null = no trabaja ese día.
// NO HACE: decidir de qué tipo es un turno (eso es `tipoDeTurno`), ni contar cobertura. Filtrar esconde filas; cuánta gente hay en piso a
//          una hora sigue siendo la de todo el equipo, porque una hora no se queda sin gente por mirar solo a las de la tarde.
//
// Quien hace mañana un día y tarde otro cuenta en los dos: en las tiendas se rota dentro de la misma semana.

import { tipoDeTurno, type TipoDeTurno } from "@/lib/turno-color";

export type TurnosDe = readonly ({ entrada: number; salida: number } | null)[];

/** ¿Hace ese tipo de turno al menos un día? Sin tipo elegido, todas pasan, también quien no trabaja. */
export const haceTurno = (turnos: TurnosDe, tipo: TipoDeTurno | null): boolean =>
  tipo === null || turnos.some((t) => t !== null && tipoDeTurno(t.entrada, t.salida) === tipo);

/** Cuántas personas hacen cada tipo de turno. */
export function cuantasHacen(equipo: readonly TurnosDe[]): Record<TipoDeTurno, number> {
  const cuantas = (tipo: TipoDeTurno) => equipo.filter((turnos) => haceTurno(turnos, tipo)).length;
  return { manana: cuantas("manana"), largo: cuantas("largo"), tarde: cuantas("tarde") };
}
