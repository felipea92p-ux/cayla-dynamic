// «Todo el equipo» — el horario de una semana de la sede, para quien trabaja en ella (ADR 0011, punto 9; 0662).
//
// PROMETE: de las filas de `fn_horario_del_equipo`, una por persona y día, armar la tabla que ve el equipo y el día que tiene elegido:
//          quién trabaja y a qué hora, quién descansa, quién no viene, y con quién se puede pedir un cambio.
// ASUME:   que la base ya decidió todo lo que importa: qué le toca a cada quien (turno del día u horario base), a quién se puede mostrar y
//          con quién se puede cambiar. Aquí no se repite ninguna de esas reglas, y por eso la tabla no ofrece algo que después se niegue.
// NO HACE: decir por qué falta alguien. Lo que no son vacaciones llega como «motivo personal» y así se dice.

import { nombreCorto, sumarDias } from "@cayla-dynamic/shared";
import { diaMes } from "@/lib/disponibilidad";

/** Cuántas semanas después de esta se pueden mirar. Igual que `fn_horario_del_equipo` (0662); lo compara tests/equipo-semana.test.ts. */
export const SEMANAS_ADELANTE = 4;

/** Qué semana se mira, contada desde la de hoy: −1 es la anterior. */
export type Desfase = -1 | 0 | 1 | 2 | 3 | 4;
export const DESFASES: readonly Desfase[] = [-1, 0, 1, 2, 3, 4];

/** «4 al 10 ene» · «25 al 31 ene» · «29 ene al 4 feb»: el mes se dice dos veces solo si cambia. */
export function rangoDeSemana(lunes: string): string {
  const fin = sumarDias(lunes, 6);
  const [a, b] = [diaMes(lunes), diaMes(fin)];
  return a.split(" ")[1] === b.split(" ")[1] ? `${a.split(" ")[0]} al ${b}` : `${a} al ${b}`;
}

/** El botón de cada semana: las tres de siempre por su nombre y las demás por sus fechas. */
export function etiquetaDeSemana(desfase: Desfase, lunesDeEsta: string): string {
  if (desfase === -1) return "Anterior";
  if (desfase === 0) return "Esta semana";
  if (desfase === 1) return "Próxima";
  return rangoDeSemana(sumarDias(lunesDeEsta, 7 * desfase));
}

export type EstadoDelDia = "turno" | "descanso" | "vacaciones" | "motivo_personal" | "sin_horario";

/** Una fila de `fn_horario_del_equipo`. */
export interface FilaDelEquipo {
  persona_id: string;
  nombres: string;
  apellidos: string;
  es_lider: boolean;
  soy_yo: boolean;
  fecha: string;
  estado: string;
  entrada: string | null;
  salida: string | null;
  se_puede_cambiar: boolean;
}

export interface DiaDeAlguien {
  estado: EstadoDelDia;
  /** «08:30». Solo con `estado: "turno"`. */
  entrada: string | null;
  salida: string | null;
  /** Quien mira puede pedirle un cambio ese día. */
  sePuedeCambiar: boolean;
}

export interface PersonaDelEquipo {
  id: string;
  nombre: string;
  /** «Nicole B.», como lo escribe la tabla de su líder. */
  corto: string;
  esLider: boolean;
  soyYo: boolean;
  /** Por fecha. */
  dias: ReadonlyMap<string, DiaDeAlguien>;
}

const hhmm = (t: string | null) => t?.slice(0, 5) ?? null;

