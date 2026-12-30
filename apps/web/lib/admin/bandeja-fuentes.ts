import type { ClienteCayla } from "@cayla-dynamic/database";
import {
  ESTADO_CIVIL_LABELS, GENERO_LABELS, GRADO_INSTRUCCION_LABELS, VINCULO_DERECHOHABIENTE_LABELS,
  esRolEncargada, fechaLima, hoyLima, NIVEL_DISCIPLINARIO_LABELS, puedeDecidirPrueba, puedeGestionarCatalogos, puedeGestionarContratos,
  puedeGestionarSeguros, puedeOperarEquipo, puedeVerCasos, puedeVerPlanilla, puedeVerSaludDeAlertas, recibeAvisoDeConductaRegistrada,
  recibeAvisoDeLecturaPendiente,
  TIPO_DOCUMENTO_LABEL,
  sumarDias, veModulo, type ClaveModulo, type ModulosEncendidos,
} from "@cayla-dynamic/shared";
import { etiquetaDeVia } from "../reportes";
import { nombreDe, resumenDeCierre, textoDelDia, type CierrePrueba, type FilaPrueba } from "./pruebas";
import { diaYMes } from "../bandeja-mia";
import { fechaConAnio } from "../mi-ficha";
import { formatSoles } from "../rangos";
import { pendientesDeSeguros, seguroPorPersona, type CambioSeguro, type FilaEquipoSeguro, type Poliza } from "./seguros";
import {
  etapaDelBorrador, lecturaPendienteParaAviso, pendientesDeEntregado, type CamposDeEntregado,
  type CamposDelBorrador, type LecturaMemo, type PapelArchivado,
} from "./disciplina";
import {
  compararPendientes, conCese, documentoEducacion, ESTADOS_CONTRATO_PENDIENTE, esFeriadoParaBandeja,
  urgenciaBono, urgenciaCaso, urgenciaContrato, urgenciaDescargo, urgenciaDiaPorRevisar, urgenciaEducacion, urgenciaEspera,
  urgenciaCierrePrueba, urgenciaFeriado, urgenciaInicio, urgenciaLiquidacionVencida, urgenciaPrueba, urgenciaRecordVacaciones, urgenciaSeguroCambio, urgenciaSeguroComplementario,
  urgenciaSeguroPapeleo, urgenciaSeguroPorVencer, urgenciaSeguroSinPoliza, urgenciaSinHorario,
  type FilaContrato, type FilaFeriado, type PeriodoDePago, type Urgencia,
} from "./bandeja-urgencia";

/**
 * DE DÓNDE SALE CADA PENDIENTE DE LA BANDEJA — una sola vez para todo el panel.
 *
 * QUÉ PROMETE. `traerFuentesBandeja` pide, según el permiso de quien mira, las
 * mismas RPC que ya usa cada módulo; `armarPendientes` las convierte en UNA
 * lista con la forma que se pinta. La pantalla (`/admin/bandeja`), el número
 * del menú (`contarBandejaEquipoPendiente`) y el de cada persona en Equipo
 * (`listarPendientesPorPersona`) leen de aquí.
 *
 * POR QUÉ EXISTE (2026-09-15). Eran TRES copias de la misma lista de RPC y se
 * separaron dos veces en una semana: el menú nunca sumó las liquidaciones
 * vencidas, y Equipo siguió contando Educación con la consulta anterior a la
 * 0450. Con una sola lista, una fuente nueva entra a los tres lugares o a ninguno.
 *
 * QUÉ NO HACE. No inventa qué es un pendiente: cada fuente usa el criterio de
 * SU pantalla (Contratos, Correcciones, Documentación, Feriados, Disciplina…).
 * Donde esa pantalla se contradice o traería casos que no piden nada, está
 * escrito junto a la función de urgencia en `bandeja-urgencia.ts`.
 *
 * QUÉ ASUME. La base decide quién ve qué (RLS y guards). Los `puede*` de acá
 * solo evitan pedir lo que igual volvería vacío — y deciden qué categorías se
 * muestran, para no pintar «Al día» un módulo que esta persona no puede ver.
 */

// ── Módulos ─────────────────────────────────────────────────────────────────

/** De qué módulo viene cada pendiente. */
export type ModuloBandeja =
  | "contratos" | "correcciones" | "disciplina" | "documentacion" | "feriados"
  | "educacion" | "ausencias" | "horarios" | "datos_personales" | "liquidaciones" | "casos" | "seguros" | "pruebas";

/**
 * Los módulos que la Bandeja revisa, en el orden de sus tarjetas, y quién puede
 * ver cada uno. El permiso es el MISMO que usa la pantalla de ese módulo.
 */
export const MODULOS_BANDEJA: readonly {
  clave: ModuloBandeja; etiqueta: string; puedeVer: (rol: string | null | undefined) => boolean;
  /** De qué módulo del panel sale (0651): apagado allá, tampoco se pide ni se muestra aquí. Con varios, basta uno encendido. */
  panel: readonly ClaveModulo[];
}[] = [
  { clave: "contratos", etiqueta: "Contratos", puedeVer: puedeGestionarContratos, panel: ["contratos"] },
  // La prueba de tres días (0536): DO, administración y la líder de equipo, que no abre
  // Contratos. Cada una ve lo de su alcance (la base lo decide con `fn_prueba_puede_actuar`).
  { clave: "pruebas", etiqueta: "Preselección", puedeVer: puedeDecidirPrueba, panel: ["equipo", "contratos"] },
  { clave: "correcciones", etiqueta: "Correcciones", puedeVer: puedeOperarEquipo, panel: ["correcciones", "incidencias"] },
  { clave: "disciplina", etiqueta: "Disciplina", puedeVer: puedeOperarEquipo, panel: ["disciplina"] },
  { clave: "documentacion", etiqueta: "Documentación", puedeVer: puedeGestionarCatalogos, panel: ["documentacion"] },
  // Los seguros del equipo (0528): quién no tiene póliza hoy, cuál está por vencer,
  // qué papeleo falta y qué cambios de seguro siguen pendientes. Solo DO, como la pantalla.
  { clave: "seguros", etiqueta: "Seguros", puedeVer: puedeGestionarSeguros, panel: ["seguros"] },
  { clave: "feriados", etiqueta: "Feriados", puedeVer: puedeGestionarCatalogos, panel: ["feriados"] },
  { clave: "educacion", etiqueta: "Educación", puedeVer: puedeVerPlanilla, panel: ["educacion"] },
  { clave: "ausencias", etiqueta: "Ausencias", puedeVer: puedeOperarEquipo, panel: ["ausencias"] },
  { clave: "horarios", etiqueta: "Horarios", puedeVer: puedeOperarEquipo, panel: ["horarios"] },
  { clave: "datos_personales", etiqueta: "Datos personales", puedeVer: puedeOperarEquipo, panel: ["datos_personales"] },
  { clave: "liquidaciones", etiqueta: "Liquidaciones", puedeVer: puedeVerPlanilla, panel: ["liquidaciones"] },
  // Reportes (0483/0488). `puedeVerCasos` abre la puerta por rol; la base
  // decide qué casos ve cada quien, y a un admin sin la marca de Gerencia
  // General no le devuelve ninguno: su tarjeta sale «Al día», que es cierto.
  { clave: "casos", etiqueta: "Casos", puedeVer: puedeVerCasos, panel: ["casos"] },
];

export const ETIQUETA_MODULO = Object.fromEntries(MODULOS_BANDEJA.map((m) => [m.clave, m.etiqueta])) as Record<ModuloBandeja, string>;

/** `encendidos`: los módulos que su rol tiene (0651). Sin decirlos, vale solo el nivel. */
export function modulosDeLaBandeja(rol: string | null | undefined, encendidos?: ModulosEncendidos): ModuloBandeja[] {
  return MODULOS_BANDEJA.filter((m) => m.puedeVer(rol) && m.panel.some((c) => veModulo(encendidos, rol, c))).map((m) => m.clave);
}

// ── Lo que devuelve cada fuente ─────────────────────────────────────────────

/** Un estudio tal como lo trae `fn_educacion_situacion` (0450), con lo que la Bandeja necesita. */
export interface FilaEducacionBandeja {
  familia_id: string;
  persona_id: string;
  persona: string;
  sede: string;
  institucion: string;
  vigencia: string;
  estado_constancia: string;
  /** Solo para las palabras (0549): quién entra a la Bandeja lo decide la base, no esto. */
  frecuencia_pago?: string | null;
  /** Las constancias aprobadas del estudio (`fn_educacion_situacion` ya lo devuelve). Solo para las palabras (0549). */
  aprobadas?: number | null;
  fecha_pago_constancia: string | null;
  plazo: string | null;
  pago_proximo: boolean;
  proxima_fecha_pago: string | null;
  dias_para_pago: number | null;
}

/**
 * ¿Este estudio entra a la Bandeja? Constancia vencida, estudio vigente sin
 * calendario —el criterio de `fn_educacion_por_atender`— más los pagos a la
 * institución de los próximos días (ADR 0003, decisión 8).
 */
export function esEducacionParaSaber(f: FilaEducacionBandeja): boolean {
  return f.estado_constancia === "vencida"
    || (f.estado_constancia === "sin_calendario" && (f.vigencia === "vigente" || f.vigencia === "por_terminar"))
    || f.pago_proximo;
}

/** Una constancia de estudios esperando revisión (0450). UNA entrega = UN pendiente. */
export interface ItemEntregaEducacion {
  id: string; familia_id: string; persona_id: string; persona: string; sede: string;
  institucion: string; fecha_pago: string; enviada_at: string; archivos: number; es_reenvio: boolean;
}

/** Una integrante avisó que ya no va a pagar su estudio (0450). */
export interface ItemAvisoFinEducacion {
  id: string; familia_id: string; persona_id: string; persona: string; sede: string;
  institucion: string; motivo: string; creado_at: string;
}

/** Alguien pidió su propio apoyo educativo, sin tener todavía una asignación (0461). */
export interface ItemSolicitudEducacion {
  id: string; persona_id: string; persona: string; sede: string;
  institucion: string; costo_declarado: number; enviada_at: string;
}

/** Alguien que trabajó días que su horario no cubre (0385). */
export interface ItemSinHorario {
  persona_id: string; nombre: string; sede: string;
  dias: number; primer_dia: string; ultimo_dia: string;
  nunca_tuvo_horario: boolean;
}

export interface ItemVacacion {
  persona_id: string; persona: string; sede: string;
  records_vencidos: number; vence_el: string; dias_para_vencer: number;
}

/** Una fila de `fn_liquidaciones_vencidas_bandeja` (0474), con lo que la Bandeja mira. */
export interface ItemLiquidacion {
  persona_id: string; persona: string; sede: string;
  fecha_cese: string; vence_el: string; dias_restantes: number; total: number;
  pagada: boolean; vencido: boolean;
}

/** Solo la liquidación vencida con dinero real en juego cruza a la Bandeja (decidido con Felipe, 2026-09-15). */
export function esLiquidacionParaBandeja(l: ItemLiquidacion): boolean {
  return !l.pagada && l.vencido && l.total > 0;
}

