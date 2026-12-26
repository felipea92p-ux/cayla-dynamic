// Horarios es un solo renglón con cuatro secciones (ADR 0010). Lo que se protege: que los enlaces de antes sigan llegando, con el día
// que traían, y que ninguna sección quede sin ruta o fuera del renglón que la enciende en el menú.
import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { NOMBRE_SECCION, RUTA_HORARIOS, SECCIONES_HORARIOS, conParametros } from "@/lib/admin/secciones-horarios";
import { esActivo } from "@/app/(admin)/admin/nav-items";

const ADMIN = join(__dirname, "..", "apps", "web", "app", "(admin)");

describe("las secciones de Horarios", () => {
  it("cada una tiene nombre, ruta propia y su pantalla en el disco", () => {
    expect(new Set(Object.values(RUTA_HORARIOS)).size).toBe(4);
    for (const s of SECCIONES_HORARIOS) {
      expect(NOMBRE_SECCION[s]).toBeTruthy();
      expect(existsSync(join(ADMIN, RUTA_HORARIOS[s], "page.tsx")), RUTA_HORARIOS[s]).toBe(true);
    }
  });

  it("todas encienden «Horarios» en el menú", () => {
    for (const s of SECCIONES_HORARIOS) expect(esActivo(RUTA_HORARIOS[s], "/admin/horarios"), s).toBe(true);
    // «Desempeño» (/admin/horas) no es Horarios, aunque se le parezca.
    expect(esActivo("/admin/horas", "/admin/horarios")).toBe(false);
  });
});

describe("conParametros", () => {
  it("lleva a la ruta nueva lo que traía la vieja", () => {
    expect(conParametros("/admin/horarios", { fecha: "2026-12-18" })).toBe("/admin/horarios?fecha=2026-12-18");
    expect(conParametros("/admin/horarios", {})).toBe("/admin/horarios");
    expect(conParametros("/admin/horarios", { a: ["1", "2"], b: undefined })).toBe("/admin/horarios?a=1&a=2");
  });
  it("escapa lo que no puede ir suelto en una dirección", () => {
    expect(conParametros("/x", { q: "a&b=c" })).toBe("/x?q=a%26b%3Dc");
  });
});
