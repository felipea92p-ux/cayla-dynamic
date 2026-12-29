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

import { Package } from "lucide-react";
import { BarraDeHoras, horasTexto } from "@/components/horarios/semana-persona";
import { CASILLA, Circulo, HorasDelTurno, IconoAlmuerzo, IconoDeQuienSeSuma } from "@/components/horarios/piezas";
import { cx } from "@/components/ui/cx";
import { textoCumple, type Cumple } from "@/lib/admin/borrador-semana";
import { aDecimal } from "@/lib/admin/almacen";
import { NOMBRE_DE_QUIEN_SE_SUMA, type SeSuma } from "@/lib/admin/quienes-se-suman";
import { horaCorta } from "@/lib/admin/vista-horarios";
import { claseDelTurno, tipoDeTurno, type TipoDeTurno } from "@/lib/turno-color";

export type CasillaSemana = (
  | { tipo: "turno"; entrada: string; salida: string | null; almacen: string | null; /** Lleva almuerzo, se sepa o no a qué hora. */ almuerza?: boolean; /** «13:00», si se sabe. */ almuerzo?: string | null; /** Ese día es por honorarios (quien pasa a planilla a mitad de semana). */ seSuma?: SeSuma | null }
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
  /** Por honorarios o en preselección toda la semana: va con su ícono, junto al nombre. */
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

/** Un turno sin hora de salida se pinta como si llegara al cierre: es lo mismo que cuenta el mapa. */
const HASTA_EL_CIERRE = 21;
const orden = (f: FilaSemana) => (f.lider ? 0 : f.aparte || f.seSuma ? 2 : 1);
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
                <span className="flex items-center gap-1.5"><span className="truncate">{f.corto}</span>{f.seSuma && <IconoDeQuienSeSuma quien={f.seSuma} escrito={!f.fechas} className="h-3.5 w-3.5 text-pizarra" />}</span>
                {(f.aparte || f.seSuma || f.fechas) && <span className="block truncate text-[11px] font-normal text-taupe">{/* Por honorarios y con su pase programado: el recibo ya dice lo primero, y las dos cosas no caben. */}{f.seSuma ? f.fechas || NOMBRE_DE_QUIEN_SE_SUMA[f.seSuma] : [f.aparte, f.fechas].filter(Boolean).join(", ")}</span>}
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
              ? `${c.entrada} a ${c.salida ?? "sin salida"}${c.almuerzo ? `, almuerza a las ${c.almuerzo}` : c.almuerza ? ", con almuerzo" : ""}${c.seSuma ? `, ${NOMBRE_DE_QUIEN_SE_SUMA[c.seSuma]}` : ""}${c.almacen ? `, almacén ${c.almacen}` : ""}`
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
                  {c.tipo === "turno" && turno ? <Turno c={c} entrada={turno.entrada} salida={turno.salida} />
                    : c.antes !== undefined && <span className="hidden text-[11px] font-normal line-through @[52rem]:inline">{c.antes}</span>}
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

/**
 * La hora y lo que lleva ese turno: el tenedor a la derecha (almuerza) y, a la izquierda, el almacén o el recibo de honorarios. Van en la
 * misma línea que la hora, nunca encima. En una casilla mediana no caben los dos lados de «10:00–20:45» y bajan a la segunda línea; en
 * una angosta la hora va en dos pisos y vuelve a haber sitio a la derecha.
 */
function Turno({ c, entrada, salida }: { c: Extract<CasillaSemana, { tipo: "turno" }>; entrada: number; salida: number | null }) {
  const hora = c.almuerzo ? horaCorta(aDecimal(c.almuerzo)) : null;
  const antesDeLaHora = (clase: string) => (
    <>
      {c.seSuma && <IconoDeQuienSeSuma quien={c.seSuma} escrito className={clase} />}
      {c.almacen && <Package aria-hidden className={cx("shrink-0", clase)} />}
    </>
  );
  const lleva = Boolean(c.almuerza || c.almacen || c.seSuma);
  return (
    <span className="flex max-w-full items-center justify-center gap-1">
      {(c.seSuma || c.almacen) && <span aria-hidden className="flex shrink-0 flex-col gap-0.5 @[52rem]:hidden @[66rem]:flex">{antesDeLaHora("h-3 w-3")}</span>}
      <span className="flex flex-col items-center">
        <HorasDelTurno entrada={entrada} salida={salida} />
        {/* Con la propuesta a la vista, la segunda línea dice el turno de antes. */}
        {c.antes !== undefined ? <span className="hidden text-[11px] font-normal line-through @[52rem]:inline">{c.antes}</span> : lleva && (
          <span aria-hidden className={cx("hidden items-center gap-1 text-[11px] font-normal @[52rem]:flex", !hora && "@[66rem]:hidden")}>
            <span className="contents @[66rem]:hidden">{antesDeLaHora("h-3 w-3")}{c.almuerza && <IconoAlmuerzo className="h-3 w-3" />}</span>
            {hora}
          </span>
        )}
      </span>
      {c.almuerza && <IconoAlmuerzo aria-hidden className="h-3 w-3 shrink-0 @[52rem]:hidden @[66rem]:block @[66rem]:h-3.5 @[66rem]:w-3.5" />}
    </span>
  );
}
