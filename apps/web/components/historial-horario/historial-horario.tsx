"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { ArrowRight } from "lucide-react";
import { Circulo } from "@/components/horarios/piezas";
import { cx } from "@/components/ui/cx";
import { Rotulo } from "@/components/ui/rotulo";
import { CLASE_DEL_TURNO, tipoDeTurno } from "@/lib/turno-color";
import { diaTextoLima, horaTextoLima } from "@/lib/admin/historial-correcciones";
import { diaMes } from "@/lib/disponibilidad";
import {
  CAMPOS_DE_HORARIO, antesYDespues, armarHistorial, loQueSeVe,
  type EntradaHistorial, type FilaAuditoria, type FilaDisponibilidad, type TipoCambio,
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
  /** Cuántos cambios del período quedan por mostrar. */
  faltan: number;
  /** Lee la tanda siguiente. */
  verMas: () => void;
  sumando: boolean;
  /** No se pudo leer la tanda siguiente; lo que ya se veía sigue en pantalla. */
  errorAlSumar: string | null;
}

/** De a cuántos cambios se lee. La API entrega 1000 filas como mucho, así que «pedir más» es pedir la tanda que sigue, no una más grande. */
const TANDA = 300;

interface Leido {
  /** A qué pregunta responde. Si ya no es la de la pantalla, no se muestra. */
  consulta: string;
  error: string | null;
  filas: FilaAuditoria[];
  /** Desde dónde sigue la próxima tanda. */
  siguiente: number;
  porLeer: number;
  disponibilidades: FilaDisponibilidad[];
}

/** `personaIds`: null mientras no se sabe de quién; "todas" pregunta sin filtro y la RLS decide qué vuelve. */
export function useHistorialHorario(
  supabase: Cliente, personaIds: string[] | "todas" | null, desdeIso: string, quien: "tu" | "ella", tipo: TipoCambio | "todo" = "todo",
): Historial {
  const [leido, setLeido] = useState<Leido | null>(null);
  const [sumando, setSumando] = useState(false);
  const [errorAlSumar, setErrorAlSumar] = useState<string | null>(null);
  const deQuienes = personaIds === null || personaIds === "todas" ? personaIds : personaIds.join(",");
  const consulta = deQuienes ? [tipo, desdeIso, deQuienes].join("|") : null;

  // El tipo se le pregunta a la base y no se filtra después: si no, un tipo poco usado saldría vacío porque sus cambios quedaron en otra tanda.
  const leerTanda = useCallback(async (desdeFila: number) => {
    const campos = Object.keys(CAMPOS_DE_HORARIO).filter((c) => tipo === "todo" || CAMPOS_DE_HORARIO[c] === tipo);
    if (campos.length === 0) return { filas: [] as FilaAuditoria[], siguiente: 0, porLeer: 0, error: false };
    let q = supabase.from("correcciones_auditoria")
      .select("id, persona_id, campo_modificado, valor_anterior, valor_nuevo, corregido_at, motivo, corregido_por", { count: "exact" })
      .in("campo_modificado", campos)
      .gte("corregido_at", desdeIso);
    if (deQuienes && deQuienes !== "todas") q = q.in("persona_id", deQuienes.split(","));
    const { data, error, count } = await q
      .order("corregido_at", { ascending: false })
      .order("id", { ascending: false })
      .range(desdeFila, desdeFila + TANDA - 1);
    const filas = (data satisfies FilaAuditoria[] | null) ?? [];
    const siguiente = desdeFila + filas.length;
    return { filas, siguiente, porLeer: Math.max(0, (count ?? 0) - siguiente), error: error !== null };
  }, [supabase, deQuienes, desdeIso, tipo]);

  useEffect(() => {
    if (!consulta) return;
    let vivo = true;
    void (async () => {
      const leerDisponibilidades = async () => {
        if (tipo !== "todo" && tipo !== "disponibilidad") return [];
        let q = supabase.from("disponibilidades")
          .select("id, persona_id, tipo, estado, vigente_desde, vigente_hasta, horario_fijo, registrada_por, creada_at, resuelta_por, resuelta_at, respuesta, registro_motivo, registro_detalle, disponibilidad_bloques(dia_semana, fecha, desde, hasta, estado)")
          .gte("creada_at", desdeIso);
        if (deQuienes && deQuienes !== "todas") q = q.in("persona_id", deQuienes.split(","));
        const { data, error } = await q.order("creada_at", { ascending: false });
        // Si la 0584 no estuviera, la tabla no existe: la disponibilidad se calla y el resto se muestra.
        return error ? [] : ((data as unknown as FilaDisponibilidad[]) ?? []);
      };
      const [tanda, disponibilidades] = await Promise.all([leerTanda(0), leerDisponibilidades()]);
      if (!vivo) return;
      setErrorAlSumar(null);
      setLeido({
        consulta, disponibilidades, filas: tanda.filas, siguiente: tanda.siguiente, porLeer: tanda.porLeer,
        error: tanda.error ? "No se pudo leer el historial. Vuelve a intentarlo en un momento." : null,
      });
    })();
    return () => { vivo = false; };
  }, [supabase, consulta, deQuienes, desdeIso, tipo, leerTanda]);

  const actual = leido && leido.consulta === consulta ? leido : null;

  const verMas = async () => {
    if (!actual || actual.porLeer === 0 || sumando) return;
    setSumando(true);
    const tanda = await leerTanda(actual.siguiente);
    setSumando(false);
    setErrorAlSumar(tanda.error ? "No se pudieron leer los cambios anteriores. Vuelve a intentarlo en un momento." : null);
    if (tanda.error) return;
    setLeido((antes) => {
      if (!antes || antes.consulta !== actual.consulta) return antes;
      // Un cambio hecho entre las dos lecturas corre las filas hacia abajo y la tanda repite las últimas: se cuentan una sola vez.
      const yaEstan = new Set(antes.filas.map((f) => f.id));
      return { ...antes, filas: [...antes.filas, ...tanda.filas.filter((f) => !yaEstan.has(f.id))], siguiente: tanda.siguiente, porLeer: tanda.porLeer };
    });
  };

  const { visibles, faltan } = useMemo(
    () => (actual ? loQueSeVe(armarHistorial(actual.filas, actual.disponibilidades, quien), actual.porLeer) : { visibles: [], faltan: 0 }),
    [actual, quien],
  );
  return { cargando: actual === null, error: actual?.error ?? null, entradas: visibles, faltan, verMas: () => void verMas(), sumando, errorAlSumar };
}

export function ListaHistorial({
  entradas, nombreDe, sedeDe, mostrarPersona = false, mostrarQuien = true,
}: {
  entradas: EntradaHistorial[];
  /** De id de persona a su nombre (para la persona afectada y para quien hizo el cambio). */
  nombreDe?: (id: string) => string;
  /** La sede de esa persona, cuando la lista mezcla varias. Va junto a su nombre. */
  sedeDe?: (id: string) => string | null;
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
              const sede = nombre ? sedeDe?.(e.personaId) : null;
              const quien = mostrarQuien && e.quien && nombreDe ? nombreDe(e.quien) : null;
              return (
                <li key={e.clave} className="flex items-start gap-3 border-t border-sand py-3 text-sm">
                  {nombre && <Circulo nombre={nombre} />}
                  <div className="grid min-w-0 flex-1 gap-x-5 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_10rem] sm:items-center">
                    <p className="min-w-0">
                      {nombre && <strong className="block truncate font-medium">{nombre}</strong>}
                      {sede && <span className="block text-xs text-taupe">{sede}</span>}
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
