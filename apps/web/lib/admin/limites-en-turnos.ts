// ============================================================================
// limites-en-turnos.ts — un turno puesto encima de lo que alguien no puede
// ============================================================================
// PROMETE: decir qué límite aprobado pisa un turno, con sus horas, para avisar a
//          quien lo pone y para listar los que ya están puestos en la semana.
// ASUME:   las filas de fn_disponibilidad_vigente (0584, 0656): solo lo aprobado,
//          ya por fecha; sin horas = todo el día. Horas en minutos desde las 00:00.
// NO HACE: impedir nada. Dynamic avisa y decide la persona.
//
// POR QUÉ (2026-12-29): hasta ese día solo «Sugerir la semana» miraba los límites. Los turnos se ponían a mano, y desde el 7 de diciembre
// los 20 que cayeron en un día con un «No puedo» aprobado lo pisaban, sin que la pantalla dijera nada.
//
// Chocar es cruzarse, aunque sea un cuarto de hora: es la regla con que la sugerencia arma los turnos (sugerencia-turnos.ts). Por eso el texto
// lleva siempre las horas: quien lee «no puede desde las 14:00» sobre un turno que sale 14:15 decide si importa.
// ============================================================================
import { textoDeTramo } from "@/lib/disponibilidad";
import { aHHMM, aMinutos } from "./sugerencia-entrada";
import type { Turno } from "./sugerencia-turnos";

export interface Limite { desde: number; hasta: number }
/** Por `persona|fecha`. */
export type LimitesPorDia = ReadonlyMap<string, readonly Limite[]>;

const DIA_ENTERO: Limite = { desde: 0, hasta: 24 * 60 };

export function limitesPorDia(filas: readonly { persona_id: string; fecha: string; desde: string | null; hasta: string | null; estado: string }[]): LimitesPorDia {
  const out = new Map<string, Limite[]>();
  for (const f of filas) {
    if (f.estado !== "no_puede") continue;
    const k = `${f.persona_id}|${f.fecha}`;
    out.set(k, [...(out.get(k) ?? []), f.desde && f.hasta ? { desde: aMinutos(f.desde), hasta: aMinutos(f.hasta) } : DIA_ENTERO]);
  }
  return out;
}

const enPalabras = (l: Limite) => (l.hasta - l.desde >= DIA_ENTERO.hasta ? "todo el día" : textoDeTramo(aHHMM(l.desde), aHHMM(l.hasta)));

/** «no puede desde las 14:30», «no puede todo el día»; null si el turno no pisa nada. */
export function choqueCon(limites: LimitesPorDia, personaId: string, fecha: string, turno: Turno | null): string | null {
  if (!turno) return null;
  const pisa = (limites.get(`${personaId}|${fecha}`) ?? []).filter((l) => turno.entrada < l.hasta && turno.salida > l.desde);
  return pisa.length > 0 ? `no puede ${pisa.map(enPalabras).join(" ni ")}` : null;
}

export interface TurnoEncima { personaId: string; fecha: string; turno: Turno; limite: string }

/** Los turnos de estos días que pisan un límite, en orden de fecha. Los de días que ya pasaron no se listan: no se pueden arreglar. */
export function turnosEncima(
  turnos: readonly { personaId: string; fecha: string; turno: Turno }[], limites: LimitesPorDia, hoy: string,
): TurnoEncima[] {
  return turnos.flatMap((t) => {
    const limite = t.fecha >= hoy ? choqueCon(limites, t.personaId, t.fecha, t.turno) : null;
    return limite ? [{ ...t, limite }] : [];
  }).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.turno.entrada - b.turno.entrada);
}

/**
 * Para un cambio de varias fechas: cuántos de esos días pisan un límite, y cuál. Los que dicen lo mismo van juntos. `cortado`: el cambio sigue
 * más allá de estas fechas, y la cuenta lo dice.
 */
export function resumenDeChoques(limites: LimitesPorDia, personaId: string, fechas: readonly string[], turno: Turno, cortado = false): string | null {
  const cuantos = new Map<string, number>();
  for (const f of fechas) {
    const c = choqueCon(limites, personaId, f, turno);
    if (c) cuantos.set(c, (cuantos.get(c) ?? 0) + 1);
  }
  if (cuantos.size === 0) return null;
  const partes = [...cuantos].map(([que, n]) => `${n === 1 ? "un día" : `${n} días`} en que ${que}`);
  return `Encima de un límite aprobado${cortado ? ", en los próximos dos meses" : ""}: ${partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`}.`;
}
