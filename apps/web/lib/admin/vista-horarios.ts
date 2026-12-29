// ============================================================================
// vista-horarios.ts — lo que la sección «Semana» de Horarios decide antes de dibujar (ADR 0010, 2026-12-26)
// ============================================================================
// PROMETE: de las celdas que ya contó `celdaConNombres`, decir qué horas piden algo (falta gente, no hay líder) y todavía
//          se pueden arreglar, qué hora se mira al abrir, quiénes están dónde en una hora, y las posiciones en el eje.
// ASUME:   una fila por día con sus celdas en el mismo orden que `horas`.
// NO HACE: contar. El número de una hora es siempre el de celdaConNombres; el escritorio, el teléfono, el día abierto y el
//          panel leen de ahí. Si uno contara por su lado, dos partes de la misma pantalla se contradirían.
//
// «Pide algo» mira solo de ahora en adelante: una falta del lunes, vista el jueves, no se arregla, y contarla haría que el
// número rojo nunca baje de cero y se deje de mirar.
// ============================================================================
import type { CeldaConNombres, PersonaEnLaHora, TurnoConNombre } from "./semana-con-nombres";
import { tonoDeHora } from "./semana-por-persona";

export interface DiaVista {
  iso: string;
  /** «Lun». */
  abr: string;
  /** «Lunes». */
  largo: string;
  /** Solo el número del día. */
  num: string;
  hoy: boolean;
  celdas: CeldaConNombres[];
  turnos: TurnoConNombre[];
}

/** Una hora de un día: su posición en `dias` y en `horas`. */
export interface Lugar {
  dia: number;
  hora: number;
}

export interface Ahora {
  iso: string;
  /** Hora decimal de Lima. */
  hora: number;
}

/** 7.75 → «7:45». Sin cero delante: es el rótulo de una columna, no un campo de hora. */
export function horaCorta(h: number): string {
  const min = Math.round(h * 60);
  return `${Math.floor(min / 60) % 24}:${String(min % 60).padStart(2, "0")}`;
}

export const yaPaso = (iso: string, hasta: number, ahora: Ahora): boolean =>
  iso < ahora.iso || (iso === ahora.iso && hasta <= ahora.hora);

/** Las horas que piden algo y todavía se pueden arreglar, de la más cercana a la más lejana. */
export function porAtender(dias: readonly DiaVista[], ahora: Ahora): { falta: Lugar[]; sinLider: Lugar[] } {
  const falta: Lugar[] = [], sinLider: Lugar[] = [];
  dias.forEach((d, dia) => d.celdas.forEach((c, hora) => {
    if (yaPaso(d.iso, c.hasta, ahora)) return;
    if (tonoDeHora(c) === "falta") falta.push({ dia, hora });
    if (c.sinLider) sinLider.push({ dia, hora });
  }));
  return { falta, sinLider };
}

/** Qué hora se mira al abrir: la de ahora si la sede está abierta; si no, lo primero que falta; si no, la primera hora con gente. */
export function lugarInicial(dias: readonly DiaVista[], ahora: Ahora): Lugar | null {
  const dia = dias.findIndex((d) => d.iso === ahora.iso);
  if (dia >= 0) {
    const hora = dias[dia].celdas.findIndex((c) => !c.fuera && c.desde <= ahora.hora && ahora.hora < c.hasta);
    if (hora >= 0) return { dia, hora };
  }
  const [primera] = porAtender(dias, ahora).falta;
  if (primera) return primera;
  for (let d = 0; d < dias.length; d++) {
    const hora = dias[d].celdas.findIndex((c) => !c.fuera);
    if (hora >= 0) return { dia: d, hora };
  }
  return null;
}

export interface GenteDeLaHora {
  piso: PersonaEnLaHora[];
  almuerzo: PersonaEnLaHora[];
  almacen: PersonaEnLaHora[];
}

/** Dónde está cada quien en esa hora. Quien pasa solo una parte almorzando o en almacén sigue en piso. */
export function genteDeLaHora(c: CeldaConNombres): GenteDeLaHora {
  const almuerzo = c.gente.filter((g) => g.soloAlmuerzo);
  const almacen = c.gente.filter((g) => !g.soloAlmuerzo && g.soloAlmacen);
  return { piso: c.gente.filter((g) => !g.soloAlmuerzo && !g.soloAlmacen), almuerzo, almacen };
}

