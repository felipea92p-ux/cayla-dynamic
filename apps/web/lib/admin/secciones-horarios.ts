// Las cuatro secciones de «Horarios» y sus rutas (ADR 0010, 2026-12-26).
//
// Hasta ese día eran cuatro renglones del menú —Turnos, Horarios, Disponibilidad y Cambios de horario— para partes de
// una misma pregunta: quién trabaja y a qué hora. Cada una sigue siendo su propia pantalla, con su ruta, para poder
// enlazarla y para que abrir una no cargue las otras tres. La ruta de cada sección se escribe solo acá.
//
// Desde el 2026-12-29 son tres pestañas (punto 19): con la misma tabla en las dos, «Horario base» parecía una copia de «Semana». Ahora es
// «Siempre», la otra posición de un interruptor dentro de Semana. Su ruta no cambió: la Bandeja, Desempeño y Planilla siguen llegando.

export type SeccionHorarios = "semana" | "base" | "disponibilidad" | "historial";

export const RUTA_HORARIOS: Record<SeccionHorarios, string> = {
  semana: "/admin/horarios",
  base: "/admin/horarios/base",
  disponibilidad: "/admin/horarios/disponibilidad",
  historial: "/admin/horarios/historial",
};

export const NOMBRE_SECCION: Record<SeccionHorarios, string> = {
  semana: "Semana",
  base: "Siempre",
  disponibilidad: "Disponibilidad",
  historial: "Historial",
};

/** Las pestañas. */
export const SECCIONES_HORARIOS: readonly SeccionHorarios[] = ["semana", "disponibilidad", "historial"];
/** La pestaña que se enciende en cada sección. */
export const pestanaDe = (s: SeccionHorarios): SeccionHorarios => (s === "base" ? "semana" : s);

/** Los mensajes de la base (0650) nombran la pestaña de antes: se dicen con el nombre que hoy está en la pantalla. */
export const conNombresDeHoy = (texto: string): string => texto.replace(/(en )«?Horario base»?/g, `$1«${NOMBRE_SECCION.base}»`);

/** Los parámetros de la dirección, como los entrega Next. */
export type Parametros = Record<string, string | string[] | undefined>;

/** La ruta nueva con los mismos parámetros que traía la vieja. */
export function conParametros(ruta: string, parametros: Parametros): string {
  const sp = new URLSearchParams();
  for (const [clave, valor] of Object.entries(parametros)) {
    for (const v of Array.isArray(valor) ? valor : [valor]) if (v !== undefined) sp.append(clave, v);
  }
  const cola = sp.toString();
  return cola ? `${ruta}?${cola}` : ruta;
}
