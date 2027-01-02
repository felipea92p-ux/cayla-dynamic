// ============================================================================
// almuerzo-planificado.ts — si almuerza cada quien, a qué hora y cuánto, planificado por día (0647, 0649)
// ============================================================================
// PROMETE: juntar las dos mitades de un almuerzo —la hora, de
//          `almuerzos_planificados`, y cuánto dura, de su horario o de lo que se
//          decidió para ese día— en un tramo, y decir con palabras por qué una hora
//          no sirve.
// ASUME:   horas en decimal (13:00 → 13) y el turno ya resuelto por la cascada de
//          jornada-esperada.ts. Los minutos los da `refrigerioDelDia`.
// NO HACE: contar horas ni pago; lo que se MARCÓ de almuerzo está en almuerzo.ts, y
//          los dos no se mezclan. Pero los MINUTOS que salen de aquí sí cambian las
//          horas que le tocan ese día: `esperadoDelDia` los recibe, y en la base los
//          lee `fn_horas_programadas_dia` (0649).
//
// Un almuerzo que no cae ENTERO dentro del turno se ignora: pasa cuando cambian
// el turno después de planificarlo. Recortarlo diría que alguien almorzó diez
// minutos; ignorarlo la deja en piso, que es lo que se sabe.
// ============================================================================
import type { TramoDecimal } from "./almacen";
import { aDecimal, aHHMM } from "./almacen";
import { refrigerioDelDia, type HorarioTramo } from "./jornada-esperada";

const CASI = 1e-9;

/** Lo que `almuerzos_planificados` dice de un día. Sin fila, los dos en null. */
export interface PlanDeAlmuerzo {
  /** «13:00»; null = no se sabe a qué hora, o ese día no almuerza. */
  desde: string | null;
  /** null = lo dice su horario · 0 = ese día no almuerza · si no, cuánto almuerza ese día. */
  minutos: number | null;
}
export const SIN_PLAN: PlanDeAlmuerzo = { desde: null, minutos: null };

/** El mínimo que admite la base (0649), que es el de la ley: D.S. 007-2002-TR, art. 7. */
const MINIMO_LEGAL = 45;

/**
 * Cuánto dura su almuerzo si ese día almuerza. Lo que diga su horario; si ese día no lo lleva, lo que almuerza
 * otros días, y si no almuerza ninguno, una hora.
 */
export function minutosSiAlmuerza(fecha: string, horario: HorarioTramo | null): number {
  const deEseDia = refrigerioDelDia(fecha, horario);
  if (deEseDia > 0) return deEseDia;
  const otros = Object.values(horario?.horario_por_dia ?? {}).map((d) => d?.r ?? 0).filter((r) => r >= MINIMO_LEGAL);
  return otros.length > 0 ? Math.max(...otros) : 60;
}

/**
 * Lo que se guarda para un día. Los minutos van en null si coinciden con los de su horario: así, el día que cambie
 * el horario, ese día lo sigue.
 */
export function planParaGuardar(a: { almuerza: boolean; hora: string; minutos: number; delHorario: number }): PlanDeAlmuerzo {
  const minutos = a.almuerza ? a.minutos : 0;
  return { desde: a.almuerza && a.hora ? a.hora : null, minutos: minutos === a.delHorario ? null : minutos };
}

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
