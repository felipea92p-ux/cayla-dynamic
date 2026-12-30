"use client";

// ============================================================================
// TablaSemana — Horarios · Semana: una fila por persona y una columna por día (2026-11-07, rediseño del 2026-12-26)
// ============================================================================
// Un rol de turnos: el color dice si es mañana, día largo o tarde (lib/turno-color.ts), y la hora va escrita. Tocar un
// nombre abre la semana de esa persona; tocar una casilla, el editor de turno de siempre.
//
// Los días seguidos con las mismas horas se dibujan como un solo bloque (2026-12-29): la hora se lee una vez y no cuatro.
// Por dentro siguen siendo siete casillas, una por día, que se tocan por separado. Cada fila tiene tres capas en el mismo
// lugar: el color, la casilla que se toca y, encima, lo escrito. Lo escrito va arriba para que nada de lo que le pase a
// una casilla tape la hora.
//
// Con `edicion`, las casillas se eligen como en una hoja de cálculo: arrastrando, con Mayús o Ctrl y clic, con las flechas o, en
// una pantalla táctil, tocándolas una por una (ahí arrastrar es bajar por la página). Aquí solo se elige: qué hora se pone lo decide
// EditorSemana. Una casilla que no se puede cambiar de a varias —hoy, un día que pasó— abre su ventana con un clic, como siempre.
//
// Al pasar por un nombre (2026-12-29), las otras filas se apagan y las horas de esa persona crecen: la de cada turno y su total. Lo hace la hoja de
// estilos (`data-tabla-semana`, en estilos/vidrio/pantallas.css) y solo desde el nombre, porque sobre las casillas se está eligiendo.
//
// Solo dibuja. Qué le toca a cada persona cada día lo resuelve jornada-esperada.ts, y las horas y la jornada,
// borrador-semana.ts.
// ============================================================================

import { Package } from "lucide-react";
import { Fragment, useRef, useState, type KeyboardEvent, type PointerEvent as ToqueDePuntero, type ReactNode } from "react";
import { BarraDeHoras, horasTexto } from "@/components/horarios/semana-persona";
import { CASILLA, Circulo, HorasDelTurno, IconoDeQuienSeSuma, SelloDeAlmuerzo } from "@/components/horarios/piezas";
import { cx } from "@/components/ui/cx";
import { textoCumple, type Cumple } from "@/lib/admin/borrador-semana";
import { aDecimal } from "@/lib/admin/almacen";
import { claveDe, diasIguales, estirar, nombreDelTramo, partesDe, rectangulo } from "@/lib/admin/edicion-semana";
import { NOMBRE_DE_QUIEN_SE_SUMA, type SeSuma } from "@/lib/admin/quienes-se-suman";
import { horaCorta } from "@/lib/admin/vista-horarios";
import { claseDelTurno, tipoDeTurno, type TipoDeTurno } from "@/lib/turno-color";

export type CasillaSemana = (
  | { tipo: "turno"; entrada: string; salida: string | null; almacen: string | null; /** Lleva almuerzo, tenga hora o no. */ almuerza?: boolean; /** «13:00», si se sabe. */ almuerzo?: string | null;
      /** Ese día es por honorarios, de alguien que pasa a planilla esta semana. */ seSuma?: SeSuma | null }
  | { tipo: "descanso" }
  | { tipo: "sin_turno" }
  /** Ese día todavía no entra, o ya terminó su contrato (0653): no se le pone turno. */
  | { tipo: "fuera"; cuando: "antes" | "despues" }
) & {
  /** Con la propuesta o el borrador a la vista: lo que esta casilla dice hoy, que lo nuevo reemplaza. */
  antes?: string;
  /** «7:45–14:15» o «descanso»: lo que dice su horario de siempre, si ese día es otra cosa (lo-de-siempre.ts). */
  siempre?: string;
  /** Hay un borrador guardado que cambia este día y no se está mirando: publicarlo escribe encima. */
  enBorrador?: boolean;
};

