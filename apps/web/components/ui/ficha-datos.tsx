// Una ficha: datos con su nombre, uno por renglón y con una línea entre ellos. Decidido por Felipe el 2026-12-30 («Construye la A»),
// decisión 15 de docs/adr/0004-diseno-unificado.md.
//
// Hasta ese día no había pieza para «nombre y valor». Ocho archivos tenían su propio `Dato`, y otras pantallas lo escribían suelto: el
// nombre y el valor con el mismo peso, sin nada que separara un renglón del siguiente. En «Mis datos» eran veinte en una sola caja.
//
// Lo que esta pieza fija, para que no se vuelva a decidir en cada pantalla:
//   · el nombre en taupe y el valor en tinta y más pesado: se lee el dato, no su etiqueta;
//   · lo que no está registrado dice «Falta», con su punto, y nunca un texto que parezca un dato («— no registrado —»);
//   · es un <dl>: un lector de pantalla dice cada nombre con su valor.
//
// Dos formas, según cuántos sean y cuánto midan: <FichaDatos> (renglones) y <ResumenDatos> (columnas, el nombre arriba y el valor abajo, como
// `ParDato` de Retail). Ninguna trae caja propia: van adentro de una placa (<TarjetaInfo>), un cajón o una ventana.

import type { ReactNode } from "react";
import { cx } from "./cx";
import { Insignia } from "./insignia";

/** Un dato que no está. El punto y la palabra: el color solo no le dice nada a quien no lo distingue. */
export function Falta({ children = "Falta" }: { children?: ReactNode }) {
  return (
    <span className="whitespace-nowrap font-medium text-ambar">
      <span aria-hidden className="mr-1.5 inline-block size-1.5 rounded-full bg-current align-[2px]" />
      {children}
    </span>
  );
}

export interface RenglonDeFicha {
  rotulo: string;
  /** `null` o vacío = no está registrado: se dibuja «Falta», o lo que diga `siVacio`. */
  valor: ReactNode;
  /** Para un vacío que no es una falta: «Sin firmar», «Todavía no», «No aplica». Va apagado y sin punto. */
  siVacio?: string;
  /** Una aclaración chica debajo del valor. */
  nota?: ReactNode;
  /** Hay un cambio pedido que todavía no se resuelve. */
  enRevision?: boolean;
}

const estaVacio = (v: ReactNode) => v === null || v === undefined || v === "";

function Valor({ d }: { d: RenglonDeFicha }) {
  if (!estaVacio(d.valor)) return <span className="min-w-0">{d.valor}</span>;
  if (d.siVacio) return <span className="font-normal text-taupe">{d.siVacio}</span>;
  return d.enRevision ? null : <Falta />;
}

export function FichaDatos({ datos, className }: { datos: readonly RenglonDeFicha[]; className?: string }) {
  return (
    <dl className={cx("text-sm", className)}>
      {datos.map((d) => (
        <div key={d.rotulo} className="flex items-baseline justify-between gap-4 border-t border-sand py-2.5 first:border-t-0 last:pb-0">
          {/* El que cede el ancho es el valor (una dirección): el nombre mide lo que mide, hasta poco más de la mitad. */}
          <dt className="max-w-[58%] shrink-0 text-taupe">{d.rotulo}</dt>
          <dd className="min-w-0 text-right [overflow-wrap:anywhere]">
            <span className="flex flex-wrap items-baseline justify-end gap-x-2 gap-y-1 font-medium text-tinta">
              <Valor d={d} />
              {d.enRevision && <Insignia variante="informativo" tamano="sm">En revisión</Insignia>}
            </span>
            {d.nota && <span className="block text-xs text-taupe">{d.nota}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const COLUMNAS = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4", 5: "sm:grid-cols-3 lg:grid-cols-5" } as const;

/**
 * La misma ficha en columnas: el nombre arriba y el valor abajo. Para una ventana, un cajón o la cabecera de un detalle, donde los datos son
 * pocos y cortos y un renglón por cada uno alargaría de más. Con textos largos (una dirección, un motivo) va <FichaDatos>.
 *
 * La línea entre filas sale sola con cualquier número de columnas: cada casilla lleva la suya arriba y la de la primera fila queda tapada por
 * el borde de la lista (`overflow-hidden` y un píxel hacia arriba).
 */
export function ResumenDatos({
  datos, columnas = 2, className,
}: {
  datos: readonly (RenglonDeFicha & {
    /** Ocupa la fila entera. */
    ancho?: boolean;
    /** El número que manda en la ventana (el total): serif y más grande. Uno por resumen. */
    destacado?: boolean;
  })[];
  columnas?: keyof typeof COLUMNAS;
  className?: string;
}) {
  return (
    <dl className={cx("grid grid-cols-2 gap-x-6 overflow-hidden text-sm", COLUMNAS[columnas], className)}>
      {datos.map((d) => (
        <div key={d.rotulo} className={cx("-mt-px min-w-0 border-t border-sand py-2", d.ancho && "col-span-full")}>
          <dt className="text-xs text-taupe">{d.rotulo}</dt>
          <dd className={cx("tabular-nums text-tinta [overflow-wrap:anywhere]", d.destacado ? "font-serif text-xl" : "font-semibold")}>
            <Valor d={d} />
            {d.enRevision && <Insignia variante="informativo" tamano="sm" className="ml-2">En revisión</Insignia>}
            {d.nota && <span className="block font-sans text-xs font-normal text-taupe">{d.nota}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
