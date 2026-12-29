"use client";

// ============================================================================
// HojaDePersona — en el teléfono, el horario base de una persona: se tocan los días y después la hora
// ============================================================================
// Es la tabla de la computadora hecha para un pulgar (ADR 0010, punto 6: el teléfono es otro diseño). Arrastrar es bajar por la página, así
// que los días se tocan de a uno, y la hora se pone con un toque —los turnos que ya usa la sede— o con el reloj del teléfono.
//
// Solo elige. Qué se cambia, los avisos y guardar son los mismos de la computadora: vienen en `pie`.
// ============================================================================

import { useState, type ReactNode } from "react";
import { Boton } from "@/components/ui/boton";
import { Campo } from "@/components/ui/campo";
import { cx } from "@/components/ui/cx";
import { nombreDelTramo } from "@/lib/admin/edicion-semana";
import { SEMANA_TIPO } from "@/lib/admin/horario-base";
import { DIAS_SEMANA } from "@/lib/admin/horario-en-fechas";
import { aHHMM } from "@/lib/admin/sugerencia-entrada";
import type { Turno } from "@/lib/admin/sugerencia-turnos";
import { horaCorta } from "@/lib/admin/vista-horarios";
import { lista } from "@/lib/disponibilidad";
import { CLASE_DEL_TURNO, tipoDeTurno } from "@/lib/turno-color";

const enMinutos = (hm: string) => { const [h, m] = hm.split(":").map(Number); return h * 60 + m; };
/** «lun a mié», «mar y jue». */
function losElegidos(i: readonly number[]): string {
  const abr = DIAS_SEMANA.map((d) => d.corto);
  return i.length > 1 && i[i.length - 1] - i[0] === i.length - 1 ? nombreDelTramo({ desde: i[0], hasta: i[i.length - 1] }, abr) : lista(i.map((n) => abr[n].toLowerCase()));
}

export function HojaDePersona({ semana, usados, seEdita, alPoner, alAbrir, pie }: {
  /** De lunes a domingo, con lo que está sin guardar puesto; en horas decimales. */
  semana: readonly ({ entrada: number; salida: number } | null)[];
  /** Los turnos que más se repiten en la sede. */
  usados: readonly Turno[];
  seEdita: boolean;
  /** Cambia esos días, sin guardar. Devuelve lo que conviene decir, o "". */
  alPoner: (dias: string[], turno: Turno | null) => string;
  /** Su ventana completa. */
  alAbrir: () => void;
  pie: ReactNode;
}) {
  const [elegidos, setElegidos] = useState<ReadonlySet<number>>(new Set());
  const [escritas, setEscritas] = useState<{ entra: string; sale: string } | null>(null);
  const [dicho, setDicho] = useState("");
  const dias = [...elegidos].sort((a, b) => a - b);
  // Las horas nacen puestas: Safari pinta una hora vacía como si estuviera escrita, y cambiar solo una parte la dejaba a medias (turno-habitual.ts).
  const deAhora = dias.map((i) => semana[i]).find((t) => t !== null) ?? (usados[0] && { entrada: usados[0].entrada / 60, salida: usados[0].salida / 60 });
  const horas = escritas ?? { entra: deAhora ? aHHMM(deAhora.entrada * 60) : "", sale: deAhora ? aHHMM(deAhora.salida * 60) : "" };
  const poner = (turno: Turno | null) => setDicho(alPoner(dias.map((i) => SEMANA_TIPO[i]), turno));
  const tocar = (i: number) => {
    const n = new Set(elegidos);
    if (!n.delete(i)) n.add(i);
    setElegidos(n);
    setEscritas(null);
    setDicho("");
  };
  function ponerLoEscrito() {
    if (!horas.entra || !horas.sale) return setDicho("Escribe la entrada y la salida completas.");
    const turno = { entrada: enMinutos(horas.entra), salida: enMinutos(horas.sale) };
    if (turno.salida <= turno.entrada) return setDicho("La salida va después de la entrada.");
    poner(turno);
  }

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Elige los días" className="grid grid-cols-7 gap-1.5">
        {semana.map((t, i) => (
          // receta-propia: no filtra nada; es un día con el color y las horas de su turno, y <Filtro> lo pintaría de tinta al elegirlo
          <button key={SEMANA_TIPO[i]} type="button" disabled={!seEdita} aria-pressed={elegidos.has(i)} onClick={() => tocar(i)}
            aria-label={`${DIAS_SEMANA[i].corto}: ${t ? `${horaCorta(t.entrada)} a ${horaCorta(t.salida)}` : "descansa"}`}
            className="group block rounded-xl">
            {/* El color va adentro y no en el botón: con el vidrio, un botón que se aprieta se pinta como filtro. */}
            <span className={cx("flex min-h-19 flex-col items-center justify-between rounded-xl py-1.5 text-[11px] leading-tight tabular-nums",
              t ? CLASE_DEL_TURNO[tipoDeTurno(t.entrada, t.salida)] : "bg-sand/70 text-taupe", elegidos.has(i) && "outline outline-2 outline-offset-2 outline-rojo")}>
              <span className="text-[13px] font-semibold">{DIAS_SEMANA[i].corto}</span>
              {t ? <span>{horaCorta(t.entrada)}<br />{horaCorta(t.salida)}</span> : <span>libre</span>}
            </span>
          </button>
        ))}
      </div>
      {seEdita && (dias.length === 0 ? <p className="text-sm text-taupe">Toca los días que cambian.</p> : (
        <div className="space-y-2.5">
          <p className="text-sm text-taupe">Hora para {losElegidos(dias)}</p>
          <div className="flex flex-wrap gap-2">
            {usados.map((t) => {
              const e = t.entrada / 60, s = t.salida / 60;
              return (
                <Boton key={`${t.entrada}-${t.salida}`} className="inline-flex min-h-11 items-center gap-2 tabular-nums" onClick={() => poner(t)}>
                  <span aria-hidden className={cx("h-3.5 w-3.5 rounded-[5px]", CLASE_DEL_TURNO[tipoDeTurno(e, s)])} />{horaCorta(e)}–{horaCorta(s)}
                </Boton>
              );
            })}
            <Boton className="min-h-11" onClick={() => poner(null)}>Descanso</Boton>
          </div>
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); ponerLoEscrito(); }}>
            <div className="min-w-0 flex-1"><Campo etiqueta="Entrada" type="time" value={horas.entra} onChange={(e) => setEscritas({ ...horas, entra: e.target.value })} /></div>
            <div className="min-w-0 flex-1"><Campo etiqueta="Salida" type="time" value={horas.sale} onChange={(e) => setEscritas({ ...horas, sale: e.target.value })} /></div>
            <Boton type="submit">Poner</Boton>
          </form>
        </div>
      ))}
      <p role="status" className={cx("text-[13px] text-taupe", !dicho && "sr-only")}>{dicho}</p>
      {pie && <div className="border-t border-sand pt-4">{pie}</div>}
      <p className="border-t border-sand pt-3 text-sm"><Boton variante="enlace" onClick={alAbrir}>Horarios anteriores, puesto y días ya trabajados</Boton></p>
    </div>
  );
}
