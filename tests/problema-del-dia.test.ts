// ============================================================================
// problema-del-dia.test.ts — el nombre del problema dice la verdad
// ============================================================================
// Dos cosas que defender. Una: esta función y `fn_dia_incoherente` (0082) opinan lo mismo sobre si un día está roto; si se
// separan, la lista diría «Marcas desordenadas» sin saber por qué, o peor, un día sano saldría con un problema. Dos: el
// arreglo que se ofrece primero es el que corresponde, porque es el botón que se va a apretar.
// ============================================================================
import { describe, expect, it } from "vitest";
import { PARES_SALIDA_RETORNO, TIPOS_MARCA, type TipoMarca } from "@cayla-dynamic/shared";
import { laMarca, problemaDelDia, type MarcaDeSecuencia } from "@/lib/admin/problema-del-dia";

const m = (tipo: TipoMarca, hhmm: string): MarcaDeSecuencia => ({ id: `${tipo}-${hhmm}`, tipo, timestamp_marca: `2026-12-28T${hhmm}:00-05:00` });

/** fn_dia_incoherente (0082), renglón por renglón. */
function incoherenteSegunLaBase(tipos: TipoMarca[]): boolean {
  let estado: "sin_entrada" | "adentro" | "fuera" | "cerrado" = "sin_entrada";
  let esperado: string | null = null;
  const pares = PARES_SALIDA_RETORNO as Record<string, string>;
  for (const t of tipos) {
    if (estado === "sin_entrada") { if (t !== "entrada") return true; estado = "adentro"; }
    else if (estado === "cerrado") return true;
    else if (estado === "fuera") { if (t !== esperado) return true; estado = "adentro"; esperado = null; }
    else if (t === "salida_final") estado = "cerrado";
    else if (t in pares) { estado = "fuera"; esperado = pares[t]; }
    else return true;
  }
  return false;
}

describe("opina lo mismo que la base", () => {
  it("con todas las secuencias de hasta cuatro marcas", () => {
    const tipos: TipoMarca[] = ["entrada", "salida_final", "salida_almuerzo", "retorno_almuerzo", "salida_tramite", "retorno_tramite"];
    let revisadas = 0;
    const probar = (sec: TipoMarca[]) => {
      const problema = problemaDelDia(sec.map((t, i) => m(t, `${String(8 + i).padStart(2, "0")}:00`)));
      expect(problema !== null, sec.join(" → ")).toBe(incoherenteSegunLaBase(sec));
      if (problema) expect(problema.arreglos.length, sec.join(" → ")).toBeGreaterThan(0);
      revisadas++;
      if (sec.length < 4) tipos.forEach((t) => probar([...sec, t]));
    };
    probar([]);
    expect(revisadas).toBe(1 + 6 + 36 + 216 + 1296);
  });
});

