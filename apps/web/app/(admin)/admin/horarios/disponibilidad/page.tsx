"use client";

// «Disponibilidad del equipo» (0584).
//
// QUÉ PROMETE · que la líder de equipo vea qué días u horas NO puede trabajar
//               cada persona de su sede y por qué (0656: solo límites con
//               sustento), apruebe o converse lo que le mandaron diciendo si vio
//               la constancia, y registre uno por ella (0589); y
//               que DO, además, fije la jornada de cada una. Lo aprobado es lo que lee la
//               sugerencia de turnos (`fn_disponibilidad_vigente`).
// QUÉ ASUME   · la RLS de la 0584 decide qué filas ve cada quien (la líder, su
//               sede; DO, todas), y `fn_puede_resolver_disponibilidad` decide a
//               quién aprueba cada una. La pantalla solo esconde los botones que
//               de todos modos la base rechazaría: si se desincronizan, gana la
//               base y se ve su mensaje.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { esRolIntegrante, fechaLima, hoyLima, primeroDeMesLima, puedeFijarJornada, puedeVerDisponibilidadEquipo, puedeVerTodasLasSedes, sumarDias, sumarMeses } from "@cayla-dynamic/shared";
import { usePersonaActual } from "@/lib/admin/use-rol";
import { Cargando } from "@/components/cargando";
import { CabeceraHorarios } from "@/components/horarios/cabecera-horarios";
import { FichaDatos } from "@/components/ui/ficha-datos";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { Campo, CampoCasilla, CampoSelect } from "@/components/ui/campo";
import { Pista } from "@/components/ui/pista";
import { AreaTexto } from "@/components/ui/area-texto";
import { Filtro } from "@/components/ui/filtro";
import { Insignia } from "@/components/ui/insignia";
import { Modal } from "@/components/ui/modal";
import { ChevronRight } from "lucide-react";
import { Circulo } from "@/components/horarios/piezas";
import { CasillasDisponibles, LeyendaDisponible } from "@/components/horarios/semana-disponible";
import { avisarRespondido, useAvisosHorarios } from "@/lib/admin/use-avisos-horarios";
import { useAlDia } from "@/lib/tiempo-real";
import { useEsCelular } from "@/lib/use-vidrio-lateral";
import { useToast } from "@/components/toast";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { EditorDisponibilidad, type EnvioDisponibilidad } from "@/components/disponibilidad/editor-disponibilidad";
import { ResumenCorto } from "@/components/disponibilidad/resumen-corto";
import { PedidosDelEquipo } from "@/components/pedidos-turno/pedidos-del-equipo";
import { CambiosDelEquipo } from "@/components/cambios-turno/cambios-del-equipo";
import {
  MESES_MAXIMO, MOTIVOS, MOTIVOS_REGISTRO, SUSTENTOS, avisoDeHoras, avisosAlAprobar, avisosDelFijo, desdeBloques, diaMes, finMaximo, fotoDe, horasDisponibles, inicialDe,
  limiteDe, loDeDespues, queHay, soloLimites, tarjetasPorResponder, tieneHorarioFijo, vigenciaCorta, vigenciaInicial,
  type FilaDisponibilidad, type Motivo, type MotivoRegistro, type Sustento, type TarjetaPorResponder, type Ventana,
} from "@/lib/disponibilidad";

interface Persona {
  id: string;
  nombres: string;
  apellidos: string;
  rol: string | null;
  jornada_semanal_horas: number | null;
}

// La jornada PACTADA por contrato (0641): la que decide cuánto se le paga, no la de referencia de arriba.
interface Pacto {
  horas: number | null;   // null = el pacto se deshizo desde `desde`
  desde: string;
}

// Las horas que DO autorizó por escrito fuera del horario de esa persona (0641): se pagan a su hora base.
interface Autorizada {
  fecha: string;
  horas: number;
  tipo: "recuperacion" | "dia_adicional";
}

interface Disp extends FilaDisponibilidad {
  persona_id: string;
  tipo: "total" | "parcial";
  respuesta: string | null;
  /** Lo que dijo quien la aprobó sobre la constancia (0656). Null en lo de antes. */
  sustento: Sustento | null;
}

const etiquetaMotivo = (m: Motivo | null) => MOTIVOS.find((x) => x.valor === m)?.label ?? null;

const limitesDe = (d: Disp) => desdeBloques(soloLimites(d.disponibilidad_bloques));
/** Su semana tipo; null si no limita nada. */
const semanaDe = (d: Disp) => (soloLimites(d.disponibilidad_bloques).length === 0 ? null : limitesDe(d).semana);

/** «Estudios, desde el 1 ene»; sin motivo, «Desde el 1 ene». */
function porQueYDesde(d: Disp): string {
  const motivo = etiquetaMotivo(d.motivo), vigencia = vigenciaCorta(d.vigente_desde, d.vigente_hasta);
  return motivo ? `${motivo}, ${vigencia.toLowerCase()}` : vigencia;
}

/** Lo que dijo. Una «total» no trae bloques, así que sale «Puede cualquier día y hora» sin preguntarlo aparte. */
function Dicho({ d, enUna }: { d: Disp; enUna?: boolean }) {
  const { semana, excepciones } = limitesDe(d);
  return <ResumenCorto semana={semana} excepciones={excepciones} quien="ella" enUna={enUna} />;
}

