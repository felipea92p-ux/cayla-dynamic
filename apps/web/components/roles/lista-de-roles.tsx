"use client";

// Los roles, uno debajo del otro: cuánto ve cada uno, cuánta gente lo tiene y si algo no cuadra. En el teléfono es un
// desplegable: con la lista entera arriba, el rol que se eligió quedaba a una pantalla de distancia del dedo.

import { useState } from "react";
import { ChevronDown, Lock, Plus } from "lucide-react";
import { esNivelRecortable, esNivelSinRecorte, modulosQueSeMueven, type ClaveModulo, type RolAcceso } from "@cayla-dynamic/shared";
import { Boton } from "@/components/ui/boton";
import { CampoSelect } from "@/components/ui/campo";
import { cx } from "@/components/ui/cx";
import { Insignia } from "@/components/ui/insignia";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { modulosEnPalabras, personas } from "@/lib/admin/roles";

/** Cuántos de los módulos que se pueden mover tiene encendidos. */
function cuantoVe(rol: RolAcceso, sinRenglon: readonly ClaveModulo[]): { n: number; de: number } {
  const mueve = modulosQueSeMueven(rol.nivel).filter((m) => !sinRenglon.includes(m.clave));
  return { n: mueve.filter((m) => rol.modulos.includes(m.clave)).length, de: mueve.length };
}

export function ListaDeRoles({ roles, elegidoId, sinRenglon, genteDe, sinGuardar, alElegir, alCrear }: {
  roles: readonly RolAcceso[];
  elegidoId: string;
  /** Módulos que hoy no salen en el menú: no se cuentan, igual que no se ofrecen. */
  sinRenglon: readonly ClaveModulo[];
  /** Cuántas personas tienen ese rol, o `null` si no se pudo leer. */
  genteDe: (rolId: string) => number | null;
  sinGuardar: (rolId: string) => boolean;
  alElegir: (rolId: string) => void;
  /** Sin esto, quien mira no puede crear roles. */
  alCrear?: () => void;
}) {
  const vigentes = roles.filter((r) => !r.archivado);
  const archivados = roles.filter((r) => r.archivado);
  const [verArchivados, setVerArchivados] = useState(() => archivados.some((r) => r.id === elegidoId));

  return (
    <>
      <div className="flex items-end gap-2 lg:hidden">
        <div className="min-w-0 flex-1">
          <CampoSelect etiqueta="Rol" value={elegidoId} onChange={(e) => alElegir(e.target.value)}>
            {vigentes.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
            {archivados.length > 0 && (
              <optgroup label="Archivados">{archivados.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</optgroup>
            )}
          </CampoSelect>
        </div>
        {alCrear && <Boton onClick={alCrear}>Nuevo rol</Boton>}
      </div>

      <TarjetaInfo como="aside" aria-label="Roles" className="hidden p-2 sm:p-2 lg:sticky lg:top-20 lg:block">
        <ul className="flex flex-col gap-0.5">
          {vigentes.map((r) => <li key={r.id}><FilaDeRol {...{ rol: r, elegido: r.id === elegidoId, gente: genteDe(r.id), pendiente: sinGuardar(r.id), sinRenglon, alElegir }} /></li>)}
        </ul>
        {alCrear && (
          <Boton onClick={alCrear} className="mt-2 flex w-full items-center justify-center gap-1.5">
            <Plus className="size-4" aria-hidden /> Nuevo rol
          </Boton>
        )}
        {archivados.length > 0 && (
          <div className="mt-2">
            <Boton variante="enlace" aria-expanded={verArchivados} onClick={() => setVerArchivados((v) => !v)} className="inline-flex items-center gap-1 px-2 py-1 text-xs text-taupe">
              Archivados ({archivados.length}) <ChevronDown className={cx("size-3.5 transition-transform", verArchivados && "rotate-180")} aria-hidden />
            </Boton>
            {verArchivados && (
              <ul className="flex flex-col gap-0.5">
                {archivados.map((r) => <li key={r.id}><FilaDeRol {...{ rol: r, elegido: r.id === elegidoId, gente: null, pendiente: false, sinRenglon, alElegir }} /></li>)}
              </ul>
            )}
          </div>
        )}
      </TarjetaInfo>
    </>
  );
}

function FilaDeRol({ rol, elegido, gente, pendiente, sinRenglon, alElegir }: {
  rol: RolAcceso; elegido: boolean; gente: number | null; pendiente: boolean; sinRenglon: readonly ClaveModulo[]; alElegir: (id: string) => void;
}) {
  const recortable = esNivelRecortable(rol.nivel);
  const { n, de } = cuantoVe(rol, sinRenglon);
  return (
    <button
      type="button"
      aria-current={elegido ? "true" : undefined}
      onClick={() => alElegir(rol.id)}
      className={cx("rol-fila flex w-full flex-col gap-1.5 rounded-control border-l-2 px-3 py-2.5 text-left transition-colors duration-150",
        elegido ? "border-rojo bg-sand/50" : "border-transparent hover:bg-sand/30")}
    >
      <span className="flex items-center gap-1.5">
        {!recortable && <Lock className="size-3.5 shrink-0 text-taupe" aria-label="No se recorta" />}
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-tinta">{rol.nombre}</span>
        {pendiente ? <Insignia tamano="sm" variante="advertencia">Sin guardar</Insignia>
          : rol.archivado ? <Insignia tamano="sm" atenuada punto={false}>Archivado</Insignia>
          : recortable && n === 0 ? <Insignia tamano="sm" variante="advertencia">Sin módulos</Insignia>
          : gente === 0 && !rol.esSistema ? <Insignia tamano="sm" atenuada punto={false}>Sin uso</Insignia>
          : null}
      </span>
      {recortable && (
        <span aria-hidden className="block h-1 w-full overflow-hidden rounded-pildora bg-sand">
          <span className="block h-full rounded-pildora bg-tinta/70 transition-[width] duration-300" style={{ width: `${de === 0 ? 0 : (n / de) * 100}%` }} />
        </span>
      )}
      <span className="flex justify-between gap-3 text-xs tabular-nums text-taupe">
        <span>{!recortable ? (esNivelSinRecorte(rol.nivel) ? "Ve todo" : "Sin panel") : modulosEnPalabras(n)}</span>
        {gente !== null && <span>{personas(gente)}</span>}
      </span>
    </button>
  );
}
