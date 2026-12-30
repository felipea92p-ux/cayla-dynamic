// ============================================================================
// edicion-semana.ts — la semana por persona se edita como una hoja de cálculo (ADR 0010, 2026-12-29)
// ============================================================================
// PROMETE: lo que la tabla decide antes de dibujar y antes de guardar: qué días seguidos se ven como un solo bloque, qué casillas
//          abarca un arrastre, qué hora quiso escribir la persona, qué queda por guardar y qué conviene mirar antes.
// ASUME:   los días en el orden de la semana. Lo que hoy le toca a cada quien lo resuelve la pantalla con jornada-esperada.ts y
//          llega como una función. Las horas van en minutos desde la medianoche, como en la propuesta y el borrador.
// NO HACE: · unir datos. Cada día sigue siendo suyo en la base —la tardanza y el pago se miden por día—; el bloque es solo el
//            dibujo. Por eso cambiar un miércoles parte el bloque solo, sin «separar celdas».
//          · guardar. Eso es fn_publicar_semana (0586), todo o nada.
//          · impedir. Los avisos dicen; quien arma la semana decide.
// ============================================================================
import { lista } from "@/lib/disponibilidad";
import { MAXIMO_LEGAL_H } from "./borrador-semana";
import { aHHMM, type FilaPublicar } from "./sugerencia-entrada";
import type { Turno } from "./sugerencia-turnos";

/** Un tramo de días seguidos, por su posición en la semana. Los dos extremos entran. */
export interface TramoDeDias {
  desde: number;
  hasta: number;
}

/** Los días seguidos que son iguales, juntos. Un día sin igual al lado es un tramo de uno; ninguno se queda fuera. */
export function diasIguales<T>(dias: readonly T[], iguales: (a: T, b: T) => boolean): TramoDeDias[] {
  const tramos: TramoDeDias[] = [];
  dias.forEach((d, i) => {
    const ultimo = tramos.at(-1);
    if (ultimo && iguales(dias[i - 1], d)) ultimo.hasta = i;
    else tramos.push({ desde: i, hasta: i });
  });
  return tramos;
}

/** «lun a jue», «lun y mar», «lun»: los días de un tramo, con sus nombres cortos («Lun»). */
export function nombreDelTramo({ desde, hasta }: TramoDeDias, abr: readonly string[]): string {
  const a = abr[desde].toLowerCase(), b = abr[hasta].toLowerCase();
  return desde === hasta ? a : `${a} ${hasta === desde + 1 ? "y" : "a"} ${b}`;
}

// ── Las casillas ─────────────────────────────────────────────────────────────

/** Una casilla: la persona y el día. Es la misma clave con que la pantalla guarda turnos y almuerzos. */
export const claveDe = (personaId: string, fecha: string) => `${personaId}|${fecha}`;
export const partesDe = (clave: string): { personaId: string; fecha: string } => {
  const [personaId, fecha] = clave.split("|");
  return { personaId, fecha };
};

/** Las casillas entre dos esquinas, en el orden en que se ven. Si una de las dos ya no está a la vista, solo la otra. */
export function rectangulo(personas: readonly string[], fechas: readonly string[], a: string, b: string): string[] {
  const pa = partesDe(a), pb = partesDe(b);
  const filas = [personas.indexOf(pa.personaId), personas.indexOf(pb.personaId)].sort((x, y) => x - y);
  const cols = [fechas.indexOf(pa.fecha), fechas.indexOf(pb.fecha)].sort((x, y) => x - y);
  if (filas[0] < 0 || cols[0] < 0) return [b];
  return personas.slice(filas[0], filas[1] + 1).flatMap((p) => fechas.slice(cols[0], cols[1] + 1).map((f) => claveDe(p, f)));
}

// ── Lo que se escribe ────────────────────────────────────────────────────────

