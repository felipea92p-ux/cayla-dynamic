"use client";

import { ArrowLeftRight, Moon, Plane } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { Cargando } from "@/components/cargando";
import { HorasDelTurno } from "@/components/horarios/piezas";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { cx } from "@/components/ui/cx";
import { Insignia } from "@/components/ui/insignia";
import { aDecimal } from "@/lib/admin/almacen";
import { diaYFecha } from "@/lib/admin/horario-en-fechas";
import { horaCorta } from "@/lib/admin/vista-horarios";
import {
  armarEquipo, diaDelEquipo, diaInicial, diasConCambio, porQueNoSeCambia, type DiaDeAlguien, type FilaDelEquipo, type PersonaDelEquipo,
} from "@/lib/equipo-semana";
import type { DiaDeMiSemana } from "@/lib/mi-semana";
import { DIAS_ADELANTE } from "@/lib/pedidos-turno";
import { useAlDia } from "@/lib/tiempo-real";
import { CLASE_DEL_TURNO, NOMBRE_DEL_TURNO, TIPOS_DE_TURNO, tipoDeTurno } from "@/lib/turno-color";

/**
 * «Todo el equipo», en «Lo mío · Mis turnos» (ADR 0011, punto 9; 0662).
 *
 * QUÉ PROMETE · la semana de su sede como la ve su líder en Horarios: una fila por persona, una columna por día y los mismos colores. Al tocar
 *               un día, abajo sale quién viene, quién descansa y a quién puede pedirle un cambio.
 * QUÉ ASUME   · la base ya decidió qué se puede mostrar y con quién se puede cambiar. Nada de eso se repite aquí.
 * NO HACE     · cambiar turnos, sumar horas de las demás ni decir por qué falta alguien.
 *
 * La misma tabla en el teléfono y en el escritorio: en 375 px la entrada va sobre la salida y caben los siete días. Un día a la vez obligaría a
 * recordar los otros seis para encontrar con quién cambiar.
 */
type Cliente = ReturnType<typeof createAdminSupabaseClient>;

export interface DatosDelEquipo {
  /** null: cargando, o la base no lo ofrece (la 0662 sin pegar). */
  personas: PersonaDelEquipo[] | null;
  error: boolean;
  releer: () => void;
}

/** Lo leído se queda con su lunes: al cambiar de semana no se pinta la anterior como si fuera la nueva. */
export function useTuEquipo(supabase: Cliente, lunes: string): DatosDelEquipo & { lunes: string | null } {
  const [leido, setLeido] = useState<{ lunes: string; personas: PersonaDelEquipo[] | null; error: boolean } | null>(null);
  const [vuelta, setVuelta] = useState(0);
  const releer = useCallback(() => setVuelta((n) => n + 1), []);
  // Sin temas, igual que «Tu semana»: ver useMiSemana.
  useAlDia([], releer);

  useEffect(() => {
    let vivo = true;
    void (async () => {
      const { data, error } = await supabase.rpc("fn_horario_del_equipo", { p_lunes: lunes });
      if (!vivo) return;
      // Una relectura que falla no borra lo que ya se estaba mirando.
      setLeido((antes) => error
        ? { lunes, personas: antes?.personas ?? null, error: antes?.lunes !== lunes }
        : { lunes, personas: armarEquipo((data as FilaDelEquipo[] | null) ?? []), error: false });
    })();
    return () => { vivo = false; };
  }, [supabase, lunes, vuelta]);

  return { lunes: leido?.lunes ?? null, personas: leido?.personas ?? null, error: leido?.error ?? false, releer };
}

const ABREVIADO = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const dow = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const COLUMNAS = "grid grid-cols-[minmax(3.4rem,1.1fr)_repeat(7,minmax(0,1fr))] items-stretch gap-1 @[40rem]:grid-cols-[minmax(8rem,1.3fr)_repeat(7,minmax(0,1fr))] @[40rem]:gap-1.5";
/** Un turno sin hora de salida se pinta como si llegara al cierre, igual que en Horarios. */
const HASTA_EL_CIERRE = 21;
const claseDe = (entrada: string, salida: string | null) => CLASE_DEL_TURNO[tipoDeTurno(aDecimal(entrada), salida ? aDecimal(salida) : HASTA_EL_CIERRE)];
const horas = (entrada: string, salida: string | null) => `${horaCorta(aDecimal(entrada))}–${salida ? horaCorta(aDecimal(salida)) : "…"}`;

