// ============================================================================
// quienes-se-suman.ts — honorarios y preselección en Horarios (2026-12-29)
// ============================================================================
// PROMETE: decir, de una persona y un día, si normalmente no cuenta en Horarios y por qué, y cuántas hay en la semana que se mira.
//          La pantalla las esconde (honorarios) o no las suma (preselección) hasta que alguien toca «Sumar…»; entonces salen con su
//          turno, con su ícono, y el mapa las cuenta: sirve para ver si alcanza con ellas.
// ASUME:   el vínculo de HOY (`personas.tipo_vinculo`) y las fechas del pase a planilla (`fn_horarios_ventanas`, 0653). Quien pasa
//          a planilla el día 1 es de honorarios hasta la víspera, aunque su pase ya se haya aplicado.
// NO HACE: decidir quién cuenta contra la meta (cobertura-equipo.ts) ni cambiar ningún vínculo, pago o plan de la semana. La
//          propuesta y el borrador siguen mirando solo al equipo: si estos días entraran ahí, publicar les borraría el turno.
// ============================================================================

import { estaDePrueba } from "@cayla-dynamic/shared";
import type { Ventana } from "./ventanas-horario";

export type SeSuma = "honorarios" | "preseleccion";

/** Cómo se lee bajo su nombre. */
export const NOMBRE_DE_QUIEN_SE_SUMA: Record<SeSuma, string> = { honorarios: "por honorarios", preseleccion: "preselección" };

/** ¿Cobra por honorarios hoy? Es el vínculo guardado, no el que tendrá cuando se aplique su pase. */
export const esPorHonorarios = (vinculo: string | null | undefined): boolean => vinculo === "rxh";

/** Por qué ese día no cuenta como una más del equipo. null = cuenta. */
export function seSumaEl(vinculo: string | null | undefined, v: Ventana | undefined, iso: string): SeSuma | null {
  if (estaDePrueba(vinculo)) return "preseleccion";
  if (v?.entra_por === "pase" && v.desde) return iso < v.desde ? "honorarios" : null;
  return esPorHonorarios(vinculo) ? "honorarios" : null;
}

/** Lo mismo para toda la semana: solo si es así TODOS los días. Quien pasa a planilla a la mitad se distingue día por día. */
export function seSumaTodaLaSemana(vinculo: string | null | undefined, v: Ventana | undefined, dias: readonly string[]): SeSuma | null {
  const porDia = dias.map((d) => seSumaEl(vinculo, v, d));
  return porDia.length > 0 && porDia.every((x) => x === porDia[0]) ? porDia[0] : null;
}

/** Cuántas personas tienen esa semana al menos un día en que no cuentan. */
export function cuantasSeSuman(
  personas: readonly { id: string; vinculo: string | null }[],
  ventanas: ReadonlyMap<string, Ventana>,
  dias: readonly string[],
): Record<SeSuma, number> {
  const n: Record<SeSuma, number> = { honorarios: 0, preseleccion: 0 };
  for (const p of personas) {
    const motivo = dias.map((d) => seSumaEl(p.vinculo, ventanas.get(p.id), d)).find((x) => x !== null);
    if (motivo) n[motivo] += 1;
  }
  return n;
}

/** «3 por honorarios y 1 en preselección». Vacío si no hay nadie. */
export function textoDeQuienesSeSuman(n: Record<SeSuma, number>): string {
  return [
    ...(n.honorarios ? [`${n.honorarios} por honorarios`] : []),
    ...(n.preseleccion ? [`${n.preseleccion} en preselección`] : []),
  ].join(" y ");
}
