"use client";

// ============================================================================
// La columna izquierda de Correcciones: a quién atender y a quién buscar
// ============================================================================
// «Pendientes» es la cola de lib/admin/cola-correcciones.ts: una línea por persona y día con su problema escrito. «Equipo» es la
// lista completa, para corregir a quien no está en la cola. Hasta el 2026-12-29 eran cuatro pastillas arriba, un panel a la
// derecha y una lista alfabética con un número: había que cruzar las tres para saber a quién abrir.
//
// Mientras no llegan los datos dice «Cargando», nunca «Nada pendiente»: un vacío por espera se lee igual que uno de verdad.
// ============================================================================
import type { ComponentType } from "react";
import { Clock, CloudOff, Info, PanelLeftClose, Search, TriangleAlert } from "lucide-react";
import { hoyLima } from "@cayla-dynamic/shared";
import { Cargando } from "@/components/cargando";
import { Boton } from "@/components/ui/boton";
import { BotonIcono } from "@/components/ui/boton-icono";
import { cx } from "@/components/ui/cx";
import { Insignia } from "@/components/ui/insignia";
import { Pestanas } from "@/components/ui/pestanas";
import { Rotulo } from "@/components/ui/rotulo";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import type { ClasePendiente, Pendiente } from "@/lib/admin/cola-correcciones";
import { Iniciales } from "./iniciales";

export type PestanaCola = "pendientes" | "equipo";
export interface PersonaDeLista { id: string; nombre: string; sede: string; pendientes: number }

const SENAL: Record<ClasePendiente, { icono: ComponentType<{ size?: number; strokeWidth?: number; className?: string; "aria-hidden"?: boolean }>; color: string }> = {
  sin_registrar: { icono: CloudOff, color: "text-rojo-profundo" },
  desordenado: { icono: TriangleAlert, color: "text-ambar" },
  por_confirmar: { icono: Clock, color: "text-pizarra" },
  aviso: { icono: Info, color: "text-taupe" },
};

/** «Hoy» o «lun 28 dic»: una FECHA (no un instante), por eso se formatea en UTC para que la zona no la corra un día. */
export function diaCorto(iso: string): string {
  if (iso === hoyLima()) return "Hoy";
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, m - 1, d))).replace(/[.,]/g, "");
}

const RENGLON = "flex w-full gap-3 rounded-control px-2.5 py-2.5 text-left transition-colors duration-150";
const elegido = (si: boolean) => (si ? "bg-sand/60 ring-1 ring-inset ring-taupe/40" : "hover:bg-sand/30");

