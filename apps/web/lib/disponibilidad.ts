// «Mi disponibilidad» — las reglas, sin React ni Supabase.
//
// QUÉ PROMETE
//   Pasar de lo que la colaboradora toca en pantalla (una semana tipo de 7
//   días con lo que NO puede, más fechas puntuales) a los BLOQUES que guarda la
//   0584, y de vuelta; decirlo en palabras; aplicar los atajos; y medir cuántas
//   horas le quedan libres contra su jornada.
//
//   Desde la 0656 solo se marca «no puede», por uno de cuatro motivos y con fecha
//   de fin. «Prefiere no» y «prefiere trabajar» quedan en los tipos para leer lo
//   que se guardó antes: el historial lo muestra, y `inicialDe` lo deja fuera.
//
// QUÉ ASUME
//   · El modelo es el de la 0584: un bloque es de un día de la semana (0 =
//     domingo) o de una fecha; sin horas = todo el día; las horas van de media
//     en media hora; «no_puede», «prefiere_no» o «prefiere_trabajar» (0591; este
//     último es un deseo, nunca una obligación ni una restricción). Si la base
//     cambia una regla,
//     cambia acá también (validarSemana espeja los CHECK y el EXCLUDE).
//   · La VENTANA de la sede (fn_sede_ventana_semanal) es contra lo que se miden
//     las horas libres: de la entrada más temprana a la salida más tarde del
//     equipo, cada día.
//   · Los bloques de la tienda se pisan: la mañana termina 14:15 y la tarde
//     empieza 14:00. Por eso «no puedo en la tarde» se guarda desde las 14:30 y
//     «no puedo en la mañana» hasta las 14:00: un turno choca con un bloque
//     aunque se crucen un minuto, y bloquear la tarde desde las 14:00 le quitaba
//     también el turno de mañana (2026-12-27). Son franjas, no el modelo.

import { sumarDias, sumarMeses } from "@cayla-dynamic/shared";

export type EstadoBloque = "no_puede" | "prefiere_no" | "prefiere_trabajar";

/** Una fila de disponibilidad_bloques, como viaja a fn_disponibilidad_enviar. */
export interface Bloque {
  dia_semana?: number;
  fecha?: string;
  desde: string | null;
  hasta: string | null;
  estado: EstadoBloque;
}

export interface Tramo {
  desde: string;
  hasta: string;
  estado: EstadoBloque;
}

// «Prefiero trabajar» no es un modo del día: va solo por horas, como estado de un
// horario dentro de «Por horas» (Felipe, 2026-11-03: «quita el prefiero trabajar,
// pero déjalo dentro de la opción depende de la hora»).
export type ModoDia = "puede" | "no_puede" | "prefiere_no" | "horas";

export interface DiaTipo {
  modo: ModoDia;
  /** Solo cuando modo = "horas". */
  tramos: Tramo[];
}

/** 0 = domingo … 6 = sábado. */
export type SemanaTipo = Record<number, DiaTipo>;

/** Una fecha puntual: todo el día o unas horas. */
export interface Excepcion {
  fecha: string;
  desde: string | null;
  hasta: string | null;
  estado: EstadoBloque;
}

export interface Ventana {
  dia: number;
  abre: string;
  cierra: string;
}

export type Motivo = "estudios" | "hijos" | "salud" | "otro_trabajo" | "otro" | "preferencia";

export const MOTIVOS: readonly { valor: Motivo; label: string }[] = [
  { valor: "estudios", label: "Estudios" },
  { valor: "hijos", label: "Carga familiar" },
  { valor: "salud", label: "Salud" },
  { valor: "otro_trabajo", label: "Otro trabajo" },
  { valor: "otro", label: "Otro" },
  { valor: "preferencia", label: "Solo preferencias" },
];

export type MotivoLimite = "estudios" | "salud" | "hijos" | "otro_trabajo";

/**
 * Los que sustentan un límite (0656) y qué se muestra para aprobarlo. «Otro» era la puerta de la conveniencia: medido el 2026-12-29, ninguno
 * de los cinco que lo usaban bloqueaba más de un día. `pide` lo lee quien lo manda; `mira`, quien lo aprueba. El papel no se guarda.
 */
export const LIMITES: readonly { valor: MotivoLimite; label: string; pide: string; mira: string }[] = [
  { valor: "estudios", label: "Estudios", pide: "Ten a la mano tu horario de clases o tu matrícula: te lo van a pedir.", mira: "Su horario de clases o su matrícula." },
  { valor: "salud", label: "Salud", pide: "Ten a la mano la constancia de tu cita o tratamiento. No hace falta decir qué tienes.", mira: "La constancia de su cita o tratamiento. No le preguntes el diagnóstico." },
  { valor: "hijos", label: "Carga familiar", pide: "Si hay un papel que lo explique, muéstralo. Si no, cuéntalo en tu mensaje.", mira: "Si hay un papel que lo explique. Si no, basta con conversarlo." },
  { valor: "otro_trabajo", label: "Otro trabajo", pide: "Ten a la mano tu horario del otro trabajo: te lo van a pedir.", mira: "Su horario del otro trabajo." },
];

export const limiteDe = (m: Motivo | null) => LIMITES.find((x) => x.valor === m) ?? null;

/** Lo que dijo quien aprobó: si vio la constancia (0656). Igual al CHECK de la base. */
export type Sustento = "visto" | "no_hace_falta";
export const SUSTENTOS: readonly { valor: Sustento; label: string }[] = [
  { valor: "visto", label: "Vi su constancia" },
  { valor: "no_hace_falta", label: "No hace falta" },
];

/** Cuántos meses dura un límite si no se pudo leer `fn_limite_meses_maximo`. La base tiene la última palabra. */
export const MESES_MAXIMO = 6;
/** Hasta cuándo puede llegar uno que empieza ese día. */
export const finMaximo = (desde: string, meses: number): string => sumarMeses(desde, meses);
export const enMeses = (n: number): string => (n === 1 ? "1 mes" : `${n} meses`);

/** Los estados que un día ENTERO puede tener (el otro modo, «horas», abre tramos). Sin «prefiere_trabajar»: ese va por horas. */
const ESTADOS_DE_DIA = ["no_puede", "prefiere_no"] as const;
type EstadoDeDia = (typeof ESTADOS_DE_DIA)[number];
const esEstadoDeDia = (m: ModoDia | EstadoBloque): m is EstadoDeDia => (ESTADOS_DE_DIA as readonly string[]).includes(m);

/** Un día entero de «prefiere trabajar» no existe como modo: se lee como un horario que lo cubre. */
const vaDiaEntero = (e: EstadoBloque): boolean => e !== "prefiere_trabajar";

/** Los estados de un horario (un tramo de «Por horas» o unas horas de un día puntual), en el orden en que se dicen. */
export const ESTADOS_DE_TRAMO: readonly EstadoBloque[] = ["no_puede", "prefiere_no", "prefiere_trabajar"];

/**
 * Por qué la registró otra persona (su líder o DO) y no ella (0589). De lo más
 * simple a lo más complejo; «Otro» exige escribir. Igual al CHECK de la base:
 * tests/disponibilidad.test.ts compara las dos listas.
 */
export type MotivoRegistro =
  | "en_persona" | "por_mensaje" | "preseleccion_sin_cuenta" | "sin_acceso"
  | "conversacion_horario" | "documento" | "otro";

