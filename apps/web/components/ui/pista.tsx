"use client";

// La explicación de UNA cosa, detrás de un «ⓘ» (2026-12-26). La pantalla dice lo mínimo; quien no lo entiende, lo toca.
//
// Nació de ver Horarios lleno de párrafos que explicaban lo que ya se intuye y tapaban lo que se vino a hacer. La ayuda de toda
// una pantalla sigue en <AyudaPantalla>; esto es para una fila, un campo o un título.
//
// Lo que NO va aquí: un aviso de que algo está mal. Eso se ve sin tocar nada (<BannerAviso>), porque una consecuencia escondida
// detrás de un botón es una consecuencia que nadie leyó.
//
// Es un botón y no un globo al pasar el mouse: en el teléfono no hay mouse. La caja usa la capa superior del navegador (Popover),
// así que se ve entera también dentro de un modal o de un cajón, y se cierra tocando fuera o con Escape.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import { cx } from "./cx";

const ANCHO = 288, MARGEN = 12, SEPARACION = 6;

export function Pista({ children, sobre, boton: dibujo, ancho: anchoPedido = ANCHO, alAbrir, className }: {
  children: ReactNode;
  /** De qué habla: «la fecha», «el puesto base». Con `boton`, el nombre entero del botón: «Atajos de la tabla». */
  sobre: string;
  /** Lo que va en vez del «ⓘ», para una caja que se busca y no solo se tropieza. La caja se alinea con él por la izquierda. */
  boton?: ReactNode;
  ancho?: number;
  alAbrir?: () => void;
  className?: string;
}) {
  const id = useId();
  const boton = useRef<HTMLButtonElement>(null);
  const caja = useRef<HTMLSpanElement>(null);
  const [abierta, setAbierta] = useState(false);

  useEffect(() => {
    if (!abierta) return;
    const cerrar = () => caja.current?.hidePopover();
    // Antes que el modal que la contiene: Escape cierra la pista, no lo que se está editando.
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); cerrar(); } };
    document.addEventListener("keydown", tecla, true);
    window.addEventListener("scroll", cerrar, true);
    window.addEventListener("resize", cerrar);
    return () => {
      document.removeEventListener("keydown", tecla, true);
      window.removeEventListener("scroll", cerrar, true);
      window.removeEventListener("resize", cerrar);
    };
  }, [abierta]);

  const ubicar = () => {
    const b = boton.current?.getBoundingClientRect(), c = caja.current;
    if (!b || !c) return;
    const ancho = Math.min(anchoPedido, window.innerWidth - MARGEN * 2);
    c.style.width = `${ancho}px`;
    c.style.left = `${Math.max(MARGEN, Math.min(dibujo ? b.left : b.left + b.width / 2 - ancho / 2, window.innerWidth - ancho - MARGEN))}px`;
    const abajo = b.bottom + SEPARACION;
    c.style.top = `${abajo + c.offsetHeight + MARGEN <= window.innerHeight ? abajo : Math.max(MARGEN, b.top - SEPARACION - c.offsetHeight)}px`;
  };

  return (
    <>
      <button
        ref={boton}
        type="button"
        popoverTarget={id}
        aria-label={dibujo ? sobre : `Qué es ${sobre}`}
        aria-expanded={abierta}
        className={cx("-my-2 inline-flex size-8 shrink-0 items-center justify-center rounded-pildora align-middle text-taupe transition-colors duration-150 hover:bg-sand/60 hover:text-tinta", className)}
      >
        {dibujo ?? <Info className="size-4" strokeWidth={1.7} aria-hidden />}
      </button>
      <span
        ref={caja}
        id={id}
        popover="auto"
        role="note"
        onToggle={(e) => { const si = e.newState === "open"; setAbierta(si); if (si) { ubicar(); alAbrir?.(); } }}
        className="fixed inset-auto m-0 rounded-xl border-0 bg-tinta px-4 py-3 text-left font-sans text-[13px] font-normal leading-relaxed text-crema [&_strong]:font-semibold"
      >
        {children}
      </span>
    </>
  );
}
