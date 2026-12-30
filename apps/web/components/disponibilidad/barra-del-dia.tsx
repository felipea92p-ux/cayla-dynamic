"use client";

// Un día de la disponibilidad, dibujado como una barra de la hora en que abre a la hora en que cierra (2026-12-27).
//
// QUÉ PROMETE
//   Un toque marca media jornada; tocar el nombre, el día entero; deslizar el dedo, unas horas exactas. Volver a tocar lo quita.
//   Todo lo que se puede hacer deslizando se puede hacer también con «Horas exactas» (el reloj), con teclado o lector de pantalla.
//
// POR QUÉ LAS HORAS VAN DE LADO: con los días en columnas (como un calendario), pintar horas es deslizar hacia abajo, que en el
//   teléfono es el mismo gesto de bajar por la página. De lado no chocan: `touch-action: pan-y` le deja al navegador solo el vertical.
//
// Se marca una sola cosa, «No puedo» (2026-12-29): las preferencias se conversan. En blanco, sin límite; lleno, no puede: igual que lo ve su
// líder de equipo. El color nunca va solo: cada mitad lleva además su palabra.

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Ban, Clock, Copy, Plus, X } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { BotonIcono } from "@/components/ui/boton-icono";
import { CampoSelect } from "@/components/ui/campo";
import { Pista } from "@/components/ui/pista";
import { cx } from "@/components/ui/cx";
import { MOVIMIENTO_MINIMO } from "@/lib/hoja-gesto";
import {
  FIN_MANANA, INICIO_TARDE, aHora, aMinutos, ajustarTramo, deslizar, diaDeFilas, estadoDeFranja, estadoEntre, juntar, opcionesHora,
  rangoDeslizado, textoDeTramo, tocarDia, tocarFranja, tramosDe,
  type DiaTipo, type EstadoFranja, type Franja, type Rango, type Tramo,
} from "@/lib/disponibilidad";

export type Quien = "tu" | "ella";

/** Lo único que se marca. */
const NO_PUEDE = "no_puede";
const NO_PUEDO: Record<Quien, string> = { tu: "No puedo", ella: "No puede" };
export const FONDO_LIMITE = "bg-taupe/40";
export const FONDO_LIBRE = "bg-sand/60";
/** Donde se parten las dos mitades: entre las 14:00 en que empieza la tarde y las 14:30 en que ya no queda mañana. */
const MITAD = 14 * 60 + 15;
/** Lo que se mueve el dedo de lado antes de que deje de ser un toque. */
const UMBRAL = 8;
/** El iPhone manda el «click» de un deslizamiento unos milisegundos después de soltar: dentro de este rato no cuenta. */
const CLICK_TARDIO = 400;

/** Cómo se marca y qué significa. Detrás de la «ⓘ»: quien ya lo sabe no lo vuelve a leer. */
export function ComoSeMarca({ quien }: { quien: Quien }) {
  return (
    <Pista sobre="cómo se marca">
      Toca la mañana o la tarde; el nombre del día, para marcarlo entero; desliza de lado o toca el reloj, para horas exactas. Volver a tocar lo quita.
      <span className="mt-2 block">
        {quien === "tu" ? "Cuando lo aprueben, la propuesta de turnos no te pone ahí, y quien te ponga un turno encima ve un aviso."
          : "La propuesta de turnos no la pone ahí, y quien le ponga un turno encima ve un aviso."}
      </span>
    </Pista>
  );
}

/** Los colores de un día, para la barra y para el calendario. */
export function CapasDelDia({ dia, rango }: { dia: DiaTipo; rango: Rango }) {
  const pct = (m: number) => ((Math.min(rango.cierra, Math.max(rango.abre, m)) - rango.abre) / (rango.cierra - rango.abre)) * 100;
  const limites = tramosDe(dia).map((t) => ({ ini: aMinutos(t.desde), fin: aMinutos(t.hasta) }));
  return (
    <>
      <span aria-hidden className={cx("absolute inset-0", FONDO_LIBRE)} />
      {limites.map((t) => pct(t.fin) > pct(t.ini) && (
        <span key={t.ini} aria-hidden className={cx("absolute inset-y-0", FONDO_LIMITE)} style={{ left: `${pct(t.ini)}%`, width: `${pct(t.fin) - pct(t.ini)}%` }} />
      ))}
    </>
  );
}

