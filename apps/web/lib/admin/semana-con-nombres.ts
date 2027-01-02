// ============================================================================
// semana-con-nombres.ts — «Con nombres»: la semana de Turnos hora por hora,
// con quién está en cada hora (2026-11-02)
// ============================================================================
// PROMETE: dada la lista de turnos de UN día (ya resueltos por la cascada de
//          jornada-esperada.ts, en horas decimales), responde para una hora
//          concreta: cuántas operativas hay en su peor momento, cuántas líderes,
//          qué meta rige y quiénes son, con la hora exacta de quien entra o sale
//          dentro de esa hora.
// ASUME:   que quién «cuenta» (operativa) y quién es líder ya lo decidió
//          `cuentaEnCobertura` (packages/shared/src/cobertura-equipo.ts). Esto
//          no vuelve a decidirlo: recibe las dos marcas hechas.
// NO HACE: colores (eso es `estiloDeHora`, de cobertura-turnos.ts) ni leer la
//          base. Solo responde con números y nombres.
//
// POR QUÉ «el peor momento» y no «quién pasa por esa hora». La vista Integrada
// cuenta a cualquiera que toque la media hora; con eso, una hora en la que
// alguien se va a las 13:15 sale «completa» aunque de 13:15 a 14:00 falte gente.
// Esta vista mide la hora en cuatro cuartos y se queda con el MENOR: lo que la
// clienta encuentra en el peor momento de esa hora. Los nombres, en cambio, son
// todos los que pasan por ella, cada uno con su «entra 10:45» o «sale 13:15»
// para que se entienda por qué el número es menor que la lista.
//
// Y lo que queda antes de la primera entrada o después de la última salida del
// día no se mide (`fuera`): es la misma regla de `ventanaDelDia` en la
// Integrada, para que el domingo de TRU, que cierra a las 18:15, no salga en
// rojo de 18:15 en adelante.
// ============================================================================

import type { SeSuma } from "./quienes-se-suman";

export interface TurnoConNombre {
  id: string;
  nombre: string;
  /** Hora decimal de entrada (08:30 → 8.5). */
  entrada: number;
  /** Hora decimal de salida. */
  salida: number;
  /** Cuenta contra la meta de operativas (decidido por `cuentaEnCobertura`). */
  cuenta: boolean;
  /** Cuenta contra la meta de líderes. */
  lider: boolean;
  /** Por qué no suma, en una o dos palabras («preselección», el área). Solo si `cuenta` es false. */
  aparte?: string;
  /**
   * Tramos en almacén dentro de su turno (0579), ya recortados al turno con
   * tramosEnAlmacen (almacen.ts). Mientras está en almacén no cuenta en piso ni
   * como líder en piso; sigue en la tienda, así que las horas en tienda no cambian.
   */
  almacen?: { desde: number; hasta: number }[];
  /**
   * Su almuerzo planificado (0647), ya dentro del turno (`tramoDelAlmuerzo`). Mientras almuerza no cuenta en piso ni
   * como líder en piso. Sin él no se sabe a qué hora almuerza, y sigue contada: no se inventa una hora.
   */
  almuerzo?: { desde: number; hasta: number } | null;
  /** Su turno de ese día lleva almuerzo, se sepa o no a qué hora. */
  almuerza?: boolean;
  /** Ese día no cuenta normalmente: por honorarios o en preselección (quienes-se-suman.ts). Solo para dibujarlo. */
  seSuma?: SeSuma | null;
}

export interface PersonaEnLaHora {
  id: string;
  nombre: string;
  cuenta: boolean;
  lider: boolean;
  aparte?: string;
  /** Por honorarios o en preselección: se dibuja con su ícono. */
  seSuma?: SeSuma | null;
  /** Si entra dentro de esta hora, a qué hora; si no, null. */
  entra: number | null;
  /** Si sale dentro de esta hora, a qué hora; si no, null. */
  sale: number | null;
  /** Lo que de esta hora pasa en almacén (vacío si toda la hora está en piso). */
  almacen: { desde: number; hasta: number }[];
  /** Toda su presencia en esta hora es en almacén: se dibuja aparte y no suma al piso. */
  soloAlmacen: boolean;
  /** La parte de su almuerzo que cae en esta hora, o null. */
  almuerzo: { desde: number; hasta: number } | null;
  /** Toda su presencia en esta hora es almuerzo: se dibuja aparte y no suma al piso. */
  soloAlmuerzo: boolean;
}

