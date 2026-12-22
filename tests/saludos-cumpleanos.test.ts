import { describe, expect, it } from "vitest";
// React vive en el paquete de la web, no en la raíz: se importa desde ahí, como
// en `comunicacion-cargos.test.ts`.
import { createElement } from "../apps/web/node_modules/react";
import { renderToStaticMarkup } from "../apps/web/node_modules/react-dom/server.node.js";
import type { MiBono } from "../apps/web/lib/mi-bono";
import { SALUDOS_CUMPLEANOS, esMesDeCumpleanos, saludoInicial } from "../apps/web/lib/saludos-cumpleanos";
import { SaludoCumpleanos } from "@/app/(mio)/mio/saludo-cumpleanos";

const bono = (estado: MiBono["estado"], mes: number | null): MiBono => ({
  estado, mes_cumpleanos: mes, anio: 2026, monto: null, documento_id: null, pedido_el: null, entregado_el: null,
});

describe("saludo de cumpleaños", () => {
  it("son exactamente 16 mensajes, sin repetirse", () => {
    expect(SALUDOS_CUMPLEANOS).toHaveLength(16);
    expect(new Set(SALUDOS_CUMPLEANOS).size).toBe(16);
  });

  it("ninguno promete plata ni nombra el bono: le sale también a quien no lo tiene", () => {
    for (const m of SALUDOS_CUMPLEANOS) {
      expect(m).not.toMatch(/S\/|soles|bono|pago|plata|dinero|\d/i);
      expect(m).not.toMatch(/emplead|jefe|sucursal|RRHH/i);
    }
  });

  it("aparece desde el día 1 hasta el último día del mes, en cualquier estado del bono", () => {
    for (const estado of ["no_aplica", "este_mes", "pedido", "en_boleta", "entregado"] as const) {
      expect(esMesDeCumpleanos(bono(estado, 10), "2026-10-01")).toBe(true);
      expect(esMesDeCumpleanos(bono(estado, 10), "2026-10-31")).toBe(true);
    }
  });

  it("no aparece fuera de su mes, ni sin fecha de nacimiento", () => {
    expect(esMesDeCumpleanos(bono("proximo", 10), "2026-09-30")).toBe(false);
    expect(esMesDeCumpleanos(bono("vencido", 10), "2026-11-01")).toBe(false);
    expect(esMesDeCumpleanos(bono("sin_fecha", null), "2026-10-13")).toBe(false);
    expect(esMesDeCumpleanos(null, "2026-10-13")).toBe(false);
  });

  it("el mensaje inicial cae siempre dentro de la lista, el 31 incluido", () => {
    for (let d = 1; d <= 31; d++) {
      const i = saludoInicial(`2026-10-${String(d).padStart(2, "0")}`);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(16);
    }
  });
});

// Lo que pasó: desde la 0630 (2026-12-07) el bono se pide hasta dos días antes
// del cierre del periodo que termina en su mes, pero el saludo de Info siguió
// diciendo «Tienes todo el mes» debajo del botón. Al 2026-12-21 una integrante
// con cumpleaños en diciembre leía que tenía hasta el 31, y el plazo cerraba el
// 29: pasado ese día el botón desaparece y el bono se pierde. Se dibuja el saludo
// entero, y no solo la frase, porque lo que falló fue una copia en el componente.
describe("saludo de cumpleaños · lo que promete debajo del botón (0630)", () => {
  const dibujar = (x: Partial<MiBono>, hoy: string) =>
    renderToStaticMarkup(createElement(SaludoCumpleanos, {
      nombre: "Ana", hoy,
      bono: {
        estado: "este_mes", mes_cumpleanos: 12, anio: 2026, monto: 180,
        documento_id: null, pedido_el: null, entregado_el: null, ...x,
      },
    }));

  it("diciembre de 2026 cierra el 31: dice «hasta el 29 de diciembre», no «todo el mes»", () => {
    const html = dibujar({ plazo_hasta: "2026-12-29" }, "2026-12-21");
    expect(html).toContain("Firmar mi bono de cumpleaños");
    expect(html).toContain("Lo firmas con tu firma digital. Tienes hasta el 29 de diciembre.");
    expect(html).not.toMatch(/todo el mes/i);
  });

  it("un mes que cierra el 28 da el 26: la fecha sale de la base, no del calendario", () => {
    const html = dibujar({ mes_cumpleanos: 2, anio: 2027, plazo_hasta: "2027-02-26" }, "2027-02-03");
    expect(html).toContain("Tienes hasta el 26 de febrero.");
    expect(html).not.toMatch(/todo el mes/i);
  });

  it("sin plazo (base sin la 0630) no promete ninguno", () => {
    const html = dibujar({ plazo_hasta: null }, "2026-12-21");
    expect(html).toContain("Lo firmas con tu firma digital.");
    expect(html).not.toMatch(/Tienes|todo el mes/i);
  });

  it("plazo cerrado: ni botón ni nota — el saludo sigue, la promesa no", () => {
    const html = dibujar({ estado: "no_pidio", plazo_hasta: "2026-12-29" }, "2026-12-30");
    expect(html).toContain("Feliz cumpleaños, Ana");
    expect(html).not.toContain("Firmar mi bono");
    expect(html).not.toMatch(/Lo firmas|Tienes hasta/);
  });
});