const EN_VOZ: Record<Exclude<DiaDeAlguien["estado"], "turno">, string> = {
  descanso: "descansa", vacaciones: "de vacaciones", motivo_personal: "no viene, motivo personal", sin_horario: "sin horario",
};

export function TuEquipo({ datos, semana, hoy, alPedir }: {
  datos: ReturnType<typeof useTuEquipo>;
  /** Su propia semana: de ahí salen las fechas y los feriados. */
  semana: DiaDeMiSemana[];
  hoy: string;
  alPedir: (fecha: string, companeraId: string) => void;
}) {
  const fechas = useMemo(() => semana.map((d) => d.fecha), [semana]);
  const [tocado, setTocado] = useState<string | null>(null);
  const personas = datos.personas;
  const conCambio = useMemo(() => diasConCambio(personas ?? []), [personas]);

  if (datos.error) return <BannerAviso variante="alerta">No se pudo leer el horario del equipo. Vuelve a intentarlo en un momento.</BannerAviso>;
  if (personas === null || datos.lunes !== fechas[0]) return <Cargando />;

  const elegido = tocado && fechas.includes(tocado) ? tocado : diaInicial(personas, fechas, hoy);
  const dia = diaDelEquipo(personas, elegido);
  const feriado = semana.find((d) => d.fecha === elegido)?.feriado;
  const sinCambio = porQueNoSeCambia(dia, elegido, hoy, DIAS_ADELANTE);

  return (
    <div className="flex flex-col gap-4">
      <div role="table" aria-label="Turnos de la semana, por persona" className="@container flex flex-col gap-1">
        <div role="row" className={COLUMNAS}>
          <span role="columnheader" className="sr-only !static">Persona</span>
          {fechas.map((f) => (
            <div key={f} role="columnheader" aria-current={f === hoy ? "date" : undefined} className="min-w-0">
              {/* receta-propia: es el encabezado de una columna que además elige el día, no un filtro de una lista */}
              <button type="button" aria-pressed={f === elegido} onClick={() => setTocado(f)}
                aria-label={`${ABREVIADO[dow(f)]} ${Number(f.slice(8))}${f === hoy ? ", hoy" : ""}${conCambio.has(f) ? ", puedes pedir un cambio" : ""}`}
                className={cx("flex min-h-12 w-full flex-col items-center justify-center rounded-lg text-xs leading-tight transition-colors",
                  // receta-propia: se enciende como el día elegido de Horarios en el teléfono, con su fecha adentro
                  f === elegido ? "bg-tinta text-crema" : f === hoy ? "text-tinta ring-1 ring-inset ring-borde-control" : "text-taupe hover:bg-sand/50")}>
                <span>{ABREVIADO[dow(f)]}</span>
                <span className="text-sm font-semibold tabular-nums">{Number(f.slice(8))}</span>
                <ArrowLeftRight aria-hidden className={cx("h-3 w-3", !conCambio.has(f) && "invisible")} />
              </button>
            </div>
          ))}
        </div>
        {personas.map((p) => (
          <div key={p.id} role="row" className={cx(COLUMNAS, "rounded-lg py-0.5", p.soyYo && "bg-hueso")}>
            <div role="rowheader" title={p.nombre} className="flex min-w-0 flex-col justify-center pl-1 text-xs leading-tight @[40rem]:text-sm">
              <span className={cx("line-clamp-2 break-words", p.soyYo ? "font-semibold" : "font-medium")}>{p.soyYo ? "Tú" : p.corto}</span>
              {p.esLider && <span className="text-[11px] font-normal text-taupe">Líder</span>}
            </div>
            {fechas.map((f) => <Casilla key={f} dia={p.dias.get(f)} elegida={f === elegido} alTocar={() => setTocado(f)} />)}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-taupe">
        {TIPOS_DE_TURNO.map((t) => (
          <span key={t} className="inline-flex items-center gap-1.5"><span aria-hidden className={cx("h-3.5 w-3.5 rounded-[5px]", CLASE_DEL_TURNO[t])} />{NOMBRE_DEL_TURNO[t]}</span>
        ))}
        <span className="inline-flex items-center gap-1.5"><Moon aria-hidden className="h-3.5 w-3.5" />Descansa</span>
        {conCambio.size > 0 && <span className="inline-flex items-center gap-1.5"><ArrowLeftRight aria-hidden className="h-3.5 w-3.5" />Ese día puedes pedir un cambio</span>}
      </div>

      <section aria-label={`El equipo el ${diaYFecha(elegido)}`} className="flex flex-col gap-3 rounded-control bg-hueso p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-serif text-lg first-letter:uppercase">{diaYFecha(elegido)}</h3>
          <p className="text-sm"><span className="text-taupe">Tú: </span><strong>{dia.yo?.estado === "turno" && dia.yo.entrada ? horas(dia.yo.entrada, dia.yo.salida) : EN_VOZ[(dia.yo?.estado ?? "sin_horario") as keyof typeof EN_VOZ]}</strong></p>
        </div>
        {feriado && <Insignia tamano="sm" variante="neutral" className="self-start">Feriado: {feriado}</Insignia>}
        {dia.trabajan.length > 0 && (
          <ul className="flex flex-col divide-y divide-sand">
            {dia.trabajan.map((t) => (
              <li key={t.persona.id} className="flex min-h-11 items-center gap-3 py-1.5">
                <span aria-hidden className={cx("h-3.5 w-3.5 shrink-0 rounded-[5px]", claseDe(t.entrada, t.salida))} />
                {/* La hora bajo el nombre, no al lado: con el botón, en 375 px el nombre quedaba en «Mar…». */}
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="block truncate">{t.persona.corto}{t.persona.esLider && <span className="ml-1.5 text-xs text-taupe">Líder</span>}</span>
                  <span className="block text-sm tabular-nums text-taupe">{horas(t.entrada, t.salida)}</span>
                </span>
                {t.sePuedeCambiar && (
                  <Boton tamano="sm" onClick={() => alPedir(elegido, t.persona.id)} aria-label={`Pedirle a ${t.persona.corto} cambiar el turno`}>Pedir cambio</Boton>
                )}
              </li>
            ))}
          </ul>
        )}
        {dia.descansan.length > 0 && <Renglon icono={Moon} que="Descansan">{dia.descansan.map((p) => p.corto).join(", ")}</Renglon>}
        {dia.noVienen.length > 0 && <Renglon icono={Plane} que="No vienen">{dia.noVienen.map((x) => `${x.persona.corto} (${x.porque})`).join(", ")}</Renglon>}
        {sinCambio && <p className="text-sm text-taupe">{sinCambio}</p>}
      </section>
    </div>
  );
}

function Renglon({ icono: Icono, que, children }: { icono: typeof Moon; que: string; children: string }) {
  return (
    <p className="flex items-start gap-2 text-sm text-taupe">
      <Icono aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <span><span className="font-medium text-tinta">{que}:</span> {children}</span>
    </p>
  );
}

/** Tocar una casilla elige su día. Fuera del tabulador: con teclado se llega por el encabezado, que hace lo mismo. */
function Casilla({ dia, elegida, alTocar }: { dia: DiaDeAlguien | undefined; elegida: boolean; alTocar: () => void }) {
  const turno = dia?.estado === "turno" && dia.entrada ? { entrada: dia.entrada, salida: dia.salida } : null;
  const estado = dia?.estado ?? "sin_horario";
  return (
    <div role="cell" className="min-w-0">
      <button type="button" tabIndex={-1} onClick={alTocar}
        aria-label={turno ? horas(turno.entrada, turno.salida) : EN_VOZ[(estado === "turno" ? "sin_horario" : estado) as keyof typeof EN_VOZ]}
        className={cx("flex h-10 w-full min-w-0 items-center justify-center rounded-[9px] text-[11px] font-semibold leading-tight tabular-nums @[40rem]:text-[13px]",
          turno ? claseDe(turno.entrada, turno.salida) : estado === "descanso" ? "bg-sand/40 text-taupe" : "border border-dashed border-taupe/50 font-normal text-taupe",
          elegida && "outline outline-1 outline-offset-1 outline-taupe")}>
        {turno ? <HorasDelTurno entrada={aDecimal(turno.entrada)} salida={turno.salida ? aDecimal(turno.salida) : null} />
          : estado === "descanso" ? <Moon aria-hidden className="h-3.5 w-3.5" />
          : estado === "vacaciones" ? "Vac." : estado === "motivo_personal" ? "No viene" : ""}
      </button>
    </div>
  );
}
