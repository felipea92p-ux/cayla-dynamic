import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { tipoDeTurno } from "@/lib/turno-color";
import { color, contraste, temasDe } from "../apps/web/tema/contraste-calculado";

describe("tipoDeTurno", () => {
  it.each([
    [7.75, 14.25, "manana"], // 7:45 a 14:15
    [8.5, 15, "manana"], // justo en el borde
    [8.5, 15.25, "largo"],
    [8.5, 16.5, "largo"],
    [11.75, 20.25, "largo"], // entra antes del mediodía y cierra
    [12, 20.75, "tarde"], // justo en el mediodía
    [14, 20.75, "tarde"],
    [22, 6, "tarde"], // cruza la medianoche
    [10, 2, "largo"], // entró en la mañana y salió pasada la medianoche: no es «solo la mañana»
  ] as const)("de %s a %s es %s", (e, s, tipo) => expect(tipoDeTurno(e, s)).toBe(tipo));
});

describe("los colores del turno", () => {
  const TEMAS = temasDe(readFileSync(join(__dirname, "../apps/web/app/globals.css"), "utf8"));
  it.each(["claro", "oscuro"] as const)("la letra se lee sobre su relleno, y los rellenos se ven sobre papel, en %s", (tema) => {
    const v = TEMAS[tema];
    const c = (n: string) => color(`var(--color-${n})`, v);
    expect(contraste(c("tinta-fija"), c("turno-manana"))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(c("tinta-fija"), c("turno-largo"))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(c("sobre-tarde"), c("turno-tarde"))).toBeGreaterThanOrEqual(4.5);
    // No se confunden entre sí solo por el matiz: la tarde se separa de las otras dos por claridad.
    if (tema === "claro") for (const otro of ["turno-manana", "turno-largo"]) expect(contraste(c(otro), c("turno-tarde"))).toBeGreaterThanOrEqual(3);
  });
  it.each(["claro", "oscuro"] as const)("la hora de un turno que el filtro dejó sin color se sigue leyendo, en %s", (tema) => {
    const c = (x: string) => color(x, TEMAS[tema]);
    // `bg-sand/40 text-taupe`: la casilla cae sobre la página (Semana) y sobre una tarjeta.
    for (const fondo of ["crema", "papel"]) expect(contraste(c("var(--color-taupe)"), c(`color-mix(in srgb, var(--color-sand) 40%, var(--color-${fondo}))`))).toBeGreaterThanOrEqual(4.5);
  });
  it("mide lo que dice el comentario de globals.css", () => {
    const m = (t: "claro" | "oscuro", a: string, b: string) => Math.round(contraste(color(`var(--color-${a})`, TEMAS[t]), color(`var(--color-${b})`, TEMAS[t])) * 10) / 10;
    expect([m("claro", "tinta-fija", "turno-manana"), m("oscuro", "tinta-fija", "turno-manana"), m("claro", "tinta-fija", "turno-largo"), m("oscuro", "tinta-fija", "turno-largo"), m("claro", "sobre-tarde", "turno-tarde"), m("oscuro", "sobre-tarde", "turno-tarde")])
      .toEqual([9.7, 7.8, 9.3, 7.3, 7.9, 7.3]);
  });
});