export function BarraDelDia({ nombre, corto, dia, fijo, rango, quien, alCambiar, alCopiar }: {
  /** Para la voz: «lunes», «12 ene». */
  nombre: string;
  corto: ReactNode;
  dia: DiaTipo;
  /** Lo que ya rige ese día por su semana (solo en una fecha distinta): se ve, no se cambia desde aquí. */
  fijo?: DiaTipo;
  rango: Rango;
  quien: Quien;
  alCambiar: (d: DiaTipo) => void;
  alCopiar?: () => void;
}) {
  const barra = useRef<HTMLDivElement>(null);
  const gesto = useRef<{ x: number; y: number; id: number; desliza: boolean } | null>(null);
  const soltadoEn = useRef(-CLICK_TARDIO);
  const [vista, setVista] = useState<{ desde: number; hasta: number; borra: boolean } | null>(null);
  const [conHoras, setConHoras] = useState(false);
  /** Lo que se ve y se dice: en una fecha, lo suyo más lo que ya vale por la semana. */
  const visto = fijo ? juntar(dia, fijo) : dia;

  // Safari puede empezar a bajar la página a mitad de un deslizamiento de lado, y ahí se pierde lo marcado. React registra `onTouchMove` como
  // pasivo y no deja frenarlo: por eso va a mano.
  useEffect(() => {
    const el = barra.current;
    const frenar = (e: TouchEvent) => { if (gesto.current?.desliza && e.cancelable) e.preventDefault(); };
    el?.addEventListener("touchmove", frenar, { passive: false });
    return () => el?.removeEventListener("touchmove", frenar);
  }, []);

  const celdaEn = (x: number) => {
    const r = barra.current!.getBoundingClientRect();
    const celdas = (rango.cierra - rango.abre) / 30;
    return rango.abre + Math.min(celdas - 1, Math.max(0, Math.floor(((x - r.left) / r.width) * celdas))) * 30;
  };
  const rangoDe = (e: PointerEvent, inicio: number) => {
    const a = celdaEn(inicio);
    return { ...rangoDeslizado(a, celdaEn(e.clientX), rango), borra: estadoEntre(dia, a, a + 30) === NO_PUEDE };
  };
  const dejar = () => { gesto.current = null; setVista(null); };
  const alApoyar = (e: PointerEvent) => {
    soltadoEn.current = -CLICK_TARDIO;
    // Un segundo dedo es para agrandar la página, no para marcar.
    if (!e.isPrimary) return dejar();
    if (e.button === 0) gesto.current = { x: e.clientX, y: e.clientY, id: e.pointerId, desliza: false };
  };
  const alMover = (e: PointerEvent) => {
    const g = gesto.current;
    if (!g || g.id !== e.pointerId) return;
    // El ratón se soltó fuera de la barra: aquí no llegó el aviso.
    if (e.pointerType === "mouse" && e.buttons === 0) return dejar();
    if (!g.desliza) {
      const [dx, dy] = [Math.abs(e.clientX - g.x), Math.abs(e.clientY - g.y)];
      // Hacia abajo el dedo es de la página o de la hoja del teléfono, y ya no vuelve a ser de la barra (la misma regla de lib/hoja-gesto.ts).
      if (e.pointerType !== "mouse" && dy >= MOVIMIENTO_MINIMO && dy >= dx) return dejar();
      if (dx < UMBRAL) return;
      g.desliza = true;
      barra.current!.setPointerCapture(e.pointerId);
    }
    setVista(rangoDe(e, g.x));
  };
  const alSoltar = (e: PointerEvent) => {
    const g = gesto.current;
    if (!g || g.id !== e.pointerId) return;
    dejar();
    if (!g.desliza) return;
    soltadoEn.current = e.timeStamp;
    alCambiar(deslizar(dia, celdaEn(g.x), celdaEn(e.clientX), rangoDe(e, g.x).borra ? null : NO_PUEDE, rango));
  };

  const mitades = (["manana", "tarde"] as Franja[]).map((f) => ({
    f, estado: estadoDeFranja(visto, f, rango),
    // De la semana y no de esta fecha: desde aquí no se quita.
    deSemana: !!fijo && estadoDeFranja(fijo, f, rango) !== "puede" && estadoDeFranja(dia, f, rango) === "puede",
  }));
  const palabra = (e: EstadoFranja) => (e === "puede" ? "Sin límite" : e === "mixto" ? "Por horas" : NO_PUEDO[quien]);
  const entero = estadoEntre(visto, rango.abre, rango.cierra);
  const tramos = tramosDe(visto);
  const porSemana = `, por ${quien === "tu" ? "tu" : "su"} semana`;
  /**
   * Media jornada con horas sueltas dice cuáles, DENTRO de la barra: una línea debajo corría las filas y el toque siguiente caía en otro día.
   * Con más de un horario en la misma mitad no caben: dice «Por horas» y el dibujo y el resumen dicen cuáles.
   */
  const horasEn = (f: Franja): Tramo | null => {
    const [ini, fin] = f === "manana" ? [rango.abre, FIN_MANANA] : [INICIO_TARDE, rango.cierra];
    const aca = tramos.filter((t) => aMinutos(t.desde) < fin && aMinutos(t.hasta) > ini);
    return aca.length === 1 ? aca[0] : null;
  };
  const pct = (m: number) => ((Math.min(rango.cierra, Math.max(rango.abre, m)) - rango.abre) / (rango.cierra - rango.abre)) * 100;

  return (
    <div>
      <div className="grid grid-cols-[2.75rem_1fr_2.75rem] items-center gap-1">
        <button type="button" aria-label={`${nombre}, todo el día: ${palabra(entero)}`} title="Todo el día"
          onClick={() => alCambiar(tocarDia(dia, NO_PUEDE, rango))}
          className="min-h-11 rounded-control text-left text-sm font-medium first-letter:uppercase hover:bg-hueso @2xl:min-h-10">{corto}</button>

        <div ref={barra} className="relative h-11 touch-pan-y touch-pinch-zoom select-none @2xl:h-10"
          onPointerDown={alApoyar} onPointerMove={alMover} onPointerUp={alSoltar}
          onPointerCancel={(e) => { if (gesto.current?.id === e.pointerId) dejar(); }}>
          <div className="absolute inset-0 overflow-hidden rounded-control"><CapasDelDia dia={visto} rango={rango} /></div>
          <span aria-hidden className="absolute inset-y-0 w-px bg-papel" style={{ left: `${pct(MITAD)}%` }} />
          {/* En fila y no con posición absoluta cada uno: el vidrio pone `position: relative` a los botones y los desarmaba. */}
          <div className="absolute inset-0 flex">
          {mitades.map(({ f, estado, deSemana }) => {
            const suelto = estado === "mixto" ? horasEn(f) : null;
            return (
              <button key={f} type="button"
                aria-label={`${nombre} en la ${f === "manana" ? "mañana" : "tarde"}: ${suelto ? `${NO_PUEDO[quien]} ${textoDeTramo(suelto.desde, suelto.hasta)}` : palabra(estado)}${deSemana ? porSemana : ""}`}
                onClick={(e) => { if (e.detail === 0 || e.timeStamp - soltadoEn.current > CLICK_TARDIO) alCambiar(tocarFranja(dia, f, NO_PUEDE, rango)); }}
                style={{ width: `${f === "manana" ? pct(MITAD) : 100 - pct(MITAD)}%` }}
                className={cx("flex h-full items-center justify-center gap-1 rounded-md px-1 text-xs leading-tight text-tinta", estado === "puede" ? "font-normal" : "font-semibold")}>
                {(suelto || estado === NO_PUEDE) && <Ban aria-hidden className="h-3.5 w-3.5 shrink-0" />}
                <span className="text-center tabular-nums">
                  {suelto ? textoDeTramo(suelto.desde, suelto.hasta).replace(/^de (\S+) a (\S+)$/, "$1–$2")
                    : estado === "puede" ? (f === "manana" ? "Mañana" : "Tarde") : palabra(estado)}
                </span>
              </button>
            );
          })}
          </div>
          {vista && (
            <>
              <span aria-hidden className="pointer-events-none absolute inset-y-0 rounded-md border-2 border-tinta bg-papel"
                style={{ left: `${pct(vista.desde)}%`, width: `${pct(vista.hasta) - pct(vista.desde)}%` }}>
                <span className={cx("absolute inset-0", vista.borra ? FONDO_LIBRE : FONDO_LIMITE)} />
              </span>
              <span role="status" className="pointer-events-none absolute -top-9 z-10 -translate-x-1/2 whitespace-nowrap rounded-control bg-tinta px-2.5 py-1 text-xs font-medium tabular-nums text-crema"
                style={{ left: `${Math.min(72, Math.max(28, (pct(vista.desde) + pct(vista.hasta)) / 2))}%` }}>
                {vista.borra ? palabra("puede") : NO_PUEDO[quien]} {textoDeTramo(aHora(vista.desde), aHora(vista.hasta))}
              </span>
            </>
          )}
        </div>

        <button type="button" aria-expanded={conHoras} aria-label={`Horas exactas, ${nombre}`} title="Horas exactas" onClick={() => setConHoras((v) => !v)}
          className={cx("grid min-h-11 place-items-center rounded-control text-taupe hover:bg-hueso hover:text-tinta @2xl:min-h-10", conHoras && "bg-hueso text-tinta")}>
          <Clock aria-hidden className="h-4 w-4" />
        </button>
      </div>

      {conHoras && <HorasExactas nombre={nombre} dia={dia} visto={visto} quien={quien} alCambiar={alCambiar} alCopiar={alCopiar} />}
    </div>
  );
}

