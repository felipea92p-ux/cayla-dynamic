// La hora de una corrección decide cuánto se paga: lo que se teclea tiene que entenderse igual en cualquier computadora.
import { describe, expect, it } from "vitest";
import { docePasadas, horaHablada, leerHora, mientrasEscribe } from "@/lib/admin/hora-escrita";

describe("leerHora", () => {
  it.each([
    ["1832", "18:32"], ["18:32", "18:32"], ["832", "08:32"], ["8:05", "08:05"], ["18.05", "18:05"], ["0000", "00:00"], ["23:59", "23:59"],
    ["6:32 pm", "18:32"], ["6:32 p. m.", "18:32"], ["632p", "18:32"], ["12:15 am", "00:15"], ["12:15 pm", "12:15"], ["6:32 a. m.", "06:32"],
  ])("«%s» es %s", (escrito, hora) => expect(leerHora(escrito)).toBe(hora));

  it.each(["", "1", "18", "18:", "18:3", "14:3", "13:0", "12:4", "10:1", "20:5", "1:3", "14:035", "24:00", "12:60", "13:10 pm", "18325", "hola"])("«%s» no es una hora completa", (escrito) => {
    expect(leerHora(escrito)).toBeNull();
  });
});

describe("mientrasEscribe", () => {
  const teclear = (teclas: string) => [...teclas].reduce((v, t) => mientrasEscribe(v + t, v), "");
  it("pone los dos puntos y el cero solos", () => {
    expect(teclear("1832")).toBe("18:32");
    expect(teclear("832")).toBe("08:32");
    expect(teclear("18:32")).toBe("18:32");
    expect(teclear("0905")).toBe("09:05");
    expect(teclear("1:30")).toBe("01:30");
  });
  it("no deja pasar de cuatro números", () => expect(teclear("183299")).toBe("18:32"));
  it("con «p» pasa a la tarde", () => expect(teclear("632p")).toBe("18:32"));
  it("mientras falta una cifra nunca se lee como otra hora", () => {
    for (let h = 0; h < 24; h++) for (let m = 0; m < 60; m++) {
      const t = `${String(h).padStart(2, "0")}${String(m).padStart(2, "0")}`;
      expect(leerHora(teclear(t)), t).toBe(`${t.slice(0, 2)}:${t.slice(2)}`);
      expect(leerHora(teclear(t.slice(0, 3))), t.slice(0, 3)).toBeNull();
    }
  });
  it("se puede borrar hasta dejarlo vacío", () => {
    let v = "18:32";
    for (let i = 0; i < 6 && v; i++) v = mientrasEscribe(v.slice(0, -1), v);
    expect(v).toBe("");
  });
});

it("la hora hablada y las doce horas después", () => {
  expect(horaHablada("18:32")).toBe("6:32 p. m.");
  expect(horaHablada("00:05")).toBe("12:05 a. m.");
  expect(horaHablada("12:00")).toBe("12:00 p. m.");
  expect(docePasadas("06:32")).toBe("18:32");
  expect(docePasadas("18:32")).toBeNull();
});
