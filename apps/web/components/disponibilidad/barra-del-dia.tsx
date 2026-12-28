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

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Ban, CircleAlert, Clock, Copy, Plus, Star, X, type LucideIcon } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { cx } from "@/components/ui/cx";
import {
  FIN_DIA, FIN_MANANA, INICIO_DIA, INICIO_TARDE, aMinutos, diaDeTramos, estadoDeFranja, estadoEntre, opcionesHora, pintar, rangoDeslizado, textoDeTramo, tocarFranja, tramosDe,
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
/** Lo que se mueve el dedo antes de que deje de ser un toque. */
const UMBRAL = 8;

const selectClase = "min-h-11 rounded-control border border-borde-control bg-hueso px-2 py-1.5 text-base text-tinta sm:min-h-9 sm:text-sm";

/** Los colores de un día, para la barra y para el calendario. `fijo` es lo que ya marcó en su semana: manda sobre la fecha. */
export function CapasDelDia({ dia, fijo, rango }: { dia: DiaTipo; fijo?: DiaTipo; rango: Rango }) {
  const pct = (m: number) => ((Math.min(rango.cierra, Math.max(rango.abre, m)) - rango.abre) / (rango.cierra - rango.abre)) * 100;
  let junto = dia;
  if (fijo) for (const t of tramosDe(fijo)) if (t.estado === "no_puede" || estadoEntre(junto, aMinutos(t.desde), aMinutos(t.hasta)) === "puede") {
    junto = pintar(junto, aMinutos(t.desde), aMinutos(t.hasta), t.estado);
  }
  const trozos: { ini: number; fin: number; fondo: string }[] = [];
  let hasta = rango.abre;
  for (const t of tramosDe(junto)) {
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
  const gesto = useRef<{ x: number; id: number; desliza: boolean } | null>(null);
  /** Un deslizamiento termina en un «click» sobre la mitad donde se soltó: ese no cuenta. */
  const ignorarClick = useRef(false);
  const [vista, setVista] = useState<{ desde: number; hasta: number; borra: boolean } | null>(null);
  const [conHoras, setConHoras] = useState(false);

  const celdaEn = (x: number) => {
    const r = barra.current!.getBoundingClientRect();
    const celdas = (rango.cierra - rango.abre) / 30;
    return rango.abre + Math.min(celdas - 1, Math.max(0, Math.floor(((x - r.left) / r.width) * celdas))) * 30;
  };
  const rangoDe = (e: PointerEvent, inicio: number) => {
    const a = celdaEn(inicio);
    return { ...rangoDeslizado(a, celdaEn(e.clientX), rango), borra: estadoEntre(dia, a, a + 30) === pincel };
  };
  const alMover = (e: PointerEvent) => {
    const g = gesto.current;
    if (!g || g.id !== e.pointerId) return;
    if (!g.desliza) {
      if (Math.abs(e.clientX - g.x) < UMBRAL) return;
      g.desliza = true;
      barra.current!.setPointerCapture(e.pointerId);
    }
    setVista(rangoDe(e, g.x));
  };
  const alSoltar = (e: PointerEvent) => {
    const g = gesto.current;
    gesto.current = null;
    setVista(null);
    if (!g?.desliza) return;
    ignorarClick.current = true;
    setTimeout(() => { ignorarClick.current = false; }, 0);
    const v = rangoDe(e, g.x);
    alCambiar(pintar(dia, v.desde, v.hasta, v.borra ? null : pincel));
  };

  const mitades = (["manana", "tarde"] as Franja[]).map((f) => ({
    f, estado: estadoDeFranja(dia, f, rango), fija: !!fijo && estadoDeFranja(fijo, f, rango) === "no_puede",
  }));
  const palabra = (e: EstadoFranja) => (e === "puede" ? (quien === "tu" ? "Puedo" : "Puede") : e === "mixto" ? "Por horas" : ESTADO_UI[e][quien]);
  const entero = estadoEntre(dia, rango.abre, rango.cierra);
  const tramos = tramosDe(dia);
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
          onClick={() => alCambiar(entero === pincel ? { modo: "puede", tramos: [] } : pintar(dia, INICIO_DIA, FIN_DIA, pincel))}
          className="min-h-11 rounded-control text-left text-sm font-medium first-letter:uppercase hover:bg-hueso">{corto}</button>

        <div ref={barra} className="relative h-12 touch-pan-y select-none"
          onPointerDown={(e) => { if (e.button === 0) gesto.current = { x: e.clientX, id: e.pointerId, desliza: false }; }}
          onPointerMove={alMover} onPointerUp={alSoltar}
          onPointerCancel={() => { gesto.current = null; setVista(null); }}>
          <div className="absolute inset-0 overflow-hidden rounded-control"><CapasDelDia dia={dia} fijo={fijo} rango={rango} /></div>
          <span aria-hidden className="absolute inset-y-0 w-px bg-papel" style={{ left: `${pct(MITAD)}%` }} />
          {/* En fila y no con posición absoluta cada uno: el vidrio pone `position: relative` a los botones y los desarmaba. */}
          <div className="absolute inset-0 flex">
          {mitades.map(({ f, estado, fija }) => {
            const suelto = estado === "mixto" ? horasEn(f) : null;
            const visto = fija ? "no_puede" : suelto ? suelto.estado : estado;
            const Icono = visto === "puede" || visto === "mixto" ? null : ESTADO_UI[visto].icono;
            return (
              <button key={f} type="button" disabled={fija}
                aria-label={`${nombre} en la ${f === "manana" ? "mañana" : "tarde"}: ${fija ? `${ESTADO_UI.no_puede[quien]}, por ${quien === "tu" ? "tu" : "su"} semana` : suelto ? `${ESTADO_UI[suelto.estado][quien]} ${textoDeTramo(suelto.desde, suelto.hasta)}` : palabra(estado)}`}
                onClick={() => { if (!ignorarClick.current) alCambiar(tocarFranja(dia, f, pincel, rango)); }}
                style={{ width: `${f === "manana" ? pct(MITAD) : 100 - pct(MITAD)}%` }}
                className={cx("flex h-full items-center justify-center gap-1 rounded-md px-1 text-xs leading-tight text-tinta", estado === "puede" && !fija ? "font-normal" : "font-semibold")}>
                {Icono && <Icono aria-hidden className="h-3.5 w-3.5 shrink-0" />}
                <span className={cx("text-center tabular-nums", visto === "prefiere_trabajar" && !suelto && "w-min")}>
                  {fija ? ESTADO_UI.no_puede[quien] : suelto ? textoDeTramo(suelto.desde, suelto.hasta).replace(/^de (\S+) a (\S+)$/, "$1–$2")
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
                {vista.borra ? palabra("puede") : ESTADO_UI[pincel][quien]} {textoDeTramo(horaDe(vista.desde), horaDe(vista.hasta))}
              </span>
            </>
          )}
        </div>

        <button type="button" aria-expanded={conHoras} aria-label={`Horas exactas, ${nombre}`} title="Horas exactas" onClick={() => setConHoras((v) => !v)}
          className={cx("grid min-h-11 place-items-center rounded-control text-taupe hover:bg-hueso hover:text-tinta", conHoras && "bg-hueso text-tinta")}>
          <Clock aria-hidden className="h-4 w-4" />
        </button>
      </div>

      {conHoras && <HorasExactas nombre={nombre} tramos={tramos} pincel={pincel} quien={quien} alCambiar={alCambiar} alCopiar={alCopiar} />}
    </div>
  );
}

const horaDe = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Lo mismo que deslizar, con listas: para quien usa teclado, lector de pantalla o quiere afinar media hora. */
function HorasExactas({ nombre, tramos, pincel, quien, alCambiar, alCopiar }: {
  nombre: string; tramos: Tramo[]; pincel: EstadoBloque; quien: Quien; alCambiar: (d: DiaTipo) => void; alCopiar?: () => void;
}) {
  const horas = opcionesHora();
  const cambiar = (i: number, cambio: Partial<Tramo>) => alCambiar({ modo: "horas", tramos: tramos.map((t, j) => (j === i ? { ...t, ...cambio } : t)) });
  // El tramo nuevo va en el primer hueco de dos horas: así nunca nace cruzado con otro.
  const hueco = (() => {
    for (const ini of [10 * 60, 16 * 60, ...horas.slice(0, -4).map(aMinutos)]) {
      if (estadoEntre(diaDeTramos(tramos), ini, ini + 120) === "puede") return ini;
    }
    return null;
  })();
  return (
    <div role="group" aria-label={`Horas exactas, ${nombre}`} className="my-2 ml-12 flex flex-col gap-2 border-l-2 border-sand pl-3">
      {tramos.map((t, i) => (
        <div key={i} className="grid grid-cols-[1fr_auto] items-center gap-2 text-sm">
          <select aria-label="Qué marcas" className={selectClase} value={t.estado} onChange={(e) => cambiar(i, { estado: e.target.value as EstadoBloque })}>
            {(Object.keys(ESTADO_UI) as EstadoBloque[]).map((e) => <option key={e} value={e}>{ESTADO_UI[e][quien]}</option>)}
          </select>
          <button type="button" aria-label={`Quitar ${textoDeTramo(t.desde, t.hasta)}`} onClick={() => alCambiar(diaDeTramos(tramos.filter((_, j) => j !== i)))}
            className="grid h-11 w-11 place-items-center rounded-control text-taupe hover:text-tinta sm:h-9 sm:w-9"><X aria-hidden className="h-4 w-4" /></button>
          <div className="flex items-center gap-2">
            <select aria-label="Desde" className={cx(selectClase, "flex-1")} value={t.desde} onChange={(e) => cambiar(i, { desde: e.target.value })}>
              {horas.slice(0, -1).map((h, j) => <option key={h} value={h}>{j === 0 ? "Al abrir" : h}</option>)}
            </select>
            <span>a</span>
            <select aria-label="Hasta" className={cx(selectClase, "flex-1")} value={t.hasta} onChange={(e) => cambiar(i, { hasta: e.target.value })}>
              {horas.slice(1).map((h, j) => <option key={h} value={h}>{j === horas.length - 2 ? "Al cierre" : h}</option>)}
            </select>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {hueco !== null && (
          <Boton variante="enlace" className="text-sm" onClick={() => alCambiar(diaDeTramos([...tramos, { desde: horaDe(hueco), hasta: horaDe(hueco + 120), estado: pincel }]))}>
            <Plus aria-hidden className="mr-1 inline h-3.5 w-3.5" />Agregar horas
          </Boton>
        )}
        {alCopiar && tramos.length > 0 && (
          <Boton variante="enlace" className="text-sm" onClick={alCopiar}><Copy aria-hidden className="mr-1 inline h-3.5 w-3.5" />Copiar a toda la semana</Boton>
        )}
      </div>
    </div>
  );
}
