// ============================================================================
// ventanas-horario.ts — desde y hasta cuándo trabaja cada quien, para Horarios (0653)
// ============================================================================
// PROMETE: con lo que contesta `fn_horarios_ventanas`, decir si a una persona se la programa un día, quién entra y quién
//          sale en la semana que se mira (y de cuántas a cuántas personas pasa la sede), y decirlo en palabras.
// ASUME:   que la regla de las fechas vive en la base (0653): pase a planilla, fecha de fin, decisión de renovar y contrato
//          que sigue. Aquí no se calcula ninguna. Sin fila, sin límite: si la lectura falla, se ve a todos como antes.
// NO HACE: leer la base ni decidir una renovación. Sin React ni Supabase, para probarlo con vitest.
// ============================================================================

import { sumarDias } from "@cayla-dynamic/shared";

/**
 * Por qué termina ese día (o por qué no tiene fin). La líder de equipo recibe siempre `contrato` o `sin_fecha`: que alguien no
 * continúa, o que falta una firma, lo sabe solo DO.
 */
export type SituacionDeVentana = "no_continua" | "contrato" | "sin_firmar" | "renovar" | "sin_fecha" | "sin_contrato" | "vencido" | "por_decidir";

/** Una fila de `fn_horarios_ventanas`. */
export interface Ventana {
  persona_id: string;
  /** Su primer día en Horarios; null = desde siempre. */
  desde: string | null;
  /** Su último día; null = sin fin conocido. */
  hasta: string | null;
  entra_por: "pase" | "ingreso" | null;
  situacion: SituacionDeVentana;
  /** El vencimiento sobre el que decide DO. Null para la líder. */
  vence: string | null;
  puede_decidir: boolean;
}

export type Ventanas = ReadonlyMap<string, Ventana>;

/** «antes»: todavía no entra. «despues»: ya terminó. null: ese día se la programa. */
export function fueraDeSusFechas(v: Ventana | undefined, iso: string): "antes" | "despues" | null {
  if (v?.desde && iso < v.desde) return "antes";
  if (v?.hasta && iso > v.hasta) return "despues";
  return null;
}

/** ¿Trabaja algún día de esa semana? Quien no, no sale en ella. */
export function estaEnLaSemana(v: Ventana | undefined, dias: readonly string[]): boolean {
  return dias.some((d) => fueraDeSusFechas(v, d) === null);
}

/** Su semana está cortada: entra o termina a la mitad. Sus horas no se comparan contra la jornada de una semana entera. */
export function semanaCortada(v: Ventana | undefined, dias: readonly string[]): boolean {
  return dias.some((d) => fueraDeSusFechas(v, d) !== null);
}

export interface CambioDelEquipo {
  /** Cuántas personas había el día anterior a la semana, y cuántas habrá el día siguiente. */
  antes: number;
  despues: number;
  entran: { id: string; dia: string }[];
  /** `dia` = su último día. */
  salen: { id: string; dia: string }[];
}

/**
 * Quién entra y quién sale alrededor de la semana. Se mide de la víspera del lunes al lunes siguiente, para que también cuente
 * quien termina justo el domingo: visto solo de lunes a domingo, ese cambio no saldría en ninguna de las dos semanas.
 */
export function cambioDelEquipo(ids: readonly string[], ventanas: Ventanas, lunes: string): CambioDelEquipo {
  const vispera = sumarDias(lunes, -1), siguiente = sumarDias(lunes, 7);
  const entre = (d: string | null | undefined, a: string, b: string): d is string => Boolean(d) && d! >= a && d! <= b;
  const estan = (iso: string) => ids.filter((id) => fueraDeSusFechas(ventanas.get(id), iso) === null).length;
  const porDia = (a: { dia: string }, b: { dia: string }) => a.dia.localeCompare(b.dia);
  return {
    antes: estan(vispera),
    despues: estan(siguiente),
    entran: ids.flatMap((id) => { const d = ventanas.get(id)?.desde; return entre(d, lunes, siguiente) ? [{ id, dia: d }] : []; }).sort(porDia),
    salen: ids.flatMap((id) => { const d = ventanas.get(id)?.hasta; return entre(d, vispera, sumarDias(lunes, 6)) ? [{ id, dia: d }] : []; }).sort(porDia),
  };
}

