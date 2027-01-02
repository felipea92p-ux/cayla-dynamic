"use client";

// /admin/roles — qué ve cada rol, y quién lo tiene (0651, 2026-12-28).
//
// Es «Roles y accesos» de Retail en Dynamic: los roles a la izquierda; a la derecha, el elegido con un interruptor por
// módulo y su menú como quedaría. Lo que se toca es un borrador hasta guardar, y cada rol guarda el suyo: se puede ir a
// mirar otro y volver.
//
// QUIÉN ENTRA: la dirección y Desarrollo Organizacional, y a cada quien se le ofrece solo lo que puede cambiar
// (`motivoParaNoTocar`, `controlDe`). La base vuelve a exigirlo todo.
//
// SI LA 0651 TODAVÍA NO ESTÁ PEGADA: la pantalla lo dice. El resto del panel no la necesita: sin respuesta vale el nivel.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { EllipsisVertical, History } from "lucide-react";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import {
  cambiosDeModulos, esNivelRecortable, fechaLima, horaLimaLegible, moduloPorClave, modulosQueSeMueven, MODULOS, motivoParaNoTocar,
  nivelesQuePuedeCrear, puedeDarRol, puedeGestionarCatalogos,
  type ClaveModulo, type CuentaConRol, type QuienAdministraRoles, type RolAcceso,
} from "@cayla-dynamic/shared";
import { Cargando } from "@/components/cargando";
import { ListaDeRoles } from "@/components/roles/lista-de-roles";
import { Iniciales, ModalArchivarRol, ModalAsignarRol, ModalNuevoRol, ModalPersonasDelRol, ModalRenombrarRol } from "@/components/roles/modales";
import { ModulosDelRol } from "@/components/roles/modulos-del-rol";
import { useToast } from "@/components/toast";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { BotonIcono } from "@/components/ui/boton-icono";
import { CabeceraPagina } from "@/components/ui/cabecera-pagina";
import { CampoSelect } from "@/components/ui/campo";
import { Drawer } from "@/components/ui/drawer";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { Insignia } from "@/components/ui/insignia";
import { Menu, MenuItem } from "@/components/ui/menu";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { useAcceso } from "@/lib/admin/acceso";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { isoADiaMesAnio } from "@/lib/admin/planilla/formato";
import {
  esVersionCambiada, nombreDeNivel, normalizarActividad, normalizarCuentas, normalizarRoles, pantallaVigente, personas, type Actividad,
} from "@/lib/admin/roles";
import { sobretituloDeHoy } from "@/lib/admin/sobretitulo";
import { usePersonaActual } from "@/lib/admin/use-rol";
import { interruptoresVidrio, quienSigueElTemaGlobal } from "@/lib/vidrio";

type Hoja = "nuevo" | "duplicar" | "renombrar" | "archivar" | "asignar" | "personas";
interface Borrador { modulos: readonly string[]; pantalla: string | null }

const sigue = quienSigueElTemaGlobal();
// Con el vidrio en las dos superficies, Apariencia no sale en el menú de nadie (nav-items.ts, `requiere`).
const SIN_RENGLON: readonly ClaveModulo[] = sigue.panel || sigue.terminal ? [] : ["apariencia"];