/**
 * Lo mismo que deslizar, con listas: para quien usa teclado, lector de pantalla o quiere afinar media hora.
 *
 * Mientras está abierto, cada horario es una fila SUYA: no se funde con el de al lado ni cambia de lugar. Antes las filas salían del día ya
 * armado, y a mitad de un cambio (primero «Desde», después «Hasta») el horario tocaba a otro, quedaban en una sola fila y el segundo se perdía.
 */
function HorasExactas({ nombre, dia, visto, quien, alCambiar, alCopiar }: {
  nombre: string; dia: DiaTipo; visto: DiaTipo; quien: Quien; alCambiar: (d: DiaTipo) => void; alCopiar?: () => void;
}) {
  const horas = opcionesHora();
  const [edicion, setEdicion] = useState(() => ({ filas: tramosDe(dia), da: dia }));
  // Si el día cambió desde fuera (un toque en la barra, «Deshacer»), las filas vuelven a ser las del día.
  const filas = JSON.stringify(edicion.da) === JSON.stringify(dia) ? edicion.filas : tramosDe(dia);
  const cambiar = (xs: Tramo[], tocada?: number) => {
    const da = diaDeFilas(xs, tocada);
    setEdicion({ filas: xs, da });
    alCambiar(da);
  };
  const ajustar = (i: number, cambio: Partial<Tramo>) => cambiar(filas.map((t, j) => (j === i ? ajustarTramo(t, cambio) : t)), i);
  // El horario nuevo va en el primer hueco de dos horas: así nunca tapa otro.
  const hueco = [10 * 60, 16 * 60, ...horas.slice(0, -4).map(aMinutos)].find((ini) => estadoEntre(visto, ini, ini + 120) === "puede");
  const lista = "min-h-11 sm:min-h-9";
  return (
    <div role="group" aria-label={`Horas exactas, ${nombre}`} className="my-2 ml-12 flex flex-col gap-2 border-l-2 border-sand pl-3">
      {/* Mide lo mismo que un horario: con el panel abierto, marcar en la barra no corre los días de abajo. */}
      {filas.length === 0 && (
        <p className="flex min-h-11 items-center text-sm text-taupe sm:min-h-9">{quien === "tu" ? "No has marcado horas aquí." : "No hay horas marcadas aquí."}</p>
      )}
      {filas.map((t, i) => (
        <div key={i} className="grid min-h-11 grid-cols-[1fr_auto] items-center gap-2 text-sm sm:min-h-9">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <CampoSelect tamano="sm" aria-label="Desde" className={lista} value={t.desde} onChange={(e) => ajustar(i, { desde: e.target.value })}>
              {horas.slice(0, -1).map((h, j) => <option key={h} value={h}>{j === 0 ? "Al abrir" : h}</option>)}
            </CampoSelect>
            <span>a</span>
            <CampoSelect tamano="sm" aria-label="Hasta" className={lista} value={t.hasta} onChange={(e) => ajustar(i, { hasta: e.target.value })}>
              {horas.slice(1).map((h, j) => <option key={h} value={h}>{j === horas.length - 2 ? "Al cierre" : h}</option>)}
            </CampoSelect>
          </div>
          <BotonIcono etiqueta={`Quitar ${textoDeTramo(t.desde, t.hasta)}`} icono={<X aria-hidden />} tamano="lg" onClick={() => cambiar(filas.filter((_, j) => j !== i))} />
          {estadoEntre(dia, aMinutos(t.desde), aMinutos(t.hasta)) !== t.estado && (
            <p className="col-span-2 text-taupe">Se cruza con otro horario de este día.</p>
          )}
        </div>
      ))}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {hueco !== undefined && (
          <Boton variante="enlace" className="min-h-9 text-sm" onClick={() => cambiar([...filas, { desde: aHora(hueco), hasta: aHora(hueco + 120), estado: NO_PUEDE }], filas.length)}>
            <Plus aria-hidden className="mr-1 inline h-3.5 w-3.5" />Agregar horas
          </Boton>
        )}
        {alCopiar && filas.length > 0 && (
          <Boton variante="enlace" className="min-h-9 text-sm" onClick={alCopiar}><Copy aria-hidden className="mr-1 inline h-3.5 w-3.5" />Copiar a toda la semana</Boton>
        )}
      </div>
    </div>
  );
}
