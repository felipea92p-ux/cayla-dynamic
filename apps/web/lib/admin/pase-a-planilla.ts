// ============================================================================
// El pase de honorarios a planilla (0639): tipos y textos
// ============================================================================
// QUÉ PROMETE
//   Decir en palabras lo que la base ya decidió: desde qué fechas puede pasar
//   una persona a planilla, qué periodo se paga por cuál vínculo en cada una y
//   qué hay que esperar para que el pase se aplique.
//
// QUÉ ASUME
//   Que las reglas viven en la base (`fn_pase_a_planilla_revisar`). Aquí no se
//   calcula ninguna fecha posible ni se decide si un pase se puede aplicar:
//   solo se redacta. Sin React ni Supabase, para probarlo con vitest.
// ============================================================================

import { sumarDias } from "@cayla-dynamic/shared";
import { isoADiaMesAnio } from "@/lib/admin/planilla/formato";

/** Las tres clases de fecha en que puede empezar un pase. No hay una cuarta: ver la 0639. */
export type ClaseDeFecha = "primer_dia" | "inicio_de_periodo" | "periodo_siguiente";

export interface PeriodoPorPagar {
  fecha_ini: string;
  fecha_fin: string;
}

/** Una fila de `fn_pase_a_planilla_opciones`: una fecha en que la persona puede empezar por planilla. */
export interface OpcionDePase {
  desde: string;
  clase: ClaseDeFecha;
  /** El periodo de pago que contiene la fecha, si ya está creado. */
  periodo_ini: string | null;
  periodo_fin: string | null;
  /** Periodos anteriores a la fecha que falta pagar del todo (honorarios y planilla). */
  por_pagar: PeriodoPorPagar[];
  falta_fecha: boolean;
  aplicable_hoy: boolean;
  /**
   * `null` si la fecha se puede elegir. `pago_marcado` si lo único que la bloquea es que la persona ya figura
   * marcada como pagada en `choca_ini`–`choca_fin`: se muestra sin poder elegirse, porque tiene salida.
   */
  imposible: string | null;
  choca_ini: string | null;
  choca_fin: string | null;
}

export type EstadoPase =
  | "lista"
  | "espera_pago"
  | "espera_fecha"
  | "imposible"
  | "ya_no_es_honorarios"
  | "aplicado";

/** Una fila de `fn_pases_a_planilla_tablero`. */
export interface FilaPase {
  id: string;
  persona_id: string;
  persona: string;
  sede: string;
  desde: string;
  clase: ClaseDeFecha | null;
  estado: EstadoPase;
  /** Por qué ya no se puede aplicar, cuando `estado` es `imposible`. */
  imposible: string | null;
  /** El periodo con el que choca, cuando lo que estorba es un pago ya hecho. */
  choca_ini: string | null;
  choca_fin: string | null;
  por_pagar: PeriodoPorPagar[];
  falta_fecha: boolean;
  programado_at: string;
  programado_por: string;
  aplicado_at: string | null;
  /** Lo aplicó la tarea de la madrugada, no una persona con el botón. */
  aplicado_solo: boolean;
}

type VarianteInsignia = "neutral" | "alerta" | "advertencia" | "positivo" | "informativo";

export const ESTADO_PASE: Record<EstadoPase, { texto: string; variante: VarianteInsignia }> = {
  lista: { texto: "Lista para aplicar", variante: "positivo" },
  espera_pago: { texto: "Espera el pago del periodo", variante: "informativo" },
  espera_fecha: { texto: "Espera su fecha", variante: "informativo" },
  imposible: { texto: "No se puede aplicar", variante: "alerta" },
  ya_no_es_honorarios: { texto: "Ya no es por honorarios", variante: "advertencia" },
  aplicado: { texto: "Pasó a planilla", variante: "positivo" },
};

/** Un pase que todavía espera algo: es el que ocupa a la persona y el que se puede cancelar. */
export const paseAbierto = (p: Pick<FilaPase, "estado">): boolean => p.estado !== "aplicado";

/** Quiénes tienen un pase que va a llegar solo. Uno imposible no resuelve nada: la persona sigue pidiendo atención. */
export const personasConPaseEnMarcha = (pases: readonly Pick<FilaPase, "persona_id" | "estado">[]): Set<string> =>
  new Set(pases.filter((p) => paseAbierto(p) && p.estado !== "imposible").map((p) => p.persona_id));

