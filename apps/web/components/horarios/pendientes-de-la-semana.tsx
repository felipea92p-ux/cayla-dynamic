"use client";

// Lo que pide una decisión esta semana, en un solo botón (2026-12-29). Hasta ese día eran hasta ocho pastillas sueltas bajo las pestañas, con la
// misma forma que los filtros de al lado: había que leerlas todas para saber si algo urgía.
//
// Dos cosas quedan siempre a la vista: cuántas son, y la primera por urgencia. Al elegir una, su nombre reemplaza a esa frase y se quita con la
// equis: sin eso, cerrada la lista, nadie sabría qué está mirando.
//
// No reemplaza a <ParaAtender>: las otras pantallas tienen dos o tres pastillas y ahí se leen de un vistazo. En el teléfono Horarios la sigue usando.

import { ChevronDown, ListChecks, X } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { cx } from "@/components/ui/cx";
import { Filtro } from "@/components/ui/filtro";
import { Menu, MenuItem } from "@/components/ui/menu";
import { loPrimero, type Pendiente } from "@/lib/admin/pendientes-de-la-semana";

const LETRA = { rojo: "text-rojo-profundo", ambar: "text-ambar", pizarra: "text-pizarra", neutro: "text-tinta" } as const;

export function PendientesDeLaSemana<C extends string>({ items, activa, alTocar }: {
  items: readonly Pendiente<C>[];
  activa: C | null;
  alTocar: (clave: C) => void;
}) {
  const con = items.filter((x) => x.n > 0);
  const elegida = items.find((x) => x.clave === activa);
  const primero = loPrimero(con);
  if (!primero && !elegida) return <span className="text-sm text-verde">Nada pendiente esta semana</span>;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {primero && (
        <Menu
          alinear="izquierda"
          trigger={({ abierto, alternar }) => (
            <Boton variante="secundario" aria-haspopup="menu" aria-expanded={abierto} onClick={alternar} className="inline-flex items-center gap-2">
              <ListChecks aria-hidden className="size-4" />
              Para atender
              <span className={cx("min-w-5 rounded-full px-1.5 text-center text-xs font-semibold leading-5 tabular-nums text-crema", primero.tono === "rojo" ? "bg-rojo-profundo" : "bg-ambar")}>{con.length}</span>
              <ChevronDown aria-hidden className="size-3.5" />
            </Boton>
          )}
        >
          {con.map((x) => (
            <MenuItem key={x.clave} onClick={() => alTocar(x.clave)}>
              <span className="flex items-baseline gap-3 pr-2">
                <span className={cx("min-w-11 text-right font-semibold tabular-nums", LETRA[x.tono])}>{x.cifra}</span>
                <span>{x.nombre}</span>
              </span>
            </MenuItem>
          ))}
        </Menu>
      )}
      {elegida ? (
        <Filtro activo tamano="sm" className="inline-flex items-center gap-1.5" onClick={() => alTocar(elegida.clave)}>
          {elegida.texto} <X aria-hidden className="size-3.5" />
        </Filtro>
      ) : primero && (
        <span className="text-sm">
          Lo primero: <Boton variante="enlace" className="font-semibold" onClick={() => alTocar(primero.clave)}>{primero.texto.charAt(0).toLowerCase() + primero.texto.slice(1)}</Boton>
        </span>
      )}
    </div>
  );
}
