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
// Va adentro de una placa (<TarjetaInfo>) o de un cajón: no trae caja propia. Retail tiene la otra forma de lo mismo, el nombre arriba y el
// valor abajo en columnas (`ParDato`), para cuando los datos son pocos y van en una fila.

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
  /** `null` o vacío = no está registrado: se dibuja «Falta». */
  valor: ReactNode;
  /** Hay un cambio pedido que todavía no se resuelve. */
  enRevision?: boolean;
}

export function FichaDatos({ datos, className }: { datos: readonly RenglonDeFicha[]; className?: string }) {
  return (
    <dl className={cx("text-sm", className)}>
      {datos.map((d) => {
        const falta = d.valor === null || d.valor === undefined || d.valor === "";
        return (
          <div key={d.rotulo} className="flex items-baseline justify-between gap-4 border-t border-sand py-2.5 first:border-t-0 last:pb-0">
            {/* El que cede el ancho es el valor (una dirección): el nombre mide lo que mide, hasta poco más de la mitad. */}
            <dt className="max-w-[58%] shrink-0 text-taupe">{d.rotulo}</dt>
            <dd className="flex min-w-0 flex-wrap items-baseline justify-end gap-x-2 gap-y-1 text-right font-medium text-tinta [overflow-wrap:anywhere]">
              {!falta && <span className="min-w-0">{d.valor}</span>}
              {falta && !d.enRevision && <Falta />}
              {d.enRevision && <Insignia variante="informativo" tamano="sm">En revisión</Insignia>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