export const MOTIVOS_REGISTRO: readonly { valor: MotivoRegistro; label: string }[] = [
  { valor: "en_persona", label: "Me lo dijo en persona" },
  { valor: "por_mensaje", label: "Me lo escribió por mensaje" },
  { valor: "preseleccion_sin_cuenta", label: "Está en preselección y todavía no tiene cuenta" },
  { valor: "sin_acceso", label: "Tiene cuenta, pero no puede entrar a «Lo mío»" },
  { valor: "conversacion_horario", label: "Lo acordamos en una conversación de horario" },
  { valor: "documento", label: "Presentó un documento (estudios o salud)" },
  { valor: "otro", label: "Otro" },
];

export function textoMotivoRegistro(m: string | null | undefined, detalle?: string | null): string | null {
  if (!m) return null;
  if (m === "otro") return detalle?.trim() || "Otro";
  const label = MOTIVOS_REGISTRO.find((x) => x.valor === m)?.label ?? m;
  return detalle?.trim() ? `${label} — ${detalle.trim()}` : label;
}

/** De lunes a domingo, como se lee una semana en la tienda. */
export const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0] as const;

export const NOMBRE_DIA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
export const PLURAL_DIA = ["domingos", "lunes", "martes", "miércoles", "jueves", "viernes", "sábados"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];

// ── Horas ────────────────────────────────────────────────────────────────────

export function aMinutos(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  return h * 60 + (m || 0);
}

export function aHora(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

/** Las horas que se pueden elegir: de 06:00 a 24:00, de media en media hora. */
export function opcionesHora(): string[] {
  const out: string[] = [];
  for (let m = 6 * 60; m <= 24 * 60; m += 30) out.push(aHora(m));
  return out;
}

/** El primer y el último horario que la pantalla ofrece (los de `opcionesHora`). */
const PRIMERA_HORA = aHora(6 * 60);
const ULTIMA_HORA = aHora(24 * 60);

const redondeoAbajo = (min: number) => Math.floor(min / 30) * 30;
const redondeoArriba = (min: number) => Math.ceil(min / 30) * 30;

// ── Semana tipo ↔ bloques ────────────────────────────────────────────────────

export function semanaVacia(): SemanaTipo {
  const s: SemanaTipo = {};
  for (let d = 0; d < 7; d++) s[d] = { modo: "puede", tramos: [] };
  return s;
}

/** Los bloques guardados → lo que se dibuja. */
export function desdeBloques(bloques: Bloque[]): { semana: SemanaTipo; excepciones: Excepcion[] } {
  const semana = semanaVacia();
  const excepciones: Excepcion[] = [];
  for (const b of bloques) {
    const desde = b.desde ? b.desde.slice(0, 5) : null;
    const hasta = b.hasta ? b.hasta.slice(0, 5) : null;
    if (b.fecha) {
      // Un día entero que «prefiere trabajar» ya no se puede marcar así (va por horas): se dibuja
      // como unas horas que cubren todo lo que la pantalla ofrece, para que se vea y se pueda corregir.
      const entero = !desde || !hasta;
      excepciones.push(entero && !vaDiaEntero(b.estado)
        ? { fecha: b.fecha, desde: PRIMERA_HORA, hasta: ULTIMA_HORA, estado: b.estado }
        : { fecha: b.fecha, desde, hasta, estado: b.estado });
    } else if (b.dia_semana !== undefined && b.dia_semana !== null) {
      const dia = semana[b.dia_semana];
      if (!desde || !hasta) {
        if (esEstadoDeDia(b.estado)) {
          dia.modo = b.estado;
          dia.tramos = [];
        } else {
          // Lo mismo que en un día puntual: el día entero que prefiere trabajar se dibuja como un horario.
          dia.modo = "horas";
          dia.tramos.push({ desde: PRIMERA_HORA, hasta: ULTIMA_HORA, estado: b.estado });
        }
      } else {
        dia.modo = "horas";
        dia.tramos.push({ desde, hasta, estado: b.estado });
      }
    }
  }
  for (const d of Object.values(semana)) d.tramos.sort((a, b) => a.desde.localeCompare(b.desde));
  excepciones.sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.desde ?? "").localeCompare(b.desde ?? ""));
  return { semana, excepciones };
}

/** Lo que se dibuja → los bloques que se envían. */
export function aBloques(semana: SemanaTipo, excepciones: Excepcion[]): Bloque[] {
  const out: Bloque[] = [];
  for (const d of ORDEN_DIAS) {
    const dia = semana[d];
    if (esEstadoDeDia(dia.modo)) {
      out.push({ dia_semana: d, desde: null, hasta: null, estado: dia.modo });
    } else if (dia.modo === "horas") {
      for (const t of dia.tramos) out.push({ dia_semana: d, desde: t.desde, hasta: t.hasta, estado: t.estado });
    }
  }
  for (const e of excepciones) out.push({ fecha: e.fecha, desde: e.desde, hasta: e.hasta, estado: e.estado });
  return out;
}

/**
 * Copia lo marcado en un día (el modo y sus tramos) a todos los demás: para
 * quien repite lo mismo toda la semana («no puedo de 14:00 a 18:30»). Devuelve
 * una semana nueva; la de entrada no se toca.
 */
export function copiarDia(semana: SemanaTipo, origen: number): SemanaTipo {
  const fuente = semana[origen];
  const s: SemanaTipo = {};
  for (let d = 0; d < 7; d++) s[d] = structuredClone(fuente);
  return s;
}

// ── Atajos ───────────────────────────────────────────────────────────────────

export type Atajo = "solo_mananas" | "solo_tardes" | "no_domingos" | "puedo_todo";

export const ATAJOS: readonly { valor: Atajo; label: string; deElla?: string }[] = [
  { valor: "solo_mananas", label: "Solo mañanas" },
  { valor: "solo_tardes", label: "Solo tardes" },
  { valor: "no_domingos", label: "No domingos" },
  { valor: "puedo_todo", label: "Puedo todo", deElla: "Puede todo" },
];

/**
 * «Solo mañanas» = no puedo en la tarde; «Solo tardes» = no puedo en la mañana.
 * Reemplaza lo que cada día tuviera, menos los días que ya dijo que no puede
 * enteros: «No domingos» y después «Solo mañanas» tienen que sumarse.
 */
export function aplicarAtajo(semana: SemanaTipo, atajo: Atajo): SemanaTipo {
  if (atajo === "puedo_todo") return semanaVacia();
  const s: SemanaTipo = structuredClone(semana);
  if (atajo === "no_domingos") {
    s[0] = { modo: "no_puede", tramos: [] };
    return s;
  }
  for (const d of ORDEN_DIAS) {
    if (estadoEntre(s[d], INICIO_DIA, FIN_DIA) === "no_puede") continue;
    s[d] = atajo === "solo_mananas"
      ? pintar({ modo: "puede", tramos: [] }, INICIO_TARDE, FIN_DIA, "no_puede")
      : pintar({ modo: "puede", tramos: [] }, INICIO_DIA, FIN_MANANA, "no_puede");
  }
  return s;
}

// ── Pintar un día: tocar una mitad o deslizar unas horas ─────────────────────
//
// QUÉ PROMETE: cada función recibe un día y devuelve OTRO día válido (sin tramos
// que se crucen, sin vacíos, y «todo el día» cuando lo cubre entero). La pantalla
// cambia un día SOLO con estas funciones, también desde «Horas exactas»: así no
// puede producir un estado que la base rechace.

