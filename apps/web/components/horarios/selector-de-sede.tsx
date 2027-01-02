"use client";

// De qué sede es la semana que se está mirando (2026-12-29). Reemplaza al desplegable de Semana: decidía todo lo de abajo y se veía como un
// campo más, al final de la fila.
//
// Es el <Menu> compartido con ítems que se eligen: teclado, Escape y foco ya estaban resueltos ahí. En el teléfono sigue el desplegable del
// sistema, que se elige mejor con el pulgar; quién usa cuál lo decide la pantalla.
//
// Por ahora vive solo en Horarios. El diseño lo manda Retail: si pasa a otra pantalla, primero se propone allá.

import { Building2, Check, ChevronDown, Scissors, Store, type LucideIcon } from "lucide-react";
import type { SedeParaRotular, TipoSede } from "@cayla-dynamic/shared";
import { cx } from "@/components/ui/cx";
import { Menu, MenuItem } from "@/components/ui/menu";
import { colorDeSede, renglonesDeSede, tipoDeSede, titulosDeSedes } from "@/lib/emblema-de-sede";

const ICONO: Record<TipoSede, LucideIcon> = { tienda: Store, taller: Scissors, central: Building2 };

function Emblema({ sede, chico = false }: { sede: SedeParaRotular; chico?: boolean }) {
  const Icono = ICONO[tipoDeSede(sede)];
  return (
    <span aria-hidden className={cx("grid shrink-0 place-items-center text-sobre-sede", colorDeSede(sede), chico ? "size-7 rounded-[9px]" : "size-9 rounded-[11px]")}>
      <Icono className={chico ? "size-4" : "size-5"} strokeWidth={1.7} />
    </span>
  );
}

export function SelectorDeSede<S extends SedeParaRotular & { id: string }>({ sedes, elegida, alElegir }: {
  sedes: readonly S[];
  elegida: string;
  alElegir: (id: string) => void;
}) {
  const actual = sedes.find((s) => s.id === elegida);
  // Mientras las sedes no llegan no hay nada que elegir, y un botón vacío se leería como un error.
  if (!actual) return null;
  const { arriba, abajo } = renglonesDeSede(actual);
  return (
    <Menu
      trigger={({ abierto, alternar }) => (
        <button
          type="button" aria-haspopup="menu" aria-expanded={abierto} onClick={alternar}
          className="vidrio-sede flex min-h-13 items-center gap-2.5 rounded-superficie border border-borde-control bg-papel py-1.5 pl-2 pr-3.5 text-left"
        >
          <Emblema sede={actual} />
          <span className="flex min-w-18 flex-col">
            <span className="text-[13px] leading-tight text-taupe">{arriba}</span>
            <span className="text-base font-semibold leading-tight text-tinta">{abajo}</span>
          </span>
          <ChevronDown aria-hidden className="size-4 shrink-0" />
        </button>
      )}
    >
      {titulosDeSedes(sedes).map(({ sede, titulo }) => (
        <MenuItem key={sede.id} elegido={sede.id === elegida} onClick={() => alElegir(sede.id)}>
          <span className={cx("flex items-center gap-2.5 pr-1", sede.id === elegida && "font-semibold")}>
            <Emblema sede={sede} chico />
            <span className="min-w-36 flex-1">{titulo}</span>
            {sede.id === elegida && <Check aria-hidden className="size-4 shrink-0" />}
          </span>
        </MenuItem>
      ))}
    </Menu>
  );
}
