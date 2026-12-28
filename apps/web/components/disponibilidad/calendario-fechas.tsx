"use client";

// Las fechas que no son como las demás: un examen, una cita, un viaje (2026-12-27).
//
// Cada fecha muestra lo que ya dice la semana, así se ve qué cambia. Una fecha solo AGREGA límites: la base une lo semanal con lo de la
// fecha (fn_disponibilidad_vigente) y no hay cómo decir «este martes sí puedo». Por eso lo que viene de la semana sale fijo y se explica,
// en vez de dejar marcar algo que no tendría efecto.
//
// Se puede tocar desde HOY aunque lo que se envía empiece después: a fin de mes la pantalla propone el día 1 del siguiente, y quien venía a
// avisar de un examen para pasado mañana no encontraba la fecha ni sabía por qué. Ahora la toca y ahí mismo se le explica y se resuelve.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { nombreDelMesLimaTitulo, sumarMeses } from "@cayla-dynamic/shared";
import { Boton } from "@/components/ui/boton";
import { BotonIcono } from "@/components/ui/boton-icono";
import { cx } from "@/components/ui/cx";
import {
  NOMBRE_DIA, PLURAL_DIA, conFecha, diaDeFecha, diaEnPalabras, diaMes, diaSemanaDe, juntar, resumenEnPalabras, semanaVacia, tramosDe,
  type EstadoBloque, type Excepcion, type Rango, type SemanaTipo,
} from "@/lib/disponibilidad";
import { BarraDelDia, CapasDelDia, type Quien } from "./barra-del-dia";

