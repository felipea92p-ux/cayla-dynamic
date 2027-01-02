"use client";

// Los límites de una persona cada día: una franja por día, de cuando abre la sede a cuando cierra. Lleno, no puede; en blanco, sin límite.
// Hasta el 2026-12-29 era al revés —verde lo que podía— y quien nunca había contestado salía verde entero, como si lo hubiera dicho.
// Lo exacto, con sus palabras, está al abrir a la persona.

import { cx } from "@/components/ui/cx";
import { ORDEN_DIAS, aMinutos, textoDelLimite, trozosDelDia, type SemanaTipo, type Ventana } from "@/lib/disponibilidad";
import { FONDO_LIBRE, FONDO_LIMITE } from "@/components/disponibilidad/barra-del-dia";

/** El horario de una tienda, para el día en que la sede no lo tiene cargado. */
const DE_SIEMPRE = { abre: 8 * 60, cierra: 21 * 60 };

const DIA = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

export function CasillasDisponibles({ semana, ventana, conTexto = true }: { semana: SemanaTipo | null; ventana: readonly Ventana[]; conTexto?: boolean }) {
  return ORDEN_DIAS.map((d, i) => {
    const v = ventana.find((x) => x.dia === d);
    const abre = v ? aMinutos(v.abre) : DE_SIEMPRE.abre, cierra = v ? aMinutos(v.cierra) : DE_SIEMPRE.cierra;
    const trozos = trozosDelDia(semana?.[d], abre, cierra);
    const texto = textoDelLimite(trozos);
    const varios = trozos.filter((t) => t.estado === "no_puede").length > 1;
    const largo = cierra - abre || 1;
    return (
      <span key={d} role="img" aria-label={`${DIA[i]}: ${texto ? texto.toLowerCase() : varios ? "no puede por partes" : "sin límite"}`}
        className={cx("relative block overflow-hidden", FONDO_LIBRE, conTexto ? "h-10 rounded-[9px]" : "h-8 rounded-md")}>
        {trozos.map((t) => t.estado === "no_puede" && (
          <span key={t.desde} aria-hidden className={cx("absolute inset-y-0", FONDO_LIMITE)} style={{ left: `${((t.desde - abre) / largo) * 100}%`, width: `${((t.hasta - t.desde) / largo) * 100}%` }} />
        ))}
        {conTexto && texto && <span aria-hidden className="absolute inset-0 grid place-items-center px-1 text-center text-xs font-semibold leading-tight tabular-nums">{texto}</span>}
      </span>
    );
  });
}

export function LeyendaDisponible() {
  return (
    <div role="group" aria-label="Colores de la disponibilidad" className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-taupe">
      {([["No puede", FONDO_LIMITE], ["Sin límite", FONDO_LIBRE]] as const).map(([t, c]) => (
        <span key={t} className="inline-flex items-center gap-1.5"><span aria-hidden className={cx("h-4 w-4 rounded-[5px]", c)} />{t}</span>
      ))}
    </div>
  );
}
