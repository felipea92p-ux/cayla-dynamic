"use client";

// «LAS PANTALLAS SE ENTERAN AL INSTANTE» (2026-11-07, tiempo real lote 1, migración 0604).
//
// QUÉ PROMETE
//   `useAlDia(temas, ponerseAlDia)` llama a `ponerseAlDia` cuando la base avisa que cambió uno de esos temas: medio
//   segundo después de que alguien guardó, en otra pestaña, otra computadora u otra sede. Y también cuando el aviso
//   pudo perderse —al reconectarse el canal, al volver a mirar la pestaña— y cada 5 min como respaldo.
//   `ponerseAlDia` tiene que ser una lectura EN SILENCIO: sin el «Cargando…» que borra la pantalla y sin un aviso de
//   error cada vez. Si devuelve `false` («ahora no pude», p. ej. porque hay otra carga en curso), se reintenta al
//   segundo: un aviso nunca se da por leído si no se leyó.
//   `ponerseAlDia` recibe QUÉ pudo cambiar (`Cambio`): los temas que avisaron desde la última lectura y, si se
//   volvió a la pestaña o tocó el respaldo, desde cuándo ya no vale lo leído. Casi todas las pantallas lo ignoran y
//   releen lo suyo entero. La que tiene muchas fuentes —el menú con la Bandeja— relee solo las que dependen de
//   esos temas y las que ya están viejas (`leePorTema`).
//
// QUÉ ASUME
//   * El aviso no trae datos (0604): dice CUÁNDO leer, nunca QUÉ. La pantalla vuelve a leer por sus funciones de
//     siempre, que son las que revisan permisos. Si algún día un aviso trajera la fila, esa fila no se pintaría.
//   * El websocket se cae sin avisar: la Mac mini se duerme, el wifi de la tienda parpadea, el navegador congela una
//     pestaña de fondo. Por eso nunca se confía solo en él.
//
// LO QUE NO HACE, A PROPÓSITO
//   * No lee encima de alguien que está escribiendo: espera a que suelte el campo. La meta de cobertura se guarda al
//     salir del campo; leer antes le pisaría lo que tecleó.
//   * No lee con la pestaña escondida, porque nadie la mira: lo anota y lee al volver. El 2026-10-30 tres pestañas
//     ocultas de un terminal hacían el 78 % de las lecturas de marcajes de todo el sistema.
//   * No lee diez veces seguidas: los avisos que llegan juntos se leen una vez, y nunca más de una vez por segundo.
//   * No da por leído TODO cuando solo se leyó una parte. Con `leePorTema`, el respaldo y la vuelta a la pestaña ya
//     no preguntan «¿se leyó algo hace poco?» sino que le pasan a la pantalla desde cuándo no vale lo leído, y ella
//     relee cada parte que sea más vieja que eso. Sin esto, una sede que marca cada dos minutos dejaría sin releer
//     para siempre lo que todavía no avisa (solicitudes, contratos, seguros…), que solo se pone al día con el
//     respaldo. Y al revés: lo que un aviso releyó hace un minuto no se vuelve a pedir porque tocó el respaldo.
//
// Reemplaza a `lib/admin/turnos-al-dia.ts` (2026-11-02), que hacía lo mismo en Turnos con un aviso entre pestañas del
// mismo navegador y una relectura cada minuto. Aquel archivo decía que si un minuto dejaba de bastar, el paso
// siguiente era Realtime: es esto.

import { useEffect, useRef, useState } from "react";
import { REALTIME_SUBSCRIBE_STATES } from "@supabase/supabase-js";
import { createAdminSupabaseClient, type ClienteCayla } from "@cayla-dynamic/database";

/**
 * Los temas que avisa la base. La verdad está en la base —los triggers de la 0604 y quién puede escuchar cada uno en
 * `fn_tiempo_real_puede_escuchar`—; `tests/tiempo-real.test.ts` compara esta lista con la de esa función.
 */
export const TEMAS = ["asistencia", "horarios", "personas"] as const;
export type Tema = (typeof TEMAS)[number];

