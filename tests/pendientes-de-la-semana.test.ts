import { describe, expect, it } from "vitest";
import { cambioPartido, loPrimero, type Pendiente } from "@/lib/admin/pendientes-de-la-semana";

const p = (clave: string, n: number, tono: Pendiente["tono"]): Pendiente => ({ clave, n, tono, texto: clave, cifra: String(n), nombre: clave });
const gente = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i), dia: "2026-12-29" }));

describe("lo primero que se dice", () => {
  it("lo rojo gana aunque venga después", () => expect(loPrimero([p("lider", 5, "ambar"), p("tope", 1, "rojo")])?.clave).toBe("tope"));
  it("sin nada rojo, el orden de la lista", () => expect(loPrimero([p("lider", 5, "ambar"), p("base", 118, "ambar")])?.clave).toBe("lider"));
  it("un rojo en cero no cuenta", () => expect(loPrimero([p("falta", 0, "rojo"), p("pedidos", 11, "pizarra")])?.clave).toBe("pedidos"));
  it("todo en cero: nada", () => expect(loPrimero([p("falta", 0, "rojo")])).toBeUndefined());
});

describe("el cambio del equipo, partido en cifra y palabras", () => {
  it.each([
    [3, 2, "+3 −2", "entran y salen: de 10 a 11"],
    [1, 0, "+1", "entra: de 10 a 11"],
    [2, 0, "+2", "entran: de 10 a 11"],
    [0, 1, "−1", "sale: de 10 a 11"],
  ])("entran %i y salen %i", (e, s, cifra, nombre) => expect(cambioPartido({ antes: 10, despues: 11, entran: gente(e), salen: gente(s) })).toEqual({ cifra, nombre }));
});
