"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { useAlDia } from "@/lib/tiempo-real";
import { usePersonaActual } from "@/lib/admin/use-rol";
import { useEsCelular } from "@/lib/use-vidrio-lateral";
import { prefiereQuieto } from "@/lib/vidrio-movimiento";
import { Cargando } from "@/components/cargando";
import { useToast } from "@/components/toast";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { Boton } from "@/components/ui/boton";
import { AyudaPantalla } from "@/components/ui/ayuda-pantalla";
import { BotonIcono } from "@/components/ui/boton-icono";
import { Menu, MenuItem } from "@/components/ui/menu";
import { ParaAtender } from "@/components/ui/para-atender";
import { CabeceraHorarios } from "@/components/horarios/cabecera-horarios";
import { COLUMNAS_BASE, FilaBase, type DiaBase } from "@/components/horarios/fila-base";
import { BarraDeHoras } from "@/components/horarios/semana-persona";
import { SieteDias } from "@/components/horarios/vista-telefono";
import { Pista } from "@/components/ui/pista";
import { FiltroDeTurnos } from "@/components/horarios/filtro-de-turnos";
import { cuantasHacen, haceTurno } from "@/lib/admin/filtro-de-turno";
import { QUE_ES_CADA_TURNO, type TipoDeTurno } from "@/lib/turno-color";
import { Filtro } from "@/components/ui/filtro";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Campo, CampoSelect, CampoCasilla } from "@/components/ui/campo";
import { BuscadorPersona } from "@/components/ui/buscador-persona";
import { AreaTexto } from "@/components/ui/area-texto";
import { Tabla, TablaEncabezado, Th, Fila } from "@/components/ui/tabla";
import { Insignia } from "@/components/ui/insignia";
import { EtiquetaPrueba, usePruebasPorPersona } from "@/components/pruebas/etiqueta-prueba";
import { Drawer } from "@/components/ui/drawer";
import { Rotulo } from "@/components/ui/rotulo";
import { baseEsAlmacen, baseVigenteDesde, type PeriodoBase } from "@/lib/puestos-resueltos";
// Drawer y Modal son hermanos, no uno el reemplazo del otro (lo dice la
// cabecera de modal.tsx). El drawer de 460px es el sitio correcto para editar
// UN horario; la corrección retroactiva enseña antes una tabla comparativa de
// cinco columnas por jornada, y esa no se lee en una columna estrecha con
// scroll horizontal — va en Modal ancho="lg".
import { Modal } from "@/components/ui/modal";
import { diaCorto, fraseDeFechas, fueraDeSusFechas, lineaDeFechas, type Ventana, type Ventanas } from "@/lib/admin/ventanas-horario";
import { avisosDeLaSemana, HORARIO_DE_PARTIDA, horarioParaEmpezar, queCambia, turnosQueQuedaronAtras, type Dia, type PorDia, type TurnoPuesto } from "@/lib/admin/horario-base";
import { RUTA_HORARIOS } from "@/lib/admin/secciones-horarios";
import { traerTodo } from "@/lib/admin/traer-todo";
import { ROLES_DO, esRolEncargada, etiquetaDeSede, hoyLima, puedeOperarEquipo, maximoSemanalPracticante, leCorrespondeHorario, sumarDias, type EtiquetaDeSede } from "@cayla-dynamic/shared";
// horasDia() reimplementaba (salida − entrada) − refrigerio a mano, sin el
// ajuste "si la salida no es posterior a la entrada, el turno cruza
// medianoche" que horasEntre() ya resuelve (turnos/page.tsx también la
// reusa). Sin eso, un horario nocturno (p. ej. 21:00–05:00) daba 0 horas en
// vez de las ocho reales, escondiendo el aviso de exceso legal semanal de
// una practicante.
import { horasEntre as horasDia, type HorarioTramo } from "@/lib/admin/jornada-esperada";
import { diaMes, lista } from "@/lib/disponibilidad";
import { opcionesRefrigerio, etiquetaRefrigerio, yaLlegaAlmorzada, diasQueYaLlegaAlmorzada } from "@/lib/admin/refrigerio";

const META_SEMANA = 45; // horas objetivo por semana (7.5h × 6 días)
// El 2026-09-14 se pidió un mínimo de 250 caracteres para forzar un motivo
// de verdad; el 2026-09-15 Felipe lo invirtió: 250 es el TOPE y el mínimo es
// 3. El mínimo coincide ahora con el guardián de la base (fn_set_horario_semanal 0440/0444 y el
// camino retroactivo 0447, los tres en 3), así que pantalla y base dicen lo
// mismo. El tope vive solo en el cliente: la base no lo exige.
const MOTIVO_MIN = 3;
const MOTIVO_MAX = 250;

function ContadorMotivo({ texto }: { texto: string }) {
  // Solo cuando se acerca al tope: antes, un «0/250» es ruido. Que falta el motivo se dice al guardar.
  const n = texto.trim().length;
  return n < MOTIVO_MAX * 0.8 ? null : <p className="mt-1 text-right text-xs tabular-nums text-taupe">{n}/{MOTIVO_MAX}</p>;
}

// Más allá de esto, corregir el pasado deja de ser "hace unos días" y empieza
// a oler a fecha mal puesta: el candado de verdad es el motivo obligatorio y
// el preview, pero un rango de años recorrería un día a la vez sin necesidad.
const MAX_DIAS_RETROACTIVO = 120;

// Qué se está mirando exactamente en la vista previa: el horario y la fecha.
// Si cualquiera de los dos cambia, la previa deja de valer.
function huellaRetro(horario: Record<string, Dia>, desde: string): string {
  return JSON.stringify({ desde, horario });
}

function fmtH(h: number): string {
  return `${Math.round(h * 100) / 100} h`;
}

// "14 set. 2026", nunca "2026-09-14" — no cambia cómo se guarda, solo cómo se
// lee. Mismo molde que ya usan feriados/page.tsx (fechaCorta) y
// reporte-sede/page.tsx: parsear el ISO a mano y formatear con timeZone UTC,
// porque la cadena YA es una fecha resuelta — reaplicarle una zona horaria la
// correría un día (mismo motivo que nombreDelMesLima en fecha-lima.ts). El
// mes corto con punto ("set.", no "sep") es el que ya da Intl con es-PE — se
// deja tal cual, no "sep" sin punto: esa es la abreviatura real del Perú, y
// cambiarla habría dejado esta pantalla diciendo el mes distinto que
// feriados/page.tsx dos rutas más abajo.
function fechaCorta(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, m - 1, d)));
}

/** El día de ayer en Lima, como `2026-09-13` — el valor más probable al abrir
 * la corrección retroactiva: casi siempre el cambio real fue "hace poco". */
