import { TZ_LIMA } from "@cayla-dynamic/shared";

/**
 * La hora que se escribe a mano en Correcciones, convertida al instante que
 * guarda la base.
 *
 * Promete: devuelve `fecha` + hora con el desfase de Lima, o `null` si la hora
 * no es una hora completa. Nunca arma un instante con un pedazo vacío.
 *
 * Por qué existe (2026-11-13): el campo «Hora» mostraba «03:00 p.m.» y la
 * pantalla mandó `2026-11-13T:00-05:00`. El navegador entrega `""` mientras la
 * hora está a medio escribir (falta un segmento: hora, minutos o a. m./p. m.),
 * y a veces no vuelve a avisar cuando se completa. Antes ese vacío viajaba
 * hasta Postgres y volvía como «invalid input syntax for type timestamp», un
 * mensaje que nadie en una sede puede leer. Ahora se frena acá, con palabras.
 *
 * El desfase -05:00 es fijo: Perú no tiene horario de verano (ver fecha-lima.ts).
 */

const HORA = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d(\.\d+)?)?$/;

/** «HH:MM» si `valor` es una hora completa (acepta segundos y los descarta). */
export function horaCompleta(valor: string | null | undefined): string | null {
  const m = HORA.exec((valor ?? "").trim());
  return m ? `${m[1]}:${m[2]}` : null;
}

/** Instante ISO en hora de Lima, o `null` si la hora no está completa. */
export function instanteDeMarca(fecha: string, hora: string | null | undefined): string | null {
  const hhmm = horaCompleta(hora);
  if (!hhmm || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  return `${fecha}T${hhmm}:00-05:00`;
}

/** «14:35», la hora de Lima de una marca: la misma forma que entiende un campo de hora. `en-GB` porque a medianoche da «00:05» y no «24:05». */
export function horaDeMarca(instante: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ_LIMA, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(instante));
}

export const AVISO_HORA_INCOMPLETA =
  "La hora no está completa. Escribe la hora, los minutos y a. m. o p. m., y vuelve a intentarlo.";

/** Una hora del editor de turnos: su valor y si quedó a medio escribir (`validity.badInput`). */
export interface HoraEscrita { valor: string; aMedias: boolean }
export type CampoDeHora = "entrada" | "salida" | "almuerzo";

/**
 * Qué hora del editor de turnos impide guardar, o `null`.
 *
 * Una hora a medias y una vacía llegan las dos como `""`, y no son lo mismo: la salida y el almuerzo pueden ir vacíos a
 * propósito, y a medias se guardaban como si nadie los hubiera puesto. Safari además pinta en gris lo que falta («:30 p.m.»),
 * así que a la vista la hora parece completa (2026-12-28).
 */
export function problemaDeHoras(horas: Record<CampoDeHora, HoraEscrita>): { campo: CampoDeHora; texto: string } | null {
  for (const campo of ["entrada", "salida", "almuerzo"] as const) {
    if (horas[campo].aMedias) return { campo, texto: "Escríbela completa aunque ya se vea: hora, minutos y a.\u00a0m. o p.\u00a0m." };
    if (campo === "entrada" && !horas.entrada.valor) return { campo, texto: "Escribe la hora de entrada." };
  }
  return null;
}
