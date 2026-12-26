"use client";

import { useEffect, useState } from "react";
import type { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { ArrowRight } from "lucide-react";
import { Circulo } from "@/components/horarios/piezas";
import { cx } from "@/components/ui/cx";
import { Rotulo } from "@/components/ui/rotulo";
import { CLASE_DEL_TURNO, tipoDeTurno } from "@/lib/turno-color";
import { diaTextoLima, horaTextoLima } from "@/lib/admin/historial-correcciones";
import { diaMes } from "@/lib/disponibilidad";
import {
  CAMPOS_DE_HORARIO, antesYDespues, armarHistorial,
  type EntradaHistorial, type FilaAuditoria, type FilaDisponibilidad,
} from "@/lib/historial-horario";

/**
 * La línea de tiempo de cambios de horario (lib/historial-horario.ts). La usan
 * «Historial», de Horarios, en el panel y «Mis turnos» en «Lo mío». Lee lo que la
 * RLS deja ver a quien la abre: ella lo suyo, la líder su sede, DO todo.
 */

type Cliente = ReturnType<typeof createAdminSupabaseClient>;

export interface Historial {
  cargando: boolean;
  error: string | null;
  entradas: EntradaHistorial[];
}

const MAX_FILAS = 300;

export function useHistorialHorario(
  supabase: Cliente, personaIds: string[] | null, desdeIso: string, quien: "tu" | "ella",
): Historial {
  const [estado, setEstado] = useState<Historial>({ cargando: true, error: null, entradas: [] });
  const clave = personaIds?.join(",") ?? "";

  useEffect(() => {
    if (!personaIds || personaIds.length === 0) {
      return;
    }
    let vivo = true;
    void (async () => {
      const [{ data: aud, error: e1 }, disp] = await Promise.all([
        supabase.from("correcciones_auditoria")
          .select("id, persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_at, motivo, corregido_por")
          .in("persona_id", personaIds)
          .in("campo_modificado", Object.keys(CAMPOS_DE_HORARIO))
          .gte("corregido_at", desdeIso)
          .order("corregido_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(MAX_FILAS),
        // Si la 0584 no estuviera, la tabla no existe: la disponibilidad se calla y el resto se muestra.
        supabase.from("disponibilidades")
          .select("id, persona_id, tipo, estado, vigente_desde, vigente_hasta, horario_fijo, registrada_por, creada_at, resuelta_por, resuelta_at, respuesta, registro_motivo, registro_detalle, disponibilidad_bloques(dia_semana, fecha, desde, hasta, estado)")
          .in("persona_id", personaIds)
          .gte("creada_at", desdeIso)
          .order("creada_at", { ascending: false })
          .limit(MAX_FILAS),
      ]);
      if (!vivo) return;
      if (e1) {
        setEstado({ cargando: false, error: "No se pudo leer el historial. Vuelve a intentarlo en un momento.", entradas: [] });
        return;
      }
      const disps = disp.error ? [] : ((disp.data as unknown as FilaDisponibilidad[]) ?? []);
      setEstado({
        cargando: false, error: null,
        entradas: armarHistorial((aud satisfies FilaAuditoria[]) ?? [], disps, quien),
      });
    })();
    return () => { vivo = false; };
    // `clave` resume personaIds: un arreglo nuevo con los mismos ids no vuelve a pedir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, clave, desdeIso, quien]);

  return estado;
}

export function ListaHistorial({
  entradas, nombreDe, mostrarPersona = false, mostrarQuien = true,
}: {
  entradas: EntradaHistorial[];
  /** De id de persona a su nombre (para la persona afectada y para quien hizo el cambio). */
  nombreDe?: (id: string) => string;
  mostrarPersona?: boolean;
  mostrarQuien?: boolean;
}) {
  // Agrupado por el día en que se hizo el cambio (hora de Lima).
  const grupos: { dia: string; items: EntradaHistorial[] }[] = [];
  for (const e of entradas) {
    const dia = diaTextoLima(e.cuando) ?? "";
    const ult = grupos[grupos.length - 1];
    if (ult && ult.dia === dia) ult.items.push(e);
    else grupos.push({ dia, items: [e] });
  }

  return (
    <ol className="flex flex-col gap-5">
      {grupos.map((g) => (
        <li key={g.dia + g.items[0].clave}>
          <Rotulo className="mb-1">{g.dia}</Rotulo>
          <ul>
            {g.items.map((e) => {
              const cambio = antesYDespues(e);
              const nombre = mostrarPersona && nombreDe ? nombreDe(e.personaId) : null;
              const quien = mostrarQuien && e.quien && nombreDe ? nombreDe(e.quien) : null;
              return (
                <li key={e.clave} className="flex items-start gap-3 border-t border-sand py-3 text-sm">
                  {nombre && <Circulo nombre={nombre} />}
                  <div className="grid min-w-0 flex-1 gap-x-5 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_10rem] sm:items-center">
                    <p className="min-w-0">
                      {nombre && <strong className="block truncate font-medium">{nombre}</strong>}
                      <span className={nombre ? "text-taupe" : "font-medium"}>{e.accion}{e.dia && `, para el ${diaMes(e.dia)}`}</span>
                    </p>
                    <div className="min-w-0">
                      {cambio ? (
                        <p className="flex flex-wrap items-center gap-2 tabular-nums">
                          <span className="text-taupe line-through">{cambio.antes}</span>
                          <ArrowRight role="img" aria-label="pasó a" className="h-4 w-4 shrink-0" />
                          <span className={cx("rounded-lg px-2.5 py-1 font-semibold", colorDeLuego(cambio.luego))}>{cambio.luego}</span>
                        </p>
                      ) : <p>{e.detalle}</p>}
                      {e.motivo && <p className="mt-1 text-taupe">«{e.motivo}»</p>}
                    </div>
                    <p className="text-xs tabular-nums text-taupe sm:text-right">{quien && <span className="mr-2 sm:mr-0 sm:block">{quien}</span>}{horaTextoLima(e.cuando)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/** Si lo nuevo es un turno («07:45–14:15»), su color de siempre. */
function colorDeLuego(luego: string): string {
  const m = /^(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/.exec(luego);
  if (!m) return "bg-sand text-tinta";
  return CLASE_DEL_TURNO[tipoDeTurno(Number(m[1]) + Number(m[2]) / 60, Number(m[3]) + Number(m[4]) / 60)];
}