/** El respaldo: cada cuánto se vuelve a leer si en ese rato no llegó ningún aviso. */
export const RESPALDO_MS = 5 * 60_000;
/** Cuánto se espera para juntar los avisos que llegan casi a la vez (un guardado que toca dos temas). */
export const ESPERA_RAFAGA_MS = 250;
/** Nunca más de una lectura por segundo, aunque los avisos no paren. */
export const MINIMO_ENTRE_LECTURAS_MS = 1_000;
/** Al volver a la pestaña se lee si la última lectura fue hace al menos esto. */
export const MINIMO_AL_VOLVER_MS = 5_000;
/** Un canal sin nadie que lo escuche se cierra pasado este rato: así navegar entre pantallas no lo cierra y lo reabre. */
export const CIERRE_DIFERIDO_MS = 30_000;
/**
 * Cada cuánto mira una pantalla que lee por tema si alguna de sus partes ya necesita el respaldo. Cada parte tiene
 * su edad —la releyó un aviso hace un minuto, o nadie desde hace cuatro—, así que no hay UN momento en que toque:
 * se mira cada minuto y se relee lo que cumpliría el plazo antes de la mirada siguiente. Así ninguna parte pasa de
 * `RESPALDO_MS` con la pantalla a la vista (la Bandeja pinta al instante con lo que tenga menos de eso).
 */
export const REVISION_DEL_RESPALDO_MS = 60_000;

/** Qué pudo cambiar desde la última lectura. */
export interface Cambio {
  /**
   * Los temas que avisaron, o cuyo canal acaba de quedar escuchando (ahí pudo perderse un aviso de ESE tema).
   * Lo que depende de ellos hay que leerlo de aquí en adelante.
   */
  temas: readonly Tema[];
  /**
   * Si no es `null`, además pudo cambiar cualquier cosa —se volvió a la pestaña, tocó el respaldo— y lo que se
   * leyó ANTES de este instante ya no vale. Quien relee todo siempre no necesita mirarlo; quien lee por partes
   * relee solo las más viejas que esto.
   */
  desde: number | null;
}

/** Lo que contesta `ponerseAlDia`. `false`: «ahora no pude», se reintenta. Cualquier otra cosa: leyó. */
export type ResultadoDeLeer = void | boolean;

// ─── Cuándo leer (puro, probado en tests/tiempo-real.test.ts) ────────────────────────────────────────────────────

export interface EstadoLectura {
  /** Hay un cambio avisado (o posible) que todavía no se leyó. */
  pendiente: boolean;
  visible: boolean;
  escribiendo: boolean;
  ahora: number;
  ultimaLectura: number;
}

/**
 * En cuántos milisegundos leer, o `null` si toca esperar: nada pendiente, la pestaña escondida o alguien
 * escribiendo. Esperar no pierde nada: queda pendiente, y volver a la pestaña o soltar el campo lo retoma.
 */
export function cuandoLeer(e: EstadoLectura): number | null {
  if (!e.pendiente || !e.visible || e.escribiendo) return null;
  return Math.max(ESPERA_RAFAGA_MS, MINIMO_ENTRE_LECTURAS_MS - (e.ahora - e.ultimaLectura));
}

/** Al volver a mirar la pestaña: ¿pudo haberse perdido algo? Solo si la última lectura no fue recién. */
export function alVolverHayQueLeer(ahora: number, ultimaLectura: number): boolean {
  return ahora - ultimaLectura >= MINIMO_AL_VOLVER_MS;
}

/** El respaldo solo lee si en todo ese rato no se leyó por otro motivo. */
export function tocaElRespaldo(ahora: number, ultimaLectura: number, respaldoMs = RESPALDO_MS): boolean {
  return ahora - ultimaLectura >= respaldoMs - 1_000;
}

/**
 * Junta lo que ya estaba pendiente con lo que llega: los temas de los dos, y el «desde» más exigente (el más
 * reciente). `undefined` es «nada pendiente».
 */
export function juntarCambios(pendiente: Cambio | undefined, llega: Cambio): Cambio {
  if (pendiente === undefined) return { temas: [...new Set(llega.temas)], desde: llega.desde };
  return {
    temas: [...new Set([...pendiente.temas, ...llega.temas])],
    desde: pendiente.desde === null ? llega.desde : llega.desde === null ? pendiente.desde : Math.max(pendiente.desde, llega.desde),
  };
}

/** Cada cuánto se mira si toca el respaldo: ver `REVISION_DEL_RESPALDO_MS`. Quien relee todo siempre lo mira a su ritmo de antes. */
export function cadaCuantoRevisarElRespaldo(respaldoMs: number, leePorTema: boolean): number {
  return leePorTema ? Math.min(respaldoMs, REVISION_DEL_RESPALDO_MS) : respaldoMs;
}

/** ¿Hay un campo de texto con el cursor adentro? Un botón o una casilla no cuentan: ahí no se escribe. */
export function hayCampoEnUso(): boolean {
  if (typeof document === "undefined") return false;
  const el = document.activeElement;
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  if (el instanceof HTMLInputElement) return !["button", "checkbox", "radio", "submit", "reset"].includes(el.type);
  return el instanceof HTMLElement && el.isContentEditable;
}

