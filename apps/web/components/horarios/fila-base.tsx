"use client";

// Una persona en «Horario base» (ADR 0010): sus siete días con el mismo color y la misma hora que en Semana.
// En el teléfono los días son bloques de pie —arriba mañana, abajo tarde—, porque siete horas escritas no caben en 390 px.

import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { horaCorta } from "@/lib/admin/vista-horarios";
import { claseDelTurno, tipoDeTurno, type TipoDeTurno } from "@/lib/turno-color";
import { CASILLA, Circulo, HorasDelTurno } from "./piezas";
import { BloquesDeLaSemana } from "./vista-telefono";

export type DiaBase = { entrada: number; salida: number } | null;

export const COLUMNAS_BASE = "grid grid-cols-[1.25rem_minmax(8.5rem,1.3fr)_repeat(7,minmax(0,1fr))_7rem_2rem] items-center gap-1.5";

export function FilaBase({ nombre, corto, marcas, elegida, alElegir, semana, tipo = null, sinSemana, horas, detalle, menu, alCambiar, celular }: {
  nombre: string;
  corto: string;
  /** Preselección, almacén de base, lo programado, un aviso legal. */
  marcas?: ReactNode;
  elegida: boolean;
  alElegir: () => void;
  /** De lunes a domingo; null = hoy no tiene horario. */
  semana: DiaBase[] | null;
  /** El tipo de turno elegido en el filtro: los otros días se quedan, sin color. */
  tipo?: TipoDeTurno | null;
  /** Lo que va en vez de los días cuando no tiene horario. */
  sinSemana: ReactNode;
  horas: string | null;
  /** Desde cuándo rige. */
  detalle: string | null;
  menu: ReactNode;
  alCambiar: (boton: HTMLElement) => void;
  celular: boolean;
}) {
  const casilla = <input type="checkbox" checked={elegida} onChange={alElegir} className="size-4 accent-tinta" aria-label={`Seleccionar a ${nombre}`} />;
  const cuanto = <span className="block text-right text-sm font-semibold tabular-nums">{horas}{detalle && <span className="block whitespace-nowrap text-[11px] font-normal text-taupe">{detalle}</span>}</span>;
  if (celular) {
    return (
      <li className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto_2rem] items-center gap-x-3 gap-y-2 border-t border-sand py-3">
        {casilla}
        <button type="button" onClick={(e) => alCambiar(e.currentTarget)} title={`Cambiar el horario de ${nombre}`} className="min-w-0 text-left text-[15px] font-medium">
          <span className="block truncate">{corto}</span>
        </button>
        {cuanto}
        {menu}
        <div className="col-span-4">
          {semana ? (
            <button type="button" onClick={(e) => alCambiar(e.currentTarget)} aria-label={`Cambiar el horario de ${nombre}: ${enVoz(semana)}`} className="block w-full"><BloquesDeLaSemana turnos={semana} tipo={tipo} /></button>
          ) : sinSemana}
        </div>
        {marcas && <div className="col-span-4 flex flex-wrap items-center gap-1.5 text-xs text-taupe">{marcas}</div>}
      </li>
    );
  }
  return (
    <li className={cx(COLUMNAS_BASE, "py-1")}>
      {casilla}
      <button type="button" onClick={(e) => alCambiar(e.currentTarget)} title={`Cambiar el horario de ${nombre}`} className="flex min-h-10 min-w-0 items-center gap-2.5 text-left text-sm font-medium hover:underline">
        <Circulo nombre={corto} />
        <span className="min-w-0 truncate">{corto}</span>
      </button>
      {semana ? semana.map((d, i) => (
        <button key={i} type="button" onClick={(e) => alCambiar(e.currentTarget)} aria-label={`${nombre}, ${DIA[i]}: ${d ? `${horaCorta(d.entrada)} a ${horaCorta(d.salida)}` : "descansa"}. Cambiar`}
          className={cx(CASILLA, "hover:brightness-95", d ? claseDelTurno(tipoDeTurno(d.entrada, d.salida), tipo) : "bg-sand/40")}>
          {d && <HorasDelTurno entrada={d.entrada} salida={d.salida} />}
        </button>
      )) : <div className="col-span-7">{sinSemana}</div>}
      {cuanto}
      {menu}
      {marcas && <div className="col-start-2 col-end-[-1] flex flex-wrap items-center gap-1.5 pb-1 pl-[2.625rem] text-xs text-taupe">{marcas}</div>}
    </li>
  );
}

export const DIA = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const enVoz = (s: DiaBase[]) => s.map((d, i) => `${DIA[i]} ${d ? `${horaCorta(d.entrada)} a ${horaCorta(d.salida)}` : "descansa"}`).join(", ");