/** Lo que la pantalla deja marcar: 06:00 a 24:00, en minutos. */
export const INICIO_DIA = 6 * 60;
export const FIN_DIA = 24 * 60;
/** «No puedo en la mañana» llega hasta aquí; el bloque de la tarde empieza a esta hora. */
export const FIN_MANANA = 14 * 60;
/** «No puedo en la tarde» empieza aquí: el bloque de la mañana termina 14:15. */
export const INICIO_TARDE = 14 * 60 + 30;

export type Franja = "manana" | "tarde";
export type EstadoFranja = "puede" | EstadoBloque | "mixto";
export interface Rango { abre: number; cierra: number }

/** Las horas que se dibujan: las de la sede y, como mínimo, de 8 a 20, para que siempre haya una mañana y una tarde que tocar. */
export function rangoVisible(ventana: readonly Ventana[]): Rango {
  return {
    abre: Math.max(INICIO_DIA, Math.min(8 * 60, ...ventana.map((v) => redondeoAbajo(aMinutos(v.abre))))),
    cierra: Math.min(FIN_DIA, Math.max(20 * 60, ...ventana.map((v) => redondeoArriba(aMinutos(v.cierra))))),
  };
}

/** Lo marcado en un día, siempre como tramos («todo el día» es uno solo). */
export function tramosDe(dia: DiaTipo): Tramo[] {
  if (dia.modo === "puede") return [];
  if (dia.modo === "horas") return dia.tramos;
  return [{ desde: PRIMERA_HORA, hasta: ULTIMA_HORA, estado: dia.modo }];
}

/** Tramos → el día más simple que dice lo mismo: junta los que se tocan y reconoce «todo el día». */
export function diaDeTramos(tramos: readonly Tramo[]): DiaTipo {
  const out: Tramo[] = [];
  for (const t of [...tramos].sort((a, b) => aMinutos(a.desde) - aMinutos(b.desde))) {
    const ult = out[out.length - 1];
    if (ult && ult.estado === t.estado && ult.hasta === t.desde) ult.hasta = t.hasta;
    else out.push({ ...t });
  }
  if (out.length === 0) return { modo: "puede", tramos: [] };
  const [u] = out;
  if (out.length === 1 && esEstadoDeDia(u.estado) && u.desde === PRIMERA_HORA && u.hasta === ULTIMA_HORA) return { modo: u.estado, tramos: [] };
  return { modo: "horas", tramos: out };
}

/** Pinta [desde, hasta) con un estado; con null, lo deja en «Puedo». Lo que hubiera debajo se recorta. */
export function pintar(dia: DiaTipo, desde: number, hasta: number, estado: EstadoBloque | null): DiaTipo {
  if (hasta <= desde) return dia;
  const tramos: Tramo[] = tramosDe(dia).flatMap((t) => {
    const [a, b] = [aMinutos(t.desde), aMinutos(t.hasta)];
    return [[a, Math.min(b, desde)], [Math.max(a, hasta), b]]
      .filter(([x, y]) => y > x).map(([x, y]) => ({ desde: aHora(x), hasta: aHora(y), estado: t.estado }));
  });
  if (estado) tramos.push({ desde: aHora(desde), hasta: aHora(hasta), estado });
  return diaDeTramos(tramos);
}

/** Qué hay en [desde, hasta): un solo estado, o «mixto». */
export function estadoEntre(dia: DiaTipo, desde: number, hasta: number): EstadoFranja {
  let cubierto = 0;
  const vistos = new Set<EstadoBloque>();
  for (const t of tramosDe(dia)) {
    const n = Math.min(hasta, aMinutos(t.hasta)) - Math.max(desde, aMinutos(t.desde));
    if (n > 0) { cubierto += n; vistos.add(t.estado); }
  }
  if (cubierto === 0) return "puede";
  return cubierto >= hasta - desde && vistos.size === 1 ? [...vistos][0] : "mixto";
}

export function estadoDeFranja(dia: DiaTipo, franja: Franja, rango: Rango): EstadoFranja {
  return franja === "manana" ? estadoEntre(dia, rango.abre, FIN_MANANA) : estadoEntre(dia, INICIO_TARDE, rango.cierra);
}

/**
 * Pinta media jornada, o la deja en «Puedo» con null. La media hora de 14:00 a 14:30, donde los dos bloques se pisan, es de la mitad que la
 * trajo: se suelta solo si viene de ESTA. Si un «No puedo» empieza justo a las 14:00 (o termina 14:30) es de la otra mitad, y ahí no se toca:
 * puede ser verdad, y para eso está la pregunta de `pisaElRelevo`.
 */
export function pintarFranja(dia: DiaTipo, franja: Franja, estado: EstadoBloque | null): DiaTipo {
  const manana = franja === "manana";
  const relevo = tramosDe(dia).find((t) => aMinutos(t.desde) <= FIN_MANANA && aMinutos(t.hasta) >= INICIO_TARDE);
  const suya = !!relevo && (manana ? aMinutos(relevo.desde) < FIN_MANANA : aMinutos(relevo.hasta) > INICIO_TARDE);
  const limpio = suya ? pintar(dia, FIN_MANANA, INICIO_TARDE, null) : dia;
  return cerrarRelevo(manana ? pintar(limpio, INICIO_DIA, FIN_MANANA, estado) : pintar(limpio, INICIO_TARDE, FIN_DIA, estado));
}

/** Un toque en media jornada: la pinta con el pincel, o la limpia si ya estaba así. */
export function tocarFranja(dia: DiaTipo, franja: Franja, pincel: EstadoBloque, rango: Rango): DiaTipo {
  return pintarFranja(dia, franja, estadoDeFranja(dia, franja, rango) === pincel ? null : pincel);
}

/** Un toque en el nombre: el día entero, o nada si ya estaba así. */
export function tocarDia(dia: DiaTipo, pincel: EstadoBloque, rango: Rango): DiaTipo {
  return estadoEntre(dia, rango.abre, rango.cierra) === pincel ? { modo: "puede", tramos: [] } : pintar(dia, INICIO_DIA, FIN_DIA, pincel);
}

/** Si los dos lados del relevo dicen lo MISMO y en medio no hay nada, la media hora también: sola no le sirve a nadie. */
function cerrarRelevo(dia: DiaTipo): DiaTipo {
  const [antes, despues] = [estadoEntre(dia, FIN_MANANA - 30, FIN_MANANA), estadoEntre(dia, INICIO_TARDE, INICIO_TARDE + 30)];
  if (antes !== despues || antes === "puede" || antes === "mixto" || estadoEntre(dia, FIN_MANANA, INICIO_TARDE) !== "puede") return dia;
  return pintar(dia, FIN_MANANA, INICIO_TARDE, antes);
}

/**
 * Las horas que cubre un deslizamiento entre dos medias horas (en cualquier sentido). Tocar el borde es «desde que abre» o «hasta el
 * cierre», y deslizar justo una mitad es esa mitad: la raya se dibuja a las 14:15 y pasarse media hora prohibía también el otro turno.
 */
export function rangoDeslizado(a: number, b: number, rango: Rango): { desde: number; hasta: number } {
  const [ini, fin] = [Math.min(a, b), Math.max(a, b) + 30];
  const [desde, hasta] = [ini <= rango.abre ? INICIO_DIA : ini, fin >= rango.cierra ? FIN_DIA : fin];
  if (desde === INICIO_DIA && hasta === INICIO_TARDE) return { desde, hasta: FIN_MANANA };
  if (desde === FIN_MANANA && hasta === FIN_DIA) return { desde: INICIO_TARDE, hasta };
  return { desde, hasta };
}

