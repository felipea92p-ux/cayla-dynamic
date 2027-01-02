// ============================================================================
// turno-habitual.ts — con qué horas se abre el editor en un día libre
// ============================================================================
// PROMETE: proponer, para un día en que la persona descansa, las horas que hace los
//          otros días de esa semana, y decir si con un turno así almuerza.
// ASUME:   que quien llama ya resolvió qué le toca cada día con la cascada de
//          jornada-esperada.ts. Aquí no se vuelve a escribir.
// NO HACE: guardar nada. Es lo que el editor muestra al abrir; se cambia y recién
//          entonces se guarda.
//
// POR QUÉ EXISTE (2026-12-28). El editor abría los días libres con las dos horas
// vacías. Safari pinta una hora vacía como «12:30 p.m.» en gris: Felipe escribió
// «03», vio «03:30 p.m.» y el campo siguió vacío. Con las horas ya puestas, cambiar
// una parte deja la hora completa. Comprobado en WebKit, el motor de Safari.
// ============================================================================
import { horasEntre } from "./jornada-esperada";

export interface DiaConTurno {
  fecha: string;
  /** «07:45» */
  entrada: string;
  salida: string;
  /** Minutos de almuerzo de ese día; 0 = no almuerza. */
  refrigerioMin: number;
}

/**
 * Las horas que se proponen para `fecha`. Si ese mismo día está en la lista —su horario base dice que trabaja y alguien le
 * puso descanso—, son esas. Si no, el turno que más se repite; en un empate, el del día más cercano. null = no hay de dónde.
 */
export function turnoHabitual(dias: readonly DiaConTurno[], fecha: string): Pick<DiaConTurno, "entrada" | "salida"> | null {
  const deEseDia = dias.find((d) => d.fecha === fecha);
  if (deEseDia) return { entrada: deEseDia.entrada, salida: deEseDia.salida };
  const lejos = (d: DiaConTurno) => Math.abs(Date.parse(d.fecha) - Date.parse(fecha));
  const veces = (d: DiaConTurno) => dias.filter((x) => x.entrada === d.entrada && x.salida === d.salida).length;
  const [mejor] = [...dias].sort((a, b) => veces(b) - veces(a) || lejos(a) - lejos(b) || a.fecha.localeCompare(b.fecha));
  return mejor ? { entrada: mejor.entrada, salida: mejor.salida } : null;
}

/**
 * ¿Con un turno así almuerza? Sí, si dura al menos lo que el más corto de sus días con almuerzo. Así, abrir en su día largo no le
 * paga la hora de almuerzo, y acortarlo a tres horas no le descuenta un almuerzo que no toma. null = no hay con qué compararlo.
 */
export function almuerzaConEseTurno(entrada: string, salida: string, dias: readonly DiaConTurno[]): boolean | null {
  if (dias.length === 0) return null;
  const conAlmuerzo = dias.filter((d) => d.refrigerioMin > 0).map((d) => horasEntre(d.entrada, d.salida, 0));
  return conAlmuerzo.length > 0 && horasEntre(entrada, salida, 0) >= Math.min(...conAlmuerzo);
}