/** En el orden en que llegan: quien mira, las líderes y después por nombre. */
export function armarEquipo(filas: readonly FilaDelEquipo[]): PersonaDelEquipo[] {
  const equipo = new Map<string, PersonaDelEquipo & { dias: Map<string, DiaDeAlguien> }>();
  for (const f of filas) {
    let p = equipo.get(f.persona_id);
    if (!p) {
      p = {
        id: f.persona_id, nombre: nombreCorto(f.nombres, f.apellidos),
        corto: `${f.nombres.split(" ")[0]}${f.apellidos ? ` ${f.apellidos[0]}.` : ""}`,
        esLider: f.es_lider, soyYo: f.soy_yo, dias: new Map(),
      };
      equipo.set(f.persona_id, p);
    }
    p.dias.set(f.fecha, { estado: f.estado as EstadoDelDia, entrada: hhmm(f.entrada), salida: hhmm(f.salida), sePuedeCambiar: f.se_puede_cambiar });
  }
  return [...equipo.values()];
}

/** Los días en que quien mira puede pedirle un cambio a alguien. */
export function diasConCambio(equipo: readonly PersonaDelEquipo[]): ReadonlySet<string> {
  const dias = new Set<string>();
  for (const p of equipo) for (const [fecha, d] of p.dias) if (d.sePuedeCambiar) dias.add(fecha);
  return dias;
}

export interface QuienTrabaja { persona: PersonaDelEquipo; entrada: string; salida: string | null; sePuedeCambiar: boolean }

export interface DiaDelEquipo {
  /** Lo de quien mira, o null si no está en la tabla. */
  yo: DiaDeAlguien | null;
  /** Sin quien mira. De la que entra primero a la última. */
  trabajan: QuienTrabaja[];
  descansan: PersonaDelEquipo[];
  noVienen: { persona: PersonaDelEquipo; porque: string }[];
}

const POR_QUE: Partial<Record<EstadoDelDia, string>> = { vacaciones: "vacaciones", motivo_personal: "motivo personal" };

export function diaDelEquipo(equipo: readonly PersonaDelEquipo[], fecha: string): DiaDelEquipo {
  const r: DiaDelEquipo = { yo: null, trabajan: [], descansan: [], noVienen: [] };
  for (const persona of equipo) {
    const d = persona.dias.get(fecha);
    if (!d) continue;
    if (persona.soyYo) { r.yo = d; continue; }
    const porque = POR_QUE[d.estado];
    if (porque) r.noVienen.push({ persona, porque });
    else if (d.estado === "turno" && d.entrada) r.trabajan.push({ persona, entrada: d.entrada, salida: d.salida, sePuedeCambiar: d.sePuedeCambiar });
    else if (d.estado === "descanso") r.descansan.push(persona);
  }
  // `sort` es estable: a la misma hora queda el orden de la tabla.
  r.trabajan.sort((a, b) => (a.entrada + (a.salida ?? "")).localeCompare(b.entrada + (b.salida ?? "")));
  return r;
}

/** El día que se abre al llegar: hoy si está en la semana; si no, el primero en que trabaja y puede pedir un cambio; si no, el lunes. */
export function diaInicial(equipo: readonly PersonaDelEquipo[], fechas: readonly string[], hoy: string): string {
  if (fechas.includes(hoy)) return hoy;
  const conCambio = diasConCambio(equipo);
  return fechas.find((f) => conCambio.has(f)) ?? fechas[0];
}

/** Por qué ese día no hay ningún botón para pedir un cambio. null si sí lo hay. */
export function porQueNoSeCambia(dia: DiaDelEquipo, fecha: string, hoy: string, diasAdelante: number): string | null {
  if (dia.trabajan.some((t) => t.sePuedeCambiar)) return null;
  if (fecha < hoy) return "Ese día ya pasó.";
  if (dia.yo?.estado !== "turno") return "Ese día no trabajas: no tienes un turno que cambiar.";
  if (fecha > sumarDias(hoy, diasAdelante)) return "Los cambios se piden para las próximas tres semanas. Este día todavía está lejos.";
  return "Ese día no hay con quién cambiar: hace falta alguien con un turno del mismo largo a otra hora, y que ninguna de las dos tenga ya un cambio " +
    "pendiente. Si no te calza, usa «Este día no me calza».";
}
