"use client";

// Un día abierto: arriba cuántas hay en piso cada hora, debajo la barra de cada quien sobre el mismo eje (ADR 0010).
//
// Lo marcado de verdad en el terminal se dibuja aparte del plan, como una línea al pie de la barra: son dos cosas y
// mezclarlas haría parecer cumplido lo que solo estaba planificado.

import { Moon, Package } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { cx } from "@/components/ui/cx";
import type { CeldaConNombres } from "@/lib/admin/semana-con-nombres";
import { enElEje, horaCorta, vozDeLaCelda, yaPaso, type Ahora, type DiaVista, type Eje } from "@/lib/admin/vista-horarios";
import { CLASE_DEL_TURNO, tipoDeTurno } from "@/lib/turno-color";
import { NOMBRE_DE_QUIEN_SE_SUMA, type SeSuma } from "@/lib/admin/quienes-se-suman";
import { Circulo, EsquinaSinLider, IconoAlmuerzo, IconoDeQuienSeSuma, SelloDeAlmuerzo, TRAMO_DE_ALMUERZO, claseDeHora } from "./piezas";

export interface Tramo { desde: number; hasta: number }

export interface BarraDelDia {
  id: string;
  nombre: string;
  lider: boolean;
  aparte?: string;
  entrada: number;
  salida: number;
  almuerzo: Tramo | null;
  /** Su turno lleva almuerzo, se sepa o no a qué hora. */
  almuerza?: boolean;
  /** Por honorarios o en preselección ese día. */
  seSuma?: SeSuma | null;
  almacen: Tramo[];
  /** Lo marcado en el terminal con «Voy a almacén». */
  marcado: Tramo[];
  /** Horas netas del día, ya con su palabra: «6.5 h». */
  horas: string;
}

const FILA = "grid grid-cols-[8.5rem_minmax(0,1fr)_3.25rem] items-center gap-2.5";

