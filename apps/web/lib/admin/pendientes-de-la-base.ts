// Lo que hay que atender en Horario base (2026-12-29). Sin React: se prueba sin levantar nada.
//
// PROMETE: una línea por tema y por sede, la de la sede que se mira primero, y a quiénes les pasa. Con una sola persona, su nombre.
// ASUME:   que quien llama ya decidió, persona por persona, qué le pasa. Aquí solo se junta y se redacta.
// NO HACE: contar los horarios programados. «12 programados» era información y no un pendiente: nadie tenía que hacer nada con eso. Qué
//          cambia y cuándo lo dice «Cómo queda».

import type { Pendiente } from "./pendientes-de-la-semana";

/** Del que más pesa al que menos. */
export const TEMAS_DE_LA_BASE = ["sin", "despues", "maximo", "libre"] as const;
export type TemaDeLaBase = (typeof TEMAS_DE_LA_BASE)[number];

export interface LoQueLePasa {
  id: string;
  /** «Ana T.» */
  corto: string;
  sede: string;
  temas: readonly TemaDeLaBase[];
}
export type PendienteDeLaBase = Pendiente & { tema: TemaDeLaBase; sede: string; ids: string[] };

/** La frase empieza por lo que pasa y no por el nombre: «Lo primero: falta el horario de Ana T.». */
const DICE: Record<TemaDeLaBase, { una: (quien: string) => string; varias: (n: number) => string; enLista: string; tono: Pendiente["tono"] }> = {
  sin: { una: (q) => `Falta el horario de ${q}`, varias: (n) => `Faltan ${n} horarios`, enLista: "sin horario", tono: "rojo" },
  despues: { una: (q) => `Hay horario después del último día de ${q}`, varias: (n) => `Hay ${n} con horario después de su último día`, enLista: "con horario después de su último día", tono: "ambar" },
  maximo: { una: (q) => `Pasa de su máximo legal de horas ${q}`, varias: (n) => `Pasan de su máximo legal de horas ${n} personas`, enLista: "por encima de su máximo legal de horas", tono: "ambar" },
  libre: { una: (q) => `No tiene ningún día libre ${q}`, varias: (n) => `No tienen ningún día libre ${n} personas`, enLista: "sin ningún día libre", tono: "ambar" },
};

export function pendientesDeLaBase(gente: readonly LoQueLePasa[], sedeActual: string, nombreDeSede: (id: string) => string): PendienteDeLaBase[] {
  const sedes = [...new Set(gente.map((g) => g.sede))].sort((a, b) => Number(b === sedeActual) - Number(a === sedeActual) || nombreDeSede(a).localeCompare(nombreDeSede(b), "es"));
  return TEMAS_DE_LA_BASE.flatMap((tema) => sedes.flatMap((sede) => {
    const suyas = gente.filter((g) => g.sede === sede && g.temas.includes(tema));
    if (suyas.length === 0) return [];
    const { una, varias, enLista, tono } = DICE[tema], donde = sede === sedeActual ? "" : ` en ${nombreDeSede(sede)}`;
    const n = suyas.length;
    return [{
      clave: `${tema}|${sede}`, tema, sede, ids: suyas.map((g) => g.id), n, tono,
      texto: `${n === 1 ? una(suyas[0].corto) : varias(n)}${donde}`,
      cifra: String(n), nombre: `${enLista}${donde}`,
    }];
  }));
}