export interface ItemRevision {
  id: string; persona_id: string; nombre: string; sede: string;
  fecha: string; comentario: string; pedida_at: string;
}

/** Un pedido de revisión de una declaración de ruta (0425). `sede` puede venir null (left join). */
export interface ItemRevisionMovilidad {
  id: string; persona_id: string; nombre: string; sede: string | null;
  motivo: string; pedida_at: string;
}

/** Un pedido de revisión de un contrato ya generado (0427). */
export interface ItemRevisionContrato {
  id: string; persona_id: string; nombre: string; sede: string | null;
  motivo: string; pedida_at: string;
}

export interface ItemSolicitudVacacion {
  id: string; persona_id: string; nombre: string; sede: string;
  fecha_inicio: string; fecha_fin: string; dias: number;
  comentario: string | null; pedida_at: string;
}

/** Una propuesta de cambio de perfil por resolver (0399). */
export interface ItemSolicitudPerfil {
  id: string; persona_id: string; nombre: string; sede: string;
  campo: string; etiqueta: string;
  valor_anterior: Record<string, unknown>;
  valor_propuesto: Record<string, unknown>;
  rutas_adjuntas: string[];
  creada_at: string;
  /** Solo lo aprueba DO aunque la encargada lo vea (0405). */
  solo_do: boolean;
}

/** Una fila de `fn_contratos_tablero` (0386). Sale una por persona activa: solo entran las que piden algo. */
export interface ItemContrato extends FilaContrato {
  persona_id: string; persona: string; sede: string | null; tipo: string | null;
}

/** Un día con marcas por revisar (`fn_dias_por_revisar`, 0422). */
export interface ItemDiaPorRevisar {
  persona_id: string; nombre: string; sede: string; fecha: string;
  marcas: number; periodo_pagado: boolean; motivo: string | null;
}

/** Una marca que el terminal no pudo registrar y quedó apartada (`fn_marcas_apartadas`, 0422). */
export interface ItemMarcaApartada {
  id: string; persona_id: string; persona: string; sede: string; tipo: string;
  timestamp_cliente: string; fecha: string; ultimo_error: string | null; reportada_at: string;
}

/** Una fila de `fn_documentos_tablero` (0424), con lo que la Bandeja mira. */
export interface ItemDocumento {
  persona_id: string; persona: string; sede: string;
  estado: string; ruta_desfasada: boolean; bono_estado: string;
}

/** Qué pide una fila de Documentación: la ruta sin firmar o desfasada, y el bono del mes o ya pasado. */
export function pendientesDeDocumento(d: ItemDocumento): { ruta: "sin_ruta" | "desfasada" | null; bono: boolean } {
  return {
    ruta: d.estado === "sin_ruta" ? "sin_ruta" : d.estado === "ok" && d.ruta_desfasada ? "desfasada" : null,
    // `sin_fecha` no: la propia pantalla de Documentación lo deja en «nada que hacer» (BONO_PENDIENTE).
    bono: d.bono_estado === "este_mes" || d.bono_estado === "vencido",
  };
}

/**
 * Un bono de cumpleaños que alguien PIDIÓ desde su Info y DO todavía no
 * confirma haber transferido (`fn_bonos_por_transferir`, 0478). Distinto de
 * `documento_bono`: aquél es «nadie lo pidió todavía», y desaparece en cuanto
 * ella firma — éste es justo lo que queda después, y solo se va cuando DO dice
 * «Ya se lo transferí».
 */
export interface ItemBonoPorTransferir {
  documento_id: string; persona_id: string; persona: string; sede: string;
  anio: number; monto: number | null; pedido_el: string; pedido_at: string;
}

/** Un feriado trabajado (`fn_feriados_laborados`, 0419). */
export interface ItemFeriado extends FilaFeriado {
  persona_id: string; nombre: string; sede: string; feriado_nombre: string; fecha_descanso: string | null;
}

/** Qué le toca a un documento disciplinario, con la regla de `lib/admin/disciplina.ts`. */
export type PasoDisciplina = "comunicar" | "esperando" | "valorar" | "firmar" | "entregar" | "cargo" | "resolver" | "cargo_y_resolver";

export interface ItemDisciplina {
  id: string; persona_id: string; persona: string; sede: string; nivel: string;
  creado_at: string; firmado_at: string | null; entregado_at: string | null; descargo_vence_at: string | null;
  paso: PasoDisciplina;
}

/**
 * El paso que le toca a un documento disciplinario, o null si no pide nada.
 * No es una regla nueva: son `etapaDelBorrador` y `pendientesDeEntregado`, las
 * mismas que ordenan las pestañas de la pantalla de Disciplina.
 */
export function pasoDisciplina(d: CamposDelBorrador & CamposDeEntregado, adjuntos: readonly PapelArchivado[], exigeDescargo: boolean, ahora: Date = new Date()): PasoDisciplina | null {
  if (d.estado === "borrador") return etapaDelBorrador(d, exigeDescargo, ahora);
  if (d.estado === "firmado") return "entregar";
  if (d.estado === "entregado") {
    const p = pendientesDeEntregado(d, adjuntos);
    if (p.includes("cargo") && p.includes("resolver")) return "cargo_y_resolver";
    return p[0] ?? null;
  }
  return null;
}

/** Lo que devuelve `fn_alertas_despacho_resumen` (0362): lo que el despacho de correos NO va a resolver solo. */
export interface ResumenAlertas {
  despachables: number;
  atascadas: number;
  fallidas_definitivas: number;
  caducadas: number;
  ultimo_envio_at: string | null;
  motivos_definitivos: string[];
}

/**
 * Un caso de Reportes con un plazo del Reglamento pendiente, de
 * `fn_reportes_bandeja` (0488). Solo lo que la fila necesita: ni el relato ni
 * a quién menciona — eso se lee en su ficha, que deja rastro al abrirse.
 */
export interface ItemCaso {
  id: string;
  codigo: string;
  tipo: string;
  via: string;
  estado: string;
  urgente: boolean;
  sede_codigo: string;
  proximo_plazo: string | null;
  proximo_norma: string | null;
  proximo_vence_at: string | null;
}

/**
 * Una falta de conducta que registró una líder de equipo y que la líder DO
 * todavía no abrió (0515). Se va de la Bandeja al abrir el caso: DO «solo
 * visualiza», decidido el 2026-10-06.
 */
export interface ItemConductaRegistrada {
  id: string; persona_id: string; persona: string; sede: string;
  nivel: string; creado_at: string; creador: string; falta: string;
}

/**
 * DO tomó o devolvió un caso que inició esta líder, y ella todavía no lo
 * abrió (0515). Uno por caso: el último traspaso, que es su estado de hoy.
 */
export interface ItemCasoTraspasado {
  id: string; expediente_id: string; persona_id: string; persona: string; sede: string;
  accion: "tomar" | "devolver"; motivo: string; hecho_at: string;
}

/**
 * Un documento entregado en papel hace más de una semana cuya persona no dejó
 * constancia de haberlo leído (0516). Se va de la Bandeja cuando la deja: no
 * hay marca de «visto», porque lo que quita el aviso es que la persona lea, no
 * que DO lo mire.
 */
export interface ItemLecturaPendiente {
  id: string; persona_id: string; persona: string; sede: string;
  nivel: string; entregado_at: string; dias: number;
  /** Lo abrió pero no confirmó que lo leyó. */
  abierto: boolean;
}

/**
 * Lo que la Bandeja trae de los seguros (0528): tres consultas que `lib/admin/seguros.ts`
 * junta por persona. `cambios` trae solo los que todavía piden un paso.
 */
export interface FuentesSeguros {
  equipo: FilaEquipoSeguro[];
  polizas: Poliza[];
  cambios: CambioSeguro[];
}

/**
 * Cada cosa que la Bandeja pide por separado: una consulta —o una cadena corta de consultas— que llena un campo de
 * `FuentesBandeja`. Es la unidad que se puede volver a leer sola (`LecturaParcial`), y la que `bandeja-temas.ts`
 * ata a los temas del tiempo real. Una fuente nueva suma su clave aquí: `DEPENDENCIAS` de ese archivo no compila
 * hasta que diga de qué depende.
 */
export type ClaveFuente =
  | "entregasEducacion" | "avisosFinEducacion" | "solicitudesEducacion" | "educacion" | "solicitudesVacaciones"
  | "liquidacionesVencidas" | "pruebas" | "cierresPruebas" | "casos" | "vacaciones" | "sinHorario" | "revisiones"
  | "solicitudesPerfil" | "diasPorRevisar" | "marcasApartadas" | "periodo" | "disciplina" | "conductaRegistrada"
  | "lecturasPendientes" | "casosTraspasados" | "revisionesMovilidad" | "documentos" | "bonosPorTransferir" | "feriados"
  | "segurosEquipo" | "segurosPolizas" | "segurosCambios" | "revisionesContrato" | "contratos" | "resumenAlertas";

/** Las partes de la lectura que comparte el panel: cada fuente, más las constancias de Normas, que viajan aparte (`bandeja-equipo.ts`). */
export type ParteBandeja = ClaveFuente | "constanciasNormas";

export interface FuentesBandeja {
  educacion: FilaEducacionBandeja[];
  entregasEducacion: ItemEntregaEducacion[];
  avisosFinEducacion: ItemAvisoFinEducacion[];
  solicitudesEducacion: ItemSolicitudEducacion[];
  vacaciones: ItemVacacion[];
  sinHorario: ItemSinHorario[];
  liquidacionesVencidas: ItemLiquidacion[];
  revisiones: ItemRevision[];
  revisionesMovilidad: ItemRevisionMovilidad[];
  revisionesContrato: ItemRevisionContrato[];
  solicitudesVacaciones: ItemSolicitudVacacion[];
  solicitudesPerfil: ItemSolicitudPerfil[];
  contratos: ItemContrato[];
  diasPorRevisar: ItemDiaPorRevisar[];
  marcasApartadas: ItemMarcaApartada[];
  /** El periodo de pago abierto hoy, para medir los días por revisar contra su cierre. */
  periodo: PeriodoDePago | null;
  documentos: ItemDocumento[];
  bonosPorTransferir: ItemBonoPorTransferir[];
  feriados: ItemFeriado[];
  disciplina: ItemDisciplina[];
  conductaRegistrada: ItemConductaRegistrada[];
  casosTraspasados: ItemCasoTraspasado[];
  lecturasPendientes: ItemLecturaPendiente[];
  casos: ItemCaso[];
  /** Las pruebas de tres días abiertas (`fn_pruebas_abiertas`, 0536). */
  pruebas: FilaPrueba[];
  /** Las que se cerraron hace poco, para que DO se entere (`fn_pruebas_cierres_recientes`, 0538). */
  cierresPruebas: CierrePrueba[];
  /** Lo que contestan las tres consultas de seguros (0528), TAL CUAL: quién tiene hueco y qué piden se decide en `lib/admin/seguros.ts`. */
  seguros: FuentesSeguros;
  resumenAlertas: ResumenAlertas | null;
  /**
   * Módulos con al menos una consulta que falló. La pantalla NO los pinta
   * «Al día»: una lista vacía por un error dice «no hay nada», que es una
   * afirmación y no un hueco.
   */
  fallidas: ModuloBandeja[];
  /**
   * Las fuentes cuya consulta falló en ESTA lectura, también las que fallan calladas. La lectura siguiente las
   * vuelve a pedir aunque sea parcial y de otro tema: un corte de un segundo no puede dejar un módulo en «No se
   * pudo cargar» hasta la próxima lectura completa.
   */
  porReintentar: ClaveFuente[];
}

