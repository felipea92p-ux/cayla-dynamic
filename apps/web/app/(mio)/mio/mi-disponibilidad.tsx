"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { fechaLima, hoyLima } from "@cayla-dynamic/shared";
import { Boton } from "@/components/ui/boton";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Insignia } from "@/components/ui/insignia";
import { Pista } from "@/components/ui/pista";
import { Cargando } from "@/components/cargando";
import { useToast } from "@/components/toast";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { EditorDisponibilidad, type EnvioDisponibilidad } from "@/components/disponibilidad/editor-disponibilidad";
import { ResumenCorto } from "@/components/disponibilidad/resumen-corto";
import { desdeBloques, diaMes, inicialDe, queHay, vigenciaCorta, type FilaDisponibilidad, type Ventana } from "@/lib/disponibilidad";

/**
 * «Mi disponibilidad», en «Lo mío», grupo Asistencia (0584).
 *
 * QUÉ PROMETE · que la colaboradora diga qué días u horas no puede trabajar,
 *               por qué y desde cuándo, y que lo mande a su líder de equipo.
 *               Muestra lo que está vigente (aprobado), todo lo aprobado que
 *               está por empezar, lo que espera y lo que su líder quiere
 *               conversar. La jornada la ve, no la cambia.
 *               Mientras marca se ve solo el formulario: lo aprobado y lo mandado, que estaban encima, lo empujaban fuera de la pantalla.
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
  const seccion = useRef<HTMLDivElement>(null);
  const alComienzo = () => seccion.current?.scrollIntoView({ block: "start" });

  // Al abrir el formulario, la pantalla va a él: en el teléfono quedaba debajo de su ficha y de los pendientes.
  useEffect(() => { if (editando !== null) seccion.current?.scrollIntoView({ block: "start" }); }, [editando]);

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

  const marco = (contenido: ReactNode, salir?: ReactNode) => (
    <div ref={seccion} className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <h2 className="flex items-center font-serif text-lg">
          Mi disponibilidad
          <Pista sobre="tu disponibilidad">
            Dices qué días u horas no puedes trabajar. Va a tu líder de equipo, que la aprueba o la conversa contigo; hasta entonces, tus turnos siguen igual. Tu
            jornada la fija Desarrollo Organizacional en tu contrato.
          </Pista>
        </h2>
        {salir}
      </div>
      {contenido}
    </div>
  );
  if (error) return marco(<BannerAviso variante="informativo" enLinea>{error}</BannerAviso>);
  if (!datos) return marco(<Cargando />);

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
    alComienzo();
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
  const vencida = !!pendiente?.vigente_hasta && pendiente.vigente_hasta < hoy;

  const cambiar = (f: Fila, texto = "Cambiar") => <Boton tamano="sm" className="min-h-11" onClick={() => setEditando(f.id)}>{texto}</Boton>;

  if (mostrarEditor) return marco(
    <>
      {conversar && <LoQueRespondio fila={conversar} />}
      {pendiente && <p className="text-sm text-taupe">Al enviar, reemplaza la que mandaste el {diaMes(fechaLima(pendiente.creada_at))}.</p>}
      <div data-tour="mio-disponibilidad-editor">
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
    </>,
    editando !== null && <Boton variante="enlace" className="min-h-11 text-sm" onClick={() => setEditando(null)}>Salir sin enviar</Boton>,
  );

  return marco(
    <>
      {conversar && <LoQueRespondio fila={conversar}>{cambiar(conversar, "Ajustarla")}</LoQueRespondio>}

      {pendiente && (
        <LoQueDije fila={pendiente} estado={vencida ? "Venció" : "Por aprobar"} tono={vencida ? "advertencia" : "informativo"}
          nota={vencida ? "No te respondieron a tiempo: manda la de ahora." : undefined}>
          {cambiar(pendiente)}
          <Boton tamano="sm" className="min-h-11" onClick={() => void retirar(pendiente.id)}>Retirar</Boton>
        </LoQueDije>
      )}

      {aprobadas.map((f) => {
        const estado = f === vigente ? "Rige hoy" : "Aprobada";
        return (
          <LoQueDije key={f.id} fila={f} estado={estado} tono="positivo">
            {!pendiente && !conversar && <Boton tamano="sm" className="min-h-11" aria-label={`Cambiar: ${estado}, ${vigenciaCorta(f.vigente_desde, f.vigente_hasta).toLowerCase()}`} onClick={() => setEditando(f.id)}>Cambiar</Boton>}
          </LoQueDije>
        );
      })}
    </>,
  );
}

/** Lo que su líder quiere conversar, con lo que ella mandó. Se queda a la vista mientras lo ajusta: es a lo que está respondiendo. */
function LoQueRespondio({ fila, children }: { fila: Fila; children?: ReactNode }) {
  return (
    <BannerAviso variante="advertencia" enLinea>
      <div className="flex flex-col items-start gap-1">
        <b className="font-medium">Tu líder de equipo quiere conversarlo</b>
        <span>«{fila.respuesta}»</span>
        <div className="text-taupe">Mandaste: <Dicho fila={fila} /></div>
        {children}
      </div>
    </BannerAviso>
  );
}

function Dicho({ fila }: { fila: Fila }) {
  const { semana, excepciones } = desdeBloques(fila.disponibilidad_bloques);
  return <ResumenCorto semana={semana} excepciones={excepciones} quien="tu" />;
}

/** Una de las suyas: en qué está, desde cuándo, qué dijo y lo que puede hacer con ella. La que espera y la que rige se leen igual. */
function LoQueDije({ fila, estado, tono, nota, children }: {
  fila: Fila; estado: string; tono: "positivo" | "informativo" | "advertencia"; nota?: string; children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-control bg-hueso p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <Insignia variante={tono}>{estado}</Insignia>
        <span className="text-taupe">{vigenciaCorta(fila.vigente_desde, fila.vigente_hasta)}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-40">
          <Dicho fila={fila} />
          {fila.horario_fijo && <p className="text-taupe">Horario fijo<Pista sobre="horario fijo">Conservas tu horario de siempre: la sugerencia de turnos no lo mueve.</Pista></p>}
          {nota && <p className="text-taupe">{nota}</p>}
        </div>
        <div className="flex gap-2 empty:hidden">{children}</div>
      </div>
    </div>
  );
}