export default function DisponibilidadDelEquipo() {
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const yo = usePersonaActual();
  const toast = useToast();
  const [sedes, setSedes] = useState<{ id: string; nombre: string }[]>([]);
  const [sedeId, setSedeId] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const { porSede, total: porResponder } = useAvisosHorarios();
  const [personas, setPersonas] = useState<Persona[] | null>(null);
  const [disps, setDisps] = useState<Disp[]>([]);
  const [tarjetas, setTarjetas] = useState<TarjetaPorResponder<Disp>[]>([]);
  const [ventana, setVentana] = useState<Ventana[]>([]);
  const [meses, setMeses] = useState(MESES_MAXIMO);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState({ n: 0, fondo: false });
  /** La última sede que se llegó a leer. */
  const leida = useRef<string | null>(null);
  const [registrando, setRegistrando] = useState<{ persona: Persona; cual?: Disp } | null>(null);
  const [jornadaDe, setJornadaDe] = useState<Persona | null>(null);
  const [pactoDe, setPactoDe] = useState<Persona | null>(null);
  const [pactos, setPactos] = useState<Record<string, Pacto>>({});
  const [autorizadasDe, setAutorizadasDe] = useState<Persona | null>(null);
  const [autorizadas, setAutorizadas] = useState<Record<string, Autorizada[]>>({});

  const esDO = puedeFijarJornada(yo?.rol);
  const sedeElegida = sedeId ?? yo?.sedeBaseId ?? null;

  useEffect(() => {
    if (!yo || !puedeVerTodasLasSedes(yo.rol)) return;
    let vivo = true;
    void supabase.from("sedes").select("id, nombre").eq("activa", true).order("nombre")
      .then(({ data }) => { if (vivo) setSedes((data as { id: string; nombre: string }[]) ?? []); });
    return () => { vivo = false; };
  }, [supabase, yo]);

  useEffect(() => {
    if (!sedeElegida) return;
    let vivo = true;
    void (async () => {
      const { data: ps, error: e1 } = await supabase.from("personas")
        .select("id, nombres, apellidos, rol, jornada_semanal_horas")
        .eq("sede_base_id", sedeElegida).eq("estado", "activo").eq("cuenta_de_servicio", false)
        .order("nombres");
      const ids = ((ps as Persona[] | null) ?? []).map((p) => p.id);
      const [{ data: ds, error: e2 }, { data: ven }, { data: pc }, { data: au }, { data: mx }] = await Promise.all([
        ids.length
          ? supabase.from("disponibilidades")
              .select("id, persona_id, tipo, motivo, nota, vigente_desde, vigente_hasta, estado, horario_fijo, creada_at, respuesta, sustento, disponibilidad_bloques(dia_semana, fecha, desde, hasta, estado)")
              .in("persona_id", ids).in("estado", ["enviada", "aprobada", "conversar"])
              .order("creada_at", { ascending: false }).order("id", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        supabase.rpc("fn_sede_ventana_semanal", { p_sede_id: sedeElegida }),
        // Solo DO y administración pueden leerla (RLS); para el resto vuelve vacía y no se muestra nada.
        ids.length
          ? supabase.from("jornadas_pactadas").select("persona_id, horas_semana, vigente_desde")
              .in("persona_id", ids).order("vigente_desde", { ascending: true })
          : Promise.resolve({ data: [], error: null }),
        // Solo DO las ve, y solo las de los últimos 45 días en adelante: lo anterior ya está pagado.
        esDO
          ? supabase.from("horas_autorizadas").select("persona_id, fecha, horas, tipo")
              .in("persona_id", ids).gte("fecha", sumarDias(hoyLima(), -45)).order("fecha", { ascending: true })
          : Promise.resolve({ data: [], error: null }),
        supabase.rpc("fn_limite_meses_maximo"),
      ]);
      if (!vivo) return;
      if (e1 || e2) {
        // De fondo, un corte no se avisa cada vez: se queda lo último que se vio y la próxima lectura lo intenta de nuevo.
        if (recarga.fondo && leida.current === sedeElegida) return;
        setError(mensajeDeError(e1 ?? e2, "leer la disponibilidad del equipo"));
        return;
      }
      setError(null);
      const mismaSede = leida.current === sedeElegida;
      leida.current = sedeElegida;
      const leidas = (ds as unknown as Disp[]) ?? [];
      setPersonas((ps as Persona[]) ?? []);
      setDisps(leidas);
      const enviadas = ids.flatMap((id) => leidas.filter((d) => d.persona_id === id && d.estado === "enviada"));
      setTarjetas((ts) => tarjetasPorResponder(mismaSede ? ts : null, enviadas));
      setVentana((ven as Ventana[] | null) ?? []);
      setMeses((mx as number | null) ?? MESES_MAXIMO);
      // De cada persona vale la fila más reciente: la vigente o la que está por empezar.
      const mapa: Record<string, Pacto> = {};
      for (const f of (pc as { persona_id: string; horas_semana: number | null; vigente_desde: string }[] | null) ?? []) {
        mapa[f.persona_id] = { horas: f.horas_semana, desde: f.vigente_desde };
      }
      setPactos(mapa);
      const horasAut: Record<string, Autorizada[]> = {};
      for (const f of (au as ({ persona_id: string } & Autorizada)[] | null) ?? []) {
        (horasAut[f.persona_id] ??= []).push({ fecha: f.fecha, horas: f.horas, tipo: f.tipo });
      }
      setAutorizadas(horasAut);
    })();
    return () => { vivo = false; };
  }, [supabase, sedeElegida, recarga, esDO]);

  // Lo que mandan mientras la pantalla está abierta aparece solo: sin esto, la líder registraba por ella encima de lo que acababa de mandar.
  useAlDia(["horarios", "personas"], useCallback(() => setRecarga((r) => ({ n: r.n + 1, fondo: true })), []), { activo: puedeVerDisponibilidadEquipo(yo?.rol) });

  if (!yo) return <Cargando />;
  if (!puedeVerDisponibilidadEquipo(yo.rol)) {
    return <BannerAviso variante="informativo">Esta pantalla es de la líder de equipo y de Desarrollo Organizacional.</BannerAviso>;
  }

  const recargar = () => setRecarga((r) => ({ n: r.n + 1, fondo: false }));
  const quitarTarjetaDe = (personaId: string) => setTarjetas((ts) => ts.filter((t) => t.d.persona_id !== personaId));
  const tarjetasDe = (llego: boolean) => tarjetas.filter((t) => t.llego === llego).map(({ d }) => {
    const p = personas?.find((x) => x.id === d.persona_id);
    const suyas = disps.filter((x) => x.persona_id === d.persona_id);
    const espera = suyas.find((x) => x.estado === "enviada");
    // La clave es la de lo que se está leyendo: al pasar a la nueva, la tarjeta empieza de cero y no le queda lo escrito para la anterior.
    return p && (
      <PorAprobar key={d.id} persona={p} pendiente={d} disps={suyas} ventana={ventana} meses={meses} yaNoEspera={espera?.id !== d.id}
        alLeerLaNueva={espera && (() => setTarjetas((ts) => ts.map((t) => (t.d.id === d.id ? { ...t, d: espera } : t))))} alQuitar={() => quitarTarjetaDe(p.id)}
        puedeResolver={p.id !== yo.id && (esDO || esRolIntegrante(p.rol))} supabase={supabase} avisar={toast.avisar} releer={recargar}
        onCambio={() => { quitarTarjetaDe(p.id); recargar(); avisarRespondido(); }} />
    );
  });

  return (
    <div className="flex flex-1 flex-col">
    <main className="flex-1 p-4 sm:p-6">
      <CabeceraHorarios
        seccion="disponibilidad"
        porResponder={porResponder}
        descripcion="Los días u horas que cada persona no puede, por estudios, salud, familia u otro trabajo. Lo que apruebas lo respeta la sugerencia de turnos, y avisa si alguien pone un turno encima. Quien no tiene límites sale en blanco."
        controles={sedes.length > 1 && (
          <div className="w-full sm:w-52">
            <CampoSelect tamano="sm" aria-label="Sede" value={sedeElegida ?? ""} onChange={(e) => { setAbierta(null); setSedeId(e.target.value); }}>
              {/* El número dice en qué sede esperan respuesta: sin él, el de la pestaña obligaría a abrirlas una por una. */}
              {sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}{porSede[s.id] ? ` (${porSede[s.id]} por responder)` : ""}</option>)}
            </CampoSelect>
          </div>
        )}
      />

      {error && <BannerAviso variante="alerta" role="alert">{error}</BannerAviso>}
      {!personas && !error && <Cargando />}
      {personas && personas.length === 0 && <EstadoVacio>No hay personas activas en esta sede.</EstadoVacio>}

      {personas && personas.length > 0 && (
        <div className="flex flex-col gap-8">
          {/* Todo lo que espera respuesta, junto y compacto: el formulario sale recién al responder. Vacío, no ocupa. */}
          <ul aria-label="Por responder" className="grid items-start gap-3 empty:hidden sm:grid-cols-2 xl:grid-cols-3">
            {tarjetasDe(false)}
            <PedidosDelEquipo supabase={supabase} personas={personas} yoId={yo.id} esDO={esDO} avisar={toast.avisar} />
            <CambiosDelEquipo supabase={supabase} personas={personas} yoId={yo.id} avisar={toast.avisar} />
            {/* Las que llegan con la pantalla abierta van al final: en medio, correrían el «Aprobar» de otra debajo del dedo. */}
            {tarjetasDe(true)}
          </ul>

          <section aria-label="Los límites de cada persona" className="@container">
            <LeyendaDisponible />
            <div aria-hidden className={`${COLUMNAS_DISPONIBLE} mt-3 pb-1 text-center text-xs text-taupe`}>
              <span />{["L", "Ma", "Mi", "J", "V", "S", "D"].map((d) => <span key={d}>{d}</span>)}<span />
            </div>
            <ul>
              {personas.map((p) => (
                <FilaPersona
                  key={p.id}
                  persona={p}
                  disps={disps.filter((d) => d.persona_id === p.id)}
                  ventana={ventana}
                  abierta={abierta === p.id}
                  alTocar={() => setAbierta((x) => (x === p.id ? null : p.id))}
                  puedeResolver={p.id !== yo.id && (esDO || esRolIntegrante(p.rol))}
                  esDO={esDO && p.id !== yo.id}
                  onRegistrar={(cual) => setRegistrando({ persona: p, cual })}
                  onJornada={() => setJornadaDe(p)} pacto={pactos[p.id]} onPacto={() => setPactoDe(p)}
                  autorizadas={autorizadas[p.id] ?? []} onAutorizar={() => setAutorizadasDe(p)}
                />
              ))}
            </ul>
          </section>
        </div>
      )}

      {registrando && (
        <ModalRegistrar persona={registrando.persona} cual={registrando.cual} disps={disps.filter((d) => d.persona_id === registrando.persona.id)} ventana={ventana} meses={meses} supabase={supabase}
          onCerrar={() => setRegistrando(null)} avisar={toast.avisar} releer={recargar}
          onListo={() => { quitarTarjetaDe(registrando.persona.id); setRegistrando(null); recargar(); avisarRespondido(); }} />
      )}
      {jornadaDe && (
        <ModalJornada persona={jornadaDe} supabase={supabase}
          onCerrar={() => setJornadaDe(null)} onListo={() => { setJornadaDe(null); recargar(); }} avisar={toast.avisar} />
      )}
      {autorizadasDe && (
        <ModalAutorizar persona={autorizadasDe} existentes={autorizadas[autorizadasDe.id] ?? []} supabase={supabase}
          onCerrar={() => setAutorizadasDe(null)} onListo={() => { setAutorizadasDe(null); recargar(); }} avisar={toast.avisar} />
      )}
      {pactoDe && (
        <ModalPacto persona={pactoDe} pacto={pactos[pactoDe.id]} supabase={supabase}
          onCerrar={() => setPactoDe(null)} onListo={() => { setPactoDe(null); recargar(); }} avisar={toast.avisar} />
      )}
    </main>
    </div>
  );
}

