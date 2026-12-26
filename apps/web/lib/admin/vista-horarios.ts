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

/** «Falta 1», «Faltan 2», «7 de 6», «5 en piso». */
export function cuentaEnPalabras(c: CeldaConNombres): string {
  if (c.meta <= 0) return `${c.enPiso} en piso`;
  const f = c.meta - c.enPiso;
  return f > 0 ? (f === 1 ? "Falta 1" : `Faltan ${f}`) : `${c.enPiso} de ${c.meta}`;
}

/** Lo que lee un lector de pantalla en una casilla. */
export function vozDeLaCelda(d: DiaVista, c: CeldaConNombres): string {
  const t = tonoDeHora(c);
  const estado = t === "falta" ? `falta ${c.meta - c.enPiso}` : t === "sobra" ? `sobra ${c.enPiso - c.meta}` : t === "sin_meta" ? "sin meta" : "justo";
  return `${d.largo} ${d.num}, ${horaCorta(c.desde)} a ${horaCorta(c.hasta)}: ${c.enPiso} en piso, ${estado}${c.sinLider ? ", sin líder en algún momento" : ""}`;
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