export const FUENTES_VACIAS: FuentesBandeja = {
  educacion: [], entregasEducacion: [], avisosFinEducacion: [], solicitudesEducacion: [], vacaciones: [], sinHorario: [],
  liquidacionesVencidas: [], revisiones: [], revisionesMovilidad: [], revisionesContrato: [],
  solicitudesVacaciones: [], solicitudesPerfil: [], contratos: [], diasPorRevisar: [], marcasApartadas: [],
  periodo: null, documentos: [], bonosPorTransferir: [], feriados: [], disciplina: [], conductaRegistrada: [], casosTraspasados: [], lecturasPendientes: [],
  casos: [], seguros: { equipo: [], polizas: [], cambios: [] }, pruebas: [], cierresPruebas: [], resumenAlertas: null, fallidas: [],
  porReintentar: [],
};

/**
 * Cuántos avisos por correo necesitan a una persona: los que fallaron las tres
 * veces (`fallidas_definitivas`) y los que caducaron sin salir (`caducadas`).
 * LO QUE SE REINTENTA SOLO NO CUENTA: una `atascada` (quedó a medio despachar
 * hace más de una hora) la recoge el próximo despacho sin que nadie haga nada,
 * así que ni enciende el menú ni entra al titular de la tarjeta Sistema; la
 * tarjeta, si está a la vista por otro motivo, la nombra como línea informativa.
 * Un corte transitorio de una hora no puede encender la Bandeja.
 *
 * Son AVISOS (la tarjeta Sistema dice «61 avisos»), no tareas: en la insignia
 * pesan 1 por problema, no 1 por aviso (ver `cuentaDeLaBandeja`).
 */
export function alertasConProblema(r: ResumenAlertas | null): number {
  return r ? (r.fallidas_definitivas ?? 0) + (r.caducadas ?? 0) : 0;
}

// ── Cargar ──────────────────────────────────────────────────────────────────

/**
 * Hasta cuántos días por revisar se piden. `fn_dias_por_revisar` corta en su
 * límite ANTES de devolver (0422), y la pantalla de Correcciones pide 50: con
 * ese tope, la Bandeja contaría de menos justo en un mes malo.
 */
const LIMITE_DIAS_POR_REVISAR = 1000;

/** Hacia atrás cuánto se buscan feriados trabajados: el plazo del descanso (30 días) con margen para lo que ya se pasó. */
const DIAS_ATRAS_FERIADOS = 120;

/**
 * Volver a leer solo ALGUNAS fuentes: las de `solo` se piden de nuevo y todo lo demás se copia de `anterior`.
 * Lo usa el panel cuando la base avisa un tema (`bandeja-temas.ts`): una marcación mueve los días por revisar, no
 * las pólizas de seguro.
 */
export interface LecturaParcial {
  solo: ReadonlySet<ParteBandeja>;
  anterior: FuentesBandeja;
}

/**
 * Pide todas las fuentes que este rol puede ver y tiene encendidas, en paralelo. Con `parcial`, solo las que ahí se nombran —y las
 * que fallaron la vez anterior—; el resto conserva lo que ya traía.
 *
 * Falla por sección, nunca entera: una consulta que falla deja su lista vacía,
 * anota el módulo en `fallidas` y avisa por `alFallar` (la pantalla lo muestra;
 * el menú lo calla, como el resto de sus contadores). Sin horario y la salud de
 * los correos siguen fallando en silencio incluso para la pantalla, como ya hacían.
 *
 * `fallidas` y lo que se avisa hablan de ESTA lectura. En una parcial no se arrastra un fallo viejo: lo que había
 * fallado se volvió a pedir, así que o se curó o falló de nuevo ahora.
 */
export async function traerFuentesBandeja(
  supabase: ClienteCayla,
  rol: string | null | undefined,
  alFallar: (que: string, error: unknown) => void = () => {},
  hoy: string = hoyLima(),
  parcial?: LecturaParcial,
  encendidos?: ModulosEncendidos,
): Promise<FuentesBandeja> {
  const f: FuentesBandeja = parcial
    ? { ...parcial.anterior, fallidas: [], porReintentar: [] }
    : { ...FUENTES_VACIAS, fallidas: [], porReintentar: [] };
  const toca = (clave: ClaveFuente) =>
    !parcial || parcial.solo.has(clave) || parcial.anterior.porReintentar.includes(clave);
  // La Bandeja junta lo de los demás módulos: lo que su rol tiene apagado no se pide (la base lo negaría igual, 0652).
  const suyos = new Set(modulosDeLaBandeja(rol, encendidos));
  const tareas: PromiseLike<void>[] = [];
  /** Esta fuente no contestó: la lectura siguiente la vuelve a pedir, sea del tema que sea. */
  const reintentar = (clave: ClaveFuente) => {
    if (!f.porReintentar.includes(clave)) f.porReintentar.push(clave);
  };
  const fallo = (clave: ClaveFuente, modulo: ModuloBandeja, que: string, error: unknown, callado = false) => {
    reintentar(clave);
    if (!f.fallidas.includes(modulo)) f.fallidas.push(modulo);
    if (!callado) alFallar(que, error);
  };
  // La consulta va como función y no ya armada: la que no toca ni siquiera se construye.
  const pedir = <T,>(
    clave: ClaveFuente, llamada: () => PromiseLike<{ data: unknown; error: unknown }>, modulo: ModuloBandeja, que: string,
    guardar: (xs: T[]) => void, callado = false,
  ) => {
    if (!toca(clave) || !suyos.has(modulo)) return;
    tareas.push(llamada().then(({ data, error }) => {
      // Vacía, y no lo que tenía: una lista vieja pintada sobre un error diría que se pudo mirar.
      if (error) { fallo(clave, modulo, que, error, callado); guardar([]); return; }
      guardar(Array.isArray(data) ? (data as T[]) : []);
    }));
  };
  /** Una fuente que se arma con varias consultas en cadena: si alguna falla, avisa por `fallo` y devuelve vacío. */
  const armar = <T,>(
    clave: ClaveFuente,
    traer: (falla: (modulo: ModuloBandeja, que: string, error: unknown) => void) => Promise<T[]>,
    guardar: (xs: T[]) => void,
  ) => {
    if (!toca(clave)) return;
    tareas.push(traer((modulo, que, error) => fallo(clave, modulo, que, error)).then(guardar));
  };

  if (puedeVerPlanilla(rol)) {
    pedir<ItemEntregaEducacion>("entregasEducacion", () => supabase.rpc("fn_educacion_entregas_pendientes"), "educacion", "las constancias de educación", (xs) => { f.entregasEducacion = xs; });
    pedir<ItemAvisoFinEducacion>("avisosFinEducacion", () => supabase.rpc("fn_educacion_avisos_fin_pendientes"), "educacion", "los avisos de educación", (xs) => { f.avisosFinEducacion = xs; });
    pedir<ItemSolicitudEducacion>("solicitudesEducacion", () => supabase.rpc("fn_educacion_solicitudes_pendientes"), "educacion", "las solicitudes de apoyo educativo", (xs) => { f.solicitudesEducacion = xs; });
    pedir<FilaEducacionBandeja>("educacion", () => supabase.rpc("fn_educacion_situacion"), "educacion", "educación", (xs) => { f.educacion = xs.filter(esEducacionParaSaber); });
    pedir<ItemSolicitudVacacion>("solicitudesVacaciones", () => supabase.rpc("fn_solicitudes_vacaciones", { p_solo_pendientes: true }), "ausencias", "solicitudes de vacaciones", (xs) => { f.solicitudesVacaciones = xs; });
    pedir<ItemLiquidacion>("liquidacionesVencidas", () => supabase.rpc("fn_liquidaciones_vencidas_bandeja"), "liquidaciones", "liquidaciones vencidas", (xs) => { f.liquidacionesVencidas = xs.filter(esLiquidacionParaBandeja); });
  }

  if (puedeDecidirPrueba(rol)) {
    pedir<FilaPrueba>("pruebas", () => supabase.rpc("fn_pruebas_abiertas"), "pruebas", "las preselecciones de tres días", (xs) => { f.pruebas = xs; });
  }
  // Los cierres recientes son para ENTERARSE: DO ve cada «no apto» y cada «se retiró» que
  // una líder decidió sola (decidido con Felipe el 2026-10-19). La líder no se avisa a sí
  // misma. Se usa el mismo permiso que ve plata porque el cierre decide cómo se da de baja a alguien y qué se le paga.
  if (puedeVerPlanilla(rol)) {
    pedir<CierrePrueba>("cierresPruebas", () => supabase.rpc("fn_pruebas_cierres_recientes", { p_horas: 48 }), "pruebas", "los cierres de preselección", (xs) => { f.cierresPruebas = xs; });
  }

  if (puedeVerCasos(rol)) {
    pedir<ItemCaso>("casos", () => supabase.rpc("fn_reportes_bandeja"), "casos", "los casos de Reportes", (xs) => { f.casos = xs; });
  }

  if (puedeOperarEquipo(rol)) {
    pedir<ItemVacacion>("vacaciones", () => supabase.rpc("fn_vacaciones_por_vencer", { p_dias: 60, p_as_of: null }), "ausencias", "vacaciones por vencer", (xs) => { f.vacaciones = xs; });
    pedir<ItemSinHorario>("sinHorario", () => supabase.rpc("fn_personas_sin_horario_vigente", { p_dias: 60 }), "horarios", "personas sin horario", (xs) => { f.sinHorario = xs; }, true);
    pedir<ItemRevision>("revisiones", () => supabase.rpc("fn_revisiones_pedidas", { p_solo_pendientes: true }), "correcciones", "revisiones pedidas", (xs) => { f.revisiones = xs; });
    pedir<ItemSolicitudPerfil>("solicitudesPerfil", () => supabase.rpc("fn_solicitudes_perfil_pendientes"), "datos_personales", "solicitudes de perfil", (xs) => { f.solicitudesPerfil = xs; });
    pedir<ItemDiaPorRevisar>("diasPorRevisar", () => supabase.rpc("fn_dias_por_revisar", { p_limite: LIMITE_DIAS_POR_REVISAR }), "correcciones", "días por revisar", (xs) => { f.diasPorRevisar = xs; });
    pedir<ItemMarcaApartada>("marcasApartadas", () => supabase.rpc("fn_marcas_apartadas"), "correcciones", "marcas apartadas", (xs) => { f.marcasApartadas = xs; });
    // El periodo que se va a pagar. LEÍDO, nunca calculado: va del 29 al 28 y
    // eso vive en la tabla. Sin él, los días por revisar quedan «Sin plazo».
    if (toca("periodo")) {
      tareas.push(
        supabase.from("periodos_planilla").select("fecha_ini, fecha_fin")
          .lte("fecha_ini", hoy).gte("fecha_fin", hoy).maybeSingle()
          .then(({ data, error }) => {
            if (error) reintentar("periodo");
            f.periodo = (data as PeriodoDePago | null) ?? null;
          }),
      );
    }
  }

  if (puedeOperarEquipo(rol) && suyos.has("disciplina")) {
    armar("disciplina", (falla) => traerDisciplina(supabase, falla), (xs) => { f.disciplina = xs; });
    if (recibeAvisoDeConductaRegistrada(rol)) {
      armar("conductaRegistrada", (falla) => traerConductaRegistrada(supabase, falla), (xs) => { f.conductaRegistrada = xs; });
    }
    if (recibeAvisoDeLecturaPendiente(rol)) {
      armar("lecturasPendientes", (falla) => traerLecturasPendientes(supabase, falla), (xs) => { f.lecturasPendientes = xs; });
    }
    if (esRolEncargada(rol)) {
      armar("casosTraspasados", (falla) => traerCasosTraspasados(supabase, falla), (xs) => { f.casosTraspasados = xs; });
    }
  }

  if (puedeGestionarCatalogos(rol)) {
    pedir<ItemRevisionMovilidad>("revisionesMovilidad", () => supabase.rpc("fn_movilidad_revisiones_pedidas", { p_solo_pendientes: true }), "documentacion", "revisiones de movilidad pedidas", (xs) => { f.revisionesMovilidad = xs; });
    pedir<ItemDocumento>("documentos", () => supabase.rpc("fn_documentos_tablero"), "documentacion", "la documentación", (xs) => {
      f.documentos = xs.filter((d) => { const p = pendientesDeDocumento(d); return p.ruta !== null || p.bono; });
    });
    pedir<ItemBonoPorTransferir>("bonosPorTransferir", () => supabase.rpc("fn_bonos_por_transferir"), "documentacion", "los bonos de cumpleaños por transferir", (xs) => { f.bonosPorTransferir = xs; });
    pedir<ItemFeriado>(
      "feriados", () => supabase.rpc("fn_feriados_laborados", { p_desde: sumarDias(hoy, -DIAS_ATRAS_FERIADOS), p_hasta: hoy }),
      "feriados", "los feriados trabajados", (xs) => { f.feriados = xs.filter(esFeriadoParaBandeja); },
    );
  }

  if (puedeGestionarSeguros(rol)) {
    // Tres consultas, un módulo. Cada una asigna una copia nueva de `f.seguros`: el objeto
    // de partida es el de `FUENTES_VACIAS` (o el de la lectura anterior), compartido, y no se escribe adentro.
    // Si alguna falla, las otras valen lo que cargaron: una que falta nunca inventa un hueco
    // (el hueco lo dice `fn_seguros_equipo`), solo deja de avisar de lo suyo.
    pedir<FilaEquipoSeguro>("segurosEquipo", () => supabase.rpc("fn_seguros_equipo"), "seguros", "los seguros del equipo", (xs) => { f.seguros = { ...f.seguros, equipo: xs }; });
    pedir<Poliza>("segurosPolizas", () => supabase.rpc("fn_seguros_tablero"), "seguros", "las pólizas de seguro", (xs) => { f.seguros = { ...f.seguros, polizas: xs }; });
    pedir<CambioSeguro>("segurosCambios", () => supabase.rpc("fn_seguros_cambios", { p_solo_pendientes: true }), "seguros", "los cambios de seguro", (xs) => { f.seguros = { ...f.seguros, cambios: xs }; });
  }

  if (puedeGestionarContratos(rol)) {
    pedir<ItemRevisionContrato>("revisionesContrato", () => supabase.rpc("fn_contrato_revisiones_pedidas", { p_solo_pendientes: true }), "contratos", "revisiones de contrato pedidas", (xs) => { f.revisionesContrato = xs; });
    pedir<ItemContrato>("contratos", () => supabase.rpc("fn_contratos_tablero"), "contratos", "los contratos", (xs) => {
      f.contratos = xs.filter((c) => ESTADOS_CONTRATO_PENDIENTE.has(c.estado));
    });
  }

  if (puedeVerSaludDeAlertas(rol) && toca("resumenAlertas")) {
    tareas.push(supabase.rpc("fn_alertas_despacho_resumen").then(({ data, error }) => {
      if (error) reintentar("resumenAlertas");
      f.resumenAlertas = error || !data ? null : (data as unknown as ResumenAlertas);
    }));
  }

  await Promise.all(tareas);
  return f;
}

