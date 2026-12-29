"use client";

// ============================================================================
// Corregir marcajes — lo que el terminal no pudo resolver solo
// ============================================================================
// CÓMO SE LEE (rehecha el 2026-12-29; el porqué, en docs/pantallas/admin-correcciones.md)
//   Izquierda: a quién atender, con su problema escrito, o a quién buscar (cola.tsx).
//   Derecha: la persona y su semana, y debajo el día abierto (dia-abierto.tsx). El historial va en un panel lateral.
//
// Esta página trae los datos y llama a la base. Qué días están pendientes lo dice `fn_dias_por_revisar`; si un día está roto,
// `fn_dia_incoherente`; cuántas horas son, `fn_recalcular_jornada`. Aquí no se calcula nada de eso.
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, History, MapPin, PanelLeftOpen } from "lucide-react";
import {
  ROLES_DO, esRolEncargada, fechaLima, hoyLima, leCorrespondeHorario, puedeOperarEquipo, rangoDelDiaLima,
} from "@cayla-dynamic/shared";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { Cargando } from "@/components/cargando";
import { useToast } from "@/components/toast";
import { AyudaPantalla } from "@/components/ui/ayuda-pantalla";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { CabeceraPagina } from "@/components/ui/cabecera-pagina";
import { Campo, CampoSelect } from "@/components/ui/campo";
import { Drawer } from "@/components/ui/drawer";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { LineaDeDatos } from "@/components/ui/linea-de-datos";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import {
  armarCola, claveDeDia, enTandas, siguientePendiente, type DiaPorRevisar, type MarcaApartada, type MarcasLeidas, type Pendiente,
} from "@/lib/admin/cola-correcciones";
import { horaDeMarca, instanteDeMarca } from "@/lib/admin/hora-de-marca";
import { addDias, lunesDeLaSemana } from "@/lib/admin/incidencias";
import { esperadoDelDia, esTurnoEspejoViejo, type Esperado, type HorarioTramo, type TurnoDia } from "@/lib/admin/jornada-esperada";
import { loQueNoSePudo } from "@/lib/admin/lo-que-no-se-pudo";
import { faltanMarcasPorVer, repartir } from "@/lib/admin/marcas-del-dia";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import type { MarcaDeSecuencia } from "@/lib/admin/problema-del-dia";
import { sobretituloDeHoy } from "@/lib/admin/sobretitulo";
import { useFiltroGuardado } from "@/lib/admin/use-filtro-guardado";
import { usePersonaActual } from "@/lib/admin/use-rol";
import { Cola, type PestanaCola } from "./cola";
import { DiaAbierto, diaLargo } from "./dia-abierto";
import { HistorialDePersona } from "./historial-persona";
import { Iniciales } from "./iniciales";
import { FlechaDeSemana, SemanaDePersona } from "./semana-persona";
import type { Accion, CambioListo, Jornada, Marcaje } from "./tipos";
import { VentanaMarca } from "./ventana-marca";
import {
  VentanaApartada, VentanaLevantarTardanza, VentanaTodasLasApartadas, motivoDeTardanza, type AccionApartada,
} from "./ventanas-de-motivo";

interface Persona {
  id: string; nombres: string; apellidos: string; rol: string; sede_base_id: string;
  // Para saber si a esta persona le CORRESPONDE llevar horario. Sin esto, el
  // aviso de "no tiene horario vigente" le salta a quien lo tiene así a
  // propósito — una locadora de servicios o el personal de dirección — y se
  // convierte en ruido diario por algo correcto. La regla vive en
  // `leCorrespondeHorario` (packages/shared/vinculo.ts).
  tipo_vinculo: string; personal_direccion: boolean;
  estado: string;
}
interface Sede { id: string; nombre: string }

/** Cuántos días por revisar se piden. Si llegan tantos, puede haber más atrás. */
const LIMITE_DIAS_POR_REVISAR = 50;
/** Cuántos días desordenados se leen por consulta para ponerles nombre. */
const DIAS_POR_TANDA = 10;

interface DatosCola { porRevisar: DiaPorRevisar[]; apartadas: MarcaApartada[]; marcas: Map<string, MarcasLeidas> }
const COLA_VACIA: DatosCola = { porRevisar: [], apartadas: [], marcas: new Map() };

interface DatosDia {
  clave: string;
  /** Las de esta jornada (marcas-del-dia.ts). */
  marcajes: Marcaje[];
  /** La salida de madrugada de la jornada anterior, que cae en este día de reloj. */
  deMadrugada: Marcaje | null;
  /** Hay marcas de este día hechas en otra sede, que quien mira no puede leer. */
  parcial: boolean;
  jornada: Jornada | null;
  /** Contra qué hora se mide la tardanza y de dónde sale: para que «25 min tarde» nunca sea un número sin contexto. */
  esperado: Esperado | null;
  turno: TurnoDia | null;
  /** ¿La secuencia sigue siendo imposible? Se pregunta en vivo: el sello de las marcas dice que lo fue alguna vez. */
  incoherente: boolean;
  /** Tardanza perdonada: se muestra tachada y no cuenta. La hora real no se toca. */
  levantada: { motivo: string } | null;
  fallas: { esperado: boolean; levantamiento: boolean; secuencia: boolean };
}