/** Más de esto no es un turno: es una hora mal escrita. */
const TURNO_MAXIMO = 16 * 60;
/** Nadie entra antes de esta hora: «2-8:45» quiere decir de 14:00 a 20:45. */
const PRIMERA_ENTRADA = 6 * 60;

/**
 * Lo que quiso decir quien escribió sobre una casilla: «14:00-20:45», «1415 2045», «8-4:30», «8a-4p», «8:00 a. m. a 4:30 p. m.».
 * null = descanso. undefined = no se entiende, y no se cambia nada.
 */
export function leerHoras(texto: string): Turno | null | undefined {
  const x = texto.trim().toLowerCase().replace(/\s+/g, " ");
  if (/^(d|descanso|descansa|libre)$/.test(x)) return null;
  // La «a» entre dos horas es «hasta», no «a. m.»: se cambia por un guion antes de leer.
  const m = x.replace(/([ap])\s?\.?\s?m\.?/g, "$1").replace(/ a (?=\d)/, "-").match(/^(\d{1,2}):?(\d{2})? ?([ap])? ?(?:-|–|—| ) ?(\d{1,2}):?(\d{2})? ?([ap])?$/);
  if (!m) return undefined;
  const hora = (h: string, min: string | undefined, sufijo: string | undefined) => {
    const n = Number(h), mm = Number(min ?? 0);
    if (n > 23 || mm > 59 || (sufijo && (n === 0 || n > 12))) return NaN;
    return ((sufijo ? (n % 12) + (sufijo === "p" ? 12 : 0) : n) * 60) + mm;
  };
  let entrada = hora(m[1], m[2], m[3]), salida = hora(m[4], m[5], m[6]);
  if (!m[3] && entrada < PRIMERA_ENTRADA) entrada += 12 * 60;
  if (!m[6] && salida <= entrada && salida < 12 * 60) salida += 12 * 60;
  // «No es un número» da falso en las dos comparaciones: una hora imposible cae aquí.
  return entrada < salida && salida - entrada <= TURNO_MAXIMO ? { entrada, salida } : undefined;
}

export const mismoTurno = (a: Turno | null, b: Turno | null): boolean =>
  a === b || (a !== null && b !== null && a.entrada === b.entrada && a.salida === b.salida);

/** Los turnos que más se repiten en la semana, para ponerlos de un toque. Empate: el que empieza antes. */
export function turnosMasUsados(turnos: readonly (Turno | null)[], cuantos = 4): Turno[] {
  const veces = new Map<string, { t: Turno; n: number }>();
  for (const t of turnos) {
    if (!t) continue;
    const k = `${t.entrada}-${t.salida}`, v = veces.get(k);
    if (v) v.n++; else veces.set(k, { t, n: 1 });
  }
  return [...veces.values()]
    .sort((a, b) => b.n - a.n || a.t.entrada - b.t.entrada || a.t.salida - b.t.salida)
    .slice(0, cuantos).map((v) => v.t).sort((a, b) => a.entrada - b.entrada || a.salida - b.salida);
}

// ── Lo que está por guardar ──────────────────────────────────────────────────

export interface Pedido {
  personaId: string;
  fecha: string;
  /** null = descansa. */
  turno: Turno | null;
}
export interface Cambio extends Pedido {
  /** Lo que ese día decía cuando se cambió: si después dice otra cosa, alguien más lo tocó. */
  antes: Turno | null;
  /** Los minutos de almuerzo que alguien decidió para ese turno: 0 = no almuerza. Sin decidir, sigue lo que ese día ya decía. */
  refrigerio?: number;
}
export type Cambios = ReadonlyMap<string, Cambio>;
export type LoQueTiene = (personaId: string, fecha: string) => Turno | null;

