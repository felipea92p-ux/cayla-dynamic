"use client";

// Lo que se cambió en la semana y todavía no se guarda (ADR 0010, 2026-12-29).
//
// PROMETE: guardar la lista, y que no se pierda sin querer: con algo pendiente, cerrar la pestaña pregunta y un enlace del menú no
//          se va, llama a `alIntentarSalir`. Lo que no puede frenar es el botón «atrás» del navegador.
// NO HACE: guardar, ni decidir qué se puede cambiar. Eso es de la pantalla.

import { useCallback, useEffect, useRef, useState } from "react";
import { conAlmuerzos, conPedidos, type Cambios, type LoQueTiene, type Pedido } from "./edicion-semana";

const NADA: Cambios = new Map();

export function useCambiosDeSemana() {
  // Lo de ahora y lo de antes de cada cambio, en un solo estado: «Deshacer» no puede quedar entre los dos.
  const [{ cambios, atras }, setEstado] = useState<{ cambios: Cambios; atras: Cambios[] }>({ cambios: NADA, atras: [] });

  /** Suma unos pedidos. Devuelve cuántas casillas cambiaron. */
  const cambiar = useCallback((pedidos: readonly Pedido[], tiene: LoQueTiene): number => {
    const { cambios: nuevos, cuantos } = conPedidos(cambios, pedidos, tiene);
    if (cuantos) setEstado((e) => ({ cambios: nuevos, atras: [...e.atras, e.cambios] }));
    return cuantos;
  }, [cambios]);
  /** Decide el almuerzo de unos turnos por guardar. También se deshace. */
  const almorzar = useCallback((almuerzos: Parameters<typeof conAlmuerzos>[1]) => setEstado((e) => ({ cambios: conAlmuerzos(e.cambios, almuerzos), atras: [...e.atras, e.cambios] })), []);
  const deshacer = useCallback(() => setEstado((e) => (e.atras.length ? { cambios: e.atras.at(-1)!, atras: e.atras.slice(0, -1) } : e)), []);
  /** Suelta todo lo pendiente, y también se puede deshacer: el botón está al lado de «Guardar». */
  const descartar = useCallback(() => setEstado((e) => ({ cambios: NADA, atras: [...e.atras, e.cambios] })), []);
  /** Empieza de cero: ya se guardó, o se va a otra semana. */
  const olvidar = useCallback(() => setEstado({ cambios: NADA, atras: [] }), []);

  return { cambios, cambiar, almorzar, deshacer, seDeshace: atras.length > 0, descartar, olvidar };
}

/** `hay` sale de `porGuardar`: un cambio que otra persona ya hizo no tiene por qué retener a nadie en la pantalla. */
export function useNoPerderCambios(hay: boolean, alIntentarSalir: () => void) {
  const salir = useRef(alIntentarSalir);
  useEffect(() => { salir.current = alIntentarSalir; });
  useEffect(() => {
    if (!hay) return;
    const alCerrar = (e: BeforeUnloadEvent) => e.preventDefault();
    // En captura: así llega antes que el enlace de Next, que navega sin recargar y no pasa por `beforeunload`.
    const alTocarEnlace = (e: MouseEvent) => {
      const enlace = (e.target as Element | null)?.closest?.("a[href]");
      if (!enlace || e.ctrlKey || e.metaKey || e.shiftKey || enlace.getAttribute("target") === "_blank") return;
      e.preventDefault();
      e.stopPropagation();
      salir.current();
    };
    window.addEventListener("beforeunload", alCerrar);
    document.addEventListener("click", alTocarEnlace, true);
    return () => { window.removeEventListener("beforeunload", alCerrar); document.removeEventListener("click", alTocarEnlace, true); };
  }, [hay]);
}
