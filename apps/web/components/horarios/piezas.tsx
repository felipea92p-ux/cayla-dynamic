"use client";

// Lo que comparten el mapa, el panel, el día abierto, la tabla y el teléfono en Horarios (ADR 0010).

import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { CLASE_DEL_TURNO, NOMBRE_DEL_TURNO, TIPOS_DE_TURNO, type TipoDeTurno } from "@/lib/turno-color";
import { iniciales } from "@/lib/admin/vista-horarios";
import type { CeldaConNombres } from "@/lib/admin/semana-con-nombres";
import { tonoDeHora } from "@/lib/admin/semana-por-persona";

/**
 * Una persona como círculo: sus iniciales, el color de su turno de ese día y, si es líder, un aro. Punteado quien no suma a la meta.
 * El nombre va siempre al lado o debajo, así que el círculo no se le lee a un lector de pantalla.
 */
export function Circulo({ nombre, turno, lider, aparte, grande = false }: {
  nombre: string; turno?: TipoDeTurno; lider?: boolean; aparte?: boolean; grande?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={cx(
        "inline-grid shrink-0 place-items-center rounded-full font-semibold",
        grande ? "h-11 w-11 text-sm" : "h-8 w-8 text-xs",
        aparte ? "border border-dashed border-taupe text-taupe" : turno ? CLASE_DEL_TURNO[turno] : "bg-sand text-tinta",
        lider && "ring-2 ring-tinta ring-offset-2 ring-offset-papel",
      )}
    >
      {iniciales(nombre)}
    </span>
  );
}

/** El fondo y la letra de una hora. La falta que ya pasó se ve, pero no grita: no hay nada que hacer con ella. */
export function claseDeHora(c: CeldaConNombres, pasada: boolean): string {
  const t = tonoDeHora(c);
  if (t === "falta") return pasada ? "bg-rojo/20 text-rojo-profundo" : "bg-rojo text-crema";
  return t === "sobra" ? "bg-de-mas text-tinta" : "bg-papel text-tinta";
}

/** La esquina negra: en algún momento de esa hora no hay líder en piso. */
export function EsquinaSinLider() {
  return <span aria-hidden className="absolute right-0 top-0 border-[6px] border-b-transparent border-l-transparent border-r-tinta border-t-tinta" />;
}

function Muestra({ clase, children, adentro }: { clase: string; children: ReactNode; adentro?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={cx("relative h-4 w-4 overflow-hidden rounded-[5px]", clase)}>{adentro}</span>
      {children}
    </span>
  );
}

const FILA_LEYENDA = "flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-taupe";

export function LeyendaDeTurnos({ className }: { className?: string }) {
  return (
    <div role="group" aria-label="Colores de los turnos" className={cx(FILA_LEYENDA, className)}>
      {TIPOS_DE_TURNO.map((t) => <Muestra key={t} clase={CLASE_DEL_TURNO[t]}>{NOMBRE_DEL_TURNO[t]}</Muestra>)}
    </div>
  );
}

export function LeyendaDeHoras({ className }: { className?: string }) {
  return (
    <div role="group" aria-label="Colores del mapa" className={cx(FILA_LEYENDA, className)}>
      <Muestra clase="bg-rojo">Falta</Muestra>
      <Muestra clase="border border-sand bg-papel">Justo</Muestra>
      <Muestra clase="bg-de-mas">De más</Muestra>
      <Muestra clase="bg-sand" adentro={<EsquinaSinLider />}>Sin líder</Muestra>
    </div>
  );
}