/**
 * Las marcas activas de los días desordenados, para poder decir QUÉ les pasa. Por tandas, y cada día con su rango: pedir a todas
 * esas personas entre la primera y la última fecha pasaría de las 1000 filas que PostgREST entrega como máximo, y un día cortado
 * a la mitad saldría con el nombre equivocado. Si una tanda falla, esos días se llaman «Marcas desordenadas».
 */
async function traerMarcasDesordenadas(dias: DiaPorRevisar[]): Promise<Map<string, MarcasLeidas>> {
  const supabase = createAdminSupabaseClient();
  const mapa = new Map<string, MarcasLeidas>();
  await Promise.all(enTandas(dias, DIAS_POR_TANDA).map(async (tanda) => {
    const [mk, jor] = await Promise.all([
      supabase.from("marcajes").select("id, persona_id, tipo, timestamp_marca, fecha_jornada").is("anulada_at", null)
        .or(tanda.map((d) => `and(persona_id.eq.${d.persona_id},or(${filtroDelDia(d.fecha)}))`).join(",")),
      supabase.from("jornadas").select("persona_id, fecha, entrada_ts, salida_final_ts")
        .or(tanda.map((d) => `and(persona_id.eq.${d.persona_id},fecha.eq.${d.fecha})`).join(",")),
    ]);
    if (mk.error || jor.error) return;
    const filas = (mk.data ?? []) as (MarcaDeSecuencia & { persona_id: string; fecha_jornada: string | null })[];
    for (const d of tanda) {
      // Las de la persona en ese día de reloj o de esa jornada; otra fecha de la misma persona puede venir en la misma tanda.
      const { propias, deAyer } = repartir(
        filas.filter((f) => f.persona_id === d.persona_id && (f.fecha_jornada === d.fecha || fechaLima(f.timestamp_marca) === d.fecha)), d.fecha,
      );
      const jornada = (jor.data ?? []).find((j) => j.persona_id === d.persona_id && j.fecha === d.fecha);
      mapa.set(claveDeDia(d.persona_id, d.fecha), { propias, conMadrugada: deAyer.length > 0, parcial: faltanMarcasPorVer(propias, jornada) });
    }
  }));
  return mapa;
}

/** Las marcas de ese día de reloj, más la salida de madrugada que cerró esa jornada. Se reparten después con `repartir`. */
function filtroDelDia(fecha: string): string {
  const { inicio, fin } = rangoDelDiaLima(fecha);
  return `fecha_jornada.eq.${fecha},and(timestamp_marca.gte."${inicio}",timestamp_marca.lte."${fin}")`;
}

