// CONTRATOS — en qué BANDA de urgencia cae cada persona (variante C, elegida por Felipe el 2026-10-19).
//
// `fn_contratos_tablero` ya ordena y clasifica (estado por persona); lo que esta pantalla escondía entre un
// select de 12 opciones, 4 casillas y 5 pestañas era el ORDEN. Aquí se dice una sola vez, con tres reglas que
// Felipe decidió y que NO tocan ningún estado legal (art. 77, qué cuenta como firmado, adendum…):
//
//   · «Vence pronto» es la ventana que ya cuenta la base —60 días—, no los 30 que decía la tarjeta.
//   · «En papel» (sin fila en `contratos_generados` pero con fecha de fin en la ficha: se firmó antes del
//     generador) es HISTORIA, no urgencia: va a «Al día». Mezclarlos con lo urgente llenaba el aviso de cosas
//     que no hay que hacer hoy, y un aviso así se aprende a ignorar.
//   · «Sin contrato registrado» (ni fila ni fecha) SÍ pide atención: no se sabe de ningún contrato.

export type Banda = "paso" | "pronto" | "firma" | "sin_contrato" | "al_dia" | "se_va";

/**
 * De la más urgente a la menos. «se_va» es quien no continúa, aparte de quien sigue: hasta el 2026-12-19 estaban
 * juntos en «Al día», y el único contrato de 2027 ya firmado se perdía entre ocho personas que se iban.
 */
export const ORDEN_BANDAS: readonly Banda[] = ["paso", "pronto", "firma", "sin_contrato", "al_dia", "se_va"];

/** ¿Hay algo que hacer hoy? Es el número de «Para atender»; lo demás vive en la pestaña «Al día». */
export const pideAtencion = (b: Banda): boolean => b !== "al_dia" && b !== "se_va";

export const TEXTO_BANDA: Record<Banda, { titulo: string; ayuda: string }> = {
  paso: { titulo: "Ya pasó el plazo", ayuda: "El contrato terminó y la persona sigue marcando: el art. 77 corre solo." },
  pronto: { titulo: "Vence en los próximos 60 días", ayuda: "Hay que decidir si se renueva, y redactarlo, antes de la fecha." },
  firma: { titulo: "Falta la firma o la copia", ayuda: "El contrato existe pero no está firmado, o falta entregarle su copia." },
  sin_contrato: { titulo: "Sin contrato registrado", ayuda: "Ni un documento ni una fecha de fin anotada: no se sabe de ningún contrato." },
  al_dia: { titulo: "Al día", ayuda: "Vigentes, sin vencimiento y los firmados en papel antes del generador." },
  se_va: { titulo: "No continúan", ayuda: "Ya está decidido. Trabajan hasta su último día; ese día se registra su baja en Equipo." },
};

export function bandaDe(f: {
  estado: string;
  fecha_fin_contrato: string | null;
  dias_restantes?: number | null;
  /** DO decidió «no renovar» ESA fecha de fin (0633). */
  no_continua?: boolean;
}): Banda {
  // Ya se sabe que se va: en un contrato firmado por vencer no queda nada que decidir hasta su último día.
  // Solo si está firmado: si falta la firma se sigue pidiendo (un plazo sin firma puede presumirse indefinido),
  // y pasada la fecha vuelve a gritar (art. 77).
  // El contrato en papel (sin fila, con su fecha en la ficha) está firmado igual: también se va.
  const firmado = f.estado === "por_vencer" || (f.estado === "sin_contrato" && f.fecha_fin_contrato !== null);
  if (f.no_continua === true && firmado) {
    // «En papel» es historia solo mientras no venza: quien debía irse y sigue de alta pasada su fecha no está al día.
    return (f.dias_restantes ?? -1) >= 0 ? "se_va" : "paso";
  }
  switch (f.estado) {
    case "desnaturalizado":
    case "vencido":
      return "paso";
    case "por_vencer":
      return "pronto";
    case "sin_firmar":
    case "tramite_pendiente":
      return "firma";
    case "sin_contrato":
      // Con fecha de fin en la ficha: se firmó en papel antes del generador. Historia, no urgencia.
      return f.fecha_fin_contrato !== null ? "al_dia" : "sin_contrato";
    default:
      return "al_dia"; // ok, sin_vencimiento y cualquier estado nuevo que la base agregue (lo seguro es no gritar)
  }
}

/** Cuántos contratos vencen EL MISMO día, si son 3 o más (el racimo): `null` si no hay. */
export function racimoDeVencimientos(fechas: readonly (string | null)[], minimo = 3): { fecha: string; cuantos: number } | null {
  const m = new Map<string, number>();
  for (const f of fechas) if (f) m.set(f, (m.get(f) ?? 0) + 1);
  const mejor = [...m.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  return mejor && mejor[1] >= minimo ? { fecha: mejor[0], cuantos: mejor[1] } : null;
}

/**
 * Lo que vence, visto desde el dashboard: ¿falta decidir algo, o ya se decidió? (Felipe, 2026-12-18)
 *
 * La tarjeta «Contratos a plazo fijo» leía solo la fecha de fin (0144) y no sabía de «No continúa» ni de las
 * renovaciones ya preparadas: el 31 de diciembre sonaban 17 alarmas cuando siete ya no seguían y varias ya
 * tenían su contrato nuevo. Un aviso que suena por lo ya resuelto se aprende a ignorar.
 *
 *   · «no_continua»: DO decidió «No renovar» ESA fecha de fin (0633: la decisión es por persona y vencimiento).
 *   · «renueva»: ya existe un contrato vivo que empieza después del vencimiento. Mientras esté en esta tarjeta le
 *     falta la FIRMA: firmarlo mueve `fecha_fin_contrato` (0430) y la persona sale de la consulta. Por eso no es
 *     alarma pero tampoco «todo bien»: se cuenta aparte, como trabajo pendiente.
 *   · «Renovar» decidido SIN contrato que siga (el borrador no se pudo preparar, o se anuló) sigue «por_decidir»:
 *     la decisión sola no evita el art. 77; hace falta el contrato. Revisión adversarial del 2026-12-18.
 *   · Pasada la fecha con la persona todavía de alta vuelve a «por_decidir», decida lo que se haya decidido:
 *     el art. 77 corre solo (mismo criterio que `bandaDe`).
 */
export type Continuidad = "por_decidir" | "renueva" | "no_continua";

export function continuidadDe(
  c: { persona_id: string; fecha_fin_contrato: string; dias_restantes: number },
  datos: {
    /** «persona|vence» → decisión de `renovaciones_decision`. */
    decisiones: ReadonlyMap<string, "renovar" | "no_renovar">;
    /** Contratos vivos (sin anular) que todavía no empezaron. */
    siguientes: readonly { persona_id: string; fecha_inicio: string }[];
  },
): Continuidad {
  if (c.dias_restantes < 0) return "por_decidir";
  const decision = datos.decisiones.get(`${c.persona_id}|${c.fecha_fin_contrato}`);
  if (decision === "no_renovar") return "no_continua";
  const sigue = datos.siguientes.some((s) => s.persona_id === c.persona_id && s.fecha_inicio > c.fecha_fin_contrato);
  return sigue ? "renueva" : "por_decidir";
}
