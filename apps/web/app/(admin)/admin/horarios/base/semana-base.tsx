"use client";

// ============================================================================
// SemanaBase — el horario base de una sede, con la misma tabla que Semana (ADR 0010, parte 3 de la semana editable)
// ============================================================================
// PROMETE: lo que le toca a cada persona una semana normal, sin fechas: de lunes a domingo, todas las semanas.
// ASUME:   que qué rige en cada fecha lo contesta horario-base.ts, y que la tabla solo dibuja (tabla-semana.tsx).
// NO HACE: mirar turnos puestos, feriados ni ausencias. Eso es de una semana en particular, y se ve en Semana. Por eso las columnas dicen
//          «Lun» y no «Lun 28»: es la diferencia entre las dos secciones, y tiene que verse.
// ============================================================================

import { hoyLima, leCorrespondeHorario, maximoSemanalPracticante, esRolEncargada, puedeVerTodasLasSedes, sumarDias } from "@cayla-dynamic/shared";
import { useState, type ReactNode } from "react";
import { CabeceraHorarios } from "@/components/horarios/cabecera-horarios";
import { FiltroDeTurnos } from "@/components/horarios/filtro-de-turnos";
import { SelectorDeSede } from "@/components/horarios/selector-de-sede";
import { cumpleJornada } from "@/lib/admin/borrador-semana";
import { aDecimal } from "@/lib/admin/almacen";
import { cuantasHacen, haceTurno } from "@/lib/admin/filtro-de-turno";
import { baseEl, diaTipo, SEMANA_TIPO, type Dia, type PorDia } from "@/lib/admin/horario-base";
import { DIAS_SEMANA } from "@/lib/admin/horario-en-fechas";
import { horasEntre, horarioVigente, type HorarioTramo } from "@/lib/admin/jornada-esperada";
import { diaCorto, fueraDeSusFechas, type Ventanas } from "@/lib/admin/ventanas-horario";
import { baseEsAlmacen, type PeriodoBase } from "@/lib/puestos-resueltos";
import type { TipoDeTurno } from "@/lib/turno-color";
import { lista } from "@/lib/disponibilidad";
import { horasTexto } from "@/components/horarios/semana-persona";
import { BloquesDeLaSemana, SieteDias } from "@/components/horarios/vista-telefono";
import { cx } from "@/components/ui/cx";
import { enOrden, TablaSemana, type CasillaSemana, type DiaDeLaTabla, type FilaSemana } from "../tabla-semana";

export interface SedeDeLaBase { id: string; codigo: string; nombre: string; tipo: string | null; ciudad: string | null }
export interface PersonaDeLaBase {
  id: string; nombres: string; apellidos: string; rol: string; sede_base_id: string; es_encargada_piso: boolean;
  tipo_vinculo: string; practicante_modalidad: string | null; personal_direccion: boolean;
}

export const DIAS_SIN_FECHA: DiaDeLaTabla[] = DIAS_SEMANA.map((d, i) => ({ iso: SEMANA_TIPO[i], abr: d.corto, num: "", hoy: false }));
export const corto = (p: Pick<PersonaDeLaBase, "nombres" | "apellidos">) => `${p.nombres.split(" ")[0]}${p.apellidos ? ` ${p.apellidos[0]}.` : ""}`;

/** Una fila de la tabla, con sus siete días en horas decimales: lo que miran el filtro y el dibujo del teléfono. */
type FilaDeLaBase = FilaSemana & { semana: ({ entrada: number; salida: number } | null)[] };

/** Los contratos que terminan dentro de este plazo se dicen en la fila: es la ventana de Contratos. */
const AVISAR_ANTES = 60;