/** «Entran 3, salen 2: de 10 a 11». Vacío si el equipo no cambia. */
export function textoDelCambio(c: CambioDelEquipo): string {
  const partes = [
    ...(c.entran.length ? [`entra${c.entran.length === 1 ? "" : "n"} ${c.entran.length}`] : []),
    ...(c.salen.length ? [`sale${c.salen.length === 1 ? "" : "n"} ${c.salen.length}`] : []),
  ];
  if (partes.length === 0) return "";
  const t = partes.join(", ");
  return `${t[0].toUpperCase()}${t.slice(1)}: de ${c.antes} a ${c.despues}`;
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Con menos de once meses de distancia, el día y el mes ya dicen de qué año se habla. */
const DIAS_SIN_ANIO = 330;

/** «31 mar», o «31 dic 2027» si está a casi un año o más de `referencia`. */
export function diaCorto(iso: string, referencia: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  const lejos = iso > sumarDias(referencia, DIAS_SIN_ANIO) || iso < sumarDias(referencia, -DIAS_SIN_ANIO);
  return `${d} ${MESES[m - 1]}${lejos ? ` ${a}` : ""}`;
}

/**
 * «fijo desde 28 dic», y si es de hace mucho, solo el año: «fijo desde 2025». Dice «fijo» porque en «Esta semana» la misma línea habla de su
 * contrato, y las dos con un «desde» a secas parecían contradecirse (Felipe, 2026-12-29). Corto: la columna del nombre no da para más, y la
 * fecha completa está en la ventana de cada persona.
 */
export const fijoDesde = (iso: string, hoy: string) => `fijo desde ${diaCorto(iso, hoy).replace(/^.* (\d{4})$/, "$1")}`;

/** El pase o el ingreso que ya ocurrió no se anuncia. */
const porEntrar = (v: Ventana, referencia: string) => v.desde !== null && v.desde > referencia;

/**
 * La línea bajo su nombre en la tabla. `lunes` = la semana que se mira: «desde el 1 ene» deja de decirse cuando ya empezó.
 * Vacío si no hay nada que decir.
 */
export function lineaDeFechas(v: Ventana | undefined, lunes: string): string {
  if (!v) return "";
  const desde = porEntrar(v, lunes) ? `desde el ${diaCorto(v.desde!, lunes)}` : "";
  const hasta = v.hasta ? `hasta el ${diaCorto(v.hasta, lunes)}` : "";
  // En una columna angosta no caben las dos: quien entra esa semana dice cuándo entra.
  return desde || hasta;
}

/** Lo que solo DO tiene que hacer con su contrato, en tres palabras. Vacío si no hay nada pendiente. */
export function pendienteDeSuContrato(v: Ventana | undefined): string {
  if (v?.situacion === "por_decidir") return "Falta decidir";
  if (v?.situacion === "vencido") return "Contrato vencido";
  if (v?.situacion === "sin_firmar") return "Falta su firma";
  if (v?.situacion === "renovar" || v?.situacion === "sin_contrato") return "Falta su contrato";
  return "";
}

/** Su contrato en una o dos frases, para su semana y para «Quién entra y quién sale». */
export function fraseDeFechas(v: Ventana | undefined, hoy: string): string {
  if (!v) return "";
  const frases: string[] = [];
  if (porEntrar(v, hoy)) frases.push(v.entra_por === "pase" ? `Pasa a planilla el ${diaCorto(v.desde!, hoy)}` : `Ingresa el ${diaCorto(v.desde!, hoy)}`);
  if (v.situacion === "vencido") frases.push("Su contrato ya venció y sigue de alta");
  else if (v.situacion === "no_continua") frases.push(`No continúa: su último día es el ${diaCorto(v.hasta!, hoy)}`);
  else if (v.situacion === "por_decidir") frases.push(`Su contrato termina el ${diaCorto(v.hasta!, hoy)} y falta decidir si sigue`);
  else if (v.situacion === "renovar") frases.push(`Se renueva hasta el ${diaCorto(v.hasta!, hoy)}; falta su contrato`);
  else if (v.situacion === "sin_contrato") frases.push("Falta hacer su contrato de trabajo");
  else if (v.situacion === "sin_firmar") frases.push(v.hasta ? `Contrato hasta el ${diaCorto(v.hasta, hoy)}, sin firmar todavía` : "Contrato sin firmar todavía");
  else if (v.hasta) frases.push(`Contrato hasta el ${diaCorto(v.hasta, hoy)}`);
  return frases.length ? `${frases.join(". ")}.` : "";
}

/** Cuántos contratos piden una decisión de DO: vencen en 60 días o menos sin decidir, o ya vencieron. */
export function porDecidir(ids: readonly string[], ventanas: Ventanas): string[] {
  return ids.filter((id) => { const s = ventanas.get(id)?.situacion; return s === "por_decidir" || s === "vencido"; });
}
