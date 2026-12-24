import { createTerminalSupabaseClient } from "@cayla-dynamic/database";
import { calcularHoraMediaRefrigerio, hoyLima, type EstadisticasSugerencia } from "@cayla-dynamic/shared";
import { esperadoDelDia, horarioVigente, type HorarioTramo, type TurnoDia } from "@/lib/admin/jornada-esperada";
import { horaDecimalDeHHMM, type HorarioDeHoy } from "./presencia";
import { topeDeRed } from "./tope-de-red";

const DIAS_HISTORIAL_REFRIGERIO = 30;

/**
 * Lo que el terminal sabe de cada persona antes de que toque su nombre: el
 * ritmo para sugerir la salida (`EstadisticasSugerencia`) y, de los MISMOS
 * horarios ya cargados, qué le toca hoy (`HorarioDeHoy`) — para que la casilla
 * distinga «aún no llega» de «hoy no trabaja» sin pedirle nada nuevo a la red.
 */
export interface EstadisticasTerminal extends EstadisticasSugerencia, HorarioDeHoy {}

/**
 * El ritmo de cada persona de la sede, para afinar qué salida sugerir en el
 * terminal — ver `sugerirSalidaPrincipal` en packages/shared. Se trae en
 * bloque al cargar el roster, nunca al tocar un nombre: marcar tiene que
 * seguir siendo instantáneo (decisión de Felipe, jul-2026), y eso no admite
 * una consulta de red en el camino.
 *
 * MISMA RECETA DEFENSIVA que `cargarMarcajesHoyPorPersona` (estado-dia.ts):
 * sin red no se intenta nada, cada consulta va en su propio try/catch para
 * que la falla de una no tumbe a las otras, y nunca se lanza — en el peor
 * caso, esta función devuelve un mapa vacío y `sugerirSalidaPrincipal` cae
 * sola a la regla fija de siempre. Nadie se queda sin poder marcar por esto.
 *
 * LAS TRES CONSULTAS SALEN A LA VEZ (2026-12-22). Iban una detrás de otra y
 * ninguna usa la respuesta de las demás: eran tres idas y vueltas en fila al
 * abrir el terminal, y con la red colgada, tres topes de 8 s seguidos antes de
 * rendirse. Cada una conserva su propio `try`: que falle una no tumba a las otras.
 *
 * DE LOS HORARIOS, SOLO LOS VIGENTES HOY (2026-12-22). Se traía la tabla entera
 * —cada tramo de horario que alguien tuvo alguna vez, y crece con cada cambio—
 * para quedarse con uno por persona: el que cubre hoy (`horarioVigente`). Y esa
 * tabla se lee con una política que llama una función POR FILA, así que cada
 * tramo viejo costaba. Ahora la consulta pide solo los que cubren hoy, con el
 * mismo filtro que ya usan el Dashboard y la Hoja de sede.
 *
 * El mapa que sale es el mismo para quien lo usa, y hay que saber por qué: antes
 * entraba al mapa toda persona con ALGÚN tramo, vigente o no. Quien solo tiene
 * tramos de otra fecha —venció el suyo sin sucesor, o empieza la semana que
 * viene— entraba sin horario, y lo único que podía decir de ella era su turno de
 * hoy. Para no perder ese caso (pasó en TRU: dos semanas en que el turno era la
 * única referencia), a quien tiene turno hoy y no apareció por ningún otro lado
 * se le pregunta aparte si tiene algún tramo: `conTramoDeOtraFecha`. Es una
 * consulta más solo cuando ese caso existe. Quien no tiene turno hoy ni horario
 * vigente ni patrón de refrigerio ya no entra: su entrada era toda nula, que
 * para las casillas y las sugerencias es lo mismo que no estar.
 *
 * Lo único que cambia y no se ve: si en una sede NADIE tiene horario vigente ni
 * patrón de refrigerio, el mapa sale vacío y el terminal vuelve a pedirlo en su
 * siguiente refresco, como ya hacía con una sede sin ningún horario cargado.
 *
 * LÍMITE CONOCIDO: usa `hoyLima()` para resolver el horario esperado, no la
 * fecha de la jornada en curso de cada persona. Para quien sigue dentro de
 * la jornada de AYER (turno que cruza medianoche, ver `jornada-en-curso.ts`)
 * esto puede pedir el horario del día equivocado. Se acepta para este primer
 * corte porque el efecto es acotado —la sugerencia de salida final puede
 * llegar tarde o temprano para ese caso puntual, nunca bloquea el marcaje—,
 * pero si se nota que pesa, la resolución correcta es reusar
 * `jornadaEnCursoPorPersona`, no reinventarla acá.
 */
