// «CÓMO VA TU PAGO» SE CALCULA UNA VEZ POR VISITA, NO CADA VEZ QUE SE VUELVE A MIRAR
//
// QUÉ PROMETE
//   `crearPagoEnVivo(supabase)` da un calculador para UNA visita a «Lo mío». Si dos piezas piden el pago de la
//   misma persona y el mismo periodo, y el cálculo anterior salió hace menos de un minuto —o todavía no vuelve—,
//   comparten ese cálculo. Pasado el minuto se calcula de nuevo. Un cálculo que falló no se guarda: el siguiente
//   que lo pida vuelve a intentar.
//
// POR QUÉ EXISTE (medido en producción, 2026-12-22)
//   `fn_planilla_calcular_persona` corre el motor de planilla: 527 ms de media en la base. La tarjeta «Cómo va tu
//   pago» del Resumen la pedía cada vez que se montaba —al abrir «Lo mío», y otra vez cada vez que la persona
//   volvía al Resumen desde otra sección— y «Tus últimos periodos», en Historial, la pedía de nuevo para el mismo
//   periodo.
//
// LO QUE NO HACE, A PROPÓSITO
//   * No pospone el cálculo. La cifra se ve apenas se abre «Lo mío» —el Resumen es la sección con la que abre—,
//     así que se sigue calculando al entrar. Posponerlo cambiaría lo que la persona ve.
//   * No dura más que la visita. El calculador nace con la pantalla y muere con ella: quien sale a firmar su bono
//     de cumpleaños, su declaración de ruta o a ver su boleta deja esta pantalla, y al volver el pago se calcula
//     de nuevo. Por eso NO es una memoria del módulo: una cifra guardada ahí seguiría en pantalla después de algo
//     que la persona misma acaba de hacer.
//   * No sirve a `/mio/boleta`. Ese es el documento, y calcula siempre.
//
// LO QUE CAMBIA PARA QUIEN MIRA
//   Si marca en el terminal y, sin salir de «Lo mío», cambia de sección y vuelve al Resumen dentro del mismo
//   minuto, ve la cifra de antes de marcar; pasado el minuto, o al recargar, la nueva. Antes la veía al volver.
//   Es el mismo minuto que ya vale un contador del menú (`VIGENCIA_CONTADORES_MS`, `use-pulso-contadores.ts`).
//
// SE ROMPE SI
//   Alguien lo vuelve una memoria del módulo, o le sube la vigencia sin leer lo de arriba.

import type { ClienteCayla } from "@cayla-dynamic/database";
import { crearLectorCompartido, type LectorCompartido } from "./lector-compartido";

/** Cuánto vale un cálculo del pago sin volver a pedirlo, dentro de una misma visita a «Lo mío». */
export const VIGENCIA_MI_PAGO_MS = 60_000;

/** Lo mismo que contesta `supabase.rpc("fn_planilla_calcular_persona", …)`, en lo que sus llamadores miran. */
export interface RespuestaDePago {
  data: unknown;
  error: { message: string } | null;
}

export interface PagoEnVivo {
  /** El pago de esa persona en ese periodo. Nunca lanza: un fallo vuelve en `error`, como en la consulta directa. */
  calcular(personaId: string, periodoId: string): Promise<RespuestaDePago>;
}

/** El fallo de la base viaja como rechazo para que el lector no lo guarde, y se devuelve tal cual a quien pidió. */
class FalloDeCalculo extends Error {
  constructor(readonly detalle: { message: string }) {
    super(detalle.message);
  }
}

export function crearPagoEnVivo(supabase: ClienteCayla, ahora: () => number = () => Date.now()): PagoEnVivo {
  const lectores = new Map<string, LectorCompartido<unknown>>();

  const lectorDe = (personaId: string, periodoId: string) => {
    const clave = `${personaId}:${periodoId}`;
    let lector = lectores.get(clave);
    if (!lector) {
      lector = crearLectorCompartido<unknown>(async () => {
        const { data, error } = await supabase.rpc("fn_planilla_calcular_persona", { p_persona_id: personaId, p_periodo_id: periodoId });
        if (error) throw new FalloDeCalculo(error);
        return data ?? null;
      }, ahora);
      lectores.set(clave, lector);
    }
    return lector;
  };

  return {
    calcular: (personaId, periodoId) =>
      lectorDe(personaId, periodoId).pedir(ahora() - VIGENCIA_MI_PAGO_MS).then(
        (lectura) => ({ data: lectura.valor, error: null }),
        (e: unknown) => ({ data: null, error: e instanceof FalloDeCalculo ? e.detalle : { message: e instanceof Error ? e.message : String(e) } }),
      ),
  };
}