/** Suma unos pedidos a lo que está por guardar. Volver un día a como estaba lo saca de la lista: no queda nada que guardar. */
export function conPedidos(cambios: Cambios, pedidos: readonly Pedido[], tiene: LoQueTiene): { cambios: Cambios; cuantos: number } {
  const nuevos = new Map(cambios);
  let cuantos = 0;
  for (const { personaId, fecha, turno } of pedidos) {
    const k = claveDe(personaId, fecha), previo = nuevos.get(k), hoy = tiene(personaId, fecha);
    if (mismoTurno(previo ? previo.turno : hoy, turno)) continue;
    cuantos++;
    if (mismoTurno(turno, hoy)) nuevos.delete(k);
    else nuevos.set(k, { personaId, fecha, turno, antes: previo ? previo.antes : hoy });
  }
  return { cambios: cuantos ? nuevos : cambios, cuantos };
}

/** Decide el almuerzo de unos turnos que ya están por guardar. Es de ESE turno: si después se le pone otra hora, se vuelve a mirar. */
export function conAlmuerzos(cambios: Cambios, almuerzos: readonly { personaId: string; fecha: string; minutos: number }[]): Cambios {
  const nuevos = new Map(cambios);
  for (const { personaId, fecha, minutos } of almuerzos) {
    const c = nuevos.get(claveDe(personaId, fecha));
    if (c?.turno) nuevos.set(claveDe(personaId, fecha), { ...c, refrigerio: minutos });
  }
  return nuevos;
}

/** Los que todavía cambian algo: si otra persona ya dejó ese día así, no hay nada que guardar. */
export const porGuardar = (cambios: Cambios, tiene: LoQueTiene): Cambio[] =>
  [...cambios.values()].filter((c) => c.refrigerio !== undefined || !mismoTurno(c.turno, tiene(c.personaId, c.fecha)));

/** Lo que piden fn_cambios_de_semana_plan y fn_cambios_de_semana_guardar (0655). */
export const filasDeCambios = (cambios: readonly (Pedido & Pick<Cambio, "refrigerio">)[]): (FilaPublicar & { refrigerio: number | null })[] =>
  cambios.map(({ personaId, fecha, turno, refrigerio }) => ({
    persona_id: personaId, fecha, entrada: turno && aHHMM(turno.entrada), salida: turno && aHHMM(turno.salida), refrigerio: refrigerio ?? null,
  }));

/**
 * Un arrastre de lunes a domingo pasa por encima de un feriado sin que nadie lo piense, y un feriado con turno puesto sí cuenta
 * falta (0650): el feriado sin turno se queda como está, salvo que sea lo único elegido. Entonces alguien lo decidió.
 */
export function sinPisarFeriados(pedidos: readonly Pedido[], esFeriado: (fecha: string) => boolean, tiene: LoQueTiene): { pedidos: Pedido[]; quedan: string[] } {
  const libre = (p: Pedido) => p.turno !== null && esFeriado(p.fecha) && tiene(p.personaId, p.fecha) === null;
  if (pedidos.every((p) => esFeriado(p.fecha))) return { pedidos: [...pedidos], quedan: [] };
  return { pedidos: pedidos.filter((p) => !libre(p)), quedan: [...new Set(pedidos.filter(libre).map((p) => p.fecha))] };
}

// ── Lo que conviene mirar antes de guardar ───────────────────────────────────

/** Entre el fin de un turno y el inicio del siguiente. No impide guardar: lo dice. */
export const DESCANSO_MINIMO_HORAS = 12;

export interface Aviso {
  texto: string;
  /** El almuerzo que no cuadra se corrige ahí mismo, a todas: quitarlo o ponerlo cambia las horas que les tocan, así que lo decide una persona. */
  almuerzo?: { almuerza: boolean; casillas: { personaId: string; fecha: string }[] };
}

/**
 * Los avisos de lo que está por guardar, del que más pesa al que menos, uno por tema: con uno por persona, cambiar a tres daba nueve
 * renglones y no se leía ninguno. Solo hablan de lo que se está cambiando: lo que ya estaba así
 * no es noticia de este guardado, y un aviso que sale siempre se deja de leer.
 */
