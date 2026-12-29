// ============================================================================
// edicion-semana.ts — la semana por persona se edita como una hoja de cálculo (ADR 0010, 2026-12-29)
// ============================================================================
// PROMETE: lo que la tabla decide antes de dibujar: qué días seguidos se ven como un solo bloque.
// ASUME:   los días en el orden de la semana, uno por posición.
// NO HACE: unir datos. Cada día sigue siendo suyo en la base —la tardanza y el pago se miden por día—; el bloque es solo el dibujo.
//          Por eso cambiar un miércoles parte el bloque solo, sin «separar celdas».
// ============================================================================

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
