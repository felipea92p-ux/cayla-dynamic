// ============================================================================
// lo-de-siempre.ts — qué días de una semana no siguen el horario que se repite (ADR 0010, punto 19)
// ============================================================================
// PROMETE: decir qué le tocaría ese día con su horario base, SOLO si lo que se ve es otra cosa. Con lo mismo, nada: un aviso en cada
//          casilla no avisa.
// ASUME:   la cascada de jornada-esperada.ts. Aquí se pregunta por el horario base de ese día, sin mirar su turno.
// NO HACE: decir si está bien o mal. Una campaña entera se arma distinto a propósito, y por eso la marca es neutra.
//
// Un feriado no se marca: su horario base ese día dice que trabaja, y nadie la espera (0650).
// ============================================================================
import { aMinutos } from "./sugerencia-entrada";
import { mismoTurno } from "./edicion-semana";
import { esperadoDelDia, horarioVigente, type HorarioTramo } from "./jornada-esperada";
import type { Turno } from "./sugerencia-turnos";
import { horaCorta } from "./vista-horarios";

const enPalabras = (t: Turno | null) => (t ? `${horaCorta(t.entrada / 60)}–${horaCorta(t.salida / 60)}` : "descanso");

/** `seVe` = lo que dice la casilla, con lo que está sin guardar puesto. */
export function loDeSiempre(a: { fecha: string; seVe: Turno | null; tramos: readonly HorarioTramo[]; esFeriado: boolean }): string | undefined {
  const tramo = horarioVigente([...a.tramos], a.fecha);
  if (!tramo || a.esFeriado) return undefined; // sin horario base no hay «siempre» con qué comparar
  const base = esperadoDelDia(a.fecha, null, tramo);
  if (base?.entrada && !base.salida) return undefined; // un horario viejo sin hora de salida: no se sabe si es distinto
  const suyo = base?.entrada && base.salida ? { entrada: aMinutos(base.entrada), salida: aMinutos(base.salida) } : null;
  return mismoTurno(a.seVe, suyo) ? undefined : enPalabras(suyo);
}
