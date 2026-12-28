import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "../apps/web/node_modules/react";
import { renderToStaticMarkup } from "../apps/web/node_modules/react-dom/server.node.js";
import { BarraDelDia } from "@/components/disponibilidad/barra-del-dia";
import { EditorDisponibilidad } from "@/components/disponibilidad/editor-disponibilidad";
import { aplicarAtajo, inicialDe, rangoVisible, semanaVacia, type DiaTipo, type DisponibilidadInicial, type EstadoBloque } from "@/lib/disponibilidad";

// Lo que encontró la revisión del 2026-12-27 sobre el HTML que ella ve: el color decía una cosa y la palabra otra, lo guardado no volvía
// completo, y a fin de mes no se podía tocar una fecha de lo que queda del mes.

const puedo: DiaTipo = { modo: "puede", tramos: [] };
const etiquetas = (html: string) => [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]);

describe("una fecha dice lo que ya vale por la semana", () => {
  const barra = (fijo: DiaTipo, pincel: EstadoBloque = "no_puede") => etiquetas(renderToStaticMarkup(createElement(BarraDelDia, {
    nombre: "12 ene", corto: "12 ene", dia: puedo, fijo, rango: rangoVisible([]), pincel, quien: "tu" as const, alCambiar: () => {},
  })));
  it("con la tarde bloqueada, la voz no dice «Puedo»", () => {
    const e = barra(aplicarAtajo(semanaVacia(), "solo_mananas")[2]);
    expect(e).toContain("12 ene, todo el día: Por horas");
    expect(e).toContain("12 ene en la mañana: Puedo");
    expect(e).toContain("12 ene en la tarde: No puedo, por tu semana");
  });
  it("«Prefiero no» y unas horas sueltas también se dicen", () => {
    expect(barra({ modo: "prefiere_no", tramos: [] })).toContain("12 ene en la mañana: Prefiero no, por tu semana");
    expect(barra({ modo: "horas", tramos: [{ desde: "10:00", hasta: "12:00", estado: "no_puede" }] })).toContain("12 ene en la mañana: No puedo de 10:00 a 12:00, por tu semana");
  });
});

describe("el editor", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-27T17:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  const editor = (inicial?: DisponibilidadInicial, quien: "tu" | "ella" = "tu") => renderToStaticMarkup(createElement(EditorDisponibilidad, {
    inicial, quien, ventana: [], jornada: null, textoBoton: "Enviar", enviando: false, onEnviar: () => {},
  }));
  const guardada = {
    motivo: "otro" as const, nota: "Cuido a alguien", vigente_desde: "2026-12-27", vigente_hasta: "2027-03-31",
    disponibilidad_bloques: [{ dia_semana: 2, desde: "14:30:00", hasta: "24:00:00", estado: "no_puede" as const }],
  };

  it("reabre con la fecha de fin y lo que escribió: enviar sin tocar nada no cambia nada", () => {
    const html = editor(inicialDe(guardada));
    expect(html).toContain("Cuido a alguien");
    expect(html).toContain("Desde el 27 dic hasta el 31 mar.");
    expect(html).not.toContain("disponibilidad-falta");
  });
  it("si ya venía rigiendo, propone el 1 del mes siguiente, y una fecha de fin que ya pasó no vuelve", () => {
    expect(editor(inicialDe({ ...guardada, vigente_desde: "2026-10-01" }))).toContain("Desde el 1 ene hasta el 31 mar.");
    expect(editor(inicialDe({ ...guardada, vigente_desde: "2026-10-01", vigente_hasta: "2026-12-31" }))).toContain("Desde el 1 ene, sin fecha de fin.");
  });
  it("a fin de mes se puede volver a este mes: «Mes anterior» no nace apagado", () => {
    const boton = editor().match(/<button[^>]*aria-label="Mes anterior"[^>]*>/)![0];
    expect(boton).not.toMatch(/\sdisabled(=|\s|>)/);
  });
  it("donde manda a escribir hay un campo con ese nombre", () => {
    const finde = editor({ ...inicialDe(guardada), semana: { ...semanaVacia(), 6: { modo: "no_puede", tramos: [] }, 0: { modo: "no_puede", tramos: [] } }, motivo: "estudios" });
    expect(finde).toContain("escríbelo en «Tu mensaje», en el paso 3");
    expect(finde).toContain("Tu mensaje (opcional)");
  });
  it("a la líder le habla de otra persona, no de ella", () => {
    const html = editor(undefined, "ella");
    expect(html).toContain("Puede todo");
    expect(html).not.toMatch(/>(Puedo|No puedo|Prefiero)/);
  });
  it("no promete lo que el sistema no garantiza", () => {
    expect(editor()).not.toContain("No te ponen en ese horario");
    expect(editor()).toContain("Cuando lo aprueben, la propuesta de turnos no te pone ahí.");
  });
});
