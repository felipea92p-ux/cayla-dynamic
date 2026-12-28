"use client";

// ============================================================================
// acceso.tsx — qué módulos tiene encendidos quien mira
// ============================================================================
// PROMETE: una respuesta por pestaña a «¿esta cuenta ve este módulo?», la misma
//          para el menú, el buscador, la Bandeja y cada pantalla.
// ASUME:   que la base manda. Lo apagado ya está cerrado allá (0650); esto evita
//          dibujar lo que va a fallar.
//
// CUANDO ALGO FALLA. Sin respuesta (sin red, o la 0649 todavía no está pegada),
//   `modulos` queda en null y vale el nivel, como antes de que hubiera roles a
//   medida: ver `veModulo`. Se espera como mucho ESPERA_MAXIMA_MS: un menú vacío
//   por una consulta lenta es peor que un renglón de más por un segundo.
//
// CUÁNDO SE VUELVE A PREGUNTAR. Al volver a la pestaña, si pasó más de un
//   minuto: si la dirección le cambia el rol a alguien con el panel abierto, lo
//   ve al volver, sin cerrar sesión. Si contesta lo mismo, no se redibuja nada.
// ============================================================================

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createAdminSupabaseClient, type ClienteCayla } from "@cayla-dynamic/database";
import { veModulo, type ClaveModulo, type ModulosEncendidos } from "@cayla-dynamic/shared";

export interface MiAcceso {
  rolId: string;
  rolNombre: string;
  nivel: string;
  /** El rol es uno de los cuatro del sistema, no uno a medida. */
  esSistema: boolean;
  modulos: readonly string[];
  pantallaAlEntrar: string | null;
}

export interface Acceso {
  /** Ya contestó la base (o se dejó de esperar). Lo que pide datos según el módulo espera a esto. */
  listo: boolean;
  /** `null` = no se sabe: vale el nivel. */
  modulos: ModulosEncendidos;
  mio: MiAcceso | null;
  ve: (clave: ClaveModulo) => boolean;
}

const ESPERA_MAXIMA_MS = 4_000;
const EDAD_PARA_REPREGUNTAR_MS = 60_000;

/** Lo que esta cuenta tiene encendido, o `null` si no se pudo saber. */
export async function traerMiAcceso(supabase: ClienteCayla): Promise<MiAcceso | null> {
  const consulta = supabase.rpc("fn_mi_acceso").then(
    ({ data, error }): MiAcceso | null => {
      const f = error ? null : (data ?? [])[0];
      return f ? { rolId: f.rol_id, rolNombre: f.rol_nombre, nivel: f.nivel, esSistema: f.es_sistema, modulos: f.modulos, pantallaAlEntrar: f.pantalla_al_entrar } : null;
    },
    () => null,
  );
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const tope = new Promise<null>((r) => { reloj = setTimeout(() => r(null), ESPERA_MAXIMA_MS); });
  try {
    return await Promise.race([consulta, tope]);
  } finally {
    clearTimeout(reloj);
  }
}

const igual = (a: MiAcceso | null, b: MiAcceso | null) => JSON.stringify(a) === JSON.stringify(b);

const SIN_SABER: Acceso = { listo: false, modulos: null, mio: null, ve: () => false };
const Contexto = createContext<Acceso>(SIN_SABER);

/** Lo monta el marco del panel, una vez, con la persona que ya resolvió. */
export function useMiAcceso(personaId: string | null | undefined, nivel: string | null | undefined): Acceso {
  const [estado, setEstado] = useState<{ de: string; mio: MiAcceso | null } | null>(null);

  useEffect(() => {
    if (!personaId) return;
    let vivo = true;
    let leidoEn = 0;
    const leer = () => {
      leidoEn = Date.now();
      void traerMiAcceso(createAdminSupabaseClient()).then((mio) => {
        if (!vivo) return;
        setEstado((antes) => {
          if (antes?.de !== personaId) return { de: personaId, mio };
          // Una relectura que falla no borra lo que sí se sabía.
          return mio === null || igual(antes.mio, mio) ? antes : { de: personaId, mio };
        });
      });
    };
    const alVolver = () => {
      if (document.visibilityState === "visible" && Date.now() - leidoEn > EDAD_PARA_REPREGUNTAR_MS) leer();
    };
    leer();
    document.addEventListener("visibilitychange", alVolver);
    return () => { vivo = false; document.removeEventListener("visibilitychange", alVolver); };
  }, [personaId]);

  return useMemo(() => {
    if (!personaId || estado?.de !== personaId) return SIN_SABER;
    const modulos = estado.mio?.modulos ?? null;
    return { listo: true, modulos, mio: estado.mio, ve: (clave) => veModulo(modulos, nivel, clave) };
  }, [personaId, nivel, estado]);
}

export function ProveedorDeAcceso({ acceso, children }: { acceso: Acceso; children: ReactNode }) {
  return <Contexto.Provider value={acceso}>{children}</Contexto.Provider>;
}

/** Dentro del panel: qué ve quien mira. */
export function useAcceso(): Acceso {
  return useContext(Contexto);
}