/**
 * Los documentos disciplinarios que piden algo. No hay RPC que los liste con
 * su sede: la pantalla de Disciplina lee la tabla y cruza la sede por su lado,
 * y esto hace lo mismo. La RLS de la tabla ya le da a la encargada solo su sede.
 */
async function traerDisciplina(
  supabase: ClienteCayla,
  fallo: (modulo: ModuloBandeja, que: string, error: unknown) => void,
): Promise<ItemDisciplina[]> {
  const [docs, cfg] = await Promise.all([
    supabase.from("expediente_disciplinario")
      .select("id, persona_id, nivel, estado, creado_at, firmado_at, entregado_at, medio_entrega, cargos_comunicados_at, descargo_vence_at, descargo_acogido, resuelto_at")
      .in("estado", ["borrador", "firmado", "entregado"]),
    supabase.from("configuracion").select("valor").eq("clave", "disciplina_descargo_previo").maybeSingle(),
  ]);
  if (docs.error) { fallo("disciplina", "los documentos disciplinarios", docs.error); return []; }
  // Sin conversión forzada, a propósito: el tipo de cada fila sale del `select`
  // de arriba, y `pasoDisciplina` exige las columnas que lee su regla. Si una
  // migración le suma una columna a la regla, esta línea deja de compilar en vez
  // de pasarle un `undefined` (ver `CamposDeEntregado`).
  const filas = docs.data ?? [];
  if (filas.length === 0) return [];
  // Mismo criterio que la pantalla: solo un `false` explícito apaga el descargo previo.
  const exigeDescargo = (cfg.data?.valor as unknown) !== false;

  const entregados = filas.filter((d) => d.estado === "entregado").map((d) => d.id);
  const personaIds = Array.from(new Set(filas.map((d) => d.persona_id)));
  const [adj, per, sed] = await Promise.all([
    entregados.length > 0
      ? supabase.from("expediente_adjuntos").select("documento_id, tipo").in("documento_id", entregados)
      : Promise.resolve({ data: [], error: null }),
    supabase.from("personas").select("id, nombres, apellidos, sede_base_id").in("id", personaIds),
    supabase.from("sedes").select("id, codigo"),
  ]);
  if (adj.error || per.error) { fallo("disciplina", "los documentos disciplinarios", adj.error ?? per.error); return []; }

  // Solo `documento_id` y `tipo`: es lo que pide el select y lo único que mira la regla.
  const adjuntosDe = new Map<string, PapelArchivado[]>();
  for (const a of adj.data ?? []) {
    adjuntosDe.set(a.documento_id, [...(adjuntosDe.get(a.documento_id) ?? []), a]);
  }
  const codigoSede = new Map(((sed.data ?? []) as { id: string; codigo: string }[]).map((s) => [s.id, s.codigo] as const));
  const personas = new Map(((per.data ?? []) as { id: string; nombres: string; apellidos: string; sede_base_id: string | null }[])
    .map((p) => [p.id, { nombre: `${p.nombres} ${p.apellidos}`, sede: (p.sede_base_id && codigoSede.get(p.sede_base_id)) || "—" }] as const));

  const ahora = new Date();
  const items: ItemDisciplina[] = [];
  for (const d of filas) {
    const paso = pasoDisciplina(d, adjuntosDe.get(d.id) ?? [], exigeDescargo, ahora);
    const p = personas.get(d.persona_id);
    if (!paso || !p) continue;
    items.push({
      id: d.id, persona_id: d.persona_id, persona: p.nombre, sede: p.sede, nivel: d.nivel,
      creado_at: d.creado_at, firmado_at: d.firmado_at, entregado_at: d.entregado_at, descargo_vence_at: d.descargo_vence_at,
      paso,
    });
  }
  return items;
}

/**
 * Hasta cuándo atrás se avisa una falta registrada. No es un plazo legal: es
 * para que una persona nueva en DO no herede como «por ver» todo el historial.
 * Un documento de hace más de tres meses ya no se puede «tomar a tiempo».
 */
const DIAS_AVISO_CONDUCTA = 90;

/** Los nombres de las personas y el código de su sede, para las filas de la Bandeja. */
async function nombresYSedes(supabase: ClienteCayla, ids: string[]) {
  const [per, sed] = await Promise.all([
    supabase.from("personas").select("id, nombres, apellidos, rol, sede_base_id").in("id", ids),
    supabase.from("sedes").select("id, codigo"),
  ]);
  const codigo = new Map(((sed.data ?? []) as { id: string; codigo: string }[]).map((x) => [x.id, x.codigo] as const));
  const personas = new Map(((per.data ?? []) as { id: string; nombres: string; apellidos: string; rol: string; sede_base_id: string | null }[])
    .map((p) => [p.id, { nombre: `${p.nombres} ${p.apellidos}`, rol: p.rol, sede: (p.sede_base_id && codigo.get(p.sede_base_id)) || "—" }] as const));
  return { personas, error: per.error };
}

/**
 * Para la líder DO: las faltas de conducta que registraron las líderes de
 * equipo y que ella todavía no abrió. Lo que ya tomó no se avisa: si lo tomó,
 * lo vio.
 */
async function traerConductaRegistrada(
  supabase: ClienteCayla,
  fallo: (modulo: ModuloBandeja, que: string, error: unknown) => void,
): Promise<ItemConductaRegistrada[]> {
  const desde = new Date(Date.now() - DIAS_AVISO_CONDUCTA * 864e5).toISOString();
  const [docs, vistos, rot] = await Promise.all([
    supabase.from("expediente_disciplinario")
      .select("id, persona_id, nivel, creado_at, creado_por, falta_rit_version, falta_numeral, falta_literal, tomado_por")
      .eq("tipo_causal", "conducta").neq("estado", "anulado").is("tomado_por", null).gte("creado_at", desde),
    supabase.from("bandeja_vistos").select("item_id").eq("tipo_item", "conducta_registrada"),
    supabase.from("faltas_rotulos").select("rit_version, numeral, literal, rotulo"),
  ]);
  if (docs.error || vistos.error) { fallo("disciplina", "las faltas registradas por las líderes", docs.error ?? vistos.error); return []; }
  const visto = new Set(((vistos.data ?? []) as { item_id: string }[]).map((v) => v.item_id));
  const filas = ((docs.data ?? []) as Array<{ id: string; persona_id: string; nivel: string; creado_at: string; creado_por: string;
    falta_rit_version: number | null; falta_numeral: string | null; falta_literal: string | null }>).filter((d) => !visto.has(d.id));
  if (filas.length === 0) return [];
  const { personas, error } = await nombresYSedes(supabase, Array.from(new Set(filas.flatMap((d) => [d.persona_id, d.creado_por]))));
  if (error) { fallo("disciplina", "las faltas registradas por las líderes", error); return []; }
  const rotulo = new Map(((rot.data ?? []) as { rit_version: number; numeral: string; literal: string; rotulo: string }[])
    .map((r) => [`${Number(r.rit_version)}:${r.numeral}.${r.literal}`, r.rotulo] as const));
  return filas
    .filter((d) => esRolEncargada(personas.get(d.creado_por)?.rol))
    .map((d) => {
      const cita = d.falta_numeral && d.falta_literal ? `${d.falta_numeral} ${d.falta_literal})` : "";
      const nombre = rotulo.get(`${Number(d.falta_rit_version)}:${d.falta_numeral}.${d.falta_literal}`);
      return {
        id: d.id, persona_id: d.persona_id, persona: personas.get(d.persona_id)?.nombre ?? "—",
        sede: personas.get(d.persona_id)?.sede ?? "—", nivel: d.nivel, creado_at: d.creado_at,
        creador: personas.get(d.creado_por)?.nombre ?? "Una líder de equipo",
        falta: nombre ? `${nombre} (${cita})` : cita,
      };
    });
}