/** El pase abierto de una persona, si lo tiene. La base garantiza que es uno solo. */
export function paseDe<T extends Pick<FilaPase, "persona_id" | "estado">>(
  pases: readonly T[],
  personaId: string,
): T | null {
  return pases.find((p) => p.persona_id === personaId && paseAbierto(p)) ?? null;
}

/** Cómo va el contrato de trabajo de quien pasa a planilla. */
export type ContratoDelPase = "falta" | "por_firmar" | "firmado";

/**
 * El contrato de trabajo de esta etapa es el que empieza con el pase o después. Lo anterior fue por
 * honorarios: un contrato de trabajo más viejo es de otra etapa y no cuenta. `contratos`: los de esa
 * persona, sin los anulados.
 */
export function contratoDelPase(
  pase: Pick<FilaPase, "desde">,
  contratos: readonly { fecha_inicio: string; fecha_firma: string | null }[],
): ContratoDelPase {
  const suyos = contratos.filter((c) => c.fecha_inicio >= pase.desde);
  if (suyos.length === 0) return "falta";
  return suyos.some((c) => c.fecha_firma !== null) ? "firmado" : "por_firmar";
}

/** Lo que dice el panel del pase sobre ese contrato. */
export function textoContratoDelPase(c: ContratoDelPase): string {
  if (c === "falta") return "Su contrato de trabajo todavía no está generado.";
  if (c === "por_firmar") return "Su contrato de trabajo está generado y falta firmarlo.";
  return "Su contrato de trabajo ya está firmado.";
}

/**
 * El pase que decide cómo nace el contrato de trabajo que falta: con él, el contrato es «nuevo» y empieza
 * el día del pase, no el día que la persona ingresó. Vale el pase abierto y el ya aplicado (la base lo
 * entrega catorce días). `null` si no tiene pase o si ese contrato ya existe.
 */
export function paseParaContrato<T extends Pick<FilaPase, "persona_id" | "estado" | "desde">>(
  pases: readonly T[],
  personaId: string,
  contratos: readonly { fecha_inicio: string; fecha_firma: string | null }[],
): T | null {
  const pase = paseDe(pases, personaId) ?? pases.find((p) => p.persona_id === personaId) ?? null;
  return pase && contratoDelPase(pase, contratos) === "falta" ? pase : null;
}

/** «Desde su primer día, el 03/12/2026». */
export function tituloDeOpcion(o: Pick<OpcionDePase, "clase" | "desde">): string {
  const dia = isoADiaMesAnio(o.desde);
  if (o.clase === "primer_dia") return `Desde su primer día, el ${dia}`;
  if (o.clase === "inicio_de_periodo") return `Desde el inicio del periodo, el ${dia}`;
  return `Desde el periodo que viene, el ${dia}`;
}

/** Qué se paga por planilla y qué por honorarios si se elige esa fecha. */
export function consecuenciaDeOpcion(o: Pick<OpcionDePase, "clase" | "desde" | "periodo_ini" | "periodo_fin">): string {
  if (o.clase === "primer_dia") {
    return "Todo lo que trabajó se paga por planilla. No necesita contrato de locación ni recibo por honorarios.";
  }
  if (o.clase === "inicio_de_periodo" && o.periodo_ini && o.periodo_fin) {
    return `El periodo del ${isoADiaMesAnio(o.periodo_ini)} al ${isoADiaMesAnio(o.periodo_fin)} se paga entero por planilla. Los anteriores quedan como se pagaron, por honorarios.`;
  }
  return `Lo trabajado hasta el ${isoADiaMesAnio(sumarDias(o.desde, -1))} se paga por honorarios. Desde el ${isoADiaMesAnio(o.desde)}, por planilla.`;
}

function listaDePeriodos(periodos: readonly PeriodoPorPagar[]): string {
  const tramos = periodos.map((p) => `del ${isoADiaMesAnio(p.fecha_ini)} al ${isoADiaMesAnio(p.fecha_fin)}`);
  if (tramos.length === 1) return `el periodo ${tramos[0]}`;
  return `los periodos ${tramos.slice(0, -1).join(", ")} y ${tramos[tramos.length - 1]}`;
}

/**
 * Cuándo se aplica un pase: en el momento, en su fecha, o cuando lo anterior esté pagado del todo. Vale igual
 * para una opción que todavía no se eligió y para un pase ya programado.
 */
