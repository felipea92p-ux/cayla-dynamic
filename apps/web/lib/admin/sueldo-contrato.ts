// El sueldo que dice un contrato depende de CUÁNDO rige, no de cuándo se redacta.
//
// El generador tomaba el tramo abierto de `asignaciones_salario` sin mirar la
// fecha de inicio. La escala con fecha (tabla `escala_salarial_fechada`, 0635)
// se decide antes de poder aplicarse a los sueldos, así que acá se cruzan las
// dos: el tramo que cubre esa fecha y el paso de escala ya vigente en ella.
// Ningún monto se escribe en el código.

export interface TramoSueldo {
  rango: string;
  salario_mensual_soles: number;
  vigente_desde: string;
  vigente_hasta: string | null;
}

export interface PasoEscala {
  /** Código de rango, o `practicante`. */
  rango: string;
  vigente_desde: string;
  monto: number;
  /** Solo sube a quien ya cobra al menos esto. `null` = a todo el rango. */
  desde_sueldo: number | null;
}

export interface QuienCobra {
  practicante: boolean;
  enPlanilla: boolean;
  /** Con jornada reducida manda lo pactado en el convenio: la escala no se aplica sola. */
  jornadaReducida: boolean;
  /** Rango con que se contrata, si no es el de la ficha (p. ej. pasa a Support al empezar el contrato). */
  rangoElegido?: string;
}

export interface SueldosDelContrato {
  alInicio: number;
  cambios: { desde: string; monto: number }[];
}

function sueldoEn(tramos: TramoSueldo[], escala: PasoEscala[], quien: QuienCobra, fecha: string): number | null {
  const porFecha = [...tramos].sort((a, b) => a.vigente_desde.localeCompare(b.vigente_desde));
  const tramo =
    porFecha.filter((t) => t.vigente_desde <= fecha && (t.vigente_hasta === null || t.vigente_hasta >= fecha)).at(-1) ??
    porFecha.find((t) => t.vigente_desde > fecha);
  if (!tramo) return null;

  const sueldo = tramo.salario_mensual_soles;
  const clave = quien.practicante ? (quien.jornadaReducida ? null : "practicante") : quien.enPlanilla ? quien.rangoElegido || tramo.rango : null;
  if (clave === null) return sueldo;

  const paso = escala
    .filter((p) => p.rango === clave && p.vigente_desde <= fecha)
    .sort((a, b) => a.vigente_desde.localeCompare(b.vigente_desde))
    .at(-1);
  if (!paso || (paso.desde_sueldo !== null && sueldo < paso.desde_sueldo)) return sueldo;
  return Math.max(sueldo, paso.monto); // La escala solo sube.
}

/**
 * El monto al inicio y cada cambio conocido mientras dure el contrato
 * (`fin === null`: indefinido). `null` si la persona no tiene sueldo asignado.
 */
export function sueldosDelContrato(
  tramos: TramoSueldo[],
  escala: PasoEscala[],
  quien: QuienCobra,
  inicio: string,
  fin: string | null,
): SueldosDelContrato | null {
  const alInicio = sueldoEn(tramos, escala, quien, inicio);
  if (alInicio === null) return null;

  const fechas = [...escala.map((p) => p.vigente_desde), ...tramos.map((t) => t.vigente_desde)]
    .filter((f) => f > inicio && (fin === null || f <= fin))
    .sort();
  const cambios: SueldosDelContrato["cambios"] = [];
  let anterior = alInicio;
  for (const desde of fechas) {
    const monto = sueldoEn(tramos, escala, quien, desde);
    if (monto !== null && monto !== anterior) {
      cambios.push({ desde, monto });
      anterior = monto;
    }
  }
  return { alInicio, cambios };
}
