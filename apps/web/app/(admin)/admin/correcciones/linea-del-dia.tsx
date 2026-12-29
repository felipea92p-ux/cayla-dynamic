"use client";

// ============================================================================
// El día en una línea: sus marcas en orden, con la que falta en su sitio
// ============================================================================
// Se lee, no se edita: la hora es un botón que abre la ventana de corrección. Antes cada marca eran una lista, un campo de hora y
// dos botones siempre abiertos (15 controles para cuatro marcas), y en el teléfono los botones quedaban fuera de la pantalla.
//
// CUÁNTAS CABEN. Un día normal son cuatro marcas, pero hay 12 tipos y un día con trámite y médico pasa de ocho. Por eso no son
// cuatro casillas fijas: a lo ancho cada marca pide su espacio y las que no entran bajan a otra fila; en el teléfono la línea
// va de arriba abajo.
// ============================================================================
import type { ComponentType } from "react";
import { BriefcaseBusiness, FileText, LogIn, LogOut, Pencil, Stethoscope, UtensilsCrossed, Undo2, UserRound } from "lucide-react";
import { ORIGEN_MARCA_LABELS, TIPO_MARCA_LABELS, type TipoMarca } from "@cayla-dynamic/shared";
import { cx } from "@/components/ui/cx";
import { horaDeMarca } from "@/lib/admin/hora-de-marca";
import type { ProblemaDelDia } from "@/lib/admin/problema-del-dia";
import type { Marcaje } from "./tipos";

type Icono = ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: boolean }>;
const ICONO: Partial<Record<TipoMarca, Icono>> = {
  entrada: LogIn, salida_final: LogOut, salida_almuerzo: UtensilsCrossed,
  salida_personal: UserRound, salida_tramite: FileText, salida_medico: Stethoscope, salida_otro: BriefcaseBusiness,
};

type Tono = "bien" | "mal" | "falta" | "sistema";
const CIRCULO: Record<Tono, string> = {
  bien: "border-verde/40 bg-verde/10 text-verde",
  mal: "border-ambar bg-ambar/15 text-ambar",
  falta: "border-dashed border-ambar text-ambar",
  sistema: "border-pizarra bg-pizarra/10 text-pizarra",
};

type Paso =
  | { clave: string; tipo: TipoMarca; tono: Tono; marca: Marcaje; nota: string | null }
  | { clave: string; tipo: TipoMarca; tono: "falta"; marca: null; nota: null };

function notaDe(m: Marcaje): string | null {
  if (m.origen === "terminal") return null; // lo normal no se anuncia
  if (m.origen === "auto_cierre") return m.estado_revision === "revisada" ? "Del sistema, confirmada" : "La puso el sistema";
  return ORIGEN_MARCA_LABELS[m.origen] ?? m.origen;
}

export function LineaDelDia({
  marcas,
  problema,
  faltaAlFinal,
  puedeCorregir,
  alEditar,
  alAgregar,
}: {
  /** Las activas, en orden de hora. */
  marcas: Marcaje[];
  problema: ProblemaDelDia | null;
  /** La marca que falta al final de un día que ya terminó (salida final o un regreso). */
  faltaAlFinal: TipoMarca | null;
  puedeCorregir: boolean;
  alEditar: (m: Marcaje) => void;
  alAgregar: (tipo: TipoMarca) => void;
}) {
  const pasos: Paso[] = marcas.flatMap((m): Paso[] => {
    const sistema = m.origen === "auto_cierre" && m.estado_revision === "pendiente_revision";
    const tono: Tono = problema?.ids.includes(m.id) ? "mal" : sistema ? "sistema" : "bien";
    const paso: Paso = { clave: m.id, tipo: m.tipo, tono, marca: m, nota: notaDe(m) };
    return problema?.falta?.antesDe === m.id
      ? [{ clave: "falta", tipo: problema.falta.tipo, tono: "falta", marca: null, nota: null }, paso]
      : [paso];
  });
  if (faltaAlFinal) pasos.push({ clave: "falta-final", tipo: faltaAlFinal, tono: "falta", marca: null, nota: null });

  return (
    <ol aria-label="Marcas del día" className="@lg:grid @lg:grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] @lg:gap-y-6">
      {pasos.map((p, i) => {
        const Dibujo = ICONO[p.tipo] ?? Undo2;
        const contenido = (
          <>
            <span className={cx("font-serif text-lg tabular-nums leading-tight @lg:text-xl", p.tono === "falta" ? "text-ambar" : "text-tinta")}>
              {p.marca ? horaDeMarca(p.marca.timestamp_marca) : "Falta"}
            </span>
            {puedeCorregir && p.marca && <Pencil size={13} strokeWidth={1.8} className="text-taupe" aria-hidden />}
          </>
        );
        const nombre = TIPO_MARCA_LABELS[p.tipo];
        const lineaAntes = i > 0;
        const lineaDespues = i < pasos.length - 1;
        return (
          <li key={p.clave} className="relative flex min-h-14 items-center gap-3 @lg:flex-col @lg:justify-start @lg:gap-0 @lg:text-center">
            {/* La línea que une las marcas: hacia abajo en el teléfono, de lado en la computadora. */}
            {lineaAntes && <span aria-hidden className="absolute left-[17px] top-0 h-[calc(50%-18px)] w-0.5 bg-sand @lg:left-0 @lg:top-[17px] @lg:h-0.5 @lg:w-[calc(50%-24px)]" />}
            {lineaDespues && <span aria-hidden className="absolute bottom-0 left-[17px] h-[calc(50%-18px)] w-0.5 bg-sand @lg:bottom-auto @lg:left-auto @lg:right-0 @lg:top-[17px] @lg:h-0.5 @lg:w-[calc(50%-24px)]" />}
            <span aria-hidden className={cx("flex size-9 shrink-0 items-center justify-center rounded-full border", CIRCULO[p.tono])}>
              <Dibujo size={16} strokeWidth={1.8} aria-hidden />
            </span>
            <span className="min-w-0 flex-1 text-sm text-taupe @lg:mt-2 @lg:flex-none @lg:px-1 @lg:text-xs">
              {nombre}
              {p.nota && <span className={cx("block text-xs @lg:hidden", p.tono === "sistema" ? "text-pizarra" : "text-taupe")}>{p.nota}</span>}
            </span>
            {puedeCorregir ? (
              <button
                type="button"
                aria-label={p.marca ? `Corregir ${nombre.toLocaleLowerCase("es")} de las ${horaDeMarca(p.marca.timestamp_marca)}` : `Registrar ${nombre.toLocaleLowerCase("es")}`}
                onClick={() => (p.marca ? alEditar(p.marca) : alAgregar(p.tipo))}
                className="-mr-2 flex min-h-11 items-center gap-1.5 rounded-control px-2 transition-colors duration-150 hover:bg-sand/50 @lg:mr-0 @lg:min-h-9"
              >
                {contenido}
              </button>
            ) : (
              <span className="flex min-h-11 items-center px-2 @lg:min-h-9">{contenido}</span>
            )}
            {p.nota && <span className={cx("hidden text-xs @lg:block", p.tono === "sistema" ? "text-pizarra" : "text-taupe")}>{p.nota}</span>}
          </li>
        );
      })}
    </ol>
  );
}
