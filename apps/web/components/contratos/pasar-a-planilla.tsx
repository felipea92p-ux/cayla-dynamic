"use client";

// ============================================================================
// «Pasa a planilla»: el paso guiado de la pestaña de honorarios (0639)
// ============================================================================
// QUÉ PROMETE
//   Que Desarrollo Organizacional pase a alguien de recibo por honorarios a
//   planilla eligiendo entre las fechas que la base dice que son posibles, cada
//   una con lo que implica para el pago, y que vea en qué está cada pase.
//
// QUÉ ASUME
//   Que las fechas y las reglas las decide la base (`fn_pase_a_planilla_*`).
//   Aquí no hay un campo de fecha libre a propósito: el sistema paga cada
//   periodo entero con un solo vínculo, así que una fecha a mitad de periodo
//   no existe como opción. Lo que no se puede elegir no se puede elegir mal.
//
// POR QUÉ VIVE EN SU ARCHIVO
//   `honorarios.tsx` habla del contrato de locación; esto habla de dejar de
//   tenerlo. Se tocan en un solo punto: el panel de la persona.
// ============================================================================

import { useCallback, useEffect, useState } from "react";
import type { ClienteCayla } from "@cayla-dynamic/database";
import { fechaLima } from "@cayla-dynamic/shared";
import { Cargando } from "@/components/cargando";
import { AreaTexto } from "@/components/ui/area-texto";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { cx } from "@/components/ui/cx";
import { Insignia } from "@/components/ui/insignia";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { isoADiaMesAnio } from "@/lib/admin/planilla/formato";
import {
  bloqueoDeOpcion,
  consecuenciaDeOpcion,
  cuandoSeAplica,
  ESTADO_PASE,
  paseAbierto,
  situacionDelPase,
  textoContratoDelPase,
  type ContratoDelPase,
  tituloDeOpcion,
  type FilaPase,
  type OpcionDePase,
} from "@/lib/admin/pase-a-planilla";

/**
 * Los pases a planilla: los abiertos y los aplicados en los últimos 14 días. Vive fuera de la pestaña porque la
 * página de Contratos también los necesita. Un fallo NO se ve como «ninguno»: se devuelve aparte.
 */
export function usePasesAPlanilla(supabase: ClienteCayla) {
  const [filas, setFilas] = useState<FilaPase[]>([]);
  const [fallo, setFallo] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    const { data, error } = await supabase.rpc("fn_pases_a_planilla_tablero");
    setFilas((data as FilaPase[] | null) ?? []);
    setFallo(error ? mensajeDeError(error, "consultar los pases a planilla") : null);
  }, [supabase]);

  // `recargar` solo pone estado después de su `await`: no hay renders en cascada.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void recargar(); }, [recargar]);

  return { filas, fallo, recargar };
}

export type PasesAPlanilla = ReturnType<typeof usePasesAPlanilla>;

const dia = (iso: string) => isoADiaMesAnio(iso);
const diaDe = (instante: string) => isoADiaMesAnio(fechaLima(instante));

/**
 * La sección de la pestaña: quién tiene un pase programado y en qué está, y quién pasó hace poco. Lo segundo es
 * para quien no estuvo mirando: un pase puede aplicarse solo, de madrugada.
 */
/** El contrato de trabajo de quien pasa a planilla: cómo va, y abrir el generador con esa persona. */
export type ContratoDeTrabajoDelPase = {
  de: (pase: FilaPase) => ContratoDelPase;
  alGenerar: (personaId: string) => void;
};