/**
 * Para la líder de equipo: lo que DO hizo con los casos que ella inició —los
 * tomó o se los devolvió— y que ella todavía no abrió. Uno por caso: el último
 * traspaso dice dónde está hoy.
 */
async function traerCasosTraspasados(
  supabase: ClienteCayla,
  fallo: (modulo: ModuloBandeja, que: string, error: unknown) => void,
): Promise<ItemCasoTraspasado[]> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return [];
  const { data: yo } = await supabase.from("personas").select("id").eq("auth_user_id", u.user.id).maybeSingle();
  if (!yo) return [];
  const { data: mios, error: eM } = await supabase.from("expediente_disciplinario")
    .select("id, persona_id").eq("creado_por", (yo as { id: string }).id);
  if (eM) { fallo("disciplina", "los casos que tomó Desarrollo Organizacional", eM); return []; }
  const docs = new Map(((mios ?? []) as { id: string; persona_id: string }[]).map((d) => [d.id, d.persona_id] as const));
  if (docs.size === 0) return [];
  const [tr, vistos] = await Promise.all([
    supabase.from("expediente_traspasos").select("id, expediente_id, accion, motivo, hecho_at")
      .in("expediente_id", Array.from(docs.keys())).order("hecho_at", { ascending: false }),
    supabase.from("bandeja_vistos").select("item_id").eq("tipo_item", "caso_traspasado"),
  ]);
  if (tr.error || vistos.error) { fallo("disciplina", "los casos que tomó Desarrollo Organizacional", tr.error ?? vistos.error); return []; }
  const visto = new Set(((vistos.data ?? []) as { item_id: string }[]).map((v) => v.item_id));
  // El último de cada caso (vienen del más nuevo al más viejo), y solo si no lo vio.
  const ultimo = new Map<string, { id: string; expediente_id: string; accion: "tomar" | "devolver"; motivo: string; hecho_at: string }>();
  for (const t of (tr.data ?? []) as Array<{ id: string; expediente_id: string; accion: "tomar" | "devolver"; motivo: string; hecho_at: string }>) {
    if (!ultimo.has(t.expediente_id)) ultimo.set(t.expediente_id, t);
  }
  const pendientes = [...ultimo.values()].filter((t) => !visto.has(t.id));
  if (pendientes.length === 0) return [];
  const { personas } = await nombresYSedes(supabase, pendientes.map((t) => docs.get(t.expediente_id)!));
  return pendientes.map((t) => {
    const pid = docs.get(t.expediente_id)!;
    return { ...t, persona_id: pid, persona: personas.get(pid)?.nombre ?? "—", sede: personas.get(pid)?.sede ?? "—" };
  });
}

/**
 * Para la líder DO: lo entregado en papel hace más de una semana que su persona
 * no ha dejado constancia de haber leído (0516, decidido el 2026-10-06).
 *
 * El filtro grueso va en la consulta y la regla fina en `lecturaPendienteParaAviso`,
 * la misma que muestra el caso: lo recibido por Info no cuenta (recibir ya es la
 * constancia), ni lo que la persona firmó, ni lo de más de doce meses, que ya no
 * pesa y por eso `fn_mi_disciplina` tampoco le pide leerlo.
 */
async function traerLecturasPendientes(
  supabase: ClienteCayla,
  fallo: (modulo: ModuloBandeja, que: string, error: unknown) => void,
): Promise<ItemLecturaPendiente[]> {
  const ahora = new Date();
  const hace12m = new Date(ahora); hace12m.setUTCMonth(hace12m.getUTCMonth() - 12);
  const { data: docs, error } = await supabase.from("expediente_disciplinario")
    .select("id, persona_id, nivel, estado, medio_entrega, entregado_at, firma_sancionado_confirmada_at")
    .eq("estado", "entregado").neq("medio_entrega", "digital")
    .in("nivel", ["verbal", "amonestacion", "suspension"])
    .gte("entregado_at", hace12m.toISOString());
  if (error) { fallo("disciplina", "los documentos sin leer", error); return []; }
  const filas = docs ?? [];
  if (filas.length === 0) return [];

  const { data: lect, error: eL } = await supabase.from("lecturas_memo")
    .select("expediente_id, abierto_at, leido_at").in("expediente_id", filas.map((d) => d.id));
  if (eL) { fallo("disciplina", "las constancias de lectura", eL); return []; }
  const lecturas = new Map(((lect ?? []) as LecturaMemo[]).map((l) => [l.expediente_id, l] as const));

  const pendientes = filas.filter((d) => lecturaPendienteParaAviso(d, lecturas.get(d.id), ahora));
  if (pendientes.length === 0) return [];
  const { personas, error: eP } = await nombresYSedes(supabase, Array.from(new Set(pendientes.map((d) => d.persona_id))));
  if (eP) { fallo("disciplina", "los documentos sin leer", eP); return []; }

  return pendientes.map((d) => ({
    id: d.id, persona_id: d.persona_id,
    persona: personas.get(d.persona_id)?.nombre ?? "—", sede: personas.get(d.persona_id)?.sede ?? "—",
    nivel: d.nivel, entregado_at: d.entregado_at!,
    dias: Math.floor((ahora.getTime() - Date.parse(d.entregado_at!)) / 864e5),
    abierto: Boolean(lecturas.get(d.id)),
  }));
}

// ── Armar ───────────────────────────────────────────────────────────────────

/** Los tipos que llevan «Nuevo desde tu última visita» (bandeja_vistos, 0436/0450). */
export type TipoItemVisto =
  | "revision" | "revision_movilidad" | "revision_contrato"
  | "solicitud_vacacion" | "solicitud_perfil"
  | "entrega_educacion" | "aviso_fin_educacion" | "solicitud_educacion";

export type TipoPendiente =
  | TipoItemVisto | "educacion" | "vacaciones_por_vencer" | "sin_horario" | "liquidacion_vencida"
  | "contrato" | "dia_por_revisar" | "marca_apartada" | "documento_ruta" | "documento_bono" | "bono_por_transferir"
  | "feriado" | "disciplina" | "caso" | "conducta_registrada" | "caso_traspasado" | "lectura_pendiente"
  | "seguro_sin_poliza" | "seguro_por_vencer" | "seguro_poliza_vencida" | "seguro_papeleo" | "seguro_baja" | "seguro_cambio_baja" | "seguro_cambio_alta"
  | "prueba" | "prueba_cierre";

/**
 * Un pendiente, sea del tipo que sea. Quién, qué, dónde, de qué módulo, cuándo
 * y qué hacer ahora: las seis preguntas de una fila de la Bandeja.
 */
export interface Pendiente {
  clave: string;
  tipo: TipoPendiente;
  itemId: string;
  personaId: string | null;
  /** Una fila de varias sedes: el filtro de sede la encuentra en cada una (`sede` dice «Varias sedes»). */
  sedes?: readonly string[];
  persona: string;
  sede: string;
  modulo: ModuloBandeja;
  titulo: string;
  detalle: string | null;
  urgencia: Urgencia;
  /** «aqui» se resuelve desplegando la fila; «afuera» lleva a su módulo. */
  resolucion: "aqui" | "afuera";
  /** Para «afuera»: el verbo y a dónde. */
  ir: { texto: string; href: string } | null;
  /** Para «aqui»: un enlace de contexto dentro del desplegable. */
  contexto: { texto: string; href: string } | null;
  nuevo: boolean;
  /** Fecha de cese ya cumplida, o null. */
  cesoEl: string | null;
}

/** Cómo se llama en pantalla cada columna que alguien puede pedir cambiar. */
export const ROTULO_DE_CAMPO: Record<string, string> = {
  celular: "Celular", direccion: "Dirección",
  emergencia_nombre: "Contacto de emergencia", emergencia_vinculo: "Vínculo del contacto", emergencia_telefono: "Teléfono del contacto",
  estado_civil: "Estado civil", grado_instruccion: "Grado de instrucción", hijos_menores: "Hijos menores a cargo",
  entidad_bancaria: "Banco", numero_cuenta: "N.° de cuenta",
  tipo_documento: "Tipo de documento", documento: "Documento",
  nombres: "Nombres", apellidos: "Apellidos", nombre_dni: "Nombre oficial", fecha_nacimiento: "Fecha de nacimiento", genero: "Género",
  discapacidad: "Discapacidad", discapacidad_conadis: "N.° de CONADIS", cuspp: "CUSPP",
  vinculo: "Vínculo", essalud: "EsSalud", vida_ley: "Vida Ley",
  foto_dni_anverso_ruta: "Anverso del DNI", foto_dni_reverso_ruta: "Reverso del DNI",
};
const rotuloDeCampo = (k: string): string => ROTULO_DE_CAMPO[k] ?? k.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());

/** La base guarda el pedido en jsonb, que ordena las claves por su largo: «N.° de cuenta» salía antes que «Banco». */
const ORDEN_DE_CAMPO = Object.keys(ROTULO_DE_CAMPO);
const clavesEnOrden = (v: Record<string, unknown>): string[] => {
  const lugar = (k: string) => { const i = ORDEN_DE_CAMPO.indexOf(k); return i === -1 ? ORDEN_DE_CAMPO.length : i; };
  return Object.keys(v).sort((a, b) => lugar(a) - lugar(b));
};

const LISTAS: Record<string, Record<string, string>> = {
  estado_civil: ESTADO_CIVIL_LABELS, grado_instruccion: GRADO_INSTRUCCION_LABELS, genero: GENERO_LABELS, tipo_documento: TIPO_DOCUMENTO_LABEL,
  vinculo: VINCULO_DERECHOHABIENTE_LABELS,
};