describe("cada caso tiene su nombre y su arreglo", () => {
  it("falta la entrada: se ofrece agregarla y el hueco va delante de la primera marca", () => {
    const p = problemaDelDia([m("salida_almuerzo", "18:02"), m("retorno_almuerzo", "18:32"), m("salida_final", "22:18")])!;
    expect(p.corto).toBe("Falta la entrada");
    expect(p.falta).toEqual({ tipo: "entrada", antesDe: "salida_almuerzo-18:02" });
    expect(p.arreglos[0]).toEqual({ clase: "agregar", tipo: "entrada" });
    expect(p.explicacion).toContain("18:02");
  });

  it("falta el regreso de almuerzo", () => {
    const p = problemaDelDia([m("entrada", "14:13"), m("salida_almuerzo", "18:02"), m("salida_final", "22:18")])!;
    expect(p.corto).toBe("Falta el regreso de almuerzo");
    expect(p.falta).toEqual({ tipo: "retorno_almuerzo", antesDe: "salida_final-22:18" });
  });

  it("un regreso sin su salida: falta la salida, o sobra el regreso", () => {
    const p = problemaDelDia([m("entrada", "09:00"), m("retorno_tramite", "11:00"), m("salida_final", "18:00")])!;
    expect(p.corto).toBe("Falta la salida por trámite");
    expect(p.arreglos).toEqual([{ clase: "agregar", tipo: "salida_tramite" }, { clase: "anular", id: "retorno_tramite-11:00" }]);
  });

  it("la salida final antes del regreso son marcas cruzadas, no una marca que falta", () => {
    const p = problemaDelDia([m("entrada", "08:00"), m("salida_almuerzo", "12:30"), m("salida_final", "13:00"), m("retorno_almuerzo", "13:30")])!;
    expect(p.corto).toBe("Marcas cruzadas");
    expect(p.falta).toBeNull();
    expect(p.ids).toEqual(["salida_final-13:00", "retorno_almuerzo-13:30"]);
  });

  it("entrada repetida: se ofrece anular la segunda primero, porque el día se calcula con la primera", () => {
    const p = problemaDelDia([m("entrada", "09:00"), m("entrada", "09:01"), m("salida_almuerzo", "13:02")])!;
    expect(p.corto).toBe("Entrada repetida");
    expect(p.arreglos).toEqual([{ clase: "anular", id: "entrada-09:01" }, { clase: "anular", id: "entrada-09:00" }]);
  });

  it("una salida final a la hora del almuerzo: primero se ofrece cambiar esa salida", () => {
    const p = problemaDelDia([m("entrada", "09:00"), m("salida_final", "13:00"), m("retorno_almuerzo", "14:00"), m("salida_final", "18:00")])!;
    expect(p.corto).toBe("Marcas después de salir");
    expect(p.arreglos[0]).toEqual({ clase: "editar", id: "salida_final-13:00" });
  });

  it("dos salidas finales: se ofrece anular la primera, que es la que no paga", () => {
    const p = problemaDelDia([m("entrada", "09:00"), m("salida_final", "18:00"), m("salida_final", "19:30")])!;
    expect(p.arreglos[0]).toEqual({ clase: "anular", id: "salida_final-18:00" });
  });

  it("el regreso de OTRA salida no se confunde con el que falta", () => {
    const p = problemaDelDia([m("entrada", "09:00"), m("salida_personal", "10:00"), m("salida_almuerzo", "13:00"), m("retorno_almuerzo", "14:00"), m("salida_personal", "16:00"), m("retorno_personal", "16:30"), m("salida_final", "18:00")])!;
    expect(p.corto).toBe("Falta el regreso de asunto personal");
    expect(p.falta).toEqual({ tipo: "retorno_personal", antesDe: "salida_almuerzo-13:00" });
  });

  it("un regreso marcado dos veces es un regreso repetido, no una salida que falta", () => {
    const p = problemaDelDia([m("entrada", "09:00"), m("salida_almuerzo", "13:00"), m("retorno_almuerzo", "14:00"), m("retorno_almuerzo", "14:05"), m("salida_final", "18:00")])!;
    expect(p.corto).toBe("Regreso de almuerzo repetido");
    expect(p.arreglos[0]).toEqual({ clase: "anular", id: "retorno_almuerzo-14:05" });
  });

  it("la salida a almuerzo marcada dos veces es una repetida, aunque después haya regreso", () => {
    const p = problemaDelDia([m("entrada", "09:00"), m("salida_almuerzo", "13:00"), m("salida_almuerzo", "13:02"), m("retorno_almuerzo", "14:00"), m("salida_final", "18:00")])!;
    expect(p.corto).toBe("Salida a almuerzo repetida");
    expect(p.arreglos[0]).toEqual({ clase: "anular", id: "salida_almuerzo-13:00" });
  });

  it("cuando el botón principal anula una repetida, nunca toca la entrada ni la salida con las que se paga", () => {
    const tipos: TipoMarca[] = ["entrada", "salida_final", "salida_almuerzo", "retorno_almuerzo"];
    let vistas = 0;
    const probar = (sec: TipoMarca[]) => {
      const marcas = sec.map((t, i) => m(t, `${String(8 + i).padStart(2, "0")}:00`));
      const p = problemaDelDia(marcas);
      const primero = p?.arreglos[0];
      if (primero?.clase === "anular") {
        vistas++;
        expect(primero.id, sec.join(" → ")).not.toBe(marcas.find((x) => x.tipo === "entrada")?.id);
        expect(primero.id, sec.join(" → ")).not.toBe(marcas.filter((x) => x.tipo === "salida_final").at(-1)?.id);
      }
      if (sec.length < 5) tipos.forEach((t) => probar([...sec, t]));
    };
    probar([]);
    expect(vistas).toBeGreaterThan(50);
  });

  it("no depende del orden en que llegan", () => {
    expect(problemaDelDia([m("salida_final", "18:00"), m("entrada", "09:00")])).toBeNull();
  });
});

it("cada tipo se puede decir dentro de una frase", () => {
  for (const t of TIPOS_MARCA) expect(laMarca(t)).toMatch(/^(la|el) [a-záéíóúñ]/);
});
