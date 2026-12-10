// La espera entre dos correos de acceso al mismo buzón (0632).
//
// QUÉ PROMETE: que la pantalla de Cuentas diga lo mismo que la base sobre
// cuándo se puede volver a mandar el acceso a alguien. El freno de verdad es
// `fn_invitaciones_cuenta_espera_manual`; esto solo lo anuncia —«otra vez en
// 7 min»— para que el botón no prometa un envío que la base va a rechazar.
//
// Lógica pura, sin Supabase ni navegador: la usan la ruta (al armar la lista) y
// la pantalla (al decidir si el botón se enciende), y se prueba con vitest.
//
// Hasta el 2026-12-10 era «una manual por correo, para siempre» (0572): después
// del primer reenvío el botón quedaba en «Ya reenviado» y no había cómo volver a
// mandarlo sin cambiarle el correo a la persona. Felipe pidió poder reenviar más
// veces y eligió 10 minutos de espera entre uno y otro: cada correo nuevo deja
// sin efecto el enlace del anterior, y la espera evita romper el que la persona
// puede estar abriendo en ese momento.

/**
 * Minutos entre dos correos de acceso a la misma persona en el mismo buzón. Es
 * el `v_espera` de `fn_invitaciones_cuenta_espera_manual` (0632):
 * `tests/espera-reenvio.test.ts` falla si los dos dejan de coincidir.
 */
export const MINUTOS_ENTRE_CORREOS_DE_ACCESO = 10;

const ESPERA_MS = MINUTOS_ENTRE_CORREOS_DE_ACCESO * 60_000;

/** Una fila de `invitaciones_cuenta`, con lo que hace falta para el historial. */
export interface FilaEnvio {
  persona_id: string;
  correo: string;
  origen: string;
  estado: string;
  detalle: string | null;
  creada_at: string;
}

export interface Historial {
  /** La automática que salió (o está saliendo). Nunca hay más de una. */
  automatica: { correo: string; at: string } | null;
  /** Por qué no salió la última automática, si su último intento falló. */
  automaticaFallo: string | null;
  /** Por correo: cuántos envíos manuales salieron (los fallidos no) y cuándo el último. */
  manuales: Record<string, { veces: number; ultimaAt: string }>;
  /**
   * Por correo: el último envío que no falló, automático o manual. De ahí sale
   * la espera, porque la base cuenta los dos (ver el encabezado de la 0632).
   */
  ultimoPorCorreo: Record<string, string>;
}

/** Arma el historial de cada persona a partir de sus filas, en cualquier orden. */
export function armarHistorial(filas: readonly FilaEnvio[]): Record<string, Historial> {
  const out: Record<string, Historial> = {};
  const enOrden = [...filas].sort((a, b) => Date.parse(a.creada_at) - Date.parse(b.creada_at));
  for (const f of enOrden) {
    const h = (out[f.persona_id] ??= { automatica: null, automaticaFallo: null, manuales: {}, ultimoPorCorreo: {} });
    if (f.estado !== "fallida") h.ultimoPorCorreo[f.correo] = f.creada_at;
    if (f.origen === "automatica") {
      // En orden de creación: un intento que funciona después de uno fallido
      // borra el fallo, y uno fallido después de nada lo deja dicho.
      if (f.estado === "fallida") h.automaticaFallo = f.detalle;
      else { h.automatica = { correo: f.correo, at: f.creada_at }; h.automaticaFallo = null; }
    } else if (f.estado !== "fallida") {
      const m = h.manuales[f.correo];
      h.manuales[f.correo] = { veces: (m?.veces ?? 0) + 1, ultimaAt: f.creada_at };
    }
  }
  return out;
}

/**
 * Desde cuándo se puede mandar el siguiente correo, si el último salió en
 * `ultimoAt`. `null` si ya se puede (o si nunca salió ninguno).
 */
export function proximoEnvioAt(ultimoAt: string | null | undefined, ahora: number = Date.now()): string | null {
  if (!ultimoAt) return null;
  const proximo = Date.parse(ultimoAt) + ESPERA_MS;
  return Number.isFinite(proximo) && proximo > ahora ? new Date(proximo).toISOString() : null;
}

/**
 * Cuántos minutos faltan para poder volver a mandarlo, redondeado hacia arriba
 * —«en 1 min» mientras quede algún segundo, nunca «en 0 min»—. 0 si ya se puede.
 */
export function minutosDeEspera(proximoAt: string | null | undefined, ahora: number = Date.now()): number {
  if (!proximoAt) return 0;
  const falta = Date.parse(proximoAt) - ahora;
  return Number.isFinite(falta) && falta > 0 ? Math.ceil(falta / 60_000) : 0;
}
