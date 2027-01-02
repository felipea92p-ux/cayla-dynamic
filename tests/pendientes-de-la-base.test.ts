// Lo que hay que atender en Horario base, en una línea por tema y por sede (2026-12-29).
import { describe, expect, it } from "vitest";
import { pendientesDeLaBase, type LoQueLePasa } from "@/lib/admin/pendientes-de-la-base";
import { loPrimero } from "@/lib/admin/pendientes-de-la-semana";

const SEDES: Record<string, string> = { tru: "Tienda Trujillo", aqp: "Tienda Arequipa", lim: "Taller Lima" };
const g = (id: string, sede: string, ...temas: LoQueLePasa["temas"]): LoQueLePasa => ({ id, corto: `${id} X.`, sede, temas });
const mira = (gente: LoQueLePasa[], sede = "tru") => pendientesDeLaBase(gente, sede, (id) => SEDES[id]);

describe("lo que hay que atender", () => {
  it("si a nadie le pasa nada, no dice nada", () => expect(mira([g("Ana", "tru")])).toEqual([]));
  it("con una persona dice su nombre; con varias, cuántas", () => {
    expect(mira([g("Ana", "tru", "sin")]).map((x) => x.texto)).toEqual(["Falta el horario de Ana X."]);
    expect(mira([g("Ana", "tru", "sin"), g("Eva", "tru", "sin")])).toMatchObject([{ texto: "Faltan 2 horarios", nombre: "sin horario", n: 2, ids: ["Ana", "Eva"] }]);
  });
  it("lo de otra sede dice cuál, y va después de lo de la que se mira", () =>
    expect(mira([g("Luz", "lim", "sin"), g("Eva", "aqp", "sin"), g("Ana", "tru", "sin")]).map((x) => x.texto))
      .toEqual(["Falta el horario de Ana X.", "Falta el horario de Luz X. en Taller Lima", "Falta el horario de Eva X. en Tienda Arequipa"]));
  it("lo primero es quien no tiene horario, aunque sea de otra sede: sus días no se miden", () =>
    expect(loPrimero(mira([g("Ana", "tru", "despues", "libre"), g("Eva", "aqp", "sin")]))?.texto).toBe("Falta el horario de Eva X. en Tienda Arequipa"));
  it("a una persona le pueden pasar dos cosas", () =>
    expect(mira([g("Ana", "tru", "maximo", "libre")]).map((x) => x.clave)).toEqual(["maximo|tru", "libre|tru"]));
});
