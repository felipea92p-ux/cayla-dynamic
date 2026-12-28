// Un sí o un no que cambia lo que viene debajo (2026-12-28). Nació en el editor de turnos: «Almuerza en su turno».
//
// No es <CampoCasilla> (confirmar algo, marcar varias de una lista) ni <Filtro> (quita filas de lo que ya está a la vista).
// No guarda nada por su cuenta: quien lo usa decide cuándo.
//
// Todo el renglón es el botón: el riel solo mide 40 px y en el teléfono es un blanco chico para el pulgar. Apagado va hueco, para
// que no se confunda con encendido, y su borde y su perilla en `borde-control`: sand sobre papel da 1.2:1 y no se vería (WCAG
// 1.4.11 pide 3:1).

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export function Interruptor({ activo, alCambiar, children, className, ...props }: {
  activo: boolean;
  alCambiar: (activo: boolean) => void;
  /** Lo que es cierto cuando está encendido: «Almuerza en su turno». */
  children: ReactNode;
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className" | "type" | "role" | "aria-checked" | "onClick">) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      onClick={() => alCambiar(!activo)}
      className={cx("flex min-h-11 w-full items-center justify-between gap-3 rounded-control text-left text-sm text-tinta focus-visible:outline-offset-0 disabled:opacity-50", className)}
      {...props}
    >
      {children}
      <span aria-hidden className={cx("relative inline-block h-6 w-10 shrink-0 rounded-full border transition-colors duration-150", activo ? "border-verde bg-verde" : "border-borde-control bg-hueso")}>
        <span className={cx("absolute top-px size-5 rounded-full transition-[left,background-color] duration-150", activo ? "left-[17px] bg-papel" : "left-px bg-borde-control")} />
      </span>
    </button>
  );
}