/** Lo que hay que saber de alguien que no está toda la hora, en dos palabras. */
export function notaDeLaHora(g: PersonaEnLaHora, desde: number): string | null {
  if (g.entra !== null) return `desde ${horaCorta(g.entra)}`;
  if (g.sale !== null) return `hasta ${horaCorta(g.sale)}`;
  if (g.almuerzo) return g.almuerzo.desde > desde + 1e-9 ? `hasta ${horaCorta(g.almuerzo.desde)}` : `desde ${horaCorta(g.almuerzo.hasta)}`;
  return null;
}

export type Punto = "en_piso" | "de_mas" | "falta";

/** Un punto por persona: hasta la meta, los que la pasan y, vacíos, los que faltan. */
export function puntos(enPiso: number, meta: number): Punto[] {
  return Array.from({ length: Math.max(enPiso, meta) }, (_, i) => (i >= enPiso ? "falta" : meta > 0 && i >= meta ? "de_mas" : "en_piso"));
}

/**
 * Cómo está una hora contra su meta: «falta 1», «faltan 3», «justo», «1 de más». null si no hay meta contra qué medirla.
 * Es la única que lo dice: el mapa, el panel, el teléfono y el lector de pantalla usan estas mismas palabras. Hasta el 2026-12-29 el mapa
 * escribía la diferencia con signo («5 −1») y el panel «8 de 7», y quien no sabía de la meta lo leía como una resta.
 */
export function estadoEnPalabras(c: CeldaConNombres): string | null {
  const t = tonoDeHora(c), dif = c.enPiso - c.meta;
  if (t === "falta") return dif === -1 ? "falta 1" : `faltan ${-dif}`;
  if (t === "sobra") return `${dif} de más`;
  return t === "ok" ? "justo" : null;
}

/** De dónde sale ese estado: «8 en piso, se necesitan 7». */
export function cuentaEnPalabras(c: CeldaConNombres): string {
  return c.meta <= 0 ? `${c.enPiso} en piso` : `${c.enPiso} en piso, se ${c.meta === 1 ? "necesita" : "necesitan"} ${c.meta}`;
}

/** «vienen 10», «viene 1», «nadie viene»: lo que dice la cabecera de un día. */
export const cuantasVienen = (d: DiaVista): string => {
  const n = new Set(d.turnos.map((t) => t.id)).size;
  return n === 0 ? "nadie viene" : n === 1 ? "viene 1" : `vienen ${n}`;
};

/** Una casilla en una frase: la lee un lector de pantalla y sale al dejar el ratón encima. */
export function vozDeLaCelda(d: DiaVista, c: CeldaConNombres): string {
  return `${d.largo} ${d.num}, ${horaCorta(c.desde)} a ${horaCorta(c.hasta)}: ${cuentaEnPalabras(c)}, ${estadoEnPalabras(c) ?? "sin meta"}${c.sinLider ? ", sin líder en algún momento" : ""}`;
}

/** El eje de horas de un día dibujado de lado: de la primera fila del mapa a la última. */
export interface Eje {
  desde: number;
  hasta: number;
}
export const ejeDe = (horas: readonly number[]): Eje => ({ desde: horas[0] ?? 8, hasta: (horas[horas.length - 1] ?? 20) + 1 });

/** Posición y ancho en % dentro del eje, recortados a él. */
export function enElEje(eje: Eje, desde: number, hasta: number): { left: string; width: string } {
  const total = eje.hasta - eje.desde || 1;
  const a = Math.min(Math.max(desde, eje.desde), eje.hasta), b = Math.min(Math.max(hasta, eje.desde), eje.hasta);
  const pct = (x: number) => `${Math.round((x / total) * 1e5) / 1e3}%`;
  return { left: pct(a - eje.desde), width: pct(Math.max(0, b - a)) };
}

/** «Luz Q.» → «LQ»; «Ana» → «An». */
export function iniciales(nombre: string): string {
  const [a = "", b = ""] = nombre.trim().split(/\s+/);
  const dos = b ? a[0] + b[0] : a.slice(0, 2);
  return dos ? dos[0].toUpperCase() + (b ? dos.slice(1).toUpperCase() : dos.slice(1)) : "?";
}
