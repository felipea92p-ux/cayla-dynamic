// ============================================================================
// horario-base.ts — lo que Horario base dice antes y después de guardar
// ============================================================================
// PROMETE: con qué horario se abre un formulario vacío, qué hay que mirar de una semana antes de guardarla, qué cambia
//          el horario que viene respecto del de hoy, y qué turnos ya puestos se quedaron con la hora de antes.
// ASUME:   que el turno de un día manda sobre el horario base (jornada-esperada.ts, `esperadoDelDia`).
// NO HACE: leer la base, guardar ni bloquear. Avisa; decide la persona. Sin React ni Supabase, para probarlo con vitest.
//
// Por qué existe (2026-12-29). Al asignar a varias personas, el formulario se abría en 54 h por semana y al guardar decía
// «Horario asignado» aunque quedaran turnos puestos con la hora vieja; y «Programado» mostraba las mismas horas de hoy sin
// decir qué cambiaba. De la hora equivocada salen tardanzas que no fueron.
// ============================================================================
import { MAXIMO_LEGAL_SEMANAL } from "@cayla-dynamic/shared";
import { lista } from "@/lib/disponibilidad";
import { DIAS_SEMANA } from "./horario-en-fechas";
import { esperadoDelDia, esTurnoEspejoViejo, horarioVigente, horasEntre, type HorarioTramo, type TurnoDia } from "./jornada-esperada";

/** Un día de trabajo: entrada, salida y minutos de refrigerio. */
export type Dia = { e: string; s: string; r: number };
/** Solo los días que trabaja; 0 = domingo. */
export type PorDia = Record<number, Dia>;

/**
 * El horario de partida cuando no hay de dónde sacar otro: de lunes a viernes, 45 h, lo que CAYLA programa. Hasta el 2026-12-29
 * eran seis días de las mismas horas: 54, por encima del máximo legal.
 */
export const HORARIO_DE_PARTIDA: Readonly<PorDia> = Object.fromEntries([1, 2, 3, 4, 5].map((d) => [d, { e: "08:00", s: "18:00", r: 60 }]));

const ORDEN = DIAS_SEMANA.map((d) => d.dia);
const mismasHoras = (a: Dia, b: Dia) => a.e === b.e && a.s === b.s;
const huella = (h: PorDia) => JSON.stringify(ORDEN.map((d) => (h[d] ? [h[d].e, h[d].s, h[d].r] : null)));

export const horasDeLaSemana = (h: PorDia): number => Object.values(h).reduce((acc, v) => acc + horasEntre(v.e, v.s, v.r), 0);

/**
 * Con qué horario se abre el formulario de una o varias personas. El que ya tienen, si las que tienen uno tienen el mismo; si no,
 * el que más se repite entre ellas y su sede. Hace falta que lo hagan al menos dos: el de una sola persona no es «el de la sede».
 */
export function horarioParaEmpezar(elegidas: readonly PorDia[], deSuSede: readonly PorDia[]): { horario: PorDia; deLaSede: boolean } {
  if (elegidas.length > 0 && new Set(elegidas.map(huella)).size === 1) return { horario: elegidas[0], deLaSede: false };
  const todas = [...elegidas, ...deSuSede];
  const veces = new Map<string, number>();
  for (const h of todas) veces.set(huella(h), (veces.get(huella(h)) ?? 0) + 1);
  const maximo = Math.max(0, ...veces.values());
  // En un empate, el primero de la lista: que no dependa del azar.
  const comun = maximo >= 2 ? todas.find((h) => veces.get(huella(h)) === maximo) : undefined;
  return comun ? { horario: comun, deLaSede: true } : { horario: HORARIO_DE_PARTIDA, deLaSede: false };
}

/** Lo que conviene mirar de una semana antes de guardarla. Vacío si no hay nada. */
export function avisosDeLaSemana(horas: number, diasQueTrabaja: number): string[] {
  const avisos: string[] = [];
  if (horas > MAXIMO_LEGAL_SEMANAL + 0.01) avisos.push(`Pasa de ${MAXIMO_LEGAL_SEMANAL} h por semana, el máximo legal.`);
  if (diasQueTrabaja >= 7) avisos.push("No le queda ningún día libre en la semana.");
  return avisos;
}

