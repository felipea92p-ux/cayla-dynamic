"use client";

// Contratos → Renovaciones: DO decide, escribe la causa de cada sede y libera los borradores que se prepararon
// solos. Las reglas de quién puede y cuándo viven en la base (0633); acá solo se muestran.
import { useCallback, useEffect, useState } from "react";
import type { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { AreaTexto } from "@/components/ui/area-texto";
import { Boton } from "@/components/ui/boton";
import { PlazoEnMeses } from "@/components/contratos/plazo-en-meses";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { useToast } from "@/components/toast";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { formatearFecha } from "@/lib/admin/contrato-texto";
import { sedesQuePidenCausa, situacionDeRenovacion, textoBloqueo, type FilaRenovacion } from "@/lib/admin/renovaciones";

type Supabase = ReturnType<typeof createAdminSupabaseClient>;
type Causa = { sede_id: string; texto: string; confirmada_at: string };

export function useRenovaciones(supabase: Supabase, activo: boolean) {
  const [filas, setFilas] = useState<FilaRenovacion[]>([]);
  const [causas, setCausas] = useState<Causa[]>([]);
  const [fallo, setFallo] = useState(false);
  // «persona|vence» de quien no continúa, practicantes incluidos (el tablero de arriba solo trae planilla).
  const [noContinuan, setNoContinuan] = useState<ReadonlySet<string>>(new Set());

  const recargar = useCallback(async () => {
    const [t, c, d] = await Promise.all([
      supabase.rpc("fn_renovaciones_tablero"),
      supabase.from("causas_objetivas_sede").select("sede_id, texto, confirmada_at"),
      supabase.from("renovaciones_decision").select("persona_id, vence").eq("decision", "no_renovar"),
    ]);
    setNoContinuan(new Set(((d.data as { persona_id: string; vence: string }[] | null) ?? []).map((x) => `${x.persona_id}|${x.vence}`)));
    setFallo(!!t.error);
    const nuevas = (t.data as FilaRenovacion[] | null) ?? [];
    setFilas(nuevas);
    setCausas((c.data as Causa[] | null) ?? []);
    return nuevas;
  }, [supabase]);

  useEffect(() => {
    if (activo) void Promise.resolve().then(recargar);
  }, [activo, recargar]);

  return { filas, causas, noContinuan, fallo, recargar };
}

/** Lo que espera una acción de DO: decidir o liberar. */
export const porAtenderRenovaciones = (filas: FilaRenovacion[]): number =>
  filas.filter((f) => situacionDeRenovacion(f) === "pendiente" && (!f.decision || f.borrador_id)).length;

export function RenovacionesDO({
  supabase,
  datos,
  sinFunciones,
  alVer,
  alCarta,
  alCambiar,
}: {
  supabase: Supabase;
  datos: ReturnType<typeof useRenovaciones>;
  /** Por qué la pantalla no pudo armar el texto, por persona. */
  sinFunciones: Record<string, string>;
  alVer: (contratoId: string) => void;
  alCarta: (fila: FilaRenovacion) => void;
  /** Tras decidir, guardar una causa o liberar: recarga y prepara lo que ya toque. */
  alCambiar: () => Promise<void>;
}) {
  const { avisar } = useToast();
  const [ocupado, setOcupado] = useState(false);
  const [meses, setMeses] = useState<Record<string, number>>({});
  const [textos, setTextos] = useState<Record<string, string>>({});

  async function hacer(accion: PromiseLike<{ error: unknown }>, que: string, listo: string) {
    setOcupado(true);
    const { error } = await accion;
    if (error) avisar("error", mensajeDeError(error as Parameters<typeof mensajeDeError>[0], que));
    else {
      avisar("ok", listo);
      await alCambiar();
    }
    setOcupado(false);
  }

  if (datos.fallo) return <EstadoVacio>No se pudieron cargar las renovaciones. Vuelve a abrir la pantalla.</EstadoVacio>;

  const sedes = sedesQuePidenCausa(datos.filas);
  const en = (s: ReturnType<typeof situacionDeRenovacion>) => datos.filas.filter((f) => situacionDeRenovacion(f) === s);
  const pendientes = en("pendiente");
  const conContrato = en("con_contrato");
  const noContinuan = en("no_continua");

  return (
    <div className="space-y-3">
      {pendientes.length === 0 && (
        <EstadoVacio>
          {datos.filas.length === 0
            ? "Ningún contrato vence en los próximos 60 días."
            : "Nada por decidir. Los contratos que vencen en los próximos 60 días ya están resueltos."}
        </EstadoVacio>
      )}

      {sedes.map(([sedeId, sede]) => {
        const causa = datos.causas.find((c) => c.sede_id === sedeId);
        const texto = textos[sedeId] ?? causa?.texto ?? "";
        return (
          <TarjetaInfo key={`causa-${sedeId}`} titulo={`Causa objetiva · ${sede}`}>
            <p className="mb-2 text-xs text-taupe">
              {causa ? `Confirmada el ${formatearFecha(causa.confirmada_at.slice(0, 10))}. Vale 6 meses.` : "Todavía no está escrita."}{" "}
              Cuenta hechos verificables: qué pasa en la sede, desde cuándo y con qué cifras.
            </p>
            <AreaTexto rows={3} value={texto} aria-label={`Causa objetiva de ${sede}`} onChange={(e) => setTextos({ ...textos, [sedeId]: e.target.value })} />
            <Boton
              variante="secundario"
              tamano="sm"
              className="mt-2"
              disabled={ocupado || texto.trim().length < 80}
              onClick={() => hacer(supabase.rpc("fn_causa_sede_guardar", { p_sede: sedeId, p_texto: texto }), "guardar la causa", "Causa confirmada.")}
            >
              Confirmar causa
            </Boton>
          </TarjetaInfo>
        );
      })}

      {pendientes.length > 0 && <ul className="space-y-2">
        {pendientes.map((f) => {
          const plazo = meses[f.persona_id] ?? f.meses;
          const porque = f.borrador_id ? "" : textoBloqueo(f.bloqueo ?? sinFunciones[f.persona_id] ?? null);
          return (
            <TarjetaInfo como="li" key={f.persona_id} className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium">{f.persona}</p>
                <p className="text-sm text-taupe">{f.sede} · vence el {formatearFecha(f.vence)}</p>
              </div>
              <p className="text-sm text-taupe">
                {f.propuesta === null
                  ? "Sin propuesta de su líder."
                  : `${f.propuesta_por ?? "Su líder"} propone ${f.propuesta ? "renovar" : "no renovar"}: ${f.propuesta_motivo ?? ""}`}
              </p>
              {f.decision && (
                <p className="text-sm">
                  Decidido: renovar {f.meses} meses.
                  {f.borrador_id && " Borrador preparado, falta liberarlo."}
                  {!f.borrador_id && !porque && " El borrador se prepara 30 días antes."}
                </p>
              )}
              {porque && <p className="text-sm text-rojo">{porque}</p>}
              <div className="flex flex-wrap items-center gap-2">
                {!f.borrador_id && (
                  <>
                    <PlazoEnMeses etiqueta={`Plazo para ${f.persona}`} valor={plazo} alElegir={(m) => setMeses({ ...meses, [f.persona_id]: m })} />
                    <Boton
                      tamano="sm"
                      disabled={ocupado}
                      onClick={() => hacer(supabase.rpc("fn_renovacion_decidir", { p_persona: f.persona_id, p_decision: "renovar", p_meses: plazo }), "guardar la decisión", "Queda para renovar.")}
                    >
                      Renovar
                    </Boton>
                    <Boton
                      variante="secundario"
                      tamano="sm"
                      disabled={ocupado}
                      onClick={() => hacer(supabase.rpc("fn_renovacion_decidir", { p_persona: f.persona_id, p_decision: "no_renovar", p_meses: plazo }), "guardar la decisión", "Queda sin renovar.")}
                    >
                      No renovar
                    </Boton>
                  </>
                )}
                {f.borrador_id && (
                  <>
                    <Boton variante="secundario" tamano="sm" onClick={() => alVer(f.borrador_id!)}>Ver borrador</Boton>
                    <Boton
                      tamano="sm"
                      disabled={ocupado}
                      onClick={() => hacer(supabase.rpc("fn_contrato_liberar", { p_id: f.borrador_id! }), "liberar el borrador", "Liberado: ya puede verlo y firmarlo.")}
                    >
                      Liberar para firma
                    </Boton>
                  </>
                )}
              </div>
            </TarjetaInfo>
          );
        })}
      </ul>}

      <Resueltos
        titulo="Ya tienen su contrato nuevo"
        ayuda="Les falta firmarlo: eso se sigue en «Para atender». Si alguien ya no sigue, anula ahí su contrato nuevo y vuelve a salir aquí."
        filas={conContrato}
        accion={(f) => f.borrador_id && <Boton variante="enlace" onClick={() => alVer(f.borrador_id!)}>Ver contrato</Boton>}
      />
      <Resueltos
        titulo="No continúan"
        ayuda="Para cambiarlo, toca «Deshacer» en la pestaña «Al día»."
        filas={noContinuan}
        accion={(f) => <Boton variante="enlace" onClick={() => alCarta(f)}>Ver carta de aviso</Boton>}
      />
    </div>
  );
}

/** Lo ya resuelto, en una línea por persona: se consulta, no se decide. */
function Resueltos({ titulo, ayuda, filas, accion }: {
  titulo: string;
  ayuda: string;
  filas: FilaRenovacion[];
  accion: (f: FilaRenovacion) => React.ReactNode;
}) {
  if (filas.length === 0) return null;
  return (
    <section aria-label={titulo} className="pt-2">
      <h2 className="mb-1 flex flex-wrap items-baseline gap-2 font-serif text-lg">
        {titulo}
        <span className="font-sans text-xs font-normal text-taupe">{filas.length} {filas.length === 1 ? "persona" : "personas"}</span>
      </h2>
      <p className="mb-2 text-xs text-taupe">{ayuda}</p>
      <TarjetaInfo className="overflow-hidden p-0 sm:p-0">
        <ul className="divide-y divide-sand">
          {filas.map((f) => (
            <li key={f.persona_id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3">
              <div className="min-w-0">
                <p className="font-medium text-tinta">{f.persona}</p>
                <p className="text-xs text-taupe">{f.sede} · el actual vence el {formatearFecha(f.vence)}</p>
              </div>
              {accion(f)}
            </li>
          ))}
        </ul>
      </TarjetaInfo>
    </section>
  );
}
