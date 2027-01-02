// Los avisos de Semana, listos para dibujar. Sin React: se prueba sin levantar nada.

import type { CambioDelEquipo } from "@/lib/admin/ventanas-horario";

export interface Pendiente<C extends string = string> {
  clave: C;
  /** La frase completa: «Falta gente en 24 horas de la semana». Es la de la pastilla y la de «Lo primero». */
  texto: string;
  /** Partida en dos para la lista: «24» y «horas con falta de gente». */
  cifra: string;
  nombre: string;
  /** Cuántos son. En cero no se dibuja. */
  n: number;
  tono: "rojo" | "ambar" | "pizarra" | "neutro";
}

/** El más urgente: el primero en rojo y, si no hay ninguno, el primero de la lista, que ya viene ordenada por importancia. */
export function loPrimero<P extends Pendiente>(items: readonly P[]): P | undefined {
  const con = items.filter((x) => x.n > 0);
  return con.find((x) => x.tono === "rojo") ?? con[0];
}

/** «+3 −2» y «entran y salen: de 10 a 11». */
export function cambioPartido(c: CambioDelEquipo): { cifra: string; nombre: string } {
  const entran = c.entran.length, salen = c.salen.length;
  const verbo = entran && salen ? "entran y salen" : entran ? (entran === 1 ? "entra" : "entran") : salen === 1 ? "sale" : "salen";
  return { cifra: [entran && `+${entran}`, salen && `−${salen}`].filter(Boolean).join(" "), nombre: `${verbo}: de ${c.antes} a ${c.despues}` };
}
