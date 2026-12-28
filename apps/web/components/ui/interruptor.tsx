"use client";

// Encendido o apagado, en un renglón entero que se toca (2026-12-28).
//
// Nació con Roles. El Dashboard del teléfono ya tenía uno escrito a mano para «Solo alertas»; aquí vive una vez.
//
// TODO EL RENGLÓN ES EL BOTÓN: el texto y el dibujo. Un dibujo de 40 px suelto a la derecha obliga a apuntar, y en el
// teléfono falla el dedo. Para el lector de pantalla es un `switch` con su nombre y, aparte, lo que explica.
//
// EL COLOR NO VA SOLO: encendido es verde Y con la bolita a la derecha; apagado, sin relleno, con borde y a la izquierda.

import { useId, type ReactNode } from "react";
import { cx } from "./cx";

export function Interruptor({ encendido, alCambiar, etiqueta, detalle, icono, marca, deshabilitado = false, className }: {
  encendido: boolean;
  alCambiar: (encendido: boolean) => void;
  etiqueta: string;
  /** Una línea debajo: qué incluye. */
  detalle?: ReactNode;
  icono?: ReactNode;
  /** Junto a la etiqueta: «se enciende al guardar». */
  marca?: ReactNode;
  deshabilitado?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={encendido}
      aria-labelledby={`${id}-n`}
      aria-describedby={detalle || marca ? `${id}-d` : undefined}
      disabled={deshabilitado}
      onClick={() => alCambiar(!encendido)}
      className={cx("interruptor flex w-full items-center gap-3 py-2.5 text-left transition-colors duration-150 disabled:opacity-60", className)}
    >
      {icono}
      <span className="min-w-0 flex-1">
        <span id={`${id}-n`} className="text-sm font-medium text-tinta">{etiqueta}</span>
        <span id={`${id}-d`}>
          {marca}
          {detalle && <span className="block text-[13px] leading-snug text-taupe">{detalle}</span>}
        </span>
      </span>
      <PistaDelInterruptor encendido={encendido} />
    </button>
  );
}

/** Solo el dibujo. */
export function PistaDelInterruptor({ encendido, className }: { encendido: boolean; className?: string }) {
  return (
    <span aria-hidden className={cx("relative inline-block h-6 w-10 shrink-0 rounded-pildora border transition-colors duration-150",
      encendido ? "border-verde bg-verde" : "border-borde-control bg-hueso", className)}>
      <span className={cx("absolute top-1/2 size-4 -translate-y-1/2 rounded-pildora transition-[left] duration-150",
        encendido ? "left-[1.125rem] bg-papel" : "left-0.5 bg-taupe")} />
    </span>
  );
}