export function PasesDeLaPestana({
  pases, contratoDeTrabajo, alAbrir,
}: {
  pases: PasesAPlanilla;
  contratoDeTrabajo: ContratoDeTrabajoDelPase;
  /** Abre el panel de esa persona. `null` si ya no está en la lista de honorarios. */
  alAbrir: ((personaId: string, el: HTMLElement) => void) | null;
}) {
  const abiertos = pases.filas.filter(paseAbierto);
  const aplicados = pases.filas.filter((p) => !paseAbierto(p));

  if (pases.fallo) {
    return (
      <BannerAviso enLinea role="alert" variante="alerta" titulo="No se pudieron consultar los pases a planilla.">
        Puede haber alguno programado que aquí no se ve. ({pases.fallo}){" "}
        <Boton variante="enlace" className="text-sm" onClick={() => void pases.recargar()}>Reintentar</Boton>
      </BannerAviso>
    );
  }
  if (abiertos.length === 0 && aplicados.length === 0) return null;

  return (
    <section aria-label="Pasan a planilla">
      <h2 className="mb-1 flex flex-wrap items-baseline gap-2 font-serif text-lg">
        Pasan a planilla
        {abiertos.length > 0 && (
          <span className="font-sans text-xs font-normal text-taupe">
            {abiertos.length} {abiertos.length === 1 ? "pase programado" : "pases programados"}
          </span>
        )}
      </h2>
      <p className="mb-2 text-xs text-taupe">
        {abiertos.length > 0
          ? "Siguen por honorarios hasta que su pase se aplique. Cada periodo se paga entero con un solo vínculo."
          : "Ya están en planilla. Se quedan en esta lista catorce días, para que se vea que el pase se hizo."}
      </p>
      <TarjetaInfo className="overflow-hidden p-0 sm:p-0">
        <ul className="divide-y divide-sand">
          {abiertos.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={(e) => alAbrir?.(p.persona_id, e.currentTarget)}
                disabled={alAbrir === null}
                className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-3 text-left transition-colors duration-150 hover:bg-crema/60"
              >
                <span className="min-w-0">
                  <span className="block font-medium text-tinta sm:truncate">{p.persona}</span>
                  <span className="block text-xs text-taupe">
                    Desde el {dia(p.desde)} · {p.sede} · {situacionDelPase(p)}
                  </span>
                </span>
                <Insignia variante={ESTADO_PASE[p.estado].variante} tamano="sm">{ESTADO_PASE[p.estado].texto}</Insignia>
              </button>
            </li>
          ))}
          {aplicados.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-3">
              <span className="min-w-0">
                <span className="block font-medium text-tinta sm:truncate">{p.persona}</span>
                <span className="block text-xs text-taupe">
                  Por planilla desde el {dia(p.desde)} · {p.sede}
                  {p.aplicado_at && ` · se aplicó el ${diaDe(p.aplicado_at)}`}
                  {p.aplicado_solo && ", sola"}
                </span>
                <span className="block text-xs text-taupe">
                  {textoContratoDelPase(contratoDeTrabajo.de(p))}{" "}
                  {contratoDeTrabajo.de(p) === "falta" && (
                    <Boton variante="enlace" className="text-xs" onClick={() => contratoDeTrabajo.alGenerar(p.persona_id)}>
                      Generar su contrato de trabajo
                    </Boton>
                  )}
                </span>
              </span>
              <Insignia variante={ESTADO_PASE.aplicado.variante} tamano="sm">{ESTADO_PASE.aplicado.texto}</Insignia>
            </li>
          ))}
        </ul>
      </TarjetaInfo>
    </section>
  );
}

