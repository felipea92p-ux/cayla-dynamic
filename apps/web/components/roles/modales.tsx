"use client";

// Las hojas de Roles: crear o duplicar, renombrar, archivar, ver quién lo tiene y dárselo a alguien.
//
// Cada una recibe `alGuardar`, que hace la llamada y devuelve `true` si quedó: la hoja se cierra solo entonces. Si falla,
// lo escrito sigue ahí y el aviso lo da la página.

import { useMemo, useState, type ReactNode } from "react";
import { MapPin, UserRound } from "lucide-react";
import { motivoParaNoAsignar, type CuentaConRol, type QuienAdministraRoles, type Rol, type RolAcceso } from "@cayla-dynamic/shared";
import { Boton } from "@/components/ui/boton";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Campo } from "@/components/ui/campo";
import { cx } from "@/components/ui/cx";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { LineaDeDatos } from "@/components/ui/linea-de-datos";
import { Modal } from "@/components/ui/modal";
import { consecuenciaDeNivel, inicialesDeNombre, NIVEL_EN_PALABRAS, nombreDeCopia, personas } from "@/lib/admin/roles";
import { sinTildes } from "@/lib/sin-tildes";

type Guardar<T extends unknown[]> = (...datos: T) => Promise<boolean>;

function Pie({ children }: { children: ReactNode }) {
  return <div className="mt-5 flex flex-wrap justify-end gap-2">{children}</div>;
}

function useGuardando(): [boolean, (f: () => Promise<void>) => void] {
  const [guardando, setGuardando] = useState(false);
  return [guardando, (f) => { setGuardando(true); void f().finally(() => setGuardando(false)); }];
}