export default function CorreccionesPage() {
  const router = useRouter();
  const yo = usePersonaActual();
  const rol = yo?.rol ?? null;
  const { avisar } = useToast();
  const hoy = hoyLima();

  const [personas, setPersonas] = useState<Persona[]>([]);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [cola, setCola] = useState<DatosCola>(COLA_VACIA);
  // `false` hasta que contestó la primera carga: la lista dice «Cargando», no «Nada por corregir».
  const [listo, setListo] = useState(false);
  // Lo que no se pudo traer al abrir. Un vacío por ERROR se lee igual que «no hay nada que revisar»: por eso se nombra.
  const [baseFalla, setBaseFalla] = useState<string[]>([]);
  const [falloAlTraer, setFalloAlTraer] = useState({ pendientes: false, equipo: false });

  const [personaId, setPersonaId] = useState("");
  const [fecha, setFecha] = useState(hoy);
  const [pestana, setPestana] = useState<PestanaCola>("pendientes");
  const [sedeFiltro, setSedeFiltro] = useState("");
  const [busqueda, setBusqueda] = useState("");
  // Si la lista está oculta para darle todo el ancho al día. Se acuerda por navegador.
  const [listaOculta, setListaOculta] = useFiltroGuardado("correcciones.equipo-colapsado", false);

  const [dia, setDia] = useState<DatosDia | null>(null);
  const [diaError, setDiaError] = useState<string | null>(null);
  // TODOS los tramos de horario de la persona, para detectar un turno «espejo viejo» (caso Diana, set-2026).
  const [tramos, setTramos] = useState<HorarioTramo[]>([]);

  const [accion, setAccion] = useState<Accion | null>(null);
  const [accionApartada, setAccionApartada] = useState<AccionApartada | null>(null);
  const [masivaAbierta, setMasivaAbierta] = useState(false);
  const [levantando, setLevantando] = useState(false);
  const [procesando, setProcesando] = useState(false);
  /** El día en el que se acaba de guardar algo: ahí se ofrece pasar al siguiente. */
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [historialAbierto, setHistorialAbierto] = useState(false);
  const botonHistorial = useRef<HTMLButtonElement>(null);

  const clave = claveDeDia(personaId, fecha);

  const abrir = useCallback((persona: string, iso: string) => {
    setPersonaId(persona);
    setFecha(iso);
    setGuardadoEn(null);
  }, []);

  // La cola se vuelve a pedir después de cada corrección, no al pasar de un día a otro.
  const cargarCola = useCallback(async () => {
    const supabase = createAdminSupabaseClient();
    const [dr, ap] = await Promise.all([
      supabase.rpc("fn_dias_por_revisar", { p_limite: LIMITE_DIAS_POR_REVISAR }),
      supabase.rpc("fn_marcas_apartadas"),
    ]);
    const porRevisar = dr.error ? null : ((dr.data as unknown as DiaPorRevisar[]) ?? []);
    const apartadas = ap.error ? null : ((ap.data satisfies MarcaApartada[]) ?? []);
    const marcas = porRevisar
      ? await traerMarcasDesordenadas(porRevisar.filter((d) => !d.periodo_pagado && (d.motivo === "secuencia_imposible" || d.motivo == null)))
      : null;
    // Lo que falló se queda como estaba: una lista vacía por error se lee como «no hay nada que revisar».
    setCola((antes) => ({ porRevisar: porRevisar ?? antes.porRevisar, apartadas: apartadas ?? antes.apartadas, marcas: marcas ?? antes.marcas }));
    return { errDias: dr.error, errApartadas: ap.error };
  }, []);

  const cargarBase = useCallback(async () => {
    const supabase = createAdminSupabaseClient();
    const { data } = await supabase.auth.getSession();
    if (!data.session) { router.replace("/admin/login"); return; }
    // Sin filtro de estado en la base, a propósito: la lista solo muestra a quien sigue activo, pero un día que se abre desde
    // la cola o desde un enlace puede ser de alguien que ya cesó, y sin su fila quedaría sin nombre.
    const [p, s, c] = await Promise.all([
      supabase.from("personas").select("id, nombres, apellidos, rol, sede_base_id, tipo_vinculo, personal_direccion, estado")
        .eq("cuenta_de_servicio", false).order("nombres"),
      supabase.from("sedes").select("id, nombre").order("nombre"),
      cargarCola(),
    ]);
    // DURAS (afirman algo sobre una persona o un pago): el equipo, los días por revisar y las marcas apartadas. BLANDAS (solo
    // comodidad): sedes, que es un filtro.
    setBaseFalla(loQueNoSePudo([
      { error: p.error, que: "la lista del equipo" },
      { error: c.errDias, que: "los días por revisar" },
      { error: c.errApartadas, que: "las marcas que el terminal no pudo registrar" },
    ]));
    setFalloAlTraer({ pendientes: Boolean(c.errDias ?? c.errApartadas), equipo: Boolean(p.error) });
    if (!p.error) setPersonas((p.data as Persona[]) ?? []);
    if (!s.error) setSedes((s.data as Sede[]) ?? []);

    setListo(true);
  }, [router, cargarCola]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- abrir la pantalla pide sus datos; el estado se pone después del await.
    void cargarBase();
  }, [cargarBase]);

  // Si se pasa rápido de un día a otro, la respuesta que vale es la del último pedido, no la última en llegar.
  // Y una acción que termina cuando ya se pasó a otro día no vuelve a traer el anterior: dejaría la pantalla en «Cargando».
  const pedido = useRef(0);
  const diaMirado = useRef("");
  const cargarDia = useCallback(async () => {
    if (!personaId || diaMirado.current !== claveDeDia(personaId, fecha)) return;
    const mio = ++pedido.current;
    setDiaError(null);
    const supabase = createAdminSupabaseClient();
    const [incoh, mk, jor, turno, horario, lev] = await Promise.all([
      supabase.rpc("fn_dia_incoherente", { p_persona_id: personaId, p_fecha: fecha }),
      // Las marcas de la JORNADA, no las del calendario: la salida de las 00:20 lleva `fecha_jornada` del día anterior y es de
      // ese día (0240), la misma regla con la que `fn_recalcular_jornada` cuenta las horas. Por calendario, a quien cerró tienda
      // pasada la medianoche le «faltaba la salida» un día y le sobraba una marca al siguiente.
      supabase.from("marcajes")
        .select("id, tipo, motivo_otro, timestamp_marca, fecha_jornada, origen, estado_revision, anulada_at, anulada_por, anulada_motivo")
        .eq("persona_id", personaId)
        .or(filtroDelDia(fecha))
        .order("timestamp_marca"),
      supabase.from("jornadas").select("estado, horas_trabajadas, minutos_tarde, entrada_ts, salida_final_ts, horario_aplicado")
        .eq("persona_id", personaId).eq("fecha", fecha).maybeSingle(),
      // Contra qué se mide la tardanza: el turno puntual manda sobre el horario base (la prioridad de fn_recalcular_jornada,
      // espejada en jornada-esperada.ts). `dias_laborables` hace falta para saber si el día era laborable.
      supabase.from("turnos").select("hora_entrada, hora_salida, es_descanso").eq("persona_id", personaId).eq("fecha", fecha).maybeSingle(),
      supabase.from("horarios_asignados")
        .select("persona_id, vigente_desde, vigente_hasta, hora_entrada, hora_salida, dias_laborables, horario_por_dia, almuerzo_min_minutos")
        .eq("persona_id", personaId).lte("vigente_desde", fecha).or(`vigente_hasta.is.null,vigente_hasta.gte.${fecha}`)
        .order("vigente_desde", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("tardanzas_justificadas").select("motivo, observacion").eq("persona_id", personaId).eq("fecha", fecha).maybeSingle(),
    ]);
    if (mio !== pedido.current) return;
    if (mk.error || jor.error) {
      // Sin marcajes ni jornada no hay día que mostrar: se dice, y se puede reintentar.
      setDiaError(mensajeDeError((mk.error ?? jor.error)!, "cargar el día"));
      return;
    }
    // Si una consulta de contexto no contestó, NO se afirma lo contrario: «sin horario vigente» a alguien que sí lo tiene es
    // una afirmación falsa. Se marca, y el día lo dice.
    const sinHorario = Boolean(turno.error || horario.error);
    const turnoDelDia = (turno.data as TurnoDia) ?? null;
    const jornada = (jor.data as Jornada) ?? null;
    const { propias, deAyer } = repartir((mk.data as Marcaje[]) ?? [], fecha);
    setDia({
      clave: claveDeDia(personaId, fecha),
      marcajes: propias,
      deMadrugada: deAyer.find((m) => m.anulada_at === null) ?? null,
      parcial: faltanMarcasPorVer(propias.filter((m) => m.anulada_at === null), jornada),
      jornada,
      turno: turnoDelDia,
      esperado: sinHorario ? null : esperadoDelDia(fecha, turnoDelDia, (horario.data as HorarioTramo) ?? null),
      incoherente: !incoh.error && incoh.data === true,
      levantada: (lev.data as { motivo: string } | null) ?? null,
      fallas: { esperado: sinHorario, levantamiento: Boolean(lev.error), secuencia: Boolean(incoh.error) },
    });
  }, [personaId, fecha]);

  useEffect(() => {
    diaMirado.current = claveDeDia(personaId, fecha);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- elegir persona o fecha carga el día; el estado se pone después del await.
    void cargarDia();
  }, [cargarDia, personaId, fecha]);

  useEffect(() => {
    // Sin filtrar por vigencia y solo al cambiar de persona: no depende de la fecha que se mira.
    const supabase = createAdminSupabaseClient();
    const pedidos: Promise<HorarioTramo[]> = personaId
      ? Promise.resolve(
          supabase.from("horarios_asignados")
            .select("persona_id, vigente_desde, vigente_hasta, hora_entrada, hora_salida, dias_laborables, horario_por_dia, almuerzo_min_minutos")
            .eq("persona_id", personaId)
            .then(({ data }) => (data as HorarioTramo[]) ?? []),
        )
      : Promise.resolve([]);
    void pedidos.then(setTramos);
  }, [personaId]);

  const refrescar = useCallback(async () => { await Promise.all([cargarDia(), cargarCola()]); }, [cargarDia, cargarCola]);

  async function guardarCambio(c: CambioListo) {
    setProcesando(true);
    const supabase = createAdminSupabaseClient();
    let error: { message: string } | null = null;
    if (c.modo === "editar") {
      // Tipo y hora en una sola corrección (mig. 0081). Se manda solo lo que cambió.
      ({ error } = await supabase.rpc("fn_corregir_marca", {
        p_marcaje_id: c.marcaje.id,
        p_nuevo_tipo: c.nuevoTipo !== c.marcaje.tipo ? c.nuevoTipo : undefined,
        // El día del RELOJ de esa marca, no el de la jornada: la de las 00:20 se corrige dentro de su propia madrugada.
        p_nuevo_ts: c.nuevaHora !== horaDeMarca(c.marcaje.timestamp_marca) ? (instanteDeMarca(fechaLima(c.marcaje.timestamp_marca), c.nuevaHora) ?? undefined) : undefined,
        p_motivo: c.motivo,
      }));
    } else if (c.modo === "agregar") {
      ({ error } = await supabase.rpc("fn_agregar_marcaje", {
        p_persona_id: personaId,
        p_tipo: c.tipo,
        p_ts: instanteDeMarca(fecha, c.hora)!,
        p_motivo: c.motivo,
        p_motivo_otro: c.tipo === "salida_otro" ? (c.motivoOtro || undefined) : undefined,
      }));
    } else {
      const fn = { anular: "fn_anular_marcaje", reactivar: "fn_reactivar_marcaje", confirmar: "fn_confirmar_auto_cierre" } as const;
      ({ error } = await supabase.rpc(fn[c.modo], { p_marcaje_id: c.marcaje.id, p_motivo: c.motivo }));
    }
    // Las marcas que quedaron después de una salida final. Van después de la corrección: si esta falla, no se anula nada.
    let anuladas = 0;
    const corregida = !error;
    if (!error && c.modo === "editar") {
      for (const m of c.anularTambien) {
        const r = await supabase.rpc("fn_anular_marcaje", { p_marcaje_id: m.id, p_motivo: `${c.motivo} — queda después de la salida final` });
        if (r.error) { error = r.error; break; }
        anuladas += 1;
      }
    }
    setProcesando(false);
    if (error) {
      // Si no se guardó nada, la ventana se queda abierta con lo escrito. Si la corrección sí entró y falló una anulación, se cierra:
      // volver a guardar lo mismo daría «no hay nada que cambiar».
      if (corregida) {
        setAccion(null);
        avisar("error", `La corrección se guardó${anuladas > 0 ? ` y se ${anuladas === 1 ? "anuló 1 marca" : `anularon ${anuladas} marcas`}` : ""}, pero falta anular ${(c.modo === "editar" ? c.anularTambien.length : 0) - anuladas}: ${error.message}`);
      } else avisar("error", error.message);
      await refrescar();
      return;
    }
    setAccion(null);
    await refrescar();
    setGuardadoEn(clave);
    if (anuladas > 0) avisar("ok", `También ${anuladas === 1 ? "se anuló 1 marca" : `se anularon ${anuladas} marcas`} de después de la salida.`);
  }

  async function guardarApartada(motivo: string) {
    if (!accionApartada) return;
    const { marca, resolucion } = accionApartada;
    setProcesando(true);
    const { error } = await createAdminSupabaseClient().rpc("fn_marca_apartada_resolver", { p_id: marca.id, p_resolucion: resolucion, p_motivo: motivo });
    setProcesando(false);
    if (error) {
      // El error de fn_registrar_marcaje sube tal cual: si el día está en un periodo pagado hay que reabrirlo antes, y eso es
      // lo que dice el mensaje. La marca NO queda resuelta y la ventana sigue abierta con el motivo escrito.
      avisar("error", mensajeDeError(error, "resolver la marca apartada"));
      return;
    }
    setAccionApartada(null);
    await refrescar();
    setGuardadoEn(clave);
    avisar("ok", resolucion === "repuesta"
      ? "Marca registrada con su hora original. El aviso del terminal bajará solo en unos minutos."
      : "Marca descartada. No se registró ningún marcaje.");
  }

  // Una por una y en orden de hora: la máquina de estados del marcaje exige entrada antes que salida, y repuestas al revés se
  // rechazarían entre sí. La que la base rechace se queda en la lista y se informa, no se oculta.
  async function guardarTodasLasApartadas(motivo: string) {
    setProcesando(true);
    const supabase = createAdminSupabaseClient();
    let repuestas = 0;
    const fallos: string[] = [];
    for (const m of [...cola.apartadas].sort((a, b) => a.timestamp_cliente.localeCompare(b.timestamp_cliente))) {
      const { error } = await supabase.rpc("fn_marca_apartada_resolver", { p_id: m.id, p_resolucion: "repuesta", p_motivo: motivo });
      if (error) fallos.push(`${m.persona} ${m.fecha} ${horaDeMarca(m.timestamp_cliente)}: ${mensajeDeError(error, "resolver la marca apartada")}`);
      else repuestas++;
    }
    setProcesando(false);
    setMasivaAbierta(false);
    if (fallos.length === 0) avisar("ok", `${repuestas} marcas registradas con su hora original.`);
    else avisar("error", `${repuestas} registradas, ${fallos.length} no se pudieron: ${fallos.slice(0, 3).join("; ")}${fallos.length > 3 ? " …" : ""} Revísalas una a una.`);
    await refrescar();
  }

  async function levantarTardanza(motivo: string, observacion: string | null) {
    setProcesando(true);
    const { error } = await createAdminSupabaseClient().rpc("fn_levantar_tardanza", { p_persona_id: personaId, p_fecha: fecha, p_motivo: motivo, p_observacion: observacion });
    setProcesando(false);
    if (error) { avisar("error", error.message); return; }
    setLevantando(false);
    await cargarDia();
    avisar("ok", "Tardanza levantada. La hora real no se tocó.");
  }
  async function quitarLevantamiento() {
    const { error } = await createAdminSupabaseClient().rpc("fn_quitar_levantamiento", { p_persona_id: personaId, p_fecha: fecha });
    if (error) { avisar("error", error.message); return; }
    await cargarDia();
  }

  const personaPorId = useMemo(() => new Map(personas.map((p) => [p.id, p])), [personas]);
  // El nombre de quién corrigió sale de la lista ya cargada, sin depender de un embed de PostgREST.
  const nombrePorId = useMemo(() => new Map(personas.map((p) => [p.id, `${p.nombres} ${p.apellidos}`])), [personas]);
  const sedePorId = useMemo(() => new Map(sedes.map((s) => [s.id, s.nombre])), [sedes]);
  const puedeCorregir = puedeOperarEquipo(rol);
  const esLider = esRolEncargada(rol);

  // La cola trae la sede en código («TRU»): se muestra con su nombre, como en «Equipo».
  const { pendientes, avisos } = useMemo(() => {
    const conNombre = (p: Pendiente): Pendiente => ({ ...p, sede: sedePorId.get(personaPorId.get(p.personaId)?.sede_base_id ?? "") ?? p.sede });
    // Una líder de equipo no corrige su propia asistencia ni la de un admin (`fn_verificar_corrector` lo rechaza): esos días no
    // son un pendiente suyo, y «Siguiente» la llevaría una y otra vez al mismo.
    const laPuede = (p: Pendiente) => !esLider || !yo || (p.personaId !== yo.id && !ROLES_DO.includes(personaPorId.get(p.personaId)?.rol ?? ""));
    const c = armarCola({ ...cola, veTodasLasSedes: !esLider });
    return { pendientes: c.pendientes.filter(laPuede).map(conNombre), avisos: c.avisos.filter(laPuede).map(conNombre) };
  }, [cola, esLider, yo, sedePorId, personaPorId]);

  // Qué se ve primero, una sola vez y cuando ya se sabe quién mira: el día del enlace (?persona=…&fecha=…) o, en computadora, el
  // primer pendiente. En el teléfono hay una sola columna, así que ahí se empieza por la lista.
  const yaAbrio = useRef(false);
  useEffect(() => {
    if (!listo || !yo || yaAbrio.current) return;
    yaAbrio.current = true;
    const url = new URLSearchParams(window.location.search);
    const deEnlace = url.get("persona");
    /* eslint-disable react-hooks/set-state-in-effect -- leer la URL y elegir el primer día al abrir, una sola vez. */
    if (deEnlace) {
      const iso = url.get("fecha") || hoyLima();
      abrir(deEnlace, iso);
      if (![...pendientes, ...avisos].some((x) => x.clave === claveDeDia(deEnlace, iso))) setPestana("equipo");
    } else if (pendientes.length === 0) {
      setPestana(avisos.length > 0 ? "pendientes" : "equipo");
    } else if (window.matchMedia("(min-width: 768px)").matches) {
      abrir(pendientes[0].personaId, pendientes[0].fecha);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [listo, yo, pendientes, avisos, abrir]);
  const texto = busqueda.trim().toLocaleLowerCase("es");
  const filtrarCola = (lista: Pendiente[]) => lista.filter((p) =>
    (!sedeFiltro || personaPorId.get(p.personaId)?.sede_base_id === sedeFiltro) && (!texto || p.nombre.toLocaleLowerCase("es").includes(texto)));
  const pendientesVisibles = filtrarCola(pendientes);

  // Solo quien sigue activo entra a «Equipo»: a quien ya cesó no se le ofrece aquí (decisión de Felipe, 2026-09-30). Su día no
  // desaparece: sigue en la cola (`fn_dias_por_revisar`, que por la 0422 aún incluye al cesado sin liquidar) y en un enlace. Y
  // una líder de equipo no puede corregir su propia asistencia ni la de un admin.
  const cuantosPorPersona = new Map<string, number>();
  for (const p of pendientes) cuantosPorPersona.set(p.personaId, (cuantosPorPersona.get(p.personaId) ?? 0) + 1);
  const equipo = personas
    .filter((p) => p.estado === "activo" && !(esLider && yo && (p.id === yo.id || ROLES_DO.includes(p.rol))))
    .filter((p) => (!sedeFiltro || p.sede_base_id === sedeFiltro) && (!texto || `${p.nombres} ${p.apellidos}`.toLocaleLowerCase("es").includes(texto)))
    .map((p) => ({ id: p.id, nombre: `${p.nombres} ${p.apellidos}`, sede: sedePorId.get(p.sede_base_id) ?? "Sin sede", pendientes: cuantosPorPersona.get(p.id) ?? 0 }));

  const persona = personaPorId.get(personaId);
  const diaVigente = dia?.clave === clave ? dia : null;
  const diasPendientes = useMemo(() => new Set(pendientes.filter((p) => p.personaId === personaId).map((p) => p.fecha)), [pendientes, personaId]);
  // ¿El turno puntual de este día copia un horario que la persona YA NO TIENE? Solo importa si el turno es lo que manda ese día.
  const turnoViejo = useMemo(() => diaVigente?.esperado?.origen === "turno" && diaVigente.turno !== null
    && esTurnoEspejoViejo(fecha, diaVigente.turno, tramos), [diaVigente, tramos, fecha]);

  if (rol !== null && !puedeCorregir) {
    return (
      <div className="flex flex-1 flex-col">
        <main className="flex flex-1 items-center justify-center p-6">
          <p className="max-w-md text-center text-taupe">
            No tienes permiso para corregir marcajes. Si necesitas un cambio, pídeselo a Felipe o Carlos.
          </p>
        </main>
      </div>
    );
  }

  const irASemana = (dias: number) => {
    const destino = addDias(fecha, dias);
    abrir(personaId, destino > hoy ? hoy : destino);
  };

  return (
    <div className="flex flex-1 flex-col px-4 pb-8 pt-6 md:px-6">
      <CabeceraPagina
        sobretitulo={sobretituloDeHoy("Asistencia")}
        titulo="Corregir marcajes"
        descripcion="Corrige una hora, agrega una marca olvidada o anula un duplicado. Cada cambio pide un motivo."
        ayuda={
          <AyudaPantalla
            titulo="Cómo funciona Corregir marcajes"
            intro="Aquí se arregla lo que el terminal no pudo resolver solo. Nada se borra: toda corrección queda con quién, qué y cuándo."
            secciones={[
              { titulo: "Pendientes", texto: "Los días que piden una decisión, de cualquier fecha, con su problema escrito. Primero van las marcas que no llegaron a registrarse: mientras no se reponen, ese día se paga como si no hubiera venido." },
              { titulo: "Equipo", texto: "Para corregir a alguien que no está en Pendientes. Elige a la persona y muévete por su semana." },
              { titulo: "Corregir una hora", texto: "Toca la hora de la marca. Ahí mismo puedes cambiar su tipo o anularla. Una marca anulada no cuenta, pero se puede devolver al día." },
              { titulo: "La salida del sistema", texto: "Si nadie marcó la salida, el cierre nocturno pone una hora. Confírmala si es la buena o pon la real: la del sistema se retira sola." },
              { titulo: "Periodo pagado", texto: "Un día de un periodo ya pagado no se puede corregir sin reabrirlo primero." },
            ]}
          />
        }
        accion={
          // En el teléfono, con un día abierto, el filtro de la lista no filtra nada que se vea.
          <div className={personaId ? "hidden md:block" : undefined}>
            <CampoSelect aria-label="Sede" value={sedeFiltro} onChange={(e) => setSedeFiltro(e.target.value)} className="min-h-11 md:min-h-0">
              <option value="">Todas las sedes</option>
              {sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </CampoSelect>
          </div>
        }
      />

      {baseFalla.length > 0 && (
        <BannerAviso role="alert" variante="alerta" titulo={<>No se pudo traer: {baseFalla.join(", ")}.</>} className="mb-4">
          <p className="mb-3 text-taupe">Lo que ves puede estar incompleto: que una lista salga vacía no quiere decir que no haya nada pendiente.</p>
          <Boton tamano="sm" className="min-h-11 md:min-h-0" onClick={() => void cargarBase()}>Reintentar</Boton>
        </BannerAviso>
      )}

      <div className={`grid grid-cols-1 gap-4 md:items-start ${listaOculta ? "" : "md:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[20rem_minmax(0,1fr)]"}`}>
        {/* En el teléfono hay UNA columna: la lista, y al abrir a alguien, su día. Desde `md` van lado a lado y la lista se
            queda a la vista con su propio desplazamiento. */}
        <div className={`${personaId ? "hidden" : "flex"} ${listaOculta ? "md:hidden" : "md:flex"} min-h-0 flex-col md:sticky md:top-20 md:max-h-[max(24rem,calc(100dvh-14.5rem))]`}>
          <Cola
            cargando={!listo}
            fallo={falloAlTraer}
            deUnaSede={sedeFiltro !== ""}
            pestana={pestana}
            alCambiarPestana={setPestana}
            pendientes={pendientesVisibles}
            avisos={filtrarCola(avisos)}
            equipo={equipo}
            busqueda={busqueda}
            alBuscar={setBusqueda}
            claveAbierta={clave}
            personaAbierta={personaId}
            alAbrirDia={(p) => abrir(p.personaId, p.fecha)}
            alAbrirPersona={(id) => abrir(id, fecha)}
            alOcultar={() => setListaOculta(true)}
            sinRegistrar={cola.apartadas.length}
            alRegistrarTodas={() => setMasivaAbierta(true)}
            puedeHaberMas={cola.porRevisar.length >= LIMITE_DIAS_POR_REVISAR}
          />
        </div>

        <div className={`${personaId ? "flex" : "hidden md:flex"} min-w-0 flex-col gap-4`}>
          {(personaId || listaOculta) && (
            <div className={`flex gap-2 ${listaOculta ? "" : "md:hidden"}`}>
              <Boton variante="sutil" className="inline-flex min-h-11 items-center gap-1 md:hidden" onClick={() => setPersonaId("")}>
                <ChevronLeft size={16} strokeWidth={1.8} aria-hidden /> Volver a la lista
              </Boton>
              {listaOculta && (
                <Boton variante="sutil" tamano="sm" className="hidden items-center gap-1.5 md:inline-flex" onClick={() => setListaOculta(false)}>
                  <PanelLeftOpen size={14} strokeWidth={1.8} aria-hidden /> Mostrar la lista{pendientes.length > 0 ? ` (${pendientes.length} por corregir)` : ""}
                </Boton>
              )}
            </div>
          )}

          {!listo ? (
            <TarjetaInfo><Cargando /></TarjetaInfo>
          ) : !persona ? (
            <EstadoVacio accion={pestana !== "equipo" && <Boton onClick={() => setPestana("equipo")}>Ver el equipo</Boton>}>
              {personaId ? "No se encontró a esa persona." : pendientesVisibles.length > 0 ? "Elige un pendiente de la lista." : "No hay marcajes por corregir. Para revisar a alguien, búscalo en Equipo."}
            </EstadoVacio>
          ) : (
            <>
              <TarjetaInfo como="section" aria-label="Persona y semana" className="@container flex flex-col gap-4">
                {/* Angosto: el nombre con su historial, y debajo la fecha. Ancho: todo en una línea. */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Iniciales nombre={`${persona.nombres} ${persona.apellidos}`} grande />
                    <div className="min-w-0">
                      <h2 className="font-serif text-xl leading-tight text-tinta">{persona.nombres} {persona.apellidos}</h2>
                      <LineaDeDatos className="mt-1" datos={[{ icono: MapPin, rotulo: "Sede", valor: sedePorId.get(persona.sede_base_id) ?? "" }]} />
                    </div>
                  </div>
                  <button
                    ref={botonHistorial} type="button" onClick={() => setHistorialAbierto(true)}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-control border border-borde-control px-3 text-sm font-medium transition-colors duration-150 hover:bg-sand/50 md:min-h-9 @lg:order-3"
                  >
                    <History size={15} strokeWidth={1.8} aria-hidden /> <span className="sr-only @sm:not-sr-only">Historial</span>
                  </button>
                  <div className="flex w-full items-center gap-2 @lg:order-2 @lg:w-auto">
                    <span className="@lg:hidden"><FlechaDeSemana grande hacia={-1} onSemana={irASemana} /></span>
                    <div className="min-w-0 flex-1 @lg:flex-none">
                      <Campo
                        type="date" aria-label="Ir a una fecha" value={fecha} className="min-h-11 w-full md:min-h-0"
                        onChange={(e) => { if (e.target.value) abrir(personaId, e.target.value); }}
                      />
                    </div>
                    <span className="@lg:hidden"><FlechaDeSemana grande hacia={1} onSemana={irASemana} bloqueada={addDias(lunesDeLaSemana(fecha), 7) > hoy} /></span>
                  </div>
                </div>
                <SemanaDePersona
                  personaId={personaId}
                  fecha={fecha}
                  hoy={hoy}
                  pendientes={diasPendientes}
                  refresco={diaVigente ? `${diaVigente.jornada?.horas_trabajadas ?? ""}|${diaVigente.jornada?.minutos_tarde ?? ""}|${diaVigente.levantada ? 1 : 0}|${diaVigente.marcajes.length}` : ""}
                  onElegir={(iso) => abrir(personaId, iso)}
                  onSemana={irASemana}
                />
              </TarjetaInfo>

              {diaVigente && diaError && (
                <BannerAviso role="alert" variante="alerta" enLinea titulo="No se pudo actualizar este día.">
                  <span className="text-taupe">Lo de abajo puede ser de antes de tu último cambio. </span>
                  <Boton variante="enlace" className="font-medium" onClick={() => void cargarDia()}>Reintentar</Boton>
                </BannerAviso>
              )}
              {diaVigente ? (
                <DiaAbierto
                  fecha={fecha}
                  hoy={hoy}
                  marcajes={diaVigente.marcajes}
                  deMadrugada={diaVigente.deMadrugada}
                  parcial={esLider && diaVigente.parcial}
                  jornada={diaVigente.jornada}
                  esperado={diaVigente.esperado}
                  leTocaHorario={leCorrespondeHorario(persona.tipo_vinculo, persona.personal_direccion)}
                  esDireccion={persona.personal_direccion}
                  fallas={diaVigente.fallas}
                  incoherente={diaVigente.incoherente}
                  motivoAviso={cola.porRevisar.find((d) => claveDeDia(d.persona_id, d.fecha) === clave)?.motivo ?? null}
                  apartadas={cola.apartadas.filter((a) => claveDeDia(a.persona_id, a.fecha) === clave)}
                  turnoViejo={turnoViejo}
                  levantada={diaVigente.levantada ? { motivo: motivoDeTardanza(diaVigente.levantada.motivo).toLocaleLowerCase("es") } : null}
                  soloVeSuSede={esLider}
                  // Sin ver todas las marcas, o con el día de antes del último cambio, no se corrige: se agregaría una segunda
                  // entrada creyendo que falta.
                  puedeCorregir={puedeCorregir && !diaError && !(esLider && diaVigente.parcial)}
                  guardado={guardadoEn === clave && !diaError}
                  siguiente={siguientePendiente(pendientesVisibles, clave)}
                  alSiguiente={(p) => abrir(p.personaId, p.fecha)}
                  alAccion={setAccion}
                  alApartada={(marca, resolucion) => setAccionApartada({ marca, resolucion })}
                  alLevantar={() => setLevantando(true)}
                  alQuitarLevantamiento={() => void quitarLevantamiento()}
                  alReintentar={() => void cargarDia()}
                />
              ) : (
                <TarjetaInfo>
                  {diaError ? (
                    <BannerAviso role="alert" variante="alerta" enLinea>
                      <p className="text-tinta">{diaError}</p>
                      <Boton tamano="sm" className="mt-2 min-h-11 md:min-h-0" onClick={() => void cargarDia()}>Reintentar</Boton>
                    </BannerAviso>
                  ) : <Cargando compacto />}
                </TarjetaInfo>
              )}
            </>
          )}
        </div>
      </div>

      {accion && persona && diaVigente && (
        <VentanaMarca
          key={`${accion.modo}-${accion.modo === "agregar" ? accion.tipo : accion.marcaje.id}`}
          accion={accion}
          nombre={`${persona.nombres} ${persona.apellidos}`}
          dia={diaLargo(fecha)}
          fecha={fecha}
          esperado={diaVigente.esperado}
          marcajes={diaVigente.marcajes}
          procesando={procesando}
          alCerrar={() => setAccion(null)}
          alAnular={(marcaje) => setAccion({ modo: "anular", marcaje })}
          alGuardar={(c) => void guardarCambio(c)}
        />
      )}
      {accionApartada && (
        <VentanaApartada accion={accionApartada} dia={diaLargo(accionApartada.marca.fecha)} procesando={procesando} alCerrar={() => setAccionApartada(null)} alGuardar={(m) => void guardarApartada(m)} />
      )}
      {masivaAbierta && (
        <VentanaTodasLasApartadas marcas={cola.apartadas} procesando={procesando} alCerrar={() => setMasivaAbierta(false)} alGuardar={(m) => void guardarTodasLasApartadas(m)} />
      )}
      {levantando && <VentanaLevantarTardanza procesando={procesando} alCerrar={() => setLevantando(false)} alGuardar={(m, o) => void levantarTardanza(m, o)} />}

      <Drawer abierto={historialAbierto} onCerrar={() => setHistorialAbierto(false)} titulo={persona ? `Historial de ${persona.nombres} ${persona.apellidos}` : "Historial"} volverElFocoA={botonHistorial}>
        {personaId && <HistorialDePersona key={personaId} personaId={personaId} nombrePorId={nombrePorId} />}
      </Drawer>
    </div>
  );
}