export function SemanaBase({ rol, sedes, personas, tramos, ventanas, jornadas, bases, enPreseleccion, celular, sede, alElegirSede, alAbrir, ayuda, children }: {
  rol: string | null;
  sedes: readonly SedeDeLaBase[];
  /** Las que quien mira puede cambiar. */
  personas: readonly PersonaDeLaBase[];
  /** Los horarios de cada una que rigen hoy o empiezan después. */
  tramos: ReadonlyMap<string, HorarioTramo[]>;
  ventanas: Ventanas;
  /** La jornada que fijó DO (0584). */
  jornadas: ReadonlyMap<string, number>;
  /** Periodos en que su puesto base es el almacén (0588). */
  bases: ReadonlyMap<string, PeriodoBase[]> | null;
  enPreseleccion: (personaId: string) => boolean;
  celular: boolean;
  sede: string;
  alElegirSede: (id: string) => void;
  /** Su ventana: el horario completo, los anteriores, su puesto y los días ya trabajados. */
  alAbrir: (personaId: string) => void;
  ayuda: ReactNode;
  /** Lo que va entre los filtros y la tabla. */
  children?: ReactNode;
}) {
  const hoy = hoyLima();
  const [tipo, setTipo] = useState<TipoDeTurno | null>(null);

  const suyas = personas.filter((p) => p.sede_base_id === sede);
  const suBase = (p: PersonaDeLaBase, fecha: string) => baseEl(tramos.get(p.id) ?? [], fecha);
  // Quien cobra por honorarios y dirección no llevan horario. Si igual tienen uno cargado, está rigiendo: se ve en la tabla.
  const conHorario = suyas.filter((p) => leCorrespondeHorario(p.tipo_vinculo, p.personal_direccion) || tramos.has(p.id));
  const sinHorarioFijo = suyas.filter((p) => !conHorario.includes(p));

  const fila = (p: PersonaDeLaBase): FilaDeLaBase => {
    const base = suBase(p, hoy), rige = horarioVigente(tramos.get(p.id) ?? [], hoy);
    const v = ventanas.get(p.id);
    const almacen = bases !== null && baseEsAlmacen(bases.get(p.id) ?? [], hoy) ? "todo el turno" : null;
    const casillas = SEMANA_TIPO.map((iso): CasillaSemana => {
      const d = base?.[diaTipo(iso)];
      return d ? { tipo: "turno", entrada: d.e, salida: d.s, almacen, almuerza: d.r > 0 } : { tipo: base ? "descanso" : "sin_turno" };
    });
    const porEntrar = fueraDeSusFechas(v, hoy) === "antes";
    const falta = !base && !porEntrar;
    return {
      id: p.id, nombre: `${p.nombres} ${p.apellidos}`.trim(), corto: corto(p), lider: esRolEncargada(p.rol) || p.es_encargada_piso,
      aparte: enPreseleccion(p.id) ? "preselección" : undefined, casillas, horas: horasDe(p, base ?? {}, jornadas),
      fechas: porEntrar ? `entra el ${diaCorto(v!.desde!, hoy)}` : v?.hasta && v.hasta <= sumarDias(hoy, AVISAR_ANTES) ? `hasta el ${diaCorto(v.hasta, hoy)}`
        : rige ? `desde el ${diaCorto(rige.vigente_desde, hoy)}` : "",
      pendiente: falta ? "Falta su horario" : undefined,
      semana: SEMANA_TIPO.map((iso) => { const d = base?.[diaTipo(iso)]; return d ? { entrada: aDecimal(d.e), salida: aDecimal(d.s) } : null; }),
    };
  };
  const filas = conHorario.map(fila);
  const aLaVista = filas.filter((f) => haceTurno(f.semana, tipo));

  return (
    <>
      <CabeceraHorarios
        seccion="base"
        descripcion="Lo que le toca a cada persona todas las semanas. Los cambios de un día van en Semana."
        ayuda={ayuda}
        controles={puedeVerTodasLasSedes(rol) ? <SelectorDeSede sedes={sedes} elegida={sede} alElegir={alElegirSede} /> : undefined}
      />
      <FiltroDeTurnos elegido={tipo} cuantas={cuantasHacen(filas.map((f) => f.semana))} alElegir={setTipo} className="mb-4" />
      {children}
      {conHorario.length === 0 ? <p className="text-sm text-taupe">Aquí nadie lleva horario base.</p>
        : aLaVista.length === 0 ? <p className="text-sm text-taupe">Nadie hace ese turno en esta sede.</p>
        : celular ? <ListaTelefono filas={aLaVista} tipo={tipo} alAbrir={alAbrir} /> : (
          <section aria-label="Horario base, por persona">
            <TablaSemana dias={DIAS_SIN_FECHA} filas={aLaVista} tipo={tipo} alTocarPersona={alAbrir} alTocarCasilla={alAbrir} />
          </section>
        )}
      {sinHorarioFijo.length > 0 && (
        <p className="mt-4 text-[13px] text-taupe">
          Sin horario fijo: {lista(sinHorarioFijo.map((p) => `${corto(p)} (${p.personal_direccion ? "dirección" : "por honorarios"})`))}.
        </p>
      )}
    </>
  );
}

/** El teléfono: siete horas escritas no caben en 390 px, así que cada día es un bloque de pie, arriba mañana y abajo tarde. */
function ListaTelefono({ filas, tipo, alAbrir }: { filas: readonly FilaDeLaBase[]; tipo: TipoDeTurno | null; alAbrir: (id: string) => void }) {
  return (
    <>
      {/* Pegadas arriba al bajar: sin su letra, un bloque no dice qué día es. */}
      <div className="sticky top-16 z-[2] -mx-1 rounded-control bg-crema px-1 py-1.5"><SieteDias dias={DIAS_SIN_FECHA} /></div>
      <ul>
        {enOrden(filas).map((f) => (
          <li key={f.id} className="border-t border-sand">
            <button type="button" onClick={() => alAbrir(f.id)} title={`Cambiar el horario de ${f.nombre}`} className="block w-full space-y-2 py-3 text-left">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0"><span className="block truncate text-[15px] font-medium">{f.corto}</span>{(f.aparte || f.fechas) && <span className="block text-xs text-taupe">{[f.aparte, f.fechas].filter(Boolean).join(", ")}</span>}</span>
                <span className={cx("shrink-0 text-sm font-semibold tabular-nums", f.horas.pasa48 && "text-rojo-profundo")}>{horasTexto(f.horas.horas)}</span>
              </span>
              <BloquesDeLaSemana turnos={f.semana} almuerza={f.casillas.map((c) => c.tipo === "turno" && Boolean(c.almuerza))} tipo={tipo} />
              {f.pendiente && <span className="block text-xs font-medium text-ambar">{f.pendiente}</span>}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Las horas de su semana contra lo que le toca: el máximo de su modalidad si es practicante; si no, la jornada que fijó DO. */
export function horasDe(p: PersonaDeLaBase, semana: PorDia, jornadas: ReadonlyMap<string, number>) {
  const porDia = Object.entries(semana).map(([d, v]: [string, Dia]) => ({ fecha: d, horas: horasEntre(v.e, v.s, v.r) }));
  const total = porDia.reduce((n, d) => n + d.horas, 0);
  const cumple = cumpleJornada(total, maximoSemanalPracticante(p.tipo_vinculo, p.practicante_modalidad) ?? jornadas.get(p.id) ?? null, porDia);
  // A dirección la ley la excluye de la jornada máxima (D.S. 007-2002-TR, art. 5).
  return p.personal_direccion ? { ...cumple, pasa48: false } : cumple;
}
