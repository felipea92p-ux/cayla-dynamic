"use client";

// LA SEMANA DE LA PERSONA, en una fila compacta (2026-10-19): siete días con su frase corta («8 h 03», «25 min tarde»,
// «Sin jornada») que sirven de navegador. Corregir casi nunca es un día suelto: se corrige el lunes y se mira el martes.
// Con el calendario eso eran tres toques y una fecha escrita; aquí es uno.
//
// No es un reporte: la regla de cada frase vive en `lib/admin/semana-persona.ts` (con su prueba), y la verdad de cada
// día sigue siendo la jornada. Si la consulta falla, la fila lo dice y no inventa días.

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { BotonIcono } from "@/components/ui/boton-icono";
import { cx } from "@/components/ui/cx";
import { addDias, lunesDeLaSemana } from "@/lib/admin/incidencias";
import { resumenDiaSemana, type JornadaDeLaSemana, type TonoDiaSemana } from "@/lib/admin/semana-persona";

const DIAS_ABR = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const TONO: Record<TonoDiaSemana, string> = {
  tarde: "text-rojo-profundo",
  ok: "text-verde",
  aviso: "text-ambar",
  neutro: "text-taupe",
};

const PUNTO: Record<Exclude<TonoDiaSemana, "neutro">, string> = { tarde: "bg-rojo", ok: "bg-verde", aviso: "bg-ambar" };
const SIN_PENDIENTES: ReadonlySet<string> = new Set();

type Carga =
  | { clave: string; error: true }
  | { clave: string; error: false; jornadas: Map<string, JornadaDeLaSemana>; levantadas: Set<string> };

