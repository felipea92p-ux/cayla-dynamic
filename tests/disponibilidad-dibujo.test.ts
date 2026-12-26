// Cómo se dibuja un día de disponibilidad en Horarios, y cómo se parte un cambio del historial en antes y después.
import { describe, expect, it } from "vitest";
import { textoDelDia, trozosDelDia, type DiaTipo, type Tramo } from "@/lib/disponibilidad";
import { antesYDespues, type EntradaHistorial } from "@/lib/historial-horario";

const ABRE = 7 * 60 + 45, CIERRA = 20 * 60 + 45;
const horas = (...tramos: [string, string, Tramo["estado"]][]): DiaTipo => ({ modo: "horas", tramos: tramos.map(([desde, hasta, estado]) => ({ desde, hasta, estado })) });
const dibujo = (d?: DiaTipo) => trozosDelDia(d, ABRE, CIERRA).map((t) => `${t.estado} ${t.desde}-${t.hasta}`);
const texto = (d?: DiaTipo) => textoDelDia(trozosDelDia(d, ABRE, CIERRA));

describe("trozosDelDia", () => {
  it("sin nada registrado puede todo el día, y un día entero marcado es un solo trozo", () => {
    expect(dibujo()).toEqual(["puede 465-1245"]);
    expect(dibujo({ modo: "no_puede", tramos: [] })).toEqual(["no_puede 465-1245"]);
    expect(dibujo({ modo: "prefiere_no", tramos: [] })).toEqual(["prefiere_no 465-1245"]);
  });
  it("cubre el día entero, sin huecos ni montarse", () => {
    const t = trozosDelDia(horas(["10:00", "12:00", "no_puede"], ["15:00", "17:00", "prefiere_no"]), ABRE, CIERRA);
    expect(t[0].desde).toBe(ABRE);
    expect(t[t.length - 1].hasta).toBe(CIERRA);
    t.slice(1).forEach((x, i) => expect(x.desde).toBe(t[i].hasta));
    expect(t.map((x) => x.estado)).toEqual(["puede", "no_puede", "puede", "prefiere_no", "puede"]);
  });
  it("si dos tramos se pisan manda el más restrictivo", () => {
    expect(dibujo(horas(["10:00", "14:00", "prefiere_no"], ["12:00", "13:00", "no_puede"]))).toEqual(["puede 465-600", "prefiere_no 600-720", "no_puede 720-780", "prefiere_no 780-840", "puede 840-1245"]);
  });
  it("los minutos sueltos de la apertura no se dibujan como un rato libre", () => {
    expect(dibujo(horas(["08:00", "14:00", "no_puede"]))).toEqual(["no_puede 465-840", "puede 840-1245"]);
    expect(dibujo(horas(["08:00", "20:30", "no_puede"]))).toEqual(["no_puede 465-1245"]);
  });
  it("lo de fuera del horario de la sede no cuenta", () => expect(dibujo(horas(["05:00", "07:30", "no_puede"], ["21:00", "23:00", "no_puede"]))).toEqual(["puede 465-1245"]));
});

describe("textoDelDia", () => {
  it("dice hasta cuándo o desde cuándo; calla si el dibujo ya lo dice todo", () => {
    expect(texto(horas(["16:30", "21:00", "no_puede"]))).toBe("hasta 16:30");
    expect(texto(horas(["08:00", "14:00", "no_puede"]))).toBe("desde 14:00");
    expect(texto(horas(["07:30", "09:00", "no_puede"], ["13:00", "21:00", "no_puede"]))).toBe("9:00–13:00");
    expect(texto()).toBeNull();
    expect(texto({ modo: "no_puede", tramos: [] })).toBeNull();
    expect(texto(horas(["10:00", "12:00", "no_puede"]))).toBeNull(); // libre antes y después: no cabe en una frase
  });
});

describe("antesYDespues", () => {
  const e = (detalle: string, tipo: EntradaHistorial["tipo"] = "turno") => ({ detalle, tipo }) as EntradaHistorial;
  it("parte un cambio y deja en paz lo que no lo es", () => {
    expect(antesYDespues(e("07:45–14:15 → descanso"))).toEqual({ antes: "07:45–14:15", luego: "descanso" });
    expect(antesYDespues(e("Pasa de 40 h a 45 h por semana", "jornada"))).toBeNull();
    expect(antesYDespues(e("a → b → c"))).toBeNull();
    expect(antesYDespues(e("a → b", "disponibilidad"))).toBeNull();
  });
});