export function avisosDeLosCambios(a: {
  cambios: readonly Cambio[];
  /** Los siete días que se miran. */
  fechas: readonly string[];
  tiene: LoQueTiene;
  /** Lo que rige los días que no se tocan, si no es lo que se está mirando: en Horario base el cambio puede empezar cuando ya rige otro. */
  alrededor?: LoQueTiene;
  /** Las horas de su semana con los cambios puestos. */
  horas: (personaId: string) => number;
  /** Los minutos de almuerzo que se le descontarían ese día. Cambiar el turno no los cambia: se deciden aparte. */
  refrigerio: (personaId: string, fecha: string) => number;
  /** ¿Con un turno así suele almorzar? null = no hay con qué compararlo. */
  almuerza: (personaId: string, turno: Turno) => boolean | null;
  /** Es feriado y, con turno puesto, no venir le cuenta como falta (0650). A quien cobra por honorarios, no. */
  faltaSiNoViene: (personaId: string, fecha: string) => boolean;
  /** Qué límite aprobado pisa ese turno: «no puede desde las 14:30». null = ninguno (0656). */
  limite: (personaId: string, fecha: string, turno: Turno) => string | null;
  /** El borrador guardado también cambia a esta persona. */
  enBorrador: (personaId: string) => boolean;
  nombre: (personaId: string) => string;
  /** «mié 6». */
  dia: (fecha: string) => string;
}): Aviso[] {
  const { cambios, fechas, tiene, alrededor = tiene } = a;
  const porPersona = new Map<string, Map<string, Cambio>>();
  for (const c of cambios) porPersona.set(c.personaId, (porPersona.get(c.personaId) ?? new Map()).set(c.fecha, c));
  const gente = [...porPersona].map(([id, suyos]) => ({ id, suyos, nombre: a.nombre(id) })).sort((x, y) => x.nombre.localeCompare(y.nombre, "es"));
  /** «Ana T. (lun 4) y Luz Q. (mar 5 y mié 6)»: a quiénes les pasa y cuándo. */
  const aQuienes = (que: (g: (typeof gente)[number]) => string[]): { cuantas: number; texto: string } => {
    const filas = gente.flatMap((g) => { const x = que(g); return x.length ? [`${g.nombre} (${lista(x)})`] : []; });
    return { cuantas: filas.length, texto: lista(filas) };
  };
  const enDias = (cs: readonly Cambio[]) => cs.map((c) => c.fecha).sort().map(a.dia);
  const conTurno = (suyos: Map<string, Cambio>) => [...suyos.values()].filter((c): c is Cambio & { turno: Turno } => c.turno !== null);

  const otraPersona = aQuienes((g) => enDias([...g.suyos.values()].filter((c) => !mismoTurno(c.antes, tiene(g.id, c.fecha)))));
  const pasa48 = aQuienes((g) => { const h = a.horas(g.id); return h > MAXIMO_LEGAL_H + 1e-9 ? [`${(Math.round(h * 10) / 10).toLocaleString("es-PE")} h`] : []; });
  const limite = aQuienes((g) => conTurno(g.suyos).sort((x, y) => x.fecha.localeCompare(y.fecha)).flatMap((c) => { const l = a.limite(g.id, c.fecha, c.turno); return l ? [`${a.dia(c.fecha)}, ${l}`] : []; }));
  const descanso = aQuienes((g) => {
    const queda = (f: string) => (g.suyos.has(f) ? g.suyos.get(f)!.turno : alrededor(g.id, f));
    return fechas.slice(1).flatMap((f, i) => {
      const ayer = queda(fechas[i]), hoy = queda(f);
      const cambia = g.suyos.has(f) || g.suyos.has(fechas[i]);
      return cambia && ayer && hoy && 24 * 60 - ayer.salida + hoy.entrada < DESCANSO_MINIMO_HORAS * 60 ? [`${a.dia(fechas[i])} a ${a.dia(f)}`] : [];
    });
  });
  const feriado = aQuienes((g) => enDias(conTurno(g.suyos).filter((c) => a.faltaSiNoViene(g.id, c.fecha))));
  // Si alguien ya lo decidió para ese turno, no se le vuelve a preguntar.
  const noCuadra = (almuerza: boolean) => (g: (typeof gente)[number]) =>
    conTurno(g.suyos).filter((c) => c.refrigerio === undefined && a.refrigerio(g.id, c.fecha) > 0 !== almuerza && a.almuerza(g.id, c.turno) === almuerza);
  const deMas = aQuienes((g) => enDias(noCuadra(false)(g))), deMenos = aQuienes((g) => enDias(noCuadra(true)(g)));
  const arreglo = (almuerza: boolean) => ({ almuerza, casillas: gente.flatMap(noCuadra(almuerza)).map(({ personaId, fecha }) => ({ personaId, fecha })) });
  const borrador = gente.filter((g) => a.enBorrador(g.id)).map((g) => g.nombre);

  const s = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);
  return [
    ...(otraPersona.cuantas ? [{ texto: `Otra persona cambió mientras editabas a ${otraPersona.texto}: si guardas, queda lo tuyo.` }] : []),
    ...(pasa48.cuantas ? [{ texto: `${s(pasa48.cuantas, "Pasa", "Pasan")} de ${MAXIMO_LEGAL_H} h en la semana: ${pasa48.texto}.` }] : []),
    ...(limite.cuantas ? [{ texto: `Encima de un límite aprobado: ${limite.texto}.` }] : []),
    ...(descanso.cuantas ? [{ texto: `Menos de ${DESCANSO_MINIMO_HORAS} h entre un turno y el otro: ${descanso.texto}.` }] : []),
    ...(feriado.cuantas ? [{ texto: `Con turno en feriado: ${feriado.texto}. Si no ${s(feriado.cuantas, "viene", "vienen")}, cuenta como falta.` }] : []),
    ...(deMas.cuantas ? [{ texto: `Se descuenta un almuerzo que con ese turno no ${s(deMas.cuantas, "suele", "suelen")} tomar: ${deMas.texto}.`, almuerzo: arreglo(false) }] : []),
    ...(deMenos.cuantas ? [{ texto: `Sin almuerzo, y con ese turno sí ${s(deMenos.cuantas, "suele", "suelen")} almorzar: ${deMenos.texto}.`, almuerzo: arreglo(true) }] : []),
    ...(borrador.length ? [{ texto: `El borrador guardado también cambia a ${lista(borrador)}: si después se publica, manda el borrador.` }] : []),
  ];
}

