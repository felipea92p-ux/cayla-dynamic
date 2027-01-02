// La siembra del entorno local (scripts/local/sembrar.mjs) fallaba según el día en que se corría: el 29 y el 30, por un día sin salida en un
// mes que ella misma cierra, y de marzo a mayo de un año no bisiesto, por periodos que se pisan. Se recorren todos los días de cinco años.
import { describe, expect, it } from "vitest";
import { diaDelOlvido, periodo, sumarDias } from "../scripts/local/fechas-de-siembra.mjs";

const DIAS: string[] = [];
for (let d = "2026-12-01"; d <= "2031-12-31"; d = sumarDias(d, 1)) DIAS.push(d);
const largo = (p: { ini: string; fin: string }) => (Date.parse(p.fin) - Date.parse(p.ini)) / 86_400_000 + 1;

describe("periodo", () => {
  it("los tres van seguidos, sin huecos ni días repetidos, y el primero contiene a hoy", () => {
    const malos = DIAS.filter((hoy) => {
      const [abierto, anterior, otro] = [0, 1, 2].map((n) => periodo(hoy, n));
      return !(abierto.ini <= hoy && hoy <= abierto.fin && sumarDias(anterior.fin, 1) === abierto.ini && sumarDias(otro.fin, 1) === anterior.ini);
    });
    expect(malos).toEqual([]);
  });
  it("duran lo que dura un mes", () => expect(DIAS.filter((hoy) => [0, 1, 2].some((n) => largo(periodo(hoy, n)) < 28 || largo(periodo(hoy, n)) > 31))).toEqual([]));
  it("después de un febrero de 28 días, empieza el 1 de marzo; de uno de 29, ese día", () => {
    expect(periodo("2027-03-15")).toEqual({ ini: "2027-03-01", fin: "2027-03-28" });
    expect(periodo("2028-03-15")).toEqual({ ini: "2028-02-29", fin: "2028-03-28" });
    expect(periodo("2026-12-29")).toEqual({ ini: "2026-12-29", fin: "2027-01-28" });
  });
});

describe("diaDelOlvido", () => {
  it("nunca cae en un periodo que la siembra paga, ni hoy", () => expect(DIAS.filter((hoy) => { const d = diaDelOlvido(hoy); return d !== null && (d < periodo(hoy).ini || d >= hoy); })).toEqual([]));
  it("hace dos días; el segundo día del periodo, ayer; el primero, ninguno", () => {
    expect(diaDelOlvido("2026-12-31")).toBe("2026-12-29");
    expect(diaDelOlvido("2026-12-30")).toBe("2026-12-29");
    expect(diaDelOlvido("2026-12-29")).toBeNull();
  });
});
