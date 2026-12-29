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
// Solo dibuja. Qué le toca a cada persona cada día lo resuelve jornada-esperada.ts, y las horas y la jornada,
// borrador-semana.ts.
// ============================================================================

import { Coffee, Package } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { BarraDeHoras, horasTexto } from "@/components/horarios/semana-persona";
import { CASILLA, Circulo, HorasDelTurno } from "@/components/horarios/piezas";
import { cx } from "@/components/ui/cx";
import { textoCumple, type Cumple } from "@/lib/admin/borrador-semana";
import { aDecimal } from "@/lib/admin/almacen";
import { diasIguales, nombreDelTramo } from "@/lib/admin/edicion-semana";
import { horaCorta } from "@/lib/admin/vista-horarios";
import { claseDelTurno, tipoDeTurno, type TipoDeTurno } from "@/lib/turno-color";

export type CasillaSemana = (
  | { tipo: "turno"; entrada: string; salida: string | null; almacen: string | null; /** «13:00», si se sabe. */ almuerzo?: string | null }
  | { tipo: "descanso" }
  | { tipo: "sin_turno" }
  /** Ese día todavía no entra, o ya terminó su contrato (0653): no se le pone turno. */
  | { tipo: "fuera"; cuando: "antes" | "despues" }
) & {
  /** Con la propuesta o el borrador a la vista: lo que esta casilla dice hoy, que lo nuevo reemplaza. */
  antes?: string;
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

/** Un turno sin hora de salida se pinta como si llegara al cierre: es lo mismo que cuenta el mapa. */
const HASTA_EL_CIERRE = 21;
const orden = (f: FilaSemana) => (f.lider ? 0 : f.aparte ? 2 : 1);
const COLUMNAS = "grid grid-cols-[minmax(8.5rem,1.3fr)_repeat(7,minmax(0,1fr))_5.5rem] items-center gap-1.5";

export function TablaSemana({ dias, filas, tipo = null, alTocarPersona, alTocarCasilla }: {
  dias: DiaDeLaTabla[];
  filas: FilaSemana[];
  /** El tipo de turno elegido en el filtro: los otros días de la fila se quedan, sin color. */
  tipo?: TipoDeTurno | null;
  alTocarPersona: (personaId: string) => void;
  /** Sin esto (quien solo mira) las casillas no se tocan. */
  alTocarCasilla?: (personaId: string, iso: string) => void;
}) {
  // `sort` es estable: dentro de cada grupo queda el orden por nombre con que llegan.
  const ordenadas = [...filas].sort((a, b) => orden(a) - orden(b));
  return (
    <div role="table" aria-label="Turnos de la semana, por persona" className="@container flex flex-col">
      <div role="row" className={cx(COLUMNAS, "pb-1 text-xs text-taupe")}>
        <span role="columnheader"><span className="sr-only">Persona</span></span>
        {dias.map((d) => <span key={d.iso} role="columnheader" className={cx("text-center", d.hoy && "font-semibold text-tinta")}>{d.abr} {d.num}</span>)}
        <span role="columnheader"><span className="sr-only">Horas de la semana</span></span>
      </div>
      {ordenadas.map((f) => (
        <div key={f.id} role="row" className={cx(COLUMNAS, "py-1")}>
          <div role="rowheader" style={{ gridColumn: 1, gridRow: 1 }} className="min-w-0">
            <button type="button" onClick={() => alTocarPersona(f.id)} title={`Ver la semana de ${f.nombre}`} className="flex min-h-10 w-full min-w-0 items-center gap-2.5 text-left text-sm font-medium hover:underline">
              <Circulo nombre={f.corto} lider={f.lider} aparte={Boolean(f.aparte)} />
              <span className="min-w-0">
                <span className="block truncate">{f.corto}</span>
                {(f.aparte || f.fechas) && <span className="block truncate text-[11px] font-normal text-taupe">{[f.aparte, f.fechas].filter(Boolean).join(", ")}</span>}
                {f.pendiente && <span className="block truncate text-[11px] font-medium text-ambar">{f.pendiente}</span>}
                {f.lider && <span className="sr-only">, líder de equipo</span>}
              </span>
            </button>
          </div>
          <Bloques casillas={f.casillas} dias={dias} tipo={tipo} apagada={Boolean(f.aparte)} />
          {f.casillas.map((c, i) => {
            const d = dias[i];
            const lugar = { gridColumn: i + 2, gridRow: 1 };
            if (c.tipo === "fuera") {
              const que = c.cuando === "antes" ? "todavía no entra" : "ya no está";
              return <div key={d.iso} role="cell" style={lugar} className="h-10 min-w-0" title={`${f.corto}: ${que}`}><span className="sr-only">{que}</span></div>;
            }
            const texto = c.tipo === "turno"
              ? `${c.entrada} a ${c.salida ?? "sin salida"}${c.almuerzo ? `, almuerza a las ${c.almuerzo}` : ""}${c.almacen ? `, almacén ${c.almacen}` : ""}`
              : c.tipo === "descanso" ? "descanso" : "sin turno";
            const aviso = c.antes !== undefined ? `, antes ${c.antes}` : c.enBorrador ? ", el borrador cambia este día" : "";
            return (
              <div key={d.iso} role="cell" style={lugar} className="z-[1] min-w-0">
                <button
                  type="button"
                  disabled={!alTocarCasilla}
                  onClick={() => alTocarCasilla?.(f.id, d.iso)}
                  aria-label={`${f.nombre}, ${d.abr} ${d.num}: ${texto}${aviso}`}
                  title={c.enBorrador ? "El borrador de la semana cambia este día: si lo cambias aquí y después se publica el borrador, se queda lo del borrador." : texto}
                  className={cx(
                    "block h-10 w-full rounded-[9px] enabled:hover:bg-tinta/10 disabled:cursor-default",
                    // Lo que cambia la propuesta o el borrador: el borde de «en revisión».
                    (c.antes !== undefined || c.enBorrador) && "outline outline-2 outline-offset-1 outline-dashed outline-pizarra",
                  )}
                />
              </div>
            );
          })}
          <div role="cell" style={{ gridColumn: 9, gridRow: 1 }} className="pl-2" title={textoCumple(f.horas)}>
            <span className={cx("block text-right text-sm font-semibold tabular-nums", f.horas.pasa48 ? "text-rojo-profundo" : f.horas.estado === "faltan" || f.horas.estado === "sobra" ? "text-ambar" : "text-tinta")}>
              {horasTexto(f.horas.horas)}<span className="sr-only">. {textoCumple(f.horas)}</span>
            </span>
            <BarraDeHoras horas={f.horas.horas} className="mt-1" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Se unen los turnos con las mismas horas en el mismo puesto. El almuerzo puede variar de un día a otro: se escribe en su día. */
const seUnen = (a: CasillaSemana, b: CasillaSemana) =>
  a.tipo === "turno" && b.tipo === "turno" && a.entrada === b.entrada && a.salida === b.salida && a.almacen === b.almacen;

/** El color y lo escrito de una fila. No se lee en voz alta: cada casilla ya dice lo suyo. */
function Bloques({ casillas, dias, tipo, apagada }: { casillas: CasillaSemana[]; dias: DiaDeLaTabla[]; tipo: TipoDeTurno | null; apagada: boolean }) {
  const abr = dias.map((d) => d.abr);
  return diasIguales(casillas, seUnen).map((tramo) => {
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
    const color = claseDelTurno(tipoDeTurno(turno.entrada, turno.salida ?? HASTA_EL_CIERRE), tipo);
    return (
      <Fragment key={clave}>
        <span aria-hidden style={lugar} className={cx(CASILLA, color, apagada && "opacity-60")} />
        <span aria-hidden style={lugar} className={cx(CASILLA, color, "pointer-events-none z-[2] !bg-transparent", apagada && "opacity-60")}>
          <span className="flex items-center gap-1 whitespace-nowrap">
            {cuantos === 1 ? <HorasDelTurno entrada={turno.entrada} salida={turno.salida} /> : `${horaCorta(turno.entrada)}–${turno.salida === null ? "…" : horaCorta(turno.salida)}`}
            {cuantos > 1 && <span className="hidden font-normal @[52rem]:inline">{nombreDelTramo(tramo, abr)}</span>}
            {c.almacen && <Package className="hidden h-3.5 w-3.5 shrink-0 @[52rem]:block" />}
          </span>
          {iguales ? detalles[0].dibujo : (
            <span className="grid w-full justify-items-center" style={{ gridTemplateColumns: `repeat(${cuantos}, minmax(0, 1fr))` }}>
              {detalles.map((x, i) => <span key={i} className="row-start-1" style={{ gridColumnStart: i + 1 }}>{x.dibujo}</span>)}
            </span>
          )}
        </span>
      </Fragment>
    );
  });
}

/** El segundo renglón de un día: lo que decía antes, si algo lo cambia; si no, a qué hora almuerza. */
function detalleDe(c: CasillaSemana): { clave: string; dibujo: ReactNode } {
  if (c.antes !== undefined) return { clave: `antes ${c.antes}`, dibujo: <span className="hidden text-[11px] font-normal line-through @[52rem]:block">{c.antes}</span> };
  if (c.tipo !== "turno" || !c.almuerzo) return { clave: "", dibujo: null };
  return { clave: c.almuerzo, dibujo: <span className="hidden items-center gap-0.5 text-[11px] font-normal @[52rem]:flex"><Coffee className="h-3 w-3" />{horaCorta(aDecimal(c.almuerzo))}</span> };
}