// ─── Los canales: uno por tema y por cliente, compartido por todas las pantallas que lo escuchan ───────────────

/** Lo que este archivo usa del cliente de Supabase. Las pruebas lo imitan sin levantar nada. */
export type ClienteTiempoReal = Pick<ClienteCayla, "channel" | "removeChannel">;

/**
 * Cómo está el canal, para que una pantalla que promete «en vivo» no mienta. `conectando` es el primer instante (o un
 * reintento después de un corte); `sin_conexion`, un corte que la librería está reintentando, o un tema que esta
 * sesión no puede escuchar.
 */
export type Conexion = "conectando" | "conectado" | "sin_conexion";

export interface Escucha {
  /** Llegó un aviso: algo cambió. */
  alAviso: () => void;
  /** El canal quedó escuchando (la primera vez, o de nuevo tras un corte): pudo cambiar algo sin que llegara aviso. */
  alConectar: () => void;
  /** Cambió el estado del canal. Se llama también al empezar a escuchar, con el estado que ya tenía. */
  alCambiarConexion?: (estado: Conexion) => void;
}

interface Canal {
  canal: ReturnType<ClienteTiempoReal["channel"]>;
  escuchas: Set<Escucha>;
  cierre: ReturnType<typeof setTimeout> | null;
  conexion: Conexion;
}

const canalesPorCliente = new WeakMap<ClienteTiempoReal, Map<Tema, Canal>>();
const negadosPorCliente = new WeakMap<ClienteTiempoReal, Set<Tema>>();

/**
 * Empieza a escuchar un tema; devuelve cómo dejar de escucharlo. Todas las pantallas que escuchan el mismo tema con
 * el mismo cliente comparten UN canal: el websocket es uno por pestaña, y cada canal más es una unión que Realtime
 * cobra y limita.
 *
 * Cada vez que el canal queda escuchando —también la PRIMERA— avisa `alConectar`: entre que la pantalla leyó y que el
 * canal quedó abierto pudo guardarse algo, y ese aviso nunca llegó. Como el canal sobrevive a navegar (se cierra
 * diferido), eso pasa una vez por sesión, no en cada pantalla.
 *
 * Si la base dice que esta sesión no puede escuchar el tema (`fn_tiempo_real_puede_escuchar`), no se reintenta: la
 * pantalla sigue con su respaldo, que es lo mismo que tenía antes del tiempo real.
 */
export function escucharTema(cliente: ClienteTiempoReal, tema: Tema, escucha: Escucha): () => void {
  if (negadosPorCliente.get(cliente)?.has(tema)) {
    escucha.alCambiarConexion?.("sin_conexion");
    return () => {};
  }
  let canales = canalesPorCliente.get(cliente);
  if (!canales) {
    canales = new Map();
    canalesPorCliente.set(cliente, canales);
  }
  const mapa = canales;
  let c = mapa.get(tema);
  if (!c) {
    const nuevo: Canal = {
      canal: cliente.channel(`dynamic:${tema}`, { config: { private: true } }),
      escuchas: new Set(),
      cierre: null,
      conexion: "conectando",
    };
    const cambiar = (conexion: Conexion) => {
      if (nuevo.conexion === conexion) return;
      nuevo.conexion = conexion;
      for (const e of [...nuevo.escuchas]) e.alCambiarConexion?.(conexion);
    };
    nuevo.canal
      .on("broadcast", { event: "cambio" }, () => {
        for (const e of [...nuevo.escuchas]) e.alAviso();
      })
      .subscribe((estado, error) => {
        if (estado === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) {
          cambiar("conectado");
          for (const e of [...nuevo.escuchas]) e.alConectar();
          return;
        }
        cambiar("sin_conexion");
        if (estado === REALTIME_SUBSCRIBE_STATES.CHANNEL_ERROR && /unauthorized/i.test(error?.message ?? "")) {
          let negados = negadosPorCliente.get(cliente);
          if (!negados) {
            negados = new Set();
            negadosPorCliente.set(cliente, negados);
          }
          negados.add(tema);
          if (mapa.get(tema) === nuevo) mapa.delete(tema);
          void cliente.removeChannel(nuevo.canal);
        }
        // Un corte (CLOSED, TIMED_OUT, otro CHANNEL_ERROR) lo reintenta la librería sola; al volver, SUBSCRIBED.
      });
    mapa.set(tema, nuevo);
    c = nuevo;
  }
  const canal = c;
  if (canal.cierre !== null) {
    clearTimeout(canal.cierre);
    canal.cierre = null;
  }
  canal.escuchas.add(escucha);
  escucha.alCambiarConexion?.(canal.conexion);

  return () => {
    canal.escuchas.delete(escucha);
    if (canal.escuchas.size > 0 || canal.cierre !== null) return;
    canal.cierre = setTimeout(() => {
      canal.cierre = null;
      if (canal.escuchas.size > 0 || mapa.get(tema) !== canal) return;
      mapa.delete(tema);
      void cliente.removeChannel(canal.canal);
    }, CIERRE_DIFERIDO_MS);
  };
}

