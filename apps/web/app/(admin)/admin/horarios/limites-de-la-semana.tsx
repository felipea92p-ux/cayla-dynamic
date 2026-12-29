"use client";

// Los turnos de la semana puestos encima de un límite aprobado (0656). Lo abre «Para atender». Solo dibuja: qué choca lo dice
// lib/admin/limites-en-turnos.ts. El motivo no sale aquí: está en Disponibilidad, donde lo ve quien aprueba.

import { Boton } from "@/components/ui/boton";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";

export function LimitesDeLaSemana({ filas }: { filas: { clave: string; nombre: string; cuando: string; limite: string; alAbrir?: () => void }[] }) {
  return (
    <TarjetaInfo className="overflow-hidden p-0 sm:p-0">
      <section aria-label="Turnos encima de un límite">
        <p className="px-4 pb-1 pt-3 text-sm font-medium">Turnos encima de un límite aprobado</p>
        <ul className="divide-y divide-sand">
          {filas.map((f) => (
            <li key={f.clave} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-2 text-sm">
              <span className="min-w-0"><span className="font-medium">{f.nombre}</span><span className="block text-taupe">{f.cuando}: {f.limite}</span></span>
              {f.alAbrir && <Boton variante="secundario" tamano="sm" onClick={f.alAbrir}>Abrir el día</Boton>}
            </li>
          ))}
        </ul>
      </section>
    </TarjetaInfo>
  );
}
