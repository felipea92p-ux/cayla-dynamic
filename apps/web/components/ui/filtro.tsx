// Filtro o pestaña de una lista (decisión 10 de docs/adr/0004-diseno-unificado.md).
// Esquina de botón (radio-control, 8 px) y NO píldora: lo que se puede tocar
// tiene forma de botón y lo que solo informa —<Insignia>— tiene forma de
// píldora, así nadie intenta tocar una insignia ni se pregunta si un filtro es
// una etiqueta. Hasta el 2026-10-13 los filtros se dibujaban de las dos formas.
//
// Activo = tinta sólida con texto crema (igual que el botón primario); inactivo
// = papel con borde sand. `aria-pressed` va siempre: es lo que lee el lector de
// pantalla para saber qué filtro está aplicado.
//
// Dos tamaños, con el mismo vocabulario que <Boton> (2026-10-13, tras ver el
// piloto del Dashboard): «md» para los filtros de una lista, que se tocan todo
// el día; «sm» (px-3 py-1 text-xs, lo que esa fila ya usaba) para una fila de
// configuración como «Indicadores», que se toca una vez y no debe pesar más
// que lo que configura.
//
// Y dos formas (2026-12-30): «boton», la de siempre, para una fila de filtros; «renglon», para una lista de filtros en columna (los módulos de la
// Bandeja). Ahí trece botones con borde uno debajo del otro son trece cajas: el renglón va sin borde y solo el elegido se pinta.

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

const TAMANOS = {
  sm: "px-3 py-1 text-xs",
  md: "px-3 py-1.5 text-sm",
} as const;

const CLASE_RENGLON = "vidrio-filtro-renglon flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 py-1 text-left text-sm pointer-coarse:min-h-11";

export function Filtro({
  activo,
  forma = "boton",
  tamano = "md",
  children,
  className,
  ...props
}: {
  activo: boolean;
  /** «renglon» ocupa el ancho de su columna y no lleva borde; `tamano` no le hace nada. */
  forma?: "boton" | "renglon";
  tamano?: keyof typeof TAMANOS;
  children: ReactNode;
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className" | "type" | "aria-pressed">) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      className={forma === "renglon"
        ? cx(CLASE_RENGLON, "font-medium transition-colors duration-150", activo ? "bg-tinta text-crema" : "text-tinta hover:bg-sand/50", className)
        : cx(
          "shrink-0 whitespace-nowrap rounded-control border font-medium transition-colors duration-150",
          TAMANOS[tamano],
          activo ? "border-tinta bg-tinta text-crema" : "border-sand bg-papel text-tinta hover:border-taupe",
          className,
        )}
      {...props}
    >
      {children}
    </button>
  );
}