/** Lo que deja un deslizamiento. Justo una mitad es lo mismo que tocarla, también al borrar: si no, quedaba prohibida la media hora del relevo. */
export function deslizar(dia: DiaTipo, a: number, b: number, estado: EstadoBloque | null, rango: Rango): DiaTipo {
  const { desde, hasta } = rangoDeslizado(a, b, rango);
  if (desde === INICIO_DIA && hasta === FIN_MANANA) return pintarFranja(dia, "manana", estado);
  if (desde === INICIO_TARDE && hasta === FIN_DIA) return pintarFranja(dia, "tarde", estado);
  return cerrarRelevo(pintar(dia, desde, hasta, estado));
}

/** Cambia un horario de «Horas exactas». Si quedaría al revés, se corre entero y conserva lo que dura. */
export function ajustarTramo(antes: Tramo, cambio: Partial<Tramo>): Tramo {
  const nuevo = { ...antes, ...cambio };
  if (aMinutos(nuevo.hasta) > aMinutos(nuevo.desde)) return nuevo;
  const largo = aMinutos(antes.hasta) - aMinutos(antes.desde);
  return cambio.hasta
    ? { ...nuevo, desde: aHora(Math.max(INICIO_DIA, aMinutos(nuevo.hasta) - largo)) }
    : { ...nuevo, hasta: aHora(Math.min(FIN_DIA, aMinutos(nuevo.desde) + largo)) };
}

/** Los horarios de «Horas exactas» → un día. Si dos se pisan, manda el último que se tocó. */
export function diaDeFilas(filas: readonly Tramo[], tocada = -1): DiaTipo {
  const orden = tocada < 0 ? filas : [...filas.filter((_, i) => i !== tocada), ...filas.slice(tocada, tocada + 1)];
  return orden.reduce<DiaTipo>((d, t) => pintar(d, aMinutos(t.desde), aMinutos(t.hasta), t.estado), { modo: "puede", tramos: [] });
}

/**
 * Qué mitad pierde su turno por unos minutos: un «No puedo» que empieza 14:00 (la mañana termina 14:15) o termina 14:30 (la tarde empieza
 * 14:00). «Solo mañanas» los guardaba así hasta el 2026-12-27. No se corrige solo —puede ser verdad—: se pregunta.
 * `visto` es lo que de verdad vale ese día: si la mitad ya no se puede por otra cosa, no hay nada que preguntar.
 */
export function pisaElRelevo(dia: DiaTipo, rango: Rango, visto: DiaTipo = dia): Franja | null {
  const pisa = (f: Franja) => estadoDeFranja(visto, f, rango) !== "no_puede"
    && tramosDe(dia).some((t) => t.estado === "no_puede" && (f === "manana" ? t.desde === aHora(FIN_MANANA) : t.hasta === aHora(INICIO_TARDE)));
  return pisa("manana") ? "manana" : pisa("tarde") ? "tarde" : null;
}

/** Deja libre la media hora del relevo. */
export const soltarRelevo = (dia: DiaTipo): DiaTipo => pintar(dia, FIN_MANANA, INICIO_TARDE, null);

// ── Fechas distintas ─────────────────────────────────────────────────────────

