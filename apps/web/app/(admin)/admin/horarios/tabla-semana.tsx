"use client";

// ============================================================================
// TablaSemana — Horarios · Semana: una fila por persona y una columna por día (2026-11-07, rediseño del 2026-12-26)
// ============================================================================
// Un rol de turnos: el color dice si es mañana, día largo o tarde (lib/turno-color.ts), y la hora va escrita. Tocar un
// nombre abre la semana de esa persona; tocar una casilla, el editor de turno de siempre.
//
// Cómo le va a cada día ya no se repite aquí: está en el mapa, justo arriba.
//
// Solo dibuja. Qué le toca a cada persona cada día lo resuelve jornada-esperada.ts, y las horas y la jornada,
// borrador-semana.ts.
// ============================================================================

import { Coffee, Package } from "lucide-react";
import { BarraDeHoras, horasTexto } from "@/components/horarios/semana-persona";
import { CASILLA, Circulo, HorasDelTurno } from "@/components/horarios/piezas";
import { cx } from "@/components/ui/cx";
import { textoCumple, type Cumple } from "@/lib/admin/borrador-semana";
import { aDecimal } from "@/lib/admin/almacen";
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
          <div role="rowheader" className="min-w-0">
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
          {f.casillas.map((c, i) => {
            const d = dias[i];
            if (c.tipo === "fuera") {
              const que = c.cuando === "antes" ? "todavía no entra" : "ya no está";
              return (
                <div key={d.iso} role="cell" className="min-w-0" title={`${f.corto}: ${que}`}>
                  <span className={cx(CASILLA, "border border-dashed border-sand")}><span className="sr-only">{que}</span></span>
                </div>
              );
            }
            const turno = c.tipo === "turno" ? { entrada: aDecimal(c.entrada), salida: c.salida ? aDecimal(c.salida) : null } : null;
            const texto = c.tipo === "turno"
              ? `${c.entrada} a ${c.salida ?? "sin salida"}${c.almuerzo ? `, almuerza a las ${c.almuerzo}` : ""}${c.almacen ? `, almacén ${c.almacen}` : ""}`
              : c.tipo === "descanso" ? "descanso" : "sin turno";
            const aviso = c.antes !== undefined ? `, antes ${c.antes}` : c.enBorrador ? ", el borrador cambia este día" : "";
            return (
              <div key={d.iso} role="cell" className="min-w-0">
                <button
                  type="button"
                  disabled={!alTocarCasilla}
                  onClick={() => alTocarCasilla?.(f.id, d.iso)}
                  aria-label={`${f.nombre}, ${d.abr} ${d.num}: ${texto}${aviso}`}
                  title={c.enBorrador ? "El borrador de la semana cambia este día: si lo cambias aquí y después se publica el borrador, se queda lo del borrador." : texto}
                  className={cx(
                    CASILLA, "enabled:hover:brightness-95 disabled:cursor-default",
                    turno ? claseDelTurno(tipoDeTurno(turno.entrada, turno.salida ?? HASTA_EL_CIERRE), tipo) : "bg-sand/40 text-taupe",
                    turno && f.aparte && "opacity-60",
                    // Lo que cambia la propuesta o el borrador: el borde de «en revisión».
                    (c.antes !== undefined || c.enBorrador) && "outline outline-2 outline-offset-1 outline-dashed outline-pizarra",
                  )}
                >
                  <span className="flex items-center gap-1 whitespace-nowrap">
                    {turno && <HorasDelTurno entrada={turno.entrada} salida={turno.salida} />}
                    {c.tipo === "turno" && c.almacen && <Package aria-hidden className="hidden h-3.5 w-3.5 shrink-0 @[52rem]:block" />}
                  </span>
                  {c.tipo === "turno" && c.almuerzo && c.antes === undefined && (
                    <span className="hidden items-center gap-0.5 text-[11px] font-normal @[52rem]:flex"><Coffee aria-hidden className="h-3 w-3" />{horaCorta(aDecimal(c.almuerzo))}</span>
                  )}
                  {c.antes !== undefined && <span className="hidden text-[11px] font-normal line-through @[52rem]:inline">{c.antes}</span>}
                </button>
              </div>
            );
          })}
          <div role="cell" className="pl-2" title={textoCumple(f.horas)}>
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