export function Cola({
  cargando,
  fallo,
  deUnaSede,
  pestana,
  alCambiarPestana,
  pendientes,
  avisos,
  equipo,
  busqueda,
  alBuscar,
  claveAbierta,
  personaAbierta,
  alAbrirDia,
  alAbrirPersona,
  alOcultar,
  sinRegistrar,
  alRegistrarTodas,
  puedeHaberMas,
}: {
  cargando: boolean;
  /** Qué lista no llegó: un vacío por error no es «nada». */
  fallo: { pendientes: boolean; equipo: boolean };
  /** Hay un filtro de sede puesto. */
  deUnaSede: boolean;
  pestana: PestanaCola;
  alCambiarPestana: (p: PestanaCola) => void;
  pendientes: Pendiente[];
  avisos: Pendiente[];
  equipo: PersonaDeLista[];
  busqueda: string;
  alBuscar: (texto: string) => void;
  claveAbierta: string;
  personaAbierta: string;
  alAbrirDia: (p: Pendiente) => void;
  alAbrirPersona: (id: string) => void;
  alOcultar: () => void;
  /** Cuántas marcas apartó el terminal en total; con más de una se ofrecen todas juntas. */
  sinRegistrar: number;
  alRegistrarTodas: () => void;
  /** La base devolvió el tope de días: puede haber más atrás. */
  puedeHaberMas: boolean;
}) {
  const renglon = (p: Pendiente) => {
    const s = SENAL[p.clase];
    const abierto = p.clave === claveAbierta;
    return (
      <li key={p.clave}>
        <button type="button" aria-current={abierto ? "true" : undefined} onClick={() => alAbrirDia(p)} className={cx(RENGLON, "items-start", elegido(abierto))}>
          <Iniciales nombre={p.nombre} />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-medium text-tinta">{p.nombre}</span>
              <span className="shrink-0 text-xs text-taupe">{diaCorto(p.fecha)}</span>
            </span>
            <span className="block truncate text-xs text-taupe">{p.sede}</span>
            <span className={cx("mt-1 flex items-center gap-1.5 text-xs font-medium", s.color)}>
              <s.icono size={13} strokeWidth={1.8} className="shrink-0" aria-hidden />
              {p.texto}
            </span>
          </span>
        </button>
      </li>
    );
  };

  const vacioPendientes = busqueda.trim() ? (
    <div className="flex flex-col items-center gap-3 px-3 py-8 text-center text-sm text-taupe">
      <p>Nadie con ese nombre tiene marcajes por corregir.</p>
      <Boton tamano="sm" className="min-h-11 md:min-h-0" onClick={() => alCambiarPestana("equipo")}>Buscar en todo el equipo</Boton>
    </div>
  ) : (
    <p className={cx("px-3 py-8 text-center text-sm", fallo.pendientes ? "text-rojo-profundo" : "text-verde")}>
      {fallo.pendientes ? "No se pudieron traer los pendientes." : deUnaSede ? "Nada por corregir en esta sede." : "Nada por corregir."}
    </p>
  );

  return (
    <TarjetaInfo como="section" aria-label="Pendientes y equipo" className="flex min-h-0 flex-1 flex-col overflow-hidden p-0 sm:p-0">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-sand px-2 pt-1.5">
        <Pestanas<PestanaCola>
          enBarra
          etiqueta="Pendientes o todo el equipo"
          activa={pestana}
          alElegir={alCambiarPestana}
          pestanas={[
            { clave: "pendientes", texto: "Pendientes", aviso: cargando ? undefined : pendientes.length },
            { clave: "equipo", texto: "Equipo" },
          ]}
        />
        <span className="hidden md:block">
          <BotonIcono etiqueta="Ocultar la lista y darle todo el ancho al día" icono={<PanelLeftClose strokeWidth={1.8} aria-hidden />} onClick={alOcultar} />
        </span>
      </div>
      <div className="shrink-0 p-3">
        <label className="relative block">
          <span className="sr-only">Buscar por nombre</span>
          <Search size={14} strokeWidth={1.8} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-taupe" aria-hidden />
          <input
            type="search"
            placeholder="Buscar por nombre"
            value={busqueda}
            onChange={(e) => alBuscar(e.target.value)}
            className="min-h-11 w-full rounded-control border border-borde-control bg-hueso py-1.5 pl-9 pr-3 text-base text-tinta placeholder:text-taupe focus-visible:outline-offset-0 md:min-h-0 md:text-sm"
          />
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {cargando ? (
          <Cargando compacto />
        ) : pestana === "pendientes" ? (
          <>
            {sinRegistrar > 1 && !busqueda.trim() && (
              <Boton tamano="sm" className="mb-2 min-h-11 w-full md:min-h-0" onClick={alRegistrarTodas}>
                Registrar todas ({sinRegistrar})
              </Boton>
            )}
            {pendientes.length === 0 ? vacioPendientes : <ul className="flex flex-col gap-0.5">{pendientes.map(renglon)}</ul>}
            {avisos.length > 0 && (
              <>
                <Rotulo className="px-2.5 pb-1 pt-4">Sin nada que corregir aquí</Rotulo>
                <ul className="flex flex-col gap-0.5">{avisos.map(renglon)}</ul>
              </>
            )}
            {puedeHaberMas && (
              <p className="px-2.5 pt-3 text-xs text-taupe">Son los días más recientes. Al resolver estos aparecen los anteriores.</p>
            )}
          </>
        ) : equipo.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-taupe">{fallo.equipo ? "No se pudo traer la lista del equipo." : "Nadie coincide con esta búsqueda."}</p>
        ) : (
          <>
            <Rotulo className="px-2.5 pb-1">{equipo.length} {equipo.length === 1 ? "persona" : "personas"}</Rotulo>
            <ul className="flex flex-col gap-0.5">
              {equipo.map((p) => {
                const abierta = p.id === personaAbierta;
                return (
                  <li key={p.id}>
                    <button type="button" aria-current={abierta ? "true" : undefined} onClick={() => alAbrirPersona(p.id)} className={cx(RENGLON, "items-center", elegido(abierta))}>
                      <Iniciales nombre={p.nombre} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-tinta">{p.nombre}</span>
                        <span className="block truncate text-xs text-taupe">{p.sede}</span>
                      </span>
                      {p.pendientes > 0 && (
                        <span title={`${p.pendientes} ${p.pendientes === 1 ? "día" : "días"} por corregir`}>
                          <Insignia variante="contador" tamano="sm">{p.pendientes}</Insignia>
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </TarjetaInfo>
  );
}
