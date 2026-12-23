import { createTerminalSupabaseClient } from "@cayla-dynamic/database";
import { topeDeRed } from "./tope-de-red";

export interface TerminalInfo {
  id: string;
  sedeCodigo: string;
  sedeNombre: string;
  /**
   * Los códigos de las sedes que son tienda (`sedes.tipo`, 0099). Decide a quién
   * se le ofrece «Voy a almacén» (0583): solo si la sede del terminal Y la de la
   * persona son tienda. Ausente en una ficha guardada antes de esto: entonces no
   * se ofrece hasta el próximo refresco, que es lo seguro.
   */
  sedesTienda?: string[];
}

const STORAGE_KEY = "cayla-terminal-info";

export function leerInfoTerminalCacheada(): TerminalInfo | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  return raw ? (JSON.parse(raw) as TerminalInfo) : null;
}

function guardarInfoTerminalCacheada(info: TerminalInfo) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(info));
}

/**
 * Se llama una vez tras vincular el dispositivo, y de nuevo en cada arranque.
 *
 * CON TOPE, y es la llamada donde más importa: es la PRIMERA que el terminal
 * espera al abrirse. Sin tope, una red colgada la dejaba pendiente para siempre
 * y el arranque no llegaba nunca a su propio respaldo por caché —que está tres
 * líneas más abajo, escrito justo para esto—. La sede se quedaba mirando «Nadie
 * en esta sede todavía.», que no parece una avería. Ver `tope-de-red.ts`.
 *
 * Devuelve null si no se pudo: quien llama ya sabe caer a la caché.
 */
export async function refrescarInfoTerminal(): Promise<TerminalInfo | null> {
  const supabase = createTerminalSupabaseClient();
  // El try no es decorativo: al agotarse el tope, postgrest LANZA en vez de
  // devolver { error }. Sin él, cambiaríamos un cuelgue por una excepción en el
  // arranque, que deja a la sede igual de incapaz de marcar.
  type Fila = {
    id: string;
    sedes: { codigo?: string; nombre?: string } | { codigo?: string; nombre?: string }[] | null;
  };
  // LAS DOS CONSULTAS SALEN A LA VEZ (2026-12-22). La lista de tiendas no usa nada de la ficha: iban en fila, y
  // esta función es lo primero que el terminal espera al abrirse. Con la red colgada eran dos topes de 8 s seguidos
  // antes de caer a la caché; ahora es uno. Si la ficha no contesta, lo de las tiendas se descarta: igual que antes,
  // que ni la pedía.
  const [data, tiendas] = await Promise.all([
    (async (): Promise<Fila | null> => {
      try {
        const res = await supabase
          .from("terminales")
          .select("id, sedes(codigo, nombre)")
          .abortSignal(topeDeRed())
          .single();
        if (res.error) return null;
        return res.data satisfies Fila;
      } catch {
        return null;
      }
    })(),
    // Qué sedes son tienda. Si no contesta, se conserva lo que había en caché:
    // una ficha sin la lista solo apaga el botón de almacén, no marcar.
    (async (): Promise<string[] | null> => {
      try {
        const res = await supabase.from("sedes").select("codigo").eq("tipo", "tienda").abortSignal(topeDeRed());
        return !res.error && res.data ? (res.data as { codigo: string }[]).map((x) => x.codigo) : null;
      } catch {
        return null; // Queda la de la caché.
      }
    })(),
  ]);

  if (!data) return null;

  const sede = Array.isArray(data.sedes) ? data.sedes[0] : data.sedes;
  const sedesTienda = tiendas ?? leerInfoTerminalCacheada()?.sedesTienda;

  const info: TerminalInfo = {
    id: data.id,
    sedeCodigo: sede?.codigo ?? "?",
    sedeNombre: sede?.nombre ?? "?",
    sedesTienda,
  };
  guardarInfoTerminalCacheada(info);
  return info;
}
