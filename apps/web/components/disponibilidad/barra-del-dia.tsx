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
// Los colores son los de ADR 0010, los mismos con que su líder de equipo ve la disponibilidad: verde, puede; ámbar, prefiere que no;
// vacío, no puede. El color nunca va solo: cada mitad lleva además su palabra.

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Ban, CircleAlert, Clock, Copy, Plus, Star, X, type LucideIcon } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { BotonIcono } from "@/components/ui/boton-icono";
import { CampoSelect } from "@/components/ui/campo";
import { Filtro } from "@/components/ui/filtro";
import { Pista } from "@/components/ui/pista";
import { cx } from "@/components/ui/cx";
import { MOVIMIENTO_MINIMO } from "@/lib/hoja-gesto";
import {
  FIN_MANANA, INICIO_TARDE, aHora, aMinutos, ajustarTramo, deslizar, diaDeFilas, estadoDeFranja, estadoEntre, juntar, opcionesHora,
  rangoDeslizado, textoDeTramo, tocarDia, tocarFranja, tramosDe, vaDiaEntero,
  type DiaTipo, type EstadoBloque, type EstadoFranja, type Franja, type Rango, type Tramo,
} from "@/lib/disponibilidad";

export type Quien = "tu" | "ella";

export const ESTADO_UI: Record<EstadoBloque, { icono: LucideIcon; fondo: string; tu: string; ella: string }> = {
  no_puede: { icono: Ban, fondo: "bg-sand/60", tu: "No puedo", ella: "No puede" },
  prefiere_no: { icono: CircleAlert, fondo: "bg-ambar/25", tu: "Prefiero no", ella: "Prefiere no" },
  prefiere_trabajar: { icono: Star, fondo: "bg-verde/35 ring-2 ring-inset ring-verde", tu: "Prefiero trabajar", ella: "Prefiere trabajar" },
};
const PUEDE = "bg-verde/35";
/** Donde se parten las dos mitades: entre las 14:00 en que empieza la tarde y las 14:30 en que ya no queda mañana. */
const MITAD = 14 * 60 + 15;
/** Lo que se mueve el dedo de lado antes de que deje de ser un toque. */
const UMBRAL = 8;
/** El iPhone manda el «click» de un deslizamiento unos milisegundos después de soltar: dentro de este rato no cuenta. */
const CLICK_TARDIO = 400;

const PINCELES: readonly EstadoBloque[] = ["no_puede", "prefiere_no", "prefiere_trabajar"];
const SIGNIFICA: Record<EstadoBloque, Record<Quien, string>> = {
  no_puede: { tu: "Cuando lo aprueben, la propuesta de turnos no te pone ahí.", ella: "La propuesta de turnos no la pone ahí." },
  prefiere_no: { tu: "Se intenta evitar, pero si falta gente te puede tocar.", ella: "Se intenta evitar, pero si falta gente le puede tocar." },
  prefiere_trabajar: { tu: "Va por mañana, tarde u horas. Se tiene en cuenta, sin ser una promesa.", ella: "Va por mañana, tarde u horas. Se tiene en cuenta, sin ser una promesa." },
};

/** Qué se está marcando. Va junto a cada cosa que se toca: con uno solo arriba, la fecha se marcaba con lo último elegido, fuera de la vista. */
export function Pinceles({ pincel, quien, alElegir }: { pincel: EstadoBloque; quien: Quien; alElegir: (p: EstadoBloque) => void }) {
  return (
    <div role="group" aria-label="Qué estás marcando" className="grid grid-cols-3 gap-1.5">
      {PINCELES.map((p) => {
        const Icono = ESTADO_UI[p].icono;
        return (
          <Filtro key={p} tamano="sm" activo={pincel === p} className="flex min-h-11 items-center justify-center gap-1.5 px-1.5" onClick={() => alElegir(p)}>
            <Icono aria-hidden className="h-3.5 w-3.5 shrink-0" /><span className="whitespace-normal text-left leading-tight">{ESTADO_UI[p][quien]}</span>
          </Filtro>
        );
      })}
    </div>
  );
}

/** Cómo se marca y qué significa cada marca. Detrás de la «ⓘ»: quien ya lo sabe no lo vuelve a leer cada mes. */
export function ComoSeMarca({ quien }: { quien: Quien }) {
  return (
    <Pista sobre="cada marca">
      Lo verde es «{quien === "tu" ? "Puedo" : "Puede"}». Toca la mañana o la tarde; el nombre del día, para marcarlo entero; desliza de lado o toca el reloj, para
      horas exactas. Volver a tocar lo quita.
      {PINCELES.map((p) => <span key={p} className="mt-2 block"><strong>{ESTADO_UI[p][quien]}.</strong> {SIGNIFICA[p][quien]}</span>)}
    </Pista>
  );
}

