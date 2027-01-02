import { GRUPOS } from "@/app/(admin)/admin/nav-items";
import { MODULOS_BANDEJA, type ModuloBandeja } from "./bandeja-fuentes";
import type { GrupoUrgencia } from "./bandeja-urgencia";

// Los módulos de la Bandeja, ordenados como el menú: por área, y adentro en el mismo orden. Hasta el 2026-12-30 eran catorce chips en un orden
// propio, con lo que está al día mezclado con lo que pide algo. El orden se LEE de `GRUPOS`: un módulo que cambia de sitio en el menú cambia aquí.

export interface AreaDeBandeja { area: string; modulos: ModuloBandeja[] }

/** A qué entrada del menú corresponde: el primero de sus `panel` (Preselección vive en Equipo). */
const ENTRADA = new Map(MODULOS_BANDEJA.map((m) => [m.clave, m.panel[0]]));

export function areasDeLaBandeja(modulos: readonly ModuloBandeja[]): AreaDeBandeja[] {
  const areas = GRUPOS.flatMap((g) => {
    const suyos = g.items.flatMap((it) => modulos.filter((m) => ENTRADA.get(m) === it.modulo));
    return g.label && suyos.length > 0 ? [{ area: g.label, modulos: suyos }] : [];
  });
  // Un módulo cuya entrada ya no está en el menú se ve igual: desaparecer de aquí sería leerlo como «no se revisa».
  const puestos = new Set(areas.flatMap((a) => a.modulos));
  const sueltos = modulos.filter((m) => !puestos.has(m));
  return sueltos.length > 0 ? [...areas, { area: "Otros", modulos: sueltos }] : areas;
}

export type EstadoDeModulo = "fallo" | "al_dia" | "vencido" | "hoy" | "tranquilo";
export interface CuentaDeModulo { n: number; vencidos: number; hoy: number; estado: EstadoDeModulo }

/** Cuánto tiene un módulo y qué tan urgente está. Si su consulta falló no se sabe: nunca «Al día» sobre un hueco. */
export function estadoDeModulo(suyos: readonly { urgencia: { grupo: GrupoUrgencia } }[], fallo: boolean): CuentaDeModulo {
  const vencidos = suyos.filter((p) => p.urgencia.grupo === "vencido").length;
  const hoy = suyos.filter((p) => p.urgencia.grupo === "hoy").length;
  const estado = fallo ? "fallo" : suyos.length === 0 ? "al_dia" : vencidos > 0 ? "vencido" : hoy > 0 ? "hoy" : "tranquilo";
  return { n: suyos.length, vencidos, hoy, estado };
}

/** Para la fila que se desliza en el teléfono, donde solo entran dos o tres: lo que está al día, al final. */
export function primeroLoPendiente<M>(modulos: readonly M[], estadoDe: (m: M) => EstadoDeModulo): M[] {
  return [...modulos.filter((m) => estadoDe(m) !== "al_dia"), ...modulos.filter((m) => estadoDe(m) === "al_dia")];
}
