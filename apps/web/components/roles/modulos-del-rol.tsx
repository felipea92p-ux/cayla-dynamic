"use client";

// Los módulos de un rol: las áreas del menú, que se abren al tocarlas, con un interruptor por módulo; y al lado, el menú
// tal como lo verá esa gente. Los cambios quedan marcados hasta que se guardan.
//
// Qué se puede mover lo dice `controlDe` (packages/shared): aquí no se decide ningún permiso.

import { createElement, useState } from "react";
import { ChevronDown, House, Lock, UserRound, type LucideIcon } from "lucide-react";
import {
  controlDe, modulosPorGrupo,
  type ClaveModulo, type GrupoModulo, type Modulo, type QuienAdministraRoles, type RolAcceso,
} from "@cayla-dynamic/shared";
import { GRUPOS } from "@/app/(admin)/admin/nav-items";
import { Boton } from "@/components/ui/boton";
import { cx } from "@/components/ui/cx";
import { Interruptor } from "@/components/ui/interruptor";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";

const DE_QUE_VA: Record<GrupoModulo, string> = {
  General: "Lo primero que se mira en el día",
  Asistencia: "Quién vino, a qué hora y cuándo le toca",
  Personas: "La gente: sus datos, sus papeles y su desarrollo",
  Pago: "Lo que se paga y lo que cuesta",
  Publicaciones: "Lo que todo el equipo tiene que poder leer",
  Reportes: "Para imprimir o llevarse en un archivo",
  Empresa: "Los papeles de CAYLA",
  Configuración: "Cómo funciona el sistema",
};
// Los íconos son los del menú: el mismo dibujo en los dos sitios.
const ICONO_DE_GRUPO = new Map<string, LucideIcon>(GRUPOS.map((g) => [g.label ?? "General", g.Icon ?? House]));
const ICONO_DE_MODULO = new Map<string, LucideIcon>(GRUPOS.flatMap((g) => g.items.map((i) => [i.modulo ?? i.href, i.Icon] as const)));

export function ModulosDelRol({ rol, borrador, prende, apaga, yo, sinRenglon, alCambiar }: {
  rol: RolAcceso;
  borrador: readonly string[];
  prende: readonly ClaveModulo[];
  apaga: readonly ClaveModulo[];
  yo: QuienAdministraRoles;
  /** Módulos que hoy no salen en el menú de nadie (Apariencia, con el vidrio encendido): no se ofrecen. */
  sinRenglon: readonly ClaveModulo[];
  alCambiar: (modulos: string[]) => void;
}) {
  const areas = modulosPorGrupo().map((g) => ({ ...g, modulos: g.modulos.filter((m) => !sinRenglon.includes(m.clave)) }));
  const [abiertas, setAbiertas] = useState<ReadonlySet<string>>(() => new Set(["Asistencia"]));
  const alternar = (grupo: string) => setAbiertas((a) => { const n = new Set(a); if (!n.delete(grupo)) n.add(grupo); return n; });
  const poner = (claves: readonly string[], encender: boolean) =>
    alCambiar(encender ? [...new Set([...borrador, ...claves])] : borrador.filter((c) => !claves.includes(c)));

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_15.5rem] xl:items-start">
      <div className="flex flex-col gap-2">
        {areas.map(({ grupo, modulos }) => (
          <Area key={grupo} {...{ grupo, modulos, rol, borrador, prende, apaga, yo }} abierta={abiertas.has(grupo)} alAlternar={() => alternar(grupo)} alPoner={poner} />
        ))}
      </div>
      <MenuDelRol {...{ areas, borrador, prende, apaga }} />
    </div>
  );
}

