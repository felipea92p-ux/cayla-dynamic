"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { hoyLima, puedeNombrarInvestigadora, puedeVerCasos } from "@cayla-dynamic/shared";
import { usePersonaActual } from "@/lib/admin/use-rol";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { fechaLargaLima } from "@/lib/admin/planilla/formato";
import { useToast } from "@/components/toast";
import { Boton } from "@/components/ui/boton";
import { Insignia } from "@/components/ui/insignia";
import { CabeceraPagina } from "@/components/ui/cabecera-pagina";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { Campo, CampoSelect } from "@/components/ui/campo";
import { BuscadorPersona } from "@/components/ui/buscador-persona";
import { Filtro } from "@/components/ui/filtro";
import { Fila, Tabla, TablaEncabezado, Th } from "@/components/ui/tabla";
import { sobretituloDeHoy } from "@/lib/admin/sobretitulo";
import { Cargando } from "@/components/cargando";
import { etiquetaDeEstado, etiquetaDeVia, fechaEnPalabras } from "@/lib/reportes";
import { interruptoresVidrio } from "@/lib/vidrio";

/**
 * «Casos» — los reportes que le toca gestionar a quien mira (plan, secciones
 * 7 y 9; spike aprobado en docs/spike-reportes.html).
 *
 * QUÉ SE VE LO DECIDE LA BASE. `fn_reportes_bandeja` ya devuelve solo lo que
 * la regla de la 0483 deja ver: la líder, lo de su sede sobre colaboradoras,
 * la empresa, ideas y consultas; DO, todo menos lo que la menciona; la
 * Gerencia General, lo de todas las sedes y lo que es sobre DO. Un admin sin
 * la marca de Gerencia General no recibe ningún caso, y la pantalla le dice
 * por qué en vez de mostrar una lista vacía que parece «no hay nada».
 *
 * LA LISTA NO DICE QUIÉN FUE REPORTADA. Se ve el código, el camino, la sede y
 * el plazo; a quién menciona se lee en la ficha, que deja rastro al abrirse.
 *
 * TAMBIÉN VIVEN AQUÍ las instrucciones que DO le encarga a la líder en un caso
 * del Título X (sin el caso: plan, decisión 16) y el registro de quién
 * investiga en cada sede, que consta en acta (48.3).
 */

type FilaCaso = {
  id: string; codigo: string; tipo: string; via: string; urgente: boolean; estado: string;
  gestiona: string | null; mi_motivo: string; sede_codigo: string; autora: string; creado_at: string;
  proximo_plazo: string | null; proximo_norma: string | null; proximo_vence_at: string | null;
  semaforo: string | null; plazos_vencidos: number;
};
type Medida = { id: string; instruccion: string; vigente_hasta: string | null; cumplida_at: string | null; creado_at: string };
type Organo = {
  id: string; sede_codigo: string; sede_nombre: string; persona_id: string; nombre: string;
  papel: string; desde: string; hasta: string | null; acta: string | null;
};

const LLEVA: Record<string, string> = { lider: "Líder", do: "DO", gerencia: "Gerencia" };
const PAPEL: Record<string, string> = { delegada: "Delegada", suplente: "Suplente", designada: "Designada" };
const SEMAFORO: Record<string, { texto: string; variante: "alerta" | "advertencia" | "positivo" }> = {
  vencido: { texto: "Vencido", variante: "alerta" },
  por_vencer: { texto: "Por vencer", variante: "advertencia" },
  en_plazo: { texto: "En plazo", variante: "positivo" },
};

