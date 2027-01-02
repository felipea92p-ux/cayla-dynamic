"use client";

// La Bandeja se lee UNA vez por pestaña, y la comparten el menú, la pantalla, el Dashboard y Equipo.
//
// QUÉ PROMETE
//   Un solo lector (`lib/lector-compartido.ts`) por persona y rol. Quien lo pide recibe siempre el mismo, así que:
//   · el número del menú y la lista de la pantalla salen de LA MISMA lectura: no pueden decir cosas distintas;
//   · al abrir la Bandeja, la pantalla pinta con lo que el menú ya había leído y se confirma con la base detrás;
//   · dos piezas que piden a la vez comparten una sola ronda de consultas.
//
// POR QUÉ (medido en producción, 12 al 17 de noviembre de 2026)
//   Las ~28 consultas de la Bandeja eran el 72 % del tiempo de base de Dynamic, y cada pieza las pedía por su
//   cuenta. La pantalla esperaba a la más lenta —`fn_liquidaciones_vencidas_bandeja`, 0,9 s de media y 4,5 s la
//   peor— aunque el menú acababa de traer exactamente lo mismo para pintar su número.
//
// ANTE UN AVISO, SOLO LO QUE DEPENDE DE ÉL (2026-12-22)
//   Cuando la base avisa un tema, `ponerAlDia` vuelve a pedir solo las fuentes que dependen de ese tema
//   (`bandeja-temas.ts`) y deja las demás como estaban. Medido en producción ese día: cada marcación de asistencia
//   rehacía la Bandeja entera —26 funciones y unas 15 lecturas de tablas para DO— en cada pestaña abierta.
//   El lector lleva la edad de CADA fuente: quien pide «una de hace menos de N» (`pedir`) vuelve a leer solo las
//   que tienen más, y el respaldo de 5 min no repite lo que un aviso releyó hace un minuto.
//
// QUÉ NO HACE
//   No cambia qué se cuenta ni qué se lista: eso sigue en `bandeja-fuentes.ts`. Tampoco vuelve más barata ninguna
//   consulta. Y no guarda nada fuera de la memoria de la pestaña.
//
// SE ROMPE SI
//   La llave deja de llevar a la persona. Dos líderes de equipo tienen el mismo rol y ven sedes distintas: con la
//   llave solo por rol, quien entra después en la misma pestaña vería la Bandeja de quien salió.

import { useCallback, useSyncExternalStore } from "react";
import { createAdminSupabaseClient, type ClienteCayla } from "@cayla-dynamic/database";
import type { ModulosEncendidos } from "@cayla-dynamic/shared";
import { crearLectorCompartido, type Lectura, type LectorCompartido } from "@/lib/lector-compartido";
import { traerFuentesYNormas, type FuentesYNormas } from "./bandeja-equipo";
import type { ParteBandeja } from "./bandeja-fuentes";
import { PARTES_DE_LA_BANDEJA, partesQueDependenDe } from "./bandeja-temas";

/** Una sección de la Bandeja que no respondió, con su error, para que la pantalla lo diga. */
export interface FalloDeFuente {
  que: string;
  error: unknown;
}

export interface ContenidoBandeja extends FuentesYNormas {
  /**
   * Lo que falló en la lectura que publicó este contenido. En una parcial, solo lo que se volvió a pedir: un fallo
   * de una lectura anterior no se vuelve a decir (y lo que había fallado se pide de nuevo siempre, así que si
   * sigue fallando sale aquí otra vez).
   */
  fallos: FalloDeFuente[];
}

export type LecturaBandeja = Lectura<ContenidoBandeja>;
export type LectorBandeja = LectorCompartido<ContenidoBandeja, ParteBandeja>;

/**
 * Dos piezas que se montan en el mismo instante (el menú y la pantalla al entrar) se dan por «la misma entrada».
 * No hay un guardado de por medio: solo evita que la segunda pida otra ronda por haber llegado unos ms después.
 */
export const HOLGURA_MISMA_ENTRADA_MS = 2_000;

