"use client";

// Qué puede una persona cada día (ADR 0010): una franja por día, de cuando abre la sede a cuando cierra.
// Verde lleno, puede; claro con rayas, prefiere que no; vacío, no puede. Lo exacto, con sus palabras, está al abrir a la persona.

import { cx } from "@/components/ui/cx";
import { ORDEN_DIAS, aMinutos, textoDelDia, trozosDelDia, type SemanaTipo, type TrozoDelDia, type Ventana } from "@/lib/disponibilidad";

const RELLENO: Record<TrozoDelDia["estado"], string> = { puede: "bg-verde/35", prefiere_no: "bg-ambar/25", no_puede: "" };
const EN_VOZ: Record<TrozoDelDia["estado"], string> = { puede: "puede", prefiere_no: "prefiere que no", no_puede: "no puede" };
/** El horario de una tienda, para el día en que la sede no lo tiene cargado. */
const DE_SIEMPRE = { abre: 8 * 60, cierra: 21 * 60 };

const DIA = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

export function CasillasDisponibles({ semana, ventana, conTexto = true }: { semana: SemanaTipo | null; ventana: readonly Ventana[]; conTexto?: boolean }) {
  return ORDEN_DIAS.map((d, i) => {
    const v = ventana.find((x) => x.dia === d);
    const abre = v ? aMinutos(v.abre) : DE_SIEMPRE.abre, cierra = v ? aMinutos(v.cierra) : DE_SIEMPRE.cierra;
    const trozos = trozosDelDia(semana?.[d], abre, cierra);
    const texto = textoDelDia(trozos);
    const largo = cierra - abre || 1;
    return (
      <span key={d} role="img" aria-label={`${DIA[i]}: ${trozos.length === 1 ? EN_VOZ[trozos[0].estado] : texto ? `puede ${texto}` : "puede por partes"}`}
        className={cx("relative block overflow-hidden bg-sand/60", conTexto ? "h-10 rounded-[9px]" : "h-8 rounded-md")}>
        {trozos.map((t) => t.estado !== "no_puede" && (
          <span key={t.desde} aria-hidden className={cx("absolute inset-y-0", RELLENO[t.estado])} style={{ left: `${((t.desde - abre) / largo) * 100}%`, width: `${((t.hasta - t.desde) / largo) * 100}%` }} />
        ))}
        {conTexto && texto && <span aria-hidden className="absolute inset-0 grid place-items-center px-1 text-center text-xs font-semibold leading-tight tabular-nums">{texto}</span>}
      </span>
    );
  });
}

export function LeyendaDisponible() {
  return (
    <div role="group" aria-label="Colores de la disponibilidad" className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-taupe">
      {([["Puede", "bg-verde/35"], ["Prefiere que no", "bg-ambar/25"], ["No puede", "bg-sand/60"]] as const).map(([t, c]) => (
        <span key={t} className="inline-flex items-center gap-1.5"><span aria-hidden className={cx("h-4 w-4 rounded-[5px]", c)} />{t}</span>
      ))}
    </div>
  );
}
