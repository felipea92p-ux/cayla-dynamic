"use client";

// ============================================================================
// EditorSemana — la semana por persona se edita como una hoja de cálculo (ADR 0010, 2026-12-29)
// ============================================================================
// La tabla de turnos y, pegada abajo, la franja con lo que se puede hacer con lo elegido: escribir una hora, tocar uno de los
// turnos que ya se usan esa semana, dar descanso o abrir el día para lo demás (almuerzo, almacén, dejarlo fijo).
//
// Aquí vive lo elegido, y no en la página: arrastrar vuelve a dibujar la tabla y no toda la semana. Lo que se cambia sí vive en la
// página, porque el mapa y las horas se cuentan con eso puesto.
//
// La franja sale abajo y pegada: nada de lo que ya se ve se corre de sitio al elegir (lo que costó la primera prueba del ADR 0011).
// ============================================================================

import { X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Boton } from "@/components/ui/boton";
import { BotonIcono } from "@/components/ui/boton-icono";
import { Campo } from "@/components/ui/campo";
import { cx } from "@/components/ui/cx";
import { claveDe, leerHoras, partesDe, type Pedido } from "@/lib/admin/edicion-semana";
import type { Turno } from "@/lib/admin/sugerencia-turnos";
import { horaCorta } from "@/lib/admin/vista-horarios";
import { CLASE_DEL_TURNO, tipoDeTurno, type TipoDeTurno } from "@/lib/turno-color";
import { TablaSemana, type DiaDeLaTabla, type FilaSemana } from "./tabla-semana";

/** La franja de abajo: la misma caja que «Cambios sin guardar» en Roles. */
export const FRANJA = "sticky bottom-4 z-20 mt-4 flex w-full flex-col gap-3 rounded-superficie border border-taupe/35 bg-papel px-4 py-3";

const cuenta = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function EditorSemana({ dias, filas, tipo, alTocarPersona, alAbrir, seEdita, usados, alCambiar, pie }: {
  dias: DiaDeLaTabla[];
  filas: FilaSemana[];
  tipo: TipoDeTurno | null;
  alTocarPersona: (personaId: string) => void;
  /** La ventana de un día. */
  alAbrir: (personaId: string, iso: string) => void;
  seEdita: (personaId: string, iso: string) => boolean;
  /** Los turnos que más se repiten esta semana. */
  usados: Turno[];
  /** Cambia esos días, sin guardar. Devuelve lo que conviene decir y no se ve en la tabla, o "". */
  alCambiar: (pedidos: Pedido[]) => string;
  /** Lo que está por guardar, si hay. */
  pie: ReactNode;
}) {
  const [elegidas, setElegidas] = useState<ReadonlySet<string>>(new Set());
  const [texto, setTexto] = useState("");
  const [mal, setMal] = useState(false);
  const [dicho, setDicho] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const tabla = useRef<HTMLDivElement>(null);

  // Lo elegido que ya no está a la vista —se filtró, se cambió de semana, el día llegó— no cuenta: nadie cambia lo que no ve.
  const alaVista = new Set(filas.flatMap((f) => dias.flatMap((d, i) => (f.casillas[i].tipo !== "fuera" && seEdita(f.id, d.iso) ? [claveDe(f.id, d.iso)] : []))));
  const vigentes = new Set([...elegidas].filter((k) => alaVista.has(k)));
  const personas = new Set([...vigentes].map((k) => partesDe(k).personaId)).size;
  const elegir = (claves: ReadonlySet<string>) => { setElegidas(claves); setDicho(""); setMal(false); };
  const volverALaTabla = () => tabla.current?.querySelector<HTMLElement>('[data-casilla][tabindex="0"]')?.focus();

  const poner = (turno: Turno | null) => setDicho(alCambiar([...vigentes].map((k) => ({ ...partesDe(k), turno }))));
  function ponerLoEscrito() {
    const horas = leerHoras(texto);
    if (horas === undefined) { setMal(true); campo.current?.focus(); return; }
    poner(horas);
    setTexto("");
    volverALaTabla();
  }

  const una = vigentes.size === 1 ? partesDe([...vigentes][0]) : null;
  return (
    <section ref={tabla} aria-label="Turnos de la semana, por persona">
      <TablaSemana
        dias={dias} filas={filas} tipo={tipo} alTocarPersona={alTocarPersona} alTocarCasilla={alAbrir}
        edicion={{
          elegidas: vigentes, alElegir: elegir, seEdita, alBorrar: () => { if (vigentes.size) poner(null); },
          alEscribir: (tecla) => { if (!vigentes.size) return; setTexto(tecla); setMal(false); campo.current?.focus(); },
        }}
      />
      {(vigentes.size > 0 || pie) && (
        <div className={FRANJA}>
          {vigentes.size > 0 && (
            <div role="group" aria-label="Cambiar lo elegido" className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <p className="min-w-36 text-sm"><strong className="font-medium">{cuenta(vigentes.size, "casilla", "casillas")}</strong>, {cuenta(personas, "persona", "personas")}</p>
              <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); ponerLoEscrito(); }}>
                <div className="w-36">
                  <Campo ref={campo} tamano="sm" value={texto} aria-label="Horas para lo elegido" placeholder="14:00-20:45" autoComplete="off" aria-invalid={mal} aria-describedby="horarios-dicho"
                    onChange={(e) => { setTexto(e.target.value); setMal(false); }}
                    onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setTexto(""); setMal(false); volverALaTabla(); } }} />
                </div>
                <Boton type="submit" tamano="sm" disabled={!texto.trim()}>Poner</Boton>
              </form>
              <div className="flex flex-wrap items-center gap-1.5">
                {usados.map((t) => {
                  const e = t.entrada / 60, s = t.salida / 60;
                  return (
                    <Boton key={`${t.entrada}-${t.salida}`} tamano="sm" className="inline-flex items-center gap-1.5 tabular-nums" onClick={() => poner(t)}>
                      <span aria-hidden className={cx("h-3 w-3 rounded-[4px]", CLASE_DEL_TURNO[tipoDeTurno(e, s)])} />{horaCorta(e)}–{horaCorta(s)}
                    </Boton>
                  );
                })}
                <Boton tamano="sm" onClick={() => poner(null)}>Descanso</Boton>
              </div>
              {una && <Boton variante="enlace" className="text-xs" onClick={() => alAbrir(una.personaId, una.fecha)}>Abrir el día</Boton>}
              <BotonIcono etiqueta="Soltar lo elegido" icono={<X aria-hidden />} className="ml-auto" onClick={() => elegir(new Set())} />
            </div>
          )}
          <p id="horarios-dicho" role="status" className={cx("text-[13px]", mal ? "text-rojo-profundo" : "text-taupe", !mal && !dicho && "sr-only")}>
            {mal ? "No se entiende esa hora. Escríbela así: 14:00-20:45, o «descanso»." : dicho}
          </p>
          {pie}
        </div>
      )}
    </section>
  );
}
