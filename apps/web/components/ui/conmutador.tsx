"use client";

// Dos o tres maneras de ver LO MISMO (2026-12-26): «Por hora» o «Por persona». Una sola está a la vista.
//
// No es <Pestanas> (llevan a otra cosa) ni <Filtro> (quita filas): aquí los datos son los mismos y cambia el dibujo.
// Es un grupo de opciones de verdad: con el teclado se entra una vez y se cambia con las flechas.

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "./cx";

export function Conmutador<T extends string>({ etiqueta, valor, opciones, alCambiar, className }: {
  /** Qué se elige: «Cómo ver la semana». */
  etiqueta: string;
  valor: T;
  opciones: readonly { valor: T; texto: string; icono?: ReactNode; /** Cuántos hay en esa opción; en cero no se escribe. */ cuantos?: number }[];
  alCambiar: (v: T) => void;
  className?: string;
}) {
  const grupo = useRef<HTMLDivElement>(null);
  const flechas = (e: KeyboardEvent) => {
    const paso = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!paso) return;
    e.preventDefault();
    const i = (opciones.findIndex((o) => o.valor === valor) + paso + opciones.length) % opciones.length;
    alCambiar(opciones[i].valor);
    grupo.current?.querySelectorAll<HTMLElement>("[role=radio]")[i]?.focus();
  };
  return (
    <div ref={grupo} role="radiogroup" aria-label={etiqueta} onKeyDown={flechas} className={cx("inline-grid auto-cols-fr grid-flow-col gap-0.5 rounded-pildora bg-sand p-0.5", className)}>
      {opciones.map((o) => (
        <button key={o.valor} type="button" role="radio" aria-checked={o.valor === valor} tabIndex={o.valor === valor ? 0 : -1} onClick={() => alCambiar(o.valor)}
          className={cx("inline-flex min-h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-pildora px-3.5 text-[13px] font-medium transition-colors duration-150 [&_svg]:h-4 [&_svg]:w-4",
            o.valor === valor ? "bg-tinta text-crema" : "text-tinta hover:bg-crema/60")}>
          {o.icono}{o.texto}
          {Boolean(o.cuantos) && <span className="min-w-[18px] rounded-pildora bg-pizarra px-1.5 text-center text-[11px] font-semibold leading-[18px] tabular-nums text-crema">{o.cuantos}</span>}
        </button>
      ))}
    </div>
  );
}