export default function CasosPage() {
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const { avisar } = useToast();
  const yo = usePersonaActual();
  const rol = yo?.rol ?? null;

  const [casos, setCasos] = useState<FilaCaso[] | null>(null);
  const [medidas, setMedidas] = useState<Medida[]>([]);
  const [organos, setOrganos] = useState<Organo[]>([]);
  const [veCasos, setVeCasos] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<"todos" | "mios" | "vencidos">("todos");

  const cargar = useCallback(async () => {
    const [c, m, o, v] = await Promise.all([
      supabase.rpc("fn_reportes_bandeja"),
      supabase.rpc("fn_mis_medidas"),
      supabase.rpc("fn_organos_titulo_x"),
      supabase.rpc("fn_ve_casos"),
    ]);
    if (c.error) { setError(mensajeDeError(c.error, "leer los casos")); return; }
    setError(null);
    setCasos((c.data ?? []) as FilaCaso[]);
    setMedidas((m.data ?? []) as Medida[]);
    setOrganos((o.data ?? []) as Organo[]);
    setVeCasos(v.data === true);
  }, [supabase]);

  // No espera a la ficha: la base ya decide qué devuelve a cada sesión, y una
  // cuenta sin ficha enlazada se quedaría esperando para siempre.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  async function medidaCumplida(id: string) {
    const { error: e } = await supabase.rpc("fn_reporte_medida_cumplida", { p_medida: id });
    if (e) { avisar("error", mensajeDeError(e, "marcar la instrucción")); return; }
    avisar("ok", "Instrucción marcada como cumplida.");
    await cargar();
  }

  if (yo && !puedeVerCasos(rol)) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <p className="max-w-md text-center text-taupe">Los casos los gestionan las líderes de equipo, Desarrollo Organizacional y la Gerencia General.</p>
      </main>
    );
  }

  const visibles = (casos ?? []).filter((c) =>
    filtro === "todos" ? true : filtro === "vencidos" ? c.semaforo === "vencido" : c.gestiona === c.mi_motivo);
  const pendientes = medidas.filter((m) => !m.cumplida_at);

  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 p-4 pt-6 sm:p-6">
        <div className="w-full text-sm">
          <CabeceraPagina
            sobretitulo={sobretituloDeHoy("Personas")}
            titulo="Casos"
            descripcion="Los reportes del equipo que te toca gestionar. Lo urgente primero; después, lo que vence antes."
          />
          <BannerAviso enLinea variante="informativo" className="mb-5">
            Un reporte no es una falta. Nada se sanciona desde aquí: si corresponde, se abre un expediente en Disciplina.
          </BannerAviso>

          {error && <BannerAviso enLinea variante="alerta" role="alert" className="mb-4">{error}</BannerAviso>}

          {veCasos === false && puedeNombrarInvestigadora(rol) && (
            <BannerAviso enLinea variante="neutral" className="mb-4">
              {interruptoresVidrio().panel
                ? "Los reportes los gestiona la Gerencia General, no tu cuenta. Si crees que deberías verlos, habla con Desarrollo Organizacional."
                : "Tu cuenta tiene rol de administración pero no es la Gerencia General, así que no gestiona reportes: la regla del Reglamento no te muestra ninguno. Si crees que deberías verlos, habla con Desarrollo Organizacional."}
            </BannerAviso>
          )}

          {pendientes.length > 0 && (
            <BannerAviso variante="informativo" titulo="Instrucciones que te encargaron" className="mb-6">
              <p className="mb-3 text-xs text-taupe">
                Son medidas que Desarrollo Organizacional dictó en un caso. No se te muestra el caso a propósito: solo lo
                que hay que hacer.
              </p>
              <ul className="grid gap-2">
                {pendientes.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-papel px-3.5 py-2.5">
                    <span>
                      <span className="block">{m.instruccion}</span>
                      <span className="text-xs text-taupe">
                        Desde el {fechaLargaLima(m.creado_at)}
                        {m.vigente_hasta ? ` · hasta el ${fechaLargaLima(m.vigente_hasta + "T12:00:00-05:00")}` : " · hasta nuevo aviso"}
                      </span>
                    </span>
                    <Boton tamano="sm" onClick={() => void medidaCumplida(m.id)}>Ya lo hice</Boton>
                  </li>
                ))}
              </ul>
            </BannerAviso>
          )}

          <div className="mb-3 flex flex-wrap gap-1.5">
            {([["todos", "Abiertos"], ["mios", "Lo que llevo yo"], ["vencidos", "Vencidos"]] as const).map(([v, t]) => (
              <Filtro key={v} tamano="sm" activo={filtro === v} onClick={() => setFiltro(v)}>
                {t}
                {v === "vencidos" && casos ? ` · ${casos.filter((c) => c.semaforo === "vencido").length}` : ""}
              </Filtro>
            ))}
          </div>

          {casos === null && !error && <Cargando />}
          {casos && visibles.length === 0 && (
            <EstadoVacio>
              {filtro === "todos" ? "No hay casos abiertos que te toque gestionar." : "Nada en este filtro."}
            </EstadoVacio>
          )}

          {visibles.length > 0 && (
            <Tabla className={interruptoresVidrio().panel ? "vidrio-tabla-fichas" : undefined}>
                <TablaEncabezado>
                    <Th>Caso</Th>
                    <Th>Camino</Th>
                    <Th className="hidden sm:table-cell">Sede</Th>
                    <Th>Lo lleva</Th>
                    <Th>Próximo plazo</Th>
                </TablaEncabezado>
                <tbody>
                  {visibles.map((c) => {
                    const estado = etiquetaDeEstado(c.estado);
                    const sem = c.semaforo ? SEMAFORO[c.semaforo] : null;
                    return (
                      <Fila key={c.id} className="align-top">
                        <td className="px-4 py-2.5">
                          <Link href={`/admin/casos/${c.id}`} className="font-medium tabular-nums underline-offset-2 hover:underline">
                            {c.codigo}
                          </Link>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {c.urgente && <Insignia variante="alerta" tamano="sm">Urgente</Insignia>}
                            <Insignia variante={estado.variante} tamano="sm">{estado.texto}</Insignia>
                          </div>
                        </td>
                        <td className="px-4 py-2.5">{etiquetaDeVia(c.via, c.tipo)}</td>
                        <td className="hidden px-4 py-2.5 sm:table-cell">{c.sede_codigo}</td>
                        <td data-rotulo="Lo lleva" className="px-4 py-2.5">{c.gestiona ? LLEVA[c.gestiona] ?? c.gestiona : "—"}</td>
                        <td data-ancha className="px-4 py-2.5">
                          {sem && <Insignia variante={sem.variante} tamano="sm">{sem.texto}</Insignia>}
                          {c.proximo_plazo && (
                            <div className="mt-1 text-xs text-taupe">
                              {c.proximo_plazo}
                              {c.proximo_vence_at ? ` · ${fechaEnPalabras(c.proximo_vence_at)}` : ""}
                            </div>
                          )}
                        </td>
                      </Fila>
                    );
                  })}
                </tbody>
            </Tabla>
          )}

          <SeccionOrganos organos={organos} puedeNombrar={puedeNombrarInvestigadora(rol)} alGuardar={cargar} />
        </div>
      </main>
    </div>
  );
}