// ── Copiar, pegar y arrastrar una copia ──────────────────────────────────────

/** Los turnos de unas casillas en rectángulo: una fila por persona, una columna por día. */
export type Hoja = (Turno | null)[][];

const horaDeHoja = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;

/** Con tabuladores entre columnas, que es como lo entienden Excel y Google Sheets. */
export const aTexto = (hoja: Hoja): string =>
  hoja.map((fila) => fila.map((t) => (t ? `${horaDeHoja(t.entrada)}-${horaDeHoja(t.salida)}` : "descanso")).join("\t")).join("\n");

/** Lo pegado, leído casilla por casilla. null = hay algo que no es una hora, y no se pega nada a medias. */
export function deTexto(texto: string): Hoja | null {
  const filas = texto.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
  // Una casilla vacía de Excel es un descanso: así se ven los días libres en un horario armado allá.
  const hoja = filas.map((f) => f.split("\t").map((x) => (x.trim() === "" ? null : leerHoras(x))));
  if (texto.trim() === "" || hoja.some((f) => f.length !== hoja[0].length) || hoja.flat().some((t) => t === undefined)) return null;
  return hoja as Hoja;
}

interface Tabla {
  personas: readonly string[];
  fechas: readonly string[];
}
const resto = (n: number, m: number) => ((n % m) + m) % m;
const lugaresDe = ({ personas, fechas }: Tabla, claves: Iterable<string>) => {
  const ps = [...claves].map(partesDe).map((x) => [personas.indexOf(x.personaId), fechas.indexOf(x.fecha)] as const);
  const f = ps.map((x) => x[0]), d = ps.map((x) => x[1]);
  return { f0: Math.min(...f), f1: Math.max(...f), d0: Math.min(...d), d1: Math.max(...d) };
};

