"use client";

// «Semana» en el teléfono (ADR 0010). No es el escritorio encogido: es un día a la vez.
//
//   · Arriba, los siete días con una raya cada uno: rojo donde falta gente. Es la semana de un vistazo.
//   · El día es un gráfico: cada bloque es una persona, y un bloque vacío rojo es quien falta. Se toca o se arrastra.
//   · Debajo, cada quien con su barra SOBRE EL MISMO EJE del gráfico: una sola franja cruza todo y dice quién está.
//   · Aparte, el equipo en la semana, por color y por altura (arriba mañana, abajo tarde): no depende solo del color.
//
// Los números son los mismos del mapa del escritorio: recibe las mismas celdas ya contadas.

import { useRef, type PointerEvent, type ReactNode, type TouchEvent } from "react";
import { ChevronRight, Moon } from "lucide-react";
import { cx } from "@/components/ui/cx";
import { Insignia } from "@/components/ui/insignia";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { tonoDeHora } from "@/lib/admin/semana-por-persona";
import { cuentaEnPalabras, ejeDe, enElEje, estadoEnPalabras, horaCorta, puntos, vozDeLaCelda, yaPaso, type Ahora, type DiaVista, type Lugar, type Punto } from "@/lib/admin/vista-horarios";
import { CLASE_DEL_TURNO, tipoDeTurno, type TipoDeTurno } from "@/lib/turno-color";
import type { BarraDelDia } from "./barras-del-dia";
import { NOMBRE_DE_QUIEN_SE_SUMA, type SeSuma } from "@/lib/admin/quienes-se-suman";
import { Grande, IconoDeQuienSeSuma, MarcaDeDistinto, MuestraDeDistinto, SelloDeAlmuerzo } from "./piezas";
import { BarraAcostada } from "./semana-persona";

const BLOQUE: Record<Punto, string> = {
  en_piso: "bg-turno-tarde",
  de_mas: "bg-de-mas",
  falta: "border-[1.5px] border-rojo bg-rojo/15",
};
/** Alto útil de los bloques, en px: con más gente se afinan en vez de salirse. */
const ALTO = 78;
/** Cuánto hay que deslizar para pasar de día, y cuánto se tolera hacia arriba o abajo sin tomarlo por un desplazamiento. */
const DESLIZA_X = 60, TOLERA_Y = 40;

export interface PersonaDeLaSemana {
  id: string;
  nombre: string;
  /** Su turno de cada día, o null. */
  turnos: ({ entrada: number; salida: number } | null)[];
  /** Los días en que todavía no entra o ya terminó su contrato (0653). */
  fuera?: boolean[];
  /** «hasta el 31 dic». */
  fechas?: string;
  /** Por honorarios o en preselección toda la semana. */
  seSuma?: SeSuma | null;
  /** Los días cuyo turno lleva almuerzo. */
  almuerza?: boolean[];
  /** Los días que no siguen su horario de siempre. */
  distintos?: boolean[];
  /** Los días por honorarios de quien pasa a planilla a mitad de semana. */
  porDia?: (SeSuma | null)[];
  horas: string;
  pasa48: boolean;
}

const distintosDe = (p: PersonaDeLaSemana) => p.distintos?.filter(Boolean).length ?? 0;

