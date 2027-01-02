"use client";

// «Sumar 3 por honorarios y 1 en preselección» (2026-12-29). Normalmente no se ven o no cuentan en Horarios; al tocarlo salen con su
// turno y el mapa las cuenta, para responder «¿alcanza con ellas?». Encendido dice que se está sumando: el mapa no puede verse igual
// que siempre mientras cuenta a quien no cuenta.

import { UserRoundPlus, X } from "lucide-react";
import { Filtro } from "@/components/ui/filtro";
import { Pista } from "@/components/ui/pista";

export function SumarOcultas({ quienes, sumando, alCambiar }: {
  /** «3 por honorarios y 1 en preselección». Vacío = no hay a quién sumar, y el botón no sale. */
  quienes: string;
  sumando: boolean;
  alCambiar: (sumar: boolean) => void;
}) {
  if (!quienes) return null;
  return (
    <span className="inline-flex items-center">
      <Filtro tamano="sm" activo={sumando} onClick={() => alCambiar(!sumando)} className="inline-flex items-center gap-1.5 max-md:min-h-11">
        {sumando ? <X aria-hidden className="h-3.5 w-3.5" /> : <UserRoundPlus aria-hidden className="h-3.5 w-3.5" />}
        {sumando ? "Sumando" : "Sumar"} {quienes}
      </Filtro>
      <Pista sobre="sumarlas">Las muestra y las cuenta en el mapa, para ver si alcanza con ellas. No cambia su contrato ni su pago. Al quitarlo, vuelve a contar solo al equipo.</Pista>
    </span>
  );
}
