"use client";

import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Pencil } from "lucide-react";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { EnlaceVolver } from "@/components/enlace-volver";
import { Cargando } from "@/components/cargando";
import { LoCorrigeDO, PlacaDeFamiliares, PlacaDeTema, RejillaDeFicha } from "@/components/mio/ficha-propia";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { Campo, CampoSelect } from "@/components/ui/campo";
import { FichaDatos } from "@/components/ui/ficha-datos";
import { Insignia } from "@/components/ui/insignia";
import { CabeceraPagina } from "@/components/ui/cabecera-pagina";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import {
  CAMPOS_DE_TEMA, datosDeTema, esTemaEditable, TEMAS,
  type CampoEditable, type FamiliarPropio, type FichaPropia, type TemaEditable,
} from "@/lib/mi-ficha";
import { subirArchivoConProgreso } from "@/lib/subir-archivo";
import {
  ESTADO_CIVIL_LABELS, ESTADOS_CIVILES,
  GRADO_INSTRUCCION_LABELS, GRADOS_INSTRUCCION,
  REGIMEN_PENSION_LABELS,
  TIPOS_DOCUMENTO, TIPO_DOCUMENTO_LABEL, AYUDA_DOCUMENTO, errorDeDocumento, normalizarDocumento,
  type TipoDocumento,
} from "@cayla-dynamic/shared";

/**
 * «Editar mis datos» — la misma ficha de «Mis datos», con las mismas placas, y aquí
 * cada tema se abre para cambiarlo.
 *
 * CADA PLACA SE EDITA Y SE ENVÍA POR SEPARADO (Felipe, 2026-12-30). Hasta ese día un
 * solo «Editar» arriba prendía los siete campos a la vez, y antes de tocarlo la
 * pantalla mostraba todo en casillas grises que no se podían usar. Ahora se llega con
 * el tema ya abierto (`?tema=banco`, desde «Mis datos»), y lo que no se está
 * cambiando se lee como dato. Dos placas pueden estar abiertas a la vez: cada una
 * manda lo suyo y cancelar una no toca a la otra.
 *
 * SOLO SIETE CAMPOS SON SUYOS PARA CAMBIAR: celular, dirección, contacto de
 * emergencia, estado civil, grado de instrucción, hijos menores a cargo y
 * cuenta bancaria — decisión de producto, no del catálogo (que tiene más). El
 * resto (DNI, nombre, nacimiento, género, sistema de pensiones, correo,
 * discapacidad, familiares) se ve pero no se toca desde acá: para eso sigue
 * existiendo Desarrollo Organizacional en /admin/datos-personales. Qué campo va en
 * qué tema lo dice `CAMPOS_DE_TEMA` (lib/mi-ficha.ts).
 *
 * Y UN OCTAVO, SOLO SI FALTA (0513): el documento. Quien no tiene ninguno
 * cargado lo propone —tipo y número— y lo aprueba DO; quien ya lo tiene lo ve
 * fijo, como antes. Corregir uno existente sigue siendo de DO. Decidido con
 * Felipe el 2026-10-06.
 *
 * EL VALOR REAL NO CAMBIA ACÁ: cada campo que cambió se manda como una
 * propuesta separada con `fn_crear_solicitud_perfil` (0399) — el catálogo
 * sigue siendo la única fuente de qué exige documento, nunca una lista
 * escrita a mano acá. Quien aprueba es el admin/DO o, desde la 0403, la
 * encargada de la propia sede.
 */

interface Yo { id: string; nombres: string; apellidos: string; regimenPension: string | null; sede: string | null }

/** Una fila del catálogo de campos de perfil (0399) — qué se puede pedir y si
 *  exige documento. Se lee de la tabla, nunca a mano. */
interface CatalogoCampoPerfil {
  campo: string; etiqueta: string; requiere_documento: boolean; documento_sugerido: string | null; columnas: string[];
}
interface SolicitudPerfil {
  id: string; campo: string; estado: "pendiente" | "aprobado" | "rechazado" | "reemplazada";
  creada_at: string; motivo: string | null;
}