export async function cargarEstadisticasSugerenciaPorPersona(): Promise<Map<string, EstadisticasTerminal>> {
  const mapa = new Map<string, EstadisticasTerminal>();
  if (typeof navigator === "undefined" || !navigator.onLine) return mapa;

  const supabase = createTerminalSupabaseClient();
  const hoy = hoyLima();

  const [mediasPorPersona, horariosPorPersona, turnosPorPersona] = await Promise.all([
    traerMediasDeRefrigerio(supabase),
    traerHorariosVigentes(supabase, hoy),
    traerTurnosDeHoy(supabase, hoy),
  ]);

  // Quien tiene turno hoy y no salió ni por horario vigente ni por refrigerio: ¿tiene algún tramo, de otra fecha?
  // Solo entonces entraba antes al mapa (ver el encabezado). Casi siempre esta lista está vacía y no se pregunta nada.
  const porConfirmar = [...turnosPorPersona.keys()].filter((id) => !horariosPorPersona.has(id) && !mediasPorPersona.has(id));
  const conTramoDeOtraFecha = await quienesTienenAlgunTramo(supabase, porConfirmar);

  const personaIds = new Set([...mediasPorPersona.keys(), ...horariosPorPersona.keys(), ...conTramoDeOtraFecha]);
  for (const personaId of personaIds) {
    const tramos = horariosPorPersona.get(personaId) ?? [];
    const horario = horarioVigente(tramos, hoy);
    const turno = turnosPorPersona.get(personaId) ?? null;
    const esperado = esperadoDelDia(hoy, turno, horario);
    const horaSalidaEsperada = esperado.trabaja && esperado.salida ? horaDecimalDeHHMM(esperado.salida) : null;

    mapa.set(personaId, {
      horaMediaRefrigerio: mediasPorPersona.get(personaId) ?? null,
      horaSalidaEsperada,
      entradaEsperada: esperado.trabaja ? esperado.entrada : null,
      // «Sin horario» NO es «de descanso»: solo se afirma lo segundo cuando el
      // horario o el turno de hoy lo dicen (`origen` distinto de sin_horario).
      libreHoy: !esperado.trabaja && esperado.origen !== "sin_horario",
    });
  }

  return mapa;
}

type ClienteTerminal = ReturnType<typeof createTerminalSupabaseClient>;

/** A qué hora suele salir a refrigerio cada persona, de sus últimos 30 días. Nunca lanza. */
async function traerMediasDeRefrigerio(supabase: ClienteTerminal): Promise<Map<string, number | null>> {
  const mediasPorPersona = new Map<string, number | null>();
  try {
    const desde = new Date(Date.now() - DIAS_HISTORIAL_REFRIGERIO * 24 * 60 * 60 * 1000).toISOString();
    const res = await supabase
      .from("marcajes")
      .select("persona_id, timestamp_marca")
      .eq("tipo", "salida_almuerzo")
      .is("anulada_at", null)
      .gte("timestamp_marca", desde)
      .abortSignal(topeDeRed());
    const filas = (res.data ?? []) as { persona_id: string; timestamp_marca: string }[];
    const porPersona = new Map<string, string[]>();
    for (const f of filas) {
      const lista = porPersona.get(f.persona_id) ?? [];
      lista.push(f.timestamp_marca);
      porPersona.set(f.persona_id, lista);
    }
    for (const [personaId, timestamps] of porPersona) {
      mediasPorPersona.set(personaId, calcularHoraMediaRefrigerio(timestamps)?.media ?? null);
    }
  } catch {
    // Sin historial de refrigerio: cada persona cae sola a la regla fija.
  }
  return mediasPorPersona;
}

/**
 * Los tramos de horario que cubren HOY, por persona: los únicos que `horarioVigente(tramos, hoy)` puede elegir.
 * El filtro es el mismo de esa función —empezó hoy o antes, y no terminó antes de hoy—. Nunca lanza.
 */
async function traerHorariosVigentes(supabase: ClienteTerminal, hoy: string): Promise<Map<string, HorarioTramo[]>> {
  const horariosPorPersona = new Map<string, HorarioTramo[]>();
  try {
    const res = await supabase
      .from("horarios_asignados")
      .select(
        "persona_id, vigente_desde, vigente_hasta, hora_entrada, hora_salida, dias_laborables, horario_por_dia, almuerzo_min_minutos",
      )
      .lte("vigente_desde", hoy)
      .or(`vigente_hasta.is.null,vigente_hasta.gte.${hoy}`)
      .abortSignal(topeDeRed());
    const filas = (res.data ?? []) as HorarioTramo[];
    for (const t of filas) {
      const lista = horariosPorPersona.get(t.persona_id) ?? [];
      lista.push(t);
      horariosPorPersona.set(t.persona_id, lista);
    }
  } catch {
    // Sin horario asignado: cada persona cae sola al respaldo de salida final.
  }
  return horariosPorPersona;
}

/**
 * De esas personas, cuáles tienen algún tramo de horario, sea de la fecha que sea. Sin nadie por quien preguntar no
 * va a la red. Nunca lanza: si no contesta, nadie se confirma y esas personas quedan sin sugerencia por horario,
 * que es a donde ya caía todo cuando fallaba la consulta de horarios.
 */
async function quienesTienenAlgunTramo(supabase: ClienteTerminal, personaIds: string[]): Promise<Set<string>> {
  const conTramo = new Set<string>();
  if (personaIds.length === 0) return conTramo;
  try {
    const res = await supabase
      .from("horarios_asignados")
      .select("persona_id")
      .in("persona_id", personaIds)
      .abortSignal(topeDeRed());
    for (const f of (res.data ?? []) as { persona_id: string }[]) conTramo.add(f.persona_id);
  } catch {
    // Sin respuesta: nadie se confirma.
  }
  return conTramo;
}

/** El turno puntual de hoy de cada persona, si lo tiene. Nunca lanza. */
async function traerTurnosDeHoy(supabase: ClienteTerminal, hoy: string): Promise<Map<string, TurnoDia>> {
  const turnosPorPersona = new Map<string, TurnoDia>();
  try {
    const res = await supabase
      .from("turnos")
      .select("persona_id, hora_entrada, hora_salida, es_descanso")
      .eq("fecha", hoy)
      .abortSignal(topeDeRed());
    const filas = (res.data ?? []) as (TurnoDia & { persona_id: string })[];
    for (const t of filas) turnosPorPersona.set(t.persona_id, t);
  } catch {
    // Sin turno puntual de hoy: esperadoDelDia sigue con el horario base.
  }
  return turnosPorPersona;
}
