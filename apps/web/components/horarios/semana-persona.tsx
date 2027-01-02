"use client";

// La semana de UNA persona (ADR 0010): siete columnas con su turno puesto donde cae en el día, y cuánto lleva de 48 horas.
// En el teléfono las columnas se acuestan: siete columnas de 40 px no dejaban leer ni la hora de entrada.

import { ArrowLeft, Moon, Package } from "lucide-react";
import Link from "next/link";
import { Boton } from "@/components/ui/boton";
import { BotonIcono } from "@/components/ui/boton-icono";
import { Insignia } from "@/components/ui/insignia";
import { cx } from "@/components/ui/cx";
import { textoCumple, type Cumple } from "@/lib/admin/borrador-semana";
import { RUTA_HORARIOS } from "@/lib/admin/secciones-horarios";
import { enElEje, horaCorta, type Eje } from "@/lib/admin/vista-horarios";
import { CLASE_DEL_TURNO, tipoDeTurno } from "@/lib/turno-color";
import type { Tramo } from "./barras-del-dia";
import { NOMBRE_DE_QUIEN_SE_SUMA, type SeSuma } from "@/lib/admin/quienes-se-suman";
import { Grande, IconoAlmuerzo, IconoDeQuienSeSuma, MarcaDeDistinto, SelloDeAlmuerzo, TRAMO_DE_ALMUERZO } from "./piezas";

export interface DiaDePersona {
  iso: string;
  abr: string;
  num: string;
  hoy: boolean;
  /** Ese día todavía no entra, o ya terminó su contrato (0653). */
  fuera?: "antes" | "despues" | null;
  /** «7:45–14:15» o «descanso»: su horario de siempre, si ese día es otra cosa (lo-de-siempre.ts). */
  siempre?: string;
  /** null = no trabaja ese día. */
  turno: { entrada: number; salida: number; almuerzo: Tramo | null; /** Lleva almuerzo, se sepa o no a qué hora. */ almuerza?: boolean; almacen: Tramo[]; horas: string } | null;
}

export const TOPE_SEMANAL = 48;

/** Las horas de la semana contra el tope legal de 48, o contra su jornada. Rojo solo si pasa de 48. */
export function BarraDeHoras({ horas, tope = TOPE_SEMANAL, className }: { horas: number; /** Su jornada, si no son las 48. */ tope?: number; className?: string }) {
  return (
    <span aria-hidden className={cx("block h-1.5 overflow-hidden rounded-full bg-sand", className)}>
      <span className={cx("block h-full rounded-full", horas > TOPE_SEMANAL ? "bg-rojo" : horas > tope + 0.01 ? "bg-ambar" : "bg-turno-tarde")} style={{ width: `${Math.min(100, (horas / tope) * 100)}%` }} />
    </span>
  );
}

export const horasTexto = (h: number) => `${(Math.round(h * 10) / 10).toLocaleString("es-PE")} h`;

const TEXTO_FUERA = { antes: "Todavía no entra", despues: "Ya no está" } as const;