type Avisar = (tipo: "ok" | "error", texto: string) => void;
type Cliente = ReturnType<typeof createAdminSupabaseClient>;

/**
 * Una disponibilidad que mandaron y espera respuesta. Cerrada dice de quién es, su semana dibujada y si hay algo que mirar; al tocarla sale lo
 * exacto y qué responderle, como en los pedidos y los cambios que van a su lado. «Aprobar» está solo adentro: junto a todo lo que se aprueba.
 */
function PorAprobar({ persona, pendiente, disps, ventana, meses, yaNoEspera, alLeerLaNueva, alQuitar, puedeResolver, supabase, onCambio, releer, avisar }: {
  persona: Persona; pendiente: Disp; disps: Disp[]; ventana: Ventana[]; meses: number; puedeResolver: boolean; supabase: Cliente; onCambio: () => void; releer: () => void; avisar: Avisar;
  /** Lo que muestra dejó de esperar respuesta con la pantalla abierta: mandó otra, la retiró o ya se la respondieron. */
  yaNoEspera: boolean; alLeerLaNueva?: () => void; alQuitar: () => void;
}) {
  const hoy = hoyLima();
  // Aprobarla no cambiaría ningún día, y cortaría lo que rigió esos días.
  const vencida = pendiente.vigente_hasta !== null && pendiente.vigente_hasta < hoy;
  const [abierta, setAbierta] = useState(false);
  const [respuesta, setRespuesta] = useState("");
  const [conversando, setConversando] = useState(false);
  const [fijo, setFijo] = useState(() => tieneHorarioFijo(disps, pendiente.vigente_desde, hoy));
  const [enviando, setEnviando] = useState(false);
  // Sin respuesta puesta: la da quien aprueba (0656). Un límite sin decirlo no lo aprueba la base.
  const [sustento, setSustento] = useState<Sustento | null>(null);
  const [faltaSustento, setFaltaSustento] = useState(false);
  const limita = pendiente.tipo === "parcial";

  const resolver = async (decision: "aprobar" | "conversar") => {
    if (decision === "aprobar" && limita && !sustento) return setFaltaSustento(true);
    setEnviando(true);
    const { error } = await supabase.rpc("fn_disponibilidad_resolver", {
      p_id: pendiente.id, p_decision: decision, p_respuesta: respuesta.trim() || null, p_horario_fijo: fijo, p_sustento: limita ? sustento : null,
    });
    setEnviando(false);
    if (error) {
      avisar("error", mensajeDeError(error));
      return releer();
    }
    avisar("ok", decision === "aprobar" ? limita ? "Aprobado. Si alguien pone un turno encima, Horarios avisa." : "Listo: ya no tiene límites." : "Listo: le llega tu mensaje.");
    onCambio();
  };

  const libres = limita ? horasDisponibles(limitesDe(pendiente).semana, ventana) : null;
  const aviso = avisoDeHoras(libres, persona.jornada_semanal_horas, "ella");
  const aprobadas = disps.filter((d) => d.estado === "aprobada" && (!d.vigente_hasta || d.vigente_hasta >= hoy)).map(inicialDe);
  const callar = vencida || yaNoEspera;
  // La que se mandó antes de la 0656 podía no terminar: al aprobarla, la base le pone el máximo. Se dice y se cuenta con ese fin.
  const sinFin = limita && pendiente.vigente_hasta === null;
  const nueva = { ...inicialDe(pendiente), hasta: sinFin ? finMaximo(pendiente.vigente_desde > hoy ? pendiente.vigente_desde : hoy, meses) : pendiente.vigente_hasta };
  const quita = callar ? [] : avisosAlAprobar(aprobadas, nueva, hoy, "ella");
  const despues = callar ? "" : loDeDespues(aprobadas, nueva, "ella");

  // Lo que conviene saber antes de abrirla, en dos palabras.
  const [estado, tono] = yaNoEspera ? [alLeerLaNueva ? "Mandó otra" : "Ya no espera", "neutral"] as const
    : vencida ? ["Venció", "advertencia"] as const
    : !puedeResolver ? ["La resuelve DO", "neutral"] as const
    : aviso ? ["Pocas horas", "advertencia"] as const : ["Por aprobar", "informativo"] as const;

  return (
    <TarjetaInfo como="li" className="flex flex-col gap-3 text-sm !p-4">
      <h2>
        <button type="button" aria-expanded={abierta} onClick={() => setAbierta((a) => !a)} className="flex w-full flex-col gap-2 text-left">
          <span className="flex w-full items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{persona.nombres} {persona.apellidos}</span>
            <Insignia variante={tono} tamano="sm">{estado}</Insignia>
            <ChevronRight aria-hidden className={`h-4 w-4 shrink-0 text-taupe transition-transform ${abierta ? "rotate-90" : ""}`} />
          </span>
          <span className="block w-full">
            <span aria-hidden className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] text-taupe">{["L", "Ma", "Mi", "J", "V", "S", "D"].map((d) => <span key={d}>{d}</span>)}</span>
            <span className="grid grid-cols-7 gap-1"><CasillasDisponibles semana={semanaDe(pendiente)} ventana={ventana} conTexto={false} /></span>
          </span>
          {!abierta && <span className="w-full font-normal"><Dicho d={pendiente} enUna /></span>}
        </button>
      </h2>
      {abierta && <>
      {/* A la vista y no detrás de una «i»: el dibujo solo muestra la semana, y las fechas sueltas se aprobarían sin verlas. */}
      <div>
        <Dicho d={pendiente} />
        <p className="text-taupe">{porQueYDesde(pendiente)}</p>
        {sinFin && !callar && <p className="text-taupe">No dijo hasta cuándo: si la apruebas, termina el {diaMes(nueva.hasta!)}.</p>}
        {despues && <p className="text-taupe">{despues}</p>}
      </div>
      {pendiente.nota && <p className="italic">«{pendiente.nota}»</p>}
      {aviso && !callar && <BannerAviso variante="advertencia" enLinea>{aviso}</BannerAviso>}
      {quita.length > 0 && (
        <BannerAviso variante="advertencia" enLinea>
          Si la apruebas:
          {quita.map((q) => <span key={q} className="mt-1 block">{q}</span>)}
        </BannerAviso>
      )}
      {vencida && !yaNoEspera && <BannerAviso variante="advertencia" enLinea>Venció el {diaMes(pendiente.vigente_hasta!)}: aprobarla ya no cambia ningún turno. Pídele la de ahora.</BannerAviso>}
      {yaNoEspera ? (
        <div role="status" className="flex flex-col items-start gap-2">
          <p className="font-medium">{alLeerLaNueva ? "Acaba de mandar otra, que reemplaza esta." : "Ya no espera respuesta: la retiró o ya se la respondieron."}</p>
          <Boton tamano="sm" onClick={alLeerLaNueva ?? alQuitar}>{alLeerLaNueva ? "Leer la nueva" : "Quitar de la lista"}</Boton>
        </div>
      ) : puedeResolver && (conversando ? (
        <>
          <AreaTexto etiqueta="Qué quieres conversar con ella" value={respuesta} rows={2} maxLength={500} onChange={(e) => setRespuesta(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Boton variante="primario" tamano="sm" className="min-h-11 sm:min-h-8" cargando={enviando} disabled={respuesta.trim().length < 5} onClick={() => void resolver("conversar")}>Enviar</Boton>
            <Boton tamano="sm" className="min-h-11 sm:min-h-8" disabled={enviando} onClick={() => setConversando(false)}>Volver</Boton>
          </div>
        </>
      ) : (
        <>
          {!vencida && limita && (
            <PreguntaSustento motivo={pendiente.motivo} valor={sustento} falta={faltaSustento && !sustento} alElegir={setSustento} />
          )}
          {!vencida && (
            <HorarioFijo fijo={fijo} alCambiar={setFijo} />
          )}
          {/* Debajo de la casilla y no en el recuadro de arriba: al marcarla, la casilla no se corre. */}
          {!vencida && avisosDelFijo(aprobadas, nueva, hoy, fijo).map((l) => <p key={l}>{l}</p>)}
          <div className="flex flex-wrap gap-2">
            {!vencida && <Boton variante="primario" tamano="sm" className="min-h-11 sm:min-h-8" cargando={enviando} onClick={() => void resolver("aprobar")}>Aprobar</Boton>}
            <Boton tamano="sm" className="min-h-11 sm:min-h-8" disabled={enviando} onClick={() => setConversando(true)}>Conversar</Boton>
          </div>
        </>
      ))}
      </>}
    </TarjetaInfo>
  );
}

/** La constancia de un límite: qué mirar y qué dice quien aprueba. No trae nada elegido, y el papel no se guarda (0656). */
function PreguntaSustento({ motivo, valor, falta, alElegir }: { motivo: Motivo | null; valor: Sustento | null; falta: boolean; alElegir: (s: Sustento) => void }) {
  const mira = limiteDe(motivo)?.mira;
  return (
    <div role="group" aria-label="La constancia" className="flex flex-col gap-1.5">
      <p className="flex items-center font-medium">
        ¿Viste su constancia?
        <Pista sobre="la constancia">Queda anotado qué respondiste, tu nombre y la fecha. El papel no se sube ni se guarda en Dynamic.</Pista>
      </p>
      {mira && <p className="text-taupe">{mira}</p>}
      <div className="flex flex-wrap gap-2">
        {SUSTENTOS.map((s) => <Filtro key={s.valor} tamano="sm" className="min-h-11 sm:min-h-8" activo={valor === s.valor} onClick={() => alElegir(s.valor)}>{s.label}</Filtro>)}
      </div>
      {falta && <p role="alert" className="text-rojo-profundo">Falta responder esto.</p>}
    </div>
  );
}

function HorarioFijo({ fijo, alCambiar }: { fijo: boolean; alCambiar: (si: boolean) => void }) {
  return (
    <div className="flex items-center">
      <CampoCasilla etiqueta="Horario fijo" checked={fijo} onChange={(e) => alCambiar(e.target.checked)} />
      <Pista sobre="horario fijo">Conserva su horario de siempre: la sugerencia de turnos no la mueve.</Pista>
    </div>
  );
}

const COLUMNAS_DISPONIBLE = "grid grid-cols-[minmax(0,5.5rem)_repeat(7,minmax(0,1fr))_1.25rem] items-center gap-1 sm:grid-cols-[minmax(8.5rem,1.3fr)_repeat(7,minmax(0,1fr))_1.25rem] sm:gap-1.5";

/** Una aprobada en palabras: qué dice, desde cuándo y por qué. */
function EnPalabras({ d }: { d: Disp }) {
  return (
    <>
      <Dicho d={d} />
      <p className="text-taupe">{porQueYDesde(d)}{d.horario_fijo && ". Horario fijo"}</p>
      {d.sustento && <p className="text-taupe">{d.sustento === "visto" ? "Constancia vista al aprobarlo." : "Aprobado sin constancia: no hacía falta."}</p>}
    </>
  );
}

/** Lo que rige HOY de cada quien, dibujado; si ya hay otra aprobada por empezar, lo dice con su fecha. Al tocarla se abre lo demás: sus palabras exactas, su jornada y, para DO, lo pactado. */
function FilaPersona({
  persona, disps, ventana, abierta, alTocar, puedeResolver, esDO, onRegistrar, onJornada, pacto, onPacto, autorizadas, onAutorizar,
}: {
  persona: Persona; disps: Disp[]; ventana: Ventana[]; abierta: boolean; alTocar: () => void; puedeResolver: boolean; esDO: boolean;
  /** Sin decir cuál, abre con lo último que dijo. */
  onRegistrar: (cual?: Disp) => void; onJornada: () => void;
  pacto: Pacto | undefined; onPacto: () => void; autorizadas: Autorizada[]; onAutorizar: () => void;
}) {
  const celular = useEsCelular();
  const { vigente, proximas, pendiente, conversar } = queHay(disps, hoyLima());
  // Con una que rige y otra por empezar se elige cuál se cambia; con una esperando respuesta, se parte de esa.
  const elige = puedeResolver && !pendiente && !conversar && proximas.length + (vigente ? 1 : 0) > 1;
  const cambiar = (d: Disp) => elige && <Boton variante="enlace" className="mt-1" onClick={() => onRegistrar(d)}>Cambiar esta por ella</Boton>;
  const jornada = persona.jornada_semanal_horas;
  const corto = `${persona.nombres.split(" ")[0]}${persona.apellidos ? ` ${persona.apellidos[0]}.` : ""}`;

  return (
    <li>
      <button type="button" aria-expanded={abierta} onClick={alTocar} title={`${persona.nombres} ${persona.apellidos}`} className={`${COLUMNAS_DISPONIBLE} w-full py-1 text-left`}>
        <span className="flex min-h-10 min-w-0 items-center gap-2.5 text-sm font-medium">
          {!celular && <Circulo nombre={corto} />}
          <span className="min-w-0">
            <span className="block truncate">{corto}</span>
            {proximas.length > 0 && <span className="block text-xs font-normal text-taupe">Cambia el {diaMes(proximas[0].vigente_desde)}</span>}
          </span>
        </span>
        {vigente && semanaDe(vigente)
          ? <CasillasDisponibles semana={semanaDe(vigente)} ventana={ventana} conTexto={!celular} />
          : <span className="col-span-7 flex min-h-10 items-center border-b border-sand/60 pl-1 text-sm text-taupe">Sin límites</span>}
        <ChevronRight aria-hidden className={`h-4 w-4 text-taupe transition-transform ${abierta ? "rotate-90" : ""}`} />
      </button>
      {abierta && (
        <div className="mb-3 grid gap-x-8 gap-y-3 rounded-control bg-hueso p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="font-medium">{persona.nombres} {persona.apellidos}</p>
            {vigente ? <EnPalabras d={vigente} /> : <p>{proximas.length > 0 ? "Hoy no tiene límites." : "Sin límites registrados: rige su horario de siempre."}</p>}
            {vigente && cambiar(vigente)}
            {proximas.map((d) => (
              <div key={d.id} className="mt-2 border-l-2 border-sand pl-3">
                <p className="font-medium">Cambia el {diaMes(d.vigente_desde)}</p>
                <EnPalabras d={d} />
                {cambiar(d)}
              </div>
            ))}
            {conversar && <p className="text-taupe">Le pediste conversarlo: «{conversar.respuesta}».</p>}
            {puedeResolver && !elige && <Boton variante="enlace" className="mt-2" onClick={() => onRegistrar()}>Registrar un límite por ella</Boton>}
          </div>
          {/* La jornada, lo pactado y lo autorizado, cada uno con su botón debajo del valor. */}
          <div>
            <FichaDatos datos={[
              {
                rotulo: "Jornada", siVacio: "Sin registrar",
                valor: jornada !== null ? `${jornada} h por semana` : null,
                nota: esDO && <Boton variante="enlace" onClick={onJornada}>{jornada !== null ? "Cambiar" : "Fijarla"}</Boton>,
              },
              ...(esDO ? [{
                rotulo: "Jornada pactada", siVacio: pacto ? `Sin pacto desde el ${diaMes(pacto.desde)}` : "Sin pacto",
                valor: pacto && pacto.horas !== null ? `${pacto.horas} h por semana` : null,
                nota: (
                  <>
                    {pacto && pacto.horas !== null && <>Desde el {diaMes(pacto.desde)}. </>}
                    <Boton variante="enlace" onClick={onPacto}>{pacto ? "Cambiar" : "Pactarla"}</Boton>
                  </>
                ),
              }] : []),
              ...(esDO && pacto && pacto.horas !== null ? [{
                rotulo: "Horas autorizadas", siVacio: "Ninguna",
                valor: autorizadas.length > 0 ? autorizadas.map((a) => (
                  <span key={a.fecha} className="block">
                    {a.horas} h el {diaMes(a.fecha)} <span className="font-normal text-taupe">({a.tipo === "recuperacion" ? "recupera horas" : "día adicional"})</span>
                  </span>
                )) : null,
                nota: <Boton variante="enlace" onClick={onAutorizar}>Autorizar horas</Boton>,
              }] : []),
            ]} />
          </div>
        </div>
      )}
    </li>
  );
}

function ModalRegistrar({
  persona, cual, disps, ventana, meses, supabase, onCerrar, onListo, releer, avisar,
}: { persona: Persona; cual?: Disp; disps: Disp[]; ventana: Ventana[]; meses: number; supabase: Cliente; onCerrar: () => void; onListo: () => void; releer: () => void; avisar: Avisar }) {
  const [enviando, setEnviando] = useState(false);
  // Abre con lo último que dijo: registrar reemplaza todo, y una semana en blanco parecía su estado actual y lo borraba.
  const [{ base, aprobadas, pendiente, fijoDeAntes, foto }] = useState(() => {
    const hoy = hoyLima();
    const { vigente, proximas, pendiente, conversar } = queHay(disps, hoy);
    const base = cual ?? pendiente ?? conversar ?? proximas[0] ?? vigente;
    return {
      base, pendiente, foto: fotoDe(disps), aprobadas: [...(vigente ? [vigente] : []), ...proximas].map(inicialDe),
      fijoDeAntes: cual?.horario_fijo ?? tieneHorarioFijo(disps, vigenciaInicial(base ? inicialDe(base) : undefined, hoy).desde, hoy),
    };
  });
  const [fijo, setFijo] = useState(fijoDeAntes);
  // Sin valor de entrada a propósito: el motivo del registro lo elige quien registra (0589).
  const [motivoRegistro, setMotivoRegistro] = useState<MotivoRegistro | "">("");
  const [detalle, setDetalle] = useState("");
  const [sustento, setSustento] = useState<Sustento | null>(null);
  const [faltaSustento, setFaltaSustento] = useState(false);
  const faltaMotivo = motivoRegistro === "" || (motivoRegistro === "otro" && detalle.trim().length < 5);
  const registrar = async (e: EnvioDisponibilidad) => {
    if (faltaMotivo) {
      return avisar("error", motivoRegistro === "otro"
        ? "Escribe por qué lo registras (al menos 5 caracteres)."
        : "Elige por qué lo registras tú y no ella.");
    }
    if (e.tipo === "parcial" && !sustento) return setFaltaSustento(true);
    setEnviando(true);
    // Registrar reemplaza lo que espera respuesta y lo aprobado: algo mandado, aprobado o retirado con esta ventana ya abierta se borraría, o
    // volvería, sin que nadie lo lea.
    const { data: ahora, error: e1 } = await supabase.from("disponibilidades").select("id, estado, vigente_hasta").eq("persona_id", persona.id).in("estado", ["enviada", "aprobada"]);
    if (e1 || fotoDe(ahora) !== foto) {
      setEnviando(false);
      avisar("error", e1 ? mensajeDeError(e1) : `La disponibilidad de ${persona.nombres} cambió mientras tenías esta ventana abierta. Ciérrala y léela antes de registrar otra.`);
      return releer();
    }
    const { error } = await supabase.rpc("fn_disponibilidad_registrar", {
      p_persona_id: persona.id, p_tipo: e.tipo, p_motivo: e.motivo, p_desde: e.desde, p_hasta: e.hasta,
      p_bloques: e.bloques as unknown as never, p_horario_fijo: fijo, p_nota: e.nota,
      p_registro_motivo: motivoRegistro, p_registro_detalle: detalle.trim() || null, p_sustento: e.tipo === "parcial" ? sustento : null,
    });
    setEnviando(false);
    if (error) return avisar("error", mensajeDeError(error));
    avisar("ok", "Registrada y aprobada.");
    onListo();
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Límites de ${persona.nombres}`} ancho="xl" bloqueado={enviando}>
      <div className="flex flex-col gap-3">
        {pendiente && (
          <BannerAviso variante="advertencia" enLinea>
            Es lo que mandó el {diaMes(fechaLima(pendiente.creada_at))} y espera respuesta. Al registrar, la reemplazas.
          </BannerAviso>
        )}
        <EditorDisponibilidad inicial={base ? inicialDe(base) : undefined} aprobadas={aprobadas} ventana={ventana} jornada={persona.jornada_semanal_horas} meses={meses} quien="ella" fijo={fijo}
          antesDeEnviar={
            <>
              <CampoSelect etiqueta="Por qué lo registras tú" value={motivoRegistro}
                onChange={(e) => {
                  setMotivoRegistro(e.target.value as MotivoRegistro | "");
                  // «Presentó un documento» ya lo contesta.
                  if (e.target.value === "documento") setSustento("visto");
                }}>
                <option value="">Elige un motivo</option>
                {MOTIVOS_REGISTRO.map((m) => <option key={m.valor} value={m.valor}>{m.label}</option>)}
              </CampoSelect>
              {motivoRegistro !== "" && (
                <AreaTexto etiqueta={motivoRegistro === "otro" ? "Escribe el motivo (obligatorio)" : "Aclaración (opcional)"}
                  value={detalle} rows={2} maxLength={300} onChange={(e) => setDetalle(e.target.value)} />
              )}
              <HorarioFijo fijo={fijo} alCambiar={setFijo} />
            </>
          }
          trasElMotivo={(motivo) => <PreguntaSustento motivo={motivo} valor={sustento} falta={faltaSustento && !sustento} alElegir={setSustento} />}
          textoBoton="Registrar y aprobar" enviando={enviando} onEnviar={(e) => void registrar(e)} />
      </div>
    </Modal>
  );
}

function ModalJornada({
  persona, supabase, onCerrar, onListo, avisar,
}: { persona: Persona; supabase: Cliente; onCerrar: () => void; onListo: () => void; avisar: Avisar }) {
  const [horas, setHoras] = useState(String(persona.jornada_semanal_horas ?? 45));
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const n = Number(horas.replace(",", "."));
  const valida = Number.isFinite(n) && n > 0 && n <= 48;
  const guardar = async () => {
    setEnviando(true);
    const { error } = await supabase.rpc("fn_set_jornada", { p_persona_id: persona.id, p_horas: n, p_motivo: motivo.trim() });
    setEnviando(false);
    if (error) return avisar("error", mensajeDeError(error));
    avisar("ok", "Jornada guardada.");
    onListo();
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Jornada de ${persona.nombres}`} ancho="sm" bloqueado={enviando}>
      <div className="flex flex-col gap-3">
        <Campo etiqueta="Horas por semana, según su contrato" inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)}
          error={valida ? undefined : "De más de 0 a 48."} />
        <AreaTexto etiqueta="Motivo" value={motivo} rows={2} onChange={(e) => setMotivo(e.target.value)} />
        <Boton variante="primario" className="self-start" cargando={enviando}
          disabled={!valida || motivo.trim().length < 5} onClick={() => void guardar()}>Guardar</Boton>
      </div>
    </Modal>
  );
}

