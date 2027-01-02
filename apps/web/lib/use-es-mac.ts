import { useSyncExternalStore } from "react";

const nada = () => () => {};

/** ¿La máquina que se tiene delante es de Apple? Para escribir «⌘» o «Ctrl». En el servidor no se sabe todavía: null. */
export function useEsMac(): boolean | null {
  return useSyncExternalStore(nada, () => /mac|iphone|ipad/i.test(navigator.platform), () => null);
}
