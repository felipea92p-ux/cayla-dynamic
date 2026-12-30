"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createAdminSupabaseClient, type Json } from "@cayla-dynamic/database";
import { usePersonaActual } from "@/lib/admin/use-rol";
import { AREA_DEFAULT, AREAS_FALLBACK, parseAreas, areaCorto, esOperativaEn, type Area } from "@/lib/areas";
import { Cargando, SinDatos } from "@/components/cargando";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { useFiltroGuardado } from "@/lib/admin/use-filtro-guardado";
import { useToast } from "@/components/toast";
import { AyudaPantalla } from "@/components/ui/ayuda-pantalla";
import { CabeceraHorarios } from "@/components/horarios/cabecera-horarios";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { BotonIcono } from "@/components/ui/boton-icono";
import { ChevronLeft, ChevronRight, Clock, MoreHorizontal, UserRound } from "lucide-react";
import { Conmutador } from "@/components/ui/conmutador";
import { Pista } from "@/components/ui/pista";
import { Rotulo } from "@/components/ui/rotulo";
import { Menu, MenuItem } from "@/components/ui/menu";
import { ParaAtender } from "@/components/ui/para-atender";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { Campo, CampoSelect } from "@/components/ui/campo";
import { Filtro } from "@/components/ui/filtro";
import { Insignia } from "@/components/ui/insignia";
import { Interruptor } from "@/components/ui/interruptor";
import { Modal } from "@/components/ui/modal";
import { cuentaEnCobertura, esRolEncargada, fechaLima, horaLima, hoyLima, leCorrespondeHorario, puedeOperarEquipo, puedeVerTodasLasSedes, rangoDelDiaLima, type MarcajeDelDia, sumarDias } from "@cayla-dynamic/shared";
import { diaDeLaSedeDe, esperadoDelDia, esTurnoEspejoViejo, horarioVigente, refrigerioDelDia, type HorarioTramo, type TurnoDia } from "@/lib/admin/jornada-esperada";
import { cicloVigente, type DiaTrabajado } from "@/lib/admin/ciclo-sobretiempo";
import { consecuenciaDeUsarBase as consecuenciaDeUsarBaseLib } from "@/lib/admin/revision-turnos";
import { useAvisosHorarios } from "@/lib/admin/use-avisos-horarios";
import { useAlDia } from "@/lib/tiempo-real";
import { leerAlmuerzosDecididos } from "@/lib/almuerzos-decididos";
import { loDeSiempre } from "@/lib/admin/lo-de-siempre";
import { olvidarSemana, recordarSemana, semanaRecordada } from "@/lib/admin/semana-que-se-mira";
import { RUTA_HORARIOS } from "@/lib/admin/secciones-horarios";
import { etiquetaSedeSinTurnos } from "@/lib/admin/cobertura-turnos";
import { celdaConNombres, horasDeLaSemana, type TurnoConNombre } from "@/lib/admin/semana-con-nombres";
import { PISO, aHHMM, almacenConLoReal, argumentosDeGuardado, esPiso, problemaDeTramos, puestoDesdeFilas, sugerirTramo, textoPuesto, tramosEnAlmacen, type PuestoDelDia, type TramoDecimal } from "@/lib/admin/almacen";
import { baseEsAlmacen, baseVigenteDesde, leerPuestosResueltos, type PeriodoBase } from "@/lib/puestos-resueltos";
import { avisoDeCopiar, conviveDarDescanso, cuerpoDelAviso, lineaDeSemana, TEXTO_CONFIRMAR_TRABAJO_EN_FERIADO, tituloDelAviso, type PersonaEnFeriado } from "@/lib/admin/prueba-en-feriado";
import { minutosSiAlmuerza, planParaGuardar, problemaDelAlmuerzo, SIN_PLAN, tramoDelAlmuerzo, type PlanDeAlmuerzo } from "@/lib/admin/almuerzo-planificado";
import { problemaDeHoras, type CampoDeHora } from "@/lib/admin/hora-de-marca";
import { almuerzaConEseTurno, turnoHabitual, type DiaConTurno } from "@/lib/admin/turno-habitual";
import type { Alcance } from "@/lib/admin/horario-en-fechas";
import type { FilaPrueba } from "@/lib/admin/pruebas";
import type { CambioUbicacion, Ubicacion } from "@/lib/terminal/ubicacion";
import { RepeticionDelDia } from "./repeticion-del-dia";
import { PropuestaDeLaSemana } from "./sugerencia-semana";
import { BorradorDeLaSemana, type FilaComparativa } from "./borrador-de-la-semana";
import { CambioEnFechas } from "./cambio-en-fechas";
import { LimitesDeLaSemana } from "./limites-de-la-semana";
import { HacerPermanente, type TurnoParaSiempre } from "./hacer-permanente";
import { CambiosSinGuardar } from "./cambios-sin-guardar";
import { EditorSemana, FRANJA } from "./editor-semana";
import { TablaSemana, type CasillaSemana, type FilaSemana } from "./tabla-semana";
import { CambioDelEquipoDetalle } from "./cambio-del-equipo";
import { HastaCuando } from "./hasta-cuando";
import { BarrasDelDia, type BarraDelDia } from "@/components/horarios/barras-del-dia";
import { MapaSemana } from "@/components/horarios/mapa-semana";
import { PanelHora } from "@/components/horarios/panel-hora";
import { FiltroDeTurnos } from "@/components/horarios/filtro-de-turnos";
import { SumarOcultas } from "@/components/horarios/sumar-ocultas";
import { IconoDeQuienSeSuma, LeyendaDeHoras, MuestraDeDistinto } from "@/components/horarios/piezas";
import { PendientesDeLaSemana } from "@/components/horarios/pendientes-de-la-semana";
import { SelectorDeSede } from "@/components/horarios/selector-de-sede";
import { cambioPartido, type Pendiente } from "@/lib/admin/pendientes-de-la-semana";
import { SemanaPersona, horasTexto } from "@/components/horarios/semana-persona";
import { VistaTelefono } from "@/components/horarios/vista-telefono";
import { cuantasHacen, haceTurno, type TurnosDe } from "@/lib/admin/filtro-de-turno";
import { NOMBRE_DEL_TURNO, QUE_ES_CADA_TURNO, type TipoDeTurno } from "@/lib/turno-color";
import { ejeDe, lugarInicial, porAtender, type Ahora, type DiaVista, type Lugar } from "@/lib/admin/vista-horarios";
import { comoPropuesta, compararSemanas, cumpleJornada, esTablaInexistente, filasDelBorradorParaGuardar, horasNetas, semanaDesdeBorrador, type FilaDiaBorrador, type SemanaTurnos } from "@/lib/admin/borrador-semana";
import { FIN_DE_LA_LINEA, personasDelDiaCerrado, planDelDia, ventaPedia, type VentanaDia } from "@/lib/admin/repeticion";
import { lideresDelDia, metasPorFecha, pideEn, type MetaDelDia, type FilaMeta } from "@/lib/admin/metas-cobertura";
import { leerMetasDeCobertura } from "@/lib/admin/leer-metas";
import { MetasDeCobertura } from "./metas-de-cobertura";
import { semillaDe, sugerirSemana, type DiaSugerencia, type PersonaSugerencia, type Propuesta, type Turno as TurnoMin } from "@/lib/admin/sugerencia-turnos";
import { aMinutos, diaDeLaSemana, diasDeAusencia, filasParaPublicar, promedioDeCompras, restriccionesDesdeDisponibilidad } from "@/lib/admin/sugerencia-entrada";
import { choqueCon, limitesPorDia, turnosEncima, type LimitesPorDia } from "@/lib/admin/limites-en-turnos";
import { avisosDeLosCambios, claveDe, DESCANSO_MINIMO_HORAS, filasDeCambios, mismoTurno, porGuardar, sinPisarFeriados, turnosMasUsados, type Aviso, type Pedido } from "@/lib/admin/edicion-semana";
import { diaMes } from "@/lib/disponibilidad";
import { useAlcanceDeCambios } from "@/lib/admin/use-alcance-de-cambios";
import { useCambiosDeSemana, useNoPerderCambios } from "@/lib/admin/use-cambios-de-semana";
import { cambioDelEquipo, estaEnLaSemana, fraseDeFechas, fueraDeSusFechas, lineaDeFechas, pendienteDeSuContrato, porDecidir, semanaCortada, textoDelCambio, type Ventana, type Ventanas } from "@/lib/admin/ventanas-horario";
import { cuantasSeSuman, esPorHonorarios, seSumaEl, seSumaTodaLaSemana, textoDeQuienesSeSuman } from "@/lib/admin/quienes-se-suman";
import { interruptoresVidrio } from "@/lib/vidrio";
import { prefiereQuieto } from "@/lib/vidrio-movimiento";
import { useEsCelular } from "@/lib/use-vidrio-lateral";
import type { ReactNode } from "react";

// ── Fechas (todo en ISO yyyy-mm-dd, semana de lunes a domingo) ──────────────
function parseISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function diaSemana(iso: string): number {
  return parseISO(iso).getUTCDay(); // 0=domingo … 6=sábado
}
function lunesDeLaSemana(iso: string): string {
  const dow = diaSemana(iso);
  return sumarDias(iso, dow === 0 ? -6 : 1 - dow);
}
const DIAS_ABR = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const DIAS_LARGOS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function etiquetaDia(iso: string): { abr: string; num: string } {
  const d = parseISO(iso);
  return { abr: DIAS_ABR[d.getUTCDay()], num: `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}` };
}

interface Persona { id: string; nombres: string; apellidos: string; rol: string; funcion: string; esEncargadaPiso: boolean; /** Para el horario: quien tiene su pase programado ya es «planilla». */ tipoVinculo: string | null; /** El guardado en su ficha, hoy. */ vinculo: string | null; personal_direccion: boolean | null; }
/** «María V.»: en una casilla o un círculo no cabe el completo, y con la inicial del apellido dos «Diana» se distinguen. */
const nombreCorto = (p: { nombres: string; apellidos?: string | null }) => `${p.nombres.split(" ")[0]}${p.apellidos ? ` ${p.apellidos[0]}.` : ""}`;

/** «21 – 27 dic», o «28 dic – 3 ene» cuando la semana cruza de mes. */
function rangoDeSemana(lunes: string): string {
  const [a, ma] = etiquetaDia(lunes).num.split(" "), fin = etiquetaDia(sumarDias(lunes, 6)).num;
  return fin.endsWith(` ${ma}`) ? `${a} – ${fin}` : `${a} ${ma} – ${fin}`;
}

// El tramo de horario y "quién le tocaba trabajar ese día" viven en
// jornada-esperada.ts — es la misma cascada que usa el backend
// (fn_recalcular_jornada) y que ya adoptaron incidencias/horas/correcciones.
// Escribir una copia acá sería exactamente la quinta que CLAUDE.md prohíbe.
type Horario = HorarioTramo;
type Turno = TurnoDia;
interface Sede { id: string; codigo: string; nombre: string; tipo: string; ciudad: string | null }

type Celda =
  | { tipo: "turno"; entrada: string; salida: string | null; refrigerio?: number }
  | { tipo: "default"; entrada: string; salida: string | null; refrigerio?: number }
  | { tipo: "descanso" }
  | { tipo: "libre" }
  /** Ese día todavía no entra, o ya terminó su contrato (0653). */
  | { tipo: "fuera"; cuando: "antes" | "despues" };
const SIN_VENTANAS: Ventanas = new Map();

const hhmm = (t?: string | null) => (t ? t.slice(0, 5) : "");
/** El turno de una celda en minutos; null = ese día no trabaja. */
function enMinutos(c: Celda): TurnoMin | null {
  if (c.tipo !== "turno" && c.tipo !== "default") return null;
  return { entrada: aMinutos(c.entrada), salida: c.salida ? aMinutos(c.salida) : HORA_FIN * 60 };
}