export interface CeldaConNombres {
  desde: number;
  hasta: number;
  /** La hora cae entera antes de la primera entrada o después de la última salida del día: no se mide. */
  fuera: boolean;
  /** Operativas en el peor cuarto de la hora. */
  enPiso: number;
  /** Líderes en el peor cuarto de la hora. */
  lideres: number;
  /** La meta más alta que rige en la hora (una hora puede cruzar el corte mañana/tarde). */
  meta: number;
  /** Hay gente en piso, hay meta de líderes y no hay ninguna líder en algún momento de la hora. */
  sinLider: boolean;
  /** Todos los que pasan por la hora: líderes primero, después por hora de entrada. */
  gente: PersonaEnLaHora[];
}

const CUARTOS = [0.125, 0.375, 0.625, 0.875]; // el centro de cada cuarto: un borde exacto no cuenta doble

/** La primera entrada y la última salida del día, entre quienes cuentan o lideran. */
export function ventanaDeTurnos(turnos: TurnoConNombre[]): { desde: number; hasta: number } | null {
  const medidos = turnos.filter((t) => t.cuenta || t.lider);
  if (medidos.length === 0) return null;
  return { desde: Math.min(...medidos.map((t) => t.entrada)), hasta: Math.max(...medidos.map((t) => t.salida)) };
}

/**
 * El minuto en que arrancan las filas: el de la entrada más común de la semana
 * (0, 0.25, 0.5 o 0.75). En Tienda TRU casi todo el equipo entra a las 08:30;
 * con filas en punto, la de las 08:00 decía «entra 08:30» al lado de cada
 * nombre, en todas las casillas, y no contaba nada. Con filas de 08:30 a 09:30
 * la hora exacta solo aparece cuando alguien entra o sale fuera de lo habitual.
 * Empate → el más temprano, para que sea estable.
 */
export function anclaDeLaSemana(dias: TurnoConNombre[][]): number {
  const cuenta = new Map<number, number>();
  for (const t of dias.flat()) {
    const m = Math.round((t.entrada - Math.floor(t.entrada)) * 4) / 4 % 1;
    cuenta.set(m, (cuenta.get(m) ?? 0) + 1);
  }
  let mejor = 0, veces = -1;
  for (const [m, n] of [...cuenta].sort((a, b) => a[0] - b[0])) if (n > veces) { mejor = m; veces = n; }
  return mejor;
}

/** Las horas que hay que dibujar para toda la semana, ancladas a `anclaDeLaSemana`: de la primera entrada a la última salida, de cualquier día. */
export function horasDeLaSemana(dias: TurnoConNombre[][]): number[] {
  const todos = dias.flat();
  if (todos.length === 0) return [];
  const ancla = anclaDeLaSemana(dias);
  const desde = Math.floor(Math.min(...todos.map((t) => t.entrada)) - ancla) + ancla;
  const hasta = Math.max(...todos.map((t) => t.salida));
  return Array.from({ length: Math.max(0, Math.ceil(hasta - desde - 1e-9)) }, (_, i) => desde + i);
}

/** Qué parte de la hora [desde, hasta) pasa esta persona en almacén, y si es toda su presencia en esa hora. */
function almacenEnLaHora(t: TurnoConNombre, desde: number, hasta: number): { almacen: { desde: number; hasta: number }[]; soloAlmacen: boolean } {
  const ini = Math.max(desde, t.entrada), fin = Math.min(hasta, t.salida);
  const almacen = (t.almacen ?? [])
    .map((a) => ({ desde: Math.max(a.desde, ini), hasta: Math.min(a.hasta, fin) }))
    .filter((a) => a.hasta > a.desde);
  const cubierto = almacen.reduce((s, a) => s + (a.hasta - a.desde), 0);
  return { almacen, soloAlmacen: almacen.length > 0 && cubierto >= fin - ini - 1e-9 };
}

/** Qué parte de la hora almuerza, y si es toda su presencia en esa hora. */
function almuerzoEnLaHora(t: TurnoConNombre, desde: number, hasta: number): { almuerzo: { desde: number; hasta: number } | null; soloAlmuerzo: boolean } {
  if (!t.almuerzo) return { almuerzo: null, soloAlmuerzo: false };
  const ini = Math.max(desde, t.entrada), fin = Math.min(hasta, t.salida);
  const a = { desde: Math.max(t.almuerzo.desde, ini), hasta: Math.min(t.almuerzo.hasta, fin) };
  if (a.hasta <= a.desde) return { almuerzo: null, soloAlmuerzo: false };
  return { almuerzo: a, soloAlmuerzo: a.desde <= ini + 1e-9 && a.hasta >= fin - 1e-9 };
}