function SeccionOrganos({ organos, puedeNombrar, alGuardar }: {
  organos: Organo[]; puedeNombrar: boolean; alGuardar: () => Promise<void>;
}) {
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const { avisar } = useToast();
  const [abierto, setAbierto] = useState(false);
  const [sedes, setSedes] = useState<{ id: string; nombre: string }[]>([]);
  const [padron, setPadron] = useState<{ id: string; nombre: string; sede_codigo: string | null }[]>([]);
  const [sede, setSede] = useState("");
  const [persona, setPersona] = useState("");
  const [papel, setPapel] = useState("designada");
  const [desde, setDesde] = useState(hoyLima());
  const [acta, setActa] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    void (async () => {
      const [s, p] = await Promise.all([
        supabase.from("sedes").select("id, nombre").eq("activa", true).order("nombre"),
        supabase.rpc("fn_reporte_padron"),
      ]);
      setSedes((s.data ?? []) as { id: string; nombre: string }[]);
      setPadron((p.data ?? []) as { id: string; nombre: string; sede_codigo: string | null }[]);
    })();
  }, [abierto, supabase]);

  async function guardar() {
    setGuardando(true);
    const { error } = await supabase.rpc("fn_organo_titulo_x_guardar", {
      p_sede: sede, p_persona: persona, p_papel: papel, p_desde: desde, p_acta: acta,
    });
    setGuardando(false);
    if (error) { avisar("error", mensajeDeError(error, "registrar a quien investiga")); return; }
    avisar("ok", "Registrado.");
    setAbierto(false); setSede(""); setPersona(""); setActa("");
    await alGuardar();
  }

  const vigentes = organos.filter((o) => !o.hasta || o.hasta >= hoyLima());

  return (
    <TarjetaInfo como="section" className="mt-8" titulo="Quién investiga el Título X en cada sede"
      accion={puedeNombrar && !abierto ? <Boton tamano="sm" onClick={() => setAbierto(true)}>Registrar con acta</Boton> : undefined}>
      <p className="text-xs text-taupe">
        La Delegada que eligen las trabajadoras, su suplente, o mientras no haya, quien designe la Gerencia General
        (48.3). Una queja de una sede sin nadie aquí llega sin quién la investigue.
      </p>

      {vigentes.length === 0 ? (
        <p className="mt-3 text-rojo-profundo">Ninguna sede tiene a alguien registrado.</p>
      ) : (
        <ul className="mt-3 divide-y divide-sand">
          {vigentes.map((o) => (
            <li key={o.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5 first:pt-0 last:pb-0">
              <span className="text-taupe">{o.sede_nombre}</span>
              <span className="text-right">
                <span className="block font-medium">{o.nombre}</span>
                <span className="block text-xs text-taupe">{PAPEL[o.papel] ?? o.papel}, desde el {fechaLargaLima(o.desde + "T12:00:00-05:00")}</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {abierto && (
        <div className="mt-4 grid gap-3 border-t border-sand pt-4 sm:grid-cols-2">
          <CampoSelect etiqueta="Sede" value={sede} onChange={(e) => setSede(e.target.value)}>
            <option value="">Elige la sede</option>
            {sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </CampoSelect>
          <div className="sm:col-span-2">
            <BuscadorPersona
              opciones={padron.map((p) => ({ id: p.id, nombre: p.nombre, sede: p.sede_codigo }))}
              value={persona}
              onChange={setPersona}
            />
          </div>
          <CampoSelect etiqueta="Papel" value={papel} onChange={(e) => setPapel(e.target.value)}>
            <option value="designada">Designada (transitoria)</option>
            <option value="delegada">Delegada elegida</option>
            <option value="suplente">Suplente elegida</option>
          </CampoSelect>
          <Campo etiqueta="Desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value || hoyLima())} />
          <div className="sm:col-span-2">
            <Campo etiqueta="Acta (número o descripción)" value={acta} onChange={(e) => setActa(e.target.value)}
              placeholder="Resolución de designación transitoria, 2026-09-28" />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Boton variante="primario" cargando={guardando} disabled={!sede || !persona || acta.trim().length < 3}
              onClick={() => void guardar()}>Registrar</Boton>
            <Boton variante="sutil" onClick={() => setAbierto(false)}>Cancelar</Boton>
          </div>
        </div>
      )}
    </TarjetaInfo>
  );
}
