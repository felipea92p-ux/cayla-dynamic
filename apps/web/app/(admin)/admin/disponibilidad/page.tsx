"use client";

// «Disponibilidad del equipo» (0584).
//
// QUÉ PROMETE · que la líder de equipo vea qué días u horas puede trabajar cada
//               persona de su sede, apruebe o converse lo que le mandaron, y
//               registre una por ella (0589, con el motivo del registro); y
//               que DO, además, fije la jornada de cada una. Lo aprobado es lo que lee la
//               sugerencia de turnos (`fn_disponibilidad_vigente`).
// QUÉ ASUME   · la RLS de la 0584 decide qué filas ve cada quien (la líder, su
//               sede; DO, todas), y `fn_puede_resolver_disponibilidad` decide a
//               quién aprueba cada una. La pantalla solo esconde los botones que
//               de todos modos la base rechazaría: si se desincronizan, gana la
//               base y se ve su mensaje.

import { useEffect, useMemo, useState } from "react";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { esRolIntegrante, hoyLima, primeroDeMesLima, puedeFijarJornada, puedeVerDisponibilidadEquipo, puedeVerTodasLasSedes, sumarDias, sumarMeses } from "@cayla-dynamic/shared";
import { usePersonaActual } from "@/lib/admin/use-rol";
import { Cargando } from "@/components/cargando";
import { CabeceraPagina } from "@/components/ui/cabecera-pagina";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { Campo, CampoSelect } from "@/components/ui/campo";
import { AreaTexto } from "@/components/ui/area-texto";
import { Insignia } from "@/components/ui/insignia";
import { Modal } from "@/components/ui/modal";
import { Filtro } from "@/components/ui/filtro";
import { useToast } from "@/components/toast";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { sobretituloDeHoy } from "@/lib/admin/sobretitulo";
import { EditorDisponibilidad, type EnvioDisponibilidad } from "@/components/disponibilidad/editor-disponibilidad";
import { PedidosDelEquipo } from "@/components/pedidos-turno/pedidos-del-equipo";
import { CambiosDelEquipo } from "@/components/cambios-turno/cambios-del-equipo";
import {
  MOTIVOS, MOTIVOS_REGISTRO, avisoDeHoras, desdeBloques, diaMes, horasDisponibles, resumenEnPalabras,
  type Bloque, type Motivo, type MotivoRegistro, type Ventana,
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

interface Disp {
  id: string;
  persona_id: string;
  tipo: "total" | "parcial";
  motivo: Motivo | null;
  nota: string | null;
  vigente_desde: string;
  vigente_hasta: string | null;
  estado: "enviada" | "aprobada" | "conversar";
  horario_fijo: boolean;
  creada_at: string;
  respuesta: string | null;
  disponibilidad_bloques: Bloque[];
}

const etiquetaMotivo = (m: Motivo | null) => MOTIVOS.find((x) => x.valor === m)?.label ?? null;

function enPalabras(d: Disp): string[] {
  if (d.tipo === "total") return ["Puede cualquier día y hora."];
  const { semana, excepciones } = desdeBloques(d.disponibilidad_bloques);
  return resumenEnPalabras(semana, excepciones, "ella");
}

export default function DisponibilidadDelEquipo() {
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const yo = usePersonaActual();
  const toast = useToast();
  const [sedes, setSedes] = useState<{ id: string; nombre: string }[]>([]);
  const [sedeId, setSedeId] = useState<string | null>(null);
  const [personas, setPersonas] = useState<Persona[] | null>(null);
  const [disps, setDisps] = useState<Disp[]>([]);
  const [ventana, setVentana] = useState<Ventana[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [registrando, setRegistrando] = useState<Persona | null>(null);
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
      const [{ data: ds, error: e2 }, { data: ven }, { data: pc }, { data: au }] = await Promise.all([
        ids.length
          ? supabase.from("disponibilidades")
              .select("id, persona_id, tipo, motivo, nota, vigente_desde, vigente_hasta, estado, horario_fijo, creada_at, respuesta, disponibilidad_bloques(dia_semana, fecha, desde, hasta, estado)")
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
      ]);
      if (!vivo) return;
      if (e1 || e2) {
        setError(mensajeDeError(e1 ?? e2, "leer la disponibilidad del equipo"));
        return;
      }
      setError(null);
      setPersonas((ps as Persona[]) ?? []);
      setDisps((ds as unknown as Disp[]) ?? []);
      setVentana((ven as Ventana[] | null) ?? []);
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

  if (!yo) return <Cargando />;
  if (!puedeVerDisponibilidadEquipo(yo.rol)) {
    return <BannerAviso variante="informativo">Esta pantalla es de la líder de equipo y de Desarrollo Organizacional.</BannerAviso>;
  }

  const recargar = () => setRecarga((n) => n + 1);
  const pendientes = (personas ?? []).filter((p) => disps.some((d) => d.persona_id === p.id && d.estado === "enviada"));

  return (
    <div className="flex flex-1 flex-col">
    <main className="flex flex-1 flex-col gap-5 p-6">
      <CabeceraPagina
        sobretitulo={sobretituloDeHoy("Asistencia")}
        titulo="Disponibilidad del equipo"
        descripcion="Qué días u horas puede trabajar cada persona. Lo que apruebas es lo que usa la sugerencia de turnos."
      />

      {sedes.length > 1 && (
        <div role="group" aria-label="Sede" className="flex flex-wrap gap-2">
          {sedes.map((s) => (
            <Filtro key={s.id} tamano="sm" activo={s.id === sedeElegida} onClick={() => setSedeId(s.id)}>{s.nombre}</Filtro>
          ))}
        </div>
      )}

      {error && <BannerAviso variante="alerta" role="alert">{error}</BannerAviso>}
      {!personas && !error && <Cargando />}

      {personas && pendientes.length > 0 && (
        <p className="text-sm">
          <strong>{pendientes.length}</strong> {pendientes.length === 1 ? "espera" : "esperan"} tu respuesta.
        </p>
      )}

      {personas && personas.length > 0 && (
        <PedidosDelEquipo supabase={supabase} personas={personas} yoId={yo.id} esDO={esDO} avisar={toast.avisar} />
      )}
      {personas && personas.length > 0 && (
        <CambiosDelEquipo supabase={supabase} personas={personas} yoId={yo.id} avisar={toast.avisar} />
      )}

      {personas && personas.length === 0 && <EstadoVacio>No hay personas activas en esta sede.</EstadoVacio>}

      {personas && personas.length > 0 && (
        <ul className="flex flex-col gap-3">
          {[...personas]
            .sort((a, b) => Number(pendientes.includes(b)) - Number(pendientes.includes(a)))
            .map((p) => (
              <FilaPersona
                key={p.id}
                persona={p}
                disps={disps.filter((d) => d.persona_id === p.id)}
                ventana={ventana}
                puedeResolver={p.id !== yo.id && (esDO || esRolIntegrante(p.rol))}
                esDO={esDO && p.id !== yo.id}
                supabase={supabase}
                onCambio={recargar}
                onRegistrar={() => setRegistrando(p)}
                onJornada={() => setJornadaDe(p)} pacto={pactos[p.id]} onPacto={() => setPactoDe(p)}
                autorizadas={autorizadas[p.id] ?? []} onAutorizar={() => setAutorizadasDe(p)}
                avisar={toast.avisar}
              />
            ))}
        </ul>
      )}

      {registrando && (
        <ModalRegistrar persona={registrando} ventana={ventana} supabase={supabase}
          onCerrar={() => setRegistrando(null)} onListo={() => { setRegistrando(null); recargar(); }} avisar={toast.avisar} />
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

function FilaPersona({
  persona, disps, ventana, puedeResolver, esDO, supabase, onCambio, onRegistrar, onJornada, pacto, onPacto, autorizadas, onAutorizar, avisar,
}: {
  persona: Persona; disps: Disp[]; ventana: Ventana[]; puedeResolver: boolean; esDO: boolean;
  supabase: Cliente; onCambio: () => void; onRegistrar: () => void; onJornada: () => void;
  pacto: Pacto | undefined; onPacto: () => void; autorizadas: Autorizada[]; onAutorizar: () => void; avisar: Avisar;
}) {
  const [respuesta, setRespuesta] = useState("");
  const [fijo, setFijo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const vigente = disps.find((d) => d.estado === "aprobada") ?? null;
  const pendiente = disps.find((d) => d.estado === "enviada") ?? null;
  const conversar = !pendiente ? disps.find((d) => d.estado === "conversar") ?? null : null;
  const jornada = persona.jornada_semanal_horas;

  const resolver = async (decision: "aprobar" | "conversar") => {
    if (!pendiente) return;
    setEnviando(true);
    const { error } = await supabase.rpc("fn_disponibilidad_resolver", {
      p_id: pendiente.id, p_decision: decision, p_respuesta: respuesta.trim() || null, p_horario_fijo: fijo,
    });
    setEnviando(false);
    if (error) return avisar("error", mensajeDeError(error));
    avisar("ok", decision === "aprobar" ? `Aprobada. Ya la usa la sugerencia de turnos.` : "Listo: le llega tu mensaje.");
    onCambio();
  };

  const libres = pendiente && pendiente.tipo === "parcial"
    ? horasDisponibles(desdeBloques(pendiente.disponibilidad_bloques).semana, ventana) : null;
  const aviso = avisoDeHoras(libres, jornada, "ella");

  return (
    <TarjetaInfo como="li" titulo={`${persona.nombres} ${persona.apellidos}`}
      accion={pendiente ? <Insignia variante="informativo">Por aprobar</Insignia>
        : esDO && pacto && pacto.horas !== null && pacto.desde <= hoyLima() ? <Insignia variante="informativo">Jornada pactada {pacto.horas} h</Insignia>
        : vigente?.horario_fijo ? <Insignia>Horario fijo</Insignia> : undefined}>
      <div className="flex flex-col gap-3 text-sm">
        <p className="text-taupe">
          Jornada: {jornada !== null ? <strong className="text-tinta">{jornada} h por semana</strong> : "sin registrar"}
          {esDO && <>{" "}<Boton variante="enlace" className="ml-2" onClick={onJornada}>{jornada !== null ? "Cambiar" : "Fijarla"}</Boton></>}
        </p>
        {esDO && (
          <p className="text-taupe">
            Jornada pactada (decide su pago):{" "}
            {pacto && pacto.horas !== null
              ? <strong className="text-tinta">{pacto.horas} h por semana desde el {diaMes(pacto.desde)}</strong>
              : pacto ? `sin pacto desde el ${diaMes(pacto.desde)}` : "sin pacto"}
            <Boton variante="enlace" className="ml-2" onClick={onPacto}>{pacto ? "Cambiar" : "Pactarla"}</Boton>
          </p>
        )}
        {esDO && pacto && pacto.horas !== null && (
          <div className="text-taupe">
            <p>
              Horas autorizadas por escrito (recuperación o día extra):{" "}
              {autorizadas.length === 0 && "ninguna"}
              <Boton variante="enlace" className="ml-2" onClick={onAutorizar}>Autorizar horas</Boton>
            </p>
            {autorizadas.map((a) => (
              <p key={a.fecha}>
                <strong className="text-tinta">{a.horas} h</strong> el {diaMes(a.fecha)}:{" "}
                {a.tipo === "recuperacion" ? "recupera horas" : "día adicional"}
              </p>
            ))}
          </div>
        )}

        <div>
          <span className="text-xs font-medium uppercase tracking-wide text-taupe">Lo que rige</span>
          {vigente ? (
            <>
              {enPalabras(vigente).map((l) => <p key={l}>{l}</p>)}
              <p className="text-taupe">
                Desde el {diaMes(vigente.vigente_desde)}{vigente.vigente_hasta ? ` hasta el ${diaMes(vigente.vigente_hasta)}` : ""}
                {vigente.motivo ? ` (${etiquetaMotivo(vigente.motivo)})` : ""}
              </p>
            </>
          ) : <p>Nada registrado: puede cualquier día y hora.</p>}
        </div>

        {conversar && (
          <p className="text-taupe">Le pediste conversarlo: «{conversar.respuesta}».</p>
        )}

        {pendiente && (
          <div className="flex flex-col gap-2 rounded-control bg-hueso p-3">
            <span className="text-xs font-medium uppercase tracking-wide text-taupe">
              Mandó el {diaMes(pendiente.creada_at.slice(0, 10))}{pendiente.motivo ? ` (${etiquetaMotivo(pendiente.motivo)})` : ""}
            </span>
            {enPalabras(pendiente).map((l) => <p key={l}>{l}</p>)}
            <p className="text-taupe">
              Desde el {diaMes(pendiente.vigente_desde)}{pendiente.vigente_hasta ? ` hasta el ${diaMes(pendiente.vigente_hasta)}` : ", sin fecha de fin"}.
            </p>
            {pendiente.nota && <p className="italic">«{pendiente.nota}»</p>}
            {aviso && <BannerAviso variante="advertencia" enLinea>{aviso}</BannerAviso>}
            {puedeResolver ? (
              <>
                <label className="flex items-start gap-2">
                  <input type="checkbox" checked={fijo} onChange={(e) => setFijo(e.target.checked)} className="mt-1 accent-tinta" />
                  <span>Horario fijo: conserva su horario de siempre y la sugerencia de turnos no la mueve.</span>
                </label>
                <AreaTexto etiqueta="Mensaje para ella (obligatorio si quieres conversarlo)" value={respuesta} rows={2}
                  maxLength={500} onChange={(e) => setRespuesta(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                  <Boton variante="primario" cargando={enviando} onClick={() => void resolver("aprobar")}>Aprobar</Boton>
                  <Boton disabled={enviando || respuesta.trim().length < 5} onClick={() => void resolver("conversar")}>Conversar antes</Boton>
                </div>
              </>
            ) : (
              <p className="text-taupe">La resuelve Desarrollo Organizacional.</p>
            )}
          </div>
        )}

        {puedeResolver && (
          <Boton variante="enlace" className="self-start" onClick={onRegistrar}>Registrar su disponibilidad por ella</Boton>
        )}
      </div>
    </TarjetaInfo>
  );
}

function ModalRegistrar({
  persona, ventana, supabase, onCerrar, onListo, avisar,
}: { persona: Persona; ventana: Ventana[]; supabase: Cliente; onCerrar: () => void; onListo: () => void; avisar: Avisar }) {
  const [enviando, setEnviando] = useState(false);
  const [fijo, setFijo] = useState(false);
  // Sin valor de entrada a propósito: el motivo del registro lo elige quien registra (0589).
  const [motivoRegistro, setMotivoRegistro] = useState<MotivoRegistro | "">("");
  const [detalle, setDetalle] = useState("");
  const faltaMotivo = motivoRegistro === "" || (motivoRegistro === "otro" && detalle.trim().length < 5);
  const registrar = async (e: EnvioDisponibilidad) => {
    if (faltaMotivo) {
      return avisar("error", motivoRegistro === "otro"
        ? "Escribe por qué la registras (al menos 5 caracteres)."
        : "Elige por qué la registras tú y no ella.");
    }
    setEnviando(true);
    const { error } = await supabase.rpc("fn_disponibilidad_registrar", {
      p_persona_id: persona.id, p_tipo: e.tipo, p_motivo: e.motivo, p_desde: e.desde, p_hasta: e.hasta,
      p_bloques: e.bloques as unknown as never, p_horario_fijo: fijo, p_nota: e.nota,
      p_registro_motivo: motivoRegistro, p_registro_detalle: detalle.trim() || null,
    });
    setEnviando(false);
    if (error) return avisar("error", mensajeDeError(error));
    avisar("ok", "Registrada y aprobada.");
    onListo();
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Disponibilidad de ${persona.nombres}`} ancho="lg" bloqueado={enviando}>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-taupe">
          Entra aprobada. Si ella tenía una pendiente, esta la reemplaza. Queda en «Cambios de horario» quién la registró y por qué.
        </p>
        <CampoSelect etiqueta="¿Por qué la registras tú y no ella?" value={motivoRegistro}
          onChange={(e) => setMotivoRegistro(e.target.value as MotivoRegistro | "")}>
          <option value="">Elige un motivo</option>
          {MOTIVOS_REGISTRO.map((m) => <option key={m.valor} value={m.valor}>{m.label}</option>)}
        </CampoSelect>
        {motivoRegistro !== "" && (
          <AreaTexto etiqueta={motivoRegistro === "otro" ? "Escribe el motivo (obligatorio)" : "Aclaración (opcional)"}
            value={detalle} rows={2} maxLength={300} onChange={(e) => setDetalle(e.target.value)} />
        )}
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={fijo} onChange={(e) => setFijo(e.target.checked)} className="mt-1 accent-tinta" />
          <span>Horario fijo: conserva su horario de siempre y la sugerencia de turnos no la mueve.</span>
        </label>
        <EditorDisponibilidad ventana={ventana} jornada={persona.jornada_semanal_horas} quien="ella"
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
        <p className="text-sm text-taupe">Las horas por semana de su contrato. No cambia su pago: es la referencia de su semana.</p>
        <Campo etiqueta="Horas por semana" inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)}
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
          Esto cambia cómo se le paga. Su sueldo del periodo se reparte entre las horas que Turnos le cargue, y cada hora
          que no trabaje lo baja. Antes de guardar, revisa que su horario sume estas horas por semana: si no, cobrará de más o de menos.
        </BannerAviso>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={deshacer} onChange={(e) => setDeshacer(e.target.checked)} className="mt-1 accent-tinta" />
          <span>Deshacer el pacto: vuelve a cobrar por horas marcadas, como el resto.</span>
        </label>
        {!deshacer && (
          <Campo etiqueta="Horas por semana" inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)}
            error={valida ? undefined : "De más de 0 a 48."} />
        )}
        <Campo etiqueta="Rige desde" type="date" value={desde} min={primeroDeMesLima()}
          onChange={(e) => e.target.value && setDesde(e.target.value)} />
        <p className="text-xs text-taupe">Un periodo se paga con el pacto que rige al día en que termina. No se puede fijar sobre un periodo ya pagado.</p>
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