export function celdaConNombres(args: {
  turnos: TurnoConNombre[];
  /** Hora en punto de inicio (8 = de 08:00 a 09:00). */
  hora: number;
  /** La meta de operativas que rige en un instante del día (la de la mañana o la de la tarde). */
  metaEn: (horaDecimal: number) => number;
  metaLideres: number;
}): CeldaConNombres {
  const { turnos, hora, metaEn, metaLideres } = args;
  const desde = hora, hasta = hora + 1;
  const ventana = ventanaDeTurnos(turnos);
  const muestras = CUARTOS.map((c) => hora + c).filter((x) => ventana !== null && x >= ventana.desde && x < ventana.hasta);
  const enAlmacen = (t: TurnoConNombre, x: number) => (t.almacen ?? []).some((a) => a.desde <= x && x < a.hasta);
  const almuerza = (t: TurnoConNombre, x: number) => Boolean(t.almuerzo && t.almuerzo.desde <= x && x < t.almuerzo.hasta);
  // En piso = en su turno, y ni en almacén ni almorzando en ese instante.
  const presentes = (x: number, filtro: (t: TurnoConNombre) => boolean) =>
    turnos.filter((t) => filtro(t) && t.entrada <= x && x < t.salida && !enAlmacen(t, x) && !almuerza(t, x)).length;

  const fuera = muestras.length === 0;
  const enPiso = fuera ? 0 : Math.min(...muestras.map((x) => presentes(x, (t) => t.cuenta)));
  const lideres = fuera ? 0 : Math.min(...muestras.map((x) => presentes(x, (t) => t.lider)));
  const meta = fuera ? 0 : Math.max(...muestras.map(metaEn));
  const sinLider = !fuera && metaLideres > 0 && lideres === 0 && enPiso > 0;

  const gente = turnos
    .filter((t) => t.entrada < hasta && t.salida > desde)
    .map((t) => ({
      id: t.id, nombre: t.nombre, cuenta: t.cuenta, lider: t.lider, aparte: t.aparte, seSuma: t.seSuma,
      entra: t.entrada > desde ? t.entrada : null,
      sale: t.salida < hasta ? t.salida : null,
      ...almacenEnLaHora(t, desde, hasta),
      ...almuerzoEnLaHora(t, desde, hasta),
    }))
    .sort((a, b) => Number(b.lider) - Number(a.lider) || (a.entra ?? desde) - (b.entra ?? desde) || a.nombre.localeCompare(b.nombre, "es"));

  return { desde, hasta, fuera, enPiso, lideres, meta, sinLider, gente };
}

// ----------------------------------------------------------------------------
// El resumen del pie (2026-11-02): cuatro números por día, para leer la semana
// sin recorrer todas las casillas.
// ----------------------------------------------------------------------------
// «Horas en tienda» suma de la entrada a la salida de cada persona, CON el
// refrigerio adentro. No es lo que se paga: para eso está la planilla, que
// descuenta el refrigerio.
// El promedio en piso se toma sobre las horas que se miden (no las de fuera del
// día), con el número del peor momento de cada una: el mismo de la casilla.

export interface ResumenDelDia {
  /** Suma de (salida − entrada) de todas las que trabajan ese día, en horas. */
  horasEnTienda: number;
  /** Cuántas personas tienen turno ese día. */
  personas: number;
  /** Promedio, sobre las horas medidas, de las operativas en piso. null si no hay horas medidas. */
  promedioEnPiso: number | null;
  /** Cuántas horas medidas quedan por debajo de su meta. */
  horasConFalta: number;
}

export function resumenDelDia(celdas: CeldaConNombres[], turnos: TurnoConNombre[]): ResumenDelDia {
  const medidas = celdas.filter((c) => !c.fuera);
  const horasEnTienda = turnos.reduce((a, t) => a + Math.max(0, t.salida - t.entrada), 0);
  return {
    horasEnTienda: Math.round(horasEnTienda * 100) / 100,
    personas: new Set(turnos.map((t) => t.id)).size,
    promedioEnPiso: medidas.length ? Math.round((medidas.reduce((a, c) => a + c.enPiso, 0) / medidas.length) * 10) / 10 : null,
    horasConFalta: medidas.filter((c) => c.meta > 0 && c.enPiso < c.meta).length,
  };
}