export function VistaTelefono({ modo, dias, horas, ahora, elegida, alElegir, faltas, navegacion, filtro, tipo, vacio, barras, descansan, equipo, alTocarPersona }: {
  modo: "hora" | "persona";
  dias: DiaVista[];
  horas: number[];
  ahora: Ahora;
  elegida: Lugar;
  alElegir: (l: Lugar) => void;
  faltas: Lugar[];
  /** Las flechas de semana, que son las mismas del escritorio. */
  navegacion: ReactNode;
  /** Mañana, día largo o tarde: el mismo filtro del escritorio. */
  filtro: ReactNode;
  tipo: TipoDeTurno | null;
  /** Qué decir si el filtro no deja a nadie. */
  vacio: ReactNode;
  barras: BarraDelDia[];
  descansan: { id: string; nombre: string }[];
  equipo: PersonaDeLaSemana[];
  alTocarPersona: (id: string) => void;
}) {
  const eje = ejeDe(horas);
  const dia = dias[elegida.dia];
  const celda = dia.celdas[elegida.hora];
  const max = Math.max(1, ...dia.celdas.map((c) => Math.max(c.enPiso, c.meta)));
  const alto = Math.min(8, Math.floor(ALTO / max) - 2);
  const falta = celda.meta > 0 && celda.enPiso < celda.meta, estado = estadoEnPalabras(celda);
  const esAhora = dia.hoy && celda.desde <= ahora.hora && ahora.hora < celda.hasta;

  const arrastrar = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && !e.buttons) return;
    const b = e.currentTarget.getBoundingClientRect();
    const hora = Math.max(0, Math.min(horas.length - 1, Math.floor(((e.clientX - b.left) / b.width) * horas.length)));
    if (hora !== elegida.hora && !dia.celdas[hora].fuera) alElegir({ dia: elegida.dia, hora });
  };
  const toque = useRef<{ x: number; y: number } | null>(null);
  const empieza = (e: TouchEvent) => { toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const termina = (e: TouchEvent) => {
    const t = toque.current, f = e.changedTouches[0];
    toque.current = null;
    if (!t || Math.abs(f.clientX - t.x) < DESLIZA_X || Math.abs(f.clientY - t.y) > TOLERA_Y) return;
    const otro = elegida.dia + (f.clientX < t.x ? 1 : -1);
    if (dias[otro]) irAlDia(otro);
  };
  /** Al cambiar de día se conserva la hora; si ese día no la tiene, la primera que sí. */
  const irAlDia = (d: number) => {
    const sirve = !dias[d].celdas[elegida.hora]?.fuera;
    const primera = dias[d].celdas.findIndex((c) => !c.fuera);
    alElegir({ dia: d, hora: sirve || primera < 0 ? elegida.hora : primera });
  };

  if (modo === "persona") {
    const distintos = equipo.reduce((n, p) => n + distintosDe(p), 0);
    return (
      <TarjetaInfo como="section" aria-label="El equipo en la semana" className="!px-3 !pb-1.5 !pt-2">
        {navegacion}
        <div className="mt-2">{filtro}</div>
        <div className="mb-1 mt-2 grid grid-cols-[minmax(0,5.5rem)_minmax(0,1fr)_3.1rem] items-end gap-2">
          <span />
          <SieteDias dias={dias} marcado={dias.findIndex((d) => d.hoy)} />
        </div>
        {equipo.map((p) => (
          <button key={p.id} type="button" onClick={() => alTocarPersona(p.id)} aria-label={`${p.nombre}, ${p.horas} esta semana${distintosDe(p) > 0 ? `, ${distintosDe(p) === 1 ? "un día distinto" : `${distintosDe(p)} días distintos`} a lo de siempre` : ""}`} className="grid min-h-12 w-full grid-cols-[minmax(0,5.5rem)_minmax(0,1fr)_3.1rem] items-center gap-2 text-left text-[15px]">
            <span className="min-w-0"><span className="flex items-center gap-1"><span className="truncate">{p.nombre}</span>{p.seSuma && <IconoDeQuienSeSuma quien={p.seSuma} className="h-3.5 w-3.5 text-pizarra" />}</span>{p.fechas && <span className="block text-[11px] leading-tight text-taupe">{p.fechas}</span>}</span>
            <BloquesDeLaSemana turnos={p.turnos} fuera={p.fuera} almuerza={p.almuerza} porDia={p.porDia} distintos={p.distintos} tipo={tipo} />
            <span className={cx("text-right text-sm font-semibold tabular-nums", p.pasa48 ? "text-rojo-profundo" : "text-taupe")}>{p.horas}</span>
          </button>
        ))}
        {equipo.length === 0 && vacio}
        {distintos > 0 && (
          <p className="border-t border-sand py-2.5 text-[13px] text-taupe"><MuestraDeDistinto />{distintos === 1 ? "Un día no sigue" : `${distintos} días no siguen`} su horario de siempre. Toca a alguien para ver cuál es.</p>
        )}
      </TarjetaInfo>
    );
  }

  return (
    <div className="flex flex-col gap-3.5">
      <TarjetaInfo como="section" aria-label="La semana" className="!px-2 !py-2">
        {navegacion}
        <div className="grid grid-cols-7 gap-0.5">
          {dias.map((d, i) => (
            <button key={d.iso} type="button" aria-current={i === elegida.dia ? "date" : undefined} onClick={() => irAlDia(i)}
              aria-label={`${d.largo} ${d.num}${d.hoy ? ", hoy" : ""}${faltas.some((l) => l.dia === i) ? ", falta gente" : ""}`}
              // receta-propia: es un día de la tira de la semana, no un filtro de una lista
              className={cx("flex flex-col items-center gap-0.5 rounded-xl py-2 text-xs leading-tight", i === elegida.dia ? "bg-tinta text-crema" : d.hoy && "ring-1 ring-inset ring-borde-control")}>
              {d.abr}
              <Grande>{d.num}</Grande>
              <span aria-hidden className="mt-1 flex h-1.5 w-8 overflow-hidden rounded-full">
                {d.celdas.map((c) => (
                  <span key={c.desde} className={cx("flex-1", tonoDeHora(c) === "falta" ? (yaPaso(d.iso, c.hasta, ahora) ? "bg-rojo/40" : "bg-rojo") : i === elegida.dia ? "bg-crema/30" : "bg-sand")} />
                ))}
              </span>
            </button>
          ))}
        </div>
      </TarjetaInfo>

      {faltas.length > 0 && (
        <button type="button" onClick={() => alElegir(faltas[0])} className="flex min-h-13 items-center gap-3 rounded-superficie bg-rojo px-4 py-2 text-left text-crema">
          <Grande>{faltas.length}</Grande>
          <span className="flex-1 text-[15px] font-semibold leading-tight">
            {faltas.length === 1 ? "hora" : "horas"} con falta de gente
            <span className="block text-sm font-normal">{faltas.length > 1 && "La primera: "}{dias[faltas[0].dia].abr.toLowerCase()} {dias[faltas[0].dia].num}, {horaCorta(horas[faltas[0].hora])}</span>
          </span>
          <ChevronRight aria-hidden className="h-5 w-5 shrink-0" />
        </button>
      )}

      <TarjetaInfo como="section" aria-label={`${dia.largo} ${dia.num}`} className="!px-2.5 !pb-2 !pt-0">
        {/* Pegado arriba al bajar por la gente: la franja de abajo no dice nada sin su hora a la vista. */}
        <div className="sticky top-16 z-[2] -mx-2.5 rounded-t-superficie bg-papel px-2.5 pt-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="flex items-baseline gap-2">
              <Grande tam="hora">{horaCorta(celda.desde)}</Grande>
              <span className="text-sm text-taupe">{esAhora ? "ahora" : `${dia.largo.toLowerCase()} ${dia.num}`}</span>
            </p>
            <span className="flex items-center gap-2">
              {celda.sinLider && <Insignia variante="alerta" tamano="sm">Sin líder</Insignia>}
              <strong className={cx("inline-block tabular-nums first-letter:uppercase", falta && "text-rojo-profundo")}>{celda.fuera ? "Cerrado" : estado}</strong>
            </span>
          </div>
          {!celda.fuera && <p aria-live="polite" className="mt-0.5 text-sm tabular-nums">{cuentaEnPalabras(celda)}{estado && <span className="sr-only">, {estado}</span>}</p>}
          <div onPointerDown={arrastrar} onPointerMove={arrastrar} className="relative mt-1.5 grid touch-pan-y" style={{ gridTemplateColumns: `repeat(${horas.length}, minmax(0, 1fr))`, height: ALTO + 26 }}>
            {dia.celdas.map((c, i) => c.fuera ? <span key={c.desde} aria-hidden /> : (
              <button key={c.desde} type="button" aria-current={i === elegida.hora ? "true" : undefined} aria-label={vozDeLaCelda(dia, c)} onClick={() => alElegir({ dia: elegida.dia, hora: i })}
                className={cx("flex flex-col items-center justify-end gap-0.5 rounded-t-md pb-1", i === elegida.hora && "bg-sand/80")}>
                <span className={cx("text-[13px] font-semibold tabular-nums", tonoDeHora(c) === "falta" ? "text-rojo-profundo" : i === elegida.hora ? "text-tinta" : "text-taupe")}>{c.enPiso}</span>
                {puntos(c.enPiso, c.meta).reverse().map((x, k) => <span key={k} aria-hidden className={cx("w-4 rounded-[3px]", BLOQUE[x])} style={{ height: alto }} />)}
              </button>
            ))}
          </div>
          <div aria-hidden className="relative h-5 border-t border-sand text-[11px] tabular-nums text-taupe">
            {horas.map((h, i) => i % 4 === 1 && <span key={h} className="absolute top-0.5 -translate-x-1/2" style={{ left: enElEje(eje, h, h).left }}>{horaCorta(h)}</span>)}
          </div>
        </div>
        <div className="relative" onTouchStart={empieza} onTouchEnd={termina}>
          <span aria-hidden className="absolute inset-y-0 bg-sand/80" style={enElEje(eje, celda.desde, celda.hasta)} />
          <div className="relative py-2">{filtro}</div>
          {barras.map((b) => {
            const g = celda.gente.find((x) => x.id === b.id);
            const esta = Boolean(g && !g.soloAlmuerzo && !g.soloAlmacen);
            return (
              <button key={b.id} type="button" onClick={() => alTocarPersona(b.id)} className="relative block w-full py-2 text-left">
                <span className={cx("mb-1 flex items-baseline justify-between gap-2 text-[15px]", esta ? "font-semibold text-tinta" : "text-taupe")}>
                  <span className="min-w-0 truncate">{b.nombre}{(b.lider || b.aparte || b.seSuma) && <span className="ml-1.5 text-xs font-medium">{b.lider ? "Líder" : b.seSuma ? NOMBRE_DE_QUIEN_SE_SUMA[b.seSuma] : b.aparte}</span>}</span>
                  <span className="flex shrink-0 items-center gap-1.5 text-sm tabular-nums">
                    {b.seSuma && <IconoDeQuienSeSuma quien={b.seSuma} escrito className="h-3.5 w-3.5 text-pizarra" />}
                    {b.almuerza && !b.almuerzo && <><span className="sr-only">Con almuerzo</span><SelloDeAlmuerzo tam="chico" /></>}
                    {horaCorta(b.entrada)} – {horaCorta(b.salida)}
                  </span>
                </span>
                <BarraAcostada eje={eje} entrada={b.entrada} salida={b.salida} almuerzo={b.almuerzo} almacen={b.almacen} apagada={!esta} />
              </button>
            );
          })}
          {barras.length === 0 && <div className="relative">{vacio}</div>}
        </div>
        {descansan.length > 0 && <p className="flex items-start gap-2.5 border-t border-sand py-3 text-sm text-taupe"><Moon aria-hidden className="mt-0.5 h-4 w-4 shrink-0" /><span><span className="font-medium text-tinta">Descansan:</span> {descansan.map((p) => p.nombre).join(", ")}</span></p>}
      </TarjetaInfo>
    </div>
  );
}