/** Un valor del pedido, en palabras. `null` si no hay nada escrito. Una ruta de archivo se anuncia como imagen (0401), nunca se muestra. */
function valorEnPalabras(k: string, val: unknown): string | null {
  if (val === null || val === undefined || val === "") return null;
  if (typeof val === "boolean") return val ? "Sí" : "No";
  if (k.endsWith("_ruta") || (typeof val === "string" && val.startsWith("solicitud/"))) return "Imagen adjunta";
  if (k === "fecha_nacimiento") return fechaConAnio(String(val));
  return LISTAS[k]?.[String(val)] ?? String(val);
}

/** `antes`: `null` es «estaba vacío»; `undefined`, que el pedido no guardó qué había (un familiar nuevo es siempre un alta). */
export interface CambioDePerfil { rotulo: string; antes: string | null | undefined; ahora: string | null; cambia: boolean }

/** Lo que alguien pide cambiar de su ficha, dato por dato. Con esto se aprueba, entre otras cosas, a qué cuenta se le paga. */
export function cambiosDePerfil(anterior: Record<string, unknown>, propuesto: Record<string, unknown>): CambioDePerfil[] {
  return clavesEnOrden(propuesto).map((k) => {
    const antes = k in anterior ? valorEnPalabras(k, anterior[k]) : undefined;
    const ahora = valorEnPalabras(k, propuesto[k]);
    // Se comparan los valores guardados, no lo escrito: dos fotos distintas se leen las dos «Imagen adjunta».
    const cambia = (anterior[k] ?? "") !== (propuesto[k] ?? "");
    return { rotulo: rotuloDeCampo(k), antes, ahora, cambia };
  });
}

/** Lo mismo en una línea, para la fila de la lista: «Celular: 987654321, Dirección: Av. Uno 123». */
export function resumenValorPerfil(v: Record<string, unknown>): string {
  const partes = clavesEnOrden(v).flatMap((k) => {
    const texto = valorEnPalabras(k, v[k]);
    return texto === null ? [] : [`${rotuloDeCampo(k)}: ${texto}`];
  });
  return partes.length === 0 ? "Sin datos" : partes.join(", ");
}

/** Un timestamptz → «3 de setiembre», en el día de Lima. */
export function diaLima(ts: string): string {
  return diaYMes(fechaLima(ts));
}

function rangoVacaciones(s: ItemSolicitudVacacion): string {
  const rango = s.fecha_inicio === s.fecha_fin
    ? `el ${diaYMes(s.fecha_inicio)}`
    : `del ${diaYMes(s.fecha_inicio)} al ${diaYMes(s.fecha_fin)}`;
  return `Vacaciones ${rango} · ${s.dias} día${s.dias === 1 ? "" : "s"}`;
}

function textoContrato(c: ItemContrato): { titulo: string; detalle: string | null; accion: string } {
  switch (c.estado) {
    case "desnaturalizado": return { titulo: "Marcó después del fin de su contrato", detalle: "Riesgo de desnaturalización (art. 77): puede considerarse indefinido", accion: "Ver contrato" };
    case "vencido": return { titulo: "Contrato vencido", detalle: null, accion: "Renovar contrato" };
    case "por_vencer": return { titulo: "Contrato por vencer", detalle: null, accion: "Preparar renovación" };
    case "sin_firmar": return { titulo: "Contrato pendiente de firma", detalle: null, accion: "Registrar firma" };
    case "tramite_pendiente":
      // Desde la 0470 este estado solo significa "falta la copia": comunicar
      // el contrato al MTPE ya no es trámite de nadie (D. Leg. 1246).
      return { titulo: "Falta entregar la copia del contrato", detalle: null, accion: "Registrar entrega" };
    default: return { titulo: "Sin contrato registrado", detalle: null, accion: "Registrar contrato" };
  }
}

/** Por qué Correcciones apartó un día (`motivo` de `fn_dias_por_revisar`, 0384). */
const MOTIVO_DIA: Record<string, string> = {
  secuencia_imposible: "Marcas en un orden imposible",
  auto_cierre_sin_confirmar: "Cierre automático sin confirmar",
  sello_sin_levantar: "Día marcado para revisar",
  // 0547: el sello no viene de un día roto, viene de que el GRUPO de esa
  // persona ya se pagó con el periodo todavía abierto. Se nombra aparte porque
  // la acción es otra: no se corrige el día, se reabre el pago.
  grupo_pagado_periodo_abierto: "Su grupo ya se pagó: las horas están bloqueadas",
};

function textoDisciplina(d: ItemDisciplina, hoy: string): { titulo: string; accion: string; urgencia: Urgencia; href: string } {
  const nivel = (NIVEL_DISCIPLINARIO_LABELS as Record<string, string>)[d.nivel] ?? d.nivel;
  const entregar = "/admin/disciplina#entregados";
  // `#doc-ID` abre el expediente de ESE documento (la pantalla lo resuelve al cargar);
  // sin ancla, el enlace aterrizaba en la lista y había que buscarlo a mano.
  const abrir = `/admin/disciplina#doc-${d.id}`;
  switch (d.paso) {
    case "comunicar": return { titulo: `${nivel}: falta comunicar los cargos`, accion: "Comunicar cargos", urgencia: urgenciaEspera(d.creado_at, hoy), href: abrir };
    case "esperando": return { titulo: `${nivel}: esperando el descargo`, accion: "Ver expediente", urgencia: d.descargo_vence_at ? urgenciaDescargo(d.descargo_vence_at, hoy) : urgenciaEspera(d.creado_at, hoy), href: abrir };
    case "valorar": return { titulo: `${nivel}: descargo por valorar`, accion: "Valorar descargo", urgencia: urgenciaEspera(d.descargo_vence_at ?? d.creado_at, hoy), href: abrir };
    case "firmar": return { titulo: `${nivel} lista para firmar`, accion: "Firmar", urgencia: urgenciaEspera(d.creado_at, hoy), href: abrir };
    case "entregar": return { titulo: `${nivel} firmada, sin entregar`, accion: "Registrar entrega", urgencia: urgenciaEspera(d.firmado_at ?? d.creado_at, hoy), href: entregar };
    case "cargo": return { titulo: `${nivel} entregada, sin cargo firmado`, accion: "Subir cargo", urgencia: urgenciaEspera(d.entregado_at ?? d.creado_at, hoy), href: entregar };
    case "resolver": return { titulo: `${nivel}: falta resolver`, accion: "Resolver", urgencia: urgenciaEspera(d.entregado_at ?? d.creado_at, hoy), href: entregar };
    default: return { titulo: `${nivel}: falta el cargo y resolver`, accion: "Completar", urgencia: urgenciaEspera(d.entregado_at ?? d.creado_at, hoy), href: entregar };
  }
}

/**
 * Todas las fuentes en una lista, ordenada por urgencia.
 *
 * `ceses` y `vistos` son opcionales porque el contador no los necesita: quién
 * cesó cambia el GRUPO de un pendiente, no si cuenta; y «Nuevo» no cambia nada
 * del número.
 */
