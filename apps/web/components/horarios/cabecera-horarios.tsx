"use client";

// La cabecera de «Horarios»: el título, sus tres pestañas y, en Semana, el interruptor «Esta semana | Siempre» (ADR 0010, punto 19).
//
// Una sola fila de pestañas en todo el módulo. Lo que antes era otra fila dentro de Turnos (Integrada y Semana) va hoy
// una cosa debajo de la otra, y lo que filtra o cambia de semana son controles, no pestañas: van en `controles`.
//
// En el teléfono las pestañas caben a la vez, con su ícono: una fila que se desliza dejaba «Disponibilidad» cortada e
// «Historial» fuera de la vista.

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarCheck2, CalendarDays, Clock, History, type LucideIcon } from "lucide-react";
import { CabeceraPagina } from "@/components/ui/cabecera-pagina";
import { useAvisosHorarios } from "@/lib/admin/use-avisos-horarios";
import { Conmutador } from "@/components/ui/conmutador";
import { Pestanas } from "@/components/ui/pestanas";
import { cx } from "@/components/ui/cx";
import { sobretituloDeHoy } from "@/lib/admin/sobretitulo";
import { NOMBRE_SECCION, pestanaDe, RUTA_HORARIOS, SECCIONES_HORARIOS, type SeccionHorarios } from "@/lib/admin/secciones-horarios";

const ICONO: Record<SeccionHorarios, LucideIcon> = {
  semana: CalendarDays,
  base: Clock,
  disponibilidad: CalendarCheck2,
  historial: History,
};

export function CabeceraHorarios({
  seccion,
  descripcion,
  ayuda,
  accion,
  controles,
  porResponder,
  alCambiarDeTiempo,
}: {
  seccion: SeccionHorarios;
  descripcion: string;
  ayuda?: ReactNode;
  accion?: ReactNode;
  /** Lo que cambia QUÉ se ve de esta sección (sede, semana, persona), a la derecha de las pestañas. */
  controles?: ReactNode;
  /** Lo que espera en Disponibilidad, si la sección ya lo contó; si no, lo cuenta la cabecera. */
  porResponder?: number;
  /**
   * Con esto sale «Esta semana | Siempre». Recibe lo que hay que hacer para pasar al otro lado: si hay cambios sin guardar, no lo hace y lo
   * dice. Lo pasa quien puede cambiar horarios; a quien solo mira, «Siempre» no le abre.
   */
  alCambiarDeTiempo?: (pasar: () => void) => void;
}) {
  const router = useRouter();
  const enTiempos = Boolean(alCambiarDeTiempo);
  useEffect(() => {
    if (enTiempos) router.prefetch(RUTA_HORARIOS[seccion === "base" ? "semana" : "base"]);
  }, [router, enTiempos, seccion]);
  const activa = pestanaDe(seccion);
  const propios = useAvisosHorarios(porResponder === undefined);
  // Lo que espera respuesta, a la vista desde cualquiera de las cuatro: es lo único de otra sección que no puede esperar.
  const avisos: Partial<Record<SeccionHorarios, number>> = { disponibilidad: porResponder ?? propios.total };
  return (
    <>
      <CabeceraPagina sobretitulo={sobretituloDeHoy("Asistencia")} titulo="Horarios" descripcion={descripcion} ayuda={ayuda} accion={accion} />
      {/* El alto del selector de sede, también mientras no llega: si no, la fila baja unos píxeles cuando aparece. */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 sm:min-h-[52px] print:hidden">
        {/* El interruptor va pegado a las pestañas y no con los controles, que cambian de un lado al otro: así no se mueve de debajo del ratón. */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 max-sm:w-full">
          <div className="hidden sm:block">
            <Pestanas
              etiqueta="Secciones de Horarios"
              enBarra
              activa={activa}
              pestanas={SECCIONES_HORARIOS.map((s) => ({ clave: s, texto: NOMBRE_SECCION[s], href: RUTA_HORARIOS[s], aviso: avisos[s] }))}
            />
          </div>
          <nav aria-label="Secciones de Horarios" className="grid w-full grid-cols-3 gap-0.5 rounded-superficie border border-sand p-1 sm:hidden">
            {SECCIONES_HORARIOS.map((s) => {
              const Icono = ICONO[s];
              const n = avisos[s] ?? 0;
              return (
                <Link
                  key={s}
                  href={RUTA_HORARIOS[s]}
                  aria-current={s === activa ? "page" : undefined}
                  className={cx(
                    "relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-control text-center text-[11px] font-medium leading-tight",
                    s === activa ? "bg-tinta text-crema" : "text-taupe",
                  )}
                >
                  <Icono aria-hidden className="h-5 w-5" strokeWidth={1.8} />
                  {NOMBRE_SECCION[s]}
                  {n > 0 && (
                    <span className="absolute left-1/2 top-1 ml-1.5 min-w-4 rounded-full bg-rojo px-1 text-[10px] font-semibold leading-4 text-crema">{n}</span>
                  )}
                </Link>
              );
            })}
          </nav>
          {alCambiarDeTiempo && (
            <Conmutador
              etiqueta="Qué horario se mira" valor={activa === seccion ? "semana" : "base"} className="max-sm:w-full max-sm:[&_button]:min-h-11"
              opciones={[{ valor: "semana", texto: "Esta semana" }, { valor: "base", texto: NOMBRE_SECCION.base }]}
              alCambiar={(v) => { if (v !== seccion) alCambiarDeTiempo(() => router.push(RUTA_HORARIOS[v])); }}
            />
          )}
        </div>
        {controles}
      </div>
    </>
  );
}