export interface FilaSemana {
  id: string;
  nombre: string;
  /** «María V.»: el que se escribe en la fila. El completo va en el title. */
  corto: string;
  lider: boolean;
  /** Por qué no suma a la meta («preselección», el área). Si viene, la fila va al final, punteada. */
  aparte?: string;
  /** Se sumó con el botón y toda su semana es así (quienes-se-suman.ts): va al final, con su ícono. */
  seSuma?: SeSuma | null;
  /** «hasta el 30 jun», «desde el 1 ene». Vacío si no hay nada que decir. */
  fechas?: string;
  /** «Falta su firma», «Falta decidir»: lo que DO tiene pendiente con su contrato. */
  pendiente?: string;
  /** Una por día, en el orden de `dias`. */
  casillas: CasillaSemana[];
  horas: Cumple;
}

export interface DiaDeLaTabla {
  iso: string;
  abr: string;
  num: string;
  hoy: boolean;
}

/** Elegir varias casillas para cambiarlas juntas. */
export interface EdicionDeTabla {
  elegidas: ReadonlySet<string>;
  alElegir: (claves: ReadonlySet<string>) => void;
  /** Si no, la casilla abre su ventana al tocarla. */
  seEdita: (personaId: string, iso: string) => boolean;
  /** Empezó a escribir sobre la tabla: la primera tecla, o "" si fue Enter. */
  alEscribir: (tecla: string) => void;
  alBorrar: () => void;
  /** Se arrastró el cuadrito de la esquina: lo elegido se repite en esas casillas. */
  alEstirar: (claves: string[]) => void;
}

/** Un turno sin hora de salida se pinta como si llegara al cierre: es lo mismo que cuenta el mapa. */
const HASTA_EL_CIERRE = 21;
const orden = (f: FilaSemana) => (f.lider ? 0 : f.aparte || f.seSuma ? 2 : 1);
/** Como se ven las filas. `sort` es estable: dentro de cada grupo queda el orden por nombre con que llegan. */
export const enOrden = <F extends FilaSemana>(filas: readonly F[]): F[] => [...filas].sort((a, b) => orden(a) - orden(b));
const COLUMNAS = "grid grid-cols-[minmax(8.5rem,1.3fr)_repeat(7,minmax(0,1fr))_5.5rem] items-center gap-1.5";