export function cuandoSeAplica(p: Pick<OpcionDePase, "desde" | "por_pagar" | "falta_fecha">): string {
  const pagado = p.por_pagar.length === 1 ? "esté pagado del todo" : "estén pagados del todo";
  if (p.por_pagar.length === 0) {
    return p.falta_fecha ? `Se aplica sola el ${isoADiaMesAnio(p.desde)}.` : "Se aplica en el momento.";
  }
  const cuando = `cuando ${listaDePeriodos(p.por_pagar)} ${pagado}: honorarios y planilla`;
  return p.falta_fecha
    ? `Se aplica sola desde el ${isoADiaMesAnio(p.desde)}, ${cuando}.`
    : `Se aplica sola ${cuando}.`;
}

/** «del 29/11/2026 al 28/12/2026», o «desde el 29/11/2026» si la base no dijo con qué periodo choca. */
function periodoQueChoca(p: { desde: string; choca_ini: string | null; choca_fin: string | null }): string {
  return p.choca_ini && p.choca_fin
    ? `En el periodo del ${isoADiaMesAnio(p.choca_ini)} al ${isoADiaMesAnio(p.choca_fin)}`
    : `Desde el ${isoADiaMesAnio(p.desde)}`;
}

/**
 * Por qué una fecha que se ofrece no se puede elegir todavía. Hoy solo hay un motivo: la persona ya figura marcada
 * como pagada en ese periodo (el «ya le transferí» de Planilla). `null` si la fecha se puede elegir.
 */
export function bloqueoDeOpcion(o: Pick<OpcionDePase, "imposible" | "desde" | "choca_ini" | "choca_fin">): string | null {
  if (o.imposible === null) return null;
  return `${periodoQueChoca(o)} ya figura marcada como pagada. Si ese pago no se hizo, desmárcalo en Planilla y vuelve aquí.`;
}

/** Por qué un pase ya programado dejó de poder aplicarse, y qué hacer. */
export function textoImposible(p: Pick<FilaPase, "imposible" | "desde" | "choca_ini" | "choca_fin">): string {
  const dia = isoADiaMesAnio(p.desde);
  if (p.imposible === "mes_con_pago") {
    return `${periodoQueChoca(p)} ya hay pagos hechos: aplicarlo dejaría a la persona pagada a medias. Cancela este pase y programa otro.`;
  }
  if (p.imposible === "pago_marcado") {
    return `${periodoQueChoca(p)} ya figura marcada como pagada. Si ese pago no se hizo, desmárcalo en Planilla; si se hizo, cancela este pase y programa otro.`;
  }
  if (p.imposible === "a_mitad_de_periodo") {
    return `El ${dia} quedó a mitad de un periodo de pago. Cancela este pase y programa otro.`;
  }
  return "Este pase ya no se puede aplicar. Cancélalo y programa otro.";
}

/** La línea que explica en qué está un pase programado. */
export function situacionDelPase(p: FilaPase): string {
  if (p.estado === "aplicado") {
    return p.aplicado_solo ? "Se aplicó sola, a nombre de quien la programó." : "Aplicada.";
  }
  if (p.estado === "ya_no_es_honorarios") {
    return "La persona ya no figura por honorarios, así que este pase no se va a aplicar. Cancélalo.";
  }
  if (p.estado === "imposible") return textoImposible(p);
  if (p.estado === "lista") return "Ya se puede aplicar. Si nadie lo hace antes, se aplica sola esta madrugada.";
  return `${cuandoSeAplica(p)} Hasta entonces sigue por honorarios.`;
}

/**
 * «Renovación» no existe para quien pasa de honorarios a planilla y todavía no tiene su contrato de trabajo: no
 * hay contrato de trabajo que renovar. Su primer contrato es «nuevo» (decisión de Felipe, 2026-12-17). Los demás
 * tipos se respetan: Desarrollo Organizacional puede elegirle un indefinido.
 *
 * Es un valor DERIVADO a propósito, como el convenio de una practicante: el tipo que la pantalla propone por
 * defecto sale de la fecha de ingreso, y corregirlo con otro `setState` dejaría un instante con el tipo equivocado.
 */
export function tipoDeContratoConPase<T extends string>(tipo: T, tienePaseSinContrato: boolean): T | "nuevo" {
  return tienePaseSinContrato && tipo === "renovacion" ? "nuevo" : tipo;
}
