"use client";

// Las fechas que no son como las demás: un examen, una cita, un viaje (2026-12-27).
//
// Cada fecha muestra lo que ya dice la semana, así se ve qué cambia. Una fecha solo AGREGA límites: la base une lo semanal con lo de la
// fecha (fn_disponibilidad_vigente) y no hay cómo decir «este martes sí puedo». Por eso lo que viene de la semana sale fijo y se explica,
// en vez de dejar marcar algo que no tendría efecto.

import { useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { nombreDelMesLimaTitulo } from "@cayla-dynamic/shared";
import { cx } from "@/components/ui/cx";
import {
  NOMBRE_DIA, PLURAL_DIA, conFecha, diaDeFecha, diaMes, diaSemanaDe, primeroDelMesSiguiente, resumenEnPalabras, semanaVacia,
  type EstadoBloque, type Excepcion, type Rango, type SemanaTipo,
} from "@/lib/disponibilidad";
import { BarraDelDia, CapasDelDia, type Quien } from "./barra-del-dia";

export function CalendarioFechas({ semana, excepciones, desde, hasta, rango, pincel, quien, alCambiar }: {
  semana: SemanaTipo; excepciones: Excepcion[]; desde: string; hasta: string | null; rango: Rango; pincel: EstadoBloque; quien: Quien;
  alCambiar: (xs: Excepcion[]) => void;
}) {
  // El mes se guarda como desplazamiento desde el que empieza a regir: si cambia «desde cuándo», el calendario lo sigue.
  const [paso, setPaso] = useState(0);
  const [abierta, setAbierta] = useState<string | null>(null);
  let mes = `${desde.slice(0, 7)}-01`;
  for (let i = 0; i < paso; i++) mes = primeroDelMesSiguiente(mes);
  const [y, m] = mes.split("-").map(Number);
  const dias = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const huecos = (diaSemanaDe(mes) + 6) % 7;
  const fuera = (f: string) => f < desde || (hasta !== null && f > hasta);
  const abre = abierta && !fuera(abierta) ? abierta : null;
  const semanal = abre ? semana[diaSemanaDe(abre)] : null;
  const fechas = [...new Set(excepciones.map((x) => x.fecha))];
  const flecha = "grid h-11 w-11 place-items-center rounded-control text-tinta hover:bg-hueso disabled:opacity-30";

  return (
    <div className="flex flex-col gap-3">
      <div>
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Mes anterior" disabled={paso === 0} onClick={() => { setPaso((p) => p - 1); setAbierta(null); }} className={flecha}>
            <ChevronLeft aria-hidden className="h-5 w-5" />
          </button>
          <span aria-live="polite" className="text-sm font-medium">{nombreDelMesLimaTitulo(mes)} {y}</span>
          <button type="button" aria-label="Mes siguiente" disabled={paso >= 11} onClick={() => { setPaso((p) => p + 1); setAbierta(null); }} className={flecha}>
            <ChevronRight aria-hidden className="h-5 w-5" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {["L", "M", "M", "J", "V", "S", "D"].map((l, i) => <span key={i} aria-hidden className="text-center text-xs text-taupe">{l}</span>)}
          {Array.from({ length: dias }, (_, i) => {
            const fecha = `${mes.slice(0, 8)}${String(i + 1).padStart(2, "0")}`;
            const propias = excepciones.filter((x) => x.fecha === fecha);
            return (
              <button key={fecha} type="button" disabled={fuera(fecha)} aria-expanded={abre === fecha}
                aria-label={`${NOMBRE_DIA[diaSemanaDe(fecha)]} ${diaMes(fecha)}${propias.length ? ", distinta" : ""}`}
                onClick={() => setAbierta((a) => (a === fecha ? null : fecha))} style={i === 0 ? { gridColumnStart: huecos + 1 } : undefined}
                className={cx("flex min-h-11 flex-col items-center justify-center gap-1 rounded-control border-2 text-sm tabular-nums disabled:opacity-30",
                  abre === fecha ? "border-tinta" : propias.length ? "border-taupe font-semibold" : "border-transparent hover:border-sand")}>
                {i + 1}
                <span aria-hidden className="relative h-1.5 w-4/5 overflow-hidden rounded-full">
                  <CapasDelDia dia={diaDeFecha(excepciones, fecha)} fijo={semana[diaSemanaDe(fecha)]} rango={rango} />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {abre && semanal && (
        <div className="rounded-control bg-hueso p-2">
          {semanal.modo === "no_puede" ? (
            <p className="p-1 text-sm">
              {quien === "tu" ? `Los ${PLURAL_DIA[diaSemanaDe(abre)]} ya marcaste que no puedes. Si el ${diaMes(abre)} sí puedes, escríbelo en tu mensaje.`
                : `Ese día de la semana ya está marcado como «No puede». Si el ${diaMes(abre)} sí puede, escríbelo en el mensaje.`}
            </p>
          ) : (
            <BarraDelDia key={abre} nombre={diaMes(abre)} corto={diaMes(abre)} dia={diaDeFecha(excepciones, abre)} fijo={semanal} rango={rango} pincel={pincel} quien={quien}
              alCambiar={(d) => alCambiar(conFecha(excepciones, abre, d))} />
          )}
        </div>
      )}

      {fechas.length > 0 && (
        <ul aria-label="Fechas distintas" className="flex flex-col gap-1 text-sm">
          {fechas.map((f) => (
            <li key={f} className="flex items-center justify-between gap-2 rounded-control bg-hueso pl-3">
              <span className={cx(fuera(f) && "text-taupe")}>
                {/* La misma frase del resumen, sin el «Además:» con que empieza allá. */}
                {resumenEnPalabras(semanaVacia(), excepciones.filter((x) => x.fecha === f), quien)[0].replace(/^Además: e/, "E")}
                {fuera(f) && " Queda fuera de las fechas en que rige: no se envía."}
              </span>
              <button type="button" aria-label={`Quitar el ${diaMes(f)}`} onClick={() => alCambiar(excepciones.filter((x) => x.fecha !== f))}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-control text-taupe hover:text-tinta"><X aria-hidden className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