/**
 * Hasta qué edad la pantalla Bandeja pinta con lo ya leído mientras confirma detrás. Es el respaldo de `useAlDia`
 * (5 min): con el panel a la vista, el menú vuelve a leer cada fuente antes de que pase de ahí (lo mira cada
 * minuto). Si alguna es más vieja —la pestaña estuvo escondida—, la pantalla espera a que la base conteste por esa.
 */
export const EDAD_PARA_PINTAR_MS = 5 * 60_000;

/** Lo que vale un contador sin volver a preguntarlo: lo mismo que el pulso del menú (`use-pulso-contadores.ts`). */
export const EDAD_PARA_CONTAR_MS = 60_000;

let actual: { clave: string; lector: LectorBandeja } | null = null;

/**
 * Un lector de la Bandeja para ese rol: lee todo de una vez o, fuente por fuente, lo que se le pida. Aparte de
 * `lectorDeLaBandeja` solo lo usan las pruebas, que le dan un cliente y un reloj de mentira.
 */
export function crearLectorDeLaBandeja(
  cliente: () => ClienteCayla, rol: string, ahora?: () => number, encendidos?: ModulosEncendidos,
): LectorBandeja {
  const leer = async (parcial?: { solo: ReadonlySet<ParteBandeja>; anterior: ContenidoBandeja }): Promise<ContenidoBandeja> => {
    const fallos: FalloDeFuente[] = [];
    const leido = await traerFuentesYNormas(cliente(), rol, (que, error) => { fallos.push({ que, error }); }, parcial, encendidos);
    return { ...leido, fallos };
  };
  return crearLectorCompartido<ContenidoBandeja, ParteBandeja>(
    () => leer(),
    ahora,
    { partes: PARTES_DE_LA_BANDEJA, leer: (solo, anterior) => leer({ solo, anterior }) },
  );
}

/**
 * El lector de esta persona con este rol y estos módulos encendidos. `null` mientras no se sabe quién es. Los módulos
 * van en la llave: si le apagan uno con el panel abierto, lo que ya se había leído de ese módulo no se queda en pantalla.
 */
export function lectorDeLaBandeja(
  personaId: string | null | undefined, rol: string | null | undefined, encendidos: ModulosEncendidos,
): LectorBandeja | null {
  if (!personaId || !rol) return null;
  const clave = `${personaId}:${rol}:${encendidos?.join(",") ?? "todos"}`;
  if (actual === null || actual.clave !== clave) {
    actual = { clave, lector: crearLectorDeLaBandeja(createAdminSupabaseClient, rol, undefined, encendidos) };
  }
  return actual.lector;
}

/**
 * Pone al día la Bandeja con lo que `useAlDia` dice que pudo cambiar: vuelve a leer las fuentes que dependen de
 * `temas` —de aquí en adelante— y, si `desde` no es `null`, también las que se leyeron antes de ese instante.
 *
 * Devuelve qué fuentes dependen de esos temas, o `null` si son TODAS —un tema que el mapa no conoce, o uno del que
 * depende cada fuente—: entonces NO pidió nada, y quien llama pide la lectura completa de siempre (`pedir()`).
 */
export function ponerAlDia(lector: LectorBandeja, temas: Iterable<string>, desde: number | null): ReadonlySet<ParteBandeja> | null {
  const partes = partesQueDependenDe(temas);
  if (partes === null) return null;
  if (partes.size > 0 || desde !== null) void lector.refrescar(partes, desde ?? undefined);
  return partes;
}

/** Al cerrar sesión: lo leído no espera en memoria a quien entre después. */
export function olvidarLaBandeja(): void {
  actual = null;
}

const SIN_ESCUCHA = () => {};

/** La última lectura de la Bandeja, al día con cada una que llegue, la pida quien la pida. */
export function useLecturaBandeja(lector: LectorBandeja | null): LecturaBandeja | null {
  return useSyncExternalStore(
    useCallback((alCambiar: () => void) => (lector ? lector.escuchar(alCambiar) : SIN_ESCUCHA), [lector]),
    () => lector?.ultima() ?? null,
    () => null,
  );
}
