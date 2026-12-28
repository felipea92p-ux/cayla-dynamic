"use client";

import { useEffect, useState } from "react";
import type { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { fechaLima, hoyLima } from "@cayla-dynamic/shared";
import { Boton } from "@/components/ui/boton";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Cargando } from "@/components/cargando";
import { useToast } from "@/components/toast";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { EditorDisponibilidad, type EnvioDisponibilidad } from "@/components/disponibilidad/editor-disponibilidad";
import { desdeBloques, diaMes, inicialDe, queHay, resumenEnPalabras, type FilaDisponibilidad, type Ventana } from "@/lib/disponibilidad";

/**
 * «Mi disponibilidad», en «Lo mío», grupo Asistencia (0584).
 *
 * QUÉ PROMETE · que la colaboradora diga qué días u horas no puede trabajar,
 *               por qué y desde cuándo, y que lo mande a su líder de equipo.
 *               Muestra lo que está vigente (aprobado), todo lo aprobado que
 *               está por empezar, lo que espera y lo que su líder quiere
 *               conversar. La jornada la ve, no la cambia.
 * QUÉ ASUME   · la RLS de la 0584 le deja leer sus `disponibilidades` y sus
 *               bloques; `fn_sede_ventana_semanal` le da la ventana de su sede.
 *
 * Si la 0584 todavía no está en la base (la tabla no existe), la sección lo dice
 * y no ofrece un formulario que no se podría guardar.
 */

type Cliente = ReturnType<typeof createAdminSupabaseClient>;

interface Fila extends FilaDisponibilidad {
  respuesta: string | null;
}

interface Datos {
  jornada: number | null;
  ventana: Ventana[];
  filas: Fila[];
}