export default function RolesPage() {
  const router = useRouter();
  const persona = usePersonaActual();
  const acceso = useAcceso();
  const { avisar } = useToast();
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const puedeEntrar = puedeGestionarCatalogos(persona?.rol);

  const [roles, setRoles] = useState<RolAcceso[] | null>(null);
  const [cuentas, setCuentas] = useState<CuentaConRol[] | null>(null);
  const [problema, setProblema] = useState<"sin-migracion" | string | null>(null);
  const [elegidoId, setElegidoId] = useState<string | null>(null);
  const [borradores, setBorradores] = useState<Record<string, Borrador>>({});
  const [guardando, setGuardando] = useState(false);
  const [hoja, setHoja] = useState<Hoja | null>(null);
  const [verActividad, setVerActividad] = useState(false);
  const botonActividad = useRef<HTMLElement | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (!data.session) router.replace("/admin/login"); });
  }, [supabase, router]);

  const cargar = useCallback(async () => {
    const [r, c] = await Promise.all([supabase.rpc("fn_roles_acceso_listar"), supabase.rpc("fn_roles_acceso_cuentas")]);
    if (r.error) {
      setProblema(r.error.code === "PGRST202" ? "sin-migracion" : mensajeDeError(r.error, "leer los roles"));
      return;
    }
    setProblema(null);
    setRoles(normalizarRoles(r.data));
    // Sin la lista de personas la pantalla sirve igual: solo no dice cuánta gente tiene cada rol.
    setCuentas(c.error ? null : normalizarCuentas(c.data));
  }, [supabase]);

  useEffect(() => {
    if (!puedeEntrar) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- cargar al montar, mismo patrón que el resto del panel.
    void cargar();
  }, [puedeEntrar, cargar]);

  const hayBorrador = Object.keys(borradores).length > 0;
  useEffect(() => {
    if (!hayBorrador) return;
    const avisarAlSalir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisarAlSalir);
    return () => window.removeEventListener("beforeunload", avisarAlSalir);
  }, [hayBorrador]);

  const marco = (contenido: React.ReactNode, accion?: React.ReactNode) => (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 p-6">
        <CabeceraPagina
          sobretitulo={interruptoresVidrio().panel ? sobretituloDeHoy("Configuración") : undefined}
          titulo="Roles"
          descripcion="Enciende o apaga lo que cada rol puede abrir en el panel, y decide quién lo tiene."
          accion={accion}
        />
        {contenido}
      </main>
    </div>
  );

  if (!persona || !acceso.listo) return marco(<Cargando />);
  if (!puedeEntrar) return marco(<BannerAviso variante="advertencia">Solo la dirección y Desarrollo Organizacional ven los roles.</BannerAviso>);
  if (problema === "sin-migracion") {
    return marco(
      <BannerAviso variante="informativo" titulo="Falta pegar las migraciones 0651 y 0652">
        La pantalla ya está lista, pero la base todavía no guarda los roles. Mientras tanto, cada quien ve lo de siempre.
      </BannerAviso>,
    );
  }
  if (problema) return marco(<BannerAviso variante="alerta" role="alert" titulo="No se pudieron leer los roles">{problema} <Boton variante="enlace" onClick={() => void cargar()}>Reintentar</Boton></BannerAviso>);
  if (!roles) return marco(<Cargando />);

  const yo: QuienAdministraRoles = { id: persona.id, nivel: persona.rol, modulos: acceso.modulos };
  const vigentes = roles.filter((r) => !r.archivado);
  // Abre en el primero que se puede cambiar: Admin y el propio no se tocan, y empezar por ahí muestra una pared de candados.
  const rol = roles.find((r) => r.id === elegidoId) ?? vigentes.find((r) => motivoParaNoTocar(r, yo) === null) ?? vigentes[0];
  const gente = (id: string) => cuentas?.filter((c) => c.rolId === id) ?? null;
  const genteDelRol = gente(rol.id);
  const niveles = nivelesQuePuedeCrear(yo);
  const nombres = vigentes.map((r) => r.nombre);

  const borrador = borradores[rol.id] ?? { modulos: rol.modulos, pantalla: rol.pantallaAlEntrar };
  const pantalla = pantallaVigente(borrador.pantalla, borrador.modulos);
  const { prende, apaga } = cambiosDeModulos(rol.modulos, borrador.modulos);
  const cambiaPantalla = pantalla !== rol.pantallaAlEntrar;
  const cambios = prende.length + apaga.length + (cambiaPantalla ? 1 : 0);
  const motivo = motivoParaNoTocar(rol, yo);
  const seMueven = modulosQueSeMueven(rol.nivel).filter((m) => !SIN_RENGLON.includes(m.clave));
  const encendidos = seMueven.filter((m) => borrador.modulos.includes(m.clave));

  const descartar = () => setBorradores(({ [rol.id]: _fuera, ...resto }) => resto);
  const poner = (b: Borrador) => {
    const c = cambiosDeModulos(rol.modulos, b.modulos);
    if (c.prende.length + c.apaga.length === 0 && pantallaVigente(b.pantalla, b.modulos) === rol.pantallaAlEntrar) descartar();
    else setBorradores((bs) => ({ ...bs, [rol.id]: b }));
  };

  /** Hace la llamada, avisa y vuelve a leer. `true` si quedó. */
  async function ejecutar(llamada: PromiseLike<{ error: { message: string; code?: string; hint?: string | null } | null }>, accion: string, exito: string): Promise<boolean> {
    const { error } = await llamada;
    if (error) {
      avisar("error", mensajeDeError(error, accion));
      // Otra persona lo cambió: se trae cómo quedó y el borrador sigue, comparado contra eso.
      if (esVersionCambiada(error)) await cargar();
      return false;
    }
    avisar("ok", exito);
    await cargar();
    return true;
  }

  async function guardar() {
    setGuardando(true);
    const listo = await ejecutar(
      supabase.rpc("fn_rol_acceso_guardar", { p_rol_id: rol.id, p_modulos: [...borrador.modulos], p_pantalla: pantalla, p_version: rol.version }),
      "guardar el rol", `«${rol.nombre}» quedó guardado`,
    );
    setGuardando(false);
    if (listo) descartar();
  }

  async function crear(nombre: string, descripcion: string, nivel: RolAcceso["nivel"], copiaDe: string | null) {
    const { data, error } = await supabase.rpc("fn_rol_acceso_crear", { p_nombre: nombre, p_descripcion: descripcion, p_nivel: nivel, p_copiar_de: copiaDe });
    const listo = await ejecutar(Promise.resolve({ error }), "crear el rol", `«${nombre.trim()}» ya existe. Enciende lo que le toca`);
    if (listo && data) setElegidoId(data);
    return listo;
  }

  const cerrar = () => setHoja(null);
  const tieneGente = (genteDelRol?.length ?? 0) > 0;

  return marco(
    <>
      <div className={`grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start ${cambios > 0 ? "pb-24" : ""}`}>
        <ListaDeRoles
          roles={roles}
          elegidoId={rol.id}
          sinRenglon={SIN_RENGLON}
          genteDe={(id) => gente(id)?.length ?? null}
          sinGuardar={(id) => id in borradores}
          alElegir={setElegidoId}
          alCrear={niveles.length > 0 ? () => setHoja("nuevo") : undefined}
        />

        <TarjetaInfo como="section" aria-label={`Rol ${rol.nombre}`} className="min-w-0">
          <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
            <div className="min-w-0 flex-1 basis-full sm:basis-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-2xl leading-tight text-tinta">{rol.nombre}</h2>
                {rol.archivado && <Insignia atenuada punto={false}>Archivado</Insignia>}
                {!rol.esSistema && <Insignia punto={false}>Nivel {nombreDeNivel(rol.nivel)}</Insignia>}
              </div>
              {rol.descripcion && <p className="mt-1 text-sm text-taupe">{rol.descripcion}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {genteDelRol && genteDelRol.length > 0 && (
                <button type="button" onClick={() => setHoja("personas")} className="flex items-center gap-2 whitespace-nowrap rounded-control py-1 text-sm text-tinta underline-offset-2 sm:px-1.5 transition-colors duration-150 hover:bg-sand/40 hover:underline">
                  <span aria-hidden className="hidden -space-x-2 sm:flex">
                    {genteDelRol.slice(0, 4).map((c) => <Iniciales key={c.personaId} nombre={c.nombre} className="size-7 border border-papel text-[10px]" />)}
                  </span>
                  {personas(genteDelRol.length)}
                </button>
              )}
              {cuentas && puedeDarRol(rol, yo) && <Boton className="whitespace-nowrap" onClick={() => setHoja("asignar")}>Dar a alguien</Boton>}
              {niveles.length > 0 && esNivelRecortable(rol.nivel) && (
                <Menu trigger={({ abierto, alternar }) => (
                  <BotonIcono tamano="md" etiqueta={`Más acciones de ${rol.nombre}`} icono={<EllipsisVertical />} aria-haspopup="menu" aria-expanded={abierto} onClick={alternar} />
                )}>
                  <MenuItem onClick={() => setHoja("duplicar")}>Duplicar</MenuItem>
                  {!rol.esSistema && !rol.archivado && motivo === null && <MenuItem onClick={() => setHoja("renombrar")}>Cambiar nombre</MenuItem>}
                  {!rol.esSistema && !rol.archivado && motivo === null && (
                    <MenuItem disabled={tieneGente} onClick={() => setHoja("archivar")}>{tieneGente ? "Archivar (primero dales otro rol)" : "Archivar"}</MenuItem>
                  )}
                  {rol.archivado && (
                    <MenuItem onClick={() => void ejecutar(supabase.rpc("fn_rol_acceso_restaurar", { p_rol_id: rol.id }), "restaurar el rol", `«${rol.nombre}» volvió a estar disponible`)}>Restaurar</MenuItem>
                  )}
                </Menu>
              )}
            </div>
          </div>

          {motivo && <BannerAviso enLinea variante="neutral" className="mt-4">{motivo}.</BannerAviso>}
          {!motivo && encendidos.length === 0 && tieneGente && (
            <BannerAviso className="mt-4" titulo={`${personas(genteDelRol!.length)} no ${genteDelRol!.length === 1 ? "abre" : "abren"} ningún módulo del panel`}>
              Al entrar {genteDelRol!.length === 1 ? "va" : "van"} a «Lo mío». Enciende algunos, o dales otro rol.
            </BannerAviso>
          )}

          {esNivelRecortable(rol.nivel) && (
            <div className="mt-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <p className="text-sm text-taupe">
                Ve <strong className="font-medium tabular-nums text-tinta">{encendidos.length}</strong> de {seMueven.length} que se pueden dar. Abre un área para encender o apagar sus módulos.
              </p>
              <div className="w-full sm:w-64">
                <CampoSelect tamano="sm" etiqueta="Pantalla al entrar" value={pantalla ?? ""} disabled={motivo !== null}
                  onChange={(e) => poner({ ...borrador, pantalla: e.target.value || null })}>
                  <option value="">Automática (la primera que vea)</option>
                  {encendidos.map((m) => <option key={m.clave} value={m.clave}>{m.nombre}</option>)}
                </CampoSelect>
              </div>
            </div>
          )}

          <div className="mt-4">
            <ModulosDelRol key={rol.id} {...{ rol, prende, apaga, yo }} borrador={borrador.modulos} sinRenglon={SIN_RENGLON} alCambiar={(modulos) => poner({ ...borrador, modulos })} />
          </div>
        </TarjetaInfo>
      </div>

      {cambios > 0 && (
        <div role="region" aria-label="Cambios sin guardar" className="sticky bottom-4 z-20 mt-4 flex w-full max-w-2xl flex-wrap items-center gap-x-4 gap-y-2 rounded-superficie border border-taupe/35 bg-papel px-4 py-3">
          <p className="w-full min-w-0 text-sm text-tinta sm:w-auto sm:flex-1">
            <strong className="font-medium">{cambios === 1 ? "1 cambio" : `${cambios} cambios`} en «{rol.nombre}»</strong>
            {tieneGente && <span className="block text-[13px] text-taupe">Le llega a {personas(genteDelRol!.length)} al volver a su pantalla.</span>}
          </p>
          <Boton className="flex-1 sm:flex-none" onClick={descartar} disabled={guardando}>Descartar</Boton>
          <Boton className="flex-1 sm:flex-none" variante="primario" cargando={guardando} onClick={() => void guardar()}>Guardar</Boton>
        </div>
      )}

      {(hoja === "nuevo" || hoja === "duplicar") && (
        <ModalNuevoRol copiaDe={hoja === "duplicar" ? rol : null} niveles={niveles} nombres={nombres} onCerrar={cerrar}
          alGuardar={(n, d, nivel) => crear(n, d, nivel, hoja === "duplicar" ? rol.id : null)} />
      )}
      {hoja === "renombrar" && (
        <ModalRenombrarRol rol={rol} nombres={nombres} onCerrar={cerrar}
          alGuardar={(n, d) => ejecutar(supabase.rpc("fn_rol_acceso_renombrar", { p_rol_id: rol.id, p_nombre: n, p_descripcion: d }), "cambiar el nombre", "Nombre guardado")} />
      )}
      {hoja === "archivar" && (
        <ModalArchivarRol rol={rol} onCerrar={cerrar}
          alGuardar={() => ejecutar(supabase.rpc("fn_rol_acceso_archivar", { p_rol_id: rol.id }), "archivar el rol", `«${rol.nombre}» quedó archivado`)} />
      )}
      {hoja === "personas" && genteDelRol && <ModalPersonasDelRol rol={rol} cuentas={genteDelRol} onCerrar={cerrar} />}
      {hoja === "asignar" && cuentas && (
        <ModalAsignarRol rol={rol} cuentas={cuentas} roles={roles} yo={yo} onCerrar={cerrar}
          alGuardar={(c) => ejecutar(supabase.rpc("fn_rol_acceso_asignar", { p_rol_id: rol.id, p_persona_id: c.personaId }), "dar el rol", `${c.nombre} ya tiene el rol «${rol.nombre}»`)} />
      )}
      <Drawer abierto={verActividad} onCerrar={() => setVerActividad(false)} titulo="Actividad" volverElFocoA={botonActividad}>
        {verActividad && <ListaDeActividad />}
      </Drawer>
    </>,
    <Boton onClick={(e) => { botonActividad.current = e.currentTarget; setVerActividad(true); }} className="inline-flex items-center gap-1.5"><History className="size-4" aria-hidden /> Actividad</Boton>,
  );
}

/** Quién cambió qué, del más nuevo al más viejo. Se lee al abrir. */
function ListaDeActividad() {
  const [filas, setFilas] = useState<Actividad[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    void createAdminSupabaseClient().rpc("fn_roles_acceso_actividad", { p_limite: 80 }).then(({ data, error: e }) => {
      if (!vivo) return;
      if (e) setError(mensajeDeError(e, "leer la actividad")); else setFilas(normalizarActividad(data));
    });
    return () => { vivo = false; };
  }, []);
  if (error) return <BannerAviso enLinea variante="alerta" role="alert">{error}</BannerAviso>;
  if (!filas) return <Cargando />;
  if (filas.length === 0) return <EstadoVacio icono={History}>Todavía nadie cambió un rol.</EstadoVacio>;
  return (
    <ol className="divide-y divide-sand">
      {filas.map((f) => (
        <li key={f.clave} className="py-3">
          <p className="text-sm text-tinta"><strong className="font-medium">{f.quien}</strong> {f.frase}.</p>
          <p className="mt-0.5 text-xs text-taupe">{isoADiaMesAnio(fechaLima(f.cuando))}, {horaLimaLegible(f.cuando)}</p>
        </li>
      ))}
    </ol>
  );
}
