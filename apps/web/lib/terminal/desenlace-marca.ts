// ============================================================================
// desenlace-marca.ts — qué le dice el terminal a quien acaba de marcar
// ============================================================================
//
// EL CASO (Trujillo, 2026-12-02)
//   A las 16:11 una persona marcó en una Mac que había perdido su sesión (se
//   habían borrado los datos del navegador). El envío volvió con «sin sesión» y
//   guardar la marca en la cola local también falló. La pantalla le dijo «Tu
//   marca quedó guardada, pero NO se está enviando»: la primera mitad era falsa.
//   La marca no estaba en ningún lado, y nadie lo supo hasta revisar los
//   registros del servidor.
//
//   El texto se elegía mirando solo cómo le fue al ENVÍO; si la marca había
//   quedado en la cola se sabía (`encolada`), pero no se usaba para hablar.
//
// QUÉ HACE
//   Junta los dos datos —¿se guardó en la cola?, ¿qué contestó el servidor?— en
//   UN desenlace, y de ahí sale el texto. Regla única: «guardada» y «se
//   sincronizará» solo aparecen si la marca está de verdad en la cola.
//   Lógica pura, sin React ni IndexedDB, para poder probar cada combinación.
// ============================================================================
import { horaLima } from "@cayla-dynamic/shared";
import type { TonoMensaje } from "./ritmo";

export type DesenlaceMarca =
  /** El servidor la confirmó. */
  | "registrada"
  /** No se pudo enviar ahora, pero está en la cola y sale sola. */
  | "en_cola"
  /** Está en la cola, pero la Mac perdió su sesión: no sale hasta re-vincular. */
  | "en_cola_sin_sesion"
  /** El servidor contestó que no. */
  | "rechazada"
  /** Ni la confirmó el servidor ni quedó en la cola: no está en ningún lado. */
  | "perdida";

export interface ResultadoDeMarcar {
  /** ¿Quedó en la cola local (IndexedDB)? */
  encolada: boolean;
  /** ¿El servidor la confirmó en este mismo intento? */
  confirmada: boolean;
  /** ¿El servidor contestó que no (un rechazo real, no la sesión)? */
  rechazada: boolean;
  /** ¿El envío volvió con «sin sesión»? */
  sinSesion: boolean;
}

export function desenlaceDeMarca(r: ResultadoDeMarcar): DesenlaceMarca {
  if (r.confirmada) return "registrada";
  // «No quedó registrada» es cierto esté o no en la cola: va primero.
  if (r.rechazada) return "rechazada";
  if (!r.encolada) return "perdida";
  return r.sinSesion ? "en_cola_sin_sesion" : "en_cola";
}

export interface MensajeDeMarca {
  texto: string;
  tono: TonoMensaje;
}

/**
 * El texto para la pantalla. `timestampCliente` es la hora en que marcó: en una
 * marca perdida es lo que el líder necesita para registrarla a mano.
 */
export function mensajeDeMarca(
  desenlace: DesenlaceMarca,
  datos: { nombre: string; tipo: string; timestampCliente: string; sinSesion: boolean },
): MensajeDeMarca {
  const { nombre, tipo } = datos;
  switch (desenlace) {
    case "registrada":
      return { texto: `Listo — ${tipo} de ${nombre}`, tono: "ok" };
    case "en_cola":
      return { texto: `Listo — ${tipo} de ${nombre} (se sincronizará cuando vuelva la conexión)`, tono: "ok" };
    case "en_cola_sin_sesion":
      return {
        texto:
          `Tu marca de ${nombre} quedó guardada, pero NO se está enviando: ` +
          "esta Mac perdió su vínculo con el sistema. Avisa a tu líder de equipo ANTES de irte.",
        tono: "alerta",
      };
    case "rechazada":
      return {
        texto:
          `No quedó registrada — el sistema no aceptó esta marca de ${nombre}. ` +
          "Avisa a tu líder de equipo ANTES de irte: no se va a arreglar sola.",
        tono: "alerta",
      };
    case "perdida": {
      const causa = datos.sinSesion
        ? "esta Mac perdió su vínculo con el sistema y no pudo guardarla"
        : "no llegó al sistema y esta Mac no pudo guardarla";
      return {
        texto:
          `${nombre}: tu marca NO quedó registrada — ${causa}. ` +
          `Avisa a tu líder de equipo ANTES de irte y dile la hora: ${horaLima(datos.timestampCliente)}.`,
        tono: "alerta",
      };
    }
  }
}