export function MiDisponibilidad({ supabase, personaId }: { supabase: Cliente; personaId: string }) {
  const toast = useToast();
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [enviando, setEnviando] = useState(false);
  /** Cuál se está cambiando; null, ninguna. */
  const [editando, setEditando] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    void (async () => {
      const { data: yo } = await supabase.from("personas")
        .select("sede_base_id, jornada_semanal_horas").eq("id", personaId).maybeSingle();
      const [{ data: filas, error: err }, { data: ven }] = await Promise.all([
        supabase.from("disponibilidades")
          .select("id, motivo, nota, vigente_desde, vigente_hasta, estado, horario_fijo, creada_at, respuesta, disponibilidad_bloques(dia_semana, fecha, desde, hasta, estado)")
          .eq("persona_id", personaId)
          .in("estado", ["enviada", "aprobada", "conversar"])
          .order("creada_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(30),
        yo?.sede_base_id
          ? supabase.rpc("fn_sede_ventana_semanal", { p_sede_id: yo.sede_base_id as string })
          : Promise.resolve({ data: [] }),
      ]);
      if (!vivo) return;
      if (err) {
        setError("Esta sección todavía no está lista. Vuelve a intentarlo más tarde.");
        return;
      }
      setDatos({
        jornada: (yo?.jornada_semanal_horas as number | null) ?? null,
        ventana: ((ven as { dia: number; abre: string; cierra: string }[] | null) ?? []),
        filas: (filas as unknown as Fila[]) ?? [],
      });
      setError(null);
    })();
    return () => { vivo = false; };
  }, [supabase, personaId, recarga]);

  if (error) return <BannerAviso variante="informativo">{error}</BannerAviso>;
  if (!datos) return <Cargando />;

  const enviar = async (e: EnvioDisponibilidad) => {
    setEnviando(true);
    const { error: err } = await supabase.rpc("fn_disponibilidad_enviar", {
      p_tipo: e.tipo, p_motivo: e.motivo, p_desde: e.desde, p_hasta: e.hasta,
      p_bloques: e.bloques as unknown as never, p_nota: e.nota,
    });
    setEnviando(false);
    if (err) {
      toast.avisar("error", mensajeDeError(err));
      return;
    }
    toast.avisar("ok", "Listo: se la mandaste a tu líder de equipo. Hasta que la apruebe, tus turnos siguen igual.");
    setEditando(null);
    setRecarga((n) => n + 1);
  };

  const retirar = async (id: string) => {
    const { error: err } = await supabase.rpc("fn_disponibilidad_retirar", { p_id: id });
    if (err) toast.avisar("error", mensajeDeError(err));
    else setRecarga((n) => n + 1);
  };

  const hoy = hoyLima();
  const { vigente, proximas, pendiente, conversar } = queHay(datos.filas, hoy);
  const aprobadas = [...(vigente ? [vigente] : []), ...proximas];
  // Lo último que dijo. Si abriera con lo que rige hoy, enviar borraría lo que ya le aprobaron para el mes que viene; y si su líder quiere
  // conversarlo, se conversa lo que mandó, no lo de antes.
  const ultima = pendiente ?? conversar ?? proximas[0] ?? vigente;
  // Con una aprobada que rige y otra por empezar se elige cuál se cambia. Con una esperando no: la base guarda una sola sin responder.
  const elige = !pendiente && !conversar && aprobadas.length > 1;
  const base = aprobadas.find((a) => a.id === editando) ?? ultima;
  const mostrarEditor = editando !== null || !base;
  const vencida = pendiente?.vigente_hasta && pendiente.vigente_hasta < hoy ? diaMes(pendiente.vigente_hasta) : null;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-taupe">
        {datos.jornada !== null
          ? <>Tu jornada: <strong className="text-tinta">{datos.jornada} h por semana</strong>. La fija Desarrollo Organizacional en tu contrato; aquí solo dices cuándo puedes.</>
          : "Tu jornada todavía no está registrada. La fija Desarrollo Organizacional; aquí solo dices cuándo puedes."}
      </p>

      {conversar && (
        <BannerAviso variante="advertencia" titulo="Tu líder de equipo quiere conversarlo">
          <div className="flex flex-col gap-2">
            <span>«{conversar.respuesta}»</span>
            <span>Mandaste: «{enPalabras(conversar).join(" ")}» Ajústala y envíala de nuevo. Mientras tanto, tus turnos siguen como están.</span>
          </div>
        </BannerAviso>
      )}

      {pendiente && (
        <BannerAviso variante={vencida ? "advertencia" : "informativo"} titulo={vencida ? "La que mandaste ya venció" : "Esperando a tu líder de equipo"}>
          <div className="flex flex-col gap-2">
            <span>
              La mandaste el {diaMes(fechaLima(pendiente.creada_at))}.{" "}
              {vencida ? `Terminó el ${vencida} y ya no se puede aprobar: manda la de ahora.` : "Hasta que la apruebe, se usa la anterior."}
            </span>
            {enPalabras(pendiente).map((l) => <span key={l}>{l}</span>)}
            <span>{cuando(pendiente)}</span>
            {/* Con el editor abierto no se ofrece: retirarla lo cerraría y se perdería lo que está marcando. Al enviar, la nueva la reemplaza. */}
            {!mostrarEditor && <Boton tamano="sm" className="self-start" onClick={() => void retirar(pendiente.id)}>Retirarla</Boton>}
          </div>
        </BannerAviso>
      )}

      {aprobadas.map((f) => (
        <LoAprobado key={f.id} titulo={f === vigente ? "Lo que rige" : `Aprobada, empieza el ${diaMes(f.vigente_desde)}`} fila={f}
          alCambiar={elige && !mostrarEditor ? () => setEditando(f.id) : undefined} />
      ))}

      {!mostrarEditor ? (
        !elige && <Boton className="self-start" onClick={() => setEditando(base!.id)}>Cambiar mi disponibilidad</Boton>
      ) : (
        <div data-tour="mio-disponibilidad-editor" className="flex flex-col gap-4">
          {editando !== null && <Boton variante="enlace" className="min-h-9 self-start text-sm" onClick={() => setEditando(null)}>Dejarla como estaba</Boton>}
          <EditorDisponibilidad
            // Al cambiar de una a otra se abre de nuevo: si no, quedaría lo marcado para la primera.
            key={base?.id ?? "nueva"}
            inicial={base ? inicialDe(base) : undefined}
            aprobadas={aprobadas.map(inicialDe)}
            onCambiarOtra={elige ? setEditando : undefined}
            ventana={datos.ventana}
            jornada={datos.jornada}
            textoBoton="Enviar a mi líder de equipo"
            enviando={enviando}
            onEnviar={(e) => void enviar(e)}
          />
        </div>
      )}
    </div>
  );
}

function enPalabras(f: Fila): string[] {
  const { semana, excepciones } = desdeBloques(f.disponibilidad_bloques);
  return resumenEnPalabras(semana, excepciones);
}

const cuando = (f: Fila) => `Desde el ${diaMes(f.vigente_desde)}${f.vigente_hasta ? ` hasta el ${diaMes(f.vigente_hasta)}` : ", sin fecha de fin"}.`;

function LoAprobado({ titulo, fila, alCambiar }: { titulo: string; fila: Fila; alCambiar?: () => void }) {
  return (
    <div className="flex flex-col gap-1 rounded-control bg-hueso p-3 text-sm">
      <span className="text-xs font-medium uppercase tracking-wide text-taupe">{titulo}</span>
      {enPalabras(fila).map((l) => <span key={l}>{l}</span>)}
      <span className="text-taupe">
        {cuando(fila)}
        {fila.horario_fijo ? " Tu horario es fijo: la sugerencia de turnos no lo mueve." : ""}
      </span>
      {alCambiar && <Boton tamano="sm" className="mt-1 min-h-11 self-start" aria-label={`Cambiar: ${titulo}`} onClick={alCambiar}>Cambiar</Boton>}
    </div>
  );
}
