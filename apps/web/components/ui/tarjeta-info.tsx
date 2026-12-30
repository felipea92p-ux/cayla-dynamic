// El envoltorio "rounded-2xl border border-sand bg-papel p-5" aparece copiado
// a mano en al menos 8 pantallas (personas/[id], objetivos, feriados, sedes,
// equipo, horas, dashboard, incidencias) — con el mismo defecto que ya
// resolvieron Boton/Campo/Insignia: cada copia hereda el padding que le tocó
// (p-4 en horas, p-5 en el resto), sin que el contenido explique la
// diferencia. Acá vive una sola vez.
//
// `como` y el resto de atributos (2026-10-17, migración de «Lo mío»): una
// tarjeta también es a veces un <section> con su id, un <li> de una lista o un
// <aside>, y obligar a que fuera siempre un <div> era la razón por la que esas
// se quedaban escritas a mano con la receta pegada. El elemento correcto se
// pide con `como`; lo demás (id, aria-live, data-tour…) pasa tal cual. Quien no
// los usa no nota nada.
//
// `icono` y `nivel` (2026-12-30, «Mis datos»): una pantalla con varias placas hermanas
// se recorre buscando un tema, y el ícono lo dice antes de leer. Es la forma que ya
// tenía a mano la ficha de Datos personales. `nivel` es para cuando la placa va dentro
// de una sección que ya tiene su <h2>.

import type { ComponentType, HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

type Elemento = "div" | "section" | "li" | "article" | "aside" | "header";

export function TarjetaInfo({
  como: Etiqueta = "div",
  titulo,
  accion,
  icono: Icono,
  nivel = 2,
  children,
  className,
  ...resto
}: {
  /** El elemento HTML de la tarjeta. `section` si es una región con título, `li` si es un renglón de una lista. */
  como?: Elemento;
  /** Texto del encabezado (font-serif text-lg, igual que el h2 que ya escribían a mano). Omitilo si la tarjeta no necesita título propio. */
  titulo?: ReactNode;
  /** Elemento a la derecha del título — típicamente un <Link> "Editar →" o similar. Se ignora si no hay `titulo`. */
  accion?: ReactNode;
  /** El ícono de lucide del tema, a la izquierda del título. Se ignora si no hay `titulo`. */
  icono?: ComponentType<{ className?: string; "aria-hidden"?: boolean; strokeWidth?: number }>;
  /** El nivel del encabezado. 3 si la placa va dentro de una sección que ya tiene su `<h2>`. */
  nivel?: 2 | 3;
  children: ReactNode;
  className?: string;
} & Omit<HTMLAttributes<HTMLElement>, "title" | "className" | "children">) {
  const Encabezado = nivel === 3 ? "h3" : "h2";
  return (
    // p-4 en celular y p-5 desde 640 px (decisión 3 de docs/adr/0004-diseno-unificado.md,
    // 2026-10-13): en el teléfono cada tarjeta regala 8 px de ancho útil, y en
    // escritorio respira igual que siempre.
    <Etiqueta className={cx("rounded-superficie border border-sand bg-papel p-4 sm:p-5", className)} {...resto}>
      {titulo && (
        <div className={cx("mb-2 flex justify-between gap-2", Icono ? "min-h-9 items-center" : "items-baseline")}>
          {Icono ? (
            <div className="flex min-w-0 items-center gap-3">
              <span className="vidrio-lente-tema grid size-9 shrink-0 place-items-center rounded-control bg-hueso text-taupe">
                <Icono className="size-4" aria-hidden strokeWidth={1.8} />
              </span>
              <Encabezado className="font-serif text-lg leading-tight">{titulo}</Encabezado>
            </div>
          ) : (
            <Encabezado className="font-serif text-lg">{titulo}</Encabezado>
          )}
          {accion}
        </div>
      )}
      {children}
    </Etiqueta>
  );
}