export function BarrasDelDia({ dia, eje, ahora, elegida, alElegirHora, barras, descansan, alTocarPersona, alTocarBarra }: {
  dia: DiaVista;
  eje: Eje;
  ahora: Ahora;
  elegida: number | null;
  alElegirHora: (hora: number) => void;
  barras: BarraDelDia[];
  /** Quien no viene: al tocarla se le pone turno. */
  descansan: { id: string; nombre: string }[];
  alTocarPersona: (id: string) => void;
  /** Sin esto (quien solo mira) las barras no se tocan. */
  alTocarBarra?: (id: string) => void;
}) {
  const banda = elegida !== null ? dia.celdas[elegida] : null;
  const raya = dia.hoy && ahora.hora > eje.desde && ahora.hora < eje.hasta ? enElEje(eje, ahora.hora, ahora.hora).left : null;
  return (
    <div className="mt-2 flex flex-col gap-1.5">
      <div className={FILA}>
        <span />
        <div className="grid gap-0.5" style={{ gridTemplateColumns: `repeat(${dia.celdas.length}, minmax(0, 1fr))` }}>
          {dia.celdas.map((c: CeldaConNombres, i) => (
            <div key={c.desde} className="flex flex-col gap-1">
              <span className="text-center text-[11px] tabular-nums text-taupe">{horaCorta(c.desde)}</span>
              {c.fuera ? <span className="h-9" /> : (
                <button type="button" aria-current={elegida === i ? "true" : undefined} aria-label={vozDeLaCelda(dia, c)} onClick={() => alElegirHora(i)}
                  className={cx("relative h-9 overflow-hidden rounded-[9px] text-sm font-bold tabular-nums hover:brightness-95",
                    claseDeHora(c, yaPaso(dia.iso, c.hasta, ahora)), elegida === i && "z-[1] outline outline-[3px] outline-offset-1 outline-tinta")}>
                  {c.enPiso}{c.sinLider && <EsquinaSinLider />}
                </button>
              )}
            </div>
          ))}
        </div>
        <span />
      </div>
      {barras.map((b) => {
        const tipo = tipoDeTurno(b.entrada, b.salida);
        const largo = b.salida - b.entrada;
        return (
          <div key={b.id} className={FILA}>
            <button type="button" onClick={() => alTocarPersona(b.id)} title={`Ver la semana de ${b.nombre}`} className="flex min-w-0 items-center gap-2 text-left text-sm hover:underline">
              <Circulo nombre={b.nombre} lider={b.lider} aparte={Boolean(b.aparte)} />
              <span className="min-w-0 truncate">
                {b.nombre}
                {b.seSuma ? <span className="flex items-center gap-1 text-[11px] text-taupe"><IconoDeQuienSeSuma quien={b.seSuma} escrito className="h-3 w-3 text-pizarra" /><span className="truncate">{NOMBRE_DE_QUIEN_SE_SUMA[b.seSuma]}</span></span>
                  : b.aparte && <span className="block truncate text-[11px] text-taupe">{b.aparte}</span>}
              </span>
            </button>
            <div className="relative h-9 rounded-[9px] bg-papel">
              {banda && <span aria-hidden className="absolute inset-y-0 bg-sand/70" style={enElEje(eje, banda.desde, banda.hasta)} />}
              <button type="button" disabled={!alTocarBarra} onClick={() => alTocarBarra?.(b.id)}
                aria-label={`${b.nombre}, de ${horaCorta(b.entrada)} a ${horaCorta(b.salida)}${b.almuerzo ? `, almuerza a las ${horaCorta(b.almuerzo.desde)}` : b.almuerza ? ", con almuerzo" : ""}${b.almacen.length ? `, en almacén ${b.almacen.map((a) => `de ${horaCorta(a.desde)} a ${horaCorta(a.hasta)}`).join(" y ")}` : ""}${alTocarBarra ? ". Cambiar" : ""}`}
                className={cx("absolute inset-y-0 flex items-center justify-between gap-2 overflow-hidden rounded-[9px] pl-2.5 pr-2.5 text-left text-[13px] font-semibold tabular-nums enabled:hover:brightness-95 disabled:cursor-default",
                  CLASE_DEL_TURNO[tipo], b.aparte && "opacity-60")}
                style={enElEje(eje, b.entrada, b.salida)}>
                <span className="whitespace-nowrap">{largo >= 2.5 ? `${horaCorta(b.entrada)} – ${horaCorta(b.salida)}` : horaCorta(b.entrada)}</span>
                {/* Con hora, el almuerzo se dibuja en su sitio dentro de la barra. */}
                {b.almuerza && !b.almuerzo && largo >= 4 && <SelloDeAlmuerzo />}
              </button>
              {b.almacen.map((a) => (
                <span key={a.desde} aria-hidden title={`Almacén ${horaCorta(a.desde)} – ${horaCorta(a.hasta)}`} className="pointer-events-none absolute inset-y-1 grid place-items-center rounded-md bg-azul text-crema" style={enElEje(eje, a.desde, a.hasta)}>
                  <Package className="h-4 w-4" />
                </span>
              ))}
              {b.almuerzo && (
                <span aria-hidden title={`Almuerzo ${horaCorta(b.almuerzo.desde)} – ${horaCorta(b.almuerzo.hasta)}`} className={cx("pointer-events-none absolute inset-y-1 grid place-items-center rounded-md", TRAMO_DE_ALMUERZO)} style={enElEje(eje, b.almuerzo.desde, b.almuerzo.hasta)}>
                  <IconoAlmuerzo className="h-4 w-4" />
                </span>
              )}
              {b.marcado.map((a) => (
                <span key={`m${a.desde}`} title={`Marcó almacén en el terminal: ${horaCorta(a.desde)} – ${horaCorta(a.hasta)}`} className="absolute bottom-0 h-[3px] rounded-full bg-azul" style={enElEje(eje, a.desde, a.hasta)} />
              ))}
              {raya && <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-rojo" style={{ left: raya }} />}
            </div>
            <span className="text-right text-sm font-medium tabular-nums">{b.horas}</span>
          </div>
        );
      })}
      {descansan.length > 0 && (
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-taupe">
          <Moon aria-hidden className="h-4 w-4" /><span className="font-medium text-tinta">No vienen:</span>
          {descansan.map((p) => alTocarBarra
            ? <Boton key={p.id} variante="secundario" tamano="sm" title={`Ponerle turno a ${p.nombre}`} onClick={() => alTocarBarra(p.id)}>{p.nombre}</Boton>
            : <span key={p.id}>{p.nombre}</span>)}
        </div>
      )}
    </div>
  );
}
