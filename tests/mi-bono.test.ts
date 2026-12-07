import { describe, expect, it } from "vitest";
import {
  invitacionAPedirBono, mostrarBonoEnInfo, plazoCerradoBono, puedePedirBono, type MiBono,
} from "../apps/web/lib/mi-bono";

// El bono de cumpleaños desde la 0630: se pide del día 1 de su mes hasta dos
// días antes del cierre del periodo de pago que termina ese mes. Lo que se
// defiende acá es lo que la pantalla decide sola —qué frase y cuándo mostrar la
// tarjeta—; quién puede pedirlo lo decide la base y lo prueba la pgTAP 515.
const bono = (x: Partial<MiBono>): MiBono => ({
  estado: "este_mes", mes_cumpleanos: 12, anio: 2026, monto: 180,
  documento_id: null, pedido_el: null, entregado_el: null, ...x,
});

describe("mi-bono · el plazo (0630)", () => {
  it("la invitación dice el último día en palabras, sin el año", () => {
    expect(invitacionAPedirBono(bono({ plazo_hasta: "2026-12-29" })))
      .toBe("Es el mes de tu cumpleaños. Pídelo firmando tu constancia. Tienes hasta el 29 de diciembre.");
  });

  it("un día de un dígito no lleva cero: «5 de noviembre», no «05»", () => {
    expect(invitacionAPedirBono(bono({ mes_cumpleanos: 11, plazo_hasta: "2027-11-05" })))
      .toContain("hasta el 5 de noviembre.");
  });

  it("sin plazo (base sin la 0630) no inventa una fecha", () => {
    expect(invitacionAPedirBono(bono({}))).not.toContain("hasta");
  });

  it("«aún estás a tiempo» solo sale si la base todavía dice «vencido»", () => {
    expect(invitacionAPedirBono(bono({ estado: "vencido" }))).toContain("aún estás a tiempo");
    expect(invitacionAPedirBono(bono({ estado: "este_mes", plazo_hasta: "2026-12-29" })))
      .not.toContain("aún estás a tiempo");
  });

  it("plazo cerrado: dice cuándo cerró y no promete pagarlo", () => {
    const t = plazoCerradoBono(bono({ estado: "no_pidio", plazo_hasta: "2026-12-29" }));
    expect(t).toContain("cerró el 29 de diciembre");
    expect(t).not.toMatch(/todavía|aún|pídelo/i);
  });

  it("no_pidio no habilita el botón", () => {
    expect(puedePedirBono(bono({ estado: "no_pidio" }))).toBe(false);
    expect(puedePedirBono(bono({ estado: "este_mes" }))).toBe(true);
  });
});

describe("mi-bono · cuándo va la tarjeta en Info", () => {
  it("plazo cerrado en su mes: sí, para explicar por qué ya no está el botón", () => {
    expect(mostrarBonoEnInfo(bono({ estado: "no_pidio", mes_cumpleanos: 12 }), "2026-12-30")).toBe(true);
  });

  it("plazo cerrado de otro mes: no — once meses de «no lo pediste» es ruido", () => {
    expect(mostrarBonoEnInfo(bono({ estado: "no_pidio", mes_cumpleanos: 10 }), "2026-12-07")).toBe(false);
  });

  it("este_mes: sí", () => {
    expect(mostrarBonoEnInfo(bono({}), "2026-12-07")).toBe(true);
  });
});
