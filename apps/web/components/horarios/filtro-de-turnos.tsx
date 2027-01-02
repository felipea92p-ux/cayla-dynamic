"use client";

// Mañana, Día largo y Tarde como filtro (2026-12-28). Ocupa el lugar de la leyenda de colores: dice lo mismo y además se toca.
//
// Uno a la vez, y se quita tocándolo de nuevo, como las pastillas de «Para atender» de esta misma pantalla. Elegido, la equis ocupa el
// lugar de la muestra de color: el azul de la tarde no se ve sobre la tinta, y así el botón no cambia de ancho.
//
// En el teléfono los tres se reparten el ancho en una sola línea y no va el «ⓘ», que quedaba suelto debajo: qué es cada turno lo dice
// también la ayuda de la pantalla.

import { X } from "lucide-react";
import { cx } from "@/components/ui/cx";
import { Filtro } from "@/components/ui/filtro";
import { Pista } from "@/components/ui/pista";
import { CLASE_DEL_TURNO, NOMBRE_DEL_TURNO, QUE_ES_CADA_TURNO, TIPOS_DE_TURNO, type TipoDeTurno } from "@/lib/turno-color";

export function FiltroDeTurnos({ elegido, cuantas, alElegir, className }: {
  elegido: TipoDeTurno | null;
  /** Cuántas personas hacen cada uno, en lo que se está mirando. */
  cuantas: Record<TipoDeTurno, number>;
  alElegir: (tipo: TipoDeTurno | null) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label="Filtrar por turno" className={cx("flex flex-wrap items-center gap-1.5 max-md:gap-1", className)}>
      {TIPOS_DE_TURNO.map((t) => (
        <Filtro key={t} tamano="sm" activo={elegido === t} onClick={() => alElegir(elegido === t ? null : t)} className="inline-flex items-center justify-center gap-1.5 max-md:min-h-11 max-md:flex-1 max-md:px-1.5">
          {elegido === t ? <X aria-hidden className="h-3.5 w-3.5" /> : <span aria-hidden className={cx("h-3.5 w-3.5 rounded-[5px]", CLASE_DEL_TURNO[t])} />}
          {NOMBRE_DEL_TURNO[t]} <span className="tabular-nums">{cuantas[t]}</span>
        </Filtro>
      ))}
      <span className="max-md:hidden"><Pista sobre="los turnos">{QUE_ES_CADA_TURNO}</Pista></span>
    </div>
  );
}
