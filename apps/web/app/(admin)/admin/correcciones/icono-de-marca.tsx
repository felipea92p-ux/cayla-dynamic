import { estadoPresencia, type TipoMarca } from "@cayla-dynamic/shared";
import { cx } from "@/components/ui/cx";
// La MISMA definición que dibuja el panel de marcaje, no una copia: si allá cambia un ícono o un color, aquí cambia con él.
import { ESTILO_PRESENCIA } from "@/app/(terminal)/terminal/marcar/presencia-visual";

/**
 * En qué queda la persona después de esa marca: trabajando, en refrigerio, en pausa o terminó. Es el ícono que el equipo ve en el
 * panel de marcaje al tocar ese botón. Lo decide `estadoPresencia`, la función del terminal.
 */
function estadoDespuesDe(tipo: TipoMarca) {
  const entrada = { tipo: "entrada" as const, timestamp: "2000-01-01T00:00:00Z" };
  return estadoPresencia(tipo === "entrada" ? [entrada] : [entrada, { tipo, timestamp: "2000-01-01T01:00:00Z" }]).estado;
}

export type SenalDeMarca = "normal" | "revisar" | "falta" | "sistema" | "anulada";

const SENAL: Record<SenalDeMarca, string> = {
  normal: "",
  // El color del círculo ya dice el estado (el refrigerio es ámbar): lo que está mal se señala con un anillo aparte.
  revisar: "ring-2 ring-rojo ring-offset-2 ring-offset-papel",
  falta: "border-2 border-dashed border-taupe bg-transparent text-taupe",
  sistema: "ring-2 ring-pizarra ring-offset-2 ring-offset-papel",
  anulada: "opacity-40",
};

export function IconoDeMarca({ tipo, senal = "normal", chico = false }: { tipo: TipoMarca; senal?: SenalDeMarca; chico?: boolean }) {
  // Lo que falta lleva el reloj de «sin marcar» del panel.
  const estilo = ESTILO_PRESENCIA[senal === "falta" ? "sin_entrada" : estadoDespuesDe(tipo)];
  return (
    <span aria-hidden className={cx("flex shrink-0 items-center justify-center rounded-full", chico ? "size-7" : "size-9", senal !== "falta" && estilo.punto, SENAL[senal])}>
      <estilo.Icono size={chico ? 14 : 18} strokeWidth={2.25} aria-hidden />
    </span>
  );
}
