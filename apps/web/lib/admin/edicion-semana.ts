// ============================================================================
// edicion-semana.ts — la semana por persona se edita como una hoja de cálculo (ADR 0010, 2026-12-29)
// ============================================================================
// PROMETE: lo que la tabla decide antes de dibujar y antes de guardar: qué días seguidos se ven como un solo bloque, qué casillas
//          abarca un arrastre, qué hora quiso escribir la persona, qué queda por guardar y qué conviene mirar antes.
// ASUME:   los días en el orden de la semana. Lo que hoy le toca a cada quien lo resuelve la pantalla con jornada-esperada.ts y
//          llega como una función. Las horas van en minutos desde la medianoche, como en la propuesta y el borrador.
// NO HACE: · unir datos. Cada día sigue siendo suyo en la base —la tardanza y el pago se miden por día—; el bloque es solo el
//            dibujo. Por eso cambiar un miércoles parte el bloque solo, sin «separar celdas».
//          · guardar. Eso es fn_publicar_semana (0586), todo o nada.
//          · impedir. Los avisos dicen; quien arma la semana decide.
// ============================================================================
import { aHHMM, type FilaPublicar } from "./sugerencia-entrada";
import type { Turno } from "./sugerencia-turnos";

/** Un tramo de días seguidos, por su posición en la semana. Los dos extremos entran. */
export interface TramoDeDias {
  desde: number;
  hasta: number;
}

/** Los días seguidos que son iguales, juntos. Un día sin igual al lado es un tramo de uno; ninguno se queda fuera. */
export function diasIguales<T>(dias: readonly T[], iguales: (a: T, b: T) => boolean): TramoDeDias[] {
  const tramos: TramoDeDias[] = [];
  dias.forEach((d, i) => {
    const ultimo = tramos.at(-1);
    if (ultimo && iguales(dias[i - 1], d)) ultimo.hasta = i;
    else tramos.push({ desde: i, hasta: i });
  });
  return tramos;
}

/** «lun a jue», «lun y mar», «lun»: los días de un tramo, con sus nombres cortos («Lun»). */
export function nombreDelTramo({ desde, hasta }: TramoDeDias, abr: readonly string[]): string {
  const a = abr[desde].toLowerCase(), b = abr[hasta].toLowerCase();
  return desde === hasta ? a : `${a} ${hasta === desde + 1 ? "y" : "a"} ${b}`;
}

// ── Las casillas ─────────────────────────────────────────────────────────────

/** Una casilla: la persona y el día. Es la misma clave con que la pantalla guarda turnos y almuerzos. */
export const claveDe = (personaId: string, fecha: string) => `${personaId}|${fecha}`;
export const partesDe = (clave: string): { personaId: string; fecha: string } => {
  const [personaId, fecha] = clave.split("|");
  return { personaId, fecha };
};

/** Las casillas entre dos esquinas, en el orden en que se ven. Si una de las dos ya no está a la vista, solo la otra. */
export function rectangulo(personas: readonly string[], fechas: readonly string[], a: string, b: string): string[] {
  const pa = partesDe(a), pb = partesDe(b);
  const filas = [personas.indexOf(pa.personaId), personas.indexOf(pb.personaId)].sort((x, y) => x - y);
  const cols = [fechas.indexOf(pa.fecha), fechas.indexOf(pb.fecha)].sort((x, y) => x - y);
  if (filas[0] < 0 || cols[0] < 0) return [b];
  return personas.slice(filas[0], filas[1] + 1).flatMap((p) => fechas.slice(cols[0], cols[1] + 1).map((f) => claveDe(p, f)));
}

// ── Lo que se escribe ────────────────────────────────────────────────────────

/** Más de esto no es un turno: es una hora mal escrita. */
const TURNO_MAXIMO = 16 * 60;
/** Nadie entra antes de esta hora: «2-8:45» quiere decir de 14:00 a 20:45. */
const PRIMERA_ENTRADA = 6 * 60;

/**
 * Lo que quiso decir quien escribió sobre una casilla: «14:00-20:45», «1415 2045», «8-4:30», «8a-4p», «8:00 a. m. a 4:30 p. m.».
 * null = descanso. undefined = no se entiende, y no se cambia nada.
 */
