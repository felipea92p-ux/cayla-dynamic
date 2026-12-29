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
import { baseEl, diaTipo, fechasQueCambian, queCambia, SEMANA_TIPO, type Dia, type PorDia } from "@/lib/admin/horario-base";
import { DIAS_SEMANA } from "@/lib/admin/horario-en-fechas";
import { horasEntre, horarioVigente, type HorarioTramo } from "@/lib/admin/jornada-esperada";
import { diaCorto, fueraDeSusFechas, type Ventanas } from "@/lib/admin/ventanas-horario";
import { baseEsAlmacen, type PeriodoBase } from "@/lib/puestos-resueltos";
import type { TipoDeTurno } from "@/lib/turno-color";
import { lista } from "@/lib/disponibilidad";
import { horasTexto } from "@/components/horarios/semana-persona";
import { BloquesDeLaSemana, SieteDias } from "@/components/horarios/vista-telefono";
import { CampoSelect } from "@/components/ui/campo";
import { Conmutador } from "@/components/ui/conmutador";
import { cx } from "@/components/ui/cx";
import { horaCorta } from "@/lib/admin/vista-horarios";
import { enOrden, TablaSemana, type CasillaSemana, type DiaDeLaTabla, type FilaSemana } from "../tabla-semana";

export interface SedeDeLaBase { id: string; codigo: string; nombre: string; tipo: string | null; ciudad: string | null }
export interface PersonaDeLaBase {
  id: string; nombres: string; apellidos: string; rol: string; sede_base_id: string; es_encargada_piso: boolean;
  tipo_vinculo: string; practicante_modalidad: string | null; personal_direccion: boolean;
}

export const DIAS_SIN_FECHA: DiaDeLaTabla[] = DIAS_SEMANA.map((d, i) => ({ iso: SEMANA_TIPO[i], abr: d.corto, num: "", hoy: false }));
export const corto = (p: Pick<PersonaDeLaBase, "nombres" | "apellidos">) => `${p.nombres.split(" ")[0]}${p.apellidos ? ` ${p.apellidos[0]}.` : ""}`;