/** 0 = domingo. La cadena ya es una fecha de Lima: se cuenta en UTC para no correrla un día. */
export function diaSemanaDe(fecha: string): number {
  const [y, m, d] = fecha.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Lo marcado en una fecha, con la forma de un día. */
export function diaDeFecha(excepciones: readonly Excepcion[], fecha: string): DiaTipo {
  return diaDeTramos(excepciones.filter((x) => x.fecha === fecha)
    .map((x) => ({ desde: x.desde ?? PRIMERA_HORA, hasta: x.hasta ?? ULTIMA_HORA, estado: x.estado })));
}

/** Cambia lo marcado en una fecha; un día «Puedo» la quita de la lista. */
export function conFecha(excepciones: readonly Excepcion[], fecha: string, dia: DiaTipo): Excepcion[] {
  const nuevas: Excepcion[] = esEstadoDeDia(dia.modo)
    ? [{ fecha, desde: null, hasta: null, estado: dia.modo }]
    : tramosDe(dia).map((t) => ({ fecha, ...t }));
  return [...excepciones.filter((x) => x.fecha !== fecha), ...nuevas].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

const PESO: Record<EstadoFranja, number> = { mixto: 0, puede: 0, prefiere_trabajar: 1, prefiere_no: 2, no_puede: 3 };
const porMediaHora = (elegir: (desde: number) => EstadoFranja): DiaTipo => {
  const tramos: Tramo[] = [];
  for (let m = INICIO_DIA; m < FIN_DIA; m += 30) {
    const estado = elegir(m);
    if (estado !== "puede" && estado !== "mixto") tramos.push({ desde: aHora(m), hasta: aHora(m + 30), estado });
  }
  return diaDeTramos(tramos);
};

/** Lo que de verdad vale en una fecha: la base suma lo de la semana y lo de la fecha, y donde se pisan pesa lo más restrictivo. */
export function juntar(dia: DiaTipo, deLaSemana: DiaTipo): DiaTipo {
  return porMediaHora((m) => {
    const [a, b] = [estadoEntre(dia, m, m + 30), estadoEntre(deLaSemana, m, m + 30)];
    return PESO[a] > PESO[b] ? a : b;
  });
}

/** De un día, solo lo que es más estricto que en el otro. */
export function loMasEstricto(dia: DiaTipo, que: DiaTipo): DiaTipo {
  return porMediaHora((m) => {
    const a = estadoEntre(dia, m, m + 30);
    return PESO[a] > PESO[estadoEntre(que, m, m + 30)] ? a : "puede";
  });
}

/** Lo que vale en una fecha según una disponibilidad entera: su semana y, si tiene, lo de esa fecha. */
export const loQueVale = (d: { semana: SemanaTipo; excepciones: readonly Excepcion[] }, fecha: string): DiaTipo =>
  juntar(diaDeFecha(d.excepciones, fecha), d.semana[diaSemanaDe(fecha)]);

export const fechasDe = (excepciones: readonly Excepcion[]): string[] => [...new Set(excepciones.map((x) => x.fecha))].sort();

/** Las que entran en la vigencia: las de afuera no se envían (la base las rechazaría) y la pantalla lo dice. */
export function dentroDeVigencia(excepciones: readonly Excepcion[], desde: string, hasta: string | null): Excepcion[] {
  return excepciones.filter((x) => x.fecha >= desde && (hasta === null || x.fecha <= hasta));
}

/**
 * Desde cuándo proponer que rija: hoy, o el día 1 del mes siguiente si falta una
 * semana o menos. Al aprobarla, la anterior se corta ese día (0584): proponer
 * «hoy» un 27 cambiaría los últimos días de un mes que ya está armado.
 */
export function desdeSugerido(hoy: string): string {
  return sumarMeses(`${hoy.slice(0, 7)}-01`, 1) <= sumarDias(hoy, 8) ? primeroDelMesSiguiente(hoy) : hoy;
}

export const primeroDelMesSiguiente = (fecha: string): string => sumarMeses(`${fecha.slice(0, 7)}-01`, 1);

// ── Lo guardado ──────────────────────────────────────────────────────────────

/** Lo que las dos pantallas leen de `disponibilidades` con sus bloques. */
export interface FilaDisponibilidad {
  id: string;
  estado: string;
  creada_at: string;
  motivo: Motivo | null;
  nota: string | null;
  vigente_desde: string;
  vigente_hasta: string | null;
  horario_fijo: boolean;
  disponibilidad_bloques: Bloque[];
}

type ConEstado = Pick<FilaDisponibilidad, "estado" | "creada_at" | "vigente_desde" | "vigente_hasta">;

const cubre = (f: { vigente_desde: string; vigente_hasta: string | null }, fecha: string) =>
  f.vigente_desde <= fecha && (!f.vigente_hasta || f.vigente_hasta >= fecha);

/**
 * En qué está la disponibilidad de una persona.
 *   vigente    la aprobada que rige hoy.
 *   proximas   las aprobadas por empezar, en orden. A fin de mes lo normal es tener una, y puede haber más.
 *   pendiente  la que espera respuesta (la base deja una sola).
 *   conversar  la que su líder quiere conversar, solo si es lo ÚLTIMO que pasó: esa fila no cambia de estado nunca, y sin mirar la fecha
 *              el aviso seguía ahí después de que le aprobaran otra.
 *   cerrada    la que se cerró sin aprobarse (0656), también solo si es lo último.
 */
export function queHay<T extends ConEstado>(filas: readonly T[], hoy: string) {
  const aprobadas = filas.filter((f) => f.estado === "aprobada");
  const ultima = filas.reduce<T | null>((u, f) => (!u || f.creada_at > u.creada_at ? f : u), null);
  return {
    vigente: aprobadas.find((f) => cubre(f, hoy)) ?? null,
    proximas: aprobadas.filter((f) => f.vigente_desde > hoy).sort((a, b) => a.vigente_desde.localeCompare(b.vigente_desde)),
    pendiente: filas.find((f) => f.estado === "enviada") ?? null,
    conversar: ultima?.estado === "conversar" ? ultima : null,
    cerrada: ultima?.estado === "cerrada" ? ultima : null,
  };
}

/**
 * ¿Tiene horario fijo el día en que empezaría lo que se le aprueba? Lo marca quien aprueba, no ella: hay que partir de esto, o lo pierde sin que
 * nadie lo decida. Manda la aprobada que cubre ese día (hoy, si ya empezó); si ninguna, la que sigue; y si tampoco, la última que tuvo.
 */
export function tieneHorarioFijo(filas: readonly FilaDisponibilidad[], desde: string, hoy: string): boolean {
  const dia = desde > hoy ? desde : hoy;
  const aprobadas = filas.filter((f) => f.estado === "aprobada" && (!f.vigente_hasta || f.vigente_hasta >= hoy))
    .sort((a, b) => a.vigente_desde.localeCompare(b.vigente_desde));
  return (aprobadas.find((f) => cubre(f, dia)) ?? aprobadas.find((f) => f.vigente_desde > dia) ?? aprobadas[aprobadas.length - 1])?.horario_fijo ?? false;
}

/** Una tarjeta por responder. `llego`: apareció con la pantalla ya abierta. */
export interface TarjetaPorResponder<T> { d: T; llego: boolean }

/**
 * Las tarjetas por responder, sin moverlas ni cambiarlas mientras alguien las lee. La pantalla se pone al día sola: si una tarjeta cambiara de
 * contenido o de sitio, el toque en «Aprobar» aprobaría algo que nadie leyó. Las que ya están se quedan como se leyeron, y las de otras
 * personas llegan al final. `enPantalla` null: es la primera lectura.
 */
export function tarjetasPorResponder<T extends { persona_id: string }>(enPantalla: readonly TarjetaPorResponder<T>[] | null, enviadas: readonly T[]): TarjetaPorResponder<T>[] {
  if (!enPantalla) return enviadas.map((d) => ({ d, llego: false }));
  return [...enPantalla, ...enviadas.filter((e) => !enPantalla.some((t) => t.d.persona_id === e.persona_id)).map((d) => ({ d, llego: true }))];
}

/**
 * Lo que espera respuesta y lo aprobado, en una sola cadena para saber si algo cambió. No basta con mirar si hay una fila nueva: aprobar cambia
 * el estado de la misma fila, retirarla la saca, y aprobar otra le recorta el fin.
 */
export const fotoDe = (filas: readonly Pick<FilaDisponibilidad, "id" | "estado" | "vigente_hasta">[]): string =>
  filas.filter((f) => f.estado === "enviada" || f.estado === "aprobada").map((f) => `${f.id} ${f.estado} ${f.vigente_hasta ?? ""}`).sort().join("|");

/** Con lo que abre el editor. Todo lo guardado vuelve: lo que no volvía, se perdía al enviar de nuevo. */
export interface DisponibilidadInicial {
  id: string; semana: SemanaTipo; excepciones: Excepcion[]; motivo: MotivoLimite | null; desde: string; hasta: string | null; nota: string;
  /** Solo se lee: lo decide quien aprueba. */
  fijo: boolean;
}

/** De los bloques guardados, los que cuentan: las preferencias de antes de la 0656 ya no las lee la sugerencia. */
export const soloLimites = (bloques: readonly Bloque[]): Bloque[] => bloques.filter((b) => b.estado === "no_puede");

/** «Otro» y «Solo preferencias» no vuelven: quien reabre uno de esos elige el motivo de nuevo. */
export function inicialDe(f: FilaDisponibilidad): DisponibilidadInicial {
  return { id: f.id, ...desdeBloques(soloLimites(f.disponibilidad_bloques)), motivo: limiteDe(f.motivo)?.valor ?? null, desde: f.vigente_desde, hasta: f.vigente_hasta, nota: f.nota ?? "", fijo: f.horario_fijo };
}

/**
 * Las fechas con que abre. Lo que todavía no empieza vuelve igual. De lo que ya empezó se propone desde cuándo cambia, y si termina antes de
 * ese día, hoy: saltar al mes siguiente le quitaba el fin y volvía largo algo de unos días. Con el fin ya pasado sigue siendo temporal: termina
 * con el mes en que empieza, a la vista para cambiarlo. `hasta` null = la pantalla propone el máximo (también lo de antes de la 0656, que podía
 * no terminar).
 */
export function vigenciaInicial(ini: Pick<DisponibilidadInicial, "desde" | "hasta"> | undefined, hoy: string): { desde: string; hasta: string | null } {
  const sugerido = desdeSugerido(hoy);
  if (!ini) return { desde: sugerido, hasta: null };
  if (ini.desde >= hoy) return { desde: ini.desde, hasta: ini.hasta };
  if (ini.hasta && ini.hasta < hoy) return { desde: sugerido, hasta: sumarDias(primeroDelMesSiguiente(sugerido), -1) };
  return { desde: ini.hasta && ini.hasta < sugerido ? hoy : sugerido, hasta: ini.hasta };
}

/** Cuál de las aprobadas vale en una fecha. */
export const laQueRige = <T extends DisponibilidadInicial>(aprobadas: readonly T[], fecha: string): T | null =>
  aprobadas.find((a) => cubre({ vigente_desde: a.desde, vigente_hasta: a.hasta }, fecha)) ?? null;

/** Lo que se está por aprobar: con esto se compara lo que ya tiene aprobado. */
export interface Nueva { semana: SemanaTipo; excepciones: readonly Excepcion[]; desde: string; hasta: string | null }

/**
 * La aprobada que sigue valiendo en una fecha de FUERA de la nueva. Antes de que empiece, la que rige ese día; después de que termina, solo una
 * que empieza después: la que se cruzaba no vuelve (0648).
 */
export function laQueSigue<T extends DisponibilidadInicial>(aprobadas: readonly T[], nueva: Pick<Nueva, "desde" | "hasta">, fecha: string): T | null {
  const a = laQueRige(aprobadas, fecha);
  return a && (fecha < nueva.desde || (nueva.hasta !== null && a.desde > nueva.hasta)) ? a : null;
}

/** La aprobada que iba más allá del fin de la nueva: no vuelve al terminar. Es una a lo más, porque dos aprobadas no se cruzan. */
const laQueNoVuelve = (aprobadas: readonly DisponibilidadInicial[], { hasta }: Pick<Nueva, "hasta">): DisponibilidadInicial | null =>
  hasta === null ? null : aprobadas.find((a) => a.desde <= hasta && (a.hasta === null || a.hasta > hasta)) ?? null;

type Quitado = { desde: string; semana: SemanaTipo; excepciones: Excepcion[] };

/** Lo que una aprobada dice entre dos fechas y `queda` no. De la semana, solo los días que caen ahí: en un cruce de tres días no hay siete. */
function loQueFalta(aprobada: DisponibilidadInicial, queda: Pick<Nueva, "semana" | "excepciones">, desde: string, hasta: string | null): Quitado | null {
  if (hasta !== null && hasta < desde) return null;
  const conAlgo = new Set(fechasDe(queda.excepciones));
  const semana = Object.fromEntries(ORDEN_DIAS.map((d) => {
    const primera = sumarDias(desde, (d - diaSemanaDe(desde) + 7) % 7);
    const deSemana = loMasEstricto(aprobada.semana[d], queda.semana[d]);
    // Si cada uno de esos días tiene además su fecha marcada, se compara con lo que de verdad vale en ella.
    let falta: DiaTipo = { modo: "puede", tramos: [] };
    for (let f = primera; tramosDe(deSemana).length > 0 && (hasta === null || f <= hasta); f = sumarDias(f, 7)) {
      if (!conAlgo.has(f)) return [d, deSemana];
      falta = juntar(falta, loMasEstricto(aprobada.semana[d], loQueVale(queda, f)));
    }
    return [d, falta];
  })) as SemanaTipo;
  const excepciones = fechasDe(aprobada.excepciones).filter((f) => f >= desde && (hasta === null || f <= hasta))
    .reduce<Excepcion[]>((xs, f) => conFecha(xs, f, loMasEstricto(diaDeFecha(aprobada.excepciones, f), loQueVale(queda, f))), []);
  return aBloques(semana, excepciones).length > 0 ? { desde, semana, excepciones } : null;
}

const laMayor = (...fechas: string[]) => fechas.reduce((a, b) => (a > b ? a : b));

/** Los días, de hoy en adelante, en que la nueva ocupa el lugar de una aprobada. */
function cruce(aprobada: Pick<Nueva, "desde" | "hasta">, nueva: Pick<Nueva, "desde" | "hasta">, hoy: string): Pick<Nueva, "desde" | "hasta"> | null {
  const desde = laMayor(hoy, aprobada.desde, nueva.desde);
  const hasta = [aprobada.hasta, nueva.hasta].filter((f) => f !== null).sort()[0] ?? null;
  return hasta !== null && hasta < desde ? null : { desde, hasta };
}

/**
 * De una aprobada, lo que dejaría de valer MIENTRAS rige la nueva. Al aprobar, la base corta la que ya regía el día anterior y reemplaza entera
 * la que empieza dentro de la nueva (0584, 0648). null si no se cruzan, si ya pasó o si la nueva ya dice lo mismo.
 */
export function loQueSeQuita(aprobada: DisponibilidadInicial, nueva: Nueva, hoy: string): Quitado | null {
  const c = cruce(aprobada, nueva, hoy);
  return c && loQueFalta(aprobada, nueva, c.desde, c.hasta);
}

/** Lo aprobado que tampoco vale DESPUÉS de que la nueva termine. */
export function loQueNoVuelve(aprobadas: readonly DisponibilidadInicial[], nueva: Nueva, hoy: string): Quitado | null {
  const a = laQueNoVuelve(aprobadas, nueva);
  return a && loQueFalta(a, { semana: semanaVacia(), excepciones: [] }, laMayor(hoy, sumarDias(nueva.hasta!, 1)), a.hasta);
}

/**
 * Todo lo que se pierde al aprobar la nueva, una frase por cosa y en orden. Lo dicen igual quien la manda y quien la aprueba.
 * `propia` es la que se está cambiando: lo que le quitaron mientras rige lo acaba de quitar esa misma persona, y no hace falta repetírselo.
 */
export function avisosAlAprobar(aprobadas: readonly DisponibilidadInicial[], nueva: Nueva, hoy: string, quien: "tu" | "ella", propia?: string): string[] {
  const tu = quien === "tu", tiene = tu ? "tienes" : "tiene";
  const dice = (q: Quitado) => `«${resumenEnPalabras(q.semana, q.excepciones, quien).join(" ")}»`;
  const noVuelve = loQueNoVuelve(aprobadas, nueva, hoy);
  const fin = noVuelve && dice(noVuelve);
  const quita = aprobadas.filter((a) => a.id !== propia).flatMap((a) => loQueSeQuita(a, nueva, hoy) ?? [])
    .sort((a, b) => a.desde.localeCompare(b.desde)).map((q) => ({ desde: diaMes(q.desde), que: dice(q) }));
  // Lo mismo que se quita es lo que después no vuelve: se dice una vez.
  if (fin && quita.length === 1 && quita[0].que === fin) {
    return [`Desde el ${quita[0].desde} deja de valer lo que ${tiene} aprobado, y después del ${diaMes(nueva.hasta!)} no vuelve: ${fin}`];
  }
  return [
    ...quita.map((q) => `Desde el ${q.desde} deja de valer lo que ${tiene} aprobado: ${q.que}`),
    ...(fin ? [`Después del ${diaMes(nueva.hasta!)} no vuelve lo que ${tiene} aprobado: ${fin}`] : []),
  ];
}

/**
 * Qué pasa con su horario fijo. `fijo` es la casilla de quien aprueba; null, si quien lee es ella, que no lo decide: se le dice solo lo seguro.
 * La nueva lleva un solo valor para todos sus días, así que si lo aprobado no coincide —diciembre sin fijo y enero con fijo— algo cambia siempre.
 */
export function avisosDelFijo(aprobadas: readonly DisponibilidadInicial[], nueva: Nueva, hoy: string, fijo: boolean | null): string[] {
  const primero = (con: boolean) => aprobadas.filter((a) => a.fijo === con).flatMap((a) => cruce(a, nueva, hoy)?.desde ?? []).sort()[0];
  const deja = (f: string) => `Desde el ${diaMes(f)} ${fijo === null ? "dejas" : "deja"} de tener horario fijo.`;
  const [conFijo, sinFijo] = [primero(true), primero(false)];
  if (fijo === false) return conFijo ? [deja(conFijo)] : [];
  return [
    ...(fijo && conFijo && sinFijo ? [`Desde el ${diaMes(sinFijo)} pasa a tener horario fijo.`] : []),
    ...(laQueNoVuelve(aprobadas, nueva)?.fijo ? [deja(sumarDias(nueva.hasta!, 1))] : []),
  ];
}

/** Qué vale cuando la nueva termine. "" si no termina, o si no hay nada que limite ni ahora ni después. */
export function loDeDespues(aprobadas: readonly DisponibilidadInicial[], nueva: Nueva, quien: "tu" | "ella"): string {
  const { hasta } = nueva;
  if (hasta === null || (aBloques(nueva.semana, [...nueva.excepciones]).length === 0 && !laQueNoVuelve(aprobadas, nueva))) return "";
  const siguiente = aprobadas.map((a) => a.desde).filter((d) => d > hasta).sort()[0];
  if (siguiente === sumarDias(hasta, 1)) return `Después vale lo aprobado desde el ${diaMes(siguiente)}.`;
  return `Después${siguiente ? `, y hasta el ${diaMes(sumarDias(siguiente, -1))},` : ""} ${quien === "tu" ? "quedas" : "queda"} sin límites.`;
}

// ── Validar (espeja los CHECK y el EXCLUDE de la 0584) ───────────────────────

const MAX_BLOQUES = 60;

export function validar(semana: SemanaTipo, excepciones: Excepcion[]): string | null {
  const n = aBloques(semana, excepciones).length;
  if (n > MAX_BLOQUES) return `Marcaste ${n} horarios y entran ${MAX_BLOQUES}. En las fechas distintas, marca el día entero en vez de horas sueltas.`;
  const revisar = (tramos: { desde: string | null; hasta: string | null }[], donde: string): string | null => {
    const conHoras = tramos.filter((t) => t.desde && t.hasta) as { desde: string; hasta: string }[];
    for (const t of conHoras) {
      if (aMinutos(t.hasta) <= aMinutos(t.desde)) return `${donde}: el tramo de ${t.desde} a ${t.hasta} termina antes de empezar.`;
      if (aMinutos(t.desde) % 30 !== 0 || aMinutos(t.hasta) % 30 !== 0) return `${donde}: las horas van de media en media hora.`;
    }
    const orden = [...conHoras].sort((a, b) => aMinutos(a.desde) - aMinutos(b.desde));
    for (let i = 1; i < orden.length; i++) {
      if (aMinutos(orden[i].desde) < aMinutos(orden[i - 1].hasta)) return `${donde}: dos tramos se cruzan. Júntalos en uno.`;
    }
    if (tramos.some((t) => !t.desde) && tramos.length > 1) return `${donde}: «todo el día» no se junta con tramos.`;
    return null;
  };
  for (const d of ORDEN_DIAS) {
    const dia = semana[d];
    if (dia.modo === "horas") {
      const e = revisar(dia.tramos, `El ${NOMBRE_DIA[d]}`);
      if (e) return e;
    }
  }
  const porFecha = new Map<string, Excepcion[]>();
  for (const x of excepciones) porFecha.set(x.fecha, [...(porFecha.get(x.fecha) ?? []), x]);
  for (const [fecha, xs] of porFecha) {
    const e = revisar(xs, `El ${diaMes(fecha)}`);
    if (e) return e;
  }
  return null;
}

// ── Horas libres contra la jornada ───────────────────────────────────────────

/**
 * Cuántas horas a la semana le quedan disponibles dentro de la ventana de la
 * sede, descontando solo lo que NO PUEDE (prefiere no = sigue disponible). No
 * resta refrigerios: es una cota, no un horario. null si no hay ventana.
 */
export function horasDisponibles(semana: SemanaTipo, ventana: Ventana[]): number | null {
  if (ventana.length === 0) return null;
  let min = 0;
  for (const v of ventana) {
    const abre = aMinutos(v.abre);
    const cierra = aMinutos(v.cierra);
    if (cierra <= abre) continue;
    const dia = semana[v.dia] ?? { modo: "puede", tramos: [] };
    if (dia.modo === "no_puede") continue;
    let libre = cierra - abre;
    if (dia.modo === "horas") {
      for (const t of dia.tramos) {
        if (t.estado !== "no_puede") continue;
        const ini = Math.max(abre, aMinutos(t.desde));
        const fin = Math.min(cierra, aMinutos(t.hasta));
        if (fin > ini) libre -= fin - ini;
      }
    }
    min += Math.max(0, libre);
  }
  return min / 60;
}

/** El aviso contra la jornada, o null si alcanza o no se puede medir. */
export function avisoDeHoras(libres: number | null, jornada: number | null, quien: "tu" | "ella" = "tu"): string | null {
  if (libres === null || jornada === null || libres >= jornada) return null;
  const h = (x: number) => (Number.isInteger(x) ? `${x} h` : `${x.toFixed(1).replace(".", ",")} h`);
  return quien === "tu"
    ? `Te quedan ${h(libres)} a la semana y tu jornada es de ${h(jornada)}. Tu líder de equipo lo va a conversar contigo.`
    : `Le quedan ${h(libres)} a la semana y su jornada es de ${h(jornada)}.`;
}

// ── Un día, para dibujarlo ───────────────────────────────────────────────────

export interface TrozoDelDia {
  desde: number;
  hasta: number;
  estado: "puede" | "no_puede";
}

/**
 * El día partido en trozos seguidos, en minutos y dentro de [abre, cierra]: qué puede y qué no.
 *
 * La disponibilidad se marca de media en media hora y las tiendas abren 7:45: «no puede de 8:00 a 14:00» deja 15 minutos libres
 * que nadie ofreció. Un trozo de menos de media hora se suma al de al lado.
 */
export function trozosDelDia(dia: DiaTipo | undefined, abre: number, cierra: number): TrozoDelDia[] {
  if (cierra <= abre) return [];
  if (!dia || dia.modo !== "horas") return [{ desde: abre, hasta: cierra, estado: dia?.modo === "no_puede" ? "no_puede" : "puede" }];
  const cortes = [...new Set([abre, cierra, ...dia.tramos.flatMap((t) => [aMinutos(t.desde), aMinutos(t.hasta)])])]
    .filter((m) => m >= abre && m <= cierra).sort((a, b) => a - b);
  const out: TrozoDelDia[] = [];
  for (let i = 0; i + 1 < cortes.length; i++) {
    const [desde, hasta] = [cortes[i], cortes[i + 1]];
    const aca = dia.tramos.some((t) => t.estado === "no_puede" && aMinutos(t.desde) <= desde && aMinutos(t.hasta) >= hasta);
    const estado = aca ? "no_puede" : "puede";
    const ult = out[out.length - 1];
    if (ult && ult.estado === estado) ult.hasta = hasta;
    else out.push({ desde, hasta, estado });
  }
  while (out.length > 1) {
    const i = out.findIndex((t) => t.hasta - t.desde < 30);
    if (i < 0) break;
    const junto = out[i > 0 ? i - 1 : 1];
    junto.desde = Math.min(junto.desde, out[i].desde);
    junto.hasta = Math.max(junto.hasta, out[i].hasta);
    out.splice(i, 1);
  }
  return out;
}

const horaDe = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;

/** Lo que se escribe encima, siempre del límite: «No puede», «No desde 14:30», «No antes de 14:00», «No 10:00–12:00». null si puede, o si son varios. */
export function textoDelLimite(trozos: readonly TrozoDelDia[]): string | null {
  const no = trozos.filter((t) => t.estado === "no_puede");
  if (no.length !== 1) return null;
  const abre = trozos[0].desde, cierra = trozos[trozos.length - 1].hasta, [{ desde, hasta }] = no;
  if (desde === abre) return hasta === cierra ? "No puede" : `No antes de ${horaDe(hasta)}`;
  return hasta === cierra ? `No desde ${horaDe(desde)}` : `No ${horaDe(desde)}–${horaDe(hasta)}`;
}

// ── En palabras ──────────────────────────────────────────────────────────────

export function diaMes(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MESES[m - 1]}`;
}

export function lista(xs: string[]): string {
  if (xs.length <= 1) return xs.join("");
  return `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
}

/** «de 10:00 a 12:00»; en los bordes, «desde las 14:30», «antes de las 14:00» o «todo el día»: nadie dice «hasta las 24:00». */
export function textoDeTramo(desde: string | null, hasta: string | null): string {
  const [ini, fin] = [desde ?? PRIMERA_HORA, hasta ?? ULTIMA_HORA];
  if (ini === PRIMERA_HORA) return fin === ULTIMA_HORA ? "todo el día" : `antes de las ${fin}`;
  return fin === ULTIMA_HORA ? `desde las ${ini}` : `de ${ini} a ${fin}`;
}

/** Los días que dicen lo mismo van juntos: «todos los días desde las 14:30», «los martes y jueves de 08:30 a 14:00». */
function porDias(pares: { dia: number; texto: string }[]): string[] {
  const grupos = new Map<string, number[]>();
  for (const p of pares) grupos.set(p.texto, [...(grupos.get(p.texto) ?? []), p.dia]);
  return [...grupos].map(([texto, dias]) =>
    dias.length === 7 ? `todos los días${texto === "todo el día" ? "" : ` ${texto}`}` : `los ${lista(dias.map((d) => PLURAL_DIA[d]))} ${texto}`);
}

const VERBO: Record<EstadoBloque, { tu: string; ella: string }> = {
  no_puede: { tu: "No puedes", ella: "No puede" },
  prefiere_no: { tu: "Prefieres no", ella: "Prefiere no" },
  prefiere_trabajar: { tu: "Prefieres trabajar", ella: "Prefiere trabajar" },
};

/** Un día en una frase corta, para la voz: «no puedes desde las 14:30», «puedes todo el día». */
export function diaEnPalabras(dia: DiaTipo, quien: "tu" | "ella"): string {
  const tramos = tramosDe(dia);
  if (tramos.length === 0) return quien === "tu" ? "puedes todo el día" : "puede todo el día";
  return lista(tramos.map((t) => `${VERBO[t.estado][quien].toLowerCase()} ${textoDeTramo(t.desde, t.hasta)}`));
}

/** Los días de la semana tipo por estado, cada uno con sus horas dichas por `decir`. */
function porEstado(semana: SemanaTipo, decir: typeof textoDeTramo): Record<EstadoBloque, { dia: number; texto: string }[]> {
  const partes: Record<EstadoBloque, { dia: number; texto: string }[]> = { no_puede: [], prefiere_no: [], prefiere_trabajar: [] };
  for (const d of ORDEN_DIAS) {
    const dia = semana[d];
    if (esEstadoDeDia(dia.modo)) {
      partes[dia.modo].push({ dia: d, texto: "todo el día" });
    } else if (dia.modo === "horas") {
      for (const e of ESTADOS_DE_TRAMO) {
        const ts = dia.tramos.filter((t) => t.estado === e).map((t) => decir(t.desde, t.hasta));
        if (ts.length) partes[e].push({ dia: d, texto: lista(ts) });
      }
    }
  }
  return partes;
}

/**
 * «No puedes: los martes de 08:30 a 14:00 y los domingos todo el día.
 *  Prefieres no: los sábados de 18:00 a 20:00. Además: el 15 nov no puedes de
 *  16:00 a 20:00.» — o «Puedes cualquier día y hora.» si no hay nada.
 *
 * En frases, para citarlo dentro de un aviso o del historial. Para mostrarlo solo, `resumenCorto`.
 */
export function resumenEnPalabras(semana: SemanaTipo, excepciones: Excepcion[], quien: "tu" | "ella" = "tu"): string[] {
  const verbo = (e: EstadoBloque) => VERBO[e][quien];
  const partes = porEstado(semana, textoDeTramo);
  const lineas: string[] = [];
  for (const e of ESTADOS_DE_TRAMO) {
    if (partes[e].length) lineas.push(`${verbo(e)}: ${lista(porDias(partes[e]))}.`);
  }
  if (excepciones.length) {
    const xs = excepciones.map((x) =>
      `el ${diaMes(x.fecha)} ${verbo(x.estado).toLowerCase()} ${textoDeTramo(x.desde, x.hasta)}`);
    lineas.push(`Además: ${lista(xs)}.`);
  }
  if (lineas.length === 0) lineas.push(quien === "tu" ? "Puedes cualquier día y hora." : "Puede cualquier día y hora.");
  return lineas;
}

/** «desde 14:30», «antes de 14:00», «14:30–18:00»: `textoDeTramo` sin artículos ni ceros de más. */
const tramoCorto = (desde: string | null, hasta: string | null) =>
  textoDeTramo(desde, hasta).replace("las ", "").replace(/^de (\S+) a /, "$1–").replace(/\b0(?=\d:)/g, "");

/** «1 al 31 ene», «28 dic al 3 ene». */
const delAl = (desde: string, hasta: string) => `${desde.slice(0, 7) === hasta.slice(0, 7) ? Number(desde.slice(8)) : diaMes(desde)} al ${diaMes(hasta)}`;

/** «Desde el 1 ene», «Del 1 al 31 ene», «Solo el 5 ene». */
export function vigenciaCorta(desde: string, hasta: string | null): string {
  return hasta === null ? `Desde el ${diaMes(desde)}` : hasta === desde ? `Solo el ${diaMes(desde)}` : `Del ${delAl(desde, hasta)}`;
}

/** Tres fechas seguidas o más se dicen de punta a punta: un viaje de diez días no son diez fechas. */
function fechasCortas(fechas: string[]): string[] {
  const tandas: string[][] = [];
  for (const f of [...fechas].sort()) {
    const ultima = tandas[tandas.length - 1];
    if (ultima && sumarDias(ultima[ultima.length - 1], 1) === f) ultima.push(f);
    else tandas.push([f]);
  }
  return tandas.flatMap((t) => (t.length < 3 ? t.map(diaMes) : [delAl(t[0], t[t.length - 1])]));
}

/**
 * Lo mismo que `resumenEnPalabras`, para leerlo de un vistazo: «No puedes» y sus partes, «lun y mar desde 14:30», «mié 14:30–18:00», «12 ene antes de
 * 14:00». Los días van como en la barra que se acaba de tocar. No omite nada: es lo que lee la líder antes de aprobar.
 */
export function resumenCorto(semana: SemanaTipo, excepciones: Excepcion[], quien: "tu" | "ella" = "tu"): { verbo: string; partes: string[] }[] {
  const juntos = <T,>(xs: { de: T; texto: string }[]) => {
    const grupos = new Map<string, T[]>();
    for (const x of xs) grupos.set(x.texto, [...(grupos.get(x.texto) ?? []), x.de]);
    return [...grupos];
  };
  const semanal = porEstado(semana, tramoCorto);
  const lineas = ESTADOS_DE_TRAMO.map((e) => ({
    verbo: VERBO[e][quien],
    partes: [
      ...juntos(semanal[e].map((x) => ({ de: x.dia, texto: x.texto }))).map(([texto, dias]) =>
        `${dias.length === 7 ? "todos los días" : lista(dias.map((d) => NOMBRE_DIA[d].slice(0, 3)))} ${texto}`),
      ...juntos(excepciones.filter((x) => x.estado === e).map((x) => ({ de: x.fecha, texto: tramoCorto(x.desde, x.hasta) }))).map(([texto, fechas]) =>
        `${lista(fechasCortas(fechas))} ${texto}`),
    ],
  })).filter((l) => l.partes.length > 0);
  return lineas.length > 0 ? lineas : [{ verbo: quien === "tu" ? "Puedes" : "Puede", partes: ["cualquier día y hora"] }];
}