export function SemanaPersona({ id, nombre, lider, seSuma, horas, dias, eje, contrato, alDecidir, alVolver, alTocarDia }: {
  id: string;
  nombre: string;
  lider: boolean;
  /** Por honorarios o en preselección toda la semana. */
  seSuma?: SeSuma | null;
  horas: Cumple;
  dias: DiaDePersona[];
  eje: Eje;
  /** Desde y hasta cuándo trabaja, en palabras. Vacío si no hay nada que decir. */
  contrato?: string;
  /** Decidir hasta cuándo se queda: solo DO, y solo si hay algo que decidir. */
  alDecidir?: () => void;
  alVolver: () => void;
  /** Sin esto (quien solo mira) los días no se tocan. */
  alTocarDia?: (iso: string) => void;
}) {
  const alto = (desde: number, hasta: number) => { const { left, width } = enElEje(eje, desde, hasta); return { top: left, height: width }; };
  return (
    <section aria-label={`La semana de ${nombre}`} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <div className="flex min-w-0 items-center gap-2">
          <BotonIcono etiqueta="Volver a todo el equipo" icono={<ArrowLeft aria-hidden />} onClick={alVolver} />
          <h2 className="min-w-0 font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{nombre}</h2>
          {lider && <Insignia>Líder</Insignia>}
          {seSuma && <span className="flex items-center gap-1.5 text-sm text-taupe"><IconoDeQuienSeSuma quien={seSuma} escrito className="h-4 w-4 text-pizarra" />{NOMBRE_DE_QUIEN_SE_SUMA[seSuma]}</span>}
        </div>
        <div className="w-full sm:w-64" title={textoCumple(horas)}>
          <p className="flex items-baseline justify-between text-sm text-taupe">
            <Grande tam="horas" className={horas.pasa48 ? "text-rojo-profundo" : "text-tinta"}>{horasTexto(horas.horas)}</Grande>
            de {TOPE_SEMANAL} h
          </p>
          <BarraDeHoras horas={horas.horas} className="mt-2" />
        </div>
      </div>

      {contrato && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
          {contrato}
          {alDecidir && <Boton variante="secundario" tamano="sm" onClick={alDecidir}>Hasta cuándo se queda</Boton>}
        </p>
      )}

      <ol className="hidden grid-cols-7 gap-1.5 sm:grid">
        {dias.map((d) => (
          <li key={d.iso} className="flex flex-col gap-2">
            <p className={cx("rounded-xl py-1 text-center text-xs leading-tight", d.hoy && "bg-papel ring-1 ring-inset ring-borde-control")}>
              {d.abr}<Grande>{d.num}</Grande>
            </p>
            <div className={cx("relative h-96 rounded-xl", d.fuera ? "border border-dashed border-sand" : "bg-papel")}>
              {d.fuera ? <span className="absolute inset-0 grid place-items-center px-1 text-center text-xs text-taupe">{TEXTO_FUERA[d.fuera]}</span> : d.turno ? (
                <button type="button" disabled={!alTocarDia} onClick={() => alTocarDia?.(d.iso)} title={alTocarDia ? "Cambiar su turno" : undefined}
                  className={cx("absolute inset-x-0 flex flex-col items-center justify-between rounded-xl py-2 text-sm font-bold tabular-nums enabled:hover:brightness-95 disabled:cursor-default", CLASE_DEL_TURNO[tipoDeTurno(d.turno.entrada, d.turno.salida)])}
                  style={alto(d.turno.entrada, d.turno.salida)}>
                  <span className="text-center leading-tight">{horaCorta(d.turno.entrada)}<span className="block text-xs font-medium">{d.turno.horas}</span></span>{d.turno.almuerza && !d.turno.almuerzo && <><span className="sr-only">, con almuerzo, </span><SelloDeAlmuerzo tam="grande" /></>}<span>{horaCorta(d.turno.salida)}</span>
                </button>
              ) : (
                <button type="button" disabled={!alTocarDia} onClick={() => alTocarDia?.(d.iso)} aria-label="Descansa. Cambiar" className="absolute inset-0 grid place-items-center rounded-xl text-taupe enabled:hover:bg-hueso"><Moon aria-hidden className="h-6 w-6" strokeWidth={1.6} /></button>
              )}
              {d.turno?.almacen.map((a) => <span key={a.desde} title="Almacén" className="pointer-events-none absolute inset-x-1.5 grid place-items-center rounded-md bg-azul text-crema" style={alto(a.desde, a.hasta)}><Package aria-label="Almacén" className="h-4 w-4" /></span>)}
              {d.turno?.almuerzo && <span title="Almuerzo" className={cx("pointer-events-none absolute inset-x-1.5 grid place-items-center rounded-md", TRAMO_DE_ALMUERZO)} style={alto(d.turno.almuerzo.desde, d.turno.almuerzo.hasta)}><IconoAlmuerzo aria-label="Almuerzo" className="h-4 w-4" /></span>}
            </div>
          </li>
        ))}
      </ol>

      <ol className="sm:hidden">
        {dias.map((d) => (
          <li key={d.iso} className="border-t border-sand">
            <button type="button" disabled={!alTocarDia || Boolean(d.fuera)} onClick={() => alTocarDia?.(d.iso)} className="grid min-h-16 w-full grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-3 py-2 text-left disabled:cursor-default">
              <span className={cx("text-xs leading-tight", d.hoy ? "font-semibold text-tinta" : "text-taupe")}>{d.abr}<Grande className="text-tinta">{d.num}</Grande></span>
              {d.turno ? (
                <span>
                  <span className="mb-1.5 flex justify-between text-[15px] font-semibold tabular-nums">{horaCorta(d.turno.entrada)} – {horaCorta(d.turno.salida)}<span className="flex items-center gap-1.5 text-sm font-normal text-taupe">{d.turno.almuerza && !d.turno.almuerzo && <><span className="sr-only">Con almuerzo</span><SelloDeAlmuerzo tam="chico" /></>}{d.turno.horas}</span></span>
                  <BarraAcostada eje={eje} {...d.turno} />
                  {d.siempre && <LoDeSiempre es={d.siempre} />}
                </span>
              ) : d.fuera ? <span className="text-[15px] text-taupe">{TEXTO_FUERA[d.fuera]}</span> : <span><span className="flex items-center gap-2 text-[15px] text-taupe"><Moon aria-hidden className="h-4 w-4" />Descanso</span>{d.siempre && <LoDeSiempre es={d.siempre} />}</span>}
            </button>
          </li>
        ))}
      </ol>

      <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <Link href={`${RUTA_HORARIOS.base}?persona=${id}`} className="underline underline-offset-4">Su horario base</Link>
        <Link href={`${RUTA_HORARIOS.historial}?persona=${id}`} className="underline underline-offset-4">Sus cambios</Link>
      </p>
    </section>
  );
}

const LoDeSiempre = ({ es }: { es: string }) => <span className="mt-1.5 block text-[13px] tabular-nums text-taupe"><MarcaDeDistinto className="mr-1.5 h-2 w-2" />Siempre: {es}</span>;

/** El turno como una barra delgada sobre el eje del día, con su almuerzo y su almacén. Sin texto: la hora va escrita al lado. */
export function BarraAcostada({ eje, entrada, salida, almuerzo, almacen, apagada = false }: { eje: Eje; entrada: number; salida: number; almuerzo: Tramo | null; almacen: Tramo[]; apagada?: boolean }) {
  return (
    <span aria-hidden className="relative block h-[18px]">
      <span className={cx("absolute inset-y-0 rounded-md", CLASE_DEL_TURNO[tipoDeTurno(entrada, salida)], apagada && "opacity-40")} style={enElEje(eje, entrada, salida)} />
      {almacen.map((a) => <span key={a.desde} className="absolute inset-y-0 grid place-items-center bg-azul text-crema" style={enElEje(eje, a.desde, a.hasta)}><Package className="h-3 w-3" /></span>)}
      {almuerzo && <span className={cx("absolute inset-y-0 grid place-items-center", TRAMO_DE_ALMUERZO)} style={enElEje(eje, almuerzo.desde, almuerzo.hasta)}><IconoAlmuerzo className="h-3.5 w-3.5" /></span>}
    </span>
  );
}