export function leerHoras(texto: string): Turno | null | undefined {
  const x = texto.trim().toLowerCase().replace(/\s+/g, " ");
  if (/^(d|descanso|descansa|libre)$/.test(x)) return null;
  // La «a» entre dos horas es «hasta», no «a. m.»: se cambia por un guion antes de leer.
  const m = x.replace(/([ap])\s?\.?\s?m\.?/g, "$1").replace(/ a (?=\d)/, "-").match(/^(\d{1,2}):?(\d{2})? ?([ap])? ?(?:-|–|—| ) ?(\d{1,2}):?(\d{2})? ?([ap])?$/);
  if (!m) return undefined;
  const hora = (h: string, min: string | undefined, sufijo: string | undefined) => {
    const n = Number(h), mm = Number(min ?? 0);
    if (n > 23 || mm > 59 || (sufijo && (n === 0 || n > 12))) return NaN;
    return ((sufijo ? (n % 12) + (sufijo === "p" ? 12 : 0) : n) * 60) + mm;
  };
  let entrada = hora(m[1], m[2], m[3]), salida = hora(m[4], m[5], m[6]);
  if (!m[3] && entrada < PRIMERA_ENTRADA) entrada += 12 * 60;
  if (!m[6] && salida <= entrada && salida < 12 * 60) salida += 12 * 60;
  // «No es un número» da falso en las dos comparaciones: una hora imposible cae aquí.
  return entrada < salida && salida - entrada <= TURNO_MAXIMO ? { entrada, salida } : undefined;
}

export const mismoTurno = (a: Turno | null, b: Turno | null): boolean =>
  a === b || (a !== null && b !== null && a.entrada === b.entrada && a.salida === b.salida);

/** Los turnos que más se repiten en la semana, para ponerlos de un toque. Empate: el que empieza antes. */
export function turnosMasUsados(turnos: readonly (Turno | null)[], cuantos = 4): Turno[] {
  const veces = new Map<string, { t: Turno; n: number }>();
  for (const t of turnos) {
    if (!t) continue;
    const k = `${t.entrada}-${t.salida}`, v = veces.get(k);
    if (v) v.n++; else veces.set(k, { t, n: 1 });
  }
  return [...veces.values()]
    .sort((a, b) => b.n - a.n || a.t.entrada - b.t.entrada || a.t.salida - b.t.salida)
    .slice(0, cuantos).map((v) => v.t).sort((a, b) => a.entrada - b.entrada || a.salida - b.salida);
}

// ── Lo que está por guardar ──────────────────────────────────────────────────

export interface Pedido {
  personaId: string;
  fecha: string;
  /** null = descansa. */
  turno: Turno | null;
}
export interface Cambio extends Pedido {
  /** Lo que ese día decía cuando se cambió: si después dice otra cosa, alguien más lo tocó. */
  antes: Turno | null;
}
export type Cambios = ReadonlyMap<string, Cambio>;
export type LoQueTiene = (personaId: string, fecha: string) => Turno | null;

/** Suma unos pedidos a lo que está por guardar. Volver un día a como estaba lo saca de la lista: no queda nada que guardar. */
export function conPedidos(cambios: Cambios, pedidos: readonly Pedido[], tiene: LoQueTiene): { cambios: Cambios; cuantos: number } {
  const nuevos = new Map(cambios);
  let cuantos = 0;
  for (const { personaId, fecha, turno } of pedidos) {
    const k = claveDe(personaId, fecha), previo = nuevos.get(k), hoy = tiene(personaId, fecha);
    if (mismoTurno(previo ? previo.turno : hoy, turno)) continue;
    cuantos++;
    if (mismoTurno(turno, hoy)) nuevos.delete(k);
    else nuevos.set(k, { personaId, fecha, turno, antes: previo ? previo.antes : hoy });
  }
  return { cambios: cuantos ? nuevos : cambios, cuantos };
}

/** Los que todavía cambian algo: si otra persona ya dejó ese día así, no hay nada que guardar. */
export const porGuardar = (cambios: Cambios, tiene: LoQueTiene): Cambio[] =>
  [...cambios.values()].filter((c) => !mismoTurno(c.turno, tiene(c.personaId, c.fecha)));

/** Lo que pide fn_publicar_semana. */
export const filasDeCambios = (cambios: readonly Pedido[]): FilaPublicar[] =>
  cambios.map(({ personaId, fecha, turno }) => ({ persona_id: personaId, fecha, entrada: turno && aHHMM(turno.entrada), salida: turno && aHHMM(turno.salida) }));

/**
 * Un arrastre de lunes a domingo pasa por encima de un feriado sin que nadie lo piense, y un feriado con turno puesto sí cuenta
 * falta (0650): el feriado sin turno se queda como está, salvo que sea lo único elegido. Entonces alguien lo decidió.
 */
export function sinPisarFeriados(pedidos: readonly Pedido[], esFeriado: (fecha: string) => boolean, tiene: LoQueTiene): { pedidos: Pedido[]; quedan: string[] } {
  const libre = (p: Pedido) => p.turno !== null && esFeriado(p.fecha) && tiene(p.personaId, p.fecha) === null;
  if (pedidos.every((p) => esFeriado(p.fecha))) return { pedidos: [...pedidos], quedan: [] };
  return { pedidos: pedidos.filter((p) => !libre(p)), quedan: [...new Set(pedidos.filter(libre).map((p) => p.fecha))] };
}
