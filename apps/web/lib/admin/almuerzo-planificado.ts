// ============================================================================
// almuerzo-planificado.ts — a qué hora almuerza cada quien, planificado por día (0647)
// ============================================================================
// PROMETE: juntar las dos mitades de un almuerzo —la hora, de
//          `almuerzos_planificados`, y cuánto dura, de su horario— en un tramo, y
//          decir con palabras por qué una hora no sirve.
// ASUME:   horas en decimal (13:00 → 13) y el turno ya resuelto por la cascada de
//          jornada-esperada.ts. Los minutos los da `refrigerioDelDia`.
// NO HACE: contar horas ni pago. Es un plan; lo que se MARCÓ de almuerzo está en
//          almuerzo.ts, y los dos no se mezclan.
//
// Un almuerzo que no cae ENTERO dentro del turno se ignora: pasa cuando cambian
// el turno después de planificarlo. Recortarlo diría que alguien almorzó diez
// minutos; ignorarlo la deja en piso, que es lo que se sabe.
// ============================================================================
import type { TramoDecimal } from "./almacen";
import { aDecimal, aHHMM } from "./almacen";

const CASI = 1e-9;

/** El tramo del almuerzo de un día, o null si no se sabe la hora, su horario no lleva refrigerio o no cae dentro del turno. */
export function tramoDelAlmuerzo(inicio: string | null | undefined, minutos: number, turno: TramoDecimal): TramoDecimal | null {
  if (!inicio || minutos <= 0) return null;
  const desde = aDecimal(inicio);
  const hasta = desde + minutos / 60;
  return desde >= turno.desde - CASI && hasta <= turno.hasta + CASI ? { desde, hasta } : null;
}

/** Por qué esa hora no sirve, dicho antes de guardar. null = sirve. */
export function problemaDelAlmuerzo(inicio: string, minutos: number, turno: TramoDecimal): string | null {
  if (minutos <= 0) return "Su horario de ese día no lleva refrigerio.";
  if (tramoDelAlmuerzo(inicio, minutos, turno)) return null;
  const ultima = turno.hasta - minutos / 60;
  return ultima < turno.desde
    ? "Su turno es más corto que su refrigerio."
    : `Tiene que caer dentro de su turno: entre las ${aHHMM(turno.desde)} y las ${aHHMM(ultima)}.`;
}
