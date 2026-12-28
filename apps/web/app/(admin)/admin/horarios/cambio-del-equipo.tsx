"use client";

// Quién entra, quién sale y de quién falta decidir, en Horarios · Semana (0651). Lo abre la pastilla de «Para atender».
// Solo dibuja: las fechas las dice la base y las frases, lib/admin/ventanas-horario.ts.

import Link from "next/link";
import { Boton } from "@/components/ui/boton";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";

export interface FilaDelCambio {
  id: string;
  nombre: string;
  frase: string;
  /** Solo si DO tiene algo que decidir de esa persona. */
  alDecidir?: () => void;
}

export function CambioDelEquipoDetalle({ grupos, conContratos }: {
  grupos: { titulo: string; filas: FilaDelCambio[] }[];
  /** Cada fila lleva a su contrato: solo DO entra a Contratos. */
  conContratos: boolean;
}) {
  return (
    <TarjetaInfo className="overflow-hidden p-0 sm:p-0">
      {grupos.filter((g) => g.filas.length > 0).map((g) => (
        <section key={g.titulo} aria-label={g.titulo} className="border-b border-sand last:border-b-0">
          <p className="px-4 pb-1 pt-3 text-sm font-medium">{g.titulo}</p>
          <ul className="divide-y divide-sand">
            {g.filas.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-2 text-sm">
                <span className="min-w-0"><span className="font-medium">{f.nombre}</span><span className="block text-taupe">{f.frase}</span></span>
                <span className="flex flex-wrap items-center gap-3">
                  {conContratos && <Link href={`/admin/contratos?persona=${f.id}`} className="underline underline-offset-4">Su contrato</Link>}
                  {f.alDecidir && <Boton variante="secundario" tamano="sm" onClick={f.alDecidir}>Hasta cuándo se queda</Boton>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </TarjetaInfo>
  );
}
