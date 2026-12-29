"use client";

// CambiosSinGuardar — lo que se cambió en la semana y todavía no es de nadie más (ADR 0010, 2026-12-29).

import { Boton } from "@/components/ui/boton";

export function CambiosSinGuardar({ cuantos, personas, alDescartar }: {
  cuantos: number;
  personas: number;
  alDescartar: () => void;
}) {
  return (
    <div role="region" aria-label="Cambios sin guardar" className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p role="status" className="min-w-0 flex-1 text-sm">
        <strong className="font-medium">{cuantos === 1 ? "1 cambio" : `${cuantos} cambios`}</strong> de {personas === 1 ? "una persona" : `${personas} personas`}, sin guardar
      </p>
      <Boton onClick={alDescartar}>Descartar</Boton>
    </div>
  );
}