function ayerLima(): string {
  const [y, m, d] = hoyLima().split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

/** Días de calendario entre dos fechas ISO de Lima (positivo si `hasta` es posterior). */
function diasEntreLima(desde: string, hasta: string): number {
  const [y1, m1, d1] = desde.split("-").map(Number);
  const [y2, m2, d2] = hasta.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

interface Persona {
  id: string; nombres: string; apellidos: string; rol: string; sede_base_id: string;
  // Para avisar del máximo legal de una practicante (0324) — llegan por
  // fn_personas_funciones, no por el select directo de `personas`, porque el
  // schema cache de PostgREST no expone estas columnas.
  tipo_vinculo: string;
  practicante_modalidad: string | null;
  // Con tipo_vinculo, decide si le corresponde horario (leCorrespondeHorario).
  // Viaja en el select directo, igual que en Correcciones.
  personal_direccion: boolean;
}
interface Horario {
  persona_id: string; hora_entrada: string; hora_salida: string; vigente_desde: string;
  almuerzo_min_minutos: number; almuerzo_max_minutos: number; dias_laborables: number[];
  horario_por_dia: Record<string, { e: string; s: string; r?: number }> | null;
}
// Para el historial de tramos del drawer — igual que Horario, con el cierre.
interface Tramo extends Horario {
  vigente_hasta: string | null;
}
// Una fila de fn_horario_retroactivo_preview (0447): el antes y el después de
// una jornada ya calculada, para poder mirar qué cambiaría ANTES de tocarla.
interface FilaPreview {
  fecha: string;
  minutos_tarde_actual: number | null; minutos_tarde_nuevo: number | null;
  minutos_salida_temprana_actual: number | null; minutos_salida_temprana_nuevo: number | null;
  horas_extra_actual: number | null; horas_extra_nuevo: number | null;
  tiene_expediente_formal: boolean;
}
const DIAS = [{ v: 1, l: "L" }, { v: 2, l: "M" }, { v: 3, l: "X" }, { v: 4, l: "J" }, { v: 5, l: "V" }, { v: 6, l: "S" }, { v: 0, l: "D" }];
const NOMBRE_DIA: Record<number, string> = { 0: "domingo", 1: "lunes", 2: "martes", 3: "miércoles", 4: "jueves", 5: "viernes", 6: "sábado" };

// Buscar «Ramirez» tiene que encontrar a «Ramírez». Mismo normalizador que
// /admin/contratos, /admin/horas y el buscador global.
function sinTildes(t: string): string {
  return t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function textoDescanso(dias: number[]): string {
  const libres = [1, 2, 3, 4, 5, 6, 0].filter((d) => !dias.includes(d));
  if (libres.length === 0) return "sin descanso";
  return libres.map((d) => NOMBRE_DIA[d]).join(", ");
}

// Extrae el horario por día (jsonb nuevo con refrigerio, o legacy de una sola hora).
function analizar(h?: Horario): { porDia: PorDia; dias: number[]; uniforme: boolean; e: string; s: string; r: number } {
  const pd: PorDia = {};
  if (h?.horario_por_dia && typeof h.horario_por_dia === "object") {
    for (const [k, v] of Object.entries(h.horario_por_dia)) {
      const d = Number(k);
      if (!Number.isNaN(d) && v && typeof v === "object") {
        pd[d] = { e: (v.e ?? "08:00").slice(0, 5), s: (v.s ?? v.e ?? "18:00").slice(0, 5), r: Number(v.r ?? 60) };
      }
    }
  } else if (h) {
    const r = h.almuerzo_min_minutos ?? 60;
    for (const d of h.dias_laborables ?? [1, 2, 3, 4, 5, 6]) pd[d] = { e: h.hora_entrada.slice(0, 5), s: h.hora_salida.slice(0, 5), r };
  } else {
    Object.assign(pd, HORARIO_DE_PARTIDA);
  }
  return resumir(pd);
}

/** Lo que el formulario necesita saber de una semana: qué días, si todos son iguales y con qué horas. */
function resumir(pd: PorDia) {
  const dias = Object.keys(pd).map(Number).sort((a, b) => a - b);
  const first = dias.length ? pd[dias[0]] : { e: "08:00", s: "18:00", r: 60 };
  const uniforme = dias.every((d) => pd[d].e === first.e && pd[d].s === first.s && pd[d].r === first.r);
  return { porDia: pd, dias, uniforme, e: first.e, s: first.s, r: first.r };
}

// ────────────────────────────────────────────────────────────────────────
// Estado de un horario semanal — vive aparte porque el rediseño 2026-09-14
// lo necesita DOS veces (editar una persona y asignar a varias a la vez), y
// las dos copias tienen que comportarse idéntico o divergen con el tiempo
// como cualquier lógica pegada dos veces a mano.
// ────────────────────────────────────────────────────────────────────────
function useFormularioHorario() {
  const [modoPorDia, setModoPorDia] = useState(false);
  const [entrada, setEntrada] = useState("08:00");
  const [salida, setSalida] = useState("18:00");
  const [refri, setRefri] = useState(60);
  const [dias, setDias] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [porDia, setPorDia] = useState<PorDia>({});

  function aplicarAnalisis(a: ReturnType<typeof analizar>) {
    setPorDia(a.porDia);
    setDias(a.dias.length ? a.dias : [1, 2, 3, 4, 5, 6]);
    setEntrada(a.e);
    setSalida(a.s);
    setRefri(a.r);
    setModoPorDia(!a.uniforme);
  }
  function toggleDia(v: number) {
    setDias((prev) => (prev.includes(v) ? prev.filter((d) => d !== v) : [...prev, v]));
  }
  function toggleDiaPorDia(d: number) {
    setPorDia((prev) => {
      const next = { ...prev };
      if (next[d]) delete next[d];
      else next[d] = { e: entrada || "08:00", s: salida || "18:00", r: refri };
      return next;
    });
  }
  function setCampoPorDia(d: number, campo: "e" | "s", val: string) {
    setPorDia((prev) => ({ ...prev, [d]: { ...prev[d], [campo]: val } }));
  }
  function setRefriPorDia(d: number, val: string) {
    const r = Math.max(0, Math.round(Number(val) || 0));
    setPorDia((prev) => ({ ...prev, [d]: { ...prev[d], r } }));
  }
  function cambiarModo(porDiaOn: boolean) {
    if (porDiaOn) {
      const pd: PorDia = {};
      for (const d of dias) pd[d] = { e: entrada, s: salida, r: refri };
      setPorDia(pd);
    } else {
      const ds = Object.keys(porDia).map(Number).sort((a, b) => a - b);
      setDias(ds.length ? ds : [1, 2, 3, 4, 5, 6]);
      const first = ds.length ? porDia[ds[0]] : { e: entrada, s: salida, r: refri };
      setEntrada(first.e); setSalida(first.s); setRefri(first.r);
    }
    setModoPorDia(porDiaOn);
  }
  function construirHorario(): Record<string, Dia> {
    const out: Record<string, Dia> = {};
    if (modoPorDia) {
      for (const [d, v] of Object.entries(porDia)) out[d] = { e: v.e, s: v.s || v.e, r: v.r ?? 0 };
    } else {
      for (const d of dias) out[String(d)] = { e: entrada, s: salida || entrada, r: refri };
    }
    return out;
  }
  const totalSemana = modoPorDia
    ? Object.values(porDia).reduce((acc, v) => acc + horasDia(v.e, v.s, v.r), 0)
    : horasDia(entrada, salida, refri) * dias.length;

  // Quien entra pasada la hora de almuerzo ya suele llegar almorzada, y un
  // refrigerio puesto de más le resta una hora que nunca tomó. Es una SUGERENCIA
  // que se aplica con un clic, nunca un cambio solo: quitar el refrigerio
  // cambia cómo se miden las horas de esa persona. Cada caso se mira en su
  // propio modo — en "misma hora" es una sola pregunta; por día, una por día.
  const diasSinRefrigerioSugerido = modoPorDia
    ? diasQueYaLlegaAlmorzada(porDia)
    : yaLlegaAlmorzada({ e: entrada, s: salida, r: refri }) ? dias : [];
  function ponerSinRefrigerio() {
    if (modoPorDia) {
      setPorDia((prev) => {
        const next = { ...prev };
        for (const d of diasQueYaLlegaAlmorzada(prev)) next[d] = { ...next[d], r: 0 };
        return next;
      });
    } else {
      setRefri(0);
    }
  }

  return {
    modoPorDia, entrada, salida, refri, dias, porDia, totalSemana, diasSinRefrigerioSugerido,
    diasQueTrabaja: modoPorDia ? Object.keys(porDia).length : dias.length,
    setEntrada, setSalida, setRefri,
    aplicarAnalisis, toggleDia, toggleDiaPorDia, setCampoPorDia, setRefriPorDia, cambiarModo, construirHorario,
    ponerSinRefrigerio,
  };
}
type FormularioHorario = ReturnType<typeof useFormularioHorario>;

// El aviso de «¿ya llega almorzada?». No aparece si el refrigerio ya está en 0
// ni si nadie entra después de las 13:00, así que quien trabaja de mañana nunca
// lo ve. El botón es el único camino: la pantalla propone, no decide.
function SugerenciaSinRefrigerio({ f }: { f: FormularioHorario }) {
  const dias = f.diasSinRefrigerioSugerido;
  if (dias.length === 0) return null;
  const quien = f.modoPorDia ? `${dias.map((d) => NOMBRE_DIA[d].slice(0, 3)).join(", ")}: ` : "";
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
      <span>{quien}entra después de las 13:00</span>
      <Boton variante="secundario" tamano="sm" onClick={f.ponerSinRefrigerio}>Sin refrigerio</Boton>
      <Pista sobre="esta sugerencia">Si llega almorzada no le toca refrigerio, y esas horas sí cuentan en su jornada.</Pista>
    </div>
  );
}

// La grilla de días — toggle "misma hora todos los días" + modo rápido o por
// día. Vive fuera del componente porque las dos instancias del formulario
// (editar una persona, asignar a varias) la dibujan idéntica; solo cambia el
// estado que le pasan.
function GrillaHorario({ f }: { f: FormularioHorario }) {
  return (
    <>
      <div className="mt-5">
        <CampoCasilla etiqueta="Misma hora todos los días" checked={!f.modoPorDia} onChange={(e) => f.cambiarModo(!e.target.checked)} />
      </div>
      {!f.modoPorDia ? (
        <>
          {/* grid-cols-1 en el teléfono: con grid-cols-3 fijo, a 375px cada
              columna quedaba en ~85px y el input[type=time] nativo (que
              necesita dibujar "--:--" y, en iOS, el indicador am/pm) se
              recortaba — justo en el campo que fija la hora de entrada,
              la que decide si a alguien se le cuenta una tardanza. */}
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Campo etiqueta="Entrada" type="time" value={f.entrada} onChange={(e) => f.setEntrada(e.target.value)} />
            <Campo etiqueta="Salida" type="time" value={f.salida} onChange={(e) => f.setSalida(e.target.value)} />
            <CampoSelect etiqueta="Refrigerio" value={f.refri} onChange={(e) => f.setRefri(Number(e.target.value))}>
              {opcionesRefrigerio(f.refri).map((m) => <option key={m} value={m}>{etiquetaRefrigerio(m)}</option>)}
            </CampoSelect>
          </div>
          <SugerenciaSinRefrigerio f={f} />
          <div className="mt-3">
            <p className="mb-1.5 text-sm">Días que trabaja</p>
            <div className="flex gap-1.5">
              {DIAS.map((d) => {
                const on = f.dias.includes(d.v);
                return (
                  <Filtro key={d.v} activo={on} onClick={() => f.toggleDia(d.v)} className="size-9 px-0 py-0">
                    {d.l}
                  </Filtro>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        <div className="mt-4">
          {/* El reloj del navegador se oculta: en estas columnas tapaba el «a. m.» de la hora. Tocar el campo sigue abriendo el del teléfono. */}
          <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1fr)_4.25rem] items-center gap-x-1.5 gap-y-1.5 max-sm:[&_input]:px-2 max-sm:[&_select]:pl-2 max-sm:[&_select]:pr-5 sm:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)_4.75rem_3.25rem] sm:gap-x-2 [&_input::-webkit-calendar-picker-indicator]:hidden">
            <span /><span className="text-xs text-taupe">Entra</span><span className="text-xs text-taupe">Sale</span><span className="text-xs text-taupe">Refrigerio</span><span className="max-sm:hidden" />
            {DIAS.map((d) => {
              const dd = f.porDia[d.v];
              return (
                <Fragment key={d.v}>
                  <Filtro tamano="sm" activo={dd !== undefined} onClick={() => f.toggleDiaPorDia(d.v)} aria-label={`${NOMBRE_DIA[d.v]}: ${dd ? "trabaja" : "descansa"}`} className="h-9 w-11 sm:w-12 !justify-center !gap-0 px-0 py-0 capitalize before:!hidden after:!hidden [&_svg]:hidden">
                    {NOMBRE_DIA[d.v].slice(0, 3)}
                  </Filtro>
                  {dd ? (
                    <>
                      <Campo tamano="sm" type="time" aria-label={`${NOMBRE_DIA[d.v]}: entra`} value={dd.e} onChange={(e) => f.setCampoPorDia(d.v, "e", e.target.value)} />
                      <Campo tamano="sm" type="time" aria-label={`${NOMBRE_DIA[d.v]}: sale`} value={dd.s} onChange={(e) => f.setCampoPorDia(d.v, "s", e.target.value)} />
                      <CampoSelect tamano="sm" aria-label={`${NOMBRE_DIA[d.v]}: refrigerio`} value={dd.r} onChange={(e) => f.setRefriPorDia(d.v, e.target.value)}>
                        {opcionesRefrigerio(dd.r).map((m) => <option key={m} value={m}>{m === 0 ? "No" : `${etiquetaRefrigerio(m, true)}′`}</option>)}
                      </CampoSelect>
                      <span className="text-right text-xs tabular-nums text-taupe max-sm:hidden">{fmtH(horasDia(dd.e, dd.s, dd.r))}</span>
                    </>
                  ) : <span className="col-span-3 text-sm text-taupe sm:col-span-4">Descansa</span>}
                </Fragment>
              );
            })}
          </div>
          <SugerenciaSinRefrigerio f={f} />
        </div>
      )}
    </>
  );
}

/** Lo que conviene mirar de esta semana antes de guardarla. No apaga «Guardar»: Dynamic avisa y decide la persona. */
function AvisosDeLaSemana({ f, sinMaximo = false }: { f: FormularioHorario; sinMaximo?: boolean }) {
  const avisos = avisosDeLaSemana(sinMaximo ? 0 : f.totalSemana, f.diasQueTrabaja);
  return avisos.length > 0 && <BannerAviso enLinea variante="advertencia" className="mt-3 text-sm">{avisos.join(" ")}</BannerAviso>;
}

const ABR = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const DIAS_DE_LUNES_A_DOMINGO = [1, 2, 3, 4, 5, 6, 0];
const enHoras = (hm: string) => { const [h, m] = hm.split(":").map(Number); return h + m / 60; };
const semanaDelHorario = ({ porDia }: { porDia: PorDia }): DiaBase[] =>
  DIAS_DE_LUNES_A_DOMINGO.map((d) => (porDia[d] ? { entrada: enHoras(porDia[d].e), salida: enHoras(porDia[d].s) } : null));

export default function HorariosPage() {
  const router = useRouter();
  const pruebas = usePruebasPorPersona();
  const { avisar } = useToast();
  const yo = usePersonaActual();
  const rol = yo?.rol ?? null;
  const [personas, setPersonas] = useState<Persona[]>([]);
  // Desde y hasta cuándo trabaja cada quien (0653): quien pasa de honorarios a planilla ya puede recibir su horario.
  const [ventanas, setVentanas] = useState<Ventanas>(new Map());
  const [horarios, setHorarios] = useState<Map<string, Horario>>(new Map());
  // Cuando el tramo abierto de `horarios` empieza a futuro, este mapa trae el
  // tramo que SÍ rige hoy — para no mostrar como vigente algo que todavía no
  // entró en efecto. Solo se completa para esas personas, no para las ~30 en
  // cada carga.
  const [vigentesHoy, setVigentesHoy] = useState<Map<string, Horario>>(new Map());
  const [sedes, setSedes] = useState<Record<string, string>>({});
  // Código → cómo se dice en pantalla. El código sigue siendo la llave de
  // agrupar y filtrar; lo que cambia es lo que se lee: «Tienda Lima» y no
  // «003», «Oficina TRU» y no «OTRU» (etiquetaDeSede, mismo rótulo que
  // Incidencias y Dashboard).
  const [etiquetas, setEtiquetas] = useState<Map<string, EtiquetaDeSede>>(new Map());
  const [cargando, setCargando] = useState(true);
  /** El tipo de cada sede (tienda, taller, central): el puesto base solo existe en tiendas (0583, 0588). */
  const [tiposSede, setTiposSede] = useState<Record<string, string | null>>({});
  /** Periodos en que su puesto base es el almacén (0588); null si no se pudieron leer. */
  const [bases, setBases] = useState<Map<string, PeriodoBase[]> | null>(new Map());
  /** La jornada que fijó DO (0584), contra la que se mide el total de la semana; sin ella, la meta general. */
  const [jornadas, setJornadas] = useState<Map<string, number>>(new Map());
  const [puestoBaseSel, setPuestoBaseSel] = useState<"piso" | "almacen">("piso");
  const [puestoBaseDesde, setPuestoBaseDesde] = useState(hoyLima());
  const [guardandoBase, setGuardandoBase] = useState(false);

  // ── Buscador y filtros ──
  const [busca, setBusca] = useState("");
  const [filtroSede, setFiltroSede] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<"" | "con_horario" | "sin_horario">("");
  const [filtroTipoHorario, setFiltroTipoHorario] = useState<"" | "fijo" | "varia">("");
  const [soloProgramados, setSoloProgramados] = useState(false);
  const [filtroTurno, setFiltroTurno] = useState<TipoDeTurno | null>(null);

  // ── Selección múltiple (asignación masiva) ──
  const [seleccionados, setSeleccionados] = useState<Set<string>>(new Set());

  // ── Fila con "Ver semana →" expandida (una sola a la vez) ──
  const celular = useEsCelular();
  const personaPedida = useRef(false);

  // ── Drawer de una persona ──
  const [editando, setEditando] = useState<Persona | null>(null);
  const form = useFormularioHorario();
  const [desde, setDesde] = useState(hoyLima());
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [copiarDeId, setCopiarDeId] = useState("");
  // Tramos anteriores de la persona en edición, solo lectura (0389: el
  // historial ya vive en `horarios_asignados`, esto solo lo expone).
  const [historial, setHistorial] = useState<Tramo[]>([]);
  const focoAlAbrir = useRef<HTMLElement | null>(null);

  // ── Drawer de asignación masiva ──
  const [masivoAbierto, setMasivoAbierto] = useState(false);
  const formMasivo = useFormularioHorario();
  const [masivoDesde, setMasivoDesde] = useState(hoyLima());
  const [masivoMotivo, setMasivoMotivo] = useState("");
  const [guardandoMasivo, setGuardandoMasivo] = useState(false);
  /** El formulario se abrió con el horario que más se repite en su sede, y no con el de la persona: se dice. */
  const [parteDeLaSede, setParteDeLaSede] = useState(false);
  /** Tras guardar: a quién le quedaron turnos puestos con la hora de antes. Se queda a la vista hasta que se cierra; en un aviso de 4 s se perdía. */
  const [atrasados, setAtrasados] = useState<{ nombre: string; cuantos: number }[] | "no_se_sabe" | null>(null);
  const avisoAtrasados = useRef<HTMLDivElement | null>(null);
  // El aviso va arriba de la lista y se guarda desde cualquier fila: si no se ve, se lleva la pantalla hasta él.
  useEffect(() => { if (atrasados) avisoAtrasados.current?.scrollIntoView({ block: "nearest", behavior: prefiereQuieto() ? "auto" : "smooth" }); }, [atrasados]);
  const focoAlAbrirMasivo = useRef<HTMLElement | null>(null);

  // ── Corrección retroactiva (0447): aparte del cambio normal a propósito —
  // ver CLAUDE.md y la 0444, "un horario normal no puede pisar el pasado". El
  // formulario en sí es el MISMO que el del drawer normal, así que usa el
  // mismo hook en vez de una segunda copia de las mismas seis funciones: esa
  // duplicación es justo lo que useFormularioHorario vino a cerrar.
  const formRetro = useFormularioHorario();
  const [retro, setRetro] = useState<Persona | null>(null);
  const [retroDesde, setRetroDesde] = useState(ayerLima());
  const [retroMotivo, setRetroMotivo] = useState("");
  const [retroPreview, setRetroPreview] = useState<FilaPreview[] | null>(null);
  const [retroPreviewCargando, setRetroPreviewCargando] = useState(false);
  // De QUÉ horario y fecha es la vista previa que está en pantalla. Sin esto,
  // editar la grilla DESPUÉS de mirar el preview dejaba el botón de confirmar
  // activo con una previa que ya no corresponde — y confirmaba otra cosa
  // distinta de la que se enseñó. El preview es la única garantía que tiene
  // quien aprueba; tiene que ser del horario que se va a aplicar.
  const [retroPreviewDe, setRetroPreviewDe] = useState<string | null>(null);
  const [retroConfirmando, setRetroConfirmando] = useState(false);

  // `enSilencio`: otra persona cambió algo (useAlDia, abajo). Se lee sin el «Cargando…» que borra la lista, y si
  // falla no se avisa —se queda lo último que se vio y la próxima lectura lo vuelve a intentar—.
  const cargar = useCallback(async (enSilencio = false) => {
    const supabase = createAdminSupabaseClient();
    const { data: sesion } = await supabase.auth.getSession();
    if (!sesion.session) { router.replace("/admin/login"); return; }
    if (!enSilencio) setCargando(true);
    const [
      { data: p, error: errP },
      { data: h, error: errH },
      { data: s, error: errS },
      { data: f, error: errF },
      { data: pb, error: errPb },
      { data: jo, error: errJo },
      { data: vnt, error: errVnt },
    ] = await Promise.all([
      supabase.from("personas").select("id, nombres, apellidos, rol, sede_base_id, personal_direccion").eq("estado", "activo").eq("cuenta_de_servicio", false).order("nombres"),
      supabase.from("horarios_asignados").select("persona_id, hora_entrada, hora_salida, vigente_desde, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia").is("vigente_hasta", null),
      supabase.from("sedes").select("id, codigo, nombre, tipo, ciudad"),
      // tipo_vinculo y practicante_modalidad no viajan en el select de arriba
      // (schema cache de PostgREST): para saber contra qué máximo avisar
      // hace falta esta RPC. Tolerante: si falla, nadie ve el aviso — no se
      // cae la pantalla entera por un dato que hoy es informativo.
      supabase.rpc("fn_personas_funciones"),
      // El puesto base (0588) y la jornada (0584): informativos. Si fallan, la pantalla sigue sin ellos.
      supabase.from("puestos_base" as never).select("persona_id, vigente_desde, vigente_hasta"),
      supabase.from("personas").select("id, jornada_semanal_horas").eq("estado", "activo"),
      // Informativo: si falla, quien está por honorarios sigue saliendo «Sin horario fijo», como antes.
      supabase.rpc("fn_horarios_ventanas", {}),
    ]);
    if (errP || errH || errS) {
      if (!enSilencio) avisar("error", mensajeDeError((errP ?? errH ?? errS)!, "cargar los horarios"));
      setCargando(false);
      return; // no pisa `personas`/`horarios`/`sedes` con datos parciales
    }
    const vinculos = new Map(
      (errF ? [] : ((f as { persona_id: string; tipo_vinculo?: string; practicante_modalidad?: string | null }[] | null) ?? []))
        .map((x) => [x.persona_id, { tipo_vinculo: x.tipo_vinculo ?? "planilla", practicante_modalidad: x.practicante_modalidad ?? null }] as const),
    );
    const mapV: Ventanas = new Map((errVnt ? [] : (vnt ?? []) as unknown as Ventana[]).map((x) => [x.persona_id, x] as const));
    setVentanas(mapV);
    setPersonas(
      ((p as Omit<Persona, "tipo_vinculo" | "practicante_modalidad">[]) ?? []).map((x) => {
        const v = vinculos.get(x.id);
        // Por honorarios solo trae fila si tiene su pase programado: para el horario ya es de planilla, desde esa fecha.
        const tipo = v?.tipo_vinculo ?? "planilla";
        return { ...x, tipo_vinculo: tipo === "rxh" && mapV.has(x.id) ? "planilla" : tipo, practicante_modalidad: v?.practicante_modalidad ?? null };
      }),
    );
    // Se llega con ?persona= desde su semana: la lista abre filtrada en ella, una sola vez.
    if (!personaPedida.current) {
      personaPedida.current = true;
      const id = new URLSearchParams(window.location.search).get("persona");
      const x = id ? (p ?? []).find((y) => y.id === id) : undefined;
      if (x) setBusca(`${x.nombres} ${x.apellidos}`);
    }
    const abiertos = (h as Horario[]) ?? [];
    setHorarios(new Map(abiertos.map((x) => [x.persona_id, x])));
    const filasSede = (s as { id: string; codigo: string; nombre: string; tipo: string | null; ciudad: string | null }[] | null) ?? [];
    setSedes(Object.fromEntries(filasSede.map((x) => [x.id, x.codigo])));
    setTiposSede(Object.fromEntries(filasSede.map((x) => [x.id, x.tipo])));
    if (errPb) {
      setBases(null);
    } else {
      const porPersona = new Map<string, PeriodoBase[]>();
      for (const x of (pb ?? []) as unknown as (PeriodoBase & { persona_id: string })[]) {
        porPersona.set(x.persona_id, [...(porPersona.get(x.persona_id) ?? []), { vigente_desde: x.vigente_desde, vigente_hasta: x.vigente_hasta }]);
      }
      setBases(porPersona);
    }
    setJornadas(new Map(errJo ? [] : ((jo ?? []) as { id: string; jornada_semanal_horas: number | null }[])
      .filter((x) => x.jornada_semanal_horas !== null).map((x) => [x.id, Number(x.jornada_semanal_horas)] as const)));
    setEtiquetas(new Map(filasSede.map((x) => [x.codigo, etiquetaDeSede(x)])));

    // El tramo abierto puede empezar a futuro (alguien programó un cambio de
    // horario). Para esas personas nada más, trae el tramo que cubre HOY —
    // si no se hace esto, la pantalla muestra un horario que todavía no rige
    // como si ya rigiera (auditoría 2026-09-14).
    const hoy = hoyLima();
    const idsFuturos = abiertos.filter((x) => x.vigente_desde > hoy).map((x) => x.persona_id);
    if (idsFuturos.length > 0) {
      const { data: vh } = await supabase
        .from("horarios_asignados")
        .select("persona_id, hora_entrada, hora_salida, vigente_desde, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia")
        .in("persona_id", idsFuturos)
        .lte("vigente_desde", hoy)
        .or(`vigente_hasta.is.null,vigente_hasta.gte.${hoy}`);
      setVigentesHoy(new Map(((vh as Horario[]) ?? []).map((x) => [x.persona_id, x])));
    } else {
      setVigentesHoy(new Map());
    }
    setCargando(false);
  }, [router, avisar]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- lee la base al entrar: el estado cambia cuando contesta
  useEffect(() => { void cargar(); }, [cargar]);
  // Al instante (2026-11-07, 0604): si alguien cambia un horario o una persona —en otra pestaña, otra computadora u
  // otra sede—, la base avisa y la lista se pone al día sola. Turnos se entera igual, por su lado.
  useAlDia(["horarios", "personas"], useCallback(() => { void cargar(true); }, [cargar]));

  const puedeEditar = puedeOperarEquipo(rol);
  const esSupervisor = esRolEncargada(rol);
  const editables = useMemo(() => {
    if (!esSupervisor || !yo) return personas;
    return personas.filter((p) => p.id !== yo.id && !ROLES_DO.includes(p.rol));
  }, [personas, esSupervisor, yo]);

  const hoy = hoyLima();
  // Lo que rige HOY para una persona: el tramo abierto, salvo que ese tramo
  // empiece a futuro — ahí rige lo que trajo `vigentesHoy` (o nada, si su
  // primer horario todavía no llegó).
  function horarioDeHoy(p: Persona): Horario | undefined {
    const abierto = horarios.get(p.id);
    if (!abierto) return undefined;
    return abierto.vigente_desde > hoy ? vigentesHoy.get(p.id) : abierto;
  }
  // analizar(undefined) NO significa "sin horario": rellena una semana
  // completa (HORARIO_DE_PARTIDA) para que el formulario de "Asignar"
  // arranque con algo editable. Este guard es el que hace que "con/sin
  // horario" (filtro, resumen, alerta) signifiquen lo mismo en toda la
  // pantalla — antes de esto el filtro "sin horario" no encontraba a nadie.
  function estadoDeHoy(p: Persona): { con: boolean; tipo: "fijo" | "varia" | null } {
    const h = horarioDeHoy(p);
    const a = h ? analizar(h) : null;
    if (!a || a.dias.length === 0) return { con: false, tipo: null };
    return { con: true, tipo: a.uniforme ? "fijo" : "varia" };
  }

  /**
   * Le corresponde horario y todavía no lo tiene cargado. Quien entra después (pasa a planilla, o ingresa) no tiene por qué tener uno
   * HOY: le basta con el que ya le cargaron para cuando entre. Y a quien ya terminó no se le pide.
   */
  function leFaltaHorario(p: Persona): boolean {
    if (!leCorrespondeHorario(p.tipo_vinculo, p.personal_direccion)) return false;
    const fuera = fueraDeSusFechas(ventanas.get(p.id), hoy);
    return fuera === null || (fuera === "antes" && !horarios.has(p.id));
  }

  // Hook: tiene que llamarse siempre, incluso en el render donde más abajo
  // se corta con "no tienes permiso" — por eso vive antes de ese return.
  const sinFiltroDeTurno = useMemo(() => {
    const q = sinTildes(busca.trim());
    return editables.filter((p) => {
      if (filtroSede && (sedes[p.sede_base_id] ?? "?") !== filtroSede) return false;
      if (q && !sinTildes(`${p.nombres} ${p.apellidos}`).includes(q)) return false;
      if (filtroEstado || filtroTipoHorario) {
        const estado = estadoDeHoy(p);
        if (filtroEstado === "con_horario" && !estado.con) return false;
        if (filtroEstado === "sin_horario" && (estado.con || !leFaltaHorario(p))) return false;
        if (filtroTipoHorario && estado.tipo !== filtroTipoHorario) return false;
      }
      if (soloProgramados) {
        const abierto = horarios.get(p.id);
        if (!abierto || abierto.vigente_desde <= hoy) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- estadoDeHoy/horarioDeHoy leen horarios/vigentesHoy/hoy, ya listados
  }, [editables, busca, filtroSede, filtroEstado, filtroTipoHorario, soloProgramados, sedes, horarios, vigentesHoy, hoy, ventanas]);
  // Mañana, día largo o tarde va aparte y al final: el número de cada botón cuenta lo que dejaron los demás filtros, no lo que él mismo quita.
  const semanaDe = (p: Persona): DiaBase[] => { const h = horarioDeHoy(p); return h ? semanaDelHorario(analizar(h)) : []; };
  const cuantasPorTurno = cuantasHacen(sinFiltroDeTurno.map(semanaDe));
  const filtrados = sinFiltroDeTurno.filter((p) => haceTurno(semanaDe(p), filtroTurno));

  /** Con qué horario se abre el formulario de estas personas (horario-base.ts). */
  function partida(elegidas: Persona[]) {
    const ids = new Set(elegidas.map((p) => p.id));
    const deSede = new Set(elegidas.map((p) => p.sede_base_id));
    const semanas = (ps: Persona[]) => ps.flatMap((p) => { const h = horarios.get(p.id); return h ? [analizar(h).porDia] : []; });
    return horarioParaEmpezar(semanas(elegidas), semanas(personas.filter((p) => !ids.has(p.id) && deSede.has(p.sede_base_id))));
  }

  function abrirEdicion(p: Persona, boton?: HTMLElement | null) {
    const suyo = horarios.get(p.id);
    const inicio = suyo ? null : partida([p]);
    form.aplicarAnalisis(inicio ? resumir(inicio.horario) : analizar(suyo));
    setParteDeLaSede(inicio?.deLaSede ?? false);
    setEditando(p);
    // Quien todavía no entra recibe su horario desde su primer día, no desde hoy.
    const primerDia = ventanas.get(p.id)?.desde;
    setDesde(primerDia && primerDia > hoyLima() ? primerDia : hoyLima());
    setPuestoBaseSel(bases && baseEsAlmacen(bases.get(p.id) ?? [], hoyLima()) ? "almacen" : "piso");
    setPuestoBaseDesde(hoyLima());
    setMotivo("");
    setCopiarDeId("");
    setHistorial([]);
    focoAlAbrir.current = boton ?? null;
    void cargarHistorial(p.id);
  }

  async function cargarHistorial(personaId: string) {
    const supabase = createAdminSupabaseClient();
    const { data } = await supabase
      .from("horarios_asignados")
      .select("persona_id, hora_entrada, hora_salida, vigente_desde, vigente_hasta, almuerzo_min_minutos, almuerzo_max_minutos, dias_laborables, horario_por_dia")
      .eq("persona_id", personaId)
      .order("vigente_desde", { ascending: false });
    setHistorial((data as Tramo[]) ?? []);
  }

  // "Copiar horario de →": precarga el formulario con el horario vigente de
  // otra persona. Sigue llamando a fn_set_horario_semanal solo para quien se
  // está editando — no toca a la persona de la que se copia.
  function copiarDe(personaId: string) {
    setCopiarDeId(personaId);
    if (!personaId) return;
    const h = horarios.get(personaId);
    if (!h) return;
    form.aplicarAnalisis(analizar(h));
  }

  function toggleSeleccion(id: string) {
    setSeleccionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function abrirMasivo(ids: ReadonlySet<string>, boton?: HTMLElement | null) {
    const inicio = partida(editables.filter((p) => ids.has(p.id)));
    formMasivo.aplicarAnalisis(resumir(inicio.horario));
    setParteDeLaSede(inicio.deLaSede);
    setMasivoDesde(hoyLima());
    setMasivoMotivo("");
    focoAlAbrirMasivo.current = boton ?? null;
    setMasivoAbierto(true);
  }

  // Cambiar el horario base no toca la tabla `turnos` (fn_set_horario_semanal es limpio en eso), pero puede dejar turnos puestos
  // que repiten un horario que esta persona ya no tiene — el caso de Diana (set-2026): el turno del día MANDA, así que un
  // «espejo» así sigue generando tardanzas falsas en silencio. Esto solo avisa; se corrige en Semana. Vale igual para una
  // persona que para varias: hasta el 2026-12-29 asignar en bloque no lo miraba.
  async function revisarTurnosPuestos(ids: string[]) {
    if (ids.length === 0) { setAtrasados(null); return; }
    const supabase = createAdminSupabaseClient();
    const { data: periodo, error: errPer } = await supabase.from("periodos_planilla")
      .select("fecha_ini").eq("estado", "abierto")
      .order("fecha_ini", { ascending: true }).limit(1).maybeSingle();
    // Sin periodo abierto (caso raro/borde) el piso es hoy: no hay planilla corriendo a la que avisarle.
    const piso = periodo?.fecha_ini ?? hoyLima();
    const [{ data: puestos, error: errT }, { data: tramos, error: errH }] = await Promise.all([
      traerTodo<TurnoPuesto>((de, a) => supabase.from("turnos").select("persona_id, fecha, hora_entrada, hora_salida, es_descanso")
        .in("persona_id", ids).gte("fecha", piso).order("fecha").order("persona_id").range(de, a)),
      // Sin filtrar vigente_hasta: para saber que un turno repite un horario que ya no tiene hace falta el historial completo.
      supabase.from("horarios_asignados")
        .select("persona_id, hora_entrada, hora_salida, dias_laborables, horario_por_dia, almuerzo_min_minutos, vigente_desde, vigente_hasta")
        .in("persona_id", ids),
    ]);
    // El horario ya se guardó bien. Que no se pudo mirar se dice: callarlo se lee como «no quedó ninguno».
    if (errPer || errT || errH) { setAtrasados("no_se_sabe"); return; }
    const atras = turnosQueQuedaronAtras(puestos ?? [], (tramos as HorarioTramo[] | null) ?? []);
    setAtrasados(atras.size === 0 ? null : personas.filter((p) => atras.has(p.id))
      .map((p) => ({ nombre: `${p.nombres} ${p.apellidos}`, cuantos: atras.get(p.id)!.length })));
  }

  // El puesto base (0588): su propia puerta, aparte del horario. No toca horas, turnos ni pago.
  async function guardarPuestoBase() {
    if (!editando) return;
    setGuardandoBase(true);
    const supabase = createAdminSupabaseClient();
    const { error } = await supabase.rpc("fn_set_puesto_base", {
      p_persona_id: editando.id, p_desde: puestoBaseDesde, p_puesto: puestoBaseSel,
    });
    setGuardandoBase(false);
    if (error) { avisar("error", mensajeDeError(error, "cambiar el puesto base")); return; }
    avisar("ok", `Listo: desde el ${puestoBaseDesde.split("-").reverse().join("/")}, ${editando.nombres} trabaja de base en ${puestoBaseSel === "almacen" ? "almacén" : "piso"}.`);
    await cargar();
  }

  async function guardar() {
    if (!editando) return;
    const horario = form.construirHorario();
    const keys = Object.keys(horario);
    if (keys.length === 0) { avisar("error", "Marca al menos un día de trabajo."); return; }
    const faltaEntrada = form.modoPorDia ? Object.values(form.porDia).some((v) => !v.e) : !form.entrada;
    const faltaSalida = form.modoPorDia ? Object.values(form.porDia).some((v) => !v.s) : !form.salida;
    if (faltaEntrada) { avisar("error", "Falta la hora de entrada de algún día."); return; }
    if (faltaSalida) { avisar("error", "Falta la hora de salida de algún día."); return; }
    if (motivo.trim().length < MOTIVO_MIN) { avisar("error", `Escribe el motivo del cambio (mínimo ${MOTIVO_MIN} caracteres).`); return; }
    const personaId = editando.id;
    setGuardando(true);
    const supabase = createAdminSupabaseClient();
    const { error } = await supabase.rpc("fn_set_horario_semanal", {
      p_persona_id: personaId, p_vigente_desde: desde, p_horario: horario, p_motivo: motivo.trim(),
    });
    setGuardando(false);
    if (error) { avisar("error", mensajeDeError(error)); return; }
    setEditando(null);
    await cargar();
    avisar("ok", "Horario guardado.");
    await revisarTurnosPuestos([personaId]);
  }

  // Asignación masiva: el mismo RPC de siempre, una vez por persona
  // seleccionada, desde el cliente — mismo patrón que ya usan "Hacer
  // permanente en lote" de Turnos y "Aprobar lote" de Incidencias. Cero
  // cambios de lógica o de esquema.
  async function guardarMasivo() {
    const ids = [...seleccionados];
    if (ids.length === 0) return;
    const horario = formMasivo.construirHorario();
    const keys = Object.keys(horario);
    if (keys.length === 0) { avisar("error", "Marca al menos un día de trabajo."); return; }
    const faltaEntrada = formMasivo.modoPorDia ? Object.values(formMasivo.porDia).some((v) => !v.e) : !formMasivo.entrada;
    const faltaSalida = formMasivo.modoPorDia ? Object.values(formMasivo.porDia).some((v) => !v.s) : !formMasivo.salida;
    if (faltaEntrada) { avisar("error", "Falta la hora de entrada de algún día."); return; }
    if (faltaSalida) { avisar("error", "Falta la hora de salida de algún día."); return; }
    if (masivoMotivo.trim().length < MOTIVO_MIN) { avisar("error", `Escribe el motivo del cambio (mínimo ${MOTIVO_MIN} caracteres).`); return; }
    setGuardandoMasivo(true);
    const supabase = createAdminSupabaseClient();
    const fallidos: string[] = [];
    const guardados: string[] = [];
    for (const id of ids) {
      const { error } = await supabase.rpc("fn_set_horario_semanal", {
        p_persona_id: id, p_vigente_desde: masivoDesde, p_horario: horario, p_motivo: masivoMotivo.trim(),
      });
      if (error) {
        const persona = editables.find((x) => x.id === id);
        fallidos.push(persona ? `${persona.nombres} ${persona.apellidos}` : id);
      } else {
        guardados.push(id);
      }
    }
    setGuardandoMasivo(false);
    setMasivoAbierto(false);
    setSeleccionados(new Set());
    await cargar();
    if (fallidos.length === 0) {
      avisar("ok", `Horario asignado a ${ids.length} persona${ids.length === 1 ? "" : "s"}.`);
    } else {
      avisar("error", `No se pudo asignar a: ${fallidos.join(", ")}. El resto sí se guardó.`);
    }
    await revisarTurnosPuestos(guardados);
  }

  // ── Corrección retroactiva (0447) ────────────────────────────────────────
  // Siembra el formulario con el tramo abierto, igual que abrirEdicion: se
  // corrige "hacia lo que de verdad regía", y lo que casi siempre se quiere
  // escribir es el horario que ya está puesto hoy, con la fecha movida atrás.
  function abrirRetro(p: Persona) {
    formRetro.aplicarAnalisis(analizar(horarios.get(p.id)));
    setRetro(p);
    setRetroDesde(ayerLima());
    setRetroMotivo("");
    setRetroPreview(null);
    setRetroPreviewDe(null);
  }
  function cerrarRetro() {
    setRetro(null);
    setRetroPreview(null);
    setRetroPreviewDe(null);
    setRetroMotivo("");
  }

  const retroFaltaEntrada = formRetro.modoPorDia
    ? Object.values(formRetro.porDia).some((v) => !v.e)
    : !formRetro.entrada;
  const retroFaltaSalida = formRetro.modoPorDia
    ? Object.values(formRetro.porDia).some((v) => !v.s)
    : !formRetro.salida;
  const rangoRetroDemasiadoLargo = diasEntreLima(retroDesde, hoy) > MAX_DIAS_RETROACTIVO;

  async function verQueCambiaria() {
    if (!retro) return;
    const horario = formRetro.construirHorario();
    if (Object.keys(horario).length === 0) { avisar("error", "Marca al menos un día de trabajo."); return; }
    if (retroFaltaEntrada) { avisar("error", "Falta la hora de entrada de algún día."); return; }
    if (retroFaltaSalida) { avisar("error", "Falta la hora de salida de algún día."); return; }
    if (rangoRetroDemasiadoLargo) { avisar("error", `Elige una fecha dentro de los últimos ${MAX_DIAS_RETROACTIVO} días — revisa que sea la correcta.`); return; }
    setRetroPreviewCargando(true);
    setRetroPreview(null);
    const supabase = createAdminSupabaseClient();
    const { data, error } = await supabase.rpc("fn_horario_retroactivo_preview", {
      p_persona_id: retro.id, p_horario: horario, p_vigente_desde: retroDesde,
    });
    setRetroPreviewCargando(false);
    if (error) { avisar("error", mensajeDeError(error)); return; }
    setRetroPreview((data as FilaPreview[]) ?? []);
    setRetroPreviewDe(huellaRetro(horario, retroDesde));
  }

  async function confirmarRetro() {
    if (!retro) return;
    // El mismo listón que el camino normal (MOTIVO_MIN/MOTIVO_MAX). Sería
    // incoherente que el camino que REESCRIBE días ya juzgados pidiera menos
    // explicación que el que solo mira hacia adelante. El piso de la base
    // (0447) es 3, igual que el de fn_set_horario_semanal.
    if (retroMotivo.trim().length < MOTIVO_MIN) { avisar("error", `Escribe el motivo de la corrección (mínimo ${MOTIVO_MIN} caracteres).`); return; }
    const horario = formRetro.construirHorario();
    setRetroConfirmando(true);
    const supabase = createAdminSupabaseClient();
    const { error } = await supabase.rpc("fn_corregir_horario_retroactivo", {
      p_persona_id: retro.id, p_horario: horario, p_vigente_desde: retroDesde, p_motivo: retroMotivo.trim(),
    });
    setRetroConfirmando(false);
    if (error) { avisar("error", mensajeDeError(error)); return; }
    cerrarRetro();
    await cargar();
    avisar("ok", "Días ya trabajados corregidos. Las jornadas del rango se volvieron a calcular y el cambio quedó auditado.");
  }

  if (rol !== null && !puedeEditar) {
    return (
      <div className="flex flex-1 flex-col">
        <main className="flex flex-1 items-center justify-center p-6">
          <p className="max-w-md text-center text-taupe">No tienes permiso para editar horarios.</p>
        </main>
      </div>
    );
  }

  const rotuloDeSede = (codigo: string) => etiquetas.get(codigo)?.titulo ?? codigo;
  // Por el rótulo, no por el código: así las dos sedes de Lima quedan juntas
  // y «003» deja de ir primero solo por empezar con un número.
  const porRotulo = (a: string, b: string) => rotuloDeSede(a).localeCompare(rotuloDeSede(b), "es");
  const todasLasSedes = [...new Set(editables.map((p) => sedes[p.sede_base_id] ?? "?"))].sort(porRotulo);
  // RxH y dirección (Gerencia General) no llevan horario: no tenerlo es lo
  // correcto, así que ni cuentan como "sin horario" ni entran al aviso.
  const leCorresponde = (p: Persona) => leCorrespondeHorario(p.tipo_vinculo, p.personal_direccion);
  const sinHorarioLista = filtrados.filter((p) => !estadoDeHoy(p).con && leFaltaHorario(p));
  const porSede = [...new Set(filtrados.map((p) => sedes[p.sede_base_id] ?? "?"))].sort(porRotulo);

  // Resumen superior: sobre `editables` (todo lo que puedes ver), no sobre
  // `filtrados` — si no, los números cambiarían con el filtro que ellos
  // mismos activan, y dejarían de servir como ancla.
  const sinHorarioHoy = editables.filter((p) => !estadoDeHoy(p).con && leFaltaHorario(p)).length;
  const programadosCount = editables.filter((p) => {
    const abierto = horarios.get(p.id);
    return !!abierto && abierto.vigente_desde > hoy;
  }).length;
  const sinFiltrosDeEstado = !filtroEstado && !filtroTipoHorario && !soloProgramados;
  const hayFiltrosActivos = !!busca || !!filtroSede || !!filtroTurno || !sinFiltrosDeEstado;

  function limpiarFiltros() {
    setBusca(""); setFiltroSede(""); setFiltroEstado(""); setFiltroTipoHorario(""); setSoloProgramados(false); setFiltroTurno(null);
  }
  function toggleEstado(v: "con_horario" | "sin_horario") {
    setFiltroEstado((prev) => (prev === v ? "" : v));
  }

  // Un solo día con expediente firmado basta para bloquear todo el rango: la
  // 0447 lo rechaza en la base, esto solo lo dice antes y con la fecha exacta.
  const bloqueadoPorExpediente = (retroPreview ?? []).find((f) => f.tiene_expediente_formal);
  const retroPreviewAlDia =
    retroPreview !== null && retroPreviewDe === huellaRetro(formRetro.construirHorario(), retroDesde);
  const filasConCambio = (retroPreview ?? []).filter(
    (f) => f.minutos_tarde_actual !== f.minutos_tarde_nuevo
      || f.minutos_salida_temprana_actual !== f.minutos_salida_temprana_nuevo
      || f.horas_extra_actual !== f.horas_extra_nuevo,
  );

  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 p-4 sm:p-6">
        <CabeceraHorarios
          seccion="base"
          descripcion="Jornada semanal y descansos de cada integrante. Un cambio conserva el historial."
          ayuda={
            <AyudaPantalla
              titulo="Cómo funcionan los horarios base"
              intro="El horario base es lo que le toca a cada persona una semana normal. Un turno puesto en Semana manda sobre él, solo ese día."
              secciones={[
                { titulo: "Cambiar", texto: "Toca a la persona o cualquiera de sus días. Rige desde la fecha que elijas y lo anterior se conserva." },
                { titulo: "Mañana, día largo o tarde", texto: `${QUE_ES_CADA_TURNO} Toca uno para ver solo a quienes lo hacen al menos un día de su semana; tócalo otra vez para verlas a todas.` },
                { titulo: "Tardanza", texto: "Se mide contra la hora de entrada. Sin horario, ese día no cuenta tardanza ni falta." },
                { titulo: "Sin horario fijo", texto: "Quien cobra por recibo no tiene jornada, y a dirección no le corresponde horario." },
                { titulo: "Días ya trabajados", texto: "Un cambio que ocurrió hace días se corrige desde el menú de la persona. Antes de guardar muestra qué jornadas cambian." },
              ]}
            />
          }
          controles={
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="w-full sm:w-44">
                <Campo tamano="sm" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar persona" aria-label="Buscar persona" />
              </div>
              <div className="min-w-0 flex-1 sm:w-40 sm:flex-none">
                <CampoSelect tamano="sm" value={filtroSede} onChange={(e) => setFiltroSede(e.target.value)} aria-label="Filtrar por sede">
                  <option value="">Todas las sedes</option>
                  {todasLasSedes.map((sd) => <option key={sd} value={sd}>{etiquetas.get(sd)?.texto ?? sd}</option>)}
                </CampoSelect>
              </div>
              <div className="min-w-0 flex-1 sm:w-36 sm:flex-none">
                <CampoSelect tamano="sm" value={filtroTipoHorario} onChange={(e) => setFiltroTipoHorario(e.target.value as typeof filtroTipoHorario)} aria-label="Filtrar por tipo de horario">
                  <option value="">Cualquier tipo</option>
                  <option value="fijo">Rango fijo</option>
                  <option value="varia">Varía por día</option>
                </CampoSelect>
              </div>
              {hayFiltrosActivos && <Boton variante="enlace" className="text-xs text-taupe" onClick={limpiarFiltros}>Limpiar</Boton>}
            </div>
          }
        />

        {!cargando && personas.length > 0 && (
          <>
            {/* ── Para atender: lo pendiente en una línea; cada pastilla filtra la lista. Con «sin horario» activo
                aparece «Asignar horario a las N», que arma la selección y abre el cajón masivo de siempre. ── */}
            <ParaAtender
              items={[
                { clave: "sin", texto: `${sinHorarioHoy} con horario por definir`, n: sinHorarioHoy, tono: "rojo" },
                { clave: "prog", texto: `${programadosCount} programado${programadosCount === 1 ? "" : "s"}`, n: programadosCount, tono: "pizarra" },
              ]}
              activa={filtroEstado === "sin_horario" ? "sin" : soloProgramados ? "prog" : null}
              alTocar={(clave) => {
                if (clave === "sin") { setSoloProgramados(false); toggleEstado("sin_horario"); }
                else { setFiltroEstado(""); setSoloProgramados((v) => !v); }
              }}
              extra={filtroEstado === "sin_horario" && sinHorarioLista.length > 0 ? (
                <Boton variante="primario" tamano="sm"
                  onClick={(e) => { const ids = new Set(sinHorarioLista.map((p) => p.id)); setSeleccionados(ids); abrirMasivo(ids, e.currentTarget); }}>
                  Asignar horario a {sinHorarioLista.length === 1 ? "esta persona" : `las ${sinHorarioLista.length}`} →
                </Boton>
              ) : undefined}
            />
          </>
        )}

        {!cargando && personas.length > 0 && <FiltroDeTurnos elegido={filtroTurno} cuantas={cuantasPorTurno} alElegir={setFiltroTurno} className="mb-4" />}

        {atrasados !== null && (
          <div ref={avisoAtrasados} className="mb-4 scroll-mt-28"><BannerAviso enLinea role="status">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <p className="min-w-0 flex-1 basis-72">
                {atrasados === "no_se_sabe" ? "El horario se guardó, pero no se pudo ver si quedaron turnos puestos con la hora de antes. Míralo en Semana." : (<>
                  <b className="font-medium">Quedaron turnos puestos con la hora de antes, y esos días mandan ellos:</b>{" "}
                  {lista(atrasados.map((x) => `${x.nombre} (${x.cuantos})`))}. En Semana están en «distintos a su horario base».
                </>)}
              </p>
              <span className="flex items-center gap-4">
                <Link href={RUTA_HORARIOS.semana} className="font-medium underline underline-offset-4">Ir a Semana</Link>
                <Boton variante="enlace" className="text-taupe" onClick={() => setAtrasados(null)}>Cerrar</Boton>
              </span>
            </div>
          </BannerAviso></div>
        )}

        {/* ── Selección múltiple: solo aparece cuando hay algo elegido ── */}
        {seleccionados.size > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-control border border-taupe/30 bg-hueso px-4 py-2.5 text-sm">
            <span className="font-medium text-tinta">{seleccionados.size} seleccionada{seleccionados.size === 1 ? "" : "s"}</span>
            <Boton variante="primario" tamano="sm" onClick={(e) => abrirMasivo(seleccionados, e.currentTarget)}>Asignar horario →</Boton>
            <Boton variante="secundario" tamano="sm" onClick={() => setSeleccionados(new Set())}>Cancelar selección</Boton>
          </div>
        )}

        {cargando ? <Cargando /> : porSede.length === 0 ? (
          <p className="text-sm text-taupe">Ninguna persona coincide con la búsqueda o los filtros.</p>
        ) : porSede.map((sede) => {
          const deSede = filtrados.filter((p) => (sedes[p.sede_base_id] ?? "?") === sede);
          return (
            <section key={sede} className="@container mb-8">
              <h2 className="mb-2 flex items-baseline gap-2">
                <span className="font-serif text-lg">{rotuloDeSede(sede)}</span>
                {rotuloDeSede(sede) !== sede && <span className="text-sm text-taupe">{sede}</span>}
              </h2>

              {celular ? (
                // Pegadas arriba al bajar: sin su letra, un bloque no dice qué día es.
                <div className="sticky top-16 z-[2] -mx-1 rounded-control bg-crema px-1 py-1.5"><SieteDias dias={DIAS_DE_LUNES_A_DOMINGO.map((d) => ({ abr: ABR[d] }))} /></div>
              ) : (
                <div aria-hidden className={`${COLUMNAS_BASE} pb-1 text-center text-xs text-taupe`}>
                  <span /><span />{["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => <span key={d}>{d}</span>)}<span /><span />
                </div>
              )}
              <ul>
                {deSede.map((p) => {
                  const abierto = horarios.get(p.id);
                  const programado = !!abierto && abierto.vigente_desde > hoy;
                  const h = horarioDeHoy(p);
                  const a = h ? analizar(h) : null;
                  const conSemana = a !== null && a.dias.length > 0;
                  const semana = a ? a.dias.reduce((acc, d) => acc + horasDia(a.porDia[d].e, a.porDia[d].s, a.porDia[d].r), 0) : 0;
                  // Máximo legal de una practicante (0324, art. 44 Ley 28518). `null` para cualquiera que no sea practicante, o que
                  // lo sea pero sin modalidad fijada todavía: en los dos casos no hay contra qué avisar.
                  const maxLegal = maximoSemanalPracticante(p.tipo_vinculo, p.practicante_modalidad);
                  const seExcede = maxLegal !== null && conSemana && semana > maxLegal + 0.01;
                  const faltaModalidad = maxLegal === null && p.tipo_vinculo === "practicante" && !p.practicante_modalidad;
                  const aFuturo = programado ? analizar(abierto) : null;
                  const almacen = bases !== null && baseEsAlmacen(bases.get(p.id) ?? [], hoy);
                  const prueba = pruebas.get(p.id);
                  // Solo lo que está por cambiar: quien entra, o quien termina en los próximos 60 días (la ventana de Contratos).
                  const v = ventanas.get(p.id);
                  // Programado para cuando su contrato ya terminó: no va a servir si no se decide que sigue.
                  const tarde = programado && fueraDeSusFechas(v, abierto.vigente_desde) === "despues";
                  const fechas = v && ((v.desde && v.desde > hoy) || (v.hasta && (tarde || v.hasta <= sumarDias(hoy, 60)))) ? lineaDeFechas(v, hoy) : "";
                  return (
                    <FilaBase
                      key={p.id}
                      celular={celular}
                      nombre={`${p.nombres} ${p.apellidos}`}
                      corto={`${p.nombres.split(" ")[0]}${p.apellidos ? ` ${p.apellidos[0]}.` : ""}`}
                      elegida={seleccionados.has(p.id)}
                      alElegir={() => toggleSeleccion(p.id)}
                      semana={conSemana ? semanaDelHorario(a) : null}
                      tipo={filtroTurno}
                      horas={conSemana ? fmtH(semana) : null}
                      detalle={conSemana && h ? `desde ${fechaCorta(h.vigente_desde)}` : null}
                      alCambiar={(boton) => abrirEdicion(p, boton)}
                      sinSemana={leCorresponde(p) ? (
                        <Boton variante="primario" tamano="sm" onClick={(e) => abrirEdicion(p, e.currentTarget)}>{programado ? "Hoy no tiene horario: cambiar" : "Asignar horario"}</Boton>
                      ) : (
                        <span className="text-sm text-taupe" title={p.tipo_vinculo === "rxh"
                          ? "Por honorarios: no tiene jornada ni horario (Reglamento, art. 2.5). En Semana solo se anota cuándo se la necesita."
                          : "Personal de dirección o sin vínculo de trabajo: no le corresponde horario"}>
                          {p.tipo_vinculo === "rxh" ? "Sin horario fijo" : "No requiere horario"}
                        </span>
                      )}
                      marcas={fechas || prueba || almacen || programado || seExcede || faltaModalidad ? (
                        <>
                          {fechas && <span>{v?.entra_por === "pase" && fueraDeSusFechas(v, hoy) === "antes" ? "Pasa a planilla" : "Trabaja"} {fechas}</span>}
                          <EtiquetaPrueba fila={prueba} />
                          {almacen && <Insignia variante="neutral" tamano="sm">Almacén de base</Insignia>}
                          {programado && aFuturo && (
                            <>
                              <Insignia variante="informativo" tamano="sm">Programado</Insignia>
                              <span>desde {fechaCorta(abierto.vigente_desde)}: {queCambia(conSemana ? a.porDia : null, aFuturo.porDia)}</span>
                              {tarde && <Insignia variante="advertencia" tamano="sm">Después de su último día</Insignia>}
                            </>
                          )}
                          {seExcede && <span title={`Supera el máximo legal de ${maxLegal} h/semana de una practicante ${p.practicante_modalidad} (art. 44, Ley 28518)`}><Insignia variante="alerta" tamano="sm">supera {maxLegal} h legales</Insignia></span>}
                          {faltaModalidad && <span title="Sin modalidad fijada en Equipo, no se puede avisar de su máximo legal"><Insignia variante="advertencia" tamano="sm">falta su modalidad</Insignia></span>}
                        </>
                      ) : undefined}
                      menu={
                        <Menu trigger={({ alternar }) => (
                          <BotonIcono etiqueta={`Más acciones para ${p.nombres} ${p.apellidos}`} icono={<MoreHorizontal aria-hidden />} onClick={alternar} />
                        )}>
                          <MenuItem onClick={() => abrirEdicion(p)}>{abierto ? "Cambiar el horario" : "Asignar horario"}</MenuItem>
                          {/* Vuelve a medir días que quizá ya se pagaron: por eso va aparte y con su nombre. */}
                          {h && <MenuItem onClick={() => abrirRetro(p)}>Corregir días ya trabajados…</MenuItem>}
                        </Menu>
                      }
                    />
                  );
                })}
              </ul>
            </section>
          );
        })}

        {/* ── Drawer: editar / asignar una persona ── */}
        <Drawer
          abierto={editando !== null}
          onCerrar={() => setEditando(null)}
          bloqueado={guardando}
          titulo={editando ? `Horario de ${editando.nombres} ${editando.apellidos}` : undefined}
          volverElFocoA={focoAlAbrir}
        >
          <div className="flex items-end gap-1">
            <Campo etiqueta="Rige desde" type="date" min={hoy} value={desde} onChange={(e) => setDesde(e.target.value)} />
            <span className="pb-2.5"><Pista sobre="la fecha">
              De hoy en adelante; lo anterior se conserva. Si el cambio ya ocurrió hace días, cierra esto y usa «Corregir días ya trabajados», en el menú de la persona.
            </Pista></span>
          </div>
          {/* Guardar reemplaza todo lo que empieza desde esa fecha (fn_set_horario_semanal): si ya había uno programado, se dice antes. */}
          {(() => {
            const futuros = historial.filter((t) => t.vigente_desde >= desde && t.vigente_desde > hoy).map((t) => `el ${diaMes(t.vigente_desde)}`).reverse();
            return futuros.length > 0 && (
              <BannerAviso enLinea variante="advertencia" className="mt-3 text-sm">
                Ya tiene otro horario programado desde {lista(futuros)}. Guardar este lo reemplaza.
              </BannerAviso>
            );
          })()}

          {editando && fueraDeSusFechas(ventanas.get(editando.id), desde) === "despues" && (
            <BannerAviso enLinea variante="advertencia" className="mt-3 text-sm">
              {fraseDeFechas(ventanas.get(editando.id), hoy)} Este horario empieza después: solo servirá si sigue.
            </BannerAviso>
          )}
          {parteDeLaSede && <p className="mt-3 text-sm text-taupe">Empieza con el horario que más se repite en su sede.</p>}

          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-taupe">Copiar el horario de otra persona</summary>
            <div className="mt-2">
              <BuscadorPersona
                etiqueta="Copiar de"
                opciones={editables
                  .filter((x) => x.id !== editando?.id && horarios.has(x.id))
                  .map((x) => ({ id: x.id, nombre: `${x.nombres} ${x.apellidos}`, sede: sedes[x.sede_base_id] ?? null }))}
                value={copiarDeId}
                onChange={copiarDe}
              />
            </div>
          </details>

          {historial.length > 1 && (
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-taupe">Sus horarios anteriores ({historial.length - 1})</summary>
              <ul className="mt-2 flex flex-col gap-1.5">
                {historial.map((t, i) => {
                  const at = analizar(t);
                  const resumen = at.dias.length === 0 ? "sin días"
                    : at.uniforme ? `${at.e}–${at.s}, ${textoDescanso(at.dias)}` : "varía por día";
                  const esActual = i === 0;
                  return (
                    <li key={`${t.vigente_desde}-${t.vigente_hasta ?? "abierto"}`} className="flex items-center justify-between gap-2 text-xs text-taupe">
                      <span>
                        <span className="text-tinta">{fechaCorta(t.vigente_desde)}</span>
                        {" — "}{esActual ? "actual" : (t.vigente_hasta ? fechaCorta(t.vigente_hasta) : "hoy")}: {resumen}
                      </span>
                      {!esActual && (
                        <button type="button" onClick={() => form.aplicarAnalisis(at)} className="shrink-0 text-pizarra underline hover:text-tinta">
                          Volver a usar este
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </details>
          )}

          <GrillaHorario f={form} />

          {(() => {
            // Para una practicante, "meta 45h" no significa nada: lo que
            // importa es si se pasa del MÁXIMO LEGAL de su modalidad
            // (0324, art. 44 Ley 28518) — un número muy distinto de la
            // meta genérica de jornada del resto del equipo, y que si se
            // cruza no es un objetivo de más, es una jornada que no le
            // corresponde por ley.
            const maxLegal = editando ? maximoSemanalPracticante(editando.tipo_vinculo, editando.practicante_modalidad) : null;
            if (maxLegal !== null) {
              const seExcede = form.totalSemana > maxLegal + 0.01;
              return (
                <div className={`mt-4 rounded-control px-3 py-2 text-sm ${seExcede ? "bg-rojo/10" : "bg-sand/30"}`}>
                  <span className="font-medium text-tinta">{fmtH(form.totalSemana)}</span>
                  <span className="text-taupe"> de {maxLegal} h, su máximo legal</span>
                  {seExcede && <span className="text-rojo">: se pasa por {fmtH(form.totalSemana - maxLegal)} (Ley 28518, art. 44)</span>}
                </div>
              );
            }
            if (editando?.tipo_vinculo === "practicante") {
              return (
                <div className="mt-4 rounded-control bg-ambar/10 px-3 py-2 text-sm text-ambar">
                  {fmtH(form.totalSemana)} por semana. Falta su modalidad en Equipo para saber su máximo legal.
                </div>
              );
            }
            // La jornada que fijó DO (0584) manda sobre la meta general: quien tiene 30 h se mide contra 30.
            const jornada = editando ? jornadas.get(editando.id) ?? null : null;
            const meta = jornada ?? META_SEMANA;
            return (
              <div className="mt-5">
                <p className="flex items-baseline justify-between text-sm text-taupe">
                  <span><strong className="text-lg text-tinta">{fmtH(form.totalSemana)}</strong> de {fmtH(meta)}</span>
                  {form.totalSemana > meta + 0.01 && <span className="text-ambar">sobran {fmtH(form.totalSemana - meta)}</span>}
                  {form.totalSemana < meta - 0.01 && <span className="text-ambar">faltan {fmtH(meta - form.totalSemana)}</span>}
                </p>
                <BarraDeHoras horas={form.totalSemana} tope={meta} className="mt-1.5" />
              </div>
            );
          })()}

          {/* El máximo de una practicante ya se dijo arriba, y a dirección la ley la excluye de la jornada máxima. */}
          <AvisosDeLaSemana f={form} sinMaximo={!editando || editando.personal_direccion || maximoSemanalPracticante(editando.tipo_vinculo, editando.practicante_modalidad) !== null} />

          {editando && bases !== null && tiposSede[editando.sede_base_id] === "tienda" && (() => {
            const desdeBase = baseVigenteDesde(bases.get(editando.id) ?? [], hoy);
            const programada = (bases.get(editando.id) ?? []).find((x) => x.vigente_desde > hoy) ?? null;
            const actual = desdeBase ? "almacen" : "piso";
            return (
              <div className="mt-5 space-y-2 border-t border-sand pt-4">
                <Rotulo como="h3" className="flex items-center">Puesto base
                  <Pista sobre="el puesto base">Dónde trabaja todo su turno, todos los días. Lo de un día suelto se elige en Semana y manda sobre esto. No cambia sus horas ni su pago.</Pista>
                </Rotulo>
                <div role="group" aria-label="Puesto base" className="flex flex-wrap items-center gap-2">
                  <Filtro activo={puestoBaseSel === "piso"} onClick={() => setPuestoBaseSel("piso")}>Piso</Filtro>
                  <Filtro activo={puestoBaseSel === "almacen"} onClick={() => setPuestoBaseSel("almacen")}>Almacén</Filtro>
                  {desdeBase && <span className="text-xs text-taupe">en almacén desde el {desdeBase.split("-").reverse().join("/")}</span>}
                  {programada && <span className="text-xs text-taupe">programado: almacén desde el {programada.vigente_desde.split("-").reverse().join("/")}</span>}
                </div>
                {/* Solo si hay algo que guardar: con el puesto de siempre elegido, una fecha y un botón apagado sobran. */}
                {(puestoBaseSel !== actual || programada) && (
                  <div className="flex flex-wrap items-end gap-3">
                    <Campo etiqueta="Desde" type="date" min={hoy} value={puestoBaseDesde} onChange={(e) => setPuestoBaseDesde(e.target.value || hoy)} />
                    <Boton variante="secundario" onClick={() => void guardarPuestoBase()} cargando={guardandoBase} disabled={guardandoBase}>Cambiar el puesto</Boton>
                  </div>
                )}
              </div>
            );
          })()}

          <div className="mt-4">
            <AreaTexto
              etiqueta="Motivo (obligatorio)"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Quién lo pidió y para qué"
              rows={2}
              maxLength={MOTIVO_MAX}
            />
            <ContadorMotivo texto={motivo} />
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <Boton variante="secundario" onClick={() => setEditando(null)} disabled={guardando}>Cancelar</Boton>
            <Boton variante="primario" onClick={guardar} cargando={guardando} disabled={motivo.trim().length < MOTIVO_MIN}>Guardar horario</Boton>
          </div>
        </Drawer>

        {/* ── Drawer: asignación masiva ── */}
        <Drawer
          abierto={masivoAbierto}
          onCerrar={() => setMasivoAbierto(false)}
          bloqueado={guardandoMasivo}
          titulo={`Asignar horario a ${seleccionados.size} persona${seleccionados.size === 1 ? "" : "s"}`}
          volverElFocoA={focoAlAbrirMasivo}
        >
          <Campo etiqueta="Rige desde" type="date" min={hoy} value={masivoDesde} onChange={(e) => setMasivoDesde(e.target.value)} />
          {(() => {
            const con = editables.filter((p) => { const d = horarios.get(p.id)?.vigente_desde ?? ""; return seleccionados.has(p.id) && d > hoy && d >= masivoDesde; });
            return con.length > 0 && (
              <BannerAviso enLinea variante="advertencia" className="mt-3 text-sm">
                {con.length === 1 ? "Ya tiene" : "Ya tienen"} otro horario programado para más adelante, y guardar este lo reemplaza: {lista(con.map((p) => `${p.nombres} ${p.apellidos}`))}.
              </BannerAviso>
            );
          })()}
          {(() => {
            const terminan = editables.filter((p) => seleccionados.has(p.id) && fueraDeSusFechas(ventanas.get(p.id), masivoDesde) === "despues");
            return terminan.length > 0 && (
              <BannerAviso enLinea variante="advertencia" className="mt-3 text-sm">
                Este horario empieza después de su último día, y solo servirá si {terminan.length === 1 ? "sigue" : "siguen"}: {lista(terminan.map((p) => `${p.nombres} ${p.apellidos} (${diaCorto(ventanas.get(p.id)!.hasta!, hoy)})`))}.
              </BannerAviso>
            );
          })()}
          {parteDeLaSede && <p className="mt-3 text-sm text-taupe">Empieza con el horario que más se repite en su sede.</p>}

          <GrillaHorario f={formMasivo} />

          {(() => {
            const practicantes = [...seleccionados]
              .map((id) => editables.find((p) => p.id === id))
              .filter((p): p is Persona => !!p && p.tipo_vinculo === "practicante");
            if (practicantes.length === 0) return null;
            const excedidas = practicantes.filter((p) => {
              const max = maximoSemanalPracticante(p.tipo_vinculo, p.practicante_modalidad);
              return max !== null && formMasivo.totalSemana > max + 0.01;
            });
            return (
              <div className={`mt-4 rounded-control px-3 py-2 text-sm ${excedidas.length ? "bg-rojo/10 text-rojo" : "bg-ambar/10 text-ambar"}`}>
                {excedidas.length > 0
                  ? `Supera el máximo legal de ${excedidas.length} practicante${excedidas.length === 1 ? "" : "s"} seleccionada${excedidas.length === 1 ? "" : "s"}: ${excedidas.map((p) => `${p.nombres} ${p.apellidos}`).join(", ")}.`
                  : `${practicantes.length} de las seleccionadas ${practicantes.length === 1 ? "es practicante" : "son practicantes"} : revisa su máximo legal.`}
              </div>
            );
          })()}

          <p className="mt-5 text-sm text-taupe"><strong className="text-lg text-tinta">{fmtH(formMasivo.totalSemana)}</strong> por semana</p>
          <AvisosDeLaSemana f={formMasivo} />

          <div className="mt-4">
            <AreaTexto
              etiqueta="Motivo (obligatorio)"
              value={masivoMotivo}
              onChange={(e) => setMasivoMotivo(e.target.value)}
              placeholder="Quién lo pidió y para qué"
              rows={2}
              maxLength={MOTIVO_MAX}
            />
            <ContadorMotivo texto={masivoMotivo} />
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <Boton variante="secundario" onClick={() => setMasivoAbierto(false)} disabled={guardandoMasivo}>Cancelar</Boton>
            <Boton variante="primario" onClick={guardarMasivo} cargando={guardandoMasivo} disabled={masivoMotivo.trim().length < MOTIVO_MIN}>Guardar para {seleccionados.size}</Boton>
          </div>
        </Drawer>

        {/* ── Corregir un horario pasado (0447): aparte del cambio normal ──
            Va en Modal y no en Drawer a propósito: la tabla comparativa de
            abajo tiene cinco columnas por jornada, y esa es la única garantía
            que tiene quien aprueba de qué está a punto de reescribir. En una
            columna de 460 px se leería con scroll horizontal. */}
        <Modal
          abierto={retro !== null}
          onCerrar={cerrarRetro}
          bloqueado={retroPreviewCargando || retroConfirmando}
          ancho="lg"
          titulo={retro ? `Corregir días ya trabajados de ${retro.nombres} ${retro.apellidos}` : undefined}
        >
          <div className="flex items-end gap-1">
            <Campo
              etiqueta="Rigió desde"
              type="date"
              max={ayerLima()}
              value={retroDesde}
              onChange={(e) => { setRetroDesde(e.target.value); setRetroPreview(null); }}
            />
            <span className="pb-2.5"><Pista sobre="corregir días ya trabajados">Para un cambio que de verdad ocurrió hace días y recién se registra. Vuelve a medir esas jornadas y queda auditado con tu motivo.</Pista></span>
          </div>
          {rangoRetroDemasiadoLargo && (
            <p className="mt-1.5 text-xs text-rojo">
              Más de {MAX_DIAS_RETROACTIVO} días atrás: revisa la fecha.
            </p>
          )}

          <div className="mt-4">
            <GrillaHorario f={formRetro} />
          </div>

          <p className="mt-5 text-sm text-taupe"><strong className="text-lg text-tinta">{fmtH(formRetro.totalSemana)}</strong> de {META_SEMANA} h</p>

          <div className="mt-4">
            <AreaTexto
              etiqueta="Motivo (obligatorio)"
              value={retroMotivo}
              onChange={(e) => { setRetroMotivo(e.target.value); }}
              placeholder="El horario cambió el lunes y recién se registra hoy"
              maxLength={MOTIVO_MAX}
            />
            <ContadorMotivo texto={retroMotivo} />
          </div>

          <div className="mt-4 flex justify-end">
            <Boton variante="secundario" onClick={verQueCambiaria} cargando={retroPreviewCargando} disabled={rangoRetroDemasiadoLargo}>
              Ver qué cambiaría
            </Boton>
          </div>

          {retroPreview && (
            <div className="mt-4 border-t border-sand pt-4">
              {retroPreview.length === 0 ? (
                <p className="text-sm text-taupe">No hay jornadas que recalcular en esas fechas.</p>
              ) : (
                <>
                  <p className="mb-2 text-sm">
                    <span className="font-medium text-tinta">{filasConCambio.length}</span> de {retroPreview.length}
                    {" "}día(s) del rango cambiarían.
                  </p>
                  {bloqueadoPorExpediente && (
                    <div className="mb-3 rounded-control bg-rojo/10 px-3 py-2 text-sm text-rojo">
                      El {fechaCorta(bloqueadoPorExpediente.fecha)} tiene un expediente firmado o entregado: resuélvelo o anúlalo en Disciplina primero.
                    </div>
                  )}
                  {filasConCambio.length > 0 && (
                    <div className="mb-3 overflow-x-auto">
                      <Tabla className="[font-variant-numeric:tabular-nums]">
                        <TablaEncabezado>
                          <Th>Fecha</Th>
                          <Th>Tardanza</Th>
                          <Th>Salida antic.</Th>
                          <Th>Tiempo extra</Th>
                          <Th>{null}</Th>
                        </TablaEncabezado>
                        <tbody>
                          {filasConCambio.map((f) => (
                            <Fila key={f.fecha}>
                              <td className="px-4 py-2">{fechaCorta(f.fecha)}</td>
                              <td className="px-4 py-2">{f.minutos_tarde_actual ?? 0} → <span className="text-tinta">{f.minutos_tarde_nuevo ?? 0} min</span></td>
                              <td className="px-4 py-2">{f.minutos_salida_temprana_actual ?? 0} → <span className="text-tinta">{f.minutos_salida_temprana_nuevo ?? 0} min</span></td>
                              <td className="px-4 py-2">{f.horas_extra_actual ?? 0} → <span className="text-tinta">{f.horas_extra_nuevo ?? 0} h</span></td>
                              <td className="px-4 py-2">
                                {f.tiene_expediente_formal && <Insignia variante="alerta">expediente formal</Insignia>}
                              </td>
                            </Fila>
                          ))}
                        </tbody>
                      </Tabla>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {retroPreview !== null && !retroPreviewAlDia && (
            <p className="mt-3 text-xs text-ambar">
              Cambiaste algo: vuelve a pulsar «Ver qué cambiaría».
            </p>
          )}

          <div className="mt-5 flex justify-end gap-3">
            <Boton variante="secundario" onClick={cerrarRetro} disabled={retroConfirmando}>Cancelar</Boton>
            <Boton
              variante="primario"
              onClick={confirmarRetro}
              cargando={retroConfirmando}
              disabled={!retroPreviewAlDia || !!bloqueadoPorExpediente || retroMotivo.trim().length < MOTIVO_MIN}
            >
              Confirmar corrección
            </Boton>
          </div>
        </Modal>
      </main>
    </div>
  );
}
