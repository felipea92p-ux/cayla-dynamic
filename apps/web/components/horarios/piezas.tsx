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

/** El tenedor del terminal de marcaje. Suelto solo va dentro de un tramo ya pintado de ámbar (`TRAMO_DE_ALMUERZO`); si no, va en su sello. */
export const IconoAlmuerzo = Utensils;

/** El rato del almuerzo dentro de una barra: el ámbar de «En refrigerio» en el terminal. */
export const TRAMO_DE_ALMUERZO = "bg-ambar text-crema";

const SELLO = {
  /** Los bloques del teléfono y las líneas de texto. */
  chico: "h-4 w-4 [&>svg]:h-2.5 [&>svg]:w-2.5",
  medio: "h-5 w-5 [&>svg]:h-3 [&>svg]:w-3",
  /** El tamaño del terminal: donde el turno es grande. */
  grande: "h-7 w-7 [&>svg]:h-[15px] [&>svg]:w-[15px]",
  /** La casilla de la tabla: en una mediana el de 20 px taparía la última cifra de «10:00–20:45». */
  casilla: "h-4 w-4 [&>svg]:h-2.5 [&>svg]:w-2.5 @[68rem]:h-5 @[68rem]:w-5 @[68rem]:[&>svg]:h-3 @[68rem]:[&>svg]:w-3",
  /** Un día dentro de un bloque de varios: lo escrito va al centro y pasa por debajo. */
  enBloque: "h-4 w-4 [&>svg]:h-2.5 [&>svg]:w-2.5",
} as const;

/**
 * Ese turno lleva almuerzo: el círculo ámbar del terminal (`InsigniaDeEstado`), con el mismo ícono y el mismo trazo. `esquina` lo asoma por
 * arriba a la derecha de su casilla, como allá por la foto; quien lo contiene lleva `relative` y no recorta. No dice nada a quien no ve: lo
 * dice quien lo pone.
 */
export function SelloDeAlmuerzo({ tam = "medio", esquina = false, apagado = false }: {
  tam?: keyof typeof SELLO;
  esquina?: boolean;
  /** Su turno no es del tipo elegido en el filtro. */
  apagado?: boolean;
}) {
  return (
    <span aria-hidden title="Con almuerzo" className={cx("grid shrink-0 place-items-center rounded-pildora", TRAMO_DE_ALMUERZO, SELLO[tam],
      esquina && cx("pointer-events-none absolute z-10 -right-1", tam === "chico" ? "-top-1" : "-top-1.5 ring-2 ring-crema"),
      apagado && "opacity-30")}>
      <Utensils strokeWidth={2.5} />
    </span>
  );
}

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

/** Ese día no sigue su horario de siempre (lo-de-siempre.ts). Con el color de la letra de donde va; quien la usa le dice el tamaño y el lugar. */
export const MarcaDeDistinto = ({ className = "h-2.5 w-2.5" }: { className?: string }) => (
  <span aria-hidden className={cx("inline-block bg-current [clip-path:polygon(0_0,100%_0,0_100%)]", className)} />
);
/** Para la leyenda: un turno en miniatura con su esquina. El triángulo solo no se parecía a lo que se ve en la tabla, sobre todo en oscuro. */
export const MuestraDeDistinto = () => (
  <span aria-hidden className="relative mr-2 inline-block h-4 w-5 overflow-hidden rounded-[4px] bg-turno-largo align-[-3px] text-tinta-fija"><MarcaDeDistinto className="absolute left-0 top-0 h-2 w-2" /></span>
);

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

/**
 * De qué es el número del mapa. En la semana cada casilla ya dice «faltan 2» o «1 de más», así que los colores no se repiten aquí. Con un día
 * abierto las casillas son angostas, llevan solo el número y los colores hacen falta.
 */
export function LeyendaDeHoras({ conColores, className }: { conColores: boolean; className?: string }) {
  return (
    <div role="group" aria-label="Cómo se lee el mapa" className={cx(FILA_LEYENDA, className)}>
      <span className="text-sm text-tinta">Personas en piso</span>
      {conColores && <>
        <Muestra clase="bg-rojo">Falta gente</Muestra>
        <Muestra clase="border border-sand bg-papel">Justo</Muestra>
        <Muestra clase="bg-de-mas">De más</Muestra>
      </>}
      <Muestra clase="bg-sand" adentro={<EsquinaSinLider />}>Sin líder</Muestra>
    </div>
  );
}