// ─── El ritmo: cuándo se lee y con qué, sin React ni navegador (probado en tests/tiempo-real.test.ts) ────────────

export interface OpcionesDelRitmo {
  /** La lectura de la pantalla. Recibe qué pudo cambiar. */
  leer: (cambio: Cambio) => ResultadoDeLeer;
  /** ¿La pestaña está a la vista? */
  visible: () => boolean;
  /** ¿Alguien está escribiendo en un campo? */
  escribiendo: () => boolean;
  respaldoMs?: number;
  /** Ver `OpcionesAlDia.leePorTema`. */
  leePorTema?: boolean;
}

export interface RitmoDeLectura {
  /** Llegó un aviso de ese tema, o su canal quedó escuchando: pudo cambiar lo que depende de él. */
  avisar(tema: Tema): void;
  /** La pestaña volvió a verse: si lo último leído no fue recién, pudo perderse cualquier cosa. */
  alVolver(): void;
  /** Algo que frenaba la lectura dejó de frenarla (soltaron el campo): si había algo pendiente, se lee. */
  reintentar(): void;
  /** Mira si toca el respaldo, y si toca lo deja pendiente. */
  revisarRespaldo(): void;
  /** La pantalla se fue: no se lee más. */
  detener(): void;
}

/**
 * Lo que decide `useAlDia`, sin React: junta los avisos de una ráfaga en UNA lectura, nunca lee con la pestaña
 * escondida ni encima de quien escribe ni más de una vez por segundo, y reintenta lo que no se pudo leer.
 *
 * Lo pendiente no es un sí o un no: es QUÉ pudo cambiar (`Cambio`). Tres avisos de asistencia y uno de horarios en
 * un instante son una lectura con esos dos temas; si mientras tanto toca el respaldo, se le suma su «desde».
 */
export function crearRitmoDeLectura(opciones: OpcionesDelRitmo): RitmoDeLectura {
  const { leer, visible, escribiendo, respaldoMs = RESPALDO_MS, leePorTema = false } = opciones;
  let ultimaLectura = Date.now(); // la pantalla acaba de leer por su cuenta al montarse
  let pendiente: Cambio | undefined;
  let temporizador: ReturnType<typeof setTimeout> | null = null;
  let detenido = false;

  const estado = (): EstadoLectura => ({
    pendiente: pendiente !== undefined,
    visible: visible(),
    escribiendo: escribiendo(),
    ahora: Date.now(),
    ultimaLectura,
  });
  const programar = () => {
    if (detenido || temporizador !== null) return;
    const en = cuandoLeer(estado());
    if (en === null) return;
    temporizador = setTimeout(() => {
      temporizador = null;
      // Mientras esperaba pudo esconderse la pestaña o empezar alguien a escribir: entonces sigue pendiente.
      if (pendiente === undefined || cuandoLeer(estado()) === null) return;
      const cambio = pendiente;
      pendiente = undefined;
      ultimaLectura = Date.now();
      if (leer(cambio) === false) marcar(cambio); // no pudo leer: sigue pendiente lo mismo y se reintenta al segundo
    }, en);
  };
  function marcar(cambio: Cambio) {
    pendiente = juntarCambios(pendiente, cambio);
    programar();
  }

  return {
    avisar: (tema) => marcar({ temas: [tema], desde: null }),
    alVolver() {
      const ahora = Date.now();
      if (leePorTema) {
        // La pantalla decide parte por parte: lo que tenga menos de `MINIMO_AL_VOLVER_MS` no se vuelve a pedir.
        marcar({ temas: [], desde: ahora - MINIMO_AL_VOLVER_MS });
        return;
      }
      if (alVolverHayQueLeer(ahora, ultimaLectura)) pendiente = juntarCambios(pendiente, { temas: [], desde: ahora });
      programar();
    },
    reintentar: programar,
    revisarRespaldo() {
      if (!visible()) return;
      const ahora = Date.now();
      // Quien lee por tema: lo que cumpliría el plazo antes de la próxima mirada se relee en esta. Lo leído justo
      // después de una mirada cae en la quinta (a los 5 min); lo que releyó un aviso a destiempo, entre los 4 y los 5.
      if (leePorTema) marcar({ temas: [], desde: ahora - respaldoMs + cadaCuantoRevisarElRespaldo(respaldoMs, true) });
      else if (tocaElRespaldo(ahora, ultimaLectura, respaldoMs)) marcar({ temas: [], desde: ahora });
    },
    detener() {
      detenido = true;
      if (temporizador !== null) clearTimeout(temporizador);
      temporizador = null;
    },
  };
}

