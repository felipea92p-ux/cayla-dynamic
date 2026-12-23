// QUÉ PARTE DE LA BANDEJA DEPENDE DE CADA AVISO — para no releerla entera cuando alguien marca.
//
// QUÉ PROMETE
//   `partesQueDependenDe(temas)` dice qué partes de la Bandeja pueden haber cambiado cuando la base avisa esos temas
//   (`lib/tiempo-real.ts`). El panel relee solo esas y deja las demás como estaban. Si contesta `null`, hay que
//   leerlo TODO: pasa con un tema que este mapa no conoce —nunca se pierde un aviso por un mapa viejo— y con un tema
//   del que depende todo (`personas`: nombres, sedes, ceses y permisos entran en todas las fuentes).
//
// POR QUÉ EXISTE (medido en producción, 2026-12-22)
//   Cada marcación de asistencia de cualquier sede hacía que cada pestaña abierta del panel volviera a pedir la
//   Bandeja entera: 26 funciones y unas 15 lecturas de tablas para DO. Cada función cuesta de 1 a 12 ms sola y de
//   25 a 145 ms cuando llegan todas juntas a una base de 2 núcleos. Una marcación mueve los días por revisar; no
//   mueve las pólizas de seguro, los casos de Reportes ni las constancias de educación.
//
// LA REGLA (una fuente depende de un tema si se cumple CUALQUIERA de las dos)
//   1. LEE una tabla de ese tema, directa o a través de las funciones, vistas y políticas por las que pasa.
//      `fn_contratos_tablero` no nombra `marcajes`, pero llama a `fn_contratos_desnaturalizados`, que sí: marcar
//      después del fin del contrato lo vuelve «desnaturalizado».
//   2. Alguna función ESCRIBE, en la misma transacción, una tabla de ese tema y una tabla que la fuente lee.
//      Aprobar una solicitud de vacaciones (`fn_resolver_solicitud_vacaciones`) escribe `solicitudes_vacaciones`
//      —que todavía no avisa— y `ausencias`, que avisa «asistencia». Hoy ese aviso hace que la solicitud aprobada
//      desaparezca al instante de la Bandeja de las demás; para que siga pasando, «solicitudes de vacaciones»
//      depende de «asistencia» aunque no lea ninguna tabla de asistencia.
//   La regla no se aplica de memoria: `tests/bandeja-temas.test.ts` lee las migraciones, la deriva para cada fuente
//   y falla si a este mapa le falta un tema.
//
// QUÉ NO HACE
//   No decide cuándo se lee (eso es `useAlDia`) ni cómo se junta lo leído (`lector-compartido.ts`). Y no vuelve
//   instantáneo lo que todavía no avisa: una solicitud nueva, un contrato o una póliza siguen llegando como el
//   ADR 0006 promete para las tablas de los lotes 2 a 4 —al entrar, al volver a la pestaña, al resolver algo y con
//   el respaldo de 5 min—. Antes, además, se colaban con la marcación de cualquiera; eso se pierde a propósito,
//   porque era justo el costo que se quita.
//
// SE ROMPE SI
//   Un mismo guardado de una pantalla va en DOS peticiones —primero algo que no avisa, después algo que sí—: la
//   regla 2 mira transacciones, no pantallas. Buscado el 2026-12-22 en `apps/web`: solo cuatro archivos llaman a
//   funciones de las dos clases (la Bandeja, Planilla, Disponibilidad y «Lo mío») y en los cuatro son botones
//   distintos, no pasos de un mismo guardado. Quien agregue uno así declara el tema a mano aquí: un tema de más
//   solo cuesta consultas, uno de menos es un dato viejo hasta la siguiente lectura completa.
//   O si una función arma su consulta con `execute format(...)`: la prueba lee nombres, no ejecuta SQL. Hoy
//   ninguna función que lea o guarde datos lo hace.

import type { ClaveFuente, ParteBandeja } from "./bandeja-fuentes";