const INICIAL: Record<string, string> = { Lun: "L", Mar: "Ma", "Mié": "Mi", Jue: "J", Vie: "V", "Sáb": "S", Dom: "D" };

/** Las siete iniciales sobre los bloques. */
export function SieteDias({ dias, marcado = null }: { dias: readonly { abr: string }[]; marcado?: number | null }) {
  return (
    <span aria-hidden className="grid grid-cols-7 gap-1 text-center text-xs text-taupe">
      {dias.map((d, i) => <span key={d.abr} className={cx(i === marcado && "font-bold text-tinta")}>{INICIAL[d.abr] ?? d.abr}</span>)}
    </span>
  );
}

/** El día entero como un bloque de pie: lleno donde trabaja. De 7 a 21, el rango en que abren las tiendas. */
const DIA = { desde: 7, hasta: 21 };
export function BloquesDeLaSemana({ turnos, fuera, almuerza, porDia, distintos, clase, tipo = null }: {
  turnos: readonly ({ entrada: number; salida: number } | null)[];
  /** Días en que no está en la sede: van punteados, no como descanso. */
  fuera?: readonly boolean[];
  /** Días cuyo turno lleva almuerzo: el sello se asoma por la esquina del día. */
  almuerza?: readonly boolean[];
  porDia?: readonly (SeSuma | null)[];
  /** Días que no siguen su horario de siempre: la esquina va en el turno, con el color de su letra, y en un descanso, en la casilla. */
  distintos?: readonly boolean[];
  clase?: string;
  /** El elegido en el filtro: los otros se quedan, sin color. */
  tipo?: TipoDeTurno | null;
}) {
  return (
    <span aria-hidden className="grid grid-cols-7 gap-1">
      {turnos.map((t, i) => {
        const pos = t && enElEje(DIA, t.entrada, t.salida > t.entrada ? t.salida : DIA.hasta);
        const suyo = t && tipoDeTurno(t.entrada, t.salida);
        return (
          <span key={i} className="relative h-8">
            <span className={cx("absolute inset-0 overflow-hidden rounded-md", fuera?.[i] ? "border border-dashed border-sand" : "bg-sand/70")}>
            {suyo && pos && <span className={cx("absolute inset-x-0 overflow-hidden rounded-md", clase ?? (tipo === null || tipo === suyo ? CLASE_DEL_TURNO[suyo] : "bg-taupe/30"))} style={{ top: pos.left, height: pos.width }}>
              {distintos?.[i] && <MarcaDeDistinto className="absolute left-0 top-0 h-2 w-2" />}
              {/* Un turno muy corto no tiene alto para el ícono. */}
              {porDia?.[i] && t.salida - t.entrada >= 5 && <span className="flex h-full items-center justify-center"><IconoDeQuienSeSuma quien={porDia[i]} escrito className="h-2.5 w-2.5" /></span>}
            </span>}
            {!suyo && distintos?.[i] && <MarcaDeDistinto className="absolute left-0 top-0 h-2 w-2 text-taupe" />}
            </span>
            {suyo && almuerza?.[i] && <SelloDeAlmuerzo tam="chico" esquina apagado={tipo !== null && tipo !== suyo} />}
          </span>
        );
      })}
    </span>
  );
}