interface FormEdit {
  celular: string; direccion: string;
  emergencia_nombre: string; emergencia_vinculo: string; emergencia_telefono: string;
  estado_civil: string; grado_instruccion: string; hijos_menores: "" | "si" | "no";
  entidad_bancaria: string; numero_cuenta: string;
  // 0513 — el tipo arranca en DNI, el caso de casi todo el equipo.
  tipo_documento: TipoDocumento; documento: string;
}

const FORM_VACIO: FormEdit = {
  celular: "", direccion: "", emergencia_nombre: "", emergencia_vinculo: "", emergencia_telefono: "",
  estado_civil: "", grado_instruccion: "", hijos_menores: "", entidad_bancaria: "", numero_cuenta: "",
  tipo_documento: "dni", documento: "",
};

/** Lo que hoy dice la ficha, para los campos de UN tema: abrir o cancelar una placa no puede borrar lo escrito en otra. */
function formDeTema(tema: TemaEditable, f: FichaPropia): Partial<FormEdit> {
  switch (tema) {
    case "contacto": return { celular: f.celular ?? "", direccion: f.direccion ?? "" };
    case "emergencia": return {
      emergencia_nombre: f.emergenciaNombre ?? "", emergencia_vinculo: f.emergenciaVinculo ?? "", emergencia_telefono: f.emergenciaTelefono ?? "",
    };
    case "banco": return { entidad_bancaria: f.entidadBancaria ?? "", numero_cuenta: f.numeroCuenta ?? "" };
    case "familia": return {
      estado_civil: f.estadoCivil ?? "", grado_instruccion: f.gradoInstruccion ?? "",
      hijos_menores: f.hijosMenores === null ? "" : f.hijosMenores ? "si" : "no",
    };
    case "identidad": return { tipo_documento: "dni", documento: "" };
  }
}

/** Qué campo cambió de verdad respecto a la ficha: decide qué se manda, y cuándo se pide el documento de sustento. */
function cambiosDe(form: FormEdit, f: FichaPropia): Record<CampoEditable, boolean> {
  const distinto = (escrito: string, hoy: string | null) => escrito.trim() !== (hoy ?? "");
  return {
    celular: distinto(form.celular, f.celular),
    direccion: distinto(form.direccion, f.direccion),
    contacto_emergencia:
      distinto(form.emergencia_nombre, f.emergenciaNombre)
      || distinto(form.emergencia_vinculo, f.emergenciaVinculo)
      || distinto(form.emergencia_telefono, f.emergenciaTelefono),
    estado_civil: distinto(form.estado_civil, f.estadoCivil),
    grado_instruccion: distinto(form.grado_instruccion, f.gradoInstruccion),
    // Sin elegir no es «No»: mandarlo como cambio le declararía que no tiene hijos.
    hijos_menores: form.hijos_menores !== "" && (form.hijos_menores === "si") !== f.hijosMenores,
    cuenta_bancaria: distinto(form.entidad_bancaria, f.entidadBancaria) || distinto(form.numero_cuenta, f.numeroCuenta),
    // Solo quien NO tiene documento puede proponerlo; si ya tiene, no cuenta
    // como cambio aunque el estado del formulario diga otra cosa.
    documento: !f.documento && form.documento.trim() !== "",
  };
}

const TONO_PEDIDO: Record<SolicitudPerfil["estado"], { variante: "informativo" | "positivo" | "alerta" | "neutral"; texto: string }> = {
  pendiente: { variante: "informativo", texto: "En revisión" },
  aprobado: { variante: "positivo", texto: "Aprobado" },
  rechazado: { variante: "alerta", texto: "Rechazado" },
  reemplazada: { variante: "neutral", texto: "Reemplazado por otro" },
};