/** El pase ya programado de una persona, dentro de su panel: en qué está, y cancelarlo. */
export function PaseProgramado({
  supabase, pase, contratoDeTrabajo, alOcupar, alCambiar, alAplicar,
}: {
  supabase: ClienteCayla;
  pase: FilaPase;
  contratoDeTrabajo: ContratoDeTrabajoDelPase;
  alOcupar: (ocupado: boolean) => void;
  /** Avisa que el pase cambió, con el texto para el aviso. */
  alCambiar: (texto: string) => void;
  /** Avisa que el pase se aplicó: la persona ya no cobra por honorarios. */
  alAplicar: (texto: string) => void;
}) {
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const estado = ESTADO_PASE[pase.estado];
  const faltaMotivo = motivo.trim().length < 5;

  async function cancelar() {
    if (faltaMotivo) return;
    setError(null);
    setGuardando(true);
    alOcupar(true);
    const { error: e } = await supabase.rpc("fn_pase_a_planilla_cancelar", { p_id: pase.id, p_motivo: motivo.trim() });
    setGuardando(false);
    alOcupar(false);
    if (e) { setError(mensajeDeError(e, "cancelar el pase")); return; }
    alCambiar("Pase cancelado. Sigue por honorarios.");
  }

  async function aplicar() {
    setError(null);
    setGuardando(true);
    alOcupar(true);
    const { error: e } = await supabase.rpc("fn_pase_a_planilla_aplicar", { p_id: pase.id });
    setGuardando(false);
    alOcupar(false);
    // Si no se pudo, la base dice qué falta. Y el pase se relee: pudo aplicarlo otra persona en el mismo momento.
    if (e) { setError(mensajeDeError(e, "aplicar el pase")); alCambiar(""); return; }
    alAplicar(`${pase.persona} ya está en planilla, desde el ${dia(pase.desde)}.`);
  }

  return (
    <TarjetaInfo className="space-y-2 p-4 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-medium text-tinta">Pasa a planilla desde el {dia(pase.desde)}</p>
        <Insignia variante={estado.variante} tamano="sm">{estado.texto}</Insignia>
      </div>
      <p className="text-sm text-tinta">{situacionDelPase(pase)}</p>
      <p className="text-xs text-taupe">
        Programado por {pase.programado_por} el {diaDe(pase.programado_at)}. Su fecha de ingreso no cambia.
      </p>
      {/* Su contrato de trabajo se genera y se firma desde ya: empieza el día del pase. */}
      <p className="text-sm text-tinta">
        {textoContratoDelPase(contratoDeTrabajo.de(pase))}{" "}
        {contratoDeTrabajo.de(pase) === "falta" ? (
          <Boton variante="enlace" className="text-sm" onClick={() => contratoDeTrabajo.alGenerar(pase.persona_id)} disabled={guardando}>
            Generar su contrato de trabajo
          </Boton>
        ) : (
          <span className="text-taupe">Se ve en «Para atender» y en «Todos».</span>
        )}
      </p>
      {error && <BannerAviso enLinea role="alert">{error}</BannerAviso>}
      {cancelando ? (
        <div className="space-y-3 border-t border-sand pt-3">
          <AreaTexto
            etiqueta="Por qué se cancela"
            value={motivo}
            disabled={guardando}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej.: seguirá por honorarios hasta marzo"
          />
          {faltaMotivo && <p className="text-xs text-taupe">Escribe el motivo: queda anotado junto al pase.</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Boton tamano="sm" onClick={() => setCancelando(false)} disabled={guardando}>Volver</Boton>
            <Boton
              tamano="sm"
              variante="peligro"
              onClick={() => void cancelar()}
              disabled={faltaMotivo || guardando}
              cargando={guardando}
            >
              Cancelar el pase
            </Boton>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
          {pase.estado === "lista" && (
            <Boton tamano="sm" variante="primario" onClick={() => void aplicar()} disabled={guardando} cargando={guardando}>
              Aplicar ahora
            </Boton>
          )}
          <Boton variante="enlace" className="text-xs" onClick={() => setCancelando(true)} disabled={guardando}>
            Cancelar el pase
          </Boton>
        </div>
      )}
    </TarjetaInfo>
  );
}

/**
 * Programar el pase. Trae de la base las fechas posibles de esa persona y las muestra como opciones, cada una
 * con lo que se paga por cada vínculo y lo que hay que esperar. No nace con ninguna elegida: de esa elección
 * depende cómo se paga un mes, y tiene que ser un gesto de quien decide.
 */
export function FormPasarAPlanilla({
  supabase, personaId, persona, alCancelar, alOcupar, alProgramar, alAplicar,
}: {
  supabase: ClienteCayla;
  personaId: string;
  persona: string;
  alCancelar: () => void;
  alOcupar: (ocupado: boolean) => void;
  /** El pase quedó programado, esperando su fecha o el pago del periodo. */
  alProgramar: (texto: string) => void;
  /** El pase se aplicó en el acto: la persona ya no cobra por honorarios. */
  alAplicar: (texto: string) => void;
}) {
  const [opciones, setOpciones] = useState<OpcionDePase[] | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [elegida, setElegida] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const { data, error: e } = await supabase.rpc("fn_pase_a_planilla_opciones", { p_persona_id: personaId });
    setOpciones((data as OpcionDePase[] | null) ?? []);
    setFallo(e ? mensajeDeError(e, "consultar desde cuándo puede pasar a planilla") : null);
  }, [supabase, personaId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void cargar(); }, [cargar]);

  async function programar() {
    if (!elegida) return;
    setError(null);
    setGuardando(true);
    alOcupar(true);
    const { data, error: e } = await supabase.rpc("fn_pase_a_planilla_programar", { p_persona_id: personaId, p_desde: elegida });
    setGuardando(false);
    alOcupar(false);
    if (e) { setError(mensajeDeError(e, "programar el pase")); return; }
    // La base dice si lo aplicó en el acto: la pantalla no lo adivina por lo que mostraba la opción.
    if ((data as { aplicado?: boolean } | null)?.aplicado === true) {
      alAplicar(`${persona} ya está en planilla, desde el ${dia(elegida)}.`);
    } else {
      alProgramar(`Pase programado: ${persona} pasa a planilla desde el ${dia(elegida)}.`);
    }
  }

  if (opciones === null) return <Cargando />;

  // El botón dice lo que va a pasar: con esa fecha el vínculo cambia ahora, o queda esperando.
  const ahora = opciones.find((o) => o.desde === elegida)?.aplicable_hoy === true;

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-serif text-lg text-tinta">Pasa a planilla</h3>
        <p className="mt-1 max-w-prose text-sm text-taupe">
          El sistema paga cada periodo entero con un solo vínculo. Por eso {persona} solo puede empezar por planilla
          en una de estas fechas.
        </p>
      </div>

      {fallo ? (
        <BannerAviso enLinea role="alert" variante="alerta">
          {fallo}{" "}
          <Boton variante="enlace" className="text-sm" onClick={() => void cargar()}>Reintentar</Boton>
        </BannerAviso>
      ) : (
        <fieldset className="space-y-2" disabled={guardando}>
          <legend className="mb-2 text-sm font-medium text-tinta">¿Desde cuándo?</legend>
          {opciones.map((o) => {
            // Una fecha que solo bloquea la marca de pago de la persona se muestra igual: tiene salida, y esconderla
            // dejaría a quien decide preguntándose por qué no puede pasarla desde su primer día.
            const bloqueo = bloqueoDeOpcion(o);
            return (
              <label
                key={o.desde}
                className={cx(
                  "flex items-start gap-3 rounded-control border px-3 py-2.5",
                  bloqueo ? "border-sand bg-hueso" : "cursor-pointer",
                  !bloqueo && (elegida === o.desde ? "border-tinta bg-papel" : "border-sand bg-hueso"),
                )}
              >
                <input
                  type="radio"
                  name="pase-desde"
                  className="mt-1 size-4 shrink-0 accent-tinta"
                  checked={elegida === o.desde}
                  disabled={bloqueo !== null}
                  onChange={() => setElegida(o.desde)}
                />
                <span className="min-w-0 text-sm">
                  <span className={cx("block font-medium", bloqueo ? "text-taupe" : "text-tinta")}>{tituloDeOpcion(o)}</span>
                  {bloqueo ? (
                    <span className="block text-ambar">{bloqueo}</span>
                  ) : (
                    <>
                      <span className="block text-taupe">{consecuenciaDeOpcion(o)}</span>
                      <span className="mt-1 block text-xs text-taupe">{cuandoSeAplica(o)}</span>
                    </>
                  )}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}

      <p className="max-w-prose text-xs text-taupe">
        Su fecha de ingreso no cambia: CTS, gratificación, vacaciones y periodo de prueba cuentan desde su primer día.
        Al aplicarse el pase, su vínculo pasa a Planilla y la locación que siga abierta se termina la víspera (una
        generada sin firmar se anula).
      </p>

      {error && <BannerAviso enLinea role="alert">{error}</BannerAviso>}
      {!fallo && !elegida && <p className="text-xs text-taupe">Elige desde cuándo.</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Boton onClick={alCancelar} disabled={guardando}>Volver</Boton>
        <Boton
          variante="primario"
          onClick={() => void programar()}
          disabled={!elegida || guardando || fallo !== null}
          cargando={guardando}
        >
          {ahora ? "Pasar a planilla ahora" : "Programar el pase"}
        </Boton>
      </div>
    </div>
  );
}