/**
 * Los temas contra los que se escribió este mapa. Un tema que no esté aquí —uno nuevo de un lote siguiente— hace
 * que se relea todo. La prueba compara esta lista con `TEMAS` de `lib/tiempo-real.ts`: el día que haya un tema
 * nuevo, falla y pide decidir qué fuentes dependen de él.
 */
export const TEMAS_DEL_MAPA = ["asistencia", "horarios", "personas"] as const;
export type TemaDelMapa = (typeof TEMAS_DEL_MAPA)[number];

export interface Dependencia {
  /**
   * Lo que la fuente le pide a la base: sus funciones y sus tablas, con el nombre con que las llama
   * `bandeja-fuentes.ts`. De aquí parte la prueba para derivar los temas; ella misma comprueba, con un cliente
   * de mentira, que la fuente pide exactamente esto.
   */
  pide: readonly string[];
  /** Los temas que pueden cambiarle el resultado, por la regla de arriba. */
  temas: readonly TemaDelMapa[];
}

const SOLO_PERSONAS = ["personas"] as const;

export const DEPENDENCIAS: Record<ParteBandeja, Dependencia> = {
  // ── Educación ──
  entregasEducacion: { pide: ["fn_educacion_entregas_pendientes"], temas: SOLO_PERSONAS },
  avisosFinEducacion: { pide: ["fn_educacion_avisos_fin_pendientes"], temas: SOLO_PERSONAS },
  solicitudesEducacion: { pide: ["fn_educacion_solicitudes_pendientes"], temas: SOLO_PERSONAS },
  // Asistencia por la regla 2: lee `periodos_planilla`, y revertir un pago la reabre y recalcula jornadas.
  educacion: { pide: ["fn_educacion_situacion"], temas: ["asistencia", "personas"] },

  // ── Ausencias ──
  // Regla 2: aprobarla escribe la solicitud y la ausencia juntas.
  solicitudesVacaciones: { pide: ["fn_solicitudes_vacaciones"], temas: ["asistencia", "personas"] },
  // El saldo de vacaciones sale de `ausencias`.
  vacaciones: { pide: ["fn_vacaciones_por_vencer"], temas: ["asistencia", "personas"] },

  // ── Liquidaciones ── corre el motor de planilla de cada persona cesada sin pagar: jornadas, ausencias, horarios, feriados.
  liquidacionesVencidas: { pide: ["fn_liquidaciones_vencidas_bandeja"], temas: ["asistencia", "horarios", "personas"] },

  // ── Preselección ── los días de la prueba se cuentan sobre `jornadas`.
  pruebas: { pide: ["fn_pruebas_abiertas"], temas: ["asistencia", "personas"] },
  cierresPruebas: { pide: ["fn_pruebas_cierres_recientes"], temas: ["asistencia", "personas"] },

  // ── Casos ── los plazos corren en días hábiles: `fn_sumar_dias_habiles` lee `feriados`.
  casos: { pide: ["fn_reportes_bandeja"], temas: ["horarios", "personas"] },

  // ── Horarios y correcciones ──
  sinHorario: { pide: ["fn_personas_sin_horario_vigente"], temas: ["asistencia", "horarios", "personas"] },
  revisiones: { pide: ["fn_revisiones_pedidas"], temas: ["asistencia", "personas"] },
  diasPorRevisar: { pide: ["fn_dias_por_revisar"], temas: ["asistencia", "personas"] },
  marcasApartadas: { pide: ["fn_marcas_apartadas"], temas: ["asistencia", "personas"] },
  // Regla 2, como Educación: revertir un pago reabre el periodo y recalcula jornadas.
  periodo: { pide: ["periodos_planilla"], temas: ["asistencia", "personas"] },

  // ── Datos personales ──
  solicitudesPerfil: { pide: ["fn_solicitudes_perfil_pendientes"], temas: SOLO_PERSONAS },

  // ── Disciplina ── ninguna de sus tablas avisa todavía (lote 4).
  disciplina: { pide: ["expediente_disciplinario", "configuracion", "expediente_adjuntos", "personas", "sedes"], temas: SOLO_PERSONAS },
  conductaRegistrada: { pide: ["expediente_disciplinario", "bandeja_vistos", "faltas_rotulos", "personas", "sedes"], temas: SOLO_PERSONAS },
  lecturasPendientes: { pide: ["expediente_disciplinario", "lecturas_memo", "personas", "sedes"], temas: SOLO_PERSONAS },
  casosTraspasados: { pide: ["personas", "expediente_disciplinario", "expediente_traspasos", "bandeja_vistos", "sedes"], temas: SOLO_PERSONAS },

  // ── Documentación ──
  revisionesMovilidad: { pide: ["fn_movilidad_revisiones_pedidas"], temas: SOLO_PERSONAS },
  // Regla 2: el bono de cumpleaños mira si el periodo y su grupo ya se pagaron, y revertir un pago los reabre.
  documentos: { pide: ["fn_documentos_tablero"], temas: ["asistencia", "personas"] },
  bonosPorTransferir: { pide: ["fn_bonos_por_transferir"], temas: SOLO_PERSONAS },

  // ── Feriados ── el feriado, quién lo trabajó y con qué turno.
  feriados: { pide: ["fn_feriados_laborados"], temas: ["asistencia", "horarios", "personas"] },

  // ── Seguros ──
  segurosEquipo: { pide: ["fn_seguros_equipo"], temas: SOLO_PERSONAS },
  segurosPolizas: { pide: ["fn_seguros_tablero"], temas: SOLO_PERSONAS },
  segurosCambios: { pide: ["fn_seguros_cambios"], temas: SOLO_PERSONAS },

  // ── Contratos ──
  revisionesContrato: { pide: ["fn_contrato_revisiones_pedidas"], temas: SOLO_PERSONAS },
  // Marcar después del fin del contrato lo vuelve «desnaturalizado» (`fn_contratos_desnaturalizados` lee `marcajes`).
  contratos: { pide: ["fn_contratos_tablero"], temas: ["asistencia", "personas"] },

  // ── Sistema ── regla 2: el cierre automático de un día escribe la marca y el aviso por correo juntos.
  resumenAlertas: { pide: ["fn_alertas_despacho_resumen"], temas: ["asistencia", "personas"] },

  // ── Normas ── (`traerFuentesYNormas`, en `bandeja-equipo.ts`)
  constanciasNormas: { pide: ["fn_documentos_vigentes"], temas: SOLO_PERSONAS },
};