export function CalendarioFechas({ semana, excepciones, hoy, desde, hasta, rango, pincel, quien, pinceles, alCambiar, alEmpezarHoy }: {
  semana: SemanaTipo; excepciones: Excepcion[]; hoy: string; desde: string; hasta: string | null; rango: Rango; pincel: EstadoBloque; quien: Quien;
  /** El selector de qué se marca: se repite dentro de la fecha, que es donde se usa. */
  pinceles: ReactNode;
  alCambiar: (xs: Excepcion[], fecha: string) => void;
  alEmpezarHoy: () => void;
}) {
  const raiz = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // Mientras no lo muevan, abre en el mes en que empieza a regir.
  const [mesElegido, setMesElegido] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const esteMes = `${hoy.slice(0, 7)}-01`;
  const mes = mesElegido ?? `${desde.slice(0, 7)}-01`;
  const [y, m] = mes.split("-").map(Number);
  const dias = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const huecos = (diaSemanaDe(mes) + 6) % 7;
  const cerrada = (f: string) => f < hoy || (hasta !== null && f > hasta);
  const abre = abierta && !cerrada(abierta) ? abierta : null;
  const deSemana = abre ? semana[diaSemanaDe(abre)] : null;
  const fechas = [...new Set(excepciones.map((x) => x.fecha))];
  const tu = quien === "tu";
  const irA = (n: number) => { setMesElegido(sumarMeses(mes, n)); setAbierta(null); };

  // Al abrir una fecha, el teclado y la voz van a ella: del día al panel había hasta 26 botones en medio.
  useEffect(() => {
    if (!abierta) return;
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest" });
  }, [abierta]);

  return (
    <div ref={raiz} tabIndex={-1} className="flex flex-col gap-3 outline-none">
      <div>
        <div className="flex items-center justify-between pb-1">
          <BotonIcono etiqueta="Mes anterior" icono={<ChevronLeft aria-hidden />} tamano="lg" disabled={mes <= esteMes} className="disabled:opacity-30" onClick={() => irA(-1)} />
          <span aria-live="polite" className="text-sm font-medium">{nombreDelMesLimaTitulo(mes)} {y}</span>
          <BotonIcono etiqueta="Mes siguiente" icono={<ChevronRight aria-hidden />} tamano="lg" disabled={mes >= sumarMeses(esteMes, 12)} className="disabled:opacity-30" onClick={() => irA(1)} />
        </div>
        <div className="grid grid-cols-7 gap-1">
          {["L", "M", "M", "J", "V", "S", "D"].map((l, i) => <span key={i} aria-hidden className="text-center text-xs text-taupe">{l}</span>)}
          {Array.from({ length: dias }, (_, i) => {
            const fecha = `${mes.slice(0, 8)}${String(i + 1).padStart(2, "0")}`;
            const propias = excepciones.some((x) => x.fecha === fecha);
            // Antes de que empiece a regir, su semana nueva todavía no vale: solo se ve lo de la fecha.
            const rige = fecha >= desde;
            const vale = rige ? juntar(diaDeFecha(excepciones, fecha), semana[diaSemanaDe(fecha)]) : diaDeFecha(excepciones, fecha);
            return (
              <button key={fecha} type="button" disabled={cerrada(fecha)} aria-expanded={abre === fecha}
                aria-label={`${NOMBRE_DIA[diaSemanaDe(fecha)]} ${diaMes(fecha)}${propias ? ", distinta" : ""}${tramosDe(vale).length ? `: ${diaEnPalabras(vale, quien)}` : ""}`}
                onClick={() => setAbierta((a) => (a === fecha ? null : fecha))} style={i === 0 ? { gridColumnStart: huecos + 1 } : undefined}
                className={cx("flex min-h-11 flex-col items-center justify-center gap-1 rounded-control border-2 text-sm tabular-nums disabled:opacity-30",
                  abre === fecha ? "border-tinta" : propias ? "border-taupe font-semibold" : "border-transparent hover:border-sand")}>
                {i + 1}
                <span aria-hidden className={cx("relative h-1.5 w-4/5 overflow-hidden rounded-full", !rige && !propias && "opacity-30")}>
                  <CapasDelDia dia={vale} rango={rango} />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {abre && deSemana && (
        <div ref={panel} tabIndex={-1} role="group" aria-label={`${NOMBRE_DIA[diaSemanaDe(abre)]} ${diaMes(abre)}`} className="flex flex-col gap-2 rounded-control bg-hueso p-3 text-sm outline-none">
          {abre < desde ? (
            <>
              <p>
                {tu ? `Lo que envías empieza a regir el ${diaMes(desde)}. Para avisar del ${diaMes(abre)} tiene que empezar hoy, y tu semana normal también empezaría hoy.`
                  : `Lo que registras empieza a regir el ${diaMes(desde)}. Para marcar el ${diaMes(abre)} tiene que empezar hoy, y su semana normal también empezaría hoy.`}
              </p>
              <Boton className="min-h-11 self-start" onClick={() => { setMesElegido(mes); alEmpezarHoy(); }}>Empezar hoy</Boton>
            </>
          ) : (
            <>
              {tramosDe(deSemana).length > 0 && (
                <p>
                  {tu ? `Lo que marcaste para los ${PLURAL_DIA[diaSemanaDe(abre)]} también vale ese día. Si el ${diaMes(abre)} sí puedes, escríbelo en «Tu mensaje», en el paso 3.`
                    : `Lo marcado para los ${PLURAL_DIA[diaSemanaDe(abre)]} también vale ese día. Si el ${diaMes(abre)} sí puede, escríbelo en «Mensaje», en el paso 3.`}
                </p>
              )}
              {deSemana.modo !== "no_puede" && (
                <>
                  {pinceles}
                  <BarraDelDia key={abre} nombre={diaMes(abre)} corto={diaMes(abre)} dia={diaDeFecha(excepciones, abre)} fijo={deSemana} rango={rango} pincel={pincel} quien={quien}
                    alCambiar={(d) => alCambiar(conFecha(excepciones, abre, d), abre)} />
                </>
              )}
            </>
          )}
        </div>
      )}

      {fechas.length > 0 && (
        <ul aria-label="Fechas distintas" className="flex flex-col gap-1 text-sm">
          {fechas.map((f) => (
            <li key={f} className="flex items-center justify-between gap-2 rounded-control bg-hueso py-1 pl-3 pr-1">
              <span className={cx((f < desde || cerrada(f)) && "text-taupe")}>
                {/* La misma frase del resumen, sin el «Además:» con que empieza allá. */}
                {resumenEnPalabras(semanaVacia(), excepciones.filter((x) => x.fecha === f), quien)[0].replace(/^Además: e/, "E")}
                {f < desde ? ` No se envía: es antes del ${diaMes(desde)}, cuando empieza a regir.` : cerrada(f) && " No se envía: es después de la fecha de fin."}
                {f < desde && <Boton variante="enlace" className="ml-2 text-sm" onClick={alEmpezarHoy}>Empezar hoy</Boton>}
              </span>
              <BotonIcono etiqueta={`Quitar el ${diaMes(f)}`} icono={<X aria-hidden />} tamano="lg"
                onClick={() => { alCambiar(excepciones.filter((x) => x.fecha !== f), f); raiz.current?.focus({ preventScroll: true }); }} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
