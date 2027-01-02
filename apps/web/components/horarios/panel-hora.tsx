"use client";

// Quiénes están en la hora elegida (ADR 0010): los puntos dicen si alcanza, los círculos quiénes son.

import { Moon, Package } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { Insignia } from "@/components/ui/insignia";
import type { CeldaConNombres } from "@/lib/admin/semana-con-nombres";
import { cuentaEnPalabras, estadoEnPalabras, genteDeLaHora, horaCorta, notaDeLaHora, puntos, type DiaVista, type Punto } from "@/lib/admin/vista-horarios";
import { tipoDeTurno } from "@/lib/turno-color";
import { NOMBRE_DE_QUIEN_SE_SUMA } from "@/lib/admin/quienes-se-suman";
import { Circulo, Grande, IconoDeQuienSeSuma, SelloDeAlmuerzo } from "./piezas";

const PUNTO: Record<Punto, string> = {
  en_piso: "bg-turno-tarde",
  de_mas: "bg-de-mas",
  falta: "border-2 border-rojo",
};

function Renglon({ icono, nombre, children }: { icono: ReactNode; nombre: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 border-t border-sand pt-3 text-sm text-taupe">
      <span className="mt-0.5 shrink-0">{icono}</span>
      <span><span className="font-medium text-tinta">{nombre}:</span> {children}</span>
    </div>
  );
}

export function PanelHora({ dia, celda, ahora, descansan, alTocarPersona }: {
  dia: DiaVista;
  celda: CeldaConNombres;
  /** Es la hora de ahora mismo. */
  ahora: boolean;
  /** Quienes no vienen ese día. */
  descansan: { id: string; nombre: string }[];
  alTocarPersona: (id: string) => void;
}) {
  const { piso, almuerzo, almacen } = genteDeLaHora(celda);
  const falta = celda.meta > 0 && celda.enPiso < celda.meta, estado = estadoEnPalabras(celda);
  const turnoDe = (id: string) => { const t = dia.turnos.find((x) => x.id === id); return t ? tipoDeTurno(t.entrada, t.salida) : undefined; };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm text-taupe">{ahora ? "Ahora, " : ""}{ahora ? dia.largo.toLowerCase() : dia.largo} {dia.num}</p>
          <p className="flex items-baseline gap-2"><Grande tam="hora">{horaCorta(celda.desde)}</Grande><span className="text-sm text-taupe">a {horaCorta(celda.hasta)}</span></p>
        </div>
        {celda.sinLider && <Insignia variante="alerta">Sin líder</Insignia>}
      </div>
      <div>
        <div className="flex items-center justify-between gap-3">
          <span aria-hidden className="flex flex-wrap gap-1">
            {puntos(celda.enPiso, celda.meta).map((x, i) => <span key={i} className={cx("h-3.5 w-3.5 rounded-full", PUNTO[x])} />)}
          </span>
          {estado && <strong className={cx("inline-block whitespace-nowrap text-sm tabular-nums first-letter:uppercase", falta && "text-rojo-profundo")}>{estado}</strong>}
        </div>
        <p className="mt-1.5 text-sm tabular-nums">{cuentaEnPalabras(celda)}</p>
        {/* Diez círculos y «8 en piso» parece un error si no se dice por qué. */}
        {piso.filter((g) => g.cuenta).length > celda.enPiso && <p className="mt-0.5 text-xs text-taupe">No todas están la hora completa: se cuenta el rato con menos gente.</p>}
      </div>
      {piso.length > 0 && (
        <ul className="grid grid-cols-4 gap-x-1 gap-y-3.5">
          {piso.map((g) => {
            const nota = notaDeLaHora(g, celda.desde);
            return (
              <li key={g.id} className="min-w-0">
                <button type="button" onClick={() => alTocarPersona(g.id)} title={g.aparte ? `${g.nombre}, ${g.aparte}: no suma a la meta` : `Ver la semana de ${g.nombre}`}
                  className="flex w-full flex-col items-center gap-1.5 text-center text-xs leading-tight hover:underline">
                  <Circulo grande nombre={g.nombre} turno={turnoDe(g.id)} lider={g.lider} aparte={Boolean(g.aparte)} />
                  <span className="w-full truncate">{g.nombre}</span>
                  {g.lider && <span className="text-[11px] font-medium">Líder</span>}
                  {g.seSuma && <span title={NOMBRE_DE_QUIEN_SE_SUMA[g.seSuma]}><IconoDeQuienSeSuma quien={g.seSuma} className="h-3.5 w-3.5 text-pizarra" /></span>}
                  {nota && <span className="w-full text-center text-[11px] font-medium tabular-nums text-pizarra">{nota}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {almuerzo.length > 0 && <Renglon icono={<SelloDeAlmuerzo tam="chico" />} nombre="Almorzando">{almuerzo.map((g) => g.nombre).join(", ")}</Renglon>}
      {almacen.length > 0 && <Renglon icono={<Package aria-hidden className="h-4 w-4" />} nombre="En almacén">{almacen.map((g) => g.nombre).join(", ")}</Renglon>}
      {descansan.length > 0 && <Renglon icono={<Moon aria-hidden className="h-4 w-4" />} nombre="Descansan">{descansan.map((p) => p.nombre).join(", ")}</Renglon>}
    </div>
  );
}