// La jornada PACTADA (0641/0642): a diferencia de la de arriba, esta SÍ cambia el pago. Quien la tiene cobra su sueldo
// del periodo entero si cumple las horas que Turnos le carga, y cada hora no trabajada lo baja en proporción.
// El campo «Desde» nace con el primer día del mes que viene —lo más probable— y se puede cambiar en un clic.
function ModalPacto({
  persona, pacto, supabase, onCerrar, onListo, avisar,
}: { persona: Persona; pacto: Pacto | undefined; supabase: Cliente; onCerrar: () => void; onListo: () => void; avisar: Avisar }) {
  const [horas, setHoras] = useState(String(pacto?.horas ?? 37));
  const [desde, setDesde] = useState(() => sumarMeses(primeroDeMesLima(), 1));
  const [deshacer, setDeshacer] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const n = Number(horas.replace(",", "."));
  const valida = deshacer || (Number.isFinite(n) && n > 0 && n <= 48);
  const guardar = async () => {
    setEnviando(true);
    const { error } = await supabase.rpc("fn_set_jornada_pactada", {
      p_persona_id: persona.id, p_horas: deshacer ? null : n, p_desde: desde, p_motivo: motivo.trim(),
    });
    setEnviando(false);
    if (error) return avisar("error", mensajeDeError(error));
    avisar("ok", deshacer ? "Pacto deshecho: cobra como siempre desde esa fecha." : "Jornada pactada guardada.");
    onListo();
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Jornada pactada de ${persona.nombres}`} ancho="sm" bloqueado={enviando}>
      <div className="flex flex-col gap-3">
        <BannerAviso variante="advertencia">
          <strong>Cambia su pago.</strong> Su sueldo se reparte entre las horas de su horario, y cada hora no trabajada lo baja.
          Revisa que su horario sume estas horas: si no, cobrará de más o de menos.
        </BannerAviso>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={deshacer} onChange={(e) => setDeshacer(e.target.checked)} className="mt-1 accent-tinta" />
          <span>Deshacer el pacto: vuelve a cobrar por horas marcadas</span>
        </label>
        {!deshacer && (
          <Campo etiqueta="Horas por semana" inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)}
            error={valida ? undefined : "De más de 0 a 48."} />
        )}
        <Campo etiqueta="Rige desde" type="date" value={desde} min={primeroDeMesLima()}
          onChange={(e) => e.target.value && setDesde(e.target.value)} />
        <p className="text-xs text-taupe">Cuenta el pacto que rige el último día del periodo.</p>
        <AreaTexto etiqueta="Motivo" value={motivo} rows={2} onChange={(e) => setMotivo(e.target.value)} />
        <Boton variante="primario" className="self-start" cargando={enviando}
          disabled={!valida || motivo.trim().length < 5} onClick={() => void guardar()}>Guardar</Boton>
      </div>
    </Modal>
  );
}

// Horas que DO acuerda por escrito con una persona de jornada pactada (0641): recuperar una hora que faltó, o un día
// adicional. Es lo único que se le paga fuera de su horario; sin esto, lo que marque de más se informa y no se paga.
// La fecha nace con hoy —lo más probable— y la función rechaza lo que pase de 48 h en la semana o caiga en un periodo pagado.
function ModalAutorizar({
  persona, existentes, supabase, onCerrar, onListo, avisar,
}: { persona: Persona; existentes: Autorizada[]; supabase: Cliente; onCerrar: () => void; onListo: () => void; avisar: Avisar }) {
  const [fecha, setFecha] = useState(() => hoyLima());
  const [horas, setHoras] = useState("");
  const [tipo, setTipo] = useState<"recuperacion" | "dia_adicional">("recuperacion");
  const [anular, setAnular] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const n = Number(horas.replace(",", "."));
  const hayEseDia = existentes.some((e) => e.fecha === fecha);
  const valida = anular ? hayEseDia : Number.isFinite(n) && n > 0 && n <= 12;
  const guardar = async () => {
    setEnviando(true);
    const { error } = await supabase.rpc("fn_autorizar_horas", {
      p_persona_id: persona.id, p_fecha: fecha, p_horas: anular ? null : n,
      p_tipo: anular ? null : tipo, p_motivo: motivo.trim(),
    });
    setEnviando(false);
    if (error) return avisar("error", mensajeDeError(error));
    avisar("ok", anular ? "Autorización anulada." : "Horas autorizadas: se le pagarán a su hora.");
    onListo();
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Autorizar horas de ${persona.nombres}`} ancho="sm" bloqueado={enviando}>
      <div className="flex flex-col gap-3">
        <BannerAviso variante="informativo">
          Autoriza solo lo que acordaste por escrito con ella, y antes de que ocurra. Esas horas se le pagan a su hora normal.
          Sin autorización, lo que marque fuera de su horario no se paga.
        </BannerAviso>
        <Campo etiqueta="Día" type="date" value={fecha} min={hoyLima()} max={sumarDias(hoyLima(), 90)}
          onChange={(e) => e.target.value && setFecha(e.target.value)} />
        {hayEseDia && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={anular} onChange={(e) => setAnular(e.target.checked)} className="mt-1 accent-tinta" />
            <span>Ya hay horas autorizadas ese día: anularlas.</span>
          </label>
        )}
        {!anular && (
          <>
            <Campo etiqueta="Horas ese día" inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)}
              error={horas === "" || valida ? undefined : "De más de 0 a 12."} />
            <CampoSelect etiqueta="Qué es" value={tipo} onChange={(e) => setTipo(e.target.value as "recuperacion" | "dia_adicional")}>
              <option value="recuperacion">Recupera horas que faltó</option>
              <option value="dia_adicional">Día adicional que ella aceptó</option>
            </CampoSelect>
          </>
        )}
        <AreaTexto etiqueta="Motivo" value={motivo} rows={2} onChange={(e) => setMotivo(e.target.value)} />
        <Boton variante="primario" className="self-start" cargando={enviando}
          disabled={!valida || motivo.trim().length < 5} onClick={() => void guardar()}>Guardar</Boton>
      </div>
    </Modal>
  );
}