/** Una fila de la tabla, con sus siete días en horas decimales: lo que miran el filtro y el dibujo del teléfono. */
type FilaDeLaBase = FilaSemana & {
  semana: ({ entrada: number; salida: number } | null)[];
  /** «lun libre, sáb 10:00–20:00»: en el teléfono no cabe lo de antes tachado en cada día. */
  cambia: string;
};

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
  /** Desde qué fecha se mira: hoy, o el día en que cambia el horario de alguien. */
  const [mirada, setMirada] = useState(hoy);
  const [tipo, setTipo] = useState<TipoDeTurno | null>(null);

  const suyas = personas.filter((p) => p.sede_base_id === sede);
  const suBase = (p: PersonaDeLaBase, fecha: string) => baseEl(tramos.get(p.id) ?? [], fecha);
  // Quien cobra por honorarios y dirección no llevan horario. Si igual tienen uno cargado, está rigiendo: se ve en la tabla.
  const conHorario = suyas.filter((p) => leCorrespondeHorario(p.tipo_vinculo, p.personal_direccion) || tramos.has(p.id));
  const sinHorarioFijo = suyas.filter((p) => !conHorario.includes(p));
  const fechas = fechasQueCambian(new Map(conHorario.map((p) => [p.id, tramos.get(p.id) ?? []])), hoy);
  // Si la fecha que se miraba ya no cambia nada —otra persona la quitó, o se eligió otra sede—, se vuelve a hoy.
  const mira = fechas.some((f) => f.desde === mirada) ? mirada : hoy;
  const enFuturo = mira > hoy;

  const fila = (p: PersonaDeLaBase): FilaDeLaBase => {
    const base = suBase(p, mira), rige = horarioVigente(tramos.get(p.id) ?? [], mira);
    const previa = enFuturo ? suBase(p, sumarDias(mira, -1)) : base;
    const v = ventanas.get(p.id);
    const almacen = bases !== null && baseEsAlmacen(bases.get(p.id) ?? [], mira) ? "todo el turno" : null;
    const casillas = SEMANA_TIPO.map((iso): CasillaSemana => {
      const d = base?.[diaTipo(iso)], antes = loDeAntes(previa?.[diaTipo(iso)], d);
      return d ? { tipo: "turno", entrada: d.e, salida: d.s, almacen, almuerza: d.r > 0, antes } : { tipo: base ? "descanso" : "sin_turno", antes };
    });
    const fuera = fueraDeSusFechas(v, mira), porEntrar = fuera === "antes";
    const falta = !base && !porEntrar;
    // Empieza cuando su contrato ya terminó: no va a servir si no se decide que sigue.
    const tarde = rige !== null && v?.hasta != null && rige.vigente_desde > v.hasta;
    return {
      id: p.id, nombre: `${p.nombres} ${p.apellidos}`.trim(), corto: corto(p), lider: esRolEncargada(p.rol) || p.es_encargada_piso,
      aparte: enPreseleccion(p.id) ? "preselección" : undefined, casillas, horas: horasDe(p, base ?? {}, jornadas),
      fechas: tarde ? "" : porEntrar ? `entra el ${diaCorto(v!.desde!, hoy)}` : v?.hasta && v.hasta <= sumarDias(hoy, AVISAR_ANTES) ? `hasta el ${diaCorto(v.hasta, hoy)}`
        : rige ? `desde el ${diaCorto(rige.vigente_desde, hoy)}` : "",
      pendiente: tarde ? `Termina el ${diaCorto(v!.hasta!, hoy)}` : falta ? "Falta su horario" : undefined,
      cambia: base && casillas.some((c) => c.antes !== undefined) ? queCambia(previa, base) : "",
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
        controles={
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 max-sm:w-full">
            {fechas.length > 0 && <ComoQueda fechas={fechas} hoy={hoy} mira={mira} celular={celular} alMirar={setMirada} />}
            {puedeVerTodasLasSedes(rol) && <SelectorDeSede sedes={sedes} elegida={sede} alElegir={alElegirSede} />}
          </div>
        }
      />
      <FiltroDeTurnos elegido={tipo} cuantas={cuantasHacen(filas.map((f) => f.semana))} alElegir={setTipo} className="mb-4" />
      {children}
      {enFuturo && (
        <p className="mb-3 text-sm">
          <strong className="font-medium">Así queda desde el {fechaLarga(mira)}. {cambian(fechas.find((f) => f.desde === mira)!.quienes, conHorario)}</strong>{" "}
          <span className="text-taupe">{celular ? "Bajo cada nombre dice qué cambia." : "Lo punteado es lo que cambia ese día."}</span>
        </p>
      )}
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

/** Más fechas que estas no entran en una fila de botones: se eligen de una lista. */
const FECHAS_A_LA_VISTA = 3;

function ComoQueda({ fechas, hoy, mira, celular, alMirar }: { fechas: readonly { desde: string; quienes: string[] }[]; hoy: string; mira: string; celular: boolean; alMirar: (fecha: string) => void }) {
  if (fechas.length > FECHAS_A_LA_VISTA) {
    return (
      <CampoSelect tamano="sm" aria-label="Cómo queda" value={mira} onChange={(e) => alMirar(e.target.value)}>
        <option value={hoy}>Cómo queda hoy</option>
        {fechas.map((f) => <option key={f.desde} value={f.desde}>Desde el {diaCorto(f.desde, hoy)} ({f.quienes.length})</option>)}
      </CampoSelect>
    );
  }
  return (
    <div className="flex items-center gap-2.5 max-sm:w-full">
      <span className="text-[13px] text-taupe max-sm:hidden">Cómo queda</span>
      <Conmutador etiqueta="Cómo queda desde qué fecha" valor={mira} alCambiar={alMirar} className="max-sm:w-full max-sm:[&_button]:min-h-11 max-sm:[&_button]:px-1.5"
        opciones={[{ valor: hoy, texto: "Hoy" }, ...fechas.map((f) => ({ valor: f.desde, texto: `${celular ? "" : "Desde el "}${diaCorto(f.desde, hoy)}`, cuantos: f.quienes.length }))]} />
    </div>
  );
}

/** «lunes 4 de enero». */
const fechaLarga = (iso: string) => new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`)).replace(",", "");

/** «Cambian Ana, Elena y Nadia.» Con muchas, cuántas. */
function cambian(ids: readonly string[], personas: readonly PersonaDeLaBase[]): string {
  const nombres = personas.filter((p) => ids.includes(p.id)).map((p) => p.nombres.split(" ")[0]);
  return nombres.length > 5 ? `Cambian ${nombres.length} personas.` : `${nombres.length === 1 ? "Cambia" : "Cambian"} ${lista(nombres)}.`;
}

const enTexto = (d: Dia | undefined) => (d ? `${horaCorta(aDecimal(d.e))}–${horaCorta(aDecimal(d.s))}` : "libre");
/** Lo que ese día decía, si ahora dice otra cosa. Con las mismas horas, lo que cambió es el almuerzo. */
function loDeAntes(antes: Dia | undefined, ahora: Dia | undefined): string | undefined {
  if (enTexto(antes) !== enTexto(ahora)) return enTexto(antes);
  return antes && ahora && antes.r !== ahora.r ? (antes.r > 0 ? `${antes.r} min de almuerzo` : "sin almuerzo") : undefined;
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
              {f.cambia && <span className="block text-xs text-pizarra">{f.cambia}</span>}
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