export function TablaSemana({ dias, filas, tipo = null, alTocarPersona, alTocarCasilla, edicion, esquina }: {
  dias: DiaDeLaTabla[];
  filas: FilaSemana[];
  /** El tipo de turno elegido en el filtro: los otros días de la fila se quedan, sin color. */
  tipo?: TipoDeTurno | null;
  alTocarPersona: (personaId: string) => void;
  /** Sin esto (quien solo mira) las casillas no se tocan. */
  alTocarCasilla?: (personaId: string, iso: string) => void;
  edicion?: EdicionDeTabla;
  /** Lo que va encima de los nombres, donde la tabla no tiene nada que decir. */
  esquina?: ReactNode;
}) {
  const ordenadas = enOrden(filas);
  const { tabla, propsDe, estirando, propsDelCuadrito } = useCasillas(ordenadas.map((f) => f.id), dias.map((d) => d.iso), edicion, alTocarCasilla);
  const elegida = (fila: number, dia: number) => Boolean(edicion && ordenadas[fila] && dias[dia] && edicion.elegidas.has(claveDe(ordenadas[fila].id, dias[dia].iso)));
  const estira = (fila: number, dia: number) => Boolean(estirando && ordenadas[fila] && dias[dia] && estirando.has(claveDe(ordenadas[fila].id, dias[dia].iso)));
  const cuadrito = edicion ? esquinaDelRectangulo(ordenadas.map((f) => f.id), dias.map((d) => d.iso), edicion.elegidas) : null;
  const celda = edicion ? "gridcell" : "cell";
  const elDia = (iso: string) => (edicion ? ordenadas.filter((f, i) => f.casillas[dias.findIndex((d) => d.iso === iso)].tipo !== "fuera" && edicion.seEdita(ordenadas[i].id, iso)).map((f) => claveDe(f.id, iso)) : []);
  return (
    <div ref={tabla} role={edicion ? "grid" : "table"} aria-multiselectable={edicion ? true : undefined} aria-label="Turnos de la semana, por persona" data-tabla-semana className={cx("@container flex flex-col", edicion && "select-none")}>
      <div role="row" className={cx(COLUMNAS, "!items-end pb-1 text-xs text-taupe")}>
        <span role="columnheader"><span className="sr-only">Persona</span>{esquina}</span>
        {dias.map((d) => {
          const claves = elDia(d.iso);
          return (
            <span key={d.iso} role="columnheader" aria-current={d.hoy ? "date" : undefined} className={cx("text-center", d.hoy && "font-semibold text-tinta")}>
              {d.hoy && <span className="mx-auto mb-0.5 block w-fit rounded-pildora bg-tinta px-2 text-micro text-crema">Hoy</span>}
              {claves.length === 0 ? <>{d.abr} {d.num}</> : (
                <button type="button" title="Elegir a todas ese día" onClick={() => edicion?.alElegir(new Set(claves))} className="w-full rounded-md py-0.5 hover:bg-tinta/10">{d.abr} {d.num}</button>
              )}
            </span>
          );
        })}
        <span role="columnheader"><span className="sr-only">Horas de la semana</span></span>
      </div>
      {ordenadas.map((f, fila) => (
        <div key={f.id} role="row" data-fila className={cx(COLUMNAS, "py-1")}>
          <div role="rowheader" style={{ gridColumn: 1, gridRow: 1 }} className="min-w-0">
            <button type="button" data-nombre onClick={() => alTocarPersona(f.id)} title={`Ver la semana de ${f.nombre}`} className="flex min-h-10 w-full min-w-0 items-center gap-2.5 text-left text-sm font-medium hover:underline">
              <Circulo nombre={f.corto} lider={f.lider} aparte={Boolean(f.aparte)} />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5"><span className="truncate">{f.corto}</span>{f.seSuma && <IconoDeQuienSeSuma quien={f.seSuma} escrito={!f.fechas} className="h-3.5 w-3.5 text-pizarra" />}</span>
                {(f.aparte || f.seSuma || f.fechas) && <span className="block truncate text-[11px] font-normal text-taupe">{/* Por honorarios y con su pase programado: el recibo ya dice lo primero, y las dos cosas no caben. */}{f.seSuma ? f.fechas || NOMBRE_DE_QUIEN_SE_SUMA[f.seSuma] : [f.aparte, f.fechas].filter(Boolean).join(", ")}</span>}
                {f.pendiente && <span className="block truncate text-[11px] font-medium text-ambar">{f.pendiente}</span>}
                {f.lider && <span className="sr-only">, líder de equipo</span>}
              </span>
            </button>
          </div>
          <Bloques casillas={f.casillas} dias={dias} tipo={tipo} apagada={Boolean(f.aparte)} />
          {f.casillas.map((c, i) => c.tipo !== "fuera" && c.siempre && <EsquinaDeDistinto key={dias[i].iso} columna={i + 2} color={colorDe(c, tipo)} />)}
          {f.casillas.map((c, i) => {
            const d = dias[i];
            const lugar = { gridColumn: i + 2, gridRow: 1 };
            if (c.tipo === "fuera") {
              const que = c.cuando === "antes" ? "todavía no entra" : "ya no está";
              return <div key={d.iso} role={celda} style={lugar} className="h-10 min-w-0" title={`${f.corto}: ${que}`}><span className="sr-only">{que}</span></div>;
            }
            const texto = c.tipo === "turno"
              ? `${c.entrada} a ${c.salida ?? "sin salida"}${c.almuerzo ? `, almuerza a las ${c.almuerzo}` : c.almuerza ? ", con almuerzo" : ""}${c.seSuma ? `, ${NOMBRE_DE_QUIEN_SE_SUMA[c.seSuma]}` : ""}${c.almacen ? `, almacén ${c.almacen}` : ""}`
              : c.tipo === "descanso" ? "descanso" : "sin turno";
            const aviso = c.antes !== undefined ? `, antes ${c.antes}` : c.enBorrador ? ", el borrador cambia este día" : "";
            return (
              // La casilla que se toca llena todo el alto de la fila y el espacio entre columnas: así lo elegido es un solo marco.
              <div key={d.iso} role={celda} aria-selected={edicion ? elegida(fila, i) : undefined} style={lugar} className="relative z-[1] -mx-[3px] -my-1 min-w-0 self-stretch">
                <button
                  type="button"
                  disabled={!alTocarCasilla}
                  {...propsDe(f.id, d.iso)}
                  aria-label={`${f.nombre}, ${[d.abr, d.num].filter(Boolean).join(" ")}: ${texto}${aviso}${c.siempre ? `, siempre ${c.siempre}` : ""}`}
                  title={c.enBorrador ? "El borrador de la semana cambia este día: si lo cambias aquí y después se publica el borrador, se queda lo del borrador." : c.siempre ? `${texto}. Siempre: ${c.siempre}` : texto}
                  className={cx("group flex h-full w-full items-center px-[3px] focus-visible:outline-offset-[-2px] disabled:cursor-default", elegida(fila, i) && "bg-rojo/15")}
                  style={{
                    boxShadow: estira(fila, i) ? marco("pizarra", estira(fila - 1, i), estira(fila, i + 1), estira(fila + 1, i), estira(fila, i - 1))
                      : elegida(fila, i) ? marco("rojo", elegida(fila - 1, i), elegida(fila, i + 1), elegida(fila + 1, i), elegida(fila, i - 1)) : undefined,
                  }}
                >
                  <span className="block h-10 w-full rounded-[9px] group-enabled:group-hover:bg-tinta/10" />
                </button>
                {/* Solo con ratón: es un atajo de «copiar y pegar», que sirve también sin arrastrar. */}
                {cuadrito === claveDe(f.id, d.iso) && (
                  <span aria-hidden title="Arrastra para repetirlo" {...propsDelCuadrito} className="absolute bottom-0 right-0 h-3 w-3 cursor-crosshair rounded-[3px] border-2 border-papel bg-rojo pointer-coarse:hidden" />
                )}
              </div>
            );
          })}
          <div role={celda} style={{ gridColumn: 9, gridRow: 1 }} className="pl-2" title={textoCumple(f.horas)}>
            <span data-total className={cx("block text-right text-sm font-semibold tabular-nums", f.horas.pasa48 ? "text-rojo-profundo" : f.horas.estado === "faltan" || f.horas.estado === "sobra" ? "text-ambar" : "text-tinta")}>
              {horasTexto(f.horas.horas)}<span className="sr-only">. {textoCumple(f.horas)}</span>
            </span>
            <BarraDeHoras horas={f.horas.horas} className="mt-1" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Se unen los turnos con las mismas horas en el mismo puesto. El almuerzo puede variar de un día a otro: su sello y su hora van en su día. Un
 * día por honorarios no se une con uno de planilla: el bloque lleva un solo recibo, y tiene que valer para todos sus días.
 */
const seUnen = (a: CasillaSemana, b: CasillaSemana) =>
  a.tipo === "turno" && b.tipo === "turno" && a.entrada === b.entrada && a.salida === b.salida && a.almacen === b.almacen
  && (a.seSuma ?? null) === (b.seSuma ?? null);

/** Con el color de la letra de ese turno: se ve igual sobre los tres colores y sobre un descanso. */
const colorDe = (c: CasillaSemana, elegido: TipoDeTurno | null) =>
  c.tipo === "turno" ? claseDelTurno(tipoDeTurno(aDecimal(c.entrada), c.salida ? aDecimal(c.salida) : HASTA_EL_CIERRE), elegido) : "text-taupe";

/**
 * Ese día no sigue su horario de siempre. Sin rojo: en una semana de campaña más de la mitad de los días son distintos a propósito, y en
 * esta tabla el rojo ya dice «elegido». Arriba a la izquierda, porque a la derecha va el sello del almuerzo.
 */
function EsquinaDeDistinto({ columna, color }: { columna: number; color: string }) {
  return (
    <span aria-hidden style={{ gridColumn: columna, gridRow: 1 }} className={cx("pointer-events-none relative z-[2] h-10 overflow-hidden rounded-[9px]", color, "!bg-transparent")}>
      <MarcaDeDistinto className="absolute left-0 top-0" />
    </span>
  );
}
export const MarcaDeDistinto = ({ className }: { className?: string }) => (
  <span aria-hidden className={cx("inline-block h-2.5 w-2.5 bg-current [clip-path:polygon(0_0,100%_0,0_100%)]", className)} />
);

/** Lo que cambia la propuesta, el borrador o lo que está sin guardar. */
const cambia = (c: CasillaSemana) => c.antes !== undefined || Boolean(c.enBorrador);

/** El color y lo escrito de una fila. No se lee en voz alta: cada casilla ya dice lo suyo. */
function Bloques({ casillas, dias, tipo, apagada }: { casillas: CasillaSemana[]; dias: DiaDeLaTabla[]; tipo: TipoDeTurno | null; apagada: boolean }) {
  const abr = dias.map((d) => d.abr);
  const bloques = diasIguales(casillas, seUnen);
  const bloqueDe = (i: number) => bloques.findIndex((b) => i <= b.hasta);
  // El borde de «en revisión» rodea el tramo que cambia, no cada día: uno por día pasaba por encima de la hora del bloque.
  const enRevision = diasIguales(casillas.map((c, i) => ({ c, i })), (a, b) => cambia(a.c) && cambia(b.c) && bloqueDe(a.i) === bloqueDe(b.i)).filter((t) => cambia(casillas[t.desde]));
  return [...enRevision.map((t) => (
    <span key={`cambia-${t.desde}`} aria-hidden style={{ gridColumn: `${t.desde + 2} / span ${t.hasta - t.desde + 1}`, gridRow: 1 }}
      className={cx(CASILLA, "pointer-events-none z-[2] outline outline-2 outline-offset-1 outline-dashed outline-pizarra")} />
  )), ...bloques.map((tramo) => {
    const c = casillas[tramo.desde], cuantos = tramo.hasta - tramo.desde + 1;
    const lugar = { gridColumn: `${tramo.desde + 2} / span ${cuantos}`, gridRow: 1 };
    const clave = dias[tramo.desde].iso;
    if (c.tipo === "fuera") return <span key={clave} aria-hidden style={lugar} className={cx(CASILLA, "border border-dashed border-sand")} />;
    const detalles = casillas.slice(tramo.desde, tramo.hasta + 1).map(detalleDe);
    // Si todos los días dicen lo mismo se escribe una vez; si no, cada uno en su columna.
    const iguales = detalles.every((x) => x.clave === detalles[0].clave);
    if (c.tipo !== "turno") {
      return <span key={clave} aria-hidden style={lugar} className={cx(CASILLA, "bg-sand/40 text-taupe")}>{detalles[0].dibujo}</span>;
    }
    const turno = { entrada: aDecimal(c.entrada), salida: c.salida ? aDecimal(c.salida) : null };
    const suyo = tipoDeTurno(turno.entrada, turno.salida ?? HASTA_EL_CIERRE), color = claseDelTurno(suyo, tipo);
    const uno = cuantos === 1, recibo = c.seSuma && <IconoDeQuienSeSuma quien={c.seSuma} escrito className="h-3 w-3" />;
    // Mientras la casilla no sobra a los lados, la hora le deja la esquina al sello: se corre a la izquierda (en dos pisos) o baja (en dos líneas).
    const almuerzan = casillas.slice(tramo.desde, tramo.hasta + 1).map((x) => x.tipo === "turno" && Boolean(x.almuerza));
    const cede = almuerzan.includes(true) && cx(uno && "pr-3.5 @[52rem]:pr-1", (recibo || detalles.some((x) => x.dibujo)) && cx("@[52rem]:translate-y-1", uno && "@[68rem]:translate-y-0"));
    return (
      <Fragment key={clave}>
        <span aria-hidden style={lugar} className={cx(CASILLA, color, apagada && "opacity-60")} />
        <span aria-hidden style={lugar} className={cx(CASILLA, color, "pointer-events-none z-[2] !bg-transparent", cede, apagada && "opacity-60")}>
          <span data-hora className="flex items-center gap-1 whitespace-nowrap">
            {recibo && <span className={cx("contents", uno && "@[52rem]:hidden @[66rem]:contents")}>{recibo}</span>}
            {uno ? <HorasDelTurno entrada={turno.entrada} salida={turno.salida} /> : `${horaCorta(turno.entrada)}–${turno.salida === null ? "…" : horaCorta(turno.salida)}`}
            {cuantos > 1 && <span className="hidden font-normal @[52rem]:inline">{nombreDelTramo(tramo, abr)}</span>}
            {c.almacen && <Package className="hidden h-3.5 w-3.5 shrink-0 @[52rem]:block" />}
          </span>
          {/* En una casilla mediana el recibo no cabe al lado de la hora: baja con la segunda línea. */}
          {iguales ? (uno && recibo ? <span className="flex items-center gap-1"><span className="hidden @[52rem]:block @[66rem]:hidden">{recibo}</span>{detalles[0].dibujo}</span> : detalles[0].dibujo) : (
            <span className="grid w-full justify-items-center" style={{ gridTemplateColumns: `repeat(${cuantos}, minmax(0, 1fr))` }}>
              {detalles.map((x, i) => <span key={i} className="row-start-1" style={{ gridColumnStart: i + 1 }}>{x.dibujo}</span>)}
            </span>
          )}
        </span>
        {/* Uno por día, aunque el bloque sea uno: solo al final, «mar a dom» parecería que almuerza el domingo. */}
        {almuerzan.map((si, i) => si && (
          <span key={i} aria-hidden style={{ gridColumn: tramo.desde + i + 2, gridRow: 1 }} className="pointer-events-none relative z-[3] h-10">
            <SelloDeAlmuerzo tam={uno ? "casilla" : "enBloque"} esquina apagado={tipo !== null && tipo !== suyo} />
          </span>
        ))}
      </Fragment>
    );
  })];
}

/** El segundo renglón de un día: lo que decía antes, si algo lo cambia; si no, a qué hora almuerza. */
function detalleDe(c: CasillaSemana): { clave: string; dibujo: ReactNode } {
  if (c.antes !== undefined) return { clave: `antes ${c.antes}`, dibujo: <span className="hidden text-[11px] font-normal line-through @[52rem]:block">{c.antes}</span> };
  if (c.tipo !== "turno" || !c.almuerzo) return { clave: "", dibujo: null };
  return { clave: c.almuerzo, dibujo: <span className="hidden text-[11px] font-normal @[52rem]:block">{horaCorta(aDecimal(c.almuerzo))}</span> };
}

/** El marco de lo elegido va solo por fuera: se dibuja el lado que no tiene otra casilla elegida al lado. */
const marco = (color: "rojo" | "pizarra", arriba: boolean, derecha: boolean, abajo: boolean, izquierda: boolean) =>
  [!arriba && "inset 0 2px", !derecha && "inset -2px 0", !abajo && "inset 0 -2px", !izquierda && "inset 2px 0"]
    .filter(Boolean).map((lado) => `${lado} 0 var(--color-${color})`).join(", ") || "none";

/** La casilla de abajo a la derecha, si lo elegido es un rectángulo entero: ahí va el cuadrito. Suelto o con huecos no hay qué repetir. */
function esquinaDelRectangulo(personas: string[], fechas: string[], elegidas: ReadonlySet<string>): string | null {
  const orden = (k: string) => { const { personaId, fecha } = partesDe(k); return personas.indexOf(personaId) * fechas.length + fechas.indexOf(fecha); };
  const enFila = [...elegidas].sort((a, b) => orden(a) - orden(b));
  if (enFila.length === 0) return null;
  const ultima = enFila[enFila.length - 1], todas = rectangulo(personas, fechas, enFila[0], ultima);
  return todas.length === elegidas.size && todas.every((k) => elegidas.has(k)) ? ultima : null;
}

const FLECHAS: Record<string, readonly [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

/** Los gestos de la tabla: qué casillas quedan elegidas al arrastrar, tocar o moverse con el teclado. */
function useCasillas(personas: string[], fechas: string[], edicion: EdicionDeTabla | undefined, alAbrir?: (personaId: string, iso: string) => void) {
  const tabla = useRef<HTMLDivElement>(null);
  /** Desde dónde se extiende lo elegido. */
  const ancla = useRef<string | null>(null);
  /** Con qué se tocó por última vez: el clic que sigue a un dedo no trae ese dato en todos los navegadores. */
  const conDedo = useRef(false);
  const [foco, setFoco] = useState<string | null>(null);
  /** Hasta dónde va el cuadrito mientras se arrastra. */
  const [estirando, setEstirando] = useState<ReadonlySet<string> | null>(null);

  const seEdita = (k: string) => { const { personaId, fecha } = partesDe(k); return Boolean(edicion?.seEdita(personaId, fecha)); };
  const hasta = (a: string, b: string) => rectangulo(personas, fechas, a, b).filter(seEdita);
  const botonDe = (k: string) => tabla.current?.querySelector<HTMLElement>(`[data-casilla="${CSS.escape(k)}"]`) ?? null;

  function apretar(e: ToqueDePuntero<HTMLButtonElement>, k: string) {
    conDedo.current = e.pointerType === "touch";
    if (!edicion || e.button !== 0 || conDedo.current || !seEdita(k)) return;
    e.currentTarget.focus(); // Safari no le da el foco a un botón al tocarlo, y sin foco el teclado no llega
    setFoco(k);
    if (e.shiftKey && ancla.current) { edicion.alElegir(new Set(hasta(ancla.current, k))); return; }
    const previas = new Set(e.ctrlKey || e.metaKey ? edicion.elegidas : []);
    if (previas.delete(k)) { edicion.alElegir(previas); return; }
    ancla.current = k;
    edicion.alElegir(new Set([...previas, k]));
    arrastrar(k, (aqui) => edicion.alElegir(new Set([...previas, ...hasta(k, aqui)])));
  }

  function apretarCuadrito(e: ToqueDePuntero<HTMLElement>) {
    if (!edicion || e.button !== 0) return;
    e.preventDefault();
    const { elegidas } = edicion;
    let destino: string[] = [];
    arrastrar(null, (aqui) => {
      destino = estirar({ personas, fechas }, elegidas, aqui).filter(seEdita);
      setEstirando(new Set(destino));
    }, (llego) => {
      setEstirando(null);
      if (llego && destino.length > elegidas.size) edicion.alEstirar(destino);
    });
  }

  function tocar(personaId: string, iso: string) {
    const k = claveDe(personaId, iso);
    if (!edicion || !seEdita(k)) { alAbrir?.(personaId, iso); return; }
    if (!conDedo.current) return; // con ratón ya se eligió al apretar
    const nuevas = new Set(edicion.elegidas);
    if (!nuevas.delete(k)) nuevas.add(k);
    ancla.current = k;
    setFoco(k);
    edicion.alElegir(nuevas);
  }

  function teclear(e: KeyboardEvent<HTMLButtonElement>, k: string) {
    if (!edicion) return;
    const flecha = FLECHAS[e.key];
    if (flecha) {
      e.preventDefault();
      const { personaId, fecha } = partesDe(k);
      // La siguiente casilla que existe: un día fuera de su contrato no tiene dónde pararse, y se salta.
      let f = personas.indexOf(personaId), d = fechas.indexOf(fecha), boton: HTMLElement | null = null;
      while (!boton) {
        f += flecha[0]; d += flecha[1];
        if (!personas[f] || !fechas[d]) return;
        boton = botonDe(claveDe(personas[f], fechas[d]));
      }
      const aqui = claveDe(personas[f], fechas[d]);
      if (!e.shiftKey || !ancla.current) ancla.current = aqui;
      setFoco(aqui);
      boton.focus();
      edicion.alElegir(new Set(hasta(ancla.current, aqui)));
    } else if (!seEdita(k)) return;
    else if (e.key === "Enter") { e.preventDefault(); edicion.alEscribir(""); }
    else if (e.key === " ") { e.preventDefault(); const n = new Set(edicion.elegidas); if (!n.delete(k)) n.add(k); ancla.current = k; edicion.alElegir(n); }
    else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); edicion.alBorrar(); }
    else if (e.key === "Escape") edicion.alElegir(new Set());
    else if (/^\d$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && edicion.elegidas.size > 0) { e.preventDefault(); edicion.alEscribir(e.key); }
  }

  // Una sola parada de tabulador para toda la tabla; adentro se camina con las flechas. Si un filtro escondió la de antes, la primera.
  const enPie = foco !== null && personas.includes(partesDe(foco).personaId) && fechas.includes(partesDe(foco).fecha);
  const parada = enPie || !edicion ? foco : personas.flatMap((p) => fechas.map((f) => claveDe(p, f))).find(seEdita) ?? null;
  const propsDe = (personaId: string, iso: string) => {
    const k = claveDe(personaId, iso);
    if (!edicion) return { onClick: () => alAbrir?.(personaId, iso) };
    return {
      "data-casilla": k,
      tabIndex: parada === k ? 0 : -1,
      onPointerDown: (e: ToqueDePuntero<HTMLButtonElement>) => apretar(e, k),
      onClick: () => tocar(personaId, iso),
      onDoubleClick: () => { if (seEdita(k) && !conDedo.current) alAbrir?.(personaId, iso); },
      onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => teclear(e, k),
    };
  };
  return { tabla, propsDe, estirando, propsDelCuadrito: { onPointerDown: apretarCuadrito } };
}

/** Sigue el ratón de casilla en casilla hasta que se suelta. `llego` es falso si el navegador cortó el gesto. */
function arrastrar(desde: string | null, alPasar: (clave: string) => void, alSoltar?: (llego: boolean) => void) {
  let ultima = desde;
  const mover = (e: PointerEvent) => {
    const casilla = document.elementFromPoint(e.clientX, e.clientY)?.closest("[role=gridcell]")?.querySelector<HTMLElement>("[data-casilla]");
    const aqui = casilla?.dataset.casilla;
    if (!aqui || aqui === ultima) return;
    ultima = aqui;
    alPasar(aqui);
  };
  const soltar = (e: PointerEvent) => {
    window.removeEventListener("pointermove", mover);
    window.removeEventListener("pointerup", soltar);
    window.removeEventListener("pointercancel", soltar);
    alSoltar?.(e.type === "pointerup");
  };
  window.addEventListener("pointermove", mover);
  window.addEventListener("pointerup", soltar);
  window.addEventListener("pointercancel", soltar);
}
