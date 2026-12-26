// El control que frena una publicación con la hoja de colores vieja (apps/web/ci/css-completo.mjs).
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { coloresQueFaltan } from "../apps/web/ci/css-completo.mjs";

const WEB = path.resolve(import.meta.dirname, "../apps/web");
const globals = readFileSync(path.join(WEB, "app/globals.css"), "utf8");

describe("css-completo", () => {
  it("con la hoja al día no falta ninguno", () => expect(coloresQueFaltan(globals, globals)).toEqual([]));
  it("lo que pasó el 2026-12-26: la hoja de antes, sin los colores de turno", () => {
    const vieja = globals.replace(/--color-(turno-\w+|sobre-tarde|de-mas): [^;]+;/g, "");
    expect(coloresQueFaltan(globals, vieja).sort()).toEqual(["--color-de-mas", "--color-sobre-tarde", "--color-turno-largo", "--color-turno-manana", "--color-turno-tarde"]);
  });
  it("si no encuentra qué mirar, falla en vez de aprobar", () => expect(() => coloresQueFaltan("", globals)).toThrow());
  it("corre en cada compilación", () => {
    expect(JSON.parse(readFileSync(path.join(WEB, "package.json"), "utf8")).scripts.build).toBe("next build && node ci/css-completo.mjs");
    expect(readFileSync(path.join(WEB, "next.config.ts"), "utf8")).toMatch(/turbopackFileSystemCacheForBuild: false/);
  });
});