/** Los colores de un día, para la barra y para el calendario. */
export function CapasDelDia({ dia, rango }: { dia: DiaTipo; rango: Rango }) {
  const pct = (m: number) => ((Math.min(rango.cierra, Math.max(rango.abre, m)) - rango.abre) / (rango.cierra - rango.abre)) * 100;
  const trozos: { ini: number; fin: number; fondo: string }[] = [];
  let hasta = rango.abre;
  for (const t of tramosDe(dia)) {
    const [ini, fin] = [aMinutos(t.desde), aMinutos(t.hasta)];
    if (ini > hasta) trozos.push({ ini: hasta, fin: ini, fondo: PUEDE });
    trozos.push({ ini, fin, fondo: ESTADO_UI[t.estado].fondo });
    hasta = Math.max(hasta, fin);
  }
  if (hasta < rango.cierra) trozos.push({ ini: hasta, fin: rango.cierra, fondo: PUEDE });
  return trozos.map((t) => pct(t.fin) > pct(t.ini) && (
    <span key={t.ini} aria-hidden className={cx("absolute inset-y-0", t.fondo)} style={{ left: `${pct(t.ini)}%`, width: `${pct(t.fin) - pct(t.ini)}%` }} />
  ));
}

export function BarraDelDia({ nombre, corto, dia, fijo, rango, pincel, quien, alCambiar, alCopiar }: {
  /** Para la voz: «lunes», «12 ene». */
  nombre: string;
  corto: ReactNode;
  dia: DiaTipo;
  /** Lo que ya rige ese día por su semana (solo en una fecha distinta): se ve, no se cambia desde aquí. */
  fijo?: DiaTipo;
  rango: Rango;
  pincel: EstadoBloque;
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
    return { ...rangoDeslizado(a, celdaEn(e.clientX), rango), borra: estadoEntre(dia, a, a + 30) === pincel };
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
    alCambiar(deslizar(dia, celdaEn(g.x), celdaEn(e.clientX), rangoDe(e, g.x).borra ? null : pincel, rango));
  };

  const mitades = (["manana", "tarde"] as Franja[]).map((f) => ({
    f, estado: estadoDeFranja(visto, f, rango),
    // De la semana y no de esta fecha: desde aquí no se quita.
    deSemana: !!fijo && estadoDeFranja(fijo, f, rango) !== "puede" && estadoDeFranja(dia, f, rango) === "puede",
  }));
  const palabra = (e: EstadoFranja) => (e === "puede" ? (quien === "tu" ? "Puedo" : "Puede") : e === "mixto" ? "Por horas" : ESTADO_UI[e][quien]);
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
        {/* «Prefiero trabajar» no va por día entero (Felipe, 2026-11-03): con ese pincel el nombre no marca. */}
        <button type="button" aria-label={`${nombre}, todo el día: ${palabra(entero)}`} title="Todo el día" disabled={!vaDiaEntero(pincel)}
          onClick={() => alCambiar(tocarDia(dia, pincel, rango))}
          className="min-h-11 rounded-control text-left text-sm font-medium first-letter:uppercase enabled:hover:bg-hueso @2xl:min-h-10">{corto}</button>

        <div ref={barra} className="relative h-11 touch-pan-y touch-pinch-zoom select-none @2xl:h-10"
          onPointerDown={alApoyar} onPointerMove={alMover} onPointerUp={alSoltar}
          onPointerCancel={(e) => { if (gesto.current?.id === e.pointerId) dejar(); }}>
          <div className="absolute inset-0 overflow-hidden rounded-control"><CapasDelDia dia={visto} rango={rango} /></div>
          <span aria-hidden className="absolute inset-y-0 w-px bg-papel" style={{ left: `${pct(MITAD)}%` }} />
          {/* En fila y no con posición absoluta cada uno: el vidrio pone `position: relative` a los botones y los desarmaba. */}
          <div className="absolute inset-0 flex">
          {mitades.map(({ f, estado, deSemana }) => {
            const suelto = estado === "mixto" ? horasEn(f) : null;
            const dibujo = suelto ? suelto.estado : estado;
            const Icono = dibujo === "puede" || dibujo === "mixto" ? null : ESTADO_UI[dibujo].icono;
            return (
              <button key={f} type="button"
                aria-label={`${nombre} en la ${f === "manana" ? "mañana" : "tarde"}: ${suelto ? `${ESTADO_UI[suelto.estado][quien]} ${textoDeTramo(suelto.desde, suelto.hasta)}` : palabra(estado)}${deSemana ? porSemana : ""}`}
                onClick={(e) => { if (e.detail === 0 || e.timeStamp - soltadoEn.current > CLICK_TARDIO) alCambiar(tocarFranja(dia, f, pincel, rango)); }}
                style={{ width: `${f === "manana" ? pct(MITAD) : 100 - pct(MITAD)}%` }}
                className={cx("flex h-full items-center justify-center gap-1 rounded-md px-1 text-xs leading-tight text-tinta", estado === "puede" ? "font-normal" : "font-semibold")}>
                {Icono && <Icono aria-hidden className="h-3.5 w-3.5 shrink-0" />}
                <span className={cx("text-center tabular-nums", dibujo === "prefiere_trabajar" && !suelto && "w-min")}>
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
                <span className={cx("absolute inset-0", vista.borra ? PUEDE : ESTADO_UI[pincel].fondo)} />
              </span>
              <span role="status" className="pointer-events-none absolute -top-9 z-10 -translate-x-1/2 whitespace-nowrap rounded-control bg-tinta px-2.5 py-1 text-xs font-medium tabular-nums text-crema"
                style={{ left: `${Math.min(72, Math.max(28, (pct(vista.desde) + pct(vista.hasta)) / 2))}%` }}>
                {vista.borra ? palabra("puede") : ESTADO_UI[pincel][quien]} {textoDeTramo(aHora(vista.desde), aHora(vista.hasta))}
              </span>
            </>
          )}
        </div>

        <button type="button" aria-expanded={conHoras} aria-label={`Horas exactas, ${nombre}`} title="Horas exactas" onClick={() => setConHoras((v) => !v)}
          className={cx("grid min-h-11 place-items-center rounded-control text-taupe hover:bg-hueso hover:text-tinta @2xl:min-h-10", conHoras && "bg-hueso text-tinta")}>
          <Clock aria-hidden className="h-4 w-4" />
        </button>
      </div>

      {conHoras && <HorasExactas nombre={nombre} dia={dia} visto={visto} pincel={pincel} quien={quien} alCambiar={alCambiar} alCopiar={alCopiar} />}
    </div>
  );
}

/**
 * Lo mismo que deslizar, con listas: para quien usa teclado, lector de pantalla o quiere afinar media hora.
 *
 * Mientras está abierto, cada horario es una fila SUYA: no se funde con el de al lado ni cambia de lugar. Antes las filas salían del día ya
 * armado, y a mitad de un cambio (primero «Desde», después «Hasta») el horario tocaba a otro, quedaban en una sola fila y el segundo se perdía.
 */
function HorasExactas({ nombre, dia, visto, pincel, quien, alCambiar, alCopiar }: {
  nombre: string; dia: DiaTipo; visto: DiaTipo; pincel: EstadoBloque; quien: Quien; alCambiar: (d: DiaTipo) => void; alCopiar?: () => void;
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
        <p className="flex min-h-24 items-center text-sm text-taupe sm:min-h-20">{quien === "tu" ? "No has marcado horas aquí." : "No hay horas marcadas aquí."}</p>
      )}
      {filas.map((t, i) => (
        <div key={i} className="grid min-h-24 grid-cols-[1fr_auto] items-center gap-2 text-sm sm:min-h-20">
          <CampoSelect tamano="sm" aria-label="Qué marcas" className={lista} value={t.estado} onChange={(e) => ajustar(i, { estado: e.target.value as EstadoBloque })}>
            {PINCELES.map((e) => <option key={e} value={e}>{ESTADO_UI[e][quien]}</option>)}
          </CampoSelect>
          <BotonIcono etiqueta={`Quitar ${textoDeTramo(t.desde, t.hasta)}`} icono={<X aria-hidden />} tamano="lg" onClick={() => cambiar(filas.filter((_, j) => j !== i))} />
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <CampoSelect tamano="sm" aria-label="Desde" className={lista} value={t.desde} onChange={(e) => ajustar(i, { desde: e.target.value })}>
              {horas.slice(0, -1).map((h, j) => <option key={h} value={h}>{j === 0 ? "Al abrir" : h}</option>)}
            </CampoSelect>
            <span>a</span>
            <CampoSelect tamano="sm" aria-label="Hasta" className={lista} value={t.hasta} onChange={(e) => ajustar(i, { hasta: e.target.value })}>
              {horas.slice(1).map((h, j) => <option key={h} value={h}>{j === horas.length - 2 ? "Al cierre" : h}</option>)}
            </CampoSelect>
          </div>
          {estadoEntre(dia, aMinutos(t.desde), aMinutos(t.hasta)) !== t.estado && (
            <p className="col-span-2 text-taupe">Se cruza con otro horario de este día: ahí vale el que cambiaste al último.</p>
          )}
        </div>
      ))}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {hueco !== undefined && (
          <Boton variante="enlace" className="min-h-9 text-sm" onClick={() => cambiar([...filas, { desde: aHora(hueco), hasta: aHora(hueco + 120), estado: pincel }], filas.length)}>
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
