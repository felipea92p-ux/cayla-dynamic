// Los dos avisos del formulario de Contratos para la variante «jornada de 37 horas».
// Viven aquí, y no dentro de la pantalla, para poder probarlos sin montarla
// (`tests/contrato-jornada-37-avisos.test.ts`) y para que la casilla y el aviso que la nombra
// no puedan decir dos cosas distintas.
import { HORAS_SEMANALES_JORNADA_37 } from "./contrato-texto";

/** Lo que dice la casilla del paso de vigencia. El aviso de renovación la cita con estas mismas palabras. */
export const ETIQUETA_CASILLA_JORNADA_37 = `Jornada de ${HORAS_SEMANALES_JORNADA_37} horas, con remuneración fija y sin movilidad ni educación`;

/**
 * Qué decirle a quien prepara A MANO una renovación de alguien cuyo contrato anterior era de 37 horas
 * y no ha marcado la casilla; `null` si no hay nada que decir.
 *
 * Por qué hace falta: la renovación automática salta a quien firmó esta jornada (`jornada_37` en
 * renovaciones.ts) para no devolverla en silencio a las 48 horas, y la deja para que la prepare una
 * persona. Esa persona abre el formulario con la casilla sin marcar, y si genera así el contrato sale
 * el normal. NO se marca sola: qué jornada se firma lo decide quien prepara el papel, con el monto y el
 * reparto que eligió; el aviso solo hace imposible no enterarse.
 *
 * Solo una renovación: un contrato nuevo, un indefinido, un adendum y un convenio no continúan una
 * jornada pactada antes.
 */
export function avisoRenovacionA37(o: { tipo: string; anteriorEra37: boolean; marcadaAhora: boolean }): string | null {
  if (o.tipo !== "renovacion" || !o.anteriorEra37 || o.marcadaAhora) return null;
  return `Su contrato anterior era de ${HORAS_SEMANALES_JORNADA_37} horas: marca «${ETIQUETA_CASILLA_JORNADA_37}» o saldrá el contrato normal de 48 horas.`;
}

/**
 * El aviso de la ficha, mientras la casilla está marcada. El contrato de 37 horas dice que movilidad,
 * educación y bono de cumpleaños dejan de pagarse; el papel no cambia la ficha, y la planilla paga lo
 * que la ficha dice. Apagarlos ANTES de la firma le quitaría plata a quien todavía no firmó la renuncia,
 * así que el orden es el del aviso: primero firma, después se apaga.
 * Sin montos (ver tests/novedades.test.ts para el mismo criterio en lo que baja al navegador).
 */
export const AVISO_FICHA_37 = {
  titulo: "La planilla sigue pagando movilidad, educación y bono de cumpleaños.",
  texto:
    "El contrato dirá que desde esa fecha no se pagan, pero este contrato no cambia la ficha: la planilla los paga mientras " +
    "la ficha los tenga. Apágalos en la ficha (Equipo) después de que firme, no antes.",
} as const;