// ─── El hook ───────────────────────────────────────────────────────────────────────────────────────────────────

export interface OpcionesAlDia {
  /** Apagado no escucha ni relee (p. ej. mientras no hay sede elegida). */
  activo?: boolean;
  /** Cada cuánto se relee si no llegó ningún aviso. Una pantalla que lee algo que todavía no avisa lo baja. */
  respaldoMs?: number;
  /** El del panel, salvo que se diga otro (el terminal tiene su propia sesión). */
  cliente?: ClienteTiempoReal;
  /**
   * Esta pantalla usa el `Cambio` que recibe: ante un aviso relee SOLO lo que depende de esos temas, y lleva la
   * edad de cada una de sus partes. Entonces haber leído algo hace poco no dice nada de lo demás, y este hook deja
   * de decidir por ella: al volver a la pestaña y cada minuto le pasa `desde`, y ella relee lo que sea más viejo.
   * Apagado —lo de siempre—, toda lectura es de todo y el respaldo se mide desde la última.
   */
  leePorTema?: boolean;
}

/**
 * Mantiene una pantalla al día: relee en silencio cuando la base avisa un cambio de `temas`, cuando el canal se
 * (re)conecta, al volver a la pestaña y con el respaldo. Ver el encabezado de este archivo. Devuelve cómo está el
 * canal, para la pantalla que muestra «en vivo».
 */
export function useAlDia(
  temas: readonly Tema[],
  ponerseAlDia: (cambio: Cambio) => ResultadoDeLeer,
  opciones: OpcionesAlDia = {},
): Conexion {
  const { activo = true, respaldoMs = RESPALDO_MS, cliente, leePorTema = false } = opciones;
  const [conexion, setConexion] = useState<Conexion>("conectando");
  const ultima = useRef(ponerseAlDia);
  useEffect(() => {
    ultima.current = ponerseAlDia;
  });
  const clave = [...new Set(temas)].sort().join(",");

  useEffect(() => {
    if (!activo) return;
    const sb = cliente ?? createAdminSupabaseClient();
    const ritmo = crearRitmoDeLectura({
      leer: (cambio) => ultima.current(cambio),
      visible: () => document.visibilityState === "visible",
      escribiendo: hayCampoEnUso,
      respaldoMs,
      leePorTema,
    });

    const porTema = new Map<Tema, Conexion>();
    const dejar = clave
      .split(",")
      .filter((t): t is Tema => (TEMAS as readonly string[]).includes(t))
      .map((tema) => escucharTema(sb, tema, {
        alAviso: () => ritmo.avisar(tema),
        // Entre que la pantalla leyó y que este canal quedó abierto pudo perderse un aviso DE ESTE TEMA.
        alConectar: () => ritmo.avisar(tema),
        alCambiarConexion: (estado) => {
          porTema.set(tema, estado);
          setConexion(conexionDeTodos([...porTema.values()]));
        },
      }));

    const alVolver = () => {
      if (document.visibilityState !== "visible") return;
      ritmo.alVolver();
    };
    // `focusout` llega antes de que el foco se mueva: se mira en la vuelta siguiente, cuando ya soltó el campo.
    const alSoltarCampo = () => {
      setTimeout(ritmo.reintentar, 0);
    };
    const respaldo = setInterval(ritmo.revisarRespaldo, cadaCuantoRevisarElRespaldo(respaldoMs, leePorTema));

    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);
    document.addEventListener("focusout", alSoltarCampo);
    return () => {
      for (const d of dejar) d();
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
      document.removeEventListener("focusout", alSoltarCampo);
      clearInterval(respaldo);
      ritmo.detener();
    };
  }, [activo, clave, respaldoMs, cliente, leePorTema]);

  return conexion;
}

/** Varios temas juntos: basta uno cortado para que la pantalla no pueda decir «al instante». */
export function conexionDeTodos(estados: Conexion[]): Conexion {
  if (estados.includes("sin_conexion")) return "sin_conexion";
  if (estados.length > 0 && estados.every((e) => e === "conectado")) return "conectado";
  return "conectando";
}
