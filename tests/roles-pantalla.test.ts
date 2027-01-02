import { describe, expect, it } from "vitest";
import {
  consecuenciaDeNivel, esVersionCambiada, fraseDeActividad, inicialesDeNombre, nombreDeCopia, nombreDeNivel, pantallaVigente, personas,
} from "@/lib/admin/roles";

const base = { rol: null, persona: null, antes: null, despues: null, detalle: {} } as unknown as Parameters<typeof fraseDeActividad>[0];
const frase = (x: Partial<typeof base>) => fraseDeActividad({ ...base, ...x });

describe("la actividad se lee como una frase", () => {
  it("lo que se encendió, lo que se apagó y a dónde entra, por su nombre", () => {
    expect(frase({ accion: "modulos", rol: "Apoyo", detalle: { prende: ["horarios", "hoja_sede"], apaga: ["equipo"], entra_en: "horarios" } }))
      .toBe("encendió Horarios, Hoja de sede y apagó Equipo y puso Horarios como pantalla al entrar en «Apoyo»");
    expect(frase({ accion: "modulos", rol: "Apoyo", detalle: { entra_en: "automatica" } })).toBe("dejó automática la pantalla al entrar en «Apoyo»");
  });
  it("un módulo que ya no existe sale con su clave, no vacío", () => {
    expect(frase({ accion: "modulos", rol: "Apoyo", detalle: { apaga: ["uno_viejo"] } })).toBe("apagó uno_viejo en «Apoyo»");
  });
  it("crear, copiar, renombrar, archivar y restaurar", () => {
    expect(frase({ accion: "crear", rol: "Contador" })).toBe("creó «Contador»");
    expect(frase({ accion: "crear", rol: "Contador", detalle: { copia_de: "Líder DO" } })).toBe("creó «Contador» como copia de «Líder DO»");
    expect(frase({ accion: "renombrar", rol: "B", detalle: { antes: "A", despues: "B" } })).toBe("cambió el nombre de «A» a «B»");
    expect(frase({ accion: "renombrar", rol: "B", detalle: { antes: "B", despues: "B" } })).toBe("cambió la descripción de «B»");
    expect(frase({ accion: "archivar", rol: "B" })).toBe("archivó «B»");
    expect(frase({ accion: "restaurar", rol: "B" })).toBe("restauró «B»");
  });
  it("a quién se le dio, y qué tenía", () => {
    expect(frase({ accion: "asignar", persona: "Ana Ruiz", antes: "Líder de equipo", despues: "Apoyo" })).toBe("le dio a Ana Ruiz el rol «Apoyo». Tenía «Líder de equipo»");
    expect(frase({ accion: "nivel", persona: "Ana Ruiz", antes: "integrante", despues: "supervisor_sede" })).toBe("pasó a Ana Ruiz de Integrante a Líder de equipo");
  });
});

describe("cambiar de nivel se avisa antes de guardar", () => {
  it("si se queda en su nivel, no hay nada que avisar", () => {
    expect(consecuenciaDeNivel("Ana Ruiz", "supervisor_sede", "supervisor_sede")).toBeNull();
  });
  it("cada nivel dice lo suyo", () => {
    expect(consecuenciaDeNivel("Ana Ruiz", "integrante", "supervisor_sede")).toMatch(/^Ana pasa de Integrante a nivel Líder de equipo\..*cobertura/);
    expect(consecuenciaDeNivel("Ana Ruiz", "supervisor_sede", "integrante")).toMatch(/Deja de abrir el panel/);
    expect(consecuenciaDeNivel("Ana Ruiz", "supervisor_sede", "lider_do")).toMatch(/cuatro sedes/);
    expect(consecuenciaDeNivel("Ana Ruiz", "lider_do", "admin")).toMatch(/Verá todo, incluidos los sueldos/);
  });
});

describe("los detalles", () => {
  it("una copia nunca choca de nombre ni pasa de 40 letras", () => {
    expect(nombreDeCopia("Apoyo", ["Apoyo"])).toBe("Apoyo (copia)");
    expect(nombreDeCopia("Apoyo", ["Apoyo", "apoyo (COPIA)"])).toBe("Apoyo (copia 2)");
    expect(nombreDeCopia("x".repeat(40), []).length).toBeLessThanOrEqual(40);
  });
  it("apagar el módulo elegido devuelve la entrada a automática", () => {
    expect(pantallaVigente("horarios", ["horarios"])).toBe("horarios");
    expect(pantallaVigente("horarios", ["equipo"])).toBeNull();
    expect(pantallaVigente(null, ["equipo"])).toBeNull();
  });
  it("iniciales, plurales y el nivel que no abre el panel", () => {
    expect(inicialesDeNombre("Ana Ruiz")).toBe("AR");
    expect(inicialesDeNombre("Ana María Ruiz Soto")).toBe("AR");
    expect(inicialesDeNombre("")).toBe("");
    expect([personas(1), personas(0), personas(13)]).toEqual(["1 persona", "0 personas", "13 personas"]);
    expect(nombreDeNivel("integrante")).toBe("Integrante");
  });
  it("solo el choque de versión se trata como tal", () => {
    expect(esVersionCambiada({ hint: "version_cambiada" })).toBe(true);
    expect(esVersionCambiada({ hint: null })).toBe(false);
    expect(esVersionCambiada(null)).toBe(false);
  });
});
