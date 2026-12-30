"use client";

// Un campo de hora en 24 h que se teclea de corrido: «1832» se vuelve «18:32». Nació en Correcciones (2026-12-29) porque
// `<input type="time">` se dibuja según el idioma del navegador: en unas computadoras pide elegir a. m. o p. m. y en otras no, con
// el resto de la pantalla en 24 h. Debajo dice la misma hora hablada («6:32 p. m.»), que es lo que delata una mañana por una tarde.
//
// También entiende «6:32 pm». Con las flechas ↑ y ↓ sube y baja un minuto. Las reglas y sus pruebas: lib/admin/hora-escrita.ts.
// Retail manda en el diseño: esta pieza se propone allá, y la que quede reemplaza a esta con la misma forma.

import { useId } from "react";
import { horaHablada, leerHora, mientrasEscribe } from "@/lib/admin/hora-escrita";
import { cx } from "./cx";

function sumarMinuto(hhmm: string, minutos: 1 | -1): string {
  const [h, m] = hhmm.split(":").map(Number);
  const t = (h * 60 + m + minutos + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

export function CampoHora({
  etiqueta,
  texto,
  alEscribir,
  error,
  className,
}: {
  etiqueta: string;
  /** Lo escrito, esté completo o no. La hora ya entendida la da `leerHora(texto)`. */
  texto: string;
  alEscribir: (texto: string) => void;
  error?: string;
  className?: string;
}) {
  const ayuda = useId();
  const hora = leerHora(texto);
  return (
    <label className={cx("flex flex-col gap-1", className)}>
      <span className="text-sm text-taupe">{etiqueta}</span>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="--:--"
        value={texto}
        aria-invalid={error ? true : undefined}
        aria-describedby={ayuda}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => alEscribir(mientrasEscribe(e.target.value, texto))}
        onBlur={() => { if (hora && hora !== texto) alEscribir(hora); }}
        onKeyDown={(e) => {
          if (!hora || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
          e.preventDefault();
          alEscribir(sumarMinuto(hora, e.key === "ArrowUp" ? 1 : -1));
        }}
        className={cx(
          "h-11 w-full rounded-control border bg-hueso px-3 text-center text-lg font-medium tabular-nums tracking-wide text-tinta transition-colors duration-150 placeholder:font-normal placeholder:text-taupe/60 focus-visible:outline-offset-0",
          error ? "border-rojo" : "border-borde-control",
        )}
      />
      <span id={ayuda} className={cx("min-h-4 text-center text-xs", error ? "text-rojo-profundo" : "text-taupe")}>
        {error ?? (hora ? horaHablada(hora) : "")}
      </span>
    </label>
  );
}