export function ModalNuevoRol({ copiaDe, niveles, nombres, onCerrar, alGuardar }: {
  /** Duplicar: de qué rol. Sin él, se parte de cero. */
  copiaDe: RolAcceso | null;
  niveles: readonly Rol[];
  nombres: readonly string[];
  onCerrar: () => void;
  alGuardar: Guardar<[nombre: string, descripcion: string, nivel: Rol]>;
}) {
  const [nombre, setNombre] = useState(copiaDe ? nombreDeCopia(copiaDe.nombre, nombres) : "");
  const [descripcion, setDescripcion] = useState(copiaDe?.descripcion ?? "");
  const [nivel, setNivel] = useState<Rol>(copiaDe && niveles.includes(copiaDe.nivel) ? copiaDe.nivel : niveles[0]);
  const [guardando, guardar] = useGuardando();
  const repetido = nombres.some((n) => n.trim().toLowerCase() === nombre.trim().toLowerCase());
  const listo = nombre.trim().length >= 2 && !repetido;

  return (
    <Modal abierto onCerrar={onCerrar} bloqueado={guardando} titulo={copiaDe ? `Duplicar «${copiaDe.nombre}»` : "Nuevo rol"}>
      <form onSubmit={(e) => { e.preventDefault(); if (listo) guardar(async () => { if (await alGuardar(nombre, descripcion, nivel)) onCerrar(); }); }}>
        <div className="flex flex-col gap-4">
          <Campo etiqueta="Nombre" value={nombre} maxLength={40} autoFocus onChange={(e) => setNombre(e.target.value)} placeholder="Contador"
            error={repetido ? "Ya hay un rol con ese nombre" : undefined} />
          <Campo etiqueta="Para qué es (opcional)" value={descripcion} maxLength={160} onChange={(e) => setDescripcion(e.target.value)} placeholder="Solo el pago del equipo" />
          <fieldset>
            <legend className="mb-1.5 text-sm text-taupe">Hasta dónde llega</legend>
            <div className="flex flex-col gap-2">
              {niveles.map((n) => (
                <label key={n} className={cx("flex cursor-pointer items-start gap-3 rounded-control border px-3.5 py-3 transition-colors duration-150",
                  nivel === n ? "border-tinta bg-sand/30" : "border-sand hover:border-taupe")}>
                  <input type="radio" name="nivel" className="mt-1 accent-tinta" checked={nivel === n} onChange={() => setNivel(n)} />
                  <span>
                    <span className="block text-sm font-medium text-tinta">{NIVEL_EN_PALABRAS[n]?.titulo}</span>
                    <span className="block text-[13px] text-taupe">{NIVEL_EN_PALABRAS[n]?.detalle}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="text-[13px] text-taupe">
            {copiaDe ? "Nace con los mismos módulos encendidos." : "Nace con todo apagado: después enciendes lo que le toca."} El nivel no se cambia después.
          </p>
        </div>
        <Pie>
          <Boton onClick={onCerrar} disabled={guardando}>Cancelar</Boton>
          <Boton type="submit" variante="primario" cargando={guardando} disabled={!listo}>{copiaDe ? "Duplicar" : "Crear rol"}</Boton>
        </Pie>
      </form>
    </Modal>
  );
}

export function ModalRenombrarRol({ rol, nombres, onCerrar, alGuardar }: {
  rol: RolAcceso; nombres: readonly string[]; onCerrar: () => void; alGuardar: Guardar<[nombre: string, descripcion: string]>;
}) {
  const [nombre, setNombre] = useState(rol.nombre);
  const [descripcion, setDescripcion] = useState(rol.descripcion ?? "");
  const [guardando, guardar] = useGuardando();
  const repetido = nombres.some((n) => n !== rol.nombre && n.trim().toLowerCase() === nombre.trim().toLowerCase());
  const listo = nombre.trim().length >= 2 && !repetido && (nombre.trim() !== rol.nombre || descripcion.trim() !== (rol.descripcion ?? ""));
  return (
    <Modal abierto onCerrar={onCerrar} bloqueado={guardando} titulo="Cambiar nombre">
      <form onSubmit={(e) => { e.preventDefault(); if (listo) guardar(async () => { if (await alGuardar(nombre, descripcion)) onCerrar(); }); }}>
        <div className="flex flex-col gap-4">
          <Campo etiqueta="Nombre" value={nombre} maxLength={40} autoFocus onChange={(e) => setNombre(e.target.value)} error={repetido ? "Ya hay un rol con ese nombre" : undefined} />
          <Campo etiqueta="Para qué es (opcional)" value={descripcion} maxLength={160} onChange={(e) => setDescripcion(e.target.value)} />
        </div>
        <Pie>
          <Boton onClick={onCerrar} disabled={guardando}>Cancelar</Boton>
          <Boton type="submit" variante="primario" cargando={guardando} disabled={!listo}>Guardar</Boton>
        </Pie>
      </form>
    </Modal>
  );
}

export function ModalArchivarRol({ rol, onCerrar, alGuardar }: { rol: RolAcceso; onCerrar: () => void; alGuardar: Guardar<[]> }) {
  const [guardando, guardar] = useGuardando();
  return (
    <Modal abierto onCerrar={onCerrar} bloqueado={guardando} ancho="sm" titulo={`Archivar «${rol.nombre}»`}>
      <p className="text-sm text-taupe">Deja de ofrecerse. No se borra: queda en «Archivados» y puedes restaurarlo con sus mismos módulos.</p>
      <Pie>
        <Boton onClick={onCerrar} disabled={guardando}>Cancelar</Boton>
        <Boton variante="primario" cargando={guardando} onClick={() => guardar(async () => { if (await alGuardar()) onCerrar(); })}>Archivar</Boton>
      </Pie>
    </Modal>
  );
}

/** Las iniciales en un círculo. Muda para el lector de pantalla: el nombre va siempre al lado. */
export function Iniciales({ nombre, className }: { nombre: string; className?: string }) {
  return (
    <span aria-hidden className={cx("grid size-8 shrink-0 place-items-center rounded-pildora bg-sand text-[11px] font-medium text-tinta", className)}>
      {inicialesDeNombre(nombre)}
    </span>
  );
}

function ListaDePersonas({ cuentas, vacio, children }: { cuentas: readonly CuentaConRol[]; vacio: string; children: (c: CuentaConRol) => ReactNode }) {
  const [busca, setBusca] = useState("");
  const q = sinTildes(busca.trim());
  const filtradas = q ? cuentas.filter((c) => sinTildes(`${c.nombre} ${c.sede ?? ""}`).includes(q)) : cuentas;
  return (
    <>
      {cuentas.length > 7 && <Campo aria-label="Buscar a alguien" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nombre o sede" />}
      {filtradas.length === 0
        ? <EstadoVacio className="mt-3" icono={UserRound}>{q ? `Nadie coincide con «${busca.trim()}».` : vacio}</EstadoVacio>
        : <ul className="mt-2 max-h-[50vh] divide-y divide-sand overflow-y-auto">{filtradas.map((c) => <li key={c.personaId}>{children(c)}</li>)}</ul>}
    </>
  );
}

export function ModalPersonasDelRol({ rol, cuentas, onCerrar }: { rol: RolAcceso; cuentas: readonly CuentaConRol[]; onCerrar: () => void }) {
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`${rol.nombre}: ${personas(cuentas.length)}`}>
      <ListaDePersonas cuentas={cuentas} vacio="Nadie tiene este rol todavía.">
        {(c) => (
          <div className="flex items-center gap-3 px-1 py-2.5">
            <Iniciales nombre={c.nombre} />
            <span className="min-w-0">
              <span className="block truncate text-sm text-tinta">{c.nombre}</span>
              <LineaDeDatos datos={[{ icono: MapPin, rotulo: "Sede", valor: c.sede ?? "" }, !c.conCuenta && { icono: UserRound, rotulo: "Cuenta", valor: "Sin cuenta todavía" }]} />
            </span>
          </div>
        )}
      </ListaDePersonas>
    </Modal>
  );
}

export function ModalAsignarRol({ rol, cuentas, roles, yo, onCerrar, alGuardar }: {
  rol: RolAcceso; cuentas: readonly CuentaConRol[]; roles: readonly RolAcceso[]; yo: QuienAdministraRoles;
  onCerrar: () => void; alGuardar: Guardar<[cuenta: CuentaConRol]>;
}) {
  const [elegida, setElegida] = useState<CuentaConRol | null>(null);
  const [guardando, guardar] = useGuardando();
  const nombreDelRol = useMemo(() => new Map(roles.map((r) => [r.id, r.nombre])), [roles]);
  // Quienes ya lo tienen no salen: la lista es de a quién dárselo.
  const candidatas = cuentas.filter((c) => c.rolId !== rol.id);
  const consecuencia = elegida ? consecuenciaDeNivel(elegida.nombre, elegida.nivel, rol.nivel) : null;

  return (
    <Modal abierto onCerrar={onCerrar} bloqueado={guardando} titulo={`Dar el rol «${rol.nombre}»`}>
      {elegida ? (
        <>
          <div className="flex items-center gap-3">
            <Iniciales nombre={elegida.nombre} />
            <span>
              <span className="block text-sm font-medium text-tinta">{elegida.nombre}</span>
              <span className="block text-[13px] text-taupe">De «{nombreDelRol.get(elegida.rolId) ?? "—"}» a «{rol.nombre}»</span>
            </span>
          </div>
          {consecuencia && <BannerAviso className="mt-4" enLinea variante="advertencia">{consecuencia}</BannerAviso>}
          <p className="mt-4 text-[13px] text-taupe">Lo verá al volver a su pantalla. Queda anotado a tu nombre.</p>
          <Pie>
            <Boton onClick={() => setElegida(null)} disabled={guardando}>Elegir a otra persona</Boton>
            <Boton variante="primario" cargando={guardando} onClick={() => guardar(async () => { if (await alGuardar(elegida)) onCerrar(); })}>Dar este rol</Boton>
          </Pie>
        </>
      ) : (
        <ListaDePersonas cuentas={candidatas} vacio="Todas las personas activas ya tienen este rol.">
          {(c) => {
            const motivo = motivoParaNoAsignar(rol, c, yo);
            return (
              <button type="button" disabled={motivo !== null} onClick={() => setElegida(c)}
                className="flex w-full items-center gap-3 rounded-control px-1 py-2.5 text-left transition-colors duration-150 enabled:hover:bg-sand/30 disabled:cursor-not-allowed">
                <Iniciales nombre={c.nombre} className={motivo ? "opacity-60" : undefined} />
                <span className="min-w-0 flex-1">
                  <span className={cx("block truncate text-sm", motivo ? "text-taupe" : "text-tinta")}>{c.nombre}</span>
                  <LineaDeDatos datos={[{ icono: MapPin, rotulo: "Sede", valor: c.sede ?? "" }, { icono: UserRound, rotulo: "Rol", valor: nombreDelRol.get(c.rolId) ?? "" }]} />
                </span>
                {motivo && <span className="max-w-36 shrink-0 text-right text-xs text-taupe">{motivo}</span>}
              </button>
            );
          }}
        </ListaDePersonas>
      )}
    </Modal>
  );
}