function MiEditarContenido() {
  const router = useRouter();
  const supabase = createAdminSupabaseClient();

  const temaPedido = useSearchParams().get("tema");

  const [yo, setYo] = useState<Yo | null>(null);
  const [ficha, setFicha] = useState<FichaPropia | null>(null);
  /** `null` = no se pudieron leer. No es lo mismo que no tener ninguno. */
  const [familiares, setFamiliares] = useState<FamiliarPropio[] | null>([]);
  const [catalogoPerfil, setCatalogoPerfil] = useState<CatalogoCampoPerfil[]>([]);
  const [misSolicitudesPerfil, setMisSolicitudesPerfil] = useState<SolicitudPerfil[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [abiertos, setAbiertos] = useState<ReadonlySet<TemaEditable>>(new Set());
  const [form, setForm] = useState<FormEdit>(FORM_VACIO);
  const [archivos, setArchivos] = useState<Partial<Record<CampoEditable, File[]>>>({});
  /** El tema que se está enviando. Mientras tanto no se envía otro: son subidas y pedidos en serie. */
  const [enviando, setEnviando] = useState<TemaEditable | null>(null);
  const [avisos, setAvisos] = useState<Partial<Record<TemaEditable, { tipo: "ok" | "error"; texto: string }>>>({});

  const cargarSolicitudesPerfil = useCallback(async (personaId: string) => {
    const { data } = await supabase
      .from("solicitudes_cambio_perfil")
      .select("id, campo, estado, creada_at, motivo")
      .eq("persona_id", personaId)      // ← explícito. La RLS es la red, no el filtro.
      .order("creada_at", { ascending: false });
    setMisSolicitudesPerfil((data as SolicitudPerfil[]) ?? []);
  }, [supabase]);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);

    const { data: sesion } = await supabase.auth.getSession();
    if (!sesion.session) { router.replace("/mio"); return; }

    // Del almacén de la sesión, sin viajar a la red: `getUser()` es una ronda al servidor de
    // autenticación por cada pantalla, y la base ya valida el token en cada consulta.
    const uid = sesion.session.user.id;
    if (!uid) { setCargando(false); setError("No se pudo leer tu sesión. Vuelve a entrar."); return; }

    const { data: p, error: errPersona } = await supabase
      .from("personas")
      .select("id, nombres, apellidos, documento, tipo_documento, email, regimen_pension, sedes!personas_sede_base_id_fkey(nombre)")
      .eq("auth_user_id", uid).maybeSingle();
    // Una lectura que falla no es una cuenta sin enlazar: decirle lo segundo la manda a pedir ayuda por un corte de red.
    if (errPersona) { setCargando(false); setError("No se pudieron cargar tus datos. Revisa tu conexión y vuelve a intentar."); return; }
    if (!p) {
      setCargando(false);
      setError("Tu cuenta todavía no está enlazada con tu ficha. Avisa a Desarrollo Organizacional.");
      return;
    }
    const yoActual: Yo = {
      id: p.id as string, nombres: p.nombres as string, apellidos: p.apellidos as string,
      regimenPension: (p.regimen_pension as string | null) ?? null,
      sede: ((p.sedes as { nombre: string } | null) ?? null)?.nombre ?? null,
    };

    const [{ data: f, error: errFicha }, { data: dh, error: errFamilia }, { data: cat, error: errCatalogo }] = await Promise.all([
      supabase.from("datos_personales")
        .select("nombre_dni, fecha_nacimiento, estado_civil, genero, direccion, celular, entidad_bancaria, numero_cuenta, grado_instruccion, hijos_menores, emergencia_nombre, emergencia_vinculo, emergencia_telefono, discapacidad, discapacidad_conadis")
        .eq("persona_id", yoActual.id).maybeSingle(),
      supabase.from("derechohabientes")
        .select("id, nombres, apellidos, documento, fecha_nacimiento, vinculo, essalud, vida_ley, vigente_hasta")
        .eq("persona_id", yoActual.id).order("apellidos"),
      supabase.from("catalogo_campos_perfil")
        .select("campo, etiqueta, requiere_documento, documento_sugerido, columnas")
        .order("etiqueta"),
    ]);
    // Sin la ficha, todo diría «Falta» y la persona volvería a escribir lo que ya está; sin el catálogo no se sabe qué
    // exige documento. En los dos casos es mejor no abrir el formulario.
    if (errFicha || errCatalogo) {
      setCargando(false);
      setError("No se pudieron cargar tus datos. Revisa tu conexión y vuelve a intentar.");
      return;
    }
    setYo(yoActual);
    setFicha({
      tipoDocumento: (p.tipo_documento as string | null) ?? null, documento: (p.documento as string | null) ?? null,
      email: (p.email as string | null) ?? null,
      nombreDni: f?.nombre_dni ?? null, fechaNacimiento: f?.fecha_nacimiento ?? null, genero: f?.genero ?? null,
      estadoCivil: f?.estado_civil ?? null, gradoInstruccion: f?.grado_instruccion ?? null, hijosMenores: f?.hijos_menores ?? null,
      discapacidad: f?.discapacidad ?? null, discapacidadConadis: f?.discapacidad_conadis ?? null,
      celular: f?.celular ?? null, direccion: f?.direccion ?? null,
      entidadBancaria: f?.entidad_bancaria ?? null, numeroCuenta: f?.numero_cuenta ?? null,
      emergenciaNombre: f?.emergencia_nombre ?? null, emergenciaVinculo: f?.emergencia_vinculo ?? null,
      emergenciaTelefono: f?.emergencia_telefono ?? null,
    });
    setFamiliares(errFamilia ? null : (dh ?? []).map((d) => ({
      id: d.id, nombres: d.nombres, apellidos: d.apellidos, vinculo: d.vinculo, documento: d.documento,
      fechaNacimiento: d.fecha_nacimiento, essalud: d.essalud, vidaLey: d.vida_ley, vigenteHasta: d.vigente_hasta,
    })));
    setCatalogoPerfil((cat as CatalogoCampoPerfil[]) ?? []);
    await cargarSolicitudesPerfil(yoActual.id);
    setCargando(false);
  }, [supabase, router, cargarSolicitudesPerfil]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void cargar(); }, [cargar]);

  function etiquetaDe(campo: string): string {
    return catalogoPerfil.find((c) => c.campo === campo)?.etiqueta ?? campo;
  }
  function requiereDocumento(campo: string): boolean {
    return catalogoPerfil.find((c) => c.campo === campo)?.requiere_documento === true;
  }
  function documentoSugerido(campo: string): string | null {
    return catalogoPerfil.find((c) => c.campo === campo)?.documento_sugerido ?? null;
  }
  const enRevision = new Set(misSolicitudesPerfil.filter((s) => s.estado === "pendiente").map((s) => s.campo));

  // El foco va al primer campo de la placa que se abrió, o de vuelta a su «Editar» al cerrarla. En un efecto sobre
  // `abiertos` y no en un `requestAnimationFrame`: ese cuadro a veces llegaba antes que el formulario, y el foco se perdía.
  const porEnfocar = useRef<{ tema: TemaEditable; donde: "campo" | "editar"; arriba?: boolean } | null>(null);
  useEffect(() => {
    const pedido = porEnfocar.current;
    if (!pedido) return;
    porEnfocar.current = null;
    const placa = document.getElementById(`tema-${pedido.tema}`);
    placa?.querySelector<HTMLElement>(pedido.donde === "campo" ? "input, select" : "[data-editar]")?.focus({ preventScroll: true });
    if (pedido.donde === "campo") placa?.scrollIntoView({ block: pedido.arriba ? "start" : "nearest" });
  }, [abiertos]);
  function abrir(tema: TemaEditable, arriba = false) {
    if (!ficha) return;
    porEnfocar.current = { tema, donde: "campo", arriba };
    setForm((f) => ({ ...f, ...formDeTema(tema, ficha) }));
    setAvisos((a) => ({ ...a, [tema]: undefined }));
    setAbiertos((s) => new Set(s).add(tema));
  }
  function cerrar(tema: TemaEditable) {
    if (!ficha) return;
    porEnfocar.current = { tema, donde: "editar" };
    setForm((f) => ({ ...f, ...formDeTema(tema, ficha) }));
    setArchivos((a) => ({ ...a, ...Object.fromEntries(CAMPOS_DE_TEMA[tema].map((c) => [c, undefined])) }));
    setAbiertos((s) => { const n = new Set(s); n.delete(tema); return n; });
  }

  // Desde «Mis datos» se llega con el tema ya elegido. Una sola vez: si lo cancela, no se le vuelve a abrir.
  const temaAbierto = useRef(false);
  useEffect(() => {
    if (cargando || !ficha || temaAbierto.current) return;
    temaAbierto.current = true;
    if (!esTemaEditable(temaPedido) || (temaPedido === "identidad" && ficha.documento)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    abrir(temaPedido, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `abrir` cambia en cada render y esto corre una vez, al terminar de cargar
  }, [cargando, ficha, temaPedido]);

  function valorPropuesto(campo: CampoEditable): Record<string, string | boolean> {
    switch (campo) {
      case "celular": return { celular: form.celular.trim() };
      case "direccion": return { direccion: form.direccion.trim() };
      case "contacto_emergencia": return {
        emergencia_nombre: form.emergencia_nombre.trim(),
        emergencia_vinculo: form.emergencia_vinculo.trim(),
        emergencia_telefono: form.emergencia_telefono.trim(),
      };
      case "estado_civil": return { estado_civil: form.estado_civil };
      case "grado_instruccion": return { grado_instruccion: form.grado_instruccion };
      case "hijos_menores": return { hijos_menores: form.hijos_menores === "si" };
      case "cuenta_bancaria": return {
        entidad_bancaria: form.entidad_bancaria.trim(), numero_cuenta: form.numero_cuenta.trim(),
      };
      case "documento": return {
        tipo_documento: form.tipo_documento, documento: normalizarDocumento(form.documento),
      };
    }
  }

  async function enviar(tema: TemaEditable) {
    if (!yo || !ficha || enviando) return;
    const avisar = (tipo: "ok" | "error", texto: string) => setAvisos((a) => ({ ...a, [tema]: { tipo, texto } }));
    const cambios = cambiosDe(form, ficha);
    const porEnviar = CAMPOS_DE_TEMA[tema].filter((c) => cambios[c]);
    if (porEnviar.length === 0) { avisar("error", "No cambiaste ningún dato."); return; }
    // 0513 · el número, con la misma regla que la base, antes de mandar nada.
    if (cambios.documento && tema === "identidad") {
      const errorDoc = errorDeDocumento(form.tipo_documento, form.documento);
      if (errorDoc) { avisar("error", errorDoc); return; }
    }
    // Se valida el documento de TODOS antes de mandar el primero: mejor
    // avisar antes que dejar la mitad de los pedidos enviados por culpa del
    // segundo campo.
    for (const c of porEnviar) {
      if (requiereDocumento(c) && (archivos[c]?.length ?? 0) === 0) {
        avisar("error", `Adjunta un documento para «${etiquetaDe(c)}» antes de enviar.`);
        return;
      }
    }

    setEnviando(tema);
    setAvisos((a) => ({ ...a, [tema]: undefined }));
    const enviados: string[] = [];
    /** Lo que alcanzó a salir antes del fallo ya está pedido: se dice, para que no lo mande dos veces. */
    const falla = async (texto: string) => {
      setEnviando(null);
      avisar("error", enviados.length > 0 ? `${texto} Sí se envió: ${enviados.join(", ")}.` : texto);
      await cargarSolicitudesPerfil(yo.id);
    };
    for (const c of porEnviar) {
      const rutas: string[] = [];
      for (const archivo of archivos[c] ?? []) {
        const ext = archivo.name.split(".").pop()?.toLowerCase() || "jpg";
        const ruta = `solicitud/${yo.id}/${Date.now()}-${Math.round(Math.random() * 1e6)}.${ext}`;
        const fallo = await subirArchivoConProgreso(supabase, "solicitudes-perfil", ruta, archivo, () => {});
        if (fallo) { await falla(`No se pudo subir el documento de «${etiquetaDe(c)}»: ${fallo}`); return; }
        rutas.push(ruta);
      }
      const { error: errRpc } = await supabase.rpc("fn_crear_solicitud_perfil", {
        p_campo: c, p_valor_propuesto: valorPropuesto(c), p_rutas_adjuntas: rutas,
      });
      if (errRpc) { await falla(mensajeDeError(errRpc, `pedir el cambio de «${etiquetaDe(c)}»`)); return; }
      enviados.push(etiquetaDe(c));
    }

    await cargarSolicitudesPerfil(yo.id);
    setEnviando(null);
    cerrar(tema);
    avisar("ok", "Enviado. Te avisamos en tu Bandeja cuando se resuelva.");
  }

  if (cargando) {
    return (
      <main className="p-6">
        <Cargando />
      </main>
    );
  }

  if (error) {
    return (
      <main className="p-6">
        <BannerAviso enLinea variante="alerta" role="alert" className="max-w-md">
          {error} <Boton variante="enlace" onClick={() => void cargar()}>Volver a intentar</Boton>
        </BannerAviso>
        <EnlaceVolver href="/mio" className="mt-3 inline-block text-sm text-taupe hover:text-tinta hover:underline">
          ← Volver a Info
        </EnlaceVolver>
      </main>
    );
  }
  if (!yo || !ficha) return null;

  const cambios = cambiosDe(form, ficha);

  /** El papel que respalda un cambio: aparece cuando el catálogo lo exige Y el valor de verdad cambió. */
  function sustento(campo: CampoEditable): ReactNode {
    if (!cambios[campo] || !requiereDocumento(campo)) return null;
    const sugerido = documentoSugerido(campo);
    return (
      <label className="flex flex-col gap-1.5 rounded-control border border-ambar/40 bg-ambar/[0.07] p-3 text-sm">
        <span>
          <b className="font-medium">Adjunta un sustento.</b>
          {sugerido && <span className="text-taupe"> {sugerido}.</span>}
        </span>
        {/* <input type="file"> nativo a propósito: `Campo` es para texto, y el explorador de archivos lo pone el aparato. */}
        <input type="file" multiple accept="image/jpeg,image/png,application/pdf" disabled={enviando !== null}
          onChange={(e) => setArchivos((a) => ({ ...a, [campo]: Array.from(e.target.files ?? []) }))}
          className="w-full min-w-0 text-xs text-taupe file:mr-3 file:rounded-pildora file:border file:border-solid file:border-borde-control file:bg-papel file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-tinta pointer-coarse:file:py-3" />
      </label>
    );
  }

  const escribir = (clave: keyof FormEdit) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [clave]: e.target.value }));

  function camposDe(tema: TemaEditable, f: FichaPropia): ReactNode {
    switch (tema) {
      case "contacto":
        return (
          <>
            <Campo etiqueta="Celular" type="tel" autoComplete="tel" value={form.celular} onChange={escribir("celular")} />
            {sustento("celular")}
            <Campo etiqueta="Dirección" autoComplete="street-address" value={form.direccion} onChange={escribir("direccion")} />
            {sustento("direccion")}
            <p className="text-xs text-taupe">Tu correo ({f.email ?? "sin registrar"}) es tu usuario para entrar: lo cambia DO.</p>
          </>
        );
      case "emergencia":
        return (
          <>
            <Campo etiqueta="Nombre" value={form.emergencia_nombre} onChange={escribir("emergencia_nombre")} />
            <Campo etiqueta="Vínculo" placeholder="Hermana, pareja, madre…" value={form.emergencia_vinculo} onChange={escribir("emergencia_vinculo")} />
            <Campo etiqueta="Teléfono" type="tel" value={form.emergencia_telefono} onChange={escribir("emergencia_telefono")} />
            {sustento("contacto_emergencia")}
          </>
        );
      case "banco":
        return (
          <>
            <Campo etiqueta="Banco" value={form.entidad_bancaria} onChange={escribir("entidad_bancaria")} />
            <Campo etiqueta="N.° de cuenta" inputMode="numeric" autoComplete="off" value={form.numero_cuenta} onChange={escribir("numero_cuenta")} />
            {sustento("cuenta_bancaria")}
          </>
        );
      case "familia":
        // El «—» solo se ofrece a quien todavía no tiene el dato: un dato registrado se cambia por otro, no se borra desde aquí.
        return (
          <>
            <CampoSelect etiqueta="Estado civil" value={form.estado_civil} onChange={escribir("estado_civil")}>
              {!f.estadoCivil && <option value="">—</option>}
              {f.estadoCivil && !(f.estadoCivil in ESTADO_CIVIL_LABELS) && <option value={f.estadoCivil}>{f.estadoCivil}</option>}
              {ESTADOS_CIVILES.map((e) => <option key={e} value={e}>{ESTADO_CIVIL_LABELS[e]}</option>)}
            </CampoSelect>
            {sustento("estado_civil")}
            <CampoSelect etiqueta="¿Tienes hijos menores a cargo?" value={form.hijos_menores} onChange={escribir("hijos_menores")}>
              {f.hijosMenores === null && <option value="">—</option>}
              <option value="si">Sí</option>
              <option value="no">No</option>
            </CampoSelect>
            {sustento("hijos_menores")}
            <CampoSelect etiqueta="Grado de instrucción" value={form.grado_instruccion} onChange={escribir("grado_instruccion")}>
              {!f.gradoInstruccion && <option value="">—</option>}
              {f.gradoInstruccion && !(f.gradoInstruccion in GRADO_INSTRUCCION_LABELS) && <option value={f.gradoInstruccion}>{f.gradoInstruccion}</option>}
              {GRADOS_INSTRUCCION.map((g) => <option key={g} value={g}>{GRADO_INSTRUCCION_LABELS[g]}</option>)}
            </CampoSelect>
            {sustento("grado_instruccion")}
          </>
        );
      case "identidad":
        return (
          <>
            <CampoSelect etiqueta="Tipo de documento" value={form.tipo_documento}
              onChange={(e) => setForm((x) => ({ ...x, tipo_documento: e.target.value as TipoDocumento }))}>
              {TIPOS_DOCUMENTO.map((t) => <option key={t} value={t}>{TIPO_DOCUMENTO_LABEL[t]}</option>)}
            </CampoSelect>
            <Campo etiqueta="Número" autoComplete="off" inputMode={form.tipo_documento === "dni" ? "numeric" : "text"}
              value={form.documento} onChange={escribir("documento")} />
            <p className="text-xs text-taupe">
              {AYUDA_DOCUMENTO[form.tipo_documento]} Es el número que va en tu contrato. Una vez cargado, solo DO lo puede corregir.
            </p>
          </>
        );
    }
  }

  function placa(tema: TemaEditable, f: FichaPropia) {
    const abierta = abiertos.has(tema);
    const aviso = avisos[tema];
    const yaPedido = CAMPOS_DE_TEMA[tema].filter((c) => enRevision.has(c));
    const nombre = TEMAS[tema].titulo.toLowerCase();
    // El documento se propone una sola vez: con uno cargado, o con uno en revisión, lo que sigue es de DO.
    const editable = tema !== "identidad" || (!f.documento && yaPedido.length === 0);
    return (
      <PlacaDeTema key={tema} tema={tema} accion={
        abierta ? undefined
        : editable ? (
          <Boton data-editar tamano="sm" className="inline-flex shrink-0 items-center gap-1.5 pointer-coarse:min-h-11"
            aria-label={`Editar ${nombre}`} onClick={() => abrir(tema)}>
            <Pencil className="size-3" aria-hidden />
            Editar
          </Boton>
        ) : <LoCorrigeDO />
      }>
        {abierta ? (
          <form className="grid gap-3 pointer-coarse:[&_:is(input,select)]:min-h-11!" onSubmit={(e) => { e.preventDefault(); void enviar(tema); }}>
            {yaPedido.length > 0 && (
              <p className="text-xs text-taupe">
                Ya tienes un cambio en revisión ({yaPedido.map(etiquetaDe).join(", ")}). Si envías otro del mismo dato, lo reemplaza.
              </p>
            )}
            {camposDe(tema, f)}
            {aviso && <BannerAviso enLinea variante="alerta" role="alert">{aviso.texto}</BannerAviso>}
            <div className="mt-1 flex flex-wrap justify-end gap-2">
              <Boton className="pointer-coarse:min-h-11!" onClick={() => { setAvisos((a) => ({ ...a, [tema]: undefined })); cerrar(tema); }} disabled={enviando !== null}>
                Cancelar
              </Boton>
              <Boton type="submit" variante="primario" className="pointer-coarse:min-h-11!" cargando={enviando === tema}
                disabled={enviando !== null || !CAMPOS_DE_TEMA[tema].some((c) => cambios[c])}>
                Enviar a revisión
              </Boton>
            </div>
          </form>
        ) : (
          <>
            <FichaDatos datos={datosDeTema(tema, f, enRevision)} />
            {aviso && <BannerAviso enLinea variante={aviso.tipo === "ok" ? "positivo" : "alerta"} role="status" className="mt-3">{aviso.texto}</BannerAviso>}
          </>
        )}
      </PlacaDeTema>
    );
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl bg-crema px-5 py-8 text-tinta">
      <EnlaceVolver href="/mio" className="mb-2 inline-block text-sm text-taupe hover:text-tinta hover:underline">
        ← Volver a Info
      </EnlaceVolver>
      <CabeceraPagina
        titulo={`${yo.nombres} ${yo.apellidos}`}
        descripcion={
          <>
            {yo.sede && <p className="text-xs">{yo.sede}</p>}
            <p className="mt-1 max-w-lg">
              Los cambios se piden, no se aplican solos: los revisa {yo.sede ? "tu líder de equipo o " : ""}Desarrollo Organizacional (DO)
              antes de que se apliquen.
            </p>
          </>
        }
      />

      <RejillaDeFicha
        tuyas={(["contacto", "emergencia", "banco", "familia"] as const).map((tema) => placa(tema, ficha))}
        deDO={
          <>
            {placa("identidad", ficha)}
            <PlacaDeTema tema="pension" accion={<LoCorrigeDO />}>
              <FichaDatos datos={[{
                rotulo: "Sistema",
                valor: yo.regimenPension ? (REGIMEN_PENSION_LABELS[yo.regimenPension as keyof typeof REGIMEN_PENSION_LABELS] ?? yo.regimenPension) : null,
              }]} />
              <p className="mt-2.5 text-xs text-taupe">
                Se descuenta de tu remuneración asegurable y va a tu fondo de pensión: no se queda en CAYLA.
              </p>
            </PlacaDeTema>
            <PlacaDeFamiliares familiares={familiares} />
          </>
        }
      />

      {misSolicitudesPerfil.length > 0 && (
        <TarjetaInfo como="section" titulo="Tus pedidos de cambio" className="mt-4">
          <ul className="text-sm">
            {misSolicitudesPerfil.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-sand py-2.5 first:border-t-0 last:pb-0">
                <div className="min-w-0">
                  <p className="font-medium text-tinta">{etiquetaDe(s.campo)}</p>
                  {s.motivo && <p className="text-xs text-taupe">«{s.motivo}»</p>}
                </div>
                <Insignia variante={TONO_PEDIDO[s.estado].variante} atenuada={s.estado === "reemplazada"}>{TONO_PEDIDO[s.estado].texto}</Insignia>
              </li>
            ))}
          </ul>
        </TarjetaInfo>
      )}
    </main>
  );
}

export default function MiEditarPage() {
  // `useSearchParams` obliga a un <Suspense> para poder prerenderizar la página.
  return (
    <Suspense fallback={<main className="p-6"><Cargando /></main>}>
      <MiEditarContenido />
    </Suspense>
  );
}