export function SemanaDePersona({
  personaId,
  fecha,
  hoy,
  refresco,
  pendientes = SIN_PENDIENTES,
  onElegir,
  onSemana,
}: {
  personaId: string;
  /** El día abierto; la semana es la que lo contiene. */
  fecha: string;
  hoy: string;
  /** Cambia cuando el día abierto se corrige o se recarga: obliga a pedir la semana de nuevo. */
  refresco: string;
  /** Los días de esta persona que están en la cola: se señalan aquí para verlos sin abrir uno por uno. */
  pendientes?: ReadonlySet<string>;
  onElegir: (iso: string) => void;
  /** Moverse ±7 días. */
  onSemana: (dias: number) => void;
}) {
  const lunes = lunesDeLaSemana(fecha);
  const clave = `${personaId}|${lunes}|${refresco}`;
  const [carga, setCarga] = useState<Carga | null>(null);

  useEffect(() => {
    const supabase = createAdminSupabaseClient();
    const domingo = addDias(lunes, 6);
    let vivo = true;
    void (async () => {
      const [{ data: js, error: e1 }, { data: ls, error: e2 }] = await Promise.all([
        supabase.from("jornadas").select("fecha, estado, horas_trabajadas, minutos_tarde")
          .eq("persona_id", personaId).gte("fecha", lunes).lte("fecha", domingo),
        supabase.from("tardanzas_justificadas").select("fecha")
          .eq("persona_id", personaId).gte("fecha", lunes).lte("fecha", domingo),
      ]);
      if (!vivo) return;
      if (e1 || e2) { setCarga({ clave, error: true }); return; }
      setCarga({
        clave,
        error: false,
        jornadas: new Map(((js as JornadaDeLaSemana[] | null) ?? []).map((j) => [j.fecha, j])),
        levantadas: new Set(((ls as { fecha: string }[] | null) ?? []).map((l) => l.fecha)),
      });
    })();
    return () => { vivo = false; };
  }, [personaId, lunes, clave]);

  const dias = useMemo(() => Array.from({ length: 7 }, (_, i) => addDias(lunes, i)), [lunes]);
  // Mientras llega la semana nueva se sigue mostrando la anterior de la MISMA persona y semana (un refresco no
  // parpadea); si cambió la persona o la semana, no hay nada que mostrar todavía.
  const vigente = carga && carga.clave.startsWith(`${personaId}|${lunes}|`) ? carga : null;

  if (vigente?.error) {
    return <p className="text-xs text-taupe">No se pudo cargar la semana de esta persona. Los demás datos sí.</p>;
  }

  return (
    <div className="flex items-center gap-1.5">
    {/* Las flechas van a los lados de los días si hay ancho; en el teléfono, junto a la fecha (page.tsx). */}
    <span className="hidden @lg:block"><FlechaDeSemana hacia={-1} onSemana={onSemana} /></span>
    <nav aria-label="Semana de esta persona" className="grid min-w-0 flex-1 grid-cols-7 gap-1">
      {dias.map((iso) => {
        const abierto = iso === fecha;
        const pendiente = pendientes.has(iso);
        const resumen = vigente
          ? resumenDiaSemana({ fecha: iso, hoy, jornada: vigente.jornadas.get(iso) ?? null, levantada: vigente.levantadas.has(iso) })
          : null;
        const d = new Date(`${iso}T00:00:00Z`);
        const tono = pendiente ? "aviso" : (resumen?.tono ?? "neutro");
        const frase = pendiente ? "Por corregir" : resumen ? (
          resumen.tachado ? <><s>{resumen.texto}</s>{resumen.nota && <span> ({resumen.nota})</span>}</> : resumen.texto
        ) : "…";
        return (
          <button
            key={iso}
            type="button"
            aria-current={abierto ? "date" : undefined}
            onClick={() => onElegir(iso)}
            className={cx(
              "flex min-h-14 min-w-0 flex-col items-center justify-center rounded-control px-0.5 py-2 text-center transition-colors duration-150",
              // receta-propia: es el día abierto de un calendario (aria-current="date"), no un filtro que se enciende y se apaga
              abierto ? "bg-tinta text-crema" : "text-tinta hover:bg-sand/40",
            )}
          >
            <span className="flex flex-col items-center text-sm font-medium leading-tight @[34rem]:flex-row @[34rem]:gap-1">
              <span className={cx("text-xs font-normal @[34rem]:text-sm @[34rem]:font-medium", !abierto && "text-taupe @[34rem]:text-tinta")}>{DIAS_ABR[d.getUTCDay()]}</span>
              <span className="tabular-nums">{d.getUTCDate()}</span>
              {iso === hoy && <span className={cx("text-[10px] font-normal", abierto ? "text-crema" : "text-rojo-profundo")}>Hoy</span>}
            </span>
            {/* En el teléfono no caben siete frases: queda el punto de color, y la frase la oye el lector de pantalla. */}
            <span className={cx("mt-0.5 hidden max-w-full truncate text-xs @[34rem]:block", abierto ? "text-crema" : TONO[tono])}>{frase}</span>
            <span className="sr-only @[34rem]:hidden">{frase}</span>
            {tono !== "neutro" && <span aria-hidden className={cx("mt-1 size-1.5 rounded-full @[34rem]:hidden", PUNTO[tono])} />}
          </button>
        );
      })}
    </nav>
    <span className="hidden @lg:block"><FlechaDeSemana hacia={1} onSemana={onSemana} bloqueada={addDias(lunes, 7) > hoy} /></span>
    </div>
  );
}

/** Pasa a la semana de al lado. La siguiente se apaga cuando todavía no empieza. */
export function FlechaDeSemana({ hacia, onSemana, bloqueada = false, grande = false }: { hacia: -1 | 1; onSemana: (dias: number) => void; bloqueada?: boolean; grande?: boolean }) {
  const Icono = hacia < 0 ? ChevronLeft : ChevronRight;
  return (
    <BotonIcono
      tamano={grande ? "lg" : "sm"}
      etiqueta={hacia < 0 ? "Semana anterior" : "Semana siguiente"}
      icono={<Icono strokeWidth={1.8} aria-hidden />}
      disabled={bloqueada}
      className="disabled:cursor-not-allowed disabled:opacity-40"
      onClick={() => onSemana(hacia * 7)}
    />
  );
}
