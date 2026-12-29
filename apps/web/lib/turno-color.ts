// De qué color va un turno en Horarios (ADR 0010, 2026-12-26).
//
// PROMETE: una sola respuesta para todo el módulo. Un turno de 8:30 a 16:30 es verde en la tabla, en el día abierto, en la semana de una
//          persona y en su horario base.
// ASUME:   horas decimales (08:30 → 8.5) y una salida que puede cruzar la medianoche (22 → 6).
// NO HACE: decir si falta gente ni si la persona vino. Es un color de dato, no de estado.
//
// El corte lo pone el mediodía y no cuántas horas trabaja: quien entra a las 12:30 y sale a las 20:45 hace la tarde aunque sean ocho horas.
// «Día largo» es quien está en la mañana y sigue cuando ya empezó la tarde.

export type TipoDeTurno = "manana" | "largo" | "tarde";

/** Quien entra desde esta hora hace la tarde. */
const MEDIODIA = 12;
/** Quien entró en la mañana y sale hasta esta hora solo hizo la mañana. */
const FIN_DE_LA_MANANA = 15;

export function tipoDeTurno(entrada: number, salida: number): TipoDeTurno {
  if (entrada >= MEDIODIA) return "tarde";
  const cruzaMedianoche = salida <= entrada;
  return !cruzaMedianoche && salida <= FIN_DE_LA_MANANA ? "manana" : "largo";
}

export const NOMBRE_DEL_TURNO: Record<TipoDeTurno, string> = { manana: "Mañana", largo: "Día largo", tarde: "Tarde" };
export const TIPOS_DE_TURNO: readonly TipoDeTurno[] = ["manana", "largo", "tarde"];

/** Con las mismas horas que deciden: si el corte cambia, la explicación cambia con él. */
export const QUE_ES_CADA_TURNO =
  `Mañana: sale a las ${FIN_DE_LA_MANANA}:00 o antes. Día largo: entra en la mañana y sigue después de las ${FIN_DE_LA_MANANA}:00. Tarde: entra desde las ${MEDIODIA}:00.`;

/** El relleno y su letra. `tinta-fija` y no `tinta`: los rellenos de mañana y largo son claros en los dos temas. */
export const CLASE_DEL_TURNO: Record<TipoDeTurno, string> = {
  manana: "bg-turno-manana text-tinta-fija",
  largo: "bg-turno-largo text-tinta-fija",
  tarde: "bg-turno-tarde text-sobre-tarde",
};

/** Con un tipo elegido en el filtro, los turnos de los otros tipos pierden su color y conservan su hora. */
export const claseDelTurno = (tipo: TipoDeTurno, elegido: TipoDeTurno | null = null): string =>
  elegido === null || elegido === tipo ? CLASE_DEL_TURNO[tipo] : "bg-sand/40 text-taupe";
