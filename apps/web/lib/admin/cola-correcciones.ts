// ============================================================================
// cola-correcciones.ts — a quién hay que corregirle el día, en una sola lista
// ============================================================================
// QUÉ PROMETE   · juntar lo que antes eran cuatro listas (marcas que el terminal no pudo registrar, días desordenados, salidas
//                 puestas por el sistema y días que ya cuadran) en una cola: una línea por persona y día, con su problema
//                 escrito. Primero lo que hoy se paga mal.
// QUÉ ASUME     · que QUÉ días entran lo deciden `fn_dias_por_revisar` (0547) y `fn_marcas_apartadas` (0304).
// NO DEPENDE DE LA SEMANA · a propósito: un pendiente de hace tres semanas sigue aquí. Si la lista se cortara por semana,
//                 desaparecería sin que nadie lo resolviera.
// ============================================================================
import { TIPO_MARCA_LABELS, type TipoMarca } from "@cayla-dynamic/shared";
import { PROBLEMA_SIN_NOMBRE, problemaDelDia, type MarcaDeSecuencia } from "./problema-del-dia";

/** Un día con marcas sin revisar. `motivo` (0384) dice POR QUÉ está en la lista; null = la base aún no tiene la 0384. */
export type MotivoRevision =
  | "secuencia_imposible"
  | "auto_cierre_sin_confirmar"
  | "sello_sin_levantar"
  // Desde la 0547: la marca está sellada porque el GRUPO de esa persona ya se pagó con el periodo abierto.
  | "grupo_pagado_periodo_abierto";

export interface DiaPorRevisar {
  persona_id: string;
  nombre: string;
  sede: string;
  fecha: string;
  marcas: number;
  periodo_pagado: boolean;
  motivo: MotivoRevision | null;
}

/** Una marca que la persona hizo y el terminal no pudo enviar. No es un marcaje: lo será si alguien la repone. */
export interface MarcaApartada {
  id: string;
  client_uuid: string;
  persona_id: string;
  persona: string;
  sede: string;
  tipo: string;
  timestamp_cliente: string;
  fecha: string;
  ultimo_error: string | null;
  reportada_at: string;
}

export type ClasePendiente = "sin_registrar" | "desordenado" | "por_confirmar" | "aviso";

export interface Pendiente {
  clave: string;
  personaId: string;
  nombre: string;
  sede: string;
  fecha: string;
  clase: ClasePendiente;
  texto: string;
}

/** Lo que se leyó de un día desordenado, ya por jornada (marcas-del-dia.ts). */
export interface MarcasLeidas {
  propias: readonly MarcaDeSecuencia[];
  /** Hay una salida de madrugada de la jornada anterior: por eso la base ve el día roto. */
  conMadrugada: boolean;
  /** Quien mira no ve todas las marcas: alguna se hizo en otra sede. */
  parcial: boolean;
}

export const claveDeDia = (personaId: string, fecha: string) => `${personaId}|${fecha}`;

const ORDEN: Record<ClasePendiente, number> = { sin_registrar: 0, desordenado: 1, por_confirmar: 2, aviso: 3 };

export function armarCola({
  porRevisar,
  apartadas,
  marcas,
  veTodasLasSedes,
}: {
  porRevisar: readonly DiaPorRevisar[];
  apartadas: readonly MarcaApartada[];
  /** Las marcas activas de los días desordenados, por `claveDeDia`. Lo que falte se nombra en general, nunca se calla. */
  marcas: ReadonlyMap<string, MarcasLeidas>;
  /** Administración y DO: a ellos nunca se les dice que hay marcas que no ven. */
  veTodasLasSedes: boolean;
}): { pendientes: Pendiente[]; avisos: Pendiente[] } {
  const cola = new Map<string, Pendiente>();

  const cuantas = new Map<string, number>();
  for (const a of apartadas) {
    const clave = claveDeDia(a.persona_id, a.fecha);
    const n = (cuantas.get(clave) ?? 0) + 1;
    cuantas.set(clave, n);
    cola.set(clave, {
      clave, personaId: a.persona_id, nombre: a.persona, sede: a.sede, fecha: a.fecha, clase: "sin_registrar",
      texto: n === 1 ? `${TIPO_MARCA_LABELS[a.tipo as TipoMarca] ?? "Marca"} sin registrar` : `${n} marcas sin registrar`,
    });
  }

  for (const d of porRevisar) {
    // Un día de un periodo ya pagado no tiene acción posible desde aquí (fn_anular_marcaje lo rechaza): no entra.
    if (d.periodo_pagado) continue;
    const clave = claveDeDia(d.persona_id, d.fecha);
    // Ya está por algo más grave. Resuelto eso, el día vuelve a aparecer con lo que le quede.
    if (cola.has(clave)) continue;
    const base = { clave, personaId: d.persona_id, nombre: d.nombre, sede: d.sede, fecha: d.fecha };
    if (d.motivo === "secuencia_imposible" || d.motivo == null) {
      const leidas = marcas.get(clave);
      const problema = leidas ? problemaDelDia(leidas.propias) : null;
      if (leidas?.parcial && !veTodasLasSedes) cola.set(clave, { ...base, clase: "aviso", texto: "Marcó en otra sede" });
      else if (leidas?.conMadrugada && !problema) cola.set(clave, { ...base, clase: "aviso", texto: "Ya cuadra" });
      else cola.set(clave, { ...base, clase: "desordenado", texto: problema?.corto ?? PROBLEMA_SIN_NOMBRE });
    } else if (d.motivo === "auto_cierre_sin_confirmar") {
      cola.set(clave, { ...base, clase: "por_confirmar", texto: "Salida por confirmar" });
    } else {
      // Un RESTO, no una igualdad: un motivo que la base empiece a devolver y esta pantalla no conozca aparece aquí con un
      // texto general. Con `=== "sello_sin_levantar"` el día desaparecía sin que nada fallara (pasó a punto de pasar con la 0547).
      const texto = d.motivo === "grupo_pagado_periodo_abierto" ? "Su grupo ya se pagó"
        : d.motivo === "sello_sin_levantar" ? "Ya cuadra" : "Día señalado";
      cola.set(clave, { ...base, clase: "aviso", texto });
    }
  }

  const todos = [...cola.values()].sort((a, b) =>
    ORDEN[a.clase] - ORDEN[b.clase] || b.fecha.localeCompare(a.fecha) || a.nombre.localeCompare(b.nombre, "es"));
  return { pendientes: todos.filter((p) => p.clase !== "aviso"), avisos: todos.filter((p) => p.clase === "aviso") };
}

/** El que sigue después de resolver `clave`: el primero de la cola que no sea ese mismo día. */
export function siguientePendiente(pendientes: readonly Pendiente[], clave: string): Pendiente | null {
  return pendientes.find((p) => p.clave !== clave) ?? null;
}

/** Los días desordenados, en grupos chicos: cada grupo es una consulta y ninguna se acerca al tope de 1000 filas. */
export function enTandas<T>(lista: readonly T[], tamano: number): T[][] {
  return Array.from({ length: Math.ceil(lista.length / tamano) }, (_, i) => lista.slice(i * tamano, (i + 1) * tamano));
}