function Area({ grupo, modulos, rol, borrador, prende, apaga, yo, abierta, alAlternar, alPoner }: {
  grupo: GrupoModulo; modulos: Modulo[]; rol: RolAcceso; borrador: readonly string[];
  prende: readonly ClaveModulo[]; apaga: readonly ClaveModulo[]; yo: QuienAdministraRoles;
  abierta: boolean; alAlternar: () => void; alPoner: (claves: readonly string[], encender: boolean) => void;
}) {
  const encendidos = modulos.filter((m) => borrador.includes(m.clave)).length;
  const cambios = modulos.filter((m) => prende.includes(m.clave) || apaga.includes(m.clave)).length;
  const conControl = modulos.map((m) => ({ m, control: controlDe(rol, m, yo, borrador.includes(m.clave)) }));
  const movibles = conControl.filter((x) => x.control.tipo === "interruptor").map((x) => x.m.clave);
  const todos = movibles.length > 0 && movibles.every((c) => borrador.includes(c));

  return (
    <section aria-label={grupo} className="overflow-hidden rounded-control border border-sand bg-crema/40">
      <button type="button" aria-expanded={abierta} onClick={alAlternar} className="rol-area flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors duration-150 hover:bg-sand/30">
        <span aria-hidden className={cx("grid size-9 shrink-0 place-items-center rounded-control border transition-colors duration-150",
          encendidos > 0 ? "border-tinta/80 text-tinta" : "border-sand text-taupe")}>
          {createElement(ICONO_DE_GRUPO.get(grupo) ?? House, { className: "size-[18px]", strokeWidth: 1.7 })}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-serif text-lg leading-tight text-tinta">{grupo}</span>
          <span className="block text-[13px] leading-snug text-taupe">{DE_QUE_VA[grupo]}</span>
        </span>
        {cambios > 0 && <span className="shrink-0 text-xs font-medium text-ambar">{cambios === 1 ? "1 cambio" : `${cambios} cambios`}</span>}
        <span className={cx("shrink-0 text-sm font-medium tabular-nums", encendidos > 0 ? "text-tinta" : "text-taupe")}>{encendidos} de {modulos.length}</span>
        <ChevronDown aria-hidden className={cx("size-4 shrink-0 text-taupe transition-transform duration-200", abierta && "rotate-180")} />
      </button>

      {abierta && (
        <div className="border-t border-sand bg-papel">
          <ul className="divide-y divide-sand">
            {conControl.map(({ m, control }) => {
              const encendido = borrador.includes(m.clave);
              const icono = createElement(ICONO_DE_MODULO.get(m.clave) ?? House, {
                "aria-hidden": true, className: cx("size-4 shrink-0", encendido ? "text-tinta" : "text-taupe"), strokeWidth: 1.7,
              });
              return (
                <li key={m.clave}>
                  {control.tipo === "interruptor" ? (
                    // El nombre y lo que incluye van por separado para el lector de pantalla: «Horarios, interruptor, encendido».
                    <Interruptor activo={encendido} alCambiar={(v) => alPoner([m.clave], v)} aria-labelledby={`mod-${m.clave}`} aria-describedby={`mod-${m.clave}-d`}
                      className={cx("rounded-none px-4 py-2.5", prende.includes(m.clave) ? "bg-verde/10" : apaga.includes(m.clave) ? "bg-rojo/[0.06]" : "hover:bg-sand/20")}>
                      {icono}
                      <span className="min-w-0 flex-1">
                        <span id={`mod-${m.clave}`} className="font-medium">{m.nombre}</span>
                        <span id={`mod-${m.clave}-d`}>
                          {prende.includes(m.clave) && <Marca tono="verde">se enciende al guardar</Marca>}
                          {apaga.includes(m.clave) && <Marca tono="rojo">se apaga al guardar</Marca>}
                          <span className="block text-[13px] leading-snug text-taupe">{m.incluye}</span>
                        </span>
                      </span>
                    </Interruptor>
                  ) : (
                    <div className="flex items-center gap-3 px-4 py-2.5">
                      {icono}
                      <span className="min-w-0 flex-1">
                        <span className="text-sm font-medium text-tinta">{m.nombre}</span>
                        <span className="block text-[13px] leading-snug text-taupe">{control.corto ? control.motivo : m.incluye}</span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs text-taupe">
                        <Lock className="size-3.5" aria-hidden /> {control.corto || (encendido ? "Encendido" : "Apagado")}
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {movibles.length > 1 && (
            <div className="flex justify-end border-t border-sand px-4 py-2">
              <Boton variante="enlace" className="text-xs text-taupe" onClick={() => alPoner(movibles, !todos)}>
                {todos ? `Apagar todo ${grupo}` : `Encender todo ${grupo}`}
              </Boton>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function Marca({ tono, children }: { tono: "verde" | "rojo"; children: string }) {
  return <span className={cx("ml-2 text-xs font-medium", tono === "verde" ? "text-verde" : "text-rojo-profundo")}>{children}</span>;
}

/** El menú como lo verá quien tenga este rol: lo que entra al guardar, resaltado; lo que sale, tachado. */
function MenuDelRol({ areas, borrador, prende, apaga }: {
  areas: { grupo: GrupoModulo; modulos: Modulo[] }[]; borrador: readonly string[]; prende: readonly ClaveModulo[]; apaga: readonly ClaveModulo[];
}) {
  const grupos = areas.map((a) => ({ ...a, modulos: a.modulos.filter((m) => borrador.includes(m.clave) || apaga.includes(m.clave)) })).filter((a) => a.modulos.length > 0);
  return (
    <aside aria-label="Así verá el menú" className="xl:sticky xl:top-20">
      <p className="mb-2 text-sm text-taupe">Así verá el menú</p>
      <TarjetaInfo className="max-h-[70vh] overflow-y-auto p-2 sm:p-2">
        <ul className="flex flex-col">
          <RenglonDelMenu Icono={UserRound} nombre="Info" />
          {grupos.map(({ grupo, modulos }) => (
            <li key={grupo}>
              {grupo !== "General" && <p className="px-2 pb-1 pt-3 text-xs font-medium text-taupe">{grupo}</p>}
              <ul>
                {modulos.map((m) => (
                  <RenglonDelMenu key={m.clave} Icono={ICONO_DE_MODULO.get(m.clave) ?? House} nombre={m.nombre}
                    cambio={prende.includes(m.clave) ? "entra" : apaga.includes(m.clave) ? "sale" : undefined} />
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </TarjetaInfo>
    </aside>
  );
}

function RenglonDelMenu({ Icono, nombre, cambio }: { Icono: LucideIcon; nombre: string; cambio?: "entra" | "sale" }) {
  return (
    <li className={cx("flex items-center gap-2 rounded-control px-2 py-1 text-[13px]",
      cambio === "entra" ? "bg-verde/15 font-medium text-tinta" : cambio === "sale" ? "text-taupe line-through" : "text-tinta")}>
      <Icono className="size-3.5 shrink-0" strokeWidth={1.8} aria-hidden />
      <span className="truncate">{nombre}</span>
      {cambio && <span className="sr-only">{cambio === "entra" ? "(entra al guardar)" : "(sale al guardar)"}</span>}
    </li>
  );
}
