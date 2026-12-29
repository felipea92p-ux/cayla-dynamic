import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { colorDeSede, renglonesDeSede, tipoDeSede, titulosDeSedes } from "@/lib/emblema-de-sede";
import { color, contraste, temasDe } from "../apps/web/tema/contraste-calculado";

const TRU = { codigo: "TRU", nombre: "Tienda TRU", tipo: "tienda", ciudad: "Trujillo" };
const LIM = { codigo: "LIM", nombre: "Taller LIM", tipo: "taller", ciudad: "Lima" };
const CCO = { codigo: "CCO", nombre: "Central", tipo: "central", ciudad: null };
const OTRU = { codigo: "OTRU", nombre: "Oficina TRU", tipo: "central", ciudad: null };

describe("cómo se nombra una sede en dos renglones", () => {
  it.each([
    [TRU, "Tienda", "Trujillo"],
    [LIM, "Taller", "Lima"],
    [CCO, "Sede", "Central"],
    [OTRU, "Sede", "Oficina TRU"],
    [{ ...TRU, ciudad: null }, "Tienda", "TRU"], // nadie le puso ciudad todavía
    [{ ...TRU, nombre: "Boutique nueva", ciudad: null }, "Sede", "Boutique nueva"],
  ])("%o", (sede, arriba, abajo) => expect(renglonesDeSede(sede)).toEqual({ arriba, abajo }));

  it("dos tiendas de la misma ciudad se separan por su código, y las demás no lo llevan", () =>
    expect(titulosDeSedes([TRU, { ...TRU, codigo: "TRU2" }, LIM]).map((x) => x.titulo)).toEqual(["Tienda Trujillo (TRU)", "Tienda Trujillo (TRU2)", "Taller Lima"]));
});

describe("el color y el ícono", () => {
  it("salen del tipo y la ciudad, nunca del código", () => {
    expect([TRU, { ...TRU, codigo: "009" }, LIM, CCO, OTRU].map(colorDeSede)).toEqual(["bg-sede-tru", "bg-sede-tru", "bg-sede-taller", "bg-sede-central", "bg-sede-central"]);
  });
  it("una ciudad nueva sale en el gris de Central, no sin color", () => expect(colorDeSede({ ...TRU, ciudad: "Piura" })).toBe("bg-sede-central"));
  it("un tipo que no existe no rompe nada", () => expect(tipoDeSede({ ...TRU, tipo: "otro" })).toBe("central"));

  const TEMAS = temasDe(readFileSync(join(__dirname, "../apps/web/app/globals.css"), "utf8"));
  it.each(["claro", "oscuro"] as const)("el ícono se ve sobre cada relleno (3:1), en %s", (tema) => {
    const c = (n: string) => color(`var(--color-${n})`, TEMAS[tema]);
    for (const relleno of ["sede-tru", "sede-aqp", "sede-lim", "sede-taller", "sede-central"]) {
      expect(contraste(c("sobre-sede"), c(relleno)), relleno).toBeGreaterThanOrEqual(3);
    }
  });
});