export function armarPendientes(
  f: FuentesBandeja,
  { hoy = hoyLima(), ceses = new Map<string, string>(), vistos = new Set<string>() }:
    { hoy?: string; ceses?: Map<string, string>; vistos?: Set<string> } = {},
): Pendiente[] {
  const lista: Pendiente[] = [];
  const agregar = (p: Omit<Pendiente, "cesoEl" | "nuevo">, visto?: TipoItemVisto) => {
    const cese = p.personaId ? ceses.get(p.personaId) : undefined;
    const cesoEl = cese && cese <= hoy ? cese : null;
    lista.push({
      ...p,
      cesoEl,
      urgencia: cesoEl ? conCese(p.urgencia) : p.urgencia,
      nuevo: visto ? !vistos.has(`${visto}:${p.itemId}`) : false,
    });
  };

  for (const r of f.revisiones) {
    agregar({
      clave: `revision:${r.id}`, tipo: "revision", itemId: r.id, personaId: r.persona_id,
      persona: r.nombre, sede: r.sede, modulo: "correcciones",
      titulo: `Pidió revisar su ${diaYMes(r.fecha)}`, detalle: `«${r.comentario}»`,
      urgencia: urgenciaEspera(r.pedida_at, hoy), resolucion: "aqui", ir: null,
      contexto: { texto: "Abrir ese día en Correcciones", href: `/admin/correcciones?persona=${r.persona_id}&fecha=${r.fecha}` },
    }, "revision");
  }
  for (const r of f.revisionesMovilidad) {
    agregar({
      clave: `revision_movilidad:${r.id}`, tipo: "revision_movilidad", itemId: r.id, personaId: r.persona_id,
      persona: r.nombre, sede: r.sede ?? "—", modulo: "documentacion",
      titulo: "Pidió revisar su declaración de ruta", detalle: `«${r.motivo}»`,
      urgencia: urgenciaEspera(r.pedida_at, hoy), resolucion: "aqui", ir: null,
      contexto: { texto: "Abrir su ruta en Documentación", href: `/admin/documentacion?persona=${r.persona_id}` },
    }, "revision_movilidad");
  }
  for (const r of f.revisionesContrato) {
    agregar({
      clave: `revision_contrato:${r.id}`, tipo: "revision_contrato", itemId: r.id, personaId: r.persona_id,
      persona: r.nombre, sede: r.sede ?? "—", modulo: "contratos",
      titulo: "Pidió revisar su contrato", detalle: `«${r.motivo}»`,
      urgencia: urgenciaEspera(r.pedida_at, hoy), resolucion: "aqui", ir: null,
      contexto: { texto: "Abrir su contrato en Contratos", href: `/admin/contratos?persona=${r.persona_id}` },
    }, "revision_contrato");
  }
  for (const s of f.solicitudesVacaciones) {
    agregar({
      clave: `solicitud_vacacion:${s.id}`, tipo: "solicitud_vacacion", itemId: s.id, personaId: s.persona_id,
      persona: s.nombre, sede: s.sede, modulo: "ausencias",
      titulo: rangoVacaciones(s),
      detalle: s.comentario ? `«${s.comentario}» · pedidas el ${diaLima(s.pedida_at)}` : `Pedidas el ${diaLima(s.pedida_at)}`,
      urgencia: urgenciaInicio(s.fecha_inicio, hoy), resolucion: "aqui", ir: null, contexto: null,
    }, "solicitud_vacacion");
  }
  for (const s of f.solicitudesPerfil) {
    const n = s.rutas_adjuntas.length;
    agregar({
      clave: `solicitud_perfil:${s.id}`, tipo: "solicitud_perfil", itemId: s.id, personaId: s.persona_id,
      persona: s.nombre, sede: s.sede, modulo: "datos_personales",
      titulo: `Cambio de ${s.etiqueta.toLowerCase()}`,
      detalle: n > 0 ? `Con ${n} documento${n === 1 ? "" : "s"} adjunto${n === 1 ? "" : "s"}` : resumenValorPerfil(s.valor_propuesto),
      urgencia: urgenciaEspera(s.creada_at, hoy), resolucion: "aqui", ir: null,
      contexto: { texto: "Ver su ficha", href: `/admin/personas/${s.persona_id}` },
    }, "solicitud_perfil");
  }
  // ⇩ 0450 ⇩ UNA entrega = UN pendiente, y su botón abre ESA entrega.
  for (const e of f.entregasEducacion) {
    agregar({
      clave: `entrega_educacion:${e.id}`, tipo: "entrega_educacion", itemId: e.id, personaId: e.persona_id,
      persona: e.persona, sede: e.sede, modulo: "educacion",
      titulo: e.es_reenvio ? "Constancia educativa corregida, pendiente de revisión" : "Constancia educativa pendiente de revisión",
      detalle: `${e.institucion} · pago del ${diaYMes(e.fecha_pago)} · ${e.archivos} archivo${e.archivos === 1 ? "" : "s"} · enviada el ${diaLima(e.enviada_at)}`,
      urgencia: urgenciaEspera(e.enviada_at, hoy), resolucion: "afuera",
      ir: { texto: "Revisar", href: `/admin/educacion?entrega=${e.id}` }, contexto: null,
    }, "entrega_educacion");
  }
  for (const a of f.avisosFinEducacion) {
    agregar({
      clave: `aviso_fin_educacion:${a.id}`, tipo: "aviso_fin_educacion", itemId: a.id, personaId: a.persona_id,
      persona: a.persona, sede: a.sede, modulo: "educacion",
      titulo: "Avisó que ya no va a pagar su estudio", detalle: `${a.institucion} · «${a.motivo}»`,
      urgencia: urgenciaEspera(a.creado_at, hoy), resolucion: "afuera",
      ir: { texto: "Decidir el cierre", href: `/admin/educacion?familia=${a.familia_id}` }, contexto: null,
    }, "aviso_fin_educacion");
  }
  // ⇩ 0461 ⇩ Pidió su propio apoyo: todavía no hay ninguna asignación ni
  // familia a la que colgar el enlace, así que abre la solicitud directo.
  for (const s of f.solicitudesEducacion) {
    agregar({
      clave: `solicitud_educacion:${s.id}`, tipo: "solicitud_educacion", itemId: s.id, personaId: s.persona_id,
      persona: s.persona, sede: s.sede, modulo: "educacion",
      titulo: "Solicitud de apoyo educativo pendiente de revisión",
      detalle: `${s.institucion} · costo declarado ${formatSoles(s.costo_declarado)}`,
      urgencia: urgenciaEspera(s.enviada_at, hoy), resolucion: "afuera",
      ir: { texto: "Revisar", href: `/admin/educacion?solicitud=${s.id}` }, contexto: null,
    }, "solicitud_educacion");
  }
  for (const e of f.educacion) {
    const doc = documentoEducacion(e);
    agregar({
      clave: `educacion:${e.familia_id}`, tipo: "educacion", itemId: e.familia_id, personaId: e.persona_id,
      persona: e.persona, sede: e.sede, modulo: "educacion",
      titulo: doc.titulo, detalle: e.institucion,
      urgencia: urgenciaEducacion(e, hoy), resolucion: "afuera",
      ir: { texto: doc.accion, href: `/admin/educacion?familia=${e.familia_id}` }, contexto: null,
    });
  }
  for (const v of f.vacaciones) {
    agregar({
      clave: `vacaciones_por_vencer:${v.persona_id}`, tipo: "vacaciones_por_vencer", itemId: v.persona_id,
      personaId: v.persona_id, persona: v.persona, sede: v.sede, modulo: "ausencias",
      titulo: v.records_vencidos > 0 ? "Récord de vacaciones vencido sin gozar" : "Récord de vacaciones por vencer",
      detalle: `Vence el ${diaYMes(v.vence_el)} · hay que programarle sus días`,
      urgencia: urgenciaRecordVacaciones(v), resolucion: "afuera",
      ir: { texto: "Programar vacaciones", href: "/admin/ausencias" }, contexto: null,
    });
  }
  for (const h of f.sinHorario) {
    const dias = `${h.dias} día${h.dias === 1 ? "" : "s"}`;
    agregar({
      clave: `sin_horario:${h.persona_id}`, tipo: "sin_horario", itemId: h.persona_id, personaId: h.persona_id,
      persona: h.nombre, sede: h.sede, modulo: "horarios",
      titulo: h.nunca_tuvo_horario ? `Trabajó ${dias} y nunca se le cargó horario` : `Trabajó ${dias} sin horario`,
      detalle: `${h.nunca_tuvo_horario ? "" : `Del ${diaYMes(h.primer_dia)} al ${diaYMes(h.ultimo_dia)}. `}Esos días no miden tardanza, y una licencia que caiga ahí se paga en cero.`,
      urgencia: urgenciaSinHorario(h), resolucion: "afuera",
      ir: { texto: "Asignar horario", href: "/admin/horarios/base" }, contexto: null,
    });
  }
  // Casos de Reportes: se nombran por su código, nunca por quién reportó ni a
  // quién. La Bandeja es de un vistazo; lo confidencial se lee en la ficha.
  for (const c of f.casos) {
    agregar({
      clave: `caso:${c.id}`, tipo: "caso", itemId: c.id,
      personaId: null, persona: `Caso ${c.codigo}`, sede: c.sede_codigo, modulo: "casos",
      titulo: etiquetaDeVia(c.via, c.tipo),
      detalle: c.proximo_plazo ? `${c.proximo_plazo}${c.proximo_norma ? ` (${c.proximo_norma})` : ""}` : null,
      urgencia: urgenciaCaso(c, hoy), resolucion: "afuera",
      ir: { texto: "Abrir el caso", href: `/admin/casos/${c.id}` }, contexto: null,
    });
  }
  // Seguros (0528). Quién tiene hueco, qué falta y qué cambios siguen pendientes lo dice
  // `lib/admin/seguros.ts` sobre lo que la base contestó; acá solo se pinta. «Afuera»: se
  // resuelve en la pantalla de Seguros, que abre ya parada en esa persona.
  // Si el módulo falló (alguna de sus tres consultas), el hueco sigue valiendo pero su razón no se sabe.
  const sinDetalleDePolizas = f.fallidas.includes("seguros");
  for (const s of pendientesDeSeguros(seguroPorPersona(f.seguros.equipo, f.seguros.polizas, f.seguros.cambios, hoy), hoy, { sinDetalleDePolizas })) {
    const verbo = {
      sin_poliza: "Registrar póliza", por_vencer: "Registrar renovación", poliza_vencida: "Registrar renovación", papeleo: "Completar", baja: "Ver la póliza",
      cambio_baja: "Marcar la baja", cambio_alta: "Marcar el alta",
    }[s.tipo];
    agregar({
      clave: `seguro_${s.clave}`, tipo: `seguro_${s.tipo}`, itemId: s.cambioId ?? s.polizaId ?? s.personaId,
      // Una colectiva no es de una persona: con su `personaId`, una cesada del grupo le quitaría la urgencia a todas.
      personaId: s.buscar ? null : s.personaId, persona: s.persona, sede: s.sede, sedes: s.buscar ? s.sedes : undefined, modulo: "seguros",
      titulo: s.titulo, detalle: s.detalle,
      urgencia: s.tipo === "sin_poliza" ? urgenciaSeguroSinPoliza(s.motivoHueco, s.dias)
        : s.tipo === "poliza_vencida" ? urgenciaSeguroComplementario(-(s.dias ?? 0), s.hasta ?? hoy)
        : s.tipo === "por_vencer" ? (s.complementario ? urgenciaSeguroComplementario : urgenciaSeguroPorVencer)(s.dias ?? 0, s.hasta ?? hoy)
        : s.tipo === "papeleo" ? urgenciaSeguroPapeleo(s.prima, s.pasos)
        : s.tipo === "cambio_baja" ? urgenciaSeguroCambio("baja", s.dias ?? 0)
        : s.tipo === "cambio_alta" ? urgenciaSeguroCambio("alta", s.dias ?? 0)
        : { grupo: "sin_plazo", plazo: "Pedir la baja", nota: null, orden: 0 },
      resolucion: "afuera",
      ir: { texto: verbo, href: s.buscar ? `/admin/seguros?buscar=${encodeURIComponent(s.buscar)}` : `/admin/seguros?persona=${s.personaId}` }, contexto: null,
    });
  }
  for (const l of f.liquidacionesVencidas) {
    agregar({
      clave: `liquidacion_vencida:${l.persona_id}`, tipo: "liquidacion_vencida", itemId: l.persona_id,
      personaId: l.persona_id, persona: l.persona, sede: l.sede, modulo: "liquidaciones",
      titulo: "Liquidación pasada de plazo",
      detalle: `Cesó el ${diaYMes(l.fecha_cese)} · ${formatSoles(l.total)} por pagar`,
      urgencia: urgenciaLiquidacionVencida(l), resolucion: "afuera",
      ir: { texto: "Revisar", href: `/admin/liquidaciones?persona=${l.persona_id}` }, contexto: null,
    });
  }
  // Quien está en preselección no «le falta un contrato»: la preselección EXISTE para no hacérselo
  // todavía. Esa fila la cuenta la preselección (que además trae el botón de hacerlo cuando
  // completa el plazo), así que el «sin contrato» de Contratos se calla para ella —y solo
  // ese estado: un borrador sin firmar o un vencido siguen siendo pendientes de verdad.
  const enPrueba = new Set(f.pruebas.map((x) => x.persona_id));
  for (const p of f.pruebas) {
    const sinDni = p.dni_cargado ? "" : " · falta el DNI";
    agregar({
      clave: `prueba:${p.persona_id}`, tipo: "prueba", itemId: p.persona_id, personaId: p.persona_id,
      persona: nombreDe(p), sede: p.sede_codigo ?? "—", modulo: "pruebas",
      titulo: "Preselección de tres días",
      detalle: `${textoDelDia(p)}${sinDni}`,
      urgencia: urgenciaPrueba(p), resolucion: "aqui", ir: null, contexto: null,
    });
  }
  for (const c of f.cierresPruebas) {
    agregar({
      clave: `prueba_cierre:${c.prueba_id}`, tipo: "prueba_cierre", itemId: c.prueba_id, personaId: c.persona_id,
      persona: nombreDe(c), sede: c.sede_codigo ?? "—", modulo: "pruebas",
      titulo: c.resultado === "retirado" ? "Se retiró en su preselección" : "No fue apto en su preselección",
      detalle: resumenDeCierre(c),
      urgencia: urgenciaCierrePrueba(c), resolucion: "aqui", ir: null, contexto: null,
    });
  }
  for (const c of f.contratos) {
    const t = textoContrato(c);
    if (c.estado === "sin_contrato" && enPrueba.has(c.persona_id)) continue;
    agregar({
      clave: `contrato:${c.persona_id}`, tipo: "contrato", itemId: c.persona_id, personaId: c.persona_id,
      persona: c.persona, sede: c.sede ?? "—", modulo: "contratos",
      titulo: t.titulo, detalle: t.detalle,
      urgencia: urgenciaContrato(c, hoy), resolucion: "afuera",
      ir: { texto: t.accion, href: `/admin/contratos?persona=${c.persona_id}` }, contexto: null,
    });
  }
  for (const d of f.diasPorRevisar) {
    const n = d.marcas;
    agregar({
      clave: `dia_por_revisar:${d.persona_id}:${d.fecha}`, tipo: "dia_por_revisar", itemId: `${d.persona_id}:${d.fecha}`,
      personaId: d.persona_id, persona: d.nombre, sede: d.sede, modulo: "correcciones",
      titulo: `${(d.motivo && MOTIVO_DIA[d.motivo]) || "Día por revisar"}: ${diaYMes(d.fecha)}`,
      detalle: `${n} marca${n === 1 ? "" : "s"} por revisar`,
      urgencia: urgenciaDiaPorRevisar(d.fecha, d.periodo_pagado, f.periodo, hoy), resolucion: "afuera",
      ir: { texto: "Revisar día", href: `/admin/correcciones?persona=${d.persona_id}&fecha=${d.fecha}` }, contexto: null,
    });
  }
  for (const m of f.marcasApartadas) {
    agregar({
      clave: `marca_apartada:${m.id}`, tipo: "marca_apartada", itemId: m.id, personaId: m.persona_id,
      persona: m.persona, sede: m.sede, modulo: "correcciones",
      titulo: `Marca apartada del ${diaYMes(m.fecha)}`,
      detalle: m.ultimo_error ? `El terminal no pudo registrarla: ${m.ultimo_error}` : "El terminal no pudo registrarla",
      urgencia: urgenciaDiaPorRevisar(m.fecha, false, f.periodo, hoy), resolucion: "afuera",
      ir: { texto: "Revisar marca", href: `/admin/correcciones?persona=${m.persona_id}&fecha=${m.fecha}` }, contexto: null,
    });
  }
  for (const d of f.documentos) {
    const p = pendientesDeDocumento(d);
    if (p.ruta) {
      agregar({
        clave: `documento_ruta:${d.persona_id}`, tipo: "documento_ruta", itemId: d.persona_id, personaId: d.persona_id,
        persona: d.persona, sede: d.sede, modulo: "documentacion",
        titulo: p.ruta === "sin_ruta" ? "Declaración de ruta sin firmar" : "Declaración de ruta con tarifa desfasada",
        detalle: p.ruta === "sin_ruta" ? "Sin ella, la movilidad paga impuestos y descuentos" : "Se firmó con otro monto: hay que volver a firmarla",
        urgencia: { grupo: "sin_plazo", plazo: p.ruta === "sin_ruta" ? "Sin firmar" : "Desfasada", nota: null, orden: 0 },
        resolucion: "afuera",
        ir: { texto: "Pedir firma", href: `/admin/documentacion?persona=${d.persona_id}` }, contexto: null,
      });
    }
    if (p.bono) {
      agregar({
        clave: `documento_bono:${d.persona_id}`, tipo: "documento_bono", itemId: d.persona_id, personaId: d.persona_id,
        persona: d.persona, sede: d.sede, modulo: "documentacion",
        titulo: "Bono de cumpleaños sin constancia firmada", detalle: null,
        urgencia: urgenciaBono(d.bono_estado, hoy), resolucion: "afuera",
        ir: { texto: "Registrar constancia", href: `/admin/documentacion?persona=${d.persona_id}` }, contexto: null,
      });
    }
  }
  // ⇩ 0478 ⇩ Se resuelve aquí: lo único que falta es que DO diga que ya
  // transfirió, con la fecha. Espera desde que lo pidió, como cualquier otro
  // pedido: a la semana pasa a vencido.
  for (const b of f.bonosPorTransferir) {
    agregar({
      clave: `bono_por_transferir:${b.documento_id}`, tipo: "bono_por_transferir", itemId: b.documento_id,
      personaId: b.persona_id, persona: b.persona, sede: b.sede, modulo: "documentacion",
      titulo: "Pidió su bono de cumpleaños",
      detalle: `${b.monto !== null ? `${formatSoles(Number(b.monto))} por transferir` : "Por transferir"} · lo pidió el ${diaYMes(b.pedido_el)}`,
      urgencia: urgenciaEspera(b.pedido_at, hoy), resolucion: "aqui", ir: null,
      // Sin enlace a Documentación A PROPÓSITO: esa pantalla todavía no sabe
      // mostrar una constancia firmada desde el sistema (solo abre escaneos),
      // y un «Ver su constancia» que no la muestra es peor que no ofrecerlo.
      contexto: null,
    });
  }
  for (const x of f.feriados) {
    agregar({
      clave: `feriado:${x.persona_id}:${x.fecha_feriado}`, tipo: "feriado", itemId: `${x.persona_id}:${x.fecha_feriado}`,
      personaId: x.persona_id, persona: x.nombre, sede: x.sede, modulo: "feriados",
      titulo: `Trabajó el feriado del ${diaYMes(x.fecha_feriado)}`,
      detalle: x.no_compensa_porque
        ? `El descanso registrado no compensa: ${x.no_compensa_porque}`
        : `Descanso sustitutorio acordado${x.fecha_descanso ? ` para el ${diaYMes(x.fecha_descanso)}` : ""}, sin otorgar`,
      urgencia: urgenciaFeriado(x, hoy), resolucion: "afuera",
      ir: { texto: "Revisar descanso", href: "/admin/feriados" }, contexto: null,
    });
  }
  for (const d of f.disciplina) {
    const t = textoDisciplina(d, hoy);
    agregar({
      clave: `disciplina:${d.id}`, tipo: "disciplina", itemId: d.id, personaId: d.persona_id,
      persona: d.persona, sede: d.sede, modulo: "disciplina",
      titulo: t.titulo, detalle: null,
      urgencia: t.urgencia, resolucion: "afuera",
      ir: { texto: t.accion, href: t.href }, contexto: null,
    });
  }
  for (const c of f.conductaRegistrada) {
    const nivel = ((NIVEL_DISCIPLINARIO_LABELS as Record<string, string>)[c.nivel] ?? c.nivel).toLowerCase();
    agregar({
      clave: `conducta_registrada:${c.id}`, tipo: "conducta_registrada", itemId: c.id, personaId: c.persona_id,
      persona: c.persona, sede: c.sede, modulo: "disciplina",
      titulo: `${c.creador} registró una ${nivel}`, detalle: c.falta || null,
      urgencia: urgenciaEspera(c.creado_at, hoy), resolucion: "afuera",
      ir: { texto: "Ver el caso", href: `/admin/disciplina#doc-${c.id}` }, contexto: null,
    });
  }
  for (const t of f.casosTraspasados) {
    agregar({
      clave: `caso_traspasado:${t.id}`, tipo: "caso_traspasado", itemId: t.id, personaId: t.persona_id,
      persona: t.persona, sede: t.sede, modulo: "disciplina",
      titulo: t.accion === "tomar" ? "Desarrollo Organizacional tomó tu caso" : "Desarrollo Organizacional te devolvió el caso",
      detalle: `«${t.motivo}»`,
      urgencia: urgenciaEspera(t.hecho_at, hoy), resolucion: "afuera",
      ir: { texto: "Ver el caso", href: `/admin/disciplina#doc-${t.expediente_id}` }, contexto: null,
    });
  }
  for (const l of f.lecturasPendientes) {
    const nivel = ((NIVEL_DISCIPLINARIO_LABELS as Record<string, string>)[l.nivel] ?? l.nivel).toLowerCase();
    agregar({
      clave: `lectura_pendiente:${l.id}`, tipo: "lectura_pendiente", itemId: l.id, personaId: l.persona_id,
      persona: l.persona, sede: l.sede, modulo: "disciplina",
      titulo: `No dejó constancia de haber leído su ${nivel}`,
      detalle: l.abierto
        ? `Lo abrió, pero no confirmó que lo leyó. Se lo entregaron hace ${l.dias} días.`
        : `Todavía no lo abrió. Se lo entregaron hace ${l.dias} días.`,
      urgencia: urgenciaEspera(l.entregado_at, hoy), resolucion: "afuera",
      ir: { texto: "Ver el caso", href: `/admin/disciplina#doc-${l.id}` }, contexto: null,
    });
  }
  return lista.sort(compararPendientes);
}

