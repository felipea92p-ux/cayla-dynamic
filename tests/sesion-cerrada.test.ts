// ============================================================================
// sesion-cerrada.test.ts — Cuándo avisar que la sesión del panel se cerró
// ============================================================================
// El 2026-12-10 Felipe recibió «No tienes permiso para hacer esto.» al guardar
// un horario con su cuenta de admin: el navegador se había quedado sin sesión y
// nada en el panel se enteró. `lib/sesion-cerrada.ts` decide cuándo avisarlo, y
// el peor error posible ahí es el falso positivo: una barra roja de «tu sesión
// se cerró» a quien sí tiene sesión le enseña a ignorarla. Por eso cada camino
// que NO debe avisar tiene su caso, igual que los que sí.
// ============================================================================
import { afterEach, describe, expect, it, vi } from "vitest";
import { CLAVE_SESION_PANEL } from "@cayla-dynamic/database";
import { haySesionDelPanel, siguienteEstado, type EstadoSesion } from "../apps/web/lib/sesion-cerrada";
import { mensajeDeError } from "../apps/web/lib/admin/mensaje-error";

const SIN_SABER: EstadoSesion = { tipo: "sin_saber" };
const ABIERTA_A: EstadoSesion = { tipo: "abierta", uid: "a" };
const CERRADA_A: EstadoSesion = { tipo: "cerrada", uid: "a" };

describe("avisa cuando una sesión que había se va sola", () => {
  it("abierta → sin sesión: cerrada", () => {
    expect(siguienteEstado(ABIERTA_A, null, false)).toEqual(CERRADA_A);
  });

  it("cerrada → vuelve la MISMA cuenta: abierta otra vez, sin pedir recargar", () => {
    expect(siguienteEstado(CERRADA_A, "a", false)).toEqual(ABIERTA_A);
  });

  it("cerrada → entra OTRA cuenta: pide recargar, la pantalla es de la anterior", () => {
    expect(siguienteEstado(CERRADA_A, "b", false)).toEqual({ tipo: "otra_cuenta", uid: "a", uidNuevo: "b" });
  });

  it("abierta → cambia de cuenta sin pasar por «sin sesión» (otra pestaña): otra_cuenta", () => {
    expect(siguienteEstado(ABIERTA_A, "b", false)).toEqual({ tipo: "otra_cuenta", uid: "a", uidNuevo: "b" });
  });

  it("otra_cuenta → vuelve la cuenta original: abierta", () => {
    expect(siguienteEstado({ tipo: "otra_cuenta", uid: "a", uidNuevo: "b" }, "a", false)).toEqual(ABIERTA_A);
  });

  it("otra_cuenta → esa otra sesión también se va: cerrada a nombre de la cuenta de la pantalla", () => {
    expect(siguienteEstado({ tipo: "otra_cuenta", uid: "a", uidNuevo: "b" }, null, false)).toEqual(CERRADA_A);
  });
});

describe("no avisa cuando no corresponde", () => {
  it("una pestaña que se abrió sin sesión no avisa: el login y las pantallas ya redirigen", () => {
    expect(siguienteEstado(SIN_SABER, null, false)).toBe(SIN_SABER);
  });

  it("«Cerrar sesión» a propósito no avisa, ni aunque hubiera una sesión abierta", () => {
    expect(siguienteEstado(ABIERTA_A, null, true)).toEqual(SIN_SABER);
  });

  it("la primera sesión que se ve solo se anota", () => {
    expect(siguienteEstado(SIN_SABER, "a", false)).toEqual(ABIERTA_A);
  });

  it("después de salir a propósito, entrar con otra cuenta no pide recargar: no había nada que mostrar", () => {
    const tras = siguienteEstado(ABIERTA_A, null, true);
    expect(siguienteEstado(tras, "b", false)).toEqual({ tipo: "abierta", uid: "b" });
  });

  it("la misma sesión que se renueva devuelve el mismo objeto (no redibuja)", () => {
    expect(siguienteEstado(ABIERTA_A, "a", false)).toBe(ABIERTA_A);
    expect(siguienteEstado(CERRADA_A, null, false)).toBe(CERRADA_A);
  });
});

// ── Lo que ve la persona en el aviso de error ───────────────────────────────

function conAlmacen(guardado: Record<string, string>) {
  vi.stubGlobal("window", {
    localStorage: { getItem: (k: string) => (k in guardado ? guardado[k] : null) },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const PERMISO = { code: "42501", message: "permission denied for function fn_set_horario_semanal" };

describe("un 42501 sin sesión dice que la sesión se cerró, no que falta permiso", () => {
  it("sin sesión guardada: lo dice, y lo dice entero aunque haya acción", () => {
    conAlmacen({});
    expect(mensajeDeError(PERMISO)).toMatch(/^Tu sesión se cerró/);
    expect(mensajeDeError(PERMISO, "guardar el horario")).toMatch(/^No se pudo guardar el horario: Tu sesión se cerró/);
  });

  it("con sesión guardada: es falta de permiso de verdad y lo sigue diciendo así", () => {
    conAlmacen({ [CLAVE_SESION_PANEL]: "{}" });
    expect(mensajeDeError(PERMISO)).toBe("No tienes permiso para hacer esto.");
  });

  it("en el servidor (sin window) no se sabe, así que queda lo de siempre", () => {
    expect(haySesionDelPanel()).toBeNull();
    expect(mensajeDeError(PERMISO)).toBe("No tienes permiso para hacer esto.");
  });

  it("si el almacén no se deja leer, tampoco se adivina", () => {
    vi.stubGlobal("window", {
      localStorage: { getItem: () => { throw new Error("SecurityError"); } },
    });
    expect(haySesionDelPanel()).toBeNull();
    expect(mensajeDeError(PERMISO)).toBe("No tienes permiso para hacer esto.");
  });

  it("la sesión de OTRA superficie (el terminal) no cuenta como sesión del panel", () => {
    conAlmacen({ "cayla-auth-terminal": "{}" });
    expect(haySesionDelPanel()).toBe(false);
  });

  it("solo el 42501: otros errores sin sesión no cambian", () => {
    conAlmacen({});
    expect(mensajeDeError({ code: "23505", message: "duplicate key" })).toBe(
      "Ya existe un registro igual. Revisa si no lo guardaste antes.",
    );
    expect(mensajeDeError({ code: "P0001", message: "Escribe el motivo." })).toBe("Escribe el motivo.");
  });
});
