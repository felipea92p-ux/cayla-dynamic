"use client";

// El mapa de «Semana»: una columna por día y una fila por hora, con cuántas hay en piso (ADR 0010).
//
// Solo dibuja. El número y la meta de cada hora son los de `celdaConNombres`; qué pide atención, `vista-horarios.ts`.
// El color dice el estado contra la meta y no cuánta gente hay: en el primer diseño «más gente» era «más oscuro» y la
// hora con menos gente de la semana era la casilla más pálida. Ahora lo único que grita es la falta que aún se arregla.
//
// Con un día abierto, sus barras (`children`) ocupan el lugar de las casillas y la fila de días se queda: se entra y se
// sale de un día sin perder dónde se estaba.

import { Fragment, type ReactNode } from "react";
import { ArrowLeft, UserRound } from "lucide-react";
import { BotonIcono } from "@/components/ui/boton-icono";
import { cx } from "@/components/ui/cx";
import { horaCorta, vozDeLaCelda, yaPaso, type Ahora, type DiaVista, type Lugar } from "@/lib/admin/vista-horarios";
import { tonoDeHora } from "@/lib/admin/semana-por-persona";
import { EsquinaSinLider, claseDeHora } from "./piezas";

const COLUMNAS = "grid grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] gap-1";

export function MapaSemana({
  dias, horas, ahora, elegida, alElegir, enfocadas, diaAbierto, alTocarDia, alVolver, children,
}: {
  dias: DiaVista[];
  horas: number[];
  ahora: Ahora;
  elegida: Lugar | null;
  alElegir: (l: Lugar) => void;
  /** Con una pastilla activa, solo estas horas quedan encendidas. null = todas. */
  enfocadas: Lugar[] | null;
  /** El índice del día abierto, o null para ver la semana. */
  diaAbierto: number | null;
  alTocarDia: (dia: number) => void;
  alVolver: () => void;
  children?: ReactNode;
}) {
  const encendida = (dia: number, hora: number) => enfocadas === null || enfocadas.some((l) => l.dia === dia && l.hora === hora);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className={COLUMNAS}>
        <div className="grid place-items-center">
          {diaAbierto !== null && <BotonIcono etiqueta="Volver a la semana" icono={<ArrowLeft aria-hidden />} onClick={alVolver} />}
        </div>
        {dias.map((d, i) => {
          const vienen = new Set(d.turnos.map((t) => t.id)).size;
          return (
            // receta-propia: es la cabecera de una columna que abre su día, no un filtro de una lista
            <button
              key={d.iso}
              type="button"
              aria-expanded={diaAbierto === i}
              aria-label={`${d.largo} ${d.num}${d.hoy ? ", hoy" : ""}: vienen ${vienen}. ${diaAbierto === i ? "Volver a la semana" : "Ver el día"}`}
              onClick={() => alTocarDia(i)}
              className={cx(
                "flex flex-col items-center gap-0.5 rounded-xl py-2 leading-tight transition-colors",
                diaAbierto === i ? "bg-tinta text-crema" : d.hoy ? "bg-papel ring-1 ring-inset ring-borde-control hover:bg-hueso" : "hover:bg-hueso",
              )}
            >
              <span className="text-xs">{d.abr}</span>
              <span className="font-serif text-2xl font-semibold leading-none tabular-nums">{d.num}</span>
              <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums"><UserRound aria-hidden className="h-3 w-3" strokeWidth={2.4} />{vienen}</span>
            </button>
          );
        })}
      </div>
      {diaAbierto !== null ? children : (
        <div className={COLUMNAS}>
          {horas.map((h, hora) => {
            const esAhora = h <= ahora.hora && ahora.hora < h + 1 && dias.some((d) => d.hoy);
            return (
              <Fragment key={h}>
                <span className={cx("self-center pr-2 text-right text-xs tabular-nums", esAhora ? "font-bold text-tinta" : "text-taupe")}>{horaCorta(h)}</span>
                {dias.map((d, dia) => {
                  const c = d.celdas[hora];
                  if (c.fuera) return <span key={d.iso} aria-hidden />;
                  const dif = c.meta > 0 ? c.enPiso - c.meta : 0;
                  const sel = elegida?.dia === dia && elegida.hora === hora;
                  const pasada = yaPaso(d.iso, c.hasta, ahora);
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      aria-current={sel ? "true" : undefined}
                      aria-label={vozDeLaCelda(d, c)}
                      onClick={() => alElegir({ dia, hora })}
                      className={cx(
                        "relative flex h-10 items-center justify-center gap-1 overflow-hidden rounded-[9px] text-[17px] font-bold tabular-nums transition-opacity hover:brightness-95",
                        claseDeHora(c, pasada),
                        sel && "z-[1] outline outline-[3px] outline-offset-1 outline-tinta",
                        !encendida(dia, hora) && "opacity-30",
                      )}
                    >
                      {c.enPiso}
                      {dif !== 0 && <span className="text-xs font-semibold">{tonoDeHora(c) === "falta" ? `−${-dif}` : `+${dif}`}</span>}
                      {c.sinLider && <EsquinaSinLider />}
                    </button>
                  );
                })}
              </Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