/** De qué se compone el número de la Bandeja. Ver `cuentaDeLaBandeja`. */
export interface CuentaBandeja {
  /** Filas de la lista (`armarPendientes`): una por pendiente, cada una la resuelve alguien. */
  tareas: number;
  /** 0 o 1: hay un problema con los correos de aviso. Un problema, no uno por correo. */
  sistema: number;
  /** 0 o 1: hay constancias de Normas por recoger. Una señal, no una por constancia. */
  normas: number;
  /** `tareas + sistema + normas`: el número del menú Y el del Dashboard. */
  total: number;
}

/**
 * LA cuenta de «lo pendiente de la Bandeja», definida una sola vez. La usan el
 * bolito del menú y el indicador del Dashboard, así que no pueden discrepar.
 *
 * QUÉ PROMETE. Cada fila de la lista cuenta una vez. Cada franja o tarjeta de
 * SISTEMA de la pantalla cuenta una vez, como unidad: los correos con problema
 * y las constancias de Normas valen 1 cada una, no una por correo ni una por
 * constancia.
 *
 * POR QUÉ ASÍ (medido el 2026-10-25). El menú decía 96 = 31 filas + 61 correos
 * fallidos + 4 de Normas. Los 61 correos eran UN problema —el envío está
 * caído— contado 61 veces, y tapaban las 31 cosas que sí necesitan a una
 * persona. Con esta cuenta son 31 + 1 + 1 = 33. «61 avisos» sigue diciéndose
 * dentro de la tarjeta Sistema: lo que cambia es cuánto pesa en la insignia.
 *
 * Normas se queda (no se quita del todo): no tiene insignia propia en el menú
 * y, sin esta unidad, las constancias del Reglamento no darían ninguna señal.
 *
 * QUÉ ASUME. `constanciasNormas` lo trae quien llama (solo DO; ver
 * `bandeja-equipo.ts`): Normas no encaja en `Pendiente`. Cero o negativo = nada.
 */
export function cuentaDeLaBandeja(f: FuentesBandeja, constanciasNormas = 0, hoy: string = hoyLima()): CuentaBandeja {
  const tareas = armarPendientes(f, { hoy }).length;
  const sistema = alertasConProblema(f.resumenAlertas) > 0 ? 1 : 0;
  const normas = constanciasNormas > 0 ? 1 : 0;
  return { tareas, sistema, normas, total: tareas + sistema + normas };
}

/**
 * Los mismos pendientes agrupados por persona, con una etiqueta legible por
 * cada uno — para el aviso «N pendientes» de Equipo. Los avisos por correo no
 * tienen persona y no entran.
 */
export function pendientesPorPersona(f: FuentesBandeja, hoy: string = hoyLima()): Map<string, string[]> {
  const mapa = new Map<string, string[]>();
  for (const p of armarPendientes(f, { hoy })) {
    if (!p.personaId) continue;
    const lista = mapa.get(p.personaId) ?? [];
    lista.push(`${ETIQUETA_MODULO[p.modulo]}: ${p.titulo}`);
    mapa.set(p.personaId, lista);
  }
  return mapa;
}