/** «lun», «sáb y dom», «lun a vie», en el orden de la semana. */
function nombreDeDias(dias: readonly number[]): string {
  const i = dias.map((d) => ORDEN.indexOf(d)).sort((a, b) => a - b);
  const corto = (n: number) => DIAS_SEMANA[n].corto.toLowerCase();
  const seguidos = i.length >= 3 && i[i.length - 1] - i[0] === i.length - 1;
  return seguidos ? `${corto(i[0])} a ${corto(i[i.length - 1])}` : lista(i.map(corto));
}

const refrigerio = (r: number) => (r > 0 ? `con ${r} min de refrigerio` : "sin refrigerio");
const redondo = (h: number) => Math.round(h * 100) / 100;

/** Más cambios distintos que estos no se leen en un renglón: se dice qué días y se abre el horario para verlos. */
const TOPE_DE_CAMBIOS = 3;

/**
 * Qué cambia `despues` respecto de `antes`, solo los días distintos: «lun libre, sáb 10:00–20:00». `antes` null = hoy no tiene
 * horario, y se dice el nuevo entero. Si la semana suma otras horas, también cuántas.
 */
export function queCambia(antes: PorDia | null, despues: PorDia): string {
  const grupos = new Map<string, number[]>();
  for (const d of ORDEN) {
    const a = antes?.[d], b = despues[d];
    if (!a && !b) continue;
    if (a && b && mismasHoras(a, b) && a.r === b.r) continue;
    const texto = !b ? "libre"
      : a && mismasHoras(a, b) ? refrigerio(b.r)
      : `${b.e.replace(/^0/, "")}–${b.s.replace(/^0/, "")}${a && a.r !== b.r ? ` ${refrigerio(b.r)}` : ""}`;
    grupos.set(texto, [...(grupos.get(texto) ?? []), d]);
  }
  if (grupos.size === 0) return "igual que el de hoy";
  const cambios = grupos.size > TOPE_DE_CAMBIOS
    ? `${antes ? "cambia" : "trabaja"} ${nombreDeDias([...grupos.values()].flat())}`
    : [...grupos].map(([texto, dias]) => `${nombreDeDias(dias)} ${texto === "libre" && dias.length > 1 ? "libres" : texto}`).join(", ");
  const horas = redondo(horasDeLaSemana(despues));
  return antes && redondo(horasDeLaSemana(antes)) === horas ? cambios : `${cambios} (${horas} h por semana)`;
}

export interface TurnoPuesto extends TurnoDia { persona_id: string; fecha: string }

/**
 * Persona → fechas cuyo turno puesto repite un horario que ya no tiene y no el que ahora le toca. Ese día manda el turno, así que
 * la tardanza se seguiría midiendo contra la hora vieja. Lo que alguien escribió a propósito no se cuenta, ni el turno que
 * también coincide con el horario nuevo: `esTurnoEspejoViejo` solo mira los anteriores.
 */
export function turnosQueQuedaronAtras(turnos: readonly TurnoPuesto[], tramos: readonly HorarioTramo[]): Map<string, string[]> {
  const deCada = new Map<string, HorarioTramo[]>();
  for (const t of tramos) deCada.set(t.persona_id, [...(deCada.get(t.persona_id) ?? []), t]);
  const atras = new Map<string, string[]>();
  for (const t of turnos) {
    const suyos = deCada.get(t.persona_id) ?? [];
    const leToca = esperadoDelDia(t.fecha, null, horarioVigente(suyos, t.fecha));
    const entrada = t.es_descanso ? null : (t.hora_entrada?.slice(0, 5) ?? null);
    const salida = t.es_descanso ? null : (t.hora_salida?.slice(0, 5) ?? null);
    if (entrada === leToca.entrada && (entrada === null || salida === leToca.salida)) continue;
    if (esTurnoEspejoViejo(t.fecha, t, suyos)) atras.set(t.persona_id, [...(atras.get(t.persona_id) ?? []), t.fecha]);
  }
  return atras;
}