/** Las casillas elegidas como hoja: el rectángulo que las contiene, con lo que dice cada una. */
export function hojaDe(t: Tabla, elegidas: ReadonlySet<string>, queda: LoQueTiene): Hoja {
  const { f0, f1, d0, d1 } = lugaresDe(t, elegidas);
  return t.personas.slice(f0, f1 + 1).map((p) => t.fechas.slice(d0, d1 + 1).map((f) => queda(p, f)));
}

/**
 * Dónde cae lo pegado. Como en Excel: si lo elegido es más grande que lo copiado, se repite hasta llenarlo; si no, se pega entero desde
 * la primera casilla, aunque se haya elegido una sola. Lo que se sale de la tabla no se pega.
 */
export function pedidosDePegar(t: Tabla, elegidas: ReadonlySet<string>, hoja: Hoja): Pedido[] {
  const { f0, d0 } = lugaresDe(t, elegidas), alto = hoja.length, ancho = hoja[0].length;
  if (elegidas.size > alto * ancho) {
    return [...elegidas].map((k) => {
      const { personaId, fecha } = partesDe(k);
      return { personaId, fecha, turno: hoja[(t.personas.indexOf(personaId) - f0) % alto][(t.fechas.indexOf(fecha) - d0) % ancho] };
    });
  }
  return hoja.flatMap((fila, i) => fila.flatMap((turno, j) => {
    const personaId = t.personas[f0 + i], fecha = t.fechas[d0 + j];
    return personaId && fecha ? [{ personaId, fecha, turno }] : [];
  }));
}

/** Hasta dónde llega el cuadrito: las filas o las columnas de lo elegido, estiradas en una sola dirección. */
export function estirar(t: Tabla, elegidas: ReadonlySet<string>, hasta: string): string[] {
  const { f0, f1, d0, d1 } = lugaresDe(t, elegidas), { personaId, fecha } = partesDe(hasta);
  const f = t.personas.indexOf(personaId), d = t.fechas.indexOf(fecha);
  const lejosF = Math.max(f0 - f, f - f1, 0), lejosD = Math.max(d0 - d, d - d1, 0);
  const [a, b] = lejosD >= lejosF ? [[f0, Math.min(d0, d)], [f1, Math.max(d1, d)]] : [[Math.min(f0, f), d0], [Math.max(f1, f), d1]];
  return rectangulo(t.personas, t.fechas, claveDe(t.personas[a[0]], t.fechas[a[1]]), claveDe(t.personas[b[0]], t.fechas[b[1]]));
}

/** Lo que deja el cuadrito: lo elegido, repetido hacia donde se arrastró. */
export function pedidosDeEstirar(t: Tabla, elegidas: ReadonlySet<string>, destino: readonly string[], queda: LoQueTiene): Pedido[] {
  const { f0, f1, d0, d1 } = lugaresDe(t, elegidas), hoja = hojaDe(t, elegidas, queda);
  return destino.map((k) => {
    const { personaId, fecha } = partesDe(k);
    return { personaId, fecha, turno: hoja[resto(t.personas.indexOf(personaId) - f0, f1 - f0 + 1)][resto(t.fechas.indexOf(fecha) - d0, d1 - d0 + 1)] };
  });
}
