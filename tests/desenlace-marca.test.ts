// ============================================================================
// desenlace-marca.test.ts — el terminal no dice «guardada» si no lo está
// ============================================================================
// EL CASO (Trujillo, 2026-12-02): una marca no se pudo enviar (la Mac había
// perdido su sesión) ni guardar en la cola, y la pantalla dijo «Tu marca quedó
// guardada, pero NO se está enviando». Aquí se recorren las combinaciones de
// «¿quedó en la cola?» × «¿qué contestó el servidor?».
// ============================================================================
import { describe, expect, it } from "vitest";
import { desenlaceDeMarca, mensajeDeMarca, type ResultadoDeMarcar } from "@/lib/terminal/desenlace-marca";

const base: ResultadoDeMarcar = { encolada: true, confirmada: false, rechazada: false, sinSesion: false };
const datos = { nombre: "Ana", tipo: "Entrada", timestampCliente: "2026-12-02T21:11:21.000Z", sinSesion: false };

describe("desenlaceDeMarca", () => {
  it.each([
    [{ confirmada: true }, "registrada"],
    [{ confirmada: true, encolada: false }, "registrada"],
    [{}, "en_cola"],
    [{ sinSesion: true }, "en_cola_sin_sesion"],
    [{ rechazada: true }, "rechazada"],
    [{ rechazada: true, encolada: false }, "rechazada"],
    [{ encolada: false }, "perdida"],
    [{ encolada: false, sinSesion: true }, "perdida"],
  ] as const)("%o → %s", (cambio, esperado) => {
    expect(desenlaceDeMarca({ ...base, ...cambio })).toBe(esperado);
  });
});

describe("mensajeDeMarca", () => {
  it("una marca perdida nunca dice «guardada», «Listo» ni «se sincronizará»", () => {
    for (const sinSesion of [false, true]) {
      const { texto, tono } = mensajeDeMarca("perdida", { ...datos, sinSesion });
      expect(texto).not.toMatch(/guardada|Listo|sincronizar/i);
      expect(texto).toContain("NO quedó registrada");
      expect(tono).toBe("alerta");
    }
  });

  it("la marca perdida trae la hora de Lima, para que el líder la registre a mano", () => {
    expect(mensajeDeMarca("perdida", datos).texto).toContain("16:11");
  });

  it("dice la causa: la sesión perdida, o que no llegó", () => {
    expect(mensajeDeMarca("perdida", { ...datos, sinSesion: true }).texto).toContain("perdió su vínculo");
    expect(mensajeDeMarca("perdida", datos).texto).toContain("no llegó al sistema");
  });

  it("«guardada» solo cuando de verdad está en la cola", () => {
    expect(mensajeDeMarca("en_cola_sin_sesion", datos).texto).toContain("quedó guardada");
    expect(mensajeDeMarca("en_cola", datos).texto).toContain("se sincronizará");
    expect(mensajeDeMarca("registrada", datos)).toEqual({ texto: "Listo — Entrada de Ana", tono: "ok" });
  });
});
