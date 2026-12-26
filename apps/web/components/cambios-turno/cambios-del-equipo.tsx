"use client";

import { useEffect, useState } from "react";
import type { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { Pista } from "@/components/ui/pista";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { Boton } from "@/components/ui/boton";
import { AreaTexto } from "@/components/ui/area-texto";
import { Insignia } from "@/components/ui/insignia";
import { avisarRespondido } from "@/lib/admin/use-avisos-horarios";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { diaMes } from "@/lib/disponibilidad";
import { horasParaDo, pasoADo } from "@/lib/pedidos-turno";
import { COLUMNAS_CAMBIO, tramo, type CambioEquipo } from "@/lib/cambios-turno";

/**
 * «Cambios entre compañeras» — en «Disponibilidad del equipo» (0592).
 *
 * QUÉ PROMETE · que su líder de equipo vea los cambios de turno que la
 *               compañera ya aceptó y los apruebe o no; y que DO vea todos.
 *               Aprobar intercambia los dos turnos en el acto. El piso o
 *               almacén de ese día no se intercambia: se le avisa que lo mire.
 * QUÉ ASUME   · la RLS de la 0592 y `fn_turno_cambio_resolver`, que decide
 *               quién aprueba (la líder de las dos, o DO). Las 48 h para que
 *               pase a DO son las de «Este día no me calza» (lib/pedidos-turno.ts),
 *               contadas desde que la compañera aceptó.
 */

type Cliente = ReturnType<typeof createAdminSupabaseClient>;
type Avisar = (tipo: "ok" | "error", texto: string) => void;
interface PersonaMin { id: string; nombres: string; apellidos: string; rol: string | null }

export function CambiosDelEquipo({ supabase, personas, yoId, avisar }: {
  supabase: Cliente; personas: PersonaMin[]; yoId: string; avisar: Avisar;
}) {
  const [cambios, setCambios] = useState<CambioEquipo[] | null>(null);
  const [recarga, setRecarga] = useState(0);
  const clave = personas.map((p) => p.id).join(",");

  useEffect(() => {
    const ids = clave ? clave.split(",") : [];
    if (ids.length === 0) return;
    let vivo = true;
    void (async () => {
      const { data, error } = await supabase.from("turno_cambios").select(COLUMNAS_CAMBIO)
        .in("solicitante_id", ids).eq("estado", "aceptado")
        .order("fecha", { ascending: true }).order("id", { ascending: true });
      if (!vivo) return;
      setCambios(error ? null : ((data as unknown as CambioEquipo[]) ?? []));
    })();
    return () => { vivo = false; };
  }, [supabase, clave, recarga]);

  if (!cambios || cambios.length === 0) return null;
  const nombre = new Map(personas.map((p) => [p.id, `${p.nombres} ${p.apellidos}`]));

  // Son <li> sueltos: los junta con lo demás por responder la lista de Disponibilidad.
  return cambios.map((c) => (
    <Cambio key={c.id} c={c} nombre={(id) => nombre.get(id) ?? "Una compañera"}
      esDeEllas={c.solicitante_id === yoId || c.companera_id === yoId}
      supabase={supabase} avisar={avisar} onListo={() => { setRecarga((n) => n + 1); avisarRespondido(); }} />
  ));
}

function Cambio({ c, nombre, esDeEllas, supabase, avisar, onListo }: {
  c: CambioEquipo; nombre: (id: string) => string; esDeEllas: boolean;
  supabase: Cliente; avisar: Avisar; onListo: () => void;
}) {
  const [respuesta, setRespuesta] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [abierto, setAbierto] = useState(false);
  // Desde que la compañera aceptó: recién ahí espera a la líder.
  const desde = { estado: "abierto" as const, creado_at: c.contestado_at ?? c.creado_at };

  const resolver = async (aprueba: boolean) => {
    setEnviando(true);
    const { error } = await supabase.rpc("fn_turno_cambio_resolver", {
      p_id: c.id, p_aprueba: aprueba, p_respuesta: respuesta.trim() || null,
    });
    setEnviando(false);
    if (error) return avisar("error", mensajeDeError(error));
    avisar("ok", aprueba ? "Aprobado: ya se intercambiaron los dos turnos." : "Listo: les llega tu respuesta.");
    onListo();
  };

  return (
    <TarjetaInfo como="li" className="flex flex-col gap-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">{diaMes(c.fecha)}</h2>
        <Insignia variante={pasoADo(desde) ? "advertencia" : "informativo"} tamano="sm">Cambio entre compañeras</Insignia>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1">
        <span className="truncate">{nombre(c.solicitante_id)}</span><span className="tabular-nums"><s className="text-taupe">{tramo(c.sol_entrada, c.sol_salida)}</s> <strong>{tramo(c.comp_entrada, c.comp_salida)}</strong></span>
        <span className="truncate">{nombre(c.companera_id)}</span><span className="tabular-nums"><s className="text-taupe">{tramo(c.comp_entrada, c.comp_salida)}</s> <strong>{tramo(c.sol_entrada, c.sol_salida)}</strong></span>
      </div>
      {c.comentario && <p className="italic">«{c.comentario}»</p>}
      {esDeEllas ? <p className="text-taupe">Es un cambio tuyo: lo aprueba DO</p> : (
        <>
          {abierto && <AreaTexto etiqueta="Mensaje para las dos" value={respuesta} rows={2} maxLength={500} onChange={(e) => setRespuesta(e.target.value)} />}
          <div className="flex flex-wrap items-center gap-2">
            <Boton variante="primario" tamano="sm" cargando={enviando} onClick={() => void resolver(true)}>Aprobar</Boton>
            {abierto
              ? <Boton tamano="sm" disabled={enviando || respuesta.trim().length < 5} onClick={() => void resolver(false)}>No aprobar</Boton>
              : <Boton tamano="sm" disabled={enviando} onClick={() => setAbierto(true)}>Responder</Boton>}
            <Pista sobre="el cambio">Las dos ya están de acuerdo y trabajan las mismas horas. El piso o almacén de ese día no se intercambia: revísalo en Semana. {pasoADo(desde) ? "Pasaron 48 h: ya lo ve DO." : `Si nadie responde, pasa a DO en ${horasParaDo(desde)} h.`}</Pista>
          </div>
        </>
      )}
    </TarjetaInfo>
  );
}

/**
 * Desde un pedido de «Este día no me calza»: la líder elige con quién cambiarlo.
 * Basta con que la compañera acepte (la líder ya lo aprobó al proponerlo).
 */
export function ProponerCambioDesdePedido({ supabase, pedidoId, personaId, fecha, avisar, onListo }: {
  supabase: Cliente; pedidoId: string; personaId: string; fecha: string; avisar: Avisar; onListo: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [candidatas, setCandidatas] = useState<{ persona_id: string; nombre: string; hora_entrada: string; hora_salida: string }[] | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    let vivo = true;
    void (async () => {
      const { data, error } = await supabase.rpc("fn_turno_cambio_candidatas", { p_fecha: fecha, p_persona_id: personaId });
      if (!vivo) return;
      setCandidatas(error ? [] : (data ?? []));
    })();
    return () => { vivo = false; };
  }, [supabase, abierto, fecha, personaId]);

  const proponer = async (companeraId: string) => {
    setEnviando(true);
    const { error } = await supabase.rpc("fn_turno_cambio_proponer_por_pedido", { p_pedido_id: pedidoId, p_companera_id: companeraId });
    setEnviando(false);
    if (error) return avisar("error", mensajeDeError(error));
    avisar("ok", "Listo: se lo pedimos a la compañera. Si acepta, se cambian en el acto.");
    onListo();
  };

  if (!abierto) {
    return <Boton variante="enlace" className="self-start" onClick={() => setAbierto(true)}>Cambiarlo con una compañera</Boton>;
  }
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-taupe">Con quién</span>
      {candidatas === null ? <span className="text-sm text-taupe">Buscando…</span>
        : candidatas.length === 0 ? <span className="text-sm text-taupe">Ese día no hay con quién</span>
        : (
          <div className="flex flex-wrap gap-2">
            {candidatas.map((k) => (
              <Boton key={k.persona_id} tamano="sm" disabled={enviando} onClick={() => void proponer(k.persona_id)}>
                {k.nombre} <span className="tabular-nums opacity-70">{tramo(k.hora_entrada, k.hora_salida)}</span>
              </Boton>
            ))}
          </div>
        )}
    </div>
  );
}
