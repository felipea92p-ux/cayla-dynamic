"use client";

// Lo que comparten el mapa, el panel, el día abierto, la tabla y el teléfono en Horarios (ADR 0010).

import { Hourglass, ReceiptText, Utensils, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { CLASE_DEL_TURNO, type TipoDeTurno } from "@/lib/turno-color";
import { horaCorta, iniciales } from "@/lib/admin/vista-horarios";
import { NOMBRE_DE_QUIEN_SE_SUMA, type SeSuma } from "@/lib/admin/quienes-se-suman";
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

/** El tenedor del terminal de marcaje: ese turno lleva almuerzo. Uno solo en todo Horarios; antes aquí era una taza y allá un tenedor. */
export const IconoAlmuerzo = Utensils;

const ICONO_DE_QUIEN_SE_SUMA: Record<SeSuma, LucideIcon> = { honorarios: ReceiptText, preseleccion: Hourglass };

/** El recibo (por honorarios) o el reloj de arena (preselección). Con su nombre para quien no ve el ícono, salvo que ya esté escrito al lado. */
export function IconoDeQuienSeSuma({ quien, className, escrito = false }: { quien: SeSuma; className?: string; /** El nombre va escrito junto al ícono. */ escrito?: boolean }) {
  const Icono = ICONO_DE_QUIEN_SE_SUMA[quien];
  return <Icono aria-hidden={escrito || undefined} aria-label={escrito ? undefined : NOMBRE_DE_QUIEN_SE_SUMA[quien]} className={cx("shrink-0", className)} />;
}

const TAMANO = { dia: "text-2xl", horas: "text-3xl", hora: "text-4xl tracking-tight" } as const;

/** El número de un día, una hora o un total, en serif. Uno solo: iba escrito en ocho sitios. */
export function Grande({ children, tam = "dia", className }: { children: ReactNode; tam?: keyof typeof TAMANO; className?: string }) {
  // receta-propia: es una fecha o una hora dentro de un botón o un título; <Cifra> es una tarjeta con su etiqueta
  return <span className={cx("block font-serif font-semibold leading-none tabular-nums", TAMANO[tam], className)}>{children}</span>;
}

/** Una casilla de turno en una fila de siete días: la usan Semana y Horario base. */
export const CASILLA = "flex h-10 w-full min-w-0 flex-col items-center justify-center rounded-[9px] px-1 text-[13px] font-semibold leading-tight tabular-nums transition-[filter]";

/** «7:45–14:15» en una línea; en una fila angosta (tableta), la entrada sobre la salida. La fila de afuera lleva `@container`. */
export function HorasDelTurno({ entrada, salida }: { entrada: number; salida: number | null }) {
  const fin = salida === null ? "…" : horaCorta(salida);
  return (
    <>
      <span className="hidden whitespace-nowrap @[52rem]:inline">{horaCorta(entrada)}–{fin}</span>
      <span className="flex flex-col text-center @[52rem]:hidden"><span>{horaCorta(entrada)}</span><span>{fin}</span></span>
    </>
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