/** Todas las partes de la lectura de la Bandeja: el lector compartido lleva la edad de cada una. */
export const PARTES_DE_LA_BANDEJA = Object.keys(DEPENDENCIAS) as ParteBandeja[];
const PARTES = PARTES_DE_LA_BANDEJA;

/**
 * Las partes que pueden haber cambiado con esos temas, o `null` si hay que leerlo todo: un tema que el mapa no
 * conoce, o temas de los que depende cada parte.
 */
export function partesQueDependenDe(temas: Iterable<string>): Set<ParteBandeja> | null {
  const avisados = new Set(temas);
  for (const tema of avisados) {
    if (!(TEMAS_DEL_MAPA as readonly string[]).includes(tema)) return null;
  }
  const partes = new Set<ParteBandeja>();
  for (const parte of PARTES) {
    if (DEPENDENCIAS[parte].temas.some((t) => avisados.has(t))) partes.add(parte);
  }
  return partes.size === PARTES.length ? null : partes;
}

/** ¿Esa fuente está entre las que hay que releer? Para lo que el menú pide por su cuenta con la misma consulta. */
export function dependeDe(fuente: ClaveFuente, temas: Iterable<string>): boolean {
  const partes = partesQueDependenDe(temas);
  return partes === null || partes.has(fuente);
}
