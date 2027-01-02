// Renovación que se prepara sola: las reglas sin pantalla. La base decide a quién se le puede preparar (0633);
// esto arma las fechas, dice en palabras por qué no, y escribe la carta de no renovación.
import { EMPRESA } from "@cayla-dynamic/shared";
import { escapeHtml, formatearFecha } from "./contrato-texto";

export interface FilaRenovacion {
  persona_id: string;
  persona: string;
  cargo: string | null;
  sede_id: string;
  sede: string;
  vence: string;
  propuesta: boolean | null;
  propuesta_motivo: string | null;
  propuesta_por: string | null;
  decision: "renovar" | "no_renovar" | null;
  meses: number;
  bloqueo: string | null;
  borrador_id: string | null;
  borrador_liberado: boolean | null;
  borrador_firmado: boolean | null;
}

/** Desde cuántos días antes se prepara el borrador (lo mismo que exige la base). */
export const DIAS_PARA_PREPARAR = 30;

const BLOQUEOS: Record<string, string> = {
  vencido: "El contrato ya venció: revísalo a mano (art. 77).",
  ya_hay_borrador: "Ya hay un contrato de renovación sin firmar.",
  sin_firma: "El contrato que vence no está firmado.",
  maximo_3_anios: "La renovación pasaría los 3 años a plazo fijo desde su ingreso.",
  faltan_datos: "Faltan DNI, nombre legal, domicilio o sueldo.",
  bajo_rmv: "El sueldo está por debajo de la remuneración mínima.",
  sin_causa: "Falta la causa objetiva de su sede.",
  causa_vieja: "La causa de su sede lleva más de 6 meses sin confirmarse.",
  sin_cargo: "Falta el cargo en su ficha.",
  sin_firmante: "Falta configurar quién firma por CAYLA.",
  sin_funciones: "No hay funciones: genera este primer contrato a mano.",
  jornada_37: "Tiene jornada de 37 horas: prepárale el contrato a mano, eligiendo el monto y el reparto.",
};

export function textoBloqueo(codigo: string | null): string {
  if (!codigo) return "";
  return BLOQUEOS[codigo] ?? "No se puede preparar.";
}

const sumarDias = (iso: string, dias: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

/** Los plazos que se ofrecen con un toque, en el formulario de contratos y en Renovaciones. */
export const PLAZOS_EN_MESES = [3, 4, 5, 6, 12] as const;

/** El plazo con que abre un contrato o una renovación (un convenio abre con 3). */
export const PLAZO_BASE_MESES = 6;

/**
 * Último día de un plazo que empieza en `inicio`: la víspera del aniversario.
 * Recorta a fin de mes igual que Postgres, que es quien valida la renovación.
 */
export function finDePlazo(inicio: string, meses: number): string {
  const d = new Date(`${inicio}T00:00:00Z`);
  const dia = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + meses);
  if (d.getUTCDate() !== dia) d.setUTCDate(0);
  return sumarDias(d.toISOString().slice(0, 10), -1);
}

/** Cuál de los plazos ofrecidos va de `inicio` a `fin`, o `null` si ninguno (otra fecha, o vacía). */
export function plazoDe(inicio: string, fin: string): number | null {
  if (!inicio || !fin) return null;
  return PLAZOS_EN_MESES.find((m) => finDePlazo(inicio, m) === fin) ?? null;
}

/** Empieza al día siguiente del vencimiento y dura `meses`. */
export function fechasDeRenovacion(vence: string, meses: number): { inicio: string; fin: string } {
  const inicio = sumarDias(vence, 1);
  return { inicio, fin: finDePlazo(inicio, meses) };
}

export function tocaPreparar(f: FilaRenovacion, hoy: string): boolean {
  return f.decision === "renovar" && !f.bloqueo && !f.borrador_id && f.vence <= sumarDias(hoy, DIAS_PARA_PREPARAR);
}

/**
 * En qué va cada vencimiento. «pendiente» es lo único que espera una decisión o un paso de DO.
 *
 * Quien ya tiene su contrato nuevo, aunque se haya hecho a mano y nadie haya tocado «Renovar», no está por decidir:
 * le falta la firma, y eso se sigue en «Para atender». Preguntar otra vez lo resuelto llenaba la pestaña.
 */
export type SituacionRenovacion = "pendiente" | "con_contrato" | "no_continua";

export function situacionDeRenovacion(f: FilaRenovacion): SituacionRenovacion {
  if (f.decision === "no_renovar") return "no_continua";
  if (f.borrador_id) return f.borrador_liberado || f.borrador_firmado ? "con_contrato" : "pendiente";
  return f.bloqueo === "ya_hay_borrador" ? "con_contrato" : "pendiente";
}

/** Las sedes que necesitan su causa escrita: solo donde queda alguien por renovar sin contrato. */
export function sedesQuePidenCausa(filas: readonly FilaRenovacion[]): [string, string][] {
  return [...new Map(filas.filter((f) => situacionDeRenovacion(f) === "pendiente" && !f.borrador_id).map((f) => [f.sede_id, f.sede] as const)).entries()];
}

/** Aviso escrito de no renovación (Reglamento 8.6). Sin motivo: el contrato se extingue por su plazo. */
export function cartaNoRenovacion(d: { nombre: string; sede: string; vence: string; hoy: string; firmante: string; cargoFirmante: string }): string {
  return `
  <article class="contrato">
    <p>${escapeHtml(d.sede)}, ${formatearFecha(d.hoy)}</p>
    <p>Sr(a). ${escapeHtml(d.nombre)}<br/>Presente.</p>
    <h3>Comunicación de no renovación de contrato</h3>
    <p>Le comunicamos que su contrato de trabajo sujeto a modalidad con ${EMPRESA.nombre} vence el
    ${formatearFecha(d.vence)} y no será renovado. En consecuencia, la relación laboral se extingue en esa fecha por
    cumplimiento del plazo, conforme al artículo 16, inciso c), del Texto Único Ordenado del Decreto Legislativo N.° 728.</p>
    <p>Sus beneficios sociales, su certificado de trabajo y la constancia de cese se le entregarán conforme a ley.</p>
    <p>Le agradecemos el trabajo realizado.</p>
    <p><br/><br/>______________________________<br/>${escapeHtml(d.firmante)}<br/>${escapeHtml(d.cargoFirmante)} · ${EMPRESA.nombre}</p>
    <p><br/><br/>______________________________<br/>Recibido por ${escapeHtml(d.nombre)} — fecha:</p>
  </article>`;
}
