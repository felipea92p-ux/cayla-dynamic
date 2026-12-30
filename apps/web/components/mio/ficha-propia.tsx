"use client";

// Las placas de «Mis datos» y «Editar datos» (Lo mío). Las dos pantallas muestran a la misma persona, así que comparten la forma: una placa por
// tema, a la izquierda lo que ella puede cambiar y a la derecha lo que corrige Desarrollo Organizacional. En el teléfono queda en ese mismo orden.
// Qué renglones lleva cada tema lo dice `lib/mi-ficha.ts`; aquí solo se dibuja.

import type { ReactNode } from "react";
import Link from "next/link";
import {
  BriefcaseBusiness, GraduationCap, HeartHandshake, IdCard, Landmark, Lock, Pencil, Phone, PiggyBank, UsersRound, type LucideIcon,
} from "lucide-react";
import { VINCULO_DERECHOHABIENTE_LABELS } from "@cayla-dynamic/shared";
import { Insignia } from "@/components/ui/insignia";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { fechaConAnio, ordenarFamiliares, TEMAS, type FamiliarPropio, type Tema, type TemaEditable } from "@/lib/mi-ficha";

const ICONOS: Record<Tema, LucideIcon> = {
  contacto: Phone,
  emergencia: HeartHandshake,
  banco: Landmark,
  familia: GraduationCap,
  identidad: IdCard,
  trabajo: BriefcaseBusiness,
  pension: PiggyBank,
  familiares: UsersRound,
};

/** Dos columnas donde caben —lo decide el ancho de esta zona, no el de la ventana— y una sola en el teléfono. */
export function RejillaDeFicha({ tuyas, deDO, ...resto }: { tuyas: ReactNode; deDO: ReactNode; "data-tour"?: string }) {
  return (
    <div className="@container" {...resto}>
      <div className="grid gap-4 @2xl:grid-cols-2 @2xl:items-start">
        <div className="grid gap-4">{tuyas}</div>
        <div className="grid gap-4">{deDO}</div>
      </div>
    </div>
  );
}

export function PlacaDeTema({ tema, accion, children }: { tema: Tema; accion?: ReactNode; children: ReactNode }) {
  return (
    <TarjetaInfo como="section" nivel={3} icono={ICONOS[tema]} titulo={TEMAS[tema].titulo} accion={accion} id={`tema-${tema}`} className="scroll-mt-20">
      {children}
    </TarjetaInfo>
  );
}

/** Lo que la persona ve pero no cambia: dice a quién pedírselo, en el mismo sitio donde otra placa tiene «Editar». */
export function LoCorrigeDO() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-taupe">
      <Lock className="size-3.5" aria-hidden strokeWidth={1.8} />
      Lo corrige DO
    </span>
  );
}

// El botón de `Boton` (secundario, sm) con forma de enlace, y 44 px de alto cuando se toca con el dedo.
export const CLASE_EDITAR =
  "inline-flex shrink-0 items-center gap-1.5 rounded-control border border-borde-control px-3 py-1 text-xs font-medium text-tinta transition-colors duration-150 hover:bg-sand/50 active:scale-[0.98] pointer-coarse:min-h-11";

export function EnlaceEditarTema({ tema }: { tema: TemaEditable }) {
  return (
    <Link href={`/mio/editar?tema=${tema}`} aria-label={`Editar ${TEMAS[tema].titulo.toLowerCase()}`} className={CLASE_EDITAR}>
      <Pencil className="size-3" aria-hidden />
      Editar
    </Link>
  );
}

/** Sus familiares registrados. `null` = no se pudieron leer, que no es lo mismo que no tener ninguno. */
export function PlacaDeFamiliares({ familiares }: { familiares: readonly FamiliarPropio[] | null }) {
  return (
    <PlacaDeTema tema="familiares" accion={<LoCorrigeDO />}>
      {familiares === null ? (
        <p className="text-sm text-taupe">No se pudieron cargar. Vuelve a intentar en un momento.</p>
      ) : familiares.length === 0 ? (
        <p className="text-sm text-taupe">Ninguno registrado en Vida Ley ni en EsSalud.</p>
      ) : (
        <ul className="text-sm">
          {ordenarFamiliares(familiares).map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-sand py-2.5 first:border-t-0 last:pb-0">
              <div className="min-w-0">
                <p className="font-medium text-tinta">{f.nombres} {f.apellidos}</p>
                <p className="text-xs text-taupe">
                  {(VINCULO_DERECHOHABIENTE_LABELS as Record<string, string>)[f.vinculo] ?? f.vinculo}
                  {f.documento && `, documento ${f.documento}`}
                  {f.fechaNacimiento && `, nacimiento el ${fechaConAnio(f.fechaNacimiento)}`}
                </p>
              </div>
              <span className="flex flex-wrap gap-1.5">
                {f.vigenteHasta ? (
                  <Insignia tamano="sm" atenuada punto={false}>Cerrado el {fechaConAnio(f.vigenteHasta)}</Insignia>
                ) : (
                  <>
                    {f.essalud && <Insignia tamano="sm" punto={false}>EsSalud</Insignia>}
                    {f.vidaLey && <Insignia tamano="sm" punto={false}>Vida Ley</Insignia>}
                    {!f.essalud && !f.vidaLey && <span className="text-xs text-taupe">Sin seguro marcado</span>}
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </PlacaDeTema>
  );
}
