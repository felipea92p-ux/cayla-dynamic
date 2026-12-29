"use client";

// El mapa de «Semana»: una columna por día y una fila por hora, con cuántas hay en piso (ADR 0010).
//
// Solo dibuja. El número y la meta de cada hora son los de `celdaConNombres`; qué pide atención, `vista-horarios.ts`.
// El color dice el estado contra la meta y no cuánta gente hay: en el primer diseño «más gente» era «más oscuro» y la
// hora con menos gente de la semana era la casilla más pálida. Ahora lo único que grita es la falta que aún se arregla.
//
// Cada casilla se explica sola: el número es cuántas hay y, debajo, si falta o hay de más, con palabras. Iba con signo
// («5 −1») y se leía como una resta (2026-12-29).
//
// Con un día abierto, sus barras (`children`) ocupan el lugar de las casillas y la fila de días se queda: se entra y se
// sale de un día sin perder dónde se estaba.

import { Fragment, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { BotonIcono } from "@/components/ui/boton-icono";
import { cx } from "@/components/ui/cx";
import { cuantasVienen, estadoEnPalabras, horaCorta, vozDeLaCelda, yaPaso, type Ahora, type DiaVista, type Lugar } from "@/lib/admin/vista-horarios";
import { tonoDeHora } from "@/lib/admin/semana-por-persona";
import { EsquinaSinLider, Grande, claseDeHora } from "./piezas";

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
          return (
            <button
              key={d.iso}
              type="button"
              aria-expanded={diaAbierto === i}
              aria-label={`${d.largo} ${d.num}${d.hoy ? ", hoy" : ""}: ${cuantasVienen(d)}. ${diaAbierto === i ? "Volver a la semana" : "Ver el día"}`}
              onClick={() => alTocarDia(i)}
              className={cx(
                "flex flex-col items-center gap-0.5 rounded-xl py-2 leading-tight transition-colors",
                // receta-propia: es la cabecera de una columna que abre su día, no un filtro de una lista
                diaAbierto === i ? "bg-tinta text-crema" : d.hoy ? "bg-papel ring-1 ring-inset ring-borde-control hover:bg-hueso" : "hover:bg-hueso",
              )}
            >
              <span className="text-xs">{d.abr}</span>
              <Grande>{d.num}</Grande>
              <span className="text-xs tabular-nums">{cuantasVienen(d)}</span>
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
                  const estado = estadoEnPalabras(c), voz = vozDeLaCelda(d, c);
                  const sel = elegida?.dia === dia && elegida.hora === hora;
                  const pasada = yaPaso(d.iso, c.hasta, ahora);
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      aria-current={sel ? "true" : undefined}
                      aria-label={voz}
                      title={voz}
                      onClick={() => alElegir({ dia, hora })}
                      className={cx(
                        "relative flex h-10 flex-col items-center justify-center gap-1 overflow-hidden rounded-[9px] leading-none tabular-nums transition-opacity hover:brightness-95",
                        claseDeHora(c, pasada),
                        sel && "z-[1] outline outline-[3px] outline-offset-1 outline-tinta",
                        !encendida(dia, hora) && "opacity-30",
                      )}
                    >
                      <span className="text-base font-bold leading-none">{c.enPiso}</span>
                      {estado && <span className={cx("whitespace-nowrap text-[11px]", tonoDeHora(c) === "falta" && "font-semibold")}>{estado}</span>}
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