// ── Línea de tiempo / mapa de calor de cobertura (7h–21h) ───────────────────
const HORA_INICIO = 7;
const HORA_FIN = FIN_DE_LA_LINEA; // también es hasta dónde dura un turno sin salida (planDelDia)
function horaADecimal(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return (h ?? 0) + (m ?? 0) / 60;
}
// Hora decimal → "HH:MM" en formato 24h (07.75 → "07:45"). Decisión de Felipe:
// siempre 24h en Turnos, nunca a.m./p.m., para no dar lugar a confusión.
function decimalAHHMM(dec: number): string {
  const h = Math.floor(dec + 1e-9);
  const m = Math.round((dec - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
// La meta cambia a media tarde: hasta 14:15 es la meta de la MAÑANA, después la
// de la TARDE (fijo por ahora, ambas sedes — decisión de Felipe).
const CORTE_TARDE = 14.25; // 14:15
// ── Diagnóstico: turnos que NO coinciden con el horario base ─────────────────
// Un turno del día PISA el horario base (para tardanza y cobertura). Si un turno
// quedó desactualizado respecto al horario (ej. era copia de un horario viejo y
// el horario cambió), sigue mandando en silencio. Este panel los saca a la luz
// —desde que empezó el periodo de planilla abierto— para que la encargada los
// revise: los que sean excepción real, se dejan; los que sean "espejos viejos",
// se ajustan en el día abierto.
// Solo lectura: no toca nada.
// tE/tS = las horas REALES del turno (null = ese turno es descanso). Con ellas, la salida
// de su base y si ese día almorzaba se abre «Hacer permanente» sin re-consultar.
//
// `yaCorrio` = ese día ya se midió: es pasado, o es hoy y ya marcó. Ahí quitar el
// turno no es cosmético: la jornada se recalcula contra el horario base, y si el
// turno era lo que de verdad le habían dicho, aparece una tardanza (o una falta,
// si el turno era descanso) que la persona nunca tuvo. `marco` = la hora a la que
// marcó su entrada ese día, para decidir con el dato delante.
interface Divergencia { fecha: string; personaId: string; persona: string; turnoTxt: string; baseTxt: string; espejo: boolean; tE: string | null; tS: string | null; baseE: string | null; baseS: string | null; almuerzo: number | null; yaCorrio: boolean; marco: string | null }
const rangoTxt = (e: string | null, s: string | null) => (e ? `${e}${s ? `–${s}` : ""}` : "descanso");
// A partir de acá se avisa. 48 es el tope legal del ciclo (no de la semana
// calendario); avisar recién al llegar sería llegar tarde para reorganizar el
// turno — el sentido de esto es avisar ANTES, no contar el exceso ya pagado.
const UMBRAL_AVISO_SOBRETIEMPO = 40;

// Quién está cerca (o ya pasó) el tope de 48h de SU ciclo de 7 días vigente
// hoy — el mismo ciclo que calcula fn_planilla_calcular_nucleo, portado a
// TypeScript en ciclo-sobretiempo.ts para poder avisar antes de que la
// planilla lo cuente. Solo lee `jornadas`; no decide ni adelanta cuánto se
// va a pagar, eso lo sigue diciendo la planilla.
function AlertaSobretiempo({ sedeSel, abierto, onConteo }: {
  sedeSel: string;
  /** El detalle se abre desde «Para decidir», no desde un encabezado propio. */
  abierto: boolean;
  onConteo: (n: number | null, grave: boolean) => void;
}) {
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const [filas, setFilas] = useState<{ personaId: string; nombre: string; ciclo: NonNullable<ReturnType<typeof cicloVigente>> }[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    onConteo(filas === null ? null : filas.length, Boolean(filas?.some((f) => f.ciclo.horas >= 48)));
  }, [filas, onConteo]);

  useEffect(() => {
    if (!sedeSel) return;
    let vivo = true;
    void (async () => {
      setFilas(null);
      setError(false);
      const hoy = hoyLima();
      // 28 días de margen: de sobra para cubrir cualquier racha real sin
      // descanso (la ley exige uno semanal) y encontrar el inicio verdadero
      // del ciclo vigente, no solo su cola.
      const desde = sumarDias(hoy, -28);
      // `tipo_vinculo = 'practicante'`, no simplemente `not en_planilla`:
      // así un RxH no entra por accidente. Mismo criterio que ya usa el
      // dashboard (7afe8e5): un practicante sí marca y sí acumula horas de
      // su ciclo, y este aviso solo lee `jornadas` — no dispara disciplina.
      const { data: personas, error: eP } = await supabase.from("personas")
        .select("id, nombres, apellidos")
        .eq("sede_base_id", sedeSel).eq("estado", "activo").eq("cuenta_de_servicio", false)
        .or("en_planilla.eq.true,tipo_vinculo.eq.practicante")
        .eq("sueldo_fijo", false);
      if (eP) { if (vivo) setError(true); return; }
      const ids = (personas ?? []).map((p) => p.id);
      if (ids.length === 0) { if (vivo) setFilas([]); return; }
      const { data: jornadas, error: eJ } = await supabase.from("jornadas")
        .select("persona_id, fecha, horas_trabajadas")
        .in("persona_id", ids).gte("fecha", desde).lte("fecha", hoy);
      if (eJ) { if (vivo) setError(true); return; }
      const nombre = new Map((personas ?? []).map((p) => [p.id, `${p.nombres} ${p.apellidos}`]));
      const diasPorPersona = new Map<string, DiaTrabajado[]>();
      for (const j of (jornadas as { persona_id: string; fecha: string; horas_trabajadas: number | null }[]) ?? []) {
        const arr = diasPorPersona.get(j.persona_id) ?? [];
        arr.push({ fecha: j.fecha, horas: j.horas_trabajadas ?? 0 });
        diasPorPersona.set(j.persona_id, arr);
      }
      const res = ids
        .map((id) => ({ personaId: id, nombre: nombre.get(id) ?? "?", ciclo: cicloVigente(diasPorPersona.get(id) ?? [], hoy) }))
        .filter((f): f is { personaId: string; nombre: string; ciclo: NonNullable<ReturnType<typeof cicloVigente>> } =>
          f.ciclo !== null && f.ciclo.horas >= UMBRAL_AVISO_SOBRETIEMPO)
        .sort((a, b) => b.ciclo.horas - a.ciclo.horas);
      if (vivo) setFilas(res);
    })();
    return () => { vivo = false; };
  }, [sedeSel, supabase]);

  if (error) {
    return <BannerAviso enLinea role="alert" variante="alerta" className="mb-4">No se pudo calcular el sobretiempo del ciclo vigente.</BannerAviso>;
  }
  // Cargando, o nadie cerca del tope: la franja «Para decidir» lo dice; aquí no hay nada que dibujar.
  if (filas === null || filas.length === 0 || !abierto) return null;
  return (
    <TarjetaInfo className="mb-4 overflow-hidden p-0 sm:p-0">
      <ul className="divide-y divide-sand">
        {filas.map((f) => (
          <li key={f.personaId} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
            <span>{f.nombre}</span>
            <span className={`tabular-nums font-medium ${f.ciclo.horas >= 48 ? "text-rojo" : "text-ambar"}`}>
              {f.ciclo.horas.toFixed(1)}/48 h, día {f.ciclo.dia} de 7
              <Pista sobre="este ciclo">Siete días desde que empezó su racha sin descanso: no es la semana calendario.</Pista>
            </span>
          </li>
        ))}
      </ul>
    </TarjetaInfo>
  );
}

// Qué pasa si un día que ya corrió vuelve al horario base: ver revision-turnos.ts.
function consecuenciaDeUsarBase(d: Divergencia): string {
  const { abr, num } = etiquetaDia(d.fecha);
  return consecuenciaDeUsarBaseLib({
    etiqueta: `${abr.toLowerCase()} ${num}`, turnoTxt: d.turnoTxt, baseTxt: d.baseTxt,
    turnoEntrada: d.tE, baseEntrada: d.baseE, marco: d.marco,
  });
}

function RevisionTurnos({ sedeSel, ventanas, onIrADia, abierto, onConteo, alDia, onCambio }: {
  sedeSel: string;
  /** Desde y hasta cuándo trabaja cada quien (0653): un turno fuera de esas fechas no se compara con nada. */
  ventanas: Ventanas;
  onIrADia: (iso: string) => void;
  /** El detalle se abre desde «Para decidir», no desde un encabezado propio. */
  abierto: boolean;
  onConteo: (n: number | null, espejos: number) => void;
  /** Sube cada vez que la grilla (o otra pestaña, u otra persona) cambió turnos u horarios: este panel vuelve a mirar. */
  alDia: number;
  /** Lo que este panel cambia (un horario base, un turno quitado) mueve la cobertura: se le avisa a la grilla. */
  onCambio: () => void;
}) {
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const { avisar } = useToast();
  const [todas, setDivs] = useState<Divergencia[] | null>(null);
  const divs = useMemo(() => todas?.filter((d) => fueraDeSusFechas(ventanas.get(d.personaId), d.fecha) === null) ?? null, [todas, ventanas]);
  // Turnos de días en que la persona aún no tenía horario base: no hay contra
  // qué compararlos, así que no son divergencias, solo se cuentan.
  const [sinBase, setSinBase] = useState(0);
  const [error, setError] = useState(false);
  const [procesando, setProcesando] = useState<string | null>(null); // clave de fila, o "bulk"
  const [confirmarBulk, setConfirmarBulk] = useState(false);
  // Fila (por su clave) cuyo "Usar el horario base" espera confirmación: solo
  // pasa con días que ya corrieron (ver `yaCorrio`).
  const [confirmarBase, setConfirmarBase] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // `enSilencio`: ponerse al día sin borrar la lista mientras tanto, y sin
  // cambiarla por el aviso de error si una lectura de fondo falla (se queda lo
  // último que se vio; la próxima lectura lo vuelve a intentar).
  const cargar = useCallback(async (enSilencio = false) => {
    if (!sedeSel) return;
    if (!enSilencio) { setDivs(null); setError(false); }
    // El caso de Diana (set-2026): un espejo viejo con fecha PASADA nunca lo
    // veía este panel porque el piso era "hoy". El piso correcto es el inicio
    // del periodo de planilla abierto — es informativo, no un candado, así
    // que no hace falta mirar el grupo de pago (0327/0380), solo el periodo
    // entero. Si no hay ninguno abierto (caso raro/borde), se cae a "hoy"
    // igual que antes, para no dejar la pantalla sin piso.
    const hoy = hoyLima();
    const { data: periodo } = await supabase.from("periodos_planilla")
      .select("fecha_ini, fecha_fin").eq("estado", "abierto")
      .order("fecha_ini", { ascending: true }).limit(1).maybeSingle();
    const desde = periodo?.fecha_ini ?? hoy;
    // Mismo criterio del dashboard (7afe8e5): un practicante también tiene
    // turno y horario asignados, y esta pantalla solo compara uno contra otro.
    const { data: personas, error: eP } = await supabase.from("personas")
      .select("id, nombres, apellidos").eq("sede_base_id", sedeSel).eq("estado", "activo").eq("cuenta_de_servicio", false)
      .or("en_planilla.eq.true,tipo_vinculo.eq.practicante")
      .eq("sueldo_fijo", false);
    if (eP) { if (!enSilencio) setError(true); return; }
    const ids = (personas ?? []).map((p) => p.id);
    const nombre = new Map((personas ?? []).map((p) => [p.id, `${p.nombres} ${p.apellidos}`]));
    if (ids.length === 0) { setDivs([]); return; }
    const [{ data: turnos, error: eT }, { data: horarios, error: eH }, { data: jornadas, error: eJ }, almuerzos] = await Promise.all([
      supabase.from("turnos").select("persona_id, fecha, hora_entrada, hora_salida, es_descanso").in("persona_id", ids).gte("fecha", desde).order("fecha"),
      supabase.from("horarios_asignados").select("persona_id, hora_entrada, hora_salida, dias_laborables, horario_por_dia, almuerzo_min_minutos, vigente_desde, vigente_hasta").in("persona_id", ids),
      supabase.from("jornadas").select("persona_id, fecha, entrada_ts").in("persona_id", ids).gte("fecha", desde).lte("fecha", hoy),
      // Si ese día no almorzaba (0649), hacerlo permanente se lo tiene que llevar: sin esto se le descontaría un almuerzo que no hay.
      leerAlmuerzosDecididos(supabase, desde, sumarDias(hoy, 366)),
    ]);
    if (eT || eH || eJ) { if (!enSilencio) setError(true); return; }
    const entradaDe = new Map<string, string>();
    for (const j of (jornadas as { persona_id: string; fecha: string; entrada_ts: string | null }[]) ?? []) {
      if (j.entrada_ts) entradaDe.set(`${j.persona_id}|${j.fecha}`, horaLima(j.entrada_ts));
    }
    const hMap = new Map<string, Horario[]>();
    for (const h of (horarios as HorarioTramo[]) ?? []) {
      const arr = hMap.get(h.persona_id) ?? [];
      arr.push(h);
      hMap.set(h.persona_id, arr);
    }
    const res: Divergencia[] = [];
    let nSinBase = 0;
    for (const t of turnos ?? []) {
      const tramos = hMap.get(t.persona_id);
      const tramo = horarioVigente(tramos ?? [], t.fecha);
      const base = tramo ? esperadoDelDia(t.fecha, null, tramo) : null;
      const tE = t.es_descanso ? null : hhmm(t.hora_entrada);
      const tS = t.es_descanso ? null : hhmm(t.hora_salida);
      // ¿Coincide con algún horario ANTERIOR (ya reemplazado) de esa persona? Entonces
      // casi seguro es un "espejo viejo": era copia del horario de su momento y quedó
      // atrás cuando el horario cambió. Si no coincide con ninguno, alguien lo escribió
      // a propósito (excepción real) — por eso NO se limpian en automático.
      const espejo = esTurnoEspejoViejo(
        t.fecha,
        { hora_entrada: t.hora_entrada, hora_salida: t.hora_salida, es_descanso: t.es_descanso },
        tramos ?? []
      );
      const marco = entradaDe.get(`${t.persona_id}|${t.fecha}`) ?? null;
      const fila = {
        fecha: t.fecha, personaId: t.persona_id, persona: nombre.get(t.persona_id) ?? "?", espejo, tE, tS,
        baseE: base?.entrada ?? null, baseS: base?.salida ?? null, almuerzo: almuerzos.get(`${t.persona_id}|${t.fecha}`) ?? null, yaCorrio: t.fecha < hoy || (t.fecha === hoy && marco !== null), marco,
      };
      // Sin horario base ese día (caso TRU, set-2026: los horarios rigen desde
      // el 12 de julio y el periodo abierto arranca el 28 de junio) el turno es
      // la ÚNICA referencia de a qué hora le tocaba entrar. No diverge de nada:
      // antes se listaba con "Usar el horario base" al lado —que dejaba el día
      // sin referencia alguna— y entraba al botón de quitar espejos en bloque.
      if (!base) {
        nSinBase++;
      } else if (tE === null) {
        if (base.entrada) res.push({ ...fila, turnoTxt: "descanso", baseTxt: rangoTxt(base.entrada, base.salida) });
      } else if (!base.entrada) {
        res.push({ ...fila, turnoTxt: rangoTxt(tE, tS), baseTxt: "descanso" });
      } else if (tE !== base.entrada || (tS && base.salida && tS !== base.salida)) {
        res.push({ ...fila, turnoTxt: rangoTxt(tE, tS), baseTxt: rangoTxt(base.entrada, base.salida) });
      }
    }
    setError(false);
    setSinBase(nSinBase);
    setDivs(res);
  }, [sedeSel, supabase]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- lee la base al entrar: el estado cambia cuando contesta
  useEffect(() => { void cargar(); }, [cargar]);
  // Algo cambió fuera de este panel: se vuelve a mirar en silencio. Al cambiar
  // de sede no hace falta (el efecto de arriba ya carga), por eso se compara
  // contra el último `alDia` atendido y no se dispara solo porque cambió `cargar`.
  // Por un temporizador y no directo: varios avisos seguidos (guardar en la
  // grilla y el minuto de fondo a la vez) se juntan en una sola lectura.
  const alDiaVisto = useRef(alDia);
  useEffect(() => {
    if (alDia === alDiaVisto.current) return;
    alDiaVisto.current = alDia;
    const t = window.setTimeout(() => void cargar(true), 0);
    return () => window.clearTimeout(t);
  }, [alDia, cargar]);
  useEffect(() => {
    onConteo(divs === null ? null : divs.length, divs?.filter((d) => d.espejo).length ?? 0);
  }, [divs, onConteo]);

  // Quitar el turno puntual ⇒ ese día vuelve a regir el horario base. La RPC
  // recalcula la jornada de esa fecha (y el candado bloquea periodos pagados).
  async function usarHorarioBase(d: Divergencia, clave: string) {
    setProcesando(clave); setAviso(null); setConfirmarBase(null);
    const { error: e } = await supabase.rpc("fn_quitar_turno", { p_persona_id: d.personaId, p_fecha: d.fecha });
    setProcesando(null);
    if (e) { setAviso(`No se pudo quitar el turno de ${d.persona}: ${e.message}`); return; }
    onCambio();
    await cargar();
  }

  // "Hacer permanente": gana el TURNO. Su hora pasa a ser el horario base de ese
  // día de la semana desde esa fecha, y el turno puntual se retira (la regla ya
  // lo cubre). Es lo correcto cuando alguien cambió el horario de verdad y quedó
  // guardado como turno — borrarlo perdería ese cambio.
  // Antes de guardar se ve qué más cambia: por eso abre una ventana (HacerPermanente) y no guarda en el acto.
  const [permanente, setPermanente] = useState<TurnoParaSiempre | null>(null);

  async function limpiarEspejos(lista: Divergencia[]) {
    setProcesando("bulk"); setAviso(null); setConfirmarBulk(false);
    const fallos: string[] = [];
    for (const d of lista) {
      const { error: e } = await supabase.rpc("fn_quitar_turno", { p_persona_id: d.personaId, p_fecha: d.fecha });
      if (e) fallos.push(`${d.persona} (${d.fecha})`);
    }
    setProcesando(null);
    if (fallos.length) setAviso(`No se pudieron quitar ${fallos.length}: ${fallos.join(", ")}. El resto sí.`);
    if (fallos.length < lista.length) onCambio();
    await cargar();
  }

  if (error) {
    return <BannerAviso enLinea role="alert" variante="alerta" className="mb-4">No se pudo revisar los turnos contra el horario base.</BannerAviso>;
  }
  // Cargando, o todo coincide: la franja «Para decidir» lo dice; aquí no hay nada que dibujar.
  if (divs === null || divs.length === 0) return null;
  const notaSinBase = sinBase > 0 && (
    <>
      {sinBase} turno{sinBase === 1 ? "" : "s"} {sinBase === 1 ? "cae" : "caen"} en días en que esa persona aún no tenía horario base.
      Ahí el turno es lo único que dice a qué hora le tocaba entrar, así que no hay nada que comparar ni que quitar.
    </>
  );
  // En bloque solo los que todavía no corrieron. Un espejo viejo de un día que
  // ya pasó puede estar causando una tardanza falsa… o puede haber sido lo que
  // de verdad se le indicó: eso se decide fila por fila, con su marcaje a la vista.
  const espejosTodos = divs.filter((d) => d.espejo);
  const espejos = espejosTodos.filter((d) => !d.yaCorrio);
  const espejosPasados = espejosTodos.length - espejos.length;
  if (!abierto) return null;
  return (
    <TarjetaInfo className="mb-4 overflow-hidden p-0 sm:p-0">
        <div>
          <p className="flex items-center px-4 py-2 text-sm font-medium">
            Distintos a su horario base
            <Pista sobre="cada opción">
              <strong>Hacer permanente:</strong> la hora del turno pasa a ser su horario base, y antes te muestra qué más cambia. <strong>Usar el horario base:</strong> descarta el turno; si el día ya pasó, vuelve a medir su jornada y antes te muestra a qué hora marcó.
              {notaSinBase && <span className="mt-2 block">{notaSinBase}</span>}
            </Pista>
          </p>

          {espejos.length > 0 && (
            <div className="border-t border-sand px-4 py-2">
              {confirmarBulk ? (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-rojo">Se quitarán {espejos.length} turnos y se recalcularán esas jornadas. ¿Confirmas?</span>
                  <Boton variante="primario" tamano="sm" onClick={() => limpiarEspejos(espejos)}>Sí, quitar {espejos.length}</Boton>
                  <Boton variante="secundario" tamano="sm" onClick={() => setConfirmarBulk(false)}>Cancelar</Boton>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Boton variante="peligro" tamano="sm" disabled={procesando !== null} cargando={procesando === "bulk"} onClick={() => setConfirmarBulk(true)}>
                    Quitar los {espejos.length} espejos viejos
                  </Boton>
                  <Pista sobre="quitar los espejos viejos">
                    Descarta esas horas. Si de verdad les cambiaron el horario, usa «Hacer permanente» en cada fila.
                    {espejosPasados > 0 && <> Los {espejosPasados} de días que ya pasaron no entran: su jornada ya se midió.</>}
                  </Pista>
                </div>
              )}
            </div>
          )}

          {aviso && <div className="border-t border-sand bg-rojo/10 px-4 py-2 text-xs text-rojo">{aviso}</div>}

          <ul className="max-h-96 divide-y divide-sand overflow-y-auto border-t border-sand">
            {divs.map((d, i) => {
              const { abr, num } = etiquetaDia(d.fecha);
              const clave = `${d.personaId}-${d.fecha}-${i}`;
              return (
                <li key={clave} className="px-4 py-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <button onClick={() => onIrADia(d.fecha)} className="text-left text-sm hover:underline">
                      <span className="font-medium">{d.persona}</span><span className="text-taupe">, {abr} {num}</span>
                    </button>
                    <span className="text-xs">
                      <span className="text-ambar">turno {d.turnoTxt}</span><span className="text-taupe">, base {d.baseTxt}</span>
                      {d.yaCorrio && <span className="text-taupe">, {d.marco ? `marcó ${d.marco}` : "sin marcaje"}</span>}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    {d.espejo
                      ? <Insignia variante="alerta" tamano="sm">probable espejo viejo</Insignia>
                      : <Insignia variante="neutral" atenuada tamano="sm">cambio puntual</Insignia>}
                    <Boton variante="secundario" tamano="sm" disabled={procesando !== null}
                      onClick={() => setPermanente({ personaId: d.personaId, persona: d.persona, fecha: d.fecha, entrada: d.tE, salida: d.tE ? d.tS || d.baseS : null, refrigerio: d.almuerzo })}>
                      Hacer permanente
                    </Boton>
                    <Boton variante="sutil" tamano="sm" onClick={() => (d.yaCorrio ? setConfirmarBase(clave) : usarHorarioBase(d, clave))} disabled={procesando !== null || confirmarBase === clave}>
                      Usar el horario base
                    </Boton>
                  </div>
                  {confirmarBase === clave && (
                    // receta-propia: es la caja de antes del vidrio; con él encendido CajaDeAviso ya es <BannerAviso>
                    <CajaDeAviso variante="alerta" clase="mt-2 rounded-lg border border-rojo/30 bg-rojo/[0.06] px-3 py-2 text-xs leading-relaxed">
                      <p className="text-tinta">{consecuenciaDeUsarBase(d)}</p>
                      <p className="mt-1 text-taupe">Si el turno era lo que de verdad se le había indicado, déjalo como está.</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Boton variante="peligro" tamano="sm" cargando={procesando === clave} onClick={() => usarHorarioBase(d, clave)}>Sí, medir contra el horario base</Boton>
                        <Boton variante="secundario" tamano="sm" onClick={() => setConfirmarBase(null)}>Cancelar</Boton>
                      </div>
                    </CajaDeAviso>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        {permanente && (
          <HacerPermanente
            key={`${permanente.personaId}|${permanente.fecha}`} turno={permanente} sedeId={sedeSel} hoy={hoyLima()} alCerrar={() => setPermanente(null)}
            alGuardar={(texto) => { setPermanente(null); avisar("ok", texto); onCambio(); void cargar(); }}
          />
        )}
    </TarjetaInfo>
  );
}

/** Un aviso dentro de la hoja de un turno: con el vidrio, la pieza `BannerAviso`. `clase` es la caja de hoy, que sigue igual con el interruptor apagado. */
function CajaDeAviso({ variante, clase, children }: { variante: "alerta" | "advertencia"; clase: string; children: ReactNode }) {
  if (!interruptoresVidrio().panel) return <div className={clase}>{children}</div>;
  return <BannerAviso enLinea variante={variante} className="mt-2 text-xs leading-relaxed">{children}</BannerAviso>;
}

export default function TurnosPage() {
  const router = useRouter();
  const yo = usePersonaActual();
  const rol = yo?.rol ?? null;
  const esAdmin = puedeVerTodasLasSedes(rol);
  const puedeVer = puedeOperarEquipo(rol);
  const { avisar } = useToast();

  const [sedes, setSedes] = useState<Sede[]>([]);
  // Se acuerda de la última vez (useFiltroGuardado); la semana que se mira no
  // —`lunes`, abajo— porque persistirla mostraría la semana pasada al volver.
  const [sedeSel, setSedeSel] = useFiltroGuardado("turnos.sede", "");
  // «Para decidir»: cuántos hay de cada cosa (null = todavía cargando) y cuál detalle está abierto. Arranca
  // cerrado: la pantalla es la semana, y esto es lo que se mira antes de armarla.
  const [nBase, setNBase] = useState<number | null>(null);
  const [nEspejos, setNEspejos] = useState(0);
  const [nTope, setNTope] = useState<number | null>(null);
  const [topeGrave, setTopeGrave] = useState(false);
  const { porSede: avisosPorSede, total: porResponder } = useAvisosHorarios();
  const [atender, setAtender] = useState<"falta" | "lider" | "equipo" | "decidir" | "base" | "tope" | "limites" | null>(null);
  const conteoBase = useCallback((n: number | null, espejos: number) => { setNBase(n); setNEspejos(espejos); }, []);
  const conteoTope = useCallback((n: number | null, grave: boolean) => { setNTope(n); setTopeGrave(grave); }, []);
  // Al volver de «Siempre», la semana que se estaba mirando.
  const [lunes, setLunes] = useState<string>(() => semanaRecordada() ?? lunesDeLaSemana(hoyLima()));
  useEffect(olvidarSemana, []);
  // Todo en una página (ADR 0010, 2026-12-26): arriba el mapa de la semana hora por hora y debajo la fila de cada quien.
  // Eran dos pestañas —Integrada y Semana— y quien arma turnos necesita las dos a la vez: cambia uno y mira si alcanza.
  //
  // El día abierto ocupa el lugar del mapa. null = la semana.
  const [diaElegido, setDiaElegido] = useState<string | null>(null);
  // La hora que se mira, por su día y su hora y no por su posición: al ponerse al día la semana, las filas pueden correrse.
  // null = la automática (lugarInicial).
  const [horaElegida, setHoraElegida] = useState<{ iso: string; desde: number } | null>(null);
  // La semana se mira por hora (el mapa) o por persona (sus turnos). Una a la vez: juntas cargaban la pantalla (Felipe, 2026-12-26).
  const [modoVista, setModoVista] = useFiltroGuardado<"hora" | "persona">("horarios.vista", "hora");
  const [personaElegida, setPersonaElegida] = useState<string | null>(null);
  // Mañana, día largo o tarde. No se guarda entre visitas: quien abre la semana y no ve a la mitad del equipo cree que falta gente.
  const [tipoElegido, setTipoElegido] = useState<TipoDeTurno | null>(null);
  // Cambiar de vista quita el filtro: si no, al saltar a un día a revisar un turno, la persona de ese turno podría estar escondida.
  const verLaSemana = (v: "hora" | "persona") => { setModoVista(v); setTipoElegido(null); };
  const celular = useEsCelular();
  // La hora de ahora, para saber qué faltas todavía se arreglan. Se redibuja sola cada minuto; no vuelve a pedir nada.
  const [ahora, setAhora] = useState<Ahora>(() => ({ iso: hoyLima(), hora: horaADecimal(horaLima()) }));
  useEffect(() => {
    const t = window.setInterval(() => setAhora({ iso: hoyLima(), hora: horaADecimal(horaLima()) }), 60_000);
    return () => window.clearInterval(t);
  }, []);
  // Desde el diagnóstico: salta a la semana Y al día del turno a revisar.
  function irARevisar(iso: string) {
    setLunes(lunesDeLaSemana(iso));
    setPersonaElegida(null);
    verLaSemana("hora");
    setDiaElegido(iso);
  }

  // Toda la gente de la sede, y desde y hasta cuándo trabaja cada quien (0653). `null` = no se pudo leer: se ve a todos, como
  // antes, y la pantalla lo dice. `equipo` son quienes van en el horario; `personas` (abajo, con `dias`), a quiénes se ve esta semana.
  const [gente, setGente] = useState<Persona[]>([]);
  /** Sumar a quien cobra por honorarios o está en preselección. No se guarda entre visitas: encendido, el mapa dice «alcanza» con gente que no cuenta. */
  const [quiereSumar, setQuiereSumar] = useState(false);
  const [ventanasLeidas, setVentanas] = useState<Ventanas | null>(SIN_VENTANAS);
  const ventanas = ventanasLeidas ?? SIN_VENTANAS;
  const [areas, setAreas] = useState<Area[]>(AREAS_FALLBACK);
  const [funcionesFallo, setFuncionesFallo] = useState(false);
  const [horarios, setHorarios] = useState<Map<string, Horario[]>>(new Map());
  const [turnos, setTurnos] = useState<Map<string, Turno>>(new Map());
  // Piso o almacén planificado (0579), por «persona|fecha». `null` = no se pudo leer (la tabla todavía no
  // existe en esa base, o falló la consulta): la cobertura cuenta a todas en piso y la hoja de almacén lo dice.
  const [puestos, setPuestos] = useState<Map<string, PuestoDelDia> | null>(new Map());
  /** «persona|fecha» cuyo plan sale de su puesto base, no de un plan del día (0588). */
  const [puestoDeBase, setPuestoDeBase] = useState<Set<string>>(new Set());
  /** Los periodos en que su puesto base es el almacén, por persona; null si no se pudieron leer (0588 sin pegar). */
  const [bases, setBases] = useState<Map<string, PeriodoBase[]> | null>(new Map());
  // Si almuerza cada quien, a qué hora y cuánto (0647, 0649), por «persona|fecha». null = no se pudo leer (la 0649 no está
  // pegada): manda el refrigerio de su horario, nadie se descuenta del piso por almuerzo y el editor no ofrece el campo.
  /** Los límites aprobados de la semana; null = no se pudieron leer. */
  const [limites, setLimites] = useState<LimitesPorDia | null>(new Map());
  const [almuerzos, setAlmuerzos] = useState<Map<string, PlanDeAlmuerzo> | null>(new Map());
  // Lo marcado en el terminal (0580), por persona y día: los cambios de ubicación y la salida final, que cierra
  // un tramo abierto. null = no se pudo leer: Día sigue solo con el plan, como antes.
  const [reales, setReales] = useState<{ cambios: Map<string, CambioUbicacion[]>; marcajes: Map<string, MarcajeDelDia[]> } | null>(null);
  // La venta de cada hora (retail, 0585) para la repetición de un día cerrado: por «fecha» → hora → compras.
  // null = no se pudo leer: la repetición lo dice con palabras, nunca como cero.
  const [compras, setCompras] = useState<Map<string, Map<number, number>> | null>(new Map());
  // El ritmo y el mínimo de la tienda (Parámetros, 0585); null = no se pudieron leer.
  const [coberturaVenta, setCoberturaVenta] = useState<{ ritmo: number; minimo: number } | null>(null);
  // El horario de la tienda por día de la semana (0584): la repetición no juzga la hora en que abre o cierra a medias
  // (horaDentroDeLaVentana). Vacío si no se pudo leer: entonces se juzgan todas, como antes.
  const [ventanaSede, setVentanaSede] = useState<Map<number, VentanaDia>>(new Map());
  // La meta de cada fecha de la semana, ya resuelta (0590): la predeterminada o la excepción que rige, por rangos.
  const [metasFecha, setMetasFecha] = useState<Map<string, MetaDelDia>>(new Map());
  // Lo que pide la venta, del promedio de las últimas 4 semanas (0585): manda donde no hay meta. null si no se leyó.
  const [promVenta, setPromVenta] = useState<((dow: number, hora: number) => number) | null>(null);
  const [metasAbierto, setMetasAbierto] = useState(false);
  const [cargando, setCargando] = useState(true);
  // Cuántos turnos puntuales tiene la semana anterior, para el botón "Copiar
  // semana anterior" — null mientras no se sabe, 0 = no hay nada que copiar
  // (el botón ni se muestra). Copiar de verdad pasa por fn_copiar_semana_anterior;
  // esto es solo la cuenta para el texto del botón, antes de aplicar nada.
  const [copiarDisponibles, setCopiarDisponibles] = useState<number | null>(null);
  const [confirmarCopiar, setConfirmarCopiar] = useState(false);
  const [copiando, setCopiando] = useState(false);
  // Feriados de la semana en pantalla (fecha → nombre) y las pruebas abiertas por persona. Sirven SOLO para
  // recomendar descanso a quien está de prueba (prueba-en-feriado.ts); si fallan quedan vacíos y la pantalla
  // se comporta como siempre, salvo que el vínculo ya dice «prueba» y entonces se avisa igual.
  const [feriadosSemana, setFeriadosSemana] = useState<Map<string, string>>(new Map());
  const [pruebas, setPruebas] = useState<Map<string, FilaPrueba>>(new Map());
  const [confirmaFeriado, setConfirmaFeriado] = useState(false);

  // edición de celda
  const [edit, setEdit] = useState<{ personaId: string; fecha: string } | null>(null);
  const [entrada, setEntrada] = useState("");
  const [salida, setSalida] = useState("");
  /** Lo que dice el interruptor. null = un día libre en que nadie lo tocó: lo decide cuánto dura el turno (`almuerzaConEseTurno`). */
  const [almuerzaElegido, setAlmuerza] = useState<boolean | null>(null);
  const [almuerzo, setAlmuerzo] = useState("");
  const [horaMal, setHoraMal] = useState<{ campo: CampoDeHora; texto: string } | null>(null);
  const camposDeHora = useRef<Partial<Record<CampoDeHora, HTMLInputElement | null>>>({});
  /** Para qué días es el cambio: solo el abierto, su horario de aquí en adelante, o de una fecha a otra (0650). */
  const [alcance, setAlcance] = useState<Alcance>("dia");
  const [guardando, setGuardando] = useState(false);
  // Ciclo de 48h de la persona que se está editando — mismo cálculo que
  // AlertaSobretiempo (cicloVigente sobre sus jornadas reales), pero acá solo
  // para esta persona, para poder avisar DENTRO del modal antes de guardar.
  const [cicloEdit, setCicloEdit] = useState<ReturnType<typeof cicloVigente>>(null);

  /** De quién se está decidiendo hasta cuándo se queda (solo DO). */
  const [quedaEdit, setQuedaEdit] = useState<string | null>(null);

  const dias = useMemo(() => Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)), [lunes]);
  // Quien todavía no entra, o ya terminó, no sale en esa semana: ni en el mapa, ni en la tabla, ni en la propuesta.
  const equipo = useMemo(() => gente.filter((p) => !esPorHonorarios(p.vinculo) || ventanas.has(p.id)), [gente, ventanas]);
  const porSumar = useMemo(() => cuantasSeSuman(gente, ventanas, dias), [gente, ventanas, dias]);
  const sumando = quiereSumar && porSumar.honorarios + porSumar.preseleccion > 0;
  /** Sus fechas de contrato, sin más. Es lo que miran la propuesta y el borrador, se esté sumando o no. */
  const fueraDelPlan = useCallback((personaId: string, iso: string) => fueraDeSusFechas(ventanas.get(personaId), iso), [ventanas]);
  /** Lo que se ve: al sumar, los días por honorarios de quien pasa a planilla dejan de estar vacíos. */
  const fueraEl = useCallback((personaId: string, iso: string) => {
    const cuando = fueraDelPlan(personaId, iso);
    return cuando === "antes" && sumando && ventanas.get(personaId)?.entra_por === "pase" ? null : cuando;
  }, [fueraDelPlan, sumando, ventanas]);
  const personas = useMemo(
    () => (sumando ? gente.filter((p) => dias.some((d) => fueraEl(p.id, d) === null)) : equipo.filter((p) => estaEnLaSemana(ventanas.get(p.id), dias))),
    [sumando, gente, equipo, ventanas, dias, fueraEl],
  );
  // Lo que se cambió en la tabla y todavía no se guarda (ADR 0010, 2026-12-29): el mapa, las horas y lo que falta se cuentan con eso puesto.
  const { cambios, cambiar, almorzar, deshacer, seDeshace, descartar, olvidar } = useCambiosDeSemana();
  const [guardandoCambios, setGuardandoCambios] = useState(false);
  /** Lo que la franja de esos cambios tiene que decir ya: no se guardaron, o alguien quiso irse sin guardarlos. */
  const [urgente, setUrgente] = useState<string | null>(null);
  const diaAbierto = diaElegido !== null && dias.includes(diaElegido) ? diaElegido : null;
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const reqId = useRef(0); // "última carga gana": descarta respuestas fuera de orden
  const cargaConMetas = useRef(0); // id de la carga completa o en sitio que está en curso (0 = ninguna); ver `cargar`
  // Pedir una recarga sin llamar a `cargar` desde un manejador de pantalla: así lo que se dibuja no arrastra la lectura de `reqId`.
  const [recarga, setRecarga] = useState(0);

  // Deep-link: al llegar con ?fecha=<YYYY-MM-DD> (desde Incidencias, ej. déficit
  // de encargadas), salta directo a la semana de esa fecha, con ese día abierto.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const f = sp.get("fecha");
    // La dirección solo se puede leer en el navegador, después del primer dibujo: leerla antes haría que el servidor y el
    // navegador dibujen semanas distintas.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (f) { setLunes(lunesDeLaSemana(f)); setDiaElegido(f); }
  }, []);

  // sedes + sede inicial
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.replace("/admin/login"); return; }
      const { data: s, error: eS } = await supabase.from("sedes").select("id, codigo, nombre, tipo, ciudad").order("codigo");
      // Sin esto, si la consulta fallaba `sedes` se quedaba en [] en silencio:
      // el selector de sede salía vacío y la pantalla no decía por qué —
      // se leía como "no hay sedes", no como el error que de verdad era.
      if (eS) { avisar("error", mensajeDeError(eS, "cargar las sedes")); return; }
      const lista = (s as Sede[]) ?? [];
      setSedes(lista);
      // La encargada queda FIJA en su sede (su selector está oculto): forzamos su sede
      // en cuanto `yo` resuelve, sin dejar que el fallback lista[0] la ancle a otra.
      // El admin sí puede elegir, así que solo ponemos un valor inicial si no hay uno.
      if (esAdmin) setSedeSel((prev) => prev || (lista[0]?.id ?? ""));
      else if (yo) setSedeSel(yo.sedeBaseId);
    });
  }, [supabase, router, yo, esAdmin, avisar]);

  // Tres formas de leer la semana, que solo difieren en lo que se ve mientras tanto:
  //   · "completa": al entrar, cambiar de sede o de semana. Muestra «Cargando…».
  //   · "en-sitio": después de guardar algo aquí. Los números cambian en su
  //     lugar, sin borrar la grilla; si falla, se avisa.
  //   · "fondo": otra pestaña u otra persona cambió algo (useAlDia). Igual
  //     que "en-sitio", pero un error no se avisa: se queda lo último que se vio
  //     y la próxima lectura lo vuelve a intentar, sin un aviso cada vez.
  const cargar = useCallback(async (modo: "completa" | "en-sitio" | "fondo" = "completa") => {
    if (!sedeSel) return;
    // Una lectura de fondo no le gana a una que sí trae todo: con «última carga
    // gana», la de fondo descartaría la de la sede nueva y dejaría las metas de
    // la sede anterior (el fondo no lee metas). Si hay una en curso, el fondo no lee: `useAlDia` lo reintenta al segundo.
    if (modo === "fondo" && cargaConMetas.current !== 0) return;
    const mi = ++reqId.current;
    if (modo !== "fondo") cargaConMetas.current = mi;
    if (modo === "completa") setCargando(true);
    const domingo = sumarDias(lunes, 6);
    const [
      { data: p, error: pErr },
      { data: h, error: hErr },
      { data: t, error: tErr },
      { data: m, error: mErr },
      { data: f, error: fErr },
      { data: ar, error: arErr },
      { data: fer },
      { data: pru },
      { data: pue, error: pueErr },
      { data: cam, error: camErr },
      { data: sal, error: salErr },
      { data: com, error: comErr },
      { data: cpv, error: cpvErr },
      { data: pba, error: pbaErr },
      { data: c4, error: c4Err },
      { data: ven, error: venErr },
      { data: alm, error: almErr },
      { data: vnt, error: vntErr },
      { data: lim, error: limErr },
    ] = await Promise.all([
      // Mismo criterio del dashboard (7afe8e5): un practicante cubre piso
      // igual que cualquiera y cuenta para la meta de cobertura de la sede —
      // decisión de Felipe (2026-09-12) — así que entra a la grilla con el
      // mismo `OR` puntual, sin tocar `en_planilla` ni el escalafón
      // disciplinario, que siguen igual para las demás pantallas.
      // También quien cobra por honorarios: va en el horario solo si tiene su pase a planilla (0639), desde esa fecha. Las demás se
      // ven al tocar «Sumar…» (quienes-se-suman.ts).
      supabase.from("personas").select("id, nombres, apellidos, rol, personal_direccion, tipo_vinculo")
        .eq("sede_base_id", sedeSel).eq("estado", "activo").eq("cuenta_de_servicio", false)
        .or("en_planilla.eq.true,tipo_vinculo.in.(practicante,rxh)")
        .eq("sueldo_fijo", false).order("nombres"),
      supabase.from("horarios_asignados").select("persona_id, hora_entrada, hora_salida, dias_laborables, horario_por_dia, almuerzo_min_minutos, vigente_desde, vigente_hasta").lte("vigente_desde", domingo).or(`vigente_hasta.is.null,vigente_hasta.gte.${lunes}`),
      supabase.from("turnos").select("persona_id, fecha, hora_entrada, hora_salida, es_descanso").gte("fecha", lunes).lte("fecha", domingo),
      // La meta ya resuelta por fecha (0590); si la 0590 no está pegada, la de la 0039 con la misma forma.
      leerMetasDeCobertura(supabase, sedeSel, lunes, domingo),
      supabase.rpc("fn_personas_funciones"), // "funcion" vía RPC: el schema cache de PostgREST no expone la columna
      supabase.rpc("fn_areas"), // catálogo dinámico de áreas (nunca .from("areas"): schema cache trabado)
      supabase.from("feriados").select("fecha, nombre").gte("fecha", lunes).lte("fecha", domingo),
      supabase.rpc("fn_pruebas_abiertas"),
      // El almacén no frena la semana: si falla, se sigue sin él. Ya resuelto con el puesto base (0588), por la
      // lectura única de lib/puestos-resueltos.ts: nunca la tabla directo.
      leerPuestosResueltos(supabase, lunes, domingo),
      // Lo real del terminal (0580), solo para el día abierto en Semana. Tampoco frena la semana. `as never`: la tabla todavía
      // no está en los tipos generados (el terminal la lee igual, en lib/terminal/ubicacion-cola.ts).
      supabase.from("cambios_ubicacion" as never).select("persona_id, ubicacion, timestamp_cambio, vuelve_previsto")
        .eq("sede_id" as never, sedeSel as never).is("anulado_at" as never, null)
        .gte("timestamp_cambio" as never, rangoDelDiaLima(lunes).inicio as never).lte("timestamp_cambio" as never, rangoDelDiaLima(domingo).fin as never),
      // Lo marcado de la semana, sin anulados: la salida final cierra un tramo abierto (la misma regla del terminal y de
      // fn_ubicaciones_del_dia), y la repetición de un día cerrado usa todas las marcas.
      supabase.from("marcajes").select("persona_id, tipo, timestamp_marca, fecha_jornada")
        .is("anulada_at", null)
        .gte("timestamp_marca", rangoDelDiaLima(lunes).inicio).lte("timestamp_marca", rangoDelDiaLima(domingo).fin),
      // La venta de cada hora y los dos números de la tienda (0585). Tampoco frenan la semana.
      supabase.rpc("fn_compras_por_hora", { p_sede_id: sedeSel, p_desde: lunes, p_hasta: domingo }),
      supabase.rpc("fn_cobertura_por_venta", { p_sede_id: sedeSel }),
      // El puesto base (0588), para decir en el diálogo del almacén cuál es y desde cuándo. `as never`: la tabla
      // todavía no está en los tipos generados. Si falla (la 0588 sin pegar), el diálogo no ofrece «siempre».
      supabase.from("puestos_base" as never).select("persona_id, vigente_desde, vigente_hasta"),
      // Lo que pide la venta donde no hay meta: el promedio de las últimas 4 semanas (vacío en una sede que no vende).
      supabase.rpc("fn_compras_por_hora", { p_sede_id: sedeSel, p_desde: sumarDias(hoyLima(), -28), p_hasta: sumarDias(hoyLima(), -1) }),
      // El horario de la tienda, para no juzgar la hora en que abre o cierra a medias. Tampoco frena la semana.
      supabase.rpc("fn_sede_ventana_semanal", { p_sede_id: sedeSel }),
      supabase.from("almuerzos_planificados").select("persona_id, fecha, desde, minutos").gte("fecha", lunes).lte("fecha", domingo),
      supabase.rpc("fn_horarios_ventanas", { p_sede_id: sedeSel }),
      // Lo que alguien no puede, ya aprobado (0656). Tampoco frena la semana: si falla, se dice donde haría falta.
      supabase.rpc("fn_disponibilidad_vigente", { p_desde: lunes, p_hasta: domingo, p_sede_id: sedeSel }),
    ]);
    if (mi !== reqId.current) return; // llegó una carga más nueva; descarto ésta
    if (modo !== "fondo") cargaConMetas.current = 0;
    if (pErr || hErr || tErr || mErr) {
      if (modo !== "fondo") avisar("error", mensajeDeError((pErr ?? hErr ?? tErr ?? mErr)!, "cargar la semana"));
      setCargando(false);
      return; // no pisa personas/horarios/turnos/metas con datos parciales/vacíos
    }
    setAreas(parseAreas(ar, arErr));
    setFeriadosSemana(new Map(((fer as { fecha: string; nombre: string }[] | null) ?? []).map((x) => [x.fecha, x.nombre] as const)));
    setPruebas(new Map(((pru as FilaPrueba[] | null) ?? []).map((x) => [x.persona_id, x] as const)));
    // Si falla la RPC de funciones O la del catálogo de áreas, la cobertura puede
    // contar mal (degrada a defaults) — se avisa en pantalla en vez de fallar en silencio.
    setFuncionesFallo(Boolean(fErr) || Boolean(arErr));
    const mapF = new Map(((f as { persona_id: string; funcion: string; es_encargada_piso?: boolean }[] | null) ?? []).map((x) => [x.persona_id, { funcion: x.funcion, esEncargadaPiso: Boolean(x.es_encargada_piso) }]));
    const mapV: Ventanas = new Map((vntErr ? [] : (vnt ?? []) as unknown as Ventana[]).map((x) => [x.persona_id, x] as const));
    setVentanas(vntErr ? null : mapV);
    setGente(((p as (Omit<Persona, "funcion" | "esEncargadaPiso" | "tipoVinculo"> & { tipo_vinculo: string })[]) ?? []).map((x) => {
      const fun = mapF.get(x.id);
      return {
        ...x, funcion: fun?.funcion ?? AREA_DEFAULT, esEncargadaPiso: fun?.esEncargadaPiso ?? false,
        vinculo: x.tipo_vinculo,
        // Con su pase programado, para el horario ya es de planilla, aunque el pase espere el pago del mes para aplicarse.
        tipoVinculo: esPorHonorarios(x.tipo_vinculo) && mapV.has(x.id) ? "planilla" : x.tipo_vinculo,
      };
    }));
    const mapH = new Map<string, Horario[]>();
    for (const x of (h as HorarioTramo[]) ?? []) {
      const arr = mapH.get(x.persona_id) ?? [];
      arr.push(x);
      mapH.set(x.persona_id, arr);
    }
    setHorarios(mapH);
    setTurnos(new Map((t ?? []).map((x) => [`${x.persona_id}|${x.fecha}`, { es_descanso: x.es_descanso, hora_entrada: x.hora_entrada, hora_salida: x.hora_salida }])));
    if (pueErr) {
      setPuestos(null);
    } else {
      const porDia = new Map<string, { desde: string | null; hasta: string | null }[]>();
      for (const x of pue ?? []) {
        const k = `${x.persona_id}|${x.fecha}`;
        porDia.set(k, [...(porDia.get(k) ?? []), { desde: x.desde, hasta: x.hasta }]);
      }
      setPuestos(new Map([...porDia].map(([k, filas]) => [k, puestoDesdeFilas(filas)])));
      setPuestoDeBase(new Set((pue ?? []).filter((x) => x.origen === "base").map((x) => `${x.persona_id}|${x.fecha}`)));
    }
    if (pbaErr) {
      setBases(null);
    } else {
      const porPersona = new Map<string, PeriodoBase[]>();
      for (const x of (pba ?? []) as unknown as (PeriodoBase & { persona_id: string })[]) {
        porPersona.set(x.persona_id, [...(porPersona.get(x.persona_id) ?? []), { vigente_desde: x.vigente_desde, vigente_hasta: x.vigente_hasta }]);
      }
      setBases(porPersona);
    }
    setLimites(limErr ? null : limitesPorDia(lim ?? []));
    setAlmuerzos(almErr ? null : new Map((alm ?? []).map((x) => [`${x.persona_id}|${x.fecha}`, { desde: x.desde?.slice(0, 5) ?? null, minutos: x.minutos }])));
    if (camErr || salErr) {
      setReales(null);
    } else {
      const cambios = new Map<string, CambioUbicacion[]>();
      for (const x of (cam ?? []) as unknown as { persona_id: string; ubicacion: Ubicacion; timestamp_cambio: string; vuelve_previsto: string | null }[]) {
        const k = `${x.persona_id}|${fechaLima(x.timestamp_cambio)}`;
        cambios.set(k, [...(cambios.get(k) ?? []), { ubicacion: x.ubicacion, timestamp: x.timestamp_cambio, vuelvePrevisto: x.vuelve_previsto }]);
      }
      const marcajes = new Map<string, MarcajeDelDia[]>();
      for (const x of (sal ?? []) as { persona_id: string; tipo: MarcajeDelDia["tipo"]; timestamp_marca: string; fecha_jornada: string | null }[]) {
        const k = `${x.persona_id}|${x.fecha_jornada ?? fechaLima(x.timestamp_marca)}`;
        marcajes.set(k, [...(marcajes.get(k) ?? []), { tipo: x.tipo, timestamp: x.timestamp_marca }]);
      }
      setReales({ cambios, marcajes });
    }
    if (comErr) {
      setCompras(null);
    } else {
      const porFecha = new Map<string, Map<number, number>>();
      for (const x of (com ?? []) as { fecha: string; hora: number; compras: number }[]) {
        const dia = porFecha.get(x.fecha) ?? new Map<number, number>();
        dia.set(x.hora, x.compras);
        porFecha.set(x.fecha, dia);
      }
      setCompras(porFecha);
    }
    const filaCpv = !cpvErr && Array.isArray(cpv) ? (cpv as { ritmo: number; minimo: number }[])[0] : undefined;
    setCoberturaVenta(filaCpv ? { ritmo: Number(filaCpv.ritmo), minimo: Number(filaCpv.minimo) } : null);
    setVentanaSede(venErr ? new Map() : new Map(((ven as { dia: number; abre: string; cierra: string }[] | null) ?? [])
      .map((v) => [Number(v.dia), { abre: horaADecimal(v.abre), cierra: horaADecimal(v.cierra) }] as const)));
    setCargando(false);
    // Las metas se cambian en su editor (0590), que guarda entera la meta y recarga: el fondo ya puede leerlas.
    setMetasFecha(metasPorFecha((m as FilaMeta[] | null) ?? []));
    setPromVenta(() => (c4Err ? null : promedioDeCompras((c4 ?? []) as { fecha: string; hora: number; compras: number }[], sumarDias(hoyLima(), -28), sumarDias(hoyLima(), -1))));
    // `recarga` no se lee dentro: está en las dependencias para que pedir una recarga haga correr el efecto que ya llama a cargar().
  }, [supabase, sedeSel, lunes, avisar, recarga]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- lee la base al entrar: el estado cambia cuando contesta
  useEffect(() => { void cargar(); }, [cargar]);

  // ── Al día sin recargar (2026-11-02; al instante desde 2026-11-07, 0604) ──
  // `alDia` sube cada vez que cambiaron turnos u horarios fuera de «Para
  // decidir»: así ese panel vuelve a comparar contra lo nuevo. Lo que cambia
  // DENTRO de «Para decidir» llega por `alCambiarDesdeRevision`, que mueve la
  // grilla. Y lo que cambia otra persona, en otra pestaña u otra sede, llega por
  // useAlDia (lib/tiempo-real.ts): la base avisa al guardar. Escucha los tres
  // temas porque la semana lee los tres: horarios y turnos, lo marcado en el
  // terminal para el día abierto en Semana, y quién está en el equipo.
  const [alDia, setAlDia] = useState(0);
  const cargarRef = useRef(cargar);
  useEffect(() => { cargarRef.current = cargar; });
  useAlDia(["horarios", "asistencia", "personas"], useCallback(() => {
    if (cargaConMetas.current !== 0) return false; // hay una carga completa en curso: reintenta al segundo
    void cargarRef.current("fondo");
    setAlDia((n) => n + 1);
  }, []), { activo: Boolean(sedeSel) });
  const alCambiarDesdeRevision = useCallback(() => {
    void cargarRef.current("en-sitio");
  }, []);
  // Lo mismo que `trasGuardar`, para la ventana del turno cuando el cambio es de varios días (CambioEnFechas).
  const alGuardarEnFechas = useCallback((texto: string) => {
    setEdit(null);
    avisar("ok", texto);
    setAlDia((n) => n + 1);
    void cargarRef.current("en-sitio");
  }, [avisar]);
  const alDecidirHastaCuando = useCallback((texto: string) => {
    setQuedaEdit(null);
    avisar("ok", texto);
    void cargarRef.current("en-sitio");
  }, [avisar]);
  // Después de guardar algo desde la grilla: avisa a «Para decidir» y vuelve a
  // leer sin borrar la grilla. Las otras pestañas y personas se enteran por la base.
  async function trasGuardar() {
    setAlDia((n) => n + 1);
    await cargar("en-sitio");
  }

  // Cuenta rápida de la semana anterior, solo para el botón — no filtra por
  // "ya tiene turno en el destino" ni por persona activa (eso lo decide
  // fn_copiar_semana_anterior de verdad al aplicar), así que el número del
  // botón es un techo ("hasta N"), no una promesa exacta.
  useEffect(() => {
    if (!sedeSel) return;
    let vivo = true;
    void (async () => {
      setCopiarDisponibles(null);
      const domingoAnterior = sumarDias(lunes, -1);
      const lunesAnterior = sumarDias(lunes, -7);
      // `personas!turnos_persona_id_fkey`, no `personas!inner` a secas: turnos
      // tiene DOS llaves foráneas hacia personas (persona_id y creado_por), y
      // sin nombrar cuál, PostgREST responde 300 Multiple Choices en vez de
      // filtrar — un silencio distinto al de "no hay nada que copiar".
      const { count, error } = await supabase.from("turnos")
        .select("persona_id, personas!turnos_persona_id_fkey!inner(sede_base_id, estado)", { count: "exact", head: true })
        .eq("personas.sede_base_id", sedeSel).eq("personas.estado", "activo")
        .gte("fecha", lunesAnterior).lte("fecha", domingoAnterior);
      if (!vivo) return;
      setCopiarDisponibles(error ? 0 : (count ?? 0));
    })();
    return () => { vivo = false; };
  }, [sedeSel, lunes, supabase]);

  async function copiarSemanaAnterior() {
    setCopiando(true);
    setConfirmarCopiar(false);
    const { data, error } = await supabase.rpc("fn_copiar_semana_anterior", { p_sede_id: sedeSel, p_lunes_destino: lunes });
    setCopiando(false);
    if (error) { avisar("error", mensajeDeError(error, "copiar la semana anterior")); return; }
    const filas = (data as { resultado: string }[]) ?? [];
    const copiados = filas.filter((f) => f.resultado === "copiado").length;
    const saltados = filas.filter((f) => f.resultado.startsWith("saltado")).length;
    const fuera = filas.filter((f) => f.resultado.startsWith("fuera")).length;
    const fallidos = filas.length - copiados - saltados - fuera;
    avisar("ok",
      `Se copiaron ${copiados} turno${copiados === 1 ? "" : "s"} de la semana pasada.`
      + (saltados > 0 ? ` ${saltados} ya tenía${saltados === 1 ? "" : "n"} turno propio esta semana y no se tocaron.` : "")
      + (fuera > 0 ? ` ${fuera} no se copi${fuera === 1 ? "ó" : "aron"} porque ese día la persona no está en la sede (todavía no entra, o ya terminó su contrato).` : "")
      + (fallidos > 0 ? ` ${fallidos} no se pudieron copiar (revísalos en Correcciones).` : ""));
    await trasGuardar();
  }

  // Si la semana destino tiene feriado y la sede tiene gente de prueba, la copia puede dejarle turno ese día.
  const avisoCopiar = useMemo(
    () => avisoDeCopiar([...feriadosSemana.values()], personas.some((p) => p.tipoVinculo === "prueba" && conviveDarDescanso({ tipoVinculo: p.tipoVinculo, situacion: pruebas.get(p.id)?.situacion ?? null, dias: null, plazo: null }, true))),
    [feriadosSemana, personas, pruebas],
  );

  // Lo que dicen su turno y su horario ese día, sin mirar si para entonces sigue en la sede. Solo la propuesta de la semana lo
  // necesita así (para saber cuántos días trabaja en una semana entera); todo lo demás pregunta a `celda`.
  const celdaSinFechas = useCallback((personaId: string, fecha: string): Celda => {
    const turno = turnos.get(`${personaId}|${fecha}`) ?? null;
    const tramo = horarioVigente(horarios.get(personaId) ?? [], fecha);
    const esp = esperadoDelDia(fecha, turno, tramo);
    if (esp.origen === "turno") {
      // El turno del día manda: si vino de acá, gana sobre el horario base sin
      // mirarlo. esp.entrada nunca es null cuando esp.trabaja es true — lo
      // garantiza el contrato de Esperado en jornada-esperada.ts.
      return esp.trabaja ? { tipo: "turno", entrada: esp.entrada!, salida: esp.salida } : { tipo: "descanso" };
    }
    if (!esp.trabaja) return { tipo: "libre" }; // sin turno y el horario base descansa (o no hay horario)
    // el refrigerio (r, en minutos) solo se conoce para el horario base con
    // jsonb explícito por día — el legacy (dias_laborables) no lo guarda, así
    // que su barra queda sin hueco (dato que no tenemos, mejor no inventarlo).
    const dow = String(diaSemana(fecha));
    return { tipo: "default", entrada: esp.entrada!, salida: esp.salida, refrigerio: tramo?.horario_por_dia?.[dow]?.r };
  }, [turnos, horarios]);
  const celda = useCallback((personaId: string, fecha: string): Celda => {
    const cuando = fueraEl(personaId, fecha);
    return cuando ? { tipo: "fuera", cuando } : celdaSinFechas(personaId, fecha);
  }, [celdaSinFechas, fueraEl]);

  // ¿Conviene darle descanso este día? Solo quien está de prueba, en un feriado (prueba-en-feriado.ts).
  const pruebaDeLaPersona = useCallback((personaId: string, fecha: string) => {
    const p = personas.find((x) => x.id === personaId);
    const f = pruebas.get(personaId);
    const ok = conviveDarDescanso(
      { tipoVinculo: p?.tipoVinculo ?? null, situacion: f?.situacion ?? null, dias: f?.dias_trabajados ?? null, plazo: f?.dias_plazo ?? null },
      feriadosSemana.has(fecha),
    );
    return ok ? { nombreFeriado: feriadosSemana.get(fecha) ?? null, dias: f?.dias_trabajados ?? null, plazo: f?.dias_plazo ?? null } : null;
  }, [personas, pruebas, feriadosSemana]);

  // Quién de prueba queda trabajando un feriado de esta semana, sea por turno puesto, copiado o por su horario base.
  const pruebaEnFeriado = useMemo<PersonaEnFeriado[]>(() => {
    const lista: PersonaEnFeriado[] = [];
    for (const [fecha, feriado] of feriadosSemana) {
      for (const p of personas) {
        const c = celda(p.id, fecha);
        if (c.tipo !== "turno" && c.tipo !== "default") continue;
        const a = pruebaDeLaPersona(p.id, fecha);
        if (!a) continue;
        lista.push({ personaId: p.id, nombre: `${p.nombres} ${p.apellidos}`, fecha, feriado, dias: a.dias, plazo: a.plazo });
      }
    }
    return lista.sort((x, y) => x.fecha.localeCompare(y.fecha) || x.nombre.localeCompare(y.nombre));
  }, [feriadosSemana, personas, celda, pruebaDeLaPersona]);

  // Quién cuenta como operativo y como líder es UNA definición
  // (packages/shared/src/cobertura-equipo.ts), la misma del Dashboard y del
  // Reporte de sede: depende del tipo de la sede que se está mirando. La marca
  // es_encargada_piso sigue sirviendo para un admin de confianza que además está
  // en el piso de una tienda, como Janis.
  const tipoSedeSel = sedes.find((x) => x.id === sedeSel)?.tipo ?? null;
  // ── La meta (0590): manda la meta; donde no hay, lo que pide la venta (solo tiendas) ──
  const rangosDe = (iso: string) => metasFecha.get(iso)?.rangos ?? [];
  const ventaEn = (iso: string, h: number): number | null =>
    tipoSedeSel === "tienda" && promVenta && coberturaVenta ? ventaPedia(promVenta(diaDeLaSemana(iso), Math.floor(h)), coberturaVenta) : null;
  /** El personal que se pide a la hora decimal `h` de esa fecha (0 si no hay meta ni venta). */
  const metaHoraDe = (iso: string) => (h: number) => pideEn(rangosDe(iso), h, ventaEn(iso, h)).n ?? 0;
  /** La meta del día dicha en mañana / tarde / líderes, para los resúmenes que cuentan así: el peor momento de cada tramo. */
  const mtDe = (iso: string) => {
    const enLa = metaHoraDe(iso);
    const muestras = (desde: number, hasta: number) => {
      const xs: number[] = [];
      for (let x = desde; x < hasta; x += 0.25) xs.push(enLa(x));
      return Math.max(0, ...xs);
    };
    return { manana: muestras(HORA_INICIO, CORTE_TARDE), tarde: muestras(CORTE_TARDE, HORA_FIN), lideres: lideresDelDia(rangosDe(iso)) };
  };
  const cuentaDelPlan = useCallback(
    (p: Persona, tipoVinculo = p.tipoVinculo) => cuentaEnCobertura(
      { rol: p.rol, tipoVinculo, esEncargadaPiso: p.esEncargadaPiso, areaOperativa: esOperativaEn(areas, p.funcion) },
      tipoSedeSel,
    ),
    [areas, tipoSedeSel],
  );
  // Al sumar, quien está en preselección cuenta como una más: es la pregunta que se está haciendo.
  const cuentaEnPiso = useCallback((p: Persona) => cuentaDelPlan(p, sumando ? null : p.tipoVinculo), [cuentaDelPlan, sumando]);
  // «Operativa» de Turnos es quien cuenta contra la meta de la sede: en una central, cualquiera del equipo.
  const esOperativa = useCallback((p: Persona) => cuentaEnPiso(p).cuentaEnMetaOp, [cuentaEnPiso]);
  const esEncargada = (p: Persona) => cuentaEnPiso(p).lider;
  // ¿Ese día la sede simplemente no se labora? (ver etiquetaSedeSinTurnos). «Nadie
  // tiene turno» se le pregunta a jornada-esperada.ts con TODAS las personas de la
  // grilla —no solo las del grupo medido—, y las tres metas son las que están en
  // pantalla. null = el día se muestra como siempre.
  const sedeSinTurnosEn = (iso: string) => {
    return etiquetaSedeSinTurnos(
      diaDeLaSedeDe(personas.filter((p) => fueraEl(p.id, iso) === null).map((p) => p.id), iso, (id) => turnos.get(`${id}|${iso}`) ?? null, (id) => horarios.get(id) ?? []),
      mtDe(iso),
    );
  };
  const nombrePersona = (id: string) => personas.find((x) => x.id === id);
  // El plan de piso/almacén de una persona un día (piso si no hay nada, o si no se pudo leer).
  const puestoDe = (personaId: string, iso: string): PuestoDelDia => puestos?.get(`${personaId}|${iso}`) ?? PISO;
  // El almacén de una persona un día. La Integrada usa SOLO el plan (planificar la semana); el día abierto en Semana usa
  // `conLoReal`: lo marcado en el terminal hasta ahora y el plan después (decisión de Felipe, 2026-11-03). Quién
  // estuvo dónde lo decide la regla del terminal (almacenConLoReal → tramosDelDia), no esta pantalla.
  const almacenDe = (personaId: string, iso: string, turno: TramoDecimal, conLoReal: boolean): TramoDecimal[] => {
    const plan = tramosEnAlmacen(puestoDe(personaId, iso), turno);
    if (!conLoReal || !reales) return plan;
    return almacenConLoReal({
      plan, turno, ahora: new Date(), medianocheIso: rangoDelDiaLima(iso).inicio,
      cambios: reales.cambios.get(`${personaId}|${iso}`) ?? [],
      marcajes: reales.marcajes.get(`${personaId}|${iso}`) ?? [],
    }).cobertura;
  };
  // Solo lo marcado en el terminal, hasta ahora: se dibuja aparte del plan en la línea del día.
  const marcadoDe = (personaId: string, iso: string, turno: TramoDecimal): TramoDecimal[] => {
    const cambios = reales?.cambios.get(`${personaId}|${iso}`);
    if (!reales || !cambios?.length) return [];
    return almacenConLoReal({
      plan: [], turno, cambios, ahora: new Date(), medianocheIso: rangoDelDiaLima(iso).inicio,
      marcajes: reales.marcajes.get(`${personaId}|${iso}`) ?? [],
    }).marcado;
  };
  // Integrada: los turnos de un día con su nombre corto y si suman (ver lib/admin/semana-con-nombres.ts).
  // Nombre y primera letra del apellido: en una casilla no cabe el completo, y dos «Diana» se distinguen igual.
  // Por qué alguien no suma a la meta, en una o dos palabras. Lo usan la Integrada y Semana: una sola respuesta.
  const aparteDe = (p: Persona): string | undefined =>
    esOperativa(p) || esEncargada(p) ? undefined : p.tipoVinculo === "prueba" ? "preselección" : areaCorto(areas, p.funcion);
  const turnosConNombreDe = (iso: string, conLoReal = false): TurnoConNombre[] =>
    personas.flatMap((p) => {
      const cambio = pendientes.get(claveDe(p.id, iso));
      const c: Celda = !cambio ? celda(p.id, iso) : cambio.turno ? { tipo: "turno", entrada: aHHMM(cambio.turno.entrada / 60), salida: aHHMM(cambio.turno.salida / 60) } : { tipo: "descanso" };
      if (c.tipo !== "turno" && c.tipo !== "default") return [];
      const cuenta = esOperativa(p), lider = esEncargada(p);
      const aparte = aparteDe(p);
      const corto = nombreCorto(p);
      const entrada = horaADecimal(c.entrada), salida = c.salida ? horaADecimal(c.salida) : HORA_FIN;
      // El plan de almacén de un día sin turno se ignora: no hay en qué piso descontarlo.
      const almacen = almacenDe(p.id, iso, { desde: entrada, hasta: salida }, conLoReal);
      const almuerzo = tramoDelAlmuerzo(almuerzos?.get(`${p.id}|${iso}`)?.desde, refrigerioQueQueda(p.id, iso), { desde: entrada, hasta: salida });
      return [{ id: p.id, nombre: corto, entrada, salida, cuenta, lider, aparte, almacen, almuerzo, almuerza: refrigerioQueQueda(p.id, iso) > 0, seSuma: seSumaEl(p.vinculo, ventanas.get(p.id), iso) }];
    });

  // ── La propuesta de la semana (2026-11-03): se arma aquí, se dibuja en la Integrada, se publica con la 0586 ──
  const [propuesta, setPropuesta] = useState<{
    lunes: string; sede: string; prop: Propuesta; ids: Set<string>; notas: string[];
    jornadas: Map<string, number | null>; porAprobar: number | null;
  } | null>(null);
  const [sugiriendo, setSugiriendo] = useState(false);
  const [publicandoSemana, setPublicandoSemana] = useState(false);
  // Una propuesta es de UNA semana y UNA sede: al cambiar cualquiera de las dos, deja de dibujarse.
  const propuestaVigente = propuesta && propuesta.lunes === lunes && propuesta.sede === sedeSel ? propuesta : null;
  // Lo que tiene hoy cada persona cada día, en minutos (turno puntual u horario base); null = descansa.
  const turnoActualMin = useCallback((personaId: string, fecha: string): TurnoMin | null => enMinutos(celda(personaId, fecha)), [celda]);
  // Lo mismo, sin lo que se está sumando. La propuesta y el borrador comparan contra esto: con los días por honorarios adentro, «no lo
  // propuse» se leería como «ponle descanso», y publicar borraría esos turnos.
  const turnoDelPlanMin = useCallback(
    (personaId: string, fecha: string): TurnoMin | null => (fueraDelPlan(personaId, fecha) ? null : enMinutos(celdaSinFechas(personaId, fecha))),
    [fueraDelPlan, celdaSinFechas],
  );
  // Un cambio de alguien que mientras tanto dejó la sede, o de un día que ya llegó, no se puede guardar y haría fallar a los demás.
  const hoyIso = hoyLima();
  const sinGuardar = porGuardar(cambios, turnoActualMin).filter((c) => c.fecha > hoyIso && personas.some((p) => p.id === c.personaId) && fueraEl(c.personaId, c.fecha) === null);
  const pendientes = new Map(sinGuardar.map((c) => [claveDe(c.personaId, c.fecha), c]));
  /** Cuánto almuerza ese día con lo que está por guardar puesto. */
  const refrigerioQueQueda = (id: string, iso: string) => pendientes.get(claveDe(id, iso))?.refrigerio ?? refrigerioDe(id, iso);
  const alcanceDeCambios = useAlcanceDeCambios(sinGuardar, (id) => { const p = nombrePersona(id); return p ? nombreCorto(p) : ""; }, alDia);
  const pideGuardar = () => setUrgente("Guarda o descarta estos cambios antes de seguir.");
  useNoPerderCambios(sinGuardar.length > 0, pideGuardar);
  /** Envuelve lo que se llevaría esos cambios por delante: otra semana, otra sede, copiar, sugerir. */
  const siNadaPendiente = (hacer: () => void) => { if (sinGuardar.length > 0) return pideGuardar(); olvidar(); hacer(); };

  async function sugerirLaSemana() {
    if (!(lunes > hoyLima())) return;
    setSugiriendo(true);
    try {
      const domingoSem = sumarDias(lunes, 6);
      const desde4 = sumarDias(lunes, -28), hasta4 = sumarDias(lunes, -1);
      const esTienda = tipoSedeSel === "tienda";
      const [{ data: com, error: comE }, { data: disp, error: dispE }, { data: ven, error: venE }, { data: jor, error: jorE }, { data: aus, error: ausE }, { count: porAprobar }] = await Promise.all([
        esTienda ? supabase.rpc("fn_compras_por_hora", { p_sede_id: sedeSel, p_desde: desde4, p_hasta: hasta4 }) : Promise.resolve({ data: [], error: null }),
        supabase.rpc("fn_disponibilidad_vigente", { p_desde: lunes, p_hasta: domingoSem, p_sede_id: sedeSel }),
        supabase.rpc("fn_sede_ventana_semanal", { p_sede_id: sedeSel }),
        supabase.from("personas").select("id, jornada_semanal_horas").eq("sede_base_id", sedeSel),
        supabase.rpc("fn_ausencias", { p_desde: lunes, p_hasta: domingoSem }),
        supabase.from("disponibilidades").select("id", { count: "exact", head: true }).eq("estado", "enviada"),
      ]);
      if (dispE || venE || jorE) {
        avisar("error", "No se pudo leer la disponibilidad, la jornada o el horario de la sede. Si la 0584 todavía no está pegada, la propuesta no se puede armar.");
        return;
      }
      const notas: string[] = [];
      if (ausE) notas.push("No se pudieron leer las ausencias: revisa que nadie quede con turno en sus vacaciones o descanso médico.");
      const prom = esTienda && !comE ? promedioDeCompras((com ?? []) as { fecha: string; hora: number; compras: number }[], desde4, hasta4) : null;
      if (esTienda && comE) notas.push("No se pudieron leer las compras de retail: la propuesta usa las metas de la mañana y la tarde.");
      const ventana = new Map(((ven ?? []) as { dia: number; abre: string; cierra: string }[]).map((v) => [v.dia, v]));
      const params = coberturaVenta ?? { ritmo: 1.5, minimo: 3 };
      const diasSug: DiaSugerencia[] = dias.map((iso) => {
        const dow = diaDeLaSemana(iso);
        const v = ventana.get(dow);
        return {
          fecha: iso,
          abre: v ? aMinutos(v.abre) : null,
          cierra: v ? aMinutos(v.cierra) : null,
          // Manda la meta (0590, Felipe 2026-11-03); donde no hay meta, lo que pide la venta.
          pedia: (min) => {
            const venta = prom ? (ventaPedia(prom(dow, Math.floor(min / 60)), params) ?? params.minimo) : null;
            return pideEn(rangosDe(iso), min / 60, venta).n ?? 0;
          },
          compras: (min) => (prom ? prom(dow, Math.floor(min / 60)) : 0),
          metaLideres: lideresDelDia(rangosDe(iso)),
        };
      });
      const restr = restriccionesDesdeDisponibilidad((disp ?? []) as { persona_id: string; fecha: string; desde: string | null; hasta: string | null; estado: string }[]);
      const ausencias = diasDeAusencia((aus ?? []) as { persona_id: string; fecha_inicio: string; fecha_fin: string; anulada: boolean }[], dias);
      const jornadas = new Map(((jor ?? []) as { id: string; jornada_semanal_horas: number | null }[]).map((x) => [x.id, x.jornada_semanal_horas === null ? null : Number(x.jornada_semanal_horas)]));
      const delPlan = equipo.filter((p) => estaEnLaSemana(ventanas.get(p.id), dias)).map((p) => ({ p, cuenta: cuentaDelPlan(p) }));
      const personasSug: PersonaSugerencia[] = delPlan.filter(({ cuenta }) => cuenta.cuentaEnMetaOp || cuenta.lider).flatMap(({ p, cuenta }) => {
        const actual = Object.fromEntries(dias.map((f) => [f, turnoDelPlanMin(p.id, f)]));
        // Quien entra o termina a mitad de semana: su semana entera dice cuánto trabaja, y los días en que no está se descuentan
        // como una ausencia. Sin esto, a quien termina el miércoles se le pedirían sus 45 h en tres días.
        const entera = Object.fromEntries(dias.map((f) => [f, fueraDelPlan(p.id, f) ? enMinutos(celdaSinFechas(p.id, f)) : actual[f]]));
        const refrigerioMin = horarioVigente(horarios.get(p.id) ?? [], lunes)?.almuerzo_min_minutos ?? 0;
        const trabajados = dias.filter((f) => entera[f]);
        if (trabajados.length === 0) return [];
        const r = restr.get(p.id) ?? { fijos: new Set<string>(), bloques: {} };
        // Una ausencia es un «no puede» de todo el día, y descuenta de lo que tiene que sumar esa semana.
        const ausente = new Set([...(ausencias.get(p.id) ?? []), ...dias.filter((f) => fueraDelPlan(p.id, f))]);
        const perdidos = trabajados.filter((f) => ausente.has(f)).length;
        for (const f of ausente) (r.bloques[f] ??= []).push({ desde: 0, hasta: 24 * 60 });
        // El objetivo se mide con el MISMO refrigerio con que el motor arma y cuenta los turnos (uno por persona,
        // el mínimo de la semana). Medirlo con el de cada día y dejar al motor con el mínimo lo hacía proponer
        // menos horas de las que la persona tiene hoy (revisión del 7-dic). Que el motor use el refrigerio de
        // cada día es otro cambio: toca sugerencia-turnos.ts y la comprobación de fn_publicar_semana (0586).
        const netoActual = trabajados.reduce((a, f) => a + Math.max(0, entera[f]!.salida - entera[f]!.entrada - refrigerioMin), 0) / 60;
        const jornada = jornadas.get(p.id) ?? null;
        const diasTrabajo = Math.max(0, trabajados.length - perdidos);
        const base = jornada ?? netoActual;
        const objetivoHoras = trabajados.length > 0 ? Math.round((base * diasTrabajo / trabajados.length) * 4) / 4 : 0;
        const corto = nombreCorto(p);
        // Quien está en almacén todo el turno todos los días que trabaja (su puesto base, 0588) no suma en piso.
        // El motor mide por persona, no por día: un día suelto en almacén no se descuenta aquí.
        const todoEnAlmacen = trabajados.every((f) => puestoDe(p.id, f).todoElTurno);
        return [{ id: p.id, nombre: corto, cuenta: cuenta.cuentaEnMetaOp && !todoEnAlmacen, lider: cuenta.lider, objetivoHoras, diasTrabajo, refrigerioMin, actual, fijos: r.fijos, bloques: r.bloques }];
      });
      if (personasSug.length === 0) {
        avisar("error", "No hay a quién proponerle turno: nadie de la sede tiene horario esta semana.");
        return;
      }
      // Que se vea «Armando la propuesta…» antes de los cálculos.
      await new Promise((r) => setTimeout(r, 30));
      const prop = sugerirSemana({ dias: diasSug, personas: personasSug, semilla: semillaDe(`${sedeSel}|${lunes}`) });
      setPropuesta({ lunes, sede: sedeSel, prop, ids: new Set(personasSug.map((x) => x.id)), notas, jornadas, porAprobar: porAprobar ?? null });
    } finally {
      setSugiriendo(false);
    }
  }

  const filasDeLaPropuesta = propuestaVigente
    ? filasParaPublicar({
        propuesta: propuestaVigente.prop, actual: turnoDelPlanMin, fechas: dias,
        lider: esRolEncargada(rol) && yo ? { id: yo.id, jornada: propuestaVigente.jornadas.get(yo.id) ?? null } : undefined,
      })
    : null;

  async function publicarLaSemana() {
    if (!propuestaVigente || !filasDeLaPropuesta || filasDeLaPropuesta.filas.length === 0) return;
    setPublicandoSemana(true);
    const { data, error } = await supabase.rpc("fn_publicar_semana", {
      p_sede_id: sedeSel, p_lunes: lunes, p_turnos: filasDeLaPropuesta.filas as unknown as Json, p_motivo: "Propuesta de Turnos revisada y publicada.",
    });
    setPublicandoSemana(false);
    if (error) { avisar("error", mensajeDeError(error, "publicar la semana")); return; }
    avisar("ok", `Se publicó la semana: ${data ?? filasDeLaPropuesta.filas.length} días.${filasDeLaPropuesta.suyoFuera ? ` ${filasDeLaPropuesta.suyoFuera}` : ""}`);
    setPropuesta(null);
    await trasGuardar();
  }

  // ── El borrador de la semana (0593): la propuesta guardada sin publicar ─────────
  const [borrador, setBorrador] = useState<{
    id: string; lunes: string; sede: string; origen: "sugerido" | "manual"; actualizadoAt: string; actualizadoPor: string | null;
    filas: FilaDiaBorrador[]; notas: Map<string, string>;
  } | null>(null);
  // false mientras la 0593 no esté pegada: la pantalla esconde el borrador en vez de fallar.
  const [hayBorradores, setHayBorradores] = useState(true);
  const [jornadasSede, setJornadasSede] = useState<Map<string, number | null>>(new Map());
  const [verBorrador, setVerBorrador] = useState(false);
  const [guardandoBorrador, setGuardandoBorrador] = useState(false);
  const [publicandoBorrador, setPublicandoBorrador] = useState(false);
  const [releerBorrador, setReleerBorrador] = useState(0);
  const borradorVigente = borrador && borrador.lunes === lunes && borrador.sede === sedeSel ? borrador : null;

  useEffect(() => {
    if (!sedeSel || !puedeVer) return;
    let vivo = true;
    void (async () => {
      const [b, j] = await Promise.all([
        supabase.from("turnos_borradores")
          .select("id, lunes, origen, actualizado_at, actualizado_por, turnos_borrador_dias(persona_id, fecha, entrada, salida), turnos_borrador_notas(persona_id, nota)")
          .eq("sede_id", sedeSel).eq("lunes", lunes).is("publicado_at", null).is("descartado_at", null).maybeSingle(),
        supabase.from("personas").select("id, jornada_semanal_horas").eq("sede_base_id", sedeSel),
      ]);
      if (!vivo) return;
      if (!j.error) {
        setJornadasSede(new Map(((j.data ?? []) as { id: string; jornada_semanal_horas: number | null }[])
          .map((x) => [x.id, x.jornada_semanal_horas === null ? null : Number(x.jornada_semanal_horas)])));
      }
      if (b.error) {
        setBorrador(null);
        if (esTablaInexistente(b.error)) setHayBorradores(false);
        return;
      }
      setHayBorradores(true);
      const d = b.data as null | {
        id: string; lunes: string; origen: string; actualizado_at: string; actualizado_por: string | null;
        turnos_borrador_dias: FilaDiaBorrador[] | null; turnos_borrador_notas: { persona_id: string; nota: string }[] | null;
      };
      setBorrador(d ? {
        id: d.id, lunes: d.lunes, sede: sedeSel, origen: d.origen === "sugerido" ? "sugerido" : "manual",
        actualizadoAt: d.actualizado_at, actualizadoPor: d.actualizado_por,
        filas: d.turnos_borrador_dias ?? [], notas: new Map((d.turnos_borrador_notas ?? []).map((n) => [n.persona_id, n.nota])),
      } : null);
    })();
    return () => { vivo = false; };
  }, [sedeSel, lunes, puedeVer, releerBorrador, alDia]);

  // El refrigerio de esa persona ESE día: lo que se decidió para ese día (0649) y, si nadie decidió, su horario, con la regla de
  // jornada-esperada (la de «Mis turnos», Horas e Incidencias). Para mostrar.
  const refrigerioDe = useCallback(
    (id: string, fecha: string) => almuerzos?.get(`${id}|${fecha}`)?.minutos ?? refrigerioDelDia(fecha, horarioVigente(horarios.get(id) ?? [], fecha)),
    [horarios, almuerzos],
  );
  // Para decidir si la líder puede publicarse su propio turno se cuenta como lo cuenta la base al publicar
  // (fn_publicar_semana, 0586: `almuerzo_min_minutos` del horario vigente). Con el refrigerio de cada día, el
  // navegador aceptaría un turno que la base después rechaza, y la semana entera de la sede no se publicaría.
  const refrigerioAlPublicar = useCallback(
    (id: string, fecha: string) => horarioVigente(horarios.get(id) ?? [], fecha)?.almuerzo_min_minutos ?? 0,
    [horarios],
  );
  const conHorario = useCallback((id: string) => {
    const p = personas.find((x) => x.id === id);
    return leCorrespondeHorario(p?.tipoVinculo ?? null, null);
  }, [personas]);
  // Su jornada es de una semana entera: en la que entra o termina a la mitad no hay contra qué compararla.
  const jornadaDe = (id: string) => (semanaCortada(ventanas.get(id), dias) ? null : jornadasSede.get(id) ?? null);
  const semanaBorrador: SemanaTurnos | null = useMemo(
    // Un borrador guardado antes de saber que alguien no seguía trae días en que ya no está: se dejan fuera, no se publican.
    () => (borradorVigente ? semanaDesdeBorrador(borradorVigente.filas.filter((f) => fueraDelPlan(f.persona_id, f.fecha) === null), dias, turnoDelPlanMin) : null),
    [borradorVigente, dias, turnoDelPlanMin, fueraDelPlan],
  );
  const publicacionBorrador = semanaBorrador
    ? filasParaPublicar({
        propuesta: comoPropuesta(semanaBorrador, dias, refrigerioAlPublicar), actual: turnoDelPlanMin, fechas: dias,
        lider: esRolEncargada(rol) && yo ? { id: yo.id, jornada: jornadasSede.get(yo.id) ?? null } : undefined,
      })
    : null;
  const filasBorradorFuturas = publicacionBorrador?.filas.filter((f) => f.fecha > hoyIso) ?? [];
  const nombreLargo = (id: string) => {
    const p = personas.find((x) => x.id === id);
    return p ? `${p.nombres} ${p.apellidos ?? ""}`.trim() : "—";
  };
  const filasComparativa: FilaComparativa[] = semanaBorrador
    ? (() => {
        const medir = (despues: SemanaTurnos) => compararSemanas({
          fechas: dias, antes: turnoDelPlanMin, despues, refrigerioMin: refrigerioDe, jornada: jornadaDe,
        });
        const sugerido = new Map((propuestaVigente ? medir(propuestaVigente.prop.turnos) : []).map((x) => [x.id, x.despues]));
        return medir(semanaBorrador)
          .map((c) => ({ id: c.id, nombre: nombreLargo(c.id), ahora: c.antes, sugerido: sugerido.get(c.id) ?? null, borrador: c.despues, cambian: c.cambian.length, cumple: c.cumple }))
          .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
      })()
    : [];
  const notasBorrador = borradorVigente
    ? personas.filter((p) => !conHorario(p.id) || borradorVigente.notas.has(p.id))
        .map((p) => ({ id: p.id, nombre: nombreLargo(p.id), nota: borradorVigente.notas.get(p.id) ?? "" }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
    : [];

  async function guardarBorrador(semana: SemanaTurnos, origen: "sugerido" | "manual", notas: ReadonlyMap<string, string>): Promise<boolean> {
    setGuardandoBorrador(true);
    const { error } = await supabase.rpc("fn_turnos_borrador_guardar", {
      p_sede_id: sedeSel, p_lunes: lunes,
      // Los días en que todavía no entra o ya terminó no son del plan: la base los rechaza (0654).
      p_dias: filasDelBorradorParaGuardar(semana, dias, hoyLima(), conHorario).filter((f) => fueraDelPlan(f.persona_id, f.fecha) === null) as unknown as Json,
      p_notas: [...notas].filter(([, t]) => t.trim()).map(([persona_id, nota]) => ({ persona_id, nota: nota.trim() })) satisfies Json,
      p_origen: origen,
    });
    setGuardandoBorrador(false);
    if (error) { avisar("error", mensajeDeError(error, "guardar el borrador")); return false; }
    setReleerBorrador((n) => n + 1);
    return true;
  }

  async function guardarPropuestaComoBorrador() {
    if (!propuestaVigente) return;
    if (await guardarBorrador(propuestaVigente.prop.turnos, "sugerido", borradorVigente?.notas ?? new Map())) {
      avisar("ok", "Se guardó el borrador de la semana. Todavía no está publicado: el equipo sigue viendo sus turnos.");
      setPropuesta(null);
      setVerBorrador(true);
    }
  }

  async function publicarElBorrador() {
    if (!borradorVigente || filasBorradorFuturas.length === 0) return;
    setPublicandoBorrador(true);
    const { data, error } = await supabase.rpc("fn_turnos_borrador_publicar", {
      p_sede_id: sedeSel, p_lunes: lunes, p_turnos: filasBorradorFuturas as unknown as Json, p_motivo: "Borrador de Turnos revisado y publicado.",
    });
    setPublicandoBorrador(false);
    if (error) { avisar("error", mensajeDeError(error, "publicar el borrador")); return; }
    avisar("ok", `Se publicó el borrador: ${data ?? filasBorradorFuturas.length} días.${publicacionBorrador?.suyoFuera ? ` ${publicacionBorrador.suyoFuera}` : ""}`);
    setVerBorrador(false);
    setReleerBorrador((n) => n + 1);
    await trasGuardar();
  }

  async function descartarElBorrador() {
    if (!window.confirm("¿Descartar el borrador de esta semana? Lo publicado no cambia, y el borrador no se puede recuperar.")) return;
    const { error } = await supabase.rpc("fn_turnos_borrador_descartar", { p_sede_id: sedeSel, p_lunes: lunes });
    if (error) { avisar("error", mensajeDeError(error, "descartar el borrador")); return; }
    avisar("ok", "Se descartó el borrador. Lo publicado sigue igual.");
    setVerBorrador(false);
    setReleerBorrador((n) => n + 1);
  }

  // Lo que se dibuja encima de lo publicado: la propuesta a la vista, o el borrador si se pidió verlo.
  const capa = propuestaVigente
    ? { ids: propuestaVigente.ids, turnos: propuestaVigente.prop.turnos as SemanaTurnos }
    : verBorrador && semanaBorrador ? { ids: new Set(Object.keys(semanaBorrador)), turnos: semanaBorrador } : null;

  // Los turnos de un día tal como los dibuja la Integrada, con la propuesta encima si la hay.
  const turnosDeLaIntegrada = (iso: string): TurnoConNombre[] => {
    if (!capa) return turnosConNombreDe(iso);
    const propios = turnosConNombreDe(iso).filter((t) => !capa.ids.has(t.id) || fueraDelPlan(t.id, iso));
    const propuestos = personas.flatMap((p) => {
      if (!capa.ids.has(p.id)) return [];
      const t = capa.turnos[p.id]?.[iso] ?? null;
      if (!t) return [];
      const cuenta = esOperativa(p), lider = esEncargada(p);
      const corto = nombreCorto(p);
      const entrada = t.entrada / 60, salida = t.salida / 60;
      return [{ id: p.id, nombre: corto, entrada, salida, cuenta, lider, almuerza: refrigerioDe(p.id, iso) > 0, almacen: almacenDe(p.id, iso, { desde: entrada, hasta: salida }, false) }];
    });
    return [...propios, ...propuestos];
  };

  // La cuenta de la semana, UNA vez para las dos vistas: la Integrada la dibuja hora por hora y Semana la resume
  // por día. Si cada una contara por su lado, la misma hora podría decir «falta 1» en una y «completo» en la otra.
  const cuentaDeLaSemana = () => {
    const porDia = dias.map((iso) => ({ iso, turnos: turnosDeLaIntegrada(iso) }));
    const horas = horasDeLaSemana(porDia.map((d) => d.turnos));
    const celdas = porDia.map(({ iso, turnos: delDia }) =>
      horas.map((h) => celdaConNombres({ turnos: delDia, hora: h, metaEn: metaHoraDe(iso), metaLideres: lideresDelDia(rangosDe(iso)) })));
    return { porDia, horas, celdas };
  };

  // Semana: la fila de cada persona. Qué le toca cada día lo dice `celda` (jornada-esperada.ts); las horas y si
  // cumple su jornada, borrador-semana.ts —las mismas que compara el borrador—.
  //
  // Con la propuesta o el borrador a la vista (la misma `capa` que dibuja la Integrada), la casilla que cambia muestra
  // lo nuevo con lo de antes tachado, y las horas se miden con lo nuevo. Con un borrador guardado que no se está
  // mirando, sus días quedan marcados: si la líder cambia uno, publicar el borrador escribe encima.
  // Lo que está sin guardar se ve igual que una propuesta: lo nuevo, con lo de antes tachado.
  const textoTurno = (t: TurnoMin | null) => (t ? `${decimalAHHMM(t.entrada / 60)}–${decimalAHHMM(t.salida / 60)}` : "descanso");
  const enCapa = (personaId: string, iso: string): TurnoMin | null | undefined =>
    capa ? (capa.ids.has(personaId) && fueraDelPlan(personaId, iso) === null ? (capa.turnos[personaId]?.[iso] ?? null) : undefined) : pendientes.get(claveDe(personaId, iso))?.turno;
  const cambiaEnBorrador = (personaId: string, iso: string) =>
    Boolean(semanaBorrador?.[personaId]) && !mismoTurno(semanaBorrador![personaId][iso] ?? null, turnoDelPlanMin(personaId, iso));
  const filasDeLaSemana = (): FilaSemana[] =>
    personas.map((p) => {
      const seSuma = seSumaTodaLaSemana(p.vinculo, ventanas.get(p.id), dias);
      // Con sus días por honorarios a la vista, «desde el 1 ene» a secas diría que esos días no viene: «planilla el 1 ene».
      const fechas = lineaDeFechas(ventanas.get(p.id), lunes);
      const suyos = horarios.get(p.id) ?? [];
      const casillas = dias.map((iso): CasillaSemana => {
        const cuando = fueraEl(p.id, iso);
        if (cuando) return { tipo: "fuera", cuando };
        const actual = turnoActualMin(p.id, iso);
        const nuevo = enCapa(p.id, iso);
        if (nuevo !== undefined && !mismoTurno(nuevo, actual)) {
          const antes = textoTurno(actual);
          return nuevo
            ? { tipo: "turno", entrada: decimalAHHMM(nuevo.entrada / 60), salida: decimalAHHMM(nuevo.salida / 60), almacen: null, almuerza: refrigerioQueQueda(p.id, iso) > 0, antes }
            : { tipo: "descanso", antes };
        }
        const enBorrador = nuevo === undefined && cambiaEnBorrador(p.id, iso);
        const c = celda(p.id, iso);
        if (c.tipo === "descanso") return { tipo: "descanso", enBorrador };
        if (c.tipo !== "turno" && c.tipo !== "default") return { tipo: "sin_turno", enBorrador };
        const turno = { desde: horaADecimal(c.entrada), hasta: c.salida ? horaADecimal(c.salida) : HORA_FIN };
        const alm = tramosEnAlmacen(puestoDe(p.id, iso), turno);
        const todoElTurno = alm.length === 1 && alm[0].desde <= turno.desde + 1e-9 && alm[0].hasta >= turno.hasta - 1e-9;
        const almacen = alm.length === 0 ? null : todoElTurno ? "todo el turno" : alm.map((a) => `${decimalAHHMM(a.desde)}–${decimalAHHMM(a.hasta)}`).join(", ");
        const alm2 = tramoDelAlmuerzo(almuerzos?.get(`${p.id}|${iso}`)?.desde, refrigerioQueQueda(p.id, iso), turno);
        return { tipo: "turno", entrada: hhmm(c.entrada), salida: c.salida ? hhmm(c.salida) : null, almacen, almuerza: refrigerioQueQueda(p.id, iso) > 0, almuerzo: alm2 && decimalAHHMM(alm2.desde), enBorrador,
          // Si es así toda la semana lo dice su fila; aquí, solo los días que son distintos de los demás.
          seSuma: seSuma ? null : seSumaEl(p.vinculo, ventanas.get(p.id), iso) };
      }).map((c, i): CasillaSemana => {
        // Con la propuesta o el borrador a la vista, lo que importa es qué cambian ellos.
        if (capa || c.tipo === "fuera") return c;
        const seVe = pendientes.has(claveDe(p.id, dias[i])) ? pendientes.get(claveDe(p.id, dias[i]))!.turno : turnoActualMin(p.id, dias[i]);
        return { ...c, siempre: loDeSiempre({ fecha: dias[i], seVe, tramos: suyos, esFeriado: feriadosSemana.has(dias[i]) }) };
      });
      const visible = (f: string) => { const n = enCapa(p.id, f); return n === undefined ? turnoActualMin(p.id, f) : n; };
      const netas = horasNetas(Object.fromEntries(dias.map((f) => [f, visible(f)])), dias, (f) => refrigerioQueQueda(p.id, f));
      return {
        id: p.id, nombre: `${p.nombres} ${p.apellidos ?? ""}`.trim(), corto: nombreCorto(p), lider: esEncargada(p), aparte: aparteDe(p), seSuma, casillas,
        fechas: sumando && ventanas.get(p.id)?.entra_por === "pase" && fechas.startsWith("desde") ? fechas.replace("desde", "planilla") : fechas, pendiente: pendienteDeSuContrato(ventanas.get(p.id)),
        horas: cumpleJornada(netas.total, jornadaDe(p.id), netas.porDia),
      };
    });

  // ── «¿Dónde trabaja ese día?»: piso o almacén planificado (0579) ────────────
  const [almacenEdit, setAlmacenEdit] = useState<{ personaId: string; fecha: string } | null>(null);
  const [almacenSel, setAlmacenSel] = useState<PuestoDelDia>(PISO);
  const [guardandoAlmacen, setGuardandoAlmacen] = useState(false);
  /** «Siempre, desde este día»: el turno entero pasa a ser su puesto base (0588). Los tramos son de un día. */
  const [almacenSiempre, setAlmacenSiempre] = useState(false);
  function abrirAlmacen(personaId: string, fecha: string) {
    setAlmacenSel(puestoDe(personaId, fecha));
    setAlmacenSiempre(false);
    setAlmacenEdit({ personaId, fecha });
  }
  async function guardarAlmacen() {
    if (!almacenEdit) return;
    const { personaId, fecha } = almacenEdit;
    const k = `${personaId}|${fecha}`;
    const siempre = almacenSiempre && almacenSel.tramos.length === 0;
    // Ese día tiene un plan propio si sus filas no vienen de la base, o si va a piso con la base en almacén.
    const planPropio = (puestos?.has(k) === true && !puestoDeBase.has(k))
      || (puestos?.has(k) !== true && baseEsAlmacen(bases?.get(personaId) ?? [], fecha));
    setGuardandoAlmacen(true);
    if (siempre) {
      const r = await supabase.rpc("fn_set_puesto_base", {
        p_persona_id: personaId, p_desde: fecha, p_puesto: almacenSel.todoElTurno ? "almacen" : "piso",
      });
      if (r.error) { setGuardandoAlmacen(false); avisar("error", mensajeDeError(r.error, "cambiar su puesto base")); return; }
    }
    // «Solo este día», o «siempre» cuando ese día tenía su propio plan: se alinea con lo elegido.
    if (!siempre || planPropio) {
      const { error } = await supabase.rpc("fn_set_almacen_del_dia", {
        p_persona_id: personaId, p_fecha: fecha, ...argumentosDeGuardado(almacenSel),
      });
      if (error) { setGuardandoAlmacen(false); avisar("error", mensajeDeError(error, "guardar dónde trabaja ese día")); return; }
    }
    setGuardandoAlmacen(false);
    const p = personas.find((x) => x.id === personaId);
    const { abr, num } = etiquetaDia(fecha);
    avisar("ok", siempre
      ? `Listo: desde el ${abr} ${num}, el puesto base de ${p?.nombres ?? "la persona"} es ${almacenSel.todoElTurno ? "el almacén" : "el piso"}.`
      : `Listo: ${p?.nombres ?? "la persona"}, ${textoPuesto(almacenSel)}.`);
    setAlmacenEdit(null);
    await trasGuardar();
  }

  // Los días de esa semana en que trabaja, con sus horas. El que se está editando entra con lo que diga su horario base: si alguien
  // le puso descanso, esas son las horas que haría.
  const suSemana = (personaId: string, fecha: string): DiaConTurno[] => {
    const l = lunesDeLaSemana(fecha);
    return Array.from({ length: 7 }, (_, i) => sumarDias(l, i)).flatMap((f) => {
      const c = f === fecha ? esperadoDelDia(f, null, horarioVigente(horarios.get(personaId) ?? [], f)) : celda(personaId, f);
      return "entrada" in c && c.entrada && c.salida
        ? [{ fecha: f, entrada: hhmm(c.entrada), salida: hhmm(c.salida), refrigerioMin: refrigerioDe(personaId, f) }]
        : [];
    });
  };

  function abrir(personaId: string, fecha: string) {
    // La ventana parte de lo guardado: abrirla sobre un cambio pendiente mostraría una hora y dejaría otra.
    if (sinGuardar.some((x) => x.personaId === personaId && x.fecha === fecha)) { setUrgente("Ese día tiene un cambio sin guardar: guárdalo o descártalo antes de abrirlo."); return; }
    const c = celda(personaId, fecha);
    const trabaja = c.tipo === "turno" || c.tipo === "default";
    const propuesto = trabaja ? null : turnoHabitual(suSemana(personaId, fecha), fecha);
    setEdit({ personaId, fecha });
    setAlcance("dia");
    setConfirmaFeriado(false);
    setHoraMal(null);
    setEntrada(trabaja ? c.entrada : propuesto?.entrada ?? "");
    setSalida(trabaja ? c.salida ?? "" : propuesto?.salida ?? "");
    setAlmuerza(trabaja || typeof almuerzos?.get(`${personaId}|${fecha}`)?.minutos === "number" ? refrigerioDe(personaId, fecha) > 0 : null);
    setAlmuerzo(almuerzos?.get(`${personaId}|${fecha}`)?.desde ?? "");
  }

  // ── El almuerzo (0647, 0649) ─────────────────────────────────────────────────
  // Si almuerza y a qué hora se eligen en el mismo editor del turno, de hoy en adelante. Cuánto dura no se elige: lo dice su
  // horario, y si ese día no lo lleva, lo que almuerza otros días (`minutosSiAlmuerza`).
  const celdaDelEdit = edit ? celda(edit.personaId, edit.fecha) : null;
  const semanaDelEdit = edit && (celdaDelEdit?.tipo === "libre" || celdaDelEdit?.tipo === "descanso") ? suSemana(edit.personaId, edit.fecha) : [];
  const almuerza = almuerzaElegido
    ?? (entrada && salida ? almuerzaConEseTurno(entrada, salida, semanaDelEdit) : null)
    ?? (edit !== null && refrigerioDe(edit.personaId, edit.fecha) > 0);
  const eligeAlmuerzo = edit !== null && almuerzos !== null && edit.fecha >= hoyLima();
  const planPrevio: PlanDeAlmuerzo = (edit && almuerzos?.get(`${edit.personaId}|${edit.fecha}`)) || SIN_PLAN;
  const horarioDelEdit = edit ? horarioVigente(horarios.get(edit.personaId) ?? [], edit.fecha) : null;
  const minutosDeAlmuerzo = eligeAlmuerzo && almuerza ? planPrevio.minutos || minutosSiAlmuerza(edit.fecha, horarioDelEdit) : 0;
  const planElegido = eligeAlmuerzo
    ? planParaGuardar({ almuerza, hora: almuerzo, minutos: minutosDeAlmuerzo, delHorario: refrigerioDelDia(edit.fecha, horarioDelEdit) })
    : planPrevio;
  const turnoEnEdicion: TramoDecimal | null = entrada ? { desde: horaADecimal(entrada), hasta: salida ? horaADecimal(salida) : HORA_FIN } : null;
  const problemaAlmuerzo = minutosDeAlmuerzo > 0 && almuerzo && turnoEnEdicion ? problemaDelAlmuerzo(almuerzo, minutosDeAlmuerzo, turnoEnEdicion) : null;
  const guardarAlmuerzo = async (personaId: string, fecha: string, plan: PlanDeAlmuerzo) =>
    plan.desde === planPrevio.desde && plan.minutos === planPrevio.minutos
      ? null
      : (await supabase.rpc("fn_set_almuerzo_del_dia", { p_persona_id: personaId, p_fecha: fecha, p_desde: plan.desde, p_minutos: plan.minutos })).error;

  // Al abrir el modal de una persona, trae su ciclo vigente (últimos 28 días
  // de jornadas reales) para poder avisar si ya está cerca de las 48h antes de
  // guardarle otro turno. Es el estado ACTUAL de hoy, no una proyección de "si
  // guardo esto, cuánto sumaría" — cicloVigente ya es una copia de lectura de
  // fn_planilla_calcular_nucleo y simular un total futuro sobre esa copia
  // arriesgaría desincronizarse del cálculo real (mismo riesgo que ya
  // documentó CLAUDE.md para otras reglas duplicadas).
  useEffect(() => {
    if (!edit) return;
    let vivo = true;
    void (async () => {
      setCicloEdit(null);
      const hoy = hoyLima();
      const desde = sumarDias(hoy, -28);
      const { data, error } = await supabase.from("jornadas")
        .select("fecha, horas_trabajadas")
        .eq("persona_id", edit.personaId).gte("fecha", desde).lte("fecha", hoy);
      if (error || !vivo) return;
      const dias: DiaTrabajado[] = ((data as { fecha: string; horas_trabajadas: number | null }[]) ?? [])
        .map((j) => ({ fecha: j.fecha, horas: j.horas_trabajadas ?? 0 }));
      if (vivo) setCicloEdit(cicloVigente(dias, hoy));
    })();
    return () => { vivo = false; };
  }, [edit, supabase]);

  async function ejecutar(fn: () => PromiseLike<{ error: { message: string } | null }>) {
    setGuardando(true);
    const { error } = await fn();
    setGuardando(false);
    if (error) { avisar("error", mensajeDeError(error)); return; }
    setEdit(null);
    await trasGuardar();
  }

  /** Lo que comparten los tres campos de hora. `onBlur`: a veces el navegador no avisa al completarse la hora (hora-de-marca.ts). */
  const campoDeHora = (campo: CampoDeHora, value: string, poner: (hora: string) => void) => ({
    type: "time", value,
    error: horaMal?.campo === campo ? horaMal.texto : undefined,
    ref: (el: HTMLInputElement | null) => { camposDeHora.current[campo] = el; },
    onChange: (e: { target: HTMLInputElement }) => { poner(e.target.value); setHoraMal(null); },
    onBlur: (e: { target: HTMLInputElement }) => poner(e.target.value),
  });
  /** ¿Se puede guardar con estas horas? Si no, lo dice en el campo que falta y lleva ahí. */
  const horasListas = () => {
    const leer = (campo: CampoDeHora, valor: string) => ({ valor, aMedias: camposDeHora.current[campo]?.validity.badInput ?? false });
    const mal = problemaDeHoras({ entrada: leer("entrada", entrada), salida: leer("salida", salida), almuerzo: leer("almuerzo", almuerzo) });
    setHoraMal(mal);
    if (mal) camposDeHora.current[mal.campo]?.focus();
    return mal === null;
  };
  const guardarTurno = () => {
    if (!edit || !horasListas()) return;
    if (pruebaDeLaPersona(edit.personaId, edit.fecha) && !confirmaFeriado) { avisar("error", "Confirma que está de acuerdo en que trabaje el feriado, o dale descanso."); return; }
    if (problemaAlmuerzo) { avisar("error", problemaAlmuerzo); return; }
    const { personaId, fecha } = edit;
    const c = celda(personaId, fecha);
    // Si solo cambió la HORA del almuerzo, no se escribe un turno puntual: dejaría ese día pisando al horario base sin que nadie lo
    // pidiera. Si cambió SI almuerza, sí: sus horas de ese día ya no son las del horario, y sin turno puntual la base seguiría
    // restando el refrigerio y diría «1 h de tiempo adicional» a quien hizo exactamente su turno (0649).
    const soloLaHora = planElegido.minutos === planPrevio.minutos && planElegido.desde !== planPrevio.desde;
    const mismoTurno = (c.tipo === "turno" || c.tipo === "default") && hhmm(c.entrada) === hhmm(entrada) && (c.salida ? hhmm(c.salida) : "") === (salida ? hhmm(salida) : "");
    return ejecutar(async () => {
      if (!(soloLaHora && mismoTurno)) {
        const r = await supabase.rpc("fn_set_turno", { p_persona_id: personaId, p_fecha: fecha, p_hora_entrada: entrada, p_hora_salida: salida || null });
        if (r.error) return r;
      }
      return { error: await guardarAlmuerzo(personaId, fecha, planElegido) };
    });
  };
  const marcarDescanso = () => edit && ejecutar(() => supabase.rpc("fn_set_descanso", { p_persona_id: edit.personaId, p_fecha: edit.fecha }));
  // Quitar devuelve el día a su horario base, y con él, si almuerza o no.
  const quitar = () => edit && ejecutar(async () => {
    const r = await supabase.rpc("fn_quitar_turno", { p_persona_id: edit.personaId, p_fecha: edit.fecha });
    if (r.error || !eligeAlmuerzo || planPrevio.minutos === null) return r;
    return { error: await guardarAlmuerzo(edit.personaId, edit.fecha, SIN_PLAN) };
  });

  if (rol !== null && !puedeVer) {
    return (
      <div className="flex flex-1 flex-col">
        <main className="flex flex-1 items-center justify-center p-6"><p className="max-w-md text-center text-taupe">No tienes permiso para ver los turnos.</p></main>
      </div>
    );
  }

  // ── Lo que se arma ANTES de publicar la semana ───────────────────────────────
  // «Sugerir la semana», la propuesta a la vista y el borrador guardado. Lo dibujan la Integrada y Semana: una líder
  // que trabaja en Semana tiene que ver el borrador que DO le dejó, porque publicarlo escribe encima de lo que ella
  // cambie esos días (fn_publicar_semana, 0586: on conflict … do update).
  function planDeLaSemana(): ReactNode {
    return (
      <>
        {propuestaVigente && filasDeLaPropuesta && (
          <PropuestaDeLaSemana
            propuesta={propuestaVigente.prop}
            semana={`del ${etiquetaDia(dias[0]).num} al ${etiquetaDia(dias[6]).num}`}
            cambios={filasDeLaPropuesta.filas.length}
            publicando={publicandoSemana}
            notas={[...propuestaVigente.notas, ...(filasDeLaPropuesta.suyoFuera ? [filasDeLaPropuesta.suyoFuera] : [])]}
            porAprobar={propuestaVigente.porAprobar}
            onPublicar={() => void publicarLaSemana()}
            onDescartar={() => setPropuesta(null)}
            onGuardarBorrador={hayBorradores ? () => void guardarPropuestaComoBorrador() : undefined}
            guardando={guardandoBorrador}
            hayBorrador={Boolean(borradorVigente)}
          />
        )}
        {borradorVigente && semanaBorrador && (
          <BorradorDeLaSemana
            key={`${borradorVigente.id}|${borradorVigente.actualizadoAt}`}
            semana={`del ${etiquetaDia(dias[0]).num} al ${etiquetaDia(dias[6]).num}`}
            guardado={`${borradorVigente.actualizadoPor ? `por ${nombreLargo(borradorVigente.actualizadoPor)}, ` : ""}el ${etiquetaDia(fechaLima(borradorVigente.actualizadoAt)).num} a las ${horaLima(borradorVigente.actualizadoAt)}${borradorVigente.origen === "sugerido" ? ", desde «Sugerir la semana»" : ""}`}
            filas={filasComparativa}
            notas={notasBorrador}
            porPublicar={filasBorradorFuturas.length}
            yaLlegaron={(publicacionBorrador?.filas.length ?? 0) - filasBorradorFuturas.length}
            noVa={publicacionBorrador?.suyoFuera ?? null}
            viendo={verBorrador && !propuestaVigente}
            publicando={publicandoBorrador}
            guardando={guardandoBorrador}
            onVer={() => siNadaPendiente(() => setVerBorrador((v) => !v))}
            onPublicar={() => siNadaPendiente(() => void publicarElBorrador())}
            onDescartar={() => void descartarElBorrador()}
            onGuardarNotas={(notas) => void guardarBorrador(semanaBorrador, borradorVigente.origen, notas).then((ok) => { if (ok) avisar("ok", "Se guardaron las notas del borrador."); })}
          />
        )}
      </>
    );
  }

  // ── El detalle de UN día ─────────────────────────────────────────────────────
  // Lo que va debajo de las barras de un día: la repetición, si ya cerró. Hasta el 2026-12-26 iban también tres tarjetas —Mañana,
  // Tarde, Líderes— que contaban por su lado: decían «completo» en un día en que el mapa, arriba, marcaba «Falta 1» y «Sin líder».
  function detalleDelDia(iso: string): ReactNode {
    return (
      <>
        {/* LA REPETICIÓN de un día que ya cerró (2026-11-03): lo marcado de verdad, hora por hora, contra la
            venta. Solo con lo marcado leído; un día que todavía no termina no se repite. */}
        {iso < hoyLima() && reales && (() => {
          const medianocheIso = rangoDelDiaLima(iso).inicio;
          // Quién estuvo y dónde lo arma personasDelDiaCerrado (lib/admin/repeticion.ts): la misma respuesta que da
          // la tendencia «Gente en piso frente a la venta» de Inicio.
          const personasRep = personasDelDiaCerrado({
            personas: personas.map((p) => ({
              id: p.id,
              nombre: `${p.nombres.split(" ")[0]}${p.apellidos ? ` ${p.apellidos[0]}.` : ""}`,
              cuenta: esOperativa(p), lider: esEncargada(p),
            })),
            medianocheIso,
            ahora: new Date(),
            planDe: (id) => {
              const c = celda(id, iso);
              return c.tipo === "turno" || c.tipo === "default" ? planDelDia({ trabaja: true, entrada: c.entrada, salida: c.salida }) : null;
            },
            puestoDe: (id) => puestoDe(id, iso),
            cambiosDe: (id) => reales.cambios.get(`${id}|${iso}`) ?? [],
            marcajesDe: (id) => reales.marcajes.get(`${id}|${iso}`) ?? [],
          });
          if (personasRep.length === 0) return null;
          const delDia = compras?.get(iso);
          return (
            <RepeticionDelDia
              key={iso}
              personas={personasRep}
              medianocheIso={medianocheIso}
              esTienda={tipoSedeSel === "tienda"}
              comprasFallo={tipoSedeSel === "tienda" && compras === null}
              comprasDe={tipoSedeSel === "tienda" && compras !== null ? (h) => delDia?.get(h) ?? 0 : null}
              parametros={coberturaVenta}
              ventana={ventanaSede.get(diaSemana(iso))}
            />
          );
        })()}

      </>
    );
  }

  const semanaFutura = lunes > hoyLima();
  /** En la semana en curso, lleva a la próxima; ya en una que no empieza, arma la propuesta. */
  const armarLaSemana = () => siNadaPendiente(() => {
    setPersonaElegida(null);
    setDiaElegido(null);
    if (semanaFutura) { verLaSemana("persona"); void sugerirLaSemana(); } // los cambios se ven persona por persona
    else setLunes(sumarDias(lunesDeLaSemana(hoyLima()), 7));
  });
  const irASemana = (l: string) => siNadaPendiente(() => { setHoraElegida(null); setDiaElegido(null); setAtender(null); setConfirmarCopiar(false); setLunes(l); });
  const flechasDeSemana = (
    <div className="flex items-center justify-between gap-1">
      <BotonIcono etiqueta="Semana anterior" icono={<ChevronLeft aria-hidden />} disabled={cargando} onClick={() => irASemana(sumarDias(lunes, -7))} />
      <button type="button" title="Volver a esta semana" disabled={cargando} onClick={() => irASemana(lunesDeLaSemana(hoyLima()))} className="min-w-32 rounded-control py-1 text-center text-sm font-semibold tabular-nums enabled:hover:bg-hueso">
        {rangoDeSemana(lunes)}
      </button>
      <BotonIcono etiqueta="Semana siguiente" icono={<ChevronRight aria-hidden />} disabled={cargando} onClick={() => irASemana(sumarDias(lunes, 7))} />
    </div>
  );

  // En la computadora va pegado a lo que cambia, junto a los filtros; en el teléfono, arriba y a todo el ancho.
  const conmutador = (
    <Conmutador etiqueta="Cómo ver la semana" valor={modoVista} alCambiar={(v) => { verLaSemana(v); setDiaElegido(null); setAtender(null); }} className="w-full sm:w-auto"
      opciones={[{ valor: "hora", texto: "Por hora", icono: <Clock aria-hidden /> }, { valor: "persona", texto: "Por persona", icono: <UserRound aria-hidden /> }]} />
  );
  const elegirSede = (id: string) => siNadaPendiente(() => { setSedeSel(id); setPersonaElegida(null); setHoraElegida(null); setTipoElegido(null); });

  const botonDeSumar = <SumarOcultas quienes={textoDeQuienesSeSuman(porSumar)} sumando={sumando}
    // Al dejar de sumar, sus filas se van: un cambio sin guardar en una de ellas desaparecería sin decirlo.
    alCambiar={(v) => (v ? setQuiereSumar(true) : siNadaPendiente(() => setQuiereSumar(false)))} />;

  // ── La semana ────────────────────────────────────────────────────────────────
  // Se cuenta una vez (cuentaDeLaSemana) y de ahí leen el mapa, el panel, el día abierto, la tabla y el teléfono.
  function laSemana(): ReactNode {
    if (personas.length === 0) {
      if (gente.length === 0) return <SinDatos texto="Todavía no hay nadie asignado a esta sede." pista="Se asigna en Equipo, en la ficha de cada quien." />;
      return (
        <div className="space-y-6">
          {celular && flechasDeSemana}
          <SinDatos texto="Nadie del equipo tiene contrato para esta semana." pista="Sus contratos terminan antes o todavía no empiezan. Quién sigue se decide en Contratos." />
          {botonDeSumar}
        </div>
      );
    }
    const { porDia, horas, celdas } = cuentaDeLaSemana();
    const contar = (iso: string, delDia: TurnoConNombre[]) =>
      horas.map((h) => celdaConNombres({ turnos: delDia, hora: h, metaEn: metaHoraDe(iso), metaLideres: lideresDelDia(rangosDe(iso)) }));
    const vista: DiaVista[] = porDia.map(({ iso, turnos: delDia }, i) => {
      const { abr, num } = etiquetaDia(iso);
      return { iso, abr, largo: DIAS_LARGOS[diaSemana(iso)], num: num.split(" ")[0], hoy: iso === ahora.iso, celdas: celdas[i], turnos: delDia };
    });
    const iAbierto = diaAbierto ? dias.indexOf(diaAbierto) : -1;
    // Con un día abierto se cuenta lo que pasó de verdad hasta ahora y el plan después (decisión de Felipe, 2026-11-03);
    // la semana sigue con el plan solo. Con una propuesta o un borrador a la vista, manda lo que se está mirando.
    if (iAbierto >= 0 && !capa) {
      const conLoReal = turnosConNombreDe(vista[iAbierto].iso, true);
      vista[iAbierto] = { ...vista[iAbierto], turnos: conLoReal, celdas: contar(vista[iAbierto].iso, conLoReal) };
    }
    const filas = filasDeLaSemana();
    const eje = ejeDe(horas);
    const corto = (id: string) => { const p = nombrePersona(id); return p ? nombreCorto(p) : ""; };
    const horasDelDia = (t: TurnoConNombre, iso: string) => horasTexto(Math.max(0, t.salida - t.entrada - refrigerioQueQueda(t.id, iso) / 60));
    const tocarPersona = (id: string) => { setPersonaElegida(id); window.scrollTo({ top: 0, behavior: prefiereQuieto() ? "auto" : "smooth" }); };

    const elegida = personaElegida ? filas.find((f) => f.id === personaElegida) : undefined;
    if (elegida) {
      return (
        <SemanaPersona
          id={elegida.id} nombre={elegida.nombre} lider={elegida.lider} seSuma={elegida.seSuma} horas={elegida.horas} eje={eje}
          contrato={fraseDeFechas(ventanas.get(elegida.id), hoyLima())}
          alDecidir={ventanas.get(elegida.id)?.puede_decidir ? () => setQuedaEdit(elegida.id) : undefined}
          alVolver={() => setPersonaElegida(null)}
          alTocarDia={puedeVer ? (iso) => abrir(elegida.id, iso) : undefined}
          dias={vista.map((d, i) => {
            const t = d.turnos.find((x) => x.id === elegida.id);
            return { iso: d.iso, abr: d.abr, num: d.num, hoy: d.hoy, siempre: elegida.casillas[i].siempre, fuera: fueraEl(elegida.id, d.iso), turno: t ? { entrada: t.entrada, salida: t.salida, almuerzo: t.almuerzo ?? null, almuerza: Boolean(t.almuerza), almacen: t.almacen ?? [], horas: horasDelDia(t, d.iso) } : null };
          })}
        />
      );
    }

    const pide = porAtender(vista, ahora);
    const guardada = horaElegida ? { dia: dias.indexOf(horaElegida.iso), hora: horas.indexOf(horaElegida.desde) } : null;
    const sirve = guardada && guardada.dia >= 0 && guardada.hora >= 0;
    const lugar = sirve ? guardada : iAbierto >= 0
      ? { dia: iAbierto, hora: Math.max(0, vista[iAbierto].celdas.findIndex((c) => !c.fuera)) }
      : lugarInicial(vista, ahora);
    const elegir = (l: Lugar) => { setHoraElegida({ iso: dias[l.dia], desde: horas[l.hora] }); if (diaAbierto) setDiaElegido(dias[l.dia]); };
    // El filtro por turno: en un día abierto mira ese día; por persona, toda la semana. Solo esconde gente de las listas: los números de
    // cobertura salen de `celdas`, que siguen contando a todo el equipo.
    const semanaDe = (id: string) => vista.map((d) => d.turnos.find((t) => t.id === id) ?? null);
    const filtroDeTurnos = (equipo: readonly TurnosDe[]) => <FiltroDeTurnos elegido={tipoElegido} cuantas={cuantasHacen(equipo)} alElegir={setTipoElegido} />;
    // A quien se le está cambiando el turno no se la esconde: con «Mañana» elegido, pasarla a la tarde la haría desaparecer.
    const filasVisibles = filas.filter((f) => haceTurno(semanaDe(f.id), tipoElegido) || sinGuardar.some((c) => c.personaId === f.id));
    const barrasDe = (d: DiaVista): BarraDelDia[] => d.turnos.filter((t) => haceTurno([t], tipoElegido))
      .sort((a, b) => a.entrada - b.entrada || a.salida - b.salida || a.nombre.localeCompare(b.nombre, "es"))
      .map((t) => ({
        id: t.id, nombre: t.nombre, lider: t.lider, aparte: t.aparte, entrada: t.entrada, salida: t.salida, almuerzo: t.almuerzo ?? null, almuerza: Boolean(t.almuerza), seSuma: t.seSuma, almacen: t.almacen ?? [],
        marcado: d.iso <= ahora.iso ? marcadoDe(t.id, d.iso, { desde: t.entrada, hasta: t.salida }) : [],
        horas: horasDelDia(t, d.iso),
      }));
    const descansanEl = (d: DiaVista) => personas.filter((p) => fueraEl(p.id, d.iso) === null && !d.turnos.some((t) => t.id === p.id)).map((p) => ({ id: p.id, nombre: corto(p.id) }));
    // Quien no viene no hace ningún turno: con un filtro puesto, tampoco sale debajo de las barras.
    const libresEl = (d: DiaVista) => (tipoElegido === null ? descansanEl(d) : []);
    const nadieHace = (cuando: string) => tipoElegido && <p className="py-4 text-sm text-taupe">Nadie hace «{NOMBRE_DEL_TURNO[tipoElegido]}» {cuando}.</p>;

    const nPedidos = avisosPorSede[sedeSel] ?? 0;
    // Quien necesita horario y no tiene uno en toda la semana: no hay contra qué medirle el día, y en el mapa no está.
    const tieneDias = (h: Horario | null) => h !== null && (h.horario_por_dia ? Object.keys(h.horario_por_dia) : h.dias_laborables ?? []).length > 0;
    const sinHorario = personas.filter((p) => leCorrespondeHorario(p.tipoVinculo, p.personal_direccion)
      && !dias.some((d) => fueraEl(p.id, d) === null && tieneDias(horarioVigente(horarios.get(p.id) ?? [], d)))).length;
    const cambio = cambioDelEquipo(equipo.map((p) => p.id), ventanas, lunes);
    const sinDecidir = porDecidir(equipo.map((p) => p.id), ventanas);
    const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);
    const encima = turnosEncima(vista.flatMap((d) => d.turnos.map((t) => ({ personaId: t.id, fecha: d.iso, turno: { entrada: Math.round(t.entrada * 60), salida: Math.round(t.salida * 60) } }))), limites ?? new Map(), hoyIso);
    const porLimpiar = nEspejos > 0 ? `, ${nEspejos} por limpiar` : "";
    // Por importancia: de aquí sale también «Lo primero». En el teléfono las dos de cobertura ya las dice VistaTelefono.
    const avisos: Pendiente<NonNullable<typeof atender> | "pedidos" | "sin">[] = [
      ...(celular ? [] : [
        { clave: "falta" as const, n: pide.falta.length, tono: "rojo" as const, texto: `Falta gente en ${pide.falta.length} ${plural(pide.falta.length, "hora", "horas")} de la semana`,
          cifra: String(pide.falta.length), nombre: `${plural(pide.falta.length, "hora", "horas")} con falta de gente` },
        { clave: "lider" as const, n: pide.sinLider.length, tono: "ambar" as const, texto: `${pide.sinLider.length} ${plural(pide.sinLider.length, "hora", "horas")} sin líder`,
          cifra: String(pide.sinLider.length), nombre: `${plural(pide.sinLider.length, "hora", "horas")} sin líder` },
      ]),
      { clave: "limites", n: encima.length, tono: "ambar", texto: `${encima.length} ${plural(encima.length, "turno", "turnos")} encima de un límite`,
        cifra: String(encima.length), nombre: `${plural(encima.length, "turno", "turnos")} encima de un límite` },
      { clave: "equipo", n: cambio.entran.length + cambio.salen.length, tono: cambio.despues < cambio.antes ? "ambar" : "pizarra", texto: textoDelCambio(cambio) || "El equipo no cambia", ...cambioPartido(cambio) },
      { clave: "decidir", n: sinDecidir.length, tono: "ambar", texto: `${sinDecidir.length} ${plural(sinDecidir.length, "contrato", "contratos")} por decidir`,
        cifra: String(sinDecidir.length), nombre: `${plural(sinDecidir.length, "contrato", "contratos")} por decidir` },
      { clave: "pedidos", n: nPedidos, tono: "pizarra", texto: `${nPedidos} por responder`, cifra: String(nPedidos), nombre: "por responder" },
      { clave: "sin", n: sinHorario, tono: "ambar", texto: `${sinHorario} sin horario`, cifra: String(sinHorario), nombre: "sin horario" },
      { clave: "base", n: nBase ?? 0, tono: "ambar", texto: `${nBase} ${plural(nBase ?? 0, "distinto", "distintos")} a su horario base${porLimpiar}`,
        cifra: String(nBase ?? 0), nombre: `${plural(nBase ?? 0, "distinto", "distintos")} a su horario base${porLimpiar}` },
      { clave: "tope", n: nTope ?? 0, tono: topeGrave ? "rojo" : "ambar", texto: `${nTope} cerca de las 48 h`, cifra: String(nTope ?? 0), nombre: "cerca de las 48 h" },
    ];
    const tocarAviso = (clave: (typeof avisos)[number]["clave"]) => {
      if (clave === "pedidos") return siNadaPendiente(() => router.push(RUTA_HORARIOS.disponibilidad));
      if (clave === "sin") return siNadaPendiente(() => router.push(RUTA_HORARIOS.base));
      const nueva = atender === clave ? null : clave;
      setAtender(nueva);
      const primera = nueva === "falta" ? pide.falta[0] : nueva === "lider" ? pide.sinLider[0] : undefined;
      if (primera) { verLaSemana("hora"); setDiaElegido(null); setHoraElegida({ iso: dias[primera.dia], desde: horas[primera.hora] }); }
    };
    const pendientes = celular
      ? <ParaAtender items={avisos} activa={atender} alTocar={(clave) => tocarAviso(clave as (typeof avisos)[number]["clave"])} />
      : <PendientesDeLaSemana items={avisos} activa={atender} alTocar={tocarAviso} />;

    const enDetalle = (id: string) => {
      const p = equipo.find((x) => x.id === id)!, v = ventanas.get(id);
      return { id, nombre: `${p.nombres} ${p.apellidos}`.trim(), frase: fraseDeFechas(v, hoyLima()), alDecidir: v?.puede_decidir ? () => setQuedaEdit(id) : undefined };
    };
    const detalleDelEquipo = atender === "equipo" ? (
      <CambioDelEquipoDetalle conContratos={esAdmin} grupos={[
        { titulo: "Entran", filas: cambio.entran.map((x) => enDetalle(x.id)) },
        { titulo: "Salen", filas: cambio.salen.map((x) => enDetalle(x.id)) },
      ]} />
    ) : atender === "decidir" ? (
      <CambioDelEquipoDetalle conContratos={esAdmin} grupos={[{ titulo: "Falta decidir si siguen", filas: sinDecidir.map(enDetalle) }]} />
    ) : atender === "limites" && encima.length > 0 ? (
      <LimitesDeLaSemana filas={encima.map((x) => ({
        clave: `${x.personaId}|${x.fecha}`, nombre: corto(x.personaId), limite: x.limite,
        cuando: `${etiquetaDia(x.fecha).abr} ${etiquetaDia(x.fecha).num}, de ${hhmm(aHHMM(x.turno.entrada / 60))} a ${hhmm(aHHMM(x.turno.salida / 60))}`,
        alAbrir: puedeVer ? () => abrir(x.personaId, x.fecha) : undefined,
      }))} />
    ) : null;

    if (horas.length === 0 || lugar === null) {
      return (
        <div className="space-y-6">
          {celular && flechasDeSemana}
          {planDeLaSemana()}
          {pendientes}
          {detalleDelEquipo}
          <SinDatos texto="Nadie tiene turno esta semana." pista={undefined} />
          {!celular && tablaDeTurnos(vista, filas, tocarPersona)}
        </div>
      );
    }

    if (celular) {
      return (
        <div className="space-y-3.5">
          {planDeLaSemana()}
          {botonDeSumar}
          <VistaTelefono
            modo={modoVista} dias={vista} horas={horas} ahora={ahora} elegida={lugar} alElegir={elegir} faltas={pide.falta} navegacion={flechasDeSemana}
            filtro={filtroDeTurnos(modoVista === "persona" ? filas.map((f) => semanaDe(f.id)) : vista[lugar.dia].turnos.map((t) => [t]))} tipo={tipoElegido} vacio={nadieHace(modoVista === "persona" ? "esta semana" : "este día")}
            barras={barrasDe(vista[lugar.dia])} descansan={libresEl(vista[lugar.dia])} alTocarPersona={tocarPersona}
            equipo={filasVisibles.map((f) => ({ id: f.id, nombre: corto(f.id), horas: horasTexto(f.horas.horas), pasa48: f.horas.pasa48, turnos: semanaDe(f.id), fechas: f.fechas, seSuma: f.seSuma, fuera: f.casillas.map((c) => c.tipo === "fuera"), distintos: f.casillas.map((c) => Boolean(c.siempre)), almuerza: f.casillas.map((c) => c.tipo === "turno" && Boolean(c.almuerza)), porDia: f.casillas.map((c) => (c.tipo === "turno" && c.seSuma) || null) }))}
          />
          {modoVista === "hora" && detalleDelDia(vista[lugar.dia].iso)}
          {Boolean(encima.length || nBase || nTope || textoDelCambio(cambio) || sinDecidir.length) && pendientes}
          {detalleDelEquipo}
        </div>
      );
    }

    const diaDelPanel = vista[lugar.dia], celdaDelPanel = diaDelPanel.celdas[lugar.hora];
    return (
      <div className="space-y-4">
        {planDeLaSemana()}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          {pendientes}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {modoVista === "hora" ? <LeyendaDeHoras conColores={iAbierto >= 0} /> : filtroDeTurnos(filas.map((f) => semanaDe(f.id)))}
            {botonDeSumar}
            {conmutador}
          </div>
        </div>
        {detalleDelEquipo}
        {modoVista === "persona" ? (filasVisibles.length > 0 ? tablaDeTurnos(vista, filasVisibles, tocarPersona) : nadieHace("esta semana")) : (<>
          <div className="flex flex-wrap items-start gap-6">
            <div className="min-w-0 flex-[999_1_34rem]">
              <MapaSemana
                dias={vista} horas={horas} ahora={ahora} elegida={lugar} alElegir={elegir}
                enfocadas={atender === "falta" ? pide.falta : atender === "lider" ? pide.sinLider : null}
                diaAbierto={iAbierto >= 0 ? iAbierto : null}
                alTocarDia={(i) => { if (i === iAbierto) { setDiaElegido(null); return; } setAtender(null); setDiaElegido(dias[i]); const h = vista[i].celdas[lugar.hora]?.fuera ? vista[i].celdas.findIndex((c) => !c.fuera) : lugar.hora; if (h >= 0) setHoraElegida({ iso: dias[i], desde: horas[h] }); }}
                alVolver={() => setDiaElegido(null)}
              >
                {iAbierto >= 0 && vista[iAbierto].turnos.length === 0 && <p className="py-4 text-sm text-taupe">{sedeSinTurnosEn(dias[iAbierto])?.texto ?? "Nadie tiene turno este día"}</p>}
                {iAbierto >= 0 && vista[iAbierto].turnos.length > 0 && <div className="mt-2">{filtroDeTurnos(vista[iAbierto].turnos.map((t) => [t]))}</div>}
                {iAbierto >= 0 && (
                  <BarrasDelDia
                    dia={vista[iAbierto]} eje={eje} ahora={ahora} elegida={lugar.dia === iAbierto ? lugar.hora : null}
                    alElegirHora={(hora) => elegir({ dia: iAbierto, hora })} barras={barrasDe(vista[iAbierto])}
                    alTocarPersona={tocarPersona} alTocarBarra={puedeVer ? (id) => abrir(id, dias[iAbierto]) : undefined}
                    descansan={libresEl(vista[iAbierto])}
                  />
                )}
                {iAbierto >= 0 && vista[iAbierto].turnos.length > 0 && barrasDe(vista[iAbierto]).length === 0 && nadieHace("este día")}
              </MapaSemana>
            </div>
            <TarjetaInfo como="aside" aria-live="polite" aria-label="Quiénes están a esa hora" className="sticky top-20 min-w-0 max-w-sm flex-[1_1_18rem]">
              <PanelHora
                dia={diaDelPanel} celda={celdaDelPanel} descansan={descansanEl(diaDelPanel)} alTocarPersona={tocarPersona}
                ahora={diaDelPanel.hoy && celdaDelPanel.desde <= ahora.hora && ahora.hora < celdaDelPanel.hasta}
              />
            </TarjetaInfo>
          </div>
          {diaAbierto && detalleDelDia(diaAbierto)}
        </>)}
      </div>
    );
  }

  // Qué casillas se cambian de a varias: las de días que todavía no llegan (lo que acepta fn_publicar_semana). A una líder la base no le
  // deja cambiarse a sí misma ni a alguien de administración: una sola de esas casillas haría fallar el guardado de todas.
  const seEdita = (personaId: string, iso: string) => {
    if (iso <= hoyIso || fueraEl(personaId, iso) !== null) return false;
    return esAdmin || !(personaId === yo?.id || puedeVerTodasLasSedes(nombrePersona(personaId)?.rol ?? null));
  };
  function cambiarVarios(pedidos: Pedido[]): string {
    if (guardandoCambios) return "Espera a que termine de guardar."; // lo que se sume ahora se soltaría al terminar
    const { pedidos: van, quedan } = sinPisarFeriados(pedidos, (f) => feriadosSemana.has(f), turnoActualMin);
    const cuantos = cambiar(van, turnoActualMin);
    setUrgente(null);
    // En una semana vacía la tabla sale en las dos vistas; con el primer turno, «Por hora» pasaría al mapa y se la llevaría.
    if (cuantos > 0 && modoVista === "hora") setModoVista("persona");
    const feriado = quedan.length > 0 ? `${quedan.map((f) => `${etiquetaDia(f).abr} ${etiquetaDia(f).num}`).join(" y ")} es feriado y se quedó igual: para ponerle turno, elígelo solo.` : "";
    // Cuántas cambiaron lo dice la línea de «sin guardar», justo debajo: aquí va solo lo que no se ve.
    return feriado || (cuantos === 0 ? "Ya estaba así." : "");
  }
  /** A quien su horario le da almuerzo ese día, el suyo; si no, lo que almuerza otros días. La misma cuenta que al abrir un día. */
  const corregirAlmuerzo = ({ almuerza, casillas }: NonNullable<Aviso["almuerzo"]>) =>
    almorzar(casillas.map((c) => ({ ...c, minutos: almuerza ? minutosSiAlmuerza(c.fecha, horarioVigente(horarios.get(c.personaId) ?? [], c.fecha)) : 0 })));
  // Todo o nada (0655): si a una persona o un día no se puede, no se guarda ninguno y lo pendiente sigue en la pantalla.
  async function guardarCambios() {
    const dias = sinGuardar.length, quienes = new Set(sinGuardar.map((c) => c.personaId)).size;
    const { alcance: hasta, desde, hasta: ultimo } = alcanceDeCambios, gente = quienes === 1 ? "una persona" : `${quienes} personas`;
    setGuardandoCambios(true);
    setUrgente(null);
    const { error } = await supabase.rpc("fn_cambios_de_semana_guardar", { p_sede_id: sedeSel, p_lunes: lunes, p_cambios: filasDeCambios(sinGuardar) as unknown as Json, ...alcanceDeCambios.paraGuardar });
    if (error) { setGuardandoCambios(false); setUrgente(`No se guardó nada. ${mensajeDeError(error, "guardar los cambios")}`); return; }
    // Primero se lee lo guardado y después se suelta lo pendiente: al revés, la tabla mostraría un instante los turnos de antes.
    await trasGuardar();
    olvidar();
    setGuardandoCambios(false);
    avisar("ok", hasta === "fijo" ? `Listo: horario fijo de ${gente} desde el ${diaMes(desde)}.`
      : hasta === "fechas" ? `Listo: ${gente}, entre el ${diaMes(desde)} y el ${diaMes(ultimo)}.`
      : `Listo: ${dias === 1 ? "un día" : `${dias} días`} de ${gente}.`);
  }
  /** Lo que está por guardar. Va en la franja de la tabla y, en las otras vistas, en la suya. */
  function cambiosPendientes(): ReactNode {
    if (sinGuardar.length === 0) return seDeshace ? <p role="status" className="text-sm text-taupe">Nada por guardar. <Boton variante="enlace" onClick={deshacer}>Deshacer</Boton></p> : null;
    const corto = (id: string) => { const p = nombrePersona(id); return p ? nombreCorto(p) : ""; };
    const dia = (f: string) => { const { abr, num } = etiquetaDia(f); return `${abr.toLowerCase()} ${num.split(" ")[0]}`; };
    const horasDe = new Map(filasDeLaSemana().map((f) => [f.id, f.horas.horas]));
    return (
      <CambiosSinGuardar
        cuantos={sinGuardar.length} personas={new Set(sinGuardar.map((c) => c.personaId)).size}
        guardando={guardandoCambios} alGuardar={() => void guardarCambios()} alDeshacer={deshacer} alDescartar={() => { setUrgente(null); descartar(); }} urgente={urgente}
        alcance={alcanceDeCambios} manana={sumarDias(hoyIso, 1)} alCorregirAlmuerzo={corregirAlmuerzo}
        porConfirmar={sinGuardar.filter((c) => c.turno && pruebaDeLaPersona(c.personaId, c.fecha)).map((c) => `${corto(c.personaId)}, ${dia(c.fecha)}`)}
        avisos={avisosDeLosCambios({
          cambios: sinGuardar, fechas: dias, tiene: turnoActualMin, horas: (id) => horasDe.get(id) ?? 0, refrigerio: refrigerioQueQueda,
          almuerza: (id, t) => almuerzaConEseTurno(aHHMM(t.entrada / 60), aHHMM(t.salida / 60), dias.flatMap((f) => {
            const c = celda(id, f);
            return "entrada" in c && c.salida ? [{ fecha: f, entrada: hhmm(c.entrada), salida: hhmm(c.salida), refrigerioMin: refrigerioDe(id, f) }] : [];
          })),
          // A quien ese día cobra por honorarios no se le cuenta falta: el aviso del feriado sería falso.
          faltaSiNoViene: (id, f) => feriadosSemana.has(f) && seSumaEl(nombrePersona(id)?.vinculo ?? null, ventanas.get(id), f) !== "honorarios", enBorrador: (id) => Boolean(semanaBorrador?.[id]), nombre: corto, dia,
          limite: (id, f, t) => (limites ? choqueCon(limites, id, f, t) : null),
        })}
      />
    );
  }

  function tablaDeTurnos(vista: DiaVista[], filas: FilaSemana[], tocarPersona: (id: string) => void): ReactNode {
    // Con una propuesta o un borrador a la vista se mira y se publica eso: las casillas abren su ventana, como antes.
    const distintos = filas.reduce((n, f) => n + f.casillas.filter((c) => c.siempre).length, 0);
    const seEditan = puedeVer && !capa && dias.some((d) => d > hoyIso);
    const nota = distintos > 0 && (
      <p className="mt-3 text-[13px] text-taupe"><MuestraDeDistinto />{distintos === 1 ? "Un día no sigue" : `${distintos} días no siguen`} su horario de siempre.{seEditan && " Elige uno y abajo dice cuál es."}</p>
    );
    if (seEditan) {
      return (<>
        <EditorSemana
          key={`${sedeSel}|${lunes}`} dias={vista} filas={filas} tipo={tipoElegido} alTocarPersona={tocarPersona} alAbrir={abrir} seEdita={seEdita}
          usados={turnosMasUsados(personas.flatMap((p) => dias.map((d) => turnoActualMin(p.id, d))))} queda={(id, f) => { const c = pendientes.get(claveDe(id, f)); return c ? c.turno : turnoActualMin(id, f); }}
          alCambiar={cambiarVarios} alDeshacer={() => { if (!guardandoCambios) deshacer(); }} pie={cambiosPendientes()}
        />
        {nota}
      </>);
    }
    return (
      <section aria-label="Turnos de la semana, por persona">
        <TablaSemana dias={vista} filas={filas} tipo={tipoElegido} alTocarPersona={tocarPersona} alTocarCasilla={puedeVer ? abrir : undefined} />
        {nota}
      </section>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 p-4 sm:p-6">
        <CabeceraHorarios
          seccion="semana"
          porResponder={porResponder}
          alCambiarDeTiempo={puedeVer ? (pasar) => siNadaPendiente(() => { recordarSemana(lunes); pasar(); }) : undefined}
          descripcion="Quién trabaja y a qué hora, y si alcanza. Toca una hora, un día, una persona o un turno."
          ayuda={
            <AyudaPantalla
              titulo="Cómo se arma la semana"
              intro="Un turno puntual manda sobre el horario base ese día, y de él depende si se cuenta tardanza o falta."
              secciones={[
                { titulo: "Esta semana o Siempre", texto: "«Esta semana» son días con fecha. «Siempre» es el horario base de cada quien: lo que se repite todas las semanas si nadie pone otra cosa. En «Por persona», una esquina marca los días que no siguen lo de siempre; elige uno y abajo dice cuál es." },
                { titulo: "Los números", texto: "El número grande es cuántas personas hay en piso a esa hora. Debajo, cómo va contra las que se necesitan, que se deciden en «Metas»: «faltan 2», «justo» o «1 de más». Si alguien entra, sale o almuerza dentro de esa hora, se cuenta el rato con menos gente. En rojo pálido, una hora que ya pasó. La esquina negra: en algún momento no hay líder." },
                { titulo: "Cambiar varios días a la vez", texto: "En «Por persona», arrastra sobre las casillas, o suma sueltas con Ctrl (⌘ en Mac) y clic. Escribe la hora (14-20:45) o toca uno de los turnos de abajo, y guarda todo junto. También se copia y se pega, aquí o con Excel, y el cuadrito rojo de la esquina repite lo elegido hacia donde lo arrastres. La hora del almuerzo y el almacén están en «Abrir el día», o con doble clic." },
                { titulo: "Dejarlo fijo", texto: "Al guardar eliges: «Solo esta semana», «Fijo desde» una fecha, que cambia el horario base, o «Entre fechas», que es por un tiempo. Antes de guardar lees qué le queda a cada una y qué cambia en las otras semanas. Se guarda a todas o a ninguna." },
                { titulo: "Quién suma", texto: "Solo las áreas operativas de la sede. Otras áreas y quien está en preselección salen punteadas y no suman. Quien cobra por honorarios no sale: no tiene horario que cumplir." },
                { titulo: "Sumar honorarios y preselección", texto: "El botón de al lado de los filtros las muestra con su turno y las cuenta, para ver si alcanza con ellas. El recibo es de quien cobra por honorarios; el reloj de arena, de quien está en preselección. Al quitarlo, el mapa vuelve a contar solo al equipo." },
                { titulo: "Quién entra y quién sale", texto: "Sale de su contrato: quien pasa a planilla aparece desde ese día, y quien no continúa, hasta su último día. Bajo cada nombre dice hasta cuándo. Un día punteado es uno en que todavía no entra o ya no está." },
                { titulo: "Mañana, día largo o tarde", texto: `${QUE_ES_CADA_TURNO} Toca uno en «Por persona», o con un día abierto, para ver solo a quienes lo hacen; tócalo otra vez para verlas a todas. Cuánta gente hay en piso se sigue contando con todo el equipo.` },
                { titulo: "Almuerzo", texto: "El círculo con el tenedor, el mismo del terminal, marca los turnos que llevan almuerzo; si ya tiene hora, la dice. Se pone al editar un turno. En ese rato la persona deja de contar en piso; sin hora, cuenta todo su turno. Si sale antes de almorzar, apaga «Almuerza en su turno» y sus horas son las del turno completo." },
                { titulo: "Almacén", texto: "Se pone al editar un turno. Quien está en almacén no cuenta en piso. La línea azul al pie de una barra es lo que marcó en el terminal." },
                { titulo: "Sugerir la semana", texto: "Arma una propuesta con la venta de las últimas 4 semanas, la disponibilidad aprobada, las ausencias y la jornada de cada una. No publica nada hasta que lo decidas." },
                { titulo: "Un día que ya pasó", texto: "Se puede repetir hora por hora con lo que se marcó de verdad. Hoy cuenta lo marcado hasta ahora y el plan de ahí en adelante." },
              ]}
            />
          }
          accion={puedeVer && (celular ? (
            <Menu trigger={({ abierto, alternar }) => <BotonIcono etiqueta="Más opciones" icono={<MoreHorizontal aria-hidden />} aria-expanded={abierto} onClick={alternar} />}>
              <MenuItem onClick={() => setMetasAbierto(true)}>Metas de cobertura</MenuItem>
              <MenuItem onClick={armarLaSemana}>{semanaFutura ? "Sugerir la semana" : "Armar la próxima semana"}</MenuItem>
              {Boolean(copiarDisponibles) && <MenuItem onClick={() => siNadaPendiente(() => setConfirmarCopiar(true))}>Copiar la semana anterior</MenuItem>}
            </Menu>
          ) : (
            <div className="flex flex-wrap gap-2">
              {/* La meta de cobertura (0590). La cambian admin y DO; la líder la ve. */}
              {Boolean(copiarDisponibles) && <Boton variante="secundario" disabled={cargando} onClick={() => siNadaPendiente(() => setConfirmarCopiar(true))}>Copiar la anterior</Boton>}
              <Boton variante="secundario" disabled={cargando} onClick={() => setMetasAbierto(true)}>Metas</Boton>
              <Boton variante="primario" disabled={cargando || sugiriendo || Boolean(propuestaVigente)} onClick={armarLaSemana}
                title={semanaFutura ? "Arma una propuesta con la venta de las últimas 4 semanas, la disponibilidad aprobada y la jornada de cada una" : undefined}>
                {!semanaFutura ? "Armar la próxima semana" : sugiriendo ? "Armando la propuesta…" : "Sugerir la semana"}
              </Boton>
            </div>
          ))}
          controles={
            <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 sm:w-auto">
              {celular && !personaElegida && conmutador}
              {!celular && flechasDeSemana}
              {esAdmin && (celular ? (
                <div className="w-full">
                  {/* El nombre, no el código: quien arma turnos piensa en «Tienda LIM», no en «003». */}
                  <CampoSelect tamano="sm" aria-label="Sede" value={sedeSel} onChange={(e) => elegirSede(e.target.value)}>
                    {sedes.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                  </CampoSelect>
                </div>
              ) : <SelectorDeSede sedes={sedes} elegida={sedeSel} alElegir={elegirSede} />)}
            </div>
          }
        />

        {/* Copiar solo se ofrece si hay algo que copiar. El número es un techo («hasta N»): fn_copiar_semana_anterior salta los
            días que esta semana ya tiene editados a mano. */}
        {puedeVer && !cargando && confirmarCopiar && Boolean(copiarDisponibles) && (
          <BannerAviso enLinea className="mb-4 flex flex-wrap items-center gap-2 !py-1.5 text-xs">
            <span>¿Copiar hasta {copiarDisponibles} turno{copiarDisponibles === 1 ? "" : "s"} de la semana pasada?</span>
            {avisoCopiar && <span className="basis-full text-[11px] text-taupe">{avisoCopiar}</span>}
            <Boton variante="primario" tamano="sm" disabled={copiando} cargando={copiando} onClick={() => void copiarSemanaAnterior()}>Sí, copiar</Boton>
            <Boton variante="secundario" tamano="sm" disabled={copiando} onClick={() => setConfirmarCopiar(false)}>Cancelar</Boton>
          </BannerAviso>
        )}

        {/* Quien está en preselección y queda trabajando un feriado: se recomienda descanso (prueba-en-feriado.ts).
            No frena nada; cada fila abre el editor de ese día, donde está «Dar descanso». */}
        {!cargando && pruebaEnFeriado.length > 0 && (
          <BannerAviso enLinea variante="advertencia" className="mb-4 text-sm">
            <p className="mb-1 font-medium">En preselección y con turno en feriado<Pista sobre="este aviso">Un feriado trabajado sin día libre a cambio se paga más. Lo recomendable es darle descanso; si debe venir, confírmalo al abrir el día.</Pista></p>
            <ul className="space-y-1">
              {pruebaEnFeriado.map((x) => (
                <li key={`${x.personaId}|${x.fecha}`} className="flex flex-wrap items-center gap-2 text-xs">
                  <span>{lineaDeSemana(x, `${etiquetaDia(x.fecha).abr} ${etiquetaDia(x.fecha).num}`)}</span>
                  <Boton variante="secundario" tamano="sm" onClick={() => abrir(x.personaId, x.fecha)}>Revisar ese día</Boton>
                </li>
              ))}
            </ul>
          </BannerAviso>
        )}

        {funcionesFallo && !cargando && (
          <div className="mb-4 max-w-2xl rounded-lg bg-rojo/10 px-4 py-3 text-sm text-rojo">
            No se pudo leer el área de cada quien: el mapa puede contar de más. <Boton variante="enlace" onClick={() => void cargar()}>Reintentar</Boton>
          </div>
        )}

        {ventanasLeidas === null && !cargando && (
          <BannerAviso enLinea variante="advertencia" className="mb-4 text-sm">
            No se pudo leer hasta cuándo trabaja cada quien: puede salir gente que ya no sigue y faltar quien recién entra. <Boton variante="enlace" onClick={() => void cargar()}>Reintentar</Boton>
          </BannerAviso>
        )}

        {cargando ? <Cargando /> : laSemana()}
        {!cargando && (celular || modoVista === "hora" || personaElegida !== null) && (sinGuardar.length > 0 || seDeshace) && <div className={FRANJA}>{cambiosPendientes()}</div>}

        {sedeSel && <AlertaSobretiempo sedeSel={sedeSel} abierto={atender === "tope"} onConteo={conteoTope} />}
        {sedeSel && <RevisionTurnos sedeSel={sedeSel} ventanas={ventanas} onIrADia={(iso) => siNadaPendiente(() => irARevisar(iso))} abierto={atender === "base"} onConteo={conteoBase} alDia={alDia} onCambio={alCambiarDesdeRevision} />}

        {quedaEdit && ventanas.get(quedaEdit) && (() => {
          const p = equipo.find((x) => x.id === quedaEdit);
          return p && (
            <HastaCuando
              key={quedaEdit} nombre={`${p.nombres} ${p.apellidos}`.trim()} ventana={ventanas.get(quedaEdit)!} hoy={hoyLima()}
              alCerrar={() => setQuedaEdit(null)}
              alGuardar={alDecidirHastaCuando}
            />
          );
        })()}

        {metasAbierto && (
          <MetasDeCobertura
            sedeId={sedeSel}
            sedeNombre={sedes.find((x) => x.id === sedeSel)?.nombre ?? ""}
            esTienda={tipoSedeSel === "tienda"}
            puedeEditar={esAdmin}
            ventaDe={tipoSedeSel === "tienda" && promVenta && coberturaVenta
              ? (dia, hora) => ventaPedia(promVenta(dia, hora), coberturaVenta)
              : null}
            lunes={lunes}
            onCerrar={() => setMetasAbierto(false)}
            onGuardado={() => setRecarga((n) => n + 1)}
          />
        )}

        {/* «¿Dónde trabaja ese día?»: piso, todo el turno en almacén o tramos (0579). */}
        {almacenEdit && (() => {
          const { personaId, fecha } = almacenEdit;
          const p = personas.find((x) => x.id === personaId);
          const c = celda(personaId, fecha);
          if (!p || (c.tipo !== "turno" && c.tipo !== "default")) return null;
          const turno: TramoDecimal = { desde: horaADecimal(c.entrada), hasta: c.salida ? horaADecimal(c.salida) : HORA_FIN };
          const { abr, num } = etiquetaDia(fecha);
          const metaEn = metaHoraDe(fecha);
          const delDia = turnosConNombreDe(fecha);
          const otras = delDia.filter((x) => x.id !== personaId);
          const enAlm = (x: TurnoConNombre, h: number) => (x.almacen ?? []).some((a) => a.desde <= h && h < a.hasta);
          const enPisoSinElla = (h: number) => otras.filter((x) => x.cuenta && x.entrada <= h && h < x.salida && !enAlm(x, h)).length;
          const sugerido = sugerirTramo({ turno, enPisoSinElla, metaEn });
          const modo: "piso" | "todo" | "tramos" = almacenSel.todoElTurno ? "todo" : almacenSel.tramos.length > 0 ? "tramos" : "piso";
          // El puesto base (0588) vive en Horarios y solo en tiendas; sin poder leerlo, no se ofrece «siempre».
          const baseDesde = bases ? baseVigenteDesde(bases.get(personaId) ?? [], fecha) : null;
          const ofreceSiempre = bases !== null && tipoSedeSel === "tienda";
          const problema = modo === "tramos" ? problemaDeTramos(almacenSel.tramos, turno) : null;
          // Cómo queda el piso con este plan: el peor momento de su turno, con la misma cuenta de la Integrada.
          const yo = delDia.find((x) => x.id === personaId);
          const conPlan = yo ? [...otras, { ...yo, almacen: tramosEnAlmacen(almacenSel, turno) }] : otras;
          let peor: { hora: number; n: number; meta: number } | null = null;
          for (let h = Math.floor(turno.desde); h < Math.ceil(turno.hasta); h++) {
            const cel = celdaConNombres({ turnos: conPlan, hora: h, metaEn, metaLideres: 0 });
            if (cel.fuera || cel.meta === 0) continue;
            if (!peor || cel.enPiso - cel.meta < peor.n - peor.meta) peor = { hora: h, n: cel.enPiso, meta: cel.meta };
          }
          const cambiarTramo = (i: number, campo: "desde" | "hasta", valor: string) => {
            if (!valor) return;
            const [hh, mm] = valor.split(":").map(Number);
            const tramos = almacenSel.tramos.map((t, k) => (k === i ? { ...t, [campo]: (hh ?? 0) + (mm ?? 0) / 60 } : t));
            setAlmacenSel({ todoElTurno: false, tramos });
          };
          const agregarTramo = () => {
            const ultimo = almacenSel.tramos[almacenSel.tramos.length - 1];
            const base = ultimo ? { desde: ultimo.hasta, hasta: Math.min(turno.hasta, ultimo.hasta + 1) } : (sugerido ?? { desde: turno.desde, hasta: Math.min(turno.hasta, turno.desde + 2) });
            setAlmacenSel({ todoElTurno: false, tramos: [...almacenSel.tramos, base] });
          };
          return (
            <Modal abierto onCerrar={() => setAlmacenEdit(null)} bloqueado={guardandoAlmacen} ancho="sm"
              titulo={`${p.nombres}, ${abr} ${num}`}>
              <div className="space-y-4">
                <p className="text-sm tabular-nums text-taupe">
                  {decimalAHHMM(turno.desde)}–{decimalAHHMM(turno.hasta)}
                  <Pista sobre="piso o almacén">Solo dice dónde está: no cambia su turno, sus horas ni su pago. Lo ve en «Mis turnos».</Pista>
                  {baseDesde && <> Su puesto base es el <strong>almacén</strong> desde el {etiquetaDia(baseDesde).abr} {etiquetaDia(baseDesde).num}.</>}
                </p>
                {puestos === null && (
                  <BannerAviso variante="advertencia" className="text-sm">
                    No se pudo leer el plan de almacén: ahora no se puede guardar.
                  </BannerAviso>
                )}
                <div role="group" aria-label="Dónde trabaja" className="flex flex-wrap gap-2">
                  <Filtro activo={modo === "piso"} onClick={() => setAlmacenSel(PISO)}>En piso</Filtro>
                  <Filtro activo={modo === "todo"} onClick={() => setAlmacenSel({ todoElTurno: true, tramos: [] })}>Almacén</Filtro>
                  <Filtro activo={modo === "tramos"} onClick={() => setAlmacenSel({ todoElTurno: false, tramos: almacenSel.tramos.length ? almacenSel.tramos : sugerido ? [sugerido] : [{ desde: turno.desde, hasta: Math.min(turno.hasta, turno.desde + 2) }] })}>
                    Unas horas
                  </Filtro>
                </div>
                {ofreceSiempre && (
                  <div className="space-y-1">
                    <div role="group" aria-label="Hasta cuándo" className="flex flex-wrap items-center gap-2">
                                            <Filtro activo={!almacenSiempre || modo === "tramos"} onClick={() => setAlmacenSiempre(false)}>Solo este día</Filtro>
                      <Filtro activo={almacenSiempre && modo !== "tramos"} disabled={modo === "tramos"} onClick={() => setAlmacenSiempre(true)}>
                        Siempre, desde este día
                      </Filtro>
                      <Pista sobre="siempre">Cambia su puesto base desde ese día, hasta que se cambie de nuevo. Los días que ya tienen otro plan lo conservan. Es para el turno entero, no para unas horas.</Pista>
                    </div>
                  </div>
                )}
                {modo === "tramos" && (
                  <div className="space-y-2">
                    {almacenSel.tramos.map((t, i) => (
                      <div key={i} className="flex flex-wrap items-end gap-2">
                        <Campo etiqueta={i === 0 ? "Va al almacén" : undefined} type="time" step={900} value={aHHMM(t.desde)} onChange={(e) => cambiarTramo(i, "desde", e.target.value)} aria-label={`Tramo ${i + 1}: va al almacén`} />
                        <Campo etiqueta={i === 0 ? "Vuelve a piso" : undefined} type="time" step={900} value={aHHMM(t.hasta)} onChange={(e) => cambiarTramo(i, "hasta", e.target.value)} aria-label={`Tramo ${i + 1}: vuelve a piso`} />
                        <Boton variante="enlace" onClick={() => setAlmacenSel({ todoElTurno: false, tramos: almacenSel.tramos.filter((_, k) => k !== i) })}>Quitar</Boton>
                      </div>
                    ))}
                    <div className="flex flex-wrap items-center gap-3">
                      <Boton variante="secundario" tamano="sm" onClick={agregarTramo}>Agregar otro tramo</Boton>
                      {sugerido && !almacenSel.tramos.some((t) => t.desde === sugerido.desde && t.hasta === sugerido.hasta) && (
                        <Boton variante="enlace" onClick={() => setAlmacenSel({ todoElTurno: false, tramos: [sugerido] })}>
                          Usar el sugerido: {decimalAHHMM(sugerido.desde)}–{decimalAHHMM(sugerido.hasta)}
                        </Boton>
                      )}
                    </div>
                    {!sugerido && <p className="text-xs text-ambar">A cualquier hora que vaya, el piso queda corto.</p>}
                    {problema && <p role="alert" className="text-sm text-rojo-profundo">{problema}</p>}
                  </div>
                )}
                {!esPiso(almacenSel) && peor && (
                  peor.n < peor.meta ? (
                    <BannerAviso variante="advertencia" className="text-sm">
                      A las {String(peor.hora).padStart(2, "0")}:00 quedan {peor.n} en piso y la meta es {peor.meta}.
                    </BannerAviso>
                  ) : (
                    <p className="text-sm text-taupe">
                      Alcanza: como mínimo quedan {peor.n} en piso (meta {peor.meta}).
                    </p>
                  )
                )}
                <div className="flex justify-end gap-2">
                  <Boton variante="secundario" disabled={guardandoAlmacen} onClick={() => setAlmacenEdit(null)}>Cancelar</Boton>
                  <Boton variante="primario" disabled={guardandoAlmacen || puestos === null || Boolean(problema)} cargando={guardandoAlmacen}
                    onClick={() => void guardarAlmacen()}>
                    Guardar
                  </Boton>
                </div>
              </div>
            </Modal>
          );
        })()}

        {edit && (() => {
          const p = personas.find((x) => x.id === edit.personaId);
          const { abr, num } = etiquetaDia(edit.fecha);
          const propio = yo && edit.personaId === yo.id && !esAdmin;

          // Aviso no bloqueante: descanso mínimo entre jornadas (con los días
          // vecinos que ya están en pantalla, sin fetch nuevo) y ciclo de 48h
          // (cicloEdit, traído al abrir el modal). Nunca deshabilita Guardar —
          // la decisión sigue siendo de quien conoce a la persona y el día.
          const cAntes = celda(edit.personaId, sumarDias(edit.fecha, -1));
          const cDespues = celda(edit.personaId, sumarDias(edit.fecha, 1));
          const entradaDec = entrada ? horaADecimal(entrada) : null;
          const salidaDec = salida ? horaADecimal(salida) : null;
          const salidaAntes = (cAntes.tipo === "turno" || cAntes.tipo === "default") && cAntes.salida ? horaADecimal(cAntes.salida) : null;
          const entradaDespues = cDespues.tipo === "turno" || cDespues.tipo === "default" ? horaADecimal(cDespues.entrada) : null;
          const descansoAntes = salidaAntes !== null && entradaDec !== null ? (24 - salidaAntes) + entradaDec : null;
          const descansoDespues = salidaDec !== null && entradaDespues !== null ? (24 - salidaDec) + entradaDespues : null;
          const avisoDescansoAntes = descansoAntes !== null && descansoAntes < DESCANSO_MINIMO_HORAS;
          const avisoDescansoDespues = descansoDespues !== null && descansoDespues < DESCANSO_MINIMO_HORAS;
          const avisoCiclo = cicloEdit !== null && cicloEdit.horas >= UMBRAL_AVISO_SOBRETIEMPO;
          // En varias fechas lo dice CambioEnFechas, que mira todos los días que cambian.
          const limite = alcance === "dia" && limites && entradaDec !== null && salidaDec !== null
            ? choqueCon(limites, edit.personaId, edit.fecha, { entrada: Math.round(entradaDec * 60), salida: Math.round(salidaDec * 60) }) : null;
          const hayAviso = avisoDescansoAntes || avisoDescansoDespues || avisoCiclo || limite !== null || limites === null;
          // Quien está en preselección en un feriado: se recomienda descanso y, para dejarlo trabajar, hay que confirmarlo.
          const avisoPrueba = pruebaDeLaPersona(edit.personaId, edit.fecha);
          const faltaConfirmar = avisoPrueba !== null && !confirmaFeriado;
          // Por honorarios se anota cuándo viene, día por día: no tiene jornada, así que no se le pone un horario base.
          const porHonorarios = seSumaEl(p?.vinculo, ventanas.get(edit.personaId), edit.fecha) === "honorarios";
          const sinHorarioBase = esPorHonorarios(p?.vinculo) && !ventanas.has(edit.personaId);

          return (
            <Modal abierto onCerrar={() => setEdit(null)} bloqueado={guardando} ancho="lg">
              <h3 className="mb-1 font-serif text-lg">{p?.nombres} {p?.apellidos}</h3>
              <p className="mb-4 text-sm text-taupe">
                {abr} {num}{!propio && semanaDelEdit.length > 0 && <>, su día libre<span className="block">Estas son las horas que suele hacer.</span></>}
                {porHonorarios && <span className="mt-1 flex items-start gap-1.5"><IconoDeQuienSeSuma quien="honorarios" escrito className="mt-0.5 h-3.5 w-3.5 text-pizarra" />Por honorarios: solo anota cuándo viene. No le cuenta tardanzas ni faltas.</span>}
              </p>
              {propio ? (
                <p className="mb-2 rounded-lg bg-rojo/10 px-3 py-2 text-sm text-rojo">
                  No puedes fijar tu propio turno (la hora de entrada define tu tardanza). Pídeselo a un administrador.
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Campo etiqueta="Entrada" {...campoDeHora("entrada", entrada, setEntrada)} />
                    <Campo etiqueta="Salida" {...campoDeHora("salida", salida, setSalida)} />
                  </div>
                  {eligeAlmuerzo && (
                    <div className="mt-3">
                      <Interruptor activo={almuerza} alCambiar={setAlmuerza} disabled={guardando}>Almuerza en su turno</Interruptor>
                      {/* Si almuerza vale para todos los días que se elijan abajo; la hora, solo para el que se abrió. */}
                      {almuerza ? alcance === "dia" && (
                        <>
                          <div className="mt-1 grid grid-cols-2 gap-3">
                            <Campo etiqueta="Almuerza a las" step={900} {...campoDeHora("almuerzo", almuerzo, setAlmuerzo)} />
                          </div>
                          <p role={problemaAlmuerzo ? "alert" : undefined} className={`mt-1 flex items-center text-xs ${problemaAlmuerzo ? "text-rojo-profundo" : "text-taupe"}`}>
                            {problemaAlmuerzo ?? <>{minutosDeAlmuerzo} min<Pista sobre="la hora de almuerzo">La hora vale solo para este día. En ese rato no cuenta en piso; moverla no cambia sus horas ni su pago.</Pista></>}
                          </p>
                        </>
                      ) : (
                        <p className="mt-1 flex items-center text-xs text-taupe">
                          {turnoEnEdicion && salida && turnoEnEdicion.hasta > turnoEnEdicion.desde ? `Turno corrido de ${horasTexto(turnoEnEdicion.hasta - turnoEnEdicion.desde)}` : "Turno corrido"}
                          <Pista sobre="el turno corrido">Las horas que le tocan son las del turno completo, sin descontar almuerzo, y cuenta en piso todo el rato.</Pista>
                        </p>
                      )}
                    </div>
                  )}
                  {/* Una persona que está en el borrador guardado: publicarlo escribe sus días (fn_publicar_semana, on
                      conflict … do update), también el que hoy coincide con el borrador y ella cambie después. Por eso el
                      aviso no depende de que el día «cambie hoy». Solo los días que faltan: lo que ya pasó no se publica. */}
                  {edit.fecha > hoyLima() && semanaBorrador?.[edit.personaId] && (
                    <BannerAviso enLinea variante="informativo" className="mt-3 text-xs">
                      El borrador deja este día en <strong>{textoTurno(semanaBorrador?.[edit.personaId]?.[edit.fecha] ?? null)}</strong> y, si se publica, manda.
                    </BannerAviso>
                  )}
                  {hayAviso && (
                    // receta-propia: es la caja de antes del vidrio; con él encendido CajaDeAviso ya es <BannerAviso>
                    <CajaDeAviso variante="advertencia" clase="mt-3 space-y-1 rounded-lg border border-ambar/40 bg-ambar/[0.06] px-3 py-2 text-xs text-ambar">
                      {limite && <p>Encima de un límite aprobado: ese día {limite}.</p>}
                      {limites === null && <p>No se pudo leer si tiene un límite ese día: míralo en Disponibilidad.</p>}
                      {avisoDescansoAntes && (
                        <p>Solo {descansoAntes!.toFixed(1)} h de descanso desde el día anterior (mínimo {DESCANSO_MINIMO_HORAS} h).</p>
                      )}
                      {avisoDescansoDespues && (
                        <p>Solo {descansoDespues!.toFixed(1)} h de descanso hasta el día siguiente (mínimo {DESCANSO_MINIMO_HORAS} h).</p>
                      )}
                      {avisoCiclo && (
                        <p>Lleva {cicloEdit!.horas.toFixed(1)} de 48 h (día {cicloEdit!.dia} de 7 sin descanso).</p>
                      )}
                    </CajaDeAviso>
                  )}
                  {avisoPrueba && (
                    <BannerAviso enLinea role="alert" variante="advertencia" className="mt-3 !py-2 text-xs">
                      <p className="mb-1 font-medium">{tituloDelAviso(avisoPrueba.nombreFeriado)}</p>
                      <p className="mb-2 leading-relaxed">{cuerpoDelAviso(avisoPrueba)}</p>
                      <Boton variante="primario" tamano="sm" disabled={guardando} onClick={marcarDescanso}>Dar descanso ese día (recomendado)</Boton>
                      <label className="mt-2 flex cursor-pointer items-start gap-2">
                        <input type="checkbox" className="mt-0.5" checked={confirmaFeriado} onChange={(e) => setConfirmaFeriado(e.target.checked)} />
                        <span>{TEXTO_CONFIRMAR_TRABAJO_EN_FERIADO}</span>
                      </label>
                    </BannerAviso>
                  )}
                  {/* La pregunta que evita que una excepción se coma la regla: ¿es solo por hoy, de ahora en adelante, o por unas
                      semanas? Lo decide quien sabe. Se elige y DESPUÉS se guarda: hasta el 2026-12-28 cada opción era un botón que
                      guardaba al tocarlo, y como una se veía encendida y la otra apagada, parecían un interruptor. */}
                  <Rotulo className="mt-5 flex items-center">Guardar para
                    <Pista sobre="la diferencia">
                      <strong>Solo este día</strong> no toca su horario base. <strong>De aquí en adelante</strong> lo cambia{eligeAlmuerzo && ", también si almuerza o no"}. <strong>Entre fechas</strong> es por un tiempo: al terminar vuelve a mandar su horario base.
                    </Pista>
                  </Rotulo>
                  <div role="group" aria-label="Guardar para" className="mt-1.5 flex flex-wrap gap-2">
                    <Filtro activo={alcance === "dia"} disabled={guardando} onClick={() => setAlcance("dia")}>Solo este día</Filtro>
                    {!sinHorarioBase && <Filtro activo={alcance === "adelante"} disabled={guardando} onClick={() => setAlcance("adelante")}>De aquí en adelante</Filtro>}
                    <Filtro activo={alcance === "fechas"} disabled={guardando} onClick={() => setAlcance("fechas")}>Entre fechas</Filtro>
                  </div>
                  {alcance !== "dia" ? (
                    <CambioEnFechas
                      personaId={edit.personaId} sedeId={sedeSel} abierto={edit.fecha} hoy={hoyLima()} alcance={alcance} entrada={entrada} salida={salida}
                      refrigerio={eligeAlmuerzo ? minutosDeAlmuerzo : null}
                      falta={faltaConfirmar} guardando={guardando} alGuardando={setGuardando} alCancelar={() => setEdit(null)}
                      alGuardar={alGuardarEnFechas}
                    />
                  ) : (<>
                    {/* Desde la Integrada, tocar un nombre abre este editor: de aquí se llega al almacén de ese día. */}
                    {(() => {
                      const ce = celda(edit.personaId, edit.fecha);
                      if ((ce.tipo !== "turno" && ce.tipo !== "default") || edit.fecha < hoyLima()) return null;
                      return (
                        <p className="mt-4 text-sm">
                          Trabaja en {textoPuesto(puestoDe(edit.personaId, edit.fecha)).toLowerCase()}{" "}
                          <Boton variante="enlace" disabled={guardando} onClick={() => { const e = edit; setEdit(null); abrirAlmacen(e.personaId, e.fecha); }}>Cambiar</Boton>
                        </p>
                      );
                    })()}
                    <div className="mt-5 flex flex-wrap justify-between gap-2">
                      <div className="flex gap-2">
                        <Boton variante="secundario" disabled={guardando} onClick={marcarDescanso}>Descanso</Boton>
                        <Boton variante="sutil" disabled={guardando} onClick={quitar}>Quitar</Boton>
                      </div>
                      <div className="ml-auto flex gap-2">
                        <Boton variante="secundario" disabled={guardando} onClick={() => setEdit(null)}>Cancelar</Boton>
                        <Boton variante="primario" disabled={faltaConfirmar} cargando={guardando} onClick={guardarTurno}>Guardar</Boton>
                      </div>
                    </div>
                  </>)}
                </>
              )}
            </Modal>
          );
        })()}
      </main>
    </div>
  );
}
