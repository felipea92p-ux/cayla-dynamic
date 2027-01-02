import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "../apps/web/node_modules/react";
import { renderToStaticMarkup } from "../apps/web/node_modules/react-dom/server.node.js";
import { BarraDelDia } from "@/components/disponibilidad/barra-del-dia";
import { EditorDisponibilidad } from "@/components/disponibilidad/editor-disponibilidad";
import {
  aplicarAtajo, inicialDe, rangoVisible, semanaVacia,
  type Bloque, type DiaTipo, type DisponibilidadInicial, type FilaDisponibilidad,
} from "@/lib/disponibilidad";

// Lo que encontró la revisión del 2026-12-27 sobre el HTML que ella ve: el color decía una cosa y la palabra otra, lo guardado no volvía
// completo, y a fin de mes no se podía tocar una fecha de lo que queda del mes.

const puedo: DiaTipo = { modo: "puede", tramos: [] };
/** Lo que se lee sin tocar nada: el HTML sin lo que va detrás de cada «ⓘ». */
function aLaVista(html: string): string {
  for (let i = html.indexOf("popover="); i >= 0; i = html.indexOf("popover=")) {
    const ini = html.lastIndexOf("<span", i);
    let fin = ini, hondo = 0;
    do {
      const abre = html.indexOf("<span", fin + 1), cierra = html.indexOf("</span>", fin + 1);
      if (abre >= 0 && abre < cierra) { hondo++; fin = abre; } else { hondo--; fin = cierra; }
    } while (hondo >= 0);
    html = html.slice(0, ini) + html.slice(fin + "</span>".length);
  }
  return html.replace(/<option.*?<\/option>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}
const etiquetas = (html: string) => [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]);

describe("una fecha dice lo que ya vale por la semana", () => {
  const barra = (fijo: DiaTipo) => etiquetas(renderToStaticMarkup(createElement(BarraDelDia, {
    nombre: "12 ene", corto: "12 ene", dia: puedo, fijo, rango: rangoVisible([]), quien: "tu" as const, alCambiar: () => {},
  })));
  it("con la tarde bloqueada, la voz no dice que está libre", () => {
    const e = barra(aplicarAtajo(semanaVacia(), "solo_mananas")[2]);
    expect(e).toContain("12 ene, todo el día: Por horas");
    expect(e).toContain("12 ene en la mañana: Sin límite");
    expect(e).toContain("12 ene en la tarde: No puedo, por tu semana");
  });
  it("unas horas sueltas también se dicen", () => {
    expect(barra({ modo: "horas", tramos: [{ desde: "10:00", hasta: "12:00", estado: "no_puede" }] })).toContain("12 ene en la mañana: No puedo de 10:00 a 12:00, por tu semana");
  });
});

describe("el editor", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-27T17:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  const editor = (inicial?: DisponibilidadInicial, quien: "tu" | "ella" = "tu", aprobadas: DisponibilidadInicial[] = []) => renderToStaticMarkup(createElement(EditorDisponibilidad, {
    inicial, aprobadas, quien, ventana: [], jornada: null, meses: 6, textoBoton: "Enviar", enviando: false, onEnviar: () => {},
  }));
  const guardada: FilaDisponibilidad = {
    id: "a", estado: "aprobada", creada_at: "2026-12-01T10:00:00Z", horario_fijo: false,
    motivo: "hijos", nota: "Cuido a alguien", vigente_desde: "2026-12-27", vigente_hasta: "2027-03-31",
    disponibilidad_bloques: [{ dia_semana: 2, desde: "14:30:00", hasta: "24:00:00", estado: "no_puede" }],
  };

  it("reabre con la fecha de fin y lo que escribió: enviar sin tocar nada no cambia nada", () => {
    const html = editor(inicialDe(guardada));
    expect(html).toContain("Cuido a alguien");
    expect(html).toContain("Del 27 dic al 31 mar");
    expect(html).not.toContain('aria-describedby="disponibilidad-falta"');
  });
  it("si ya venía rigiendo, propone el 1 del mes siguiente; si termina antes, hoy y con su fin", () => {
    expect(editor(inicialDe({ ...guardada, vigente_desde: "2026-10-01" }))).toContain("Del 1 ene al 31 mar");
    expect(editor(inicialDe({ ...guardada, vigente_desde: "2026-10-01", vigente_hasta: "2026-12-31" }))).toContain("Del 27 al 31 dic");
  });
  it("con fecha de fin dice qué pasa después", () => {
    const diciembre = inicialDe({ ...guardada, vigente_hasta: "2026-12-31" });
    expect(editor(diciembre, "tu", [diciembre])).toContain("Después quedas sin límites.");
    expect(editor(diciembre, "tu", [diciembre, inicialDe({ ...guardada, id: "b", vigente_desde: "2027-01-01", vigente_hasta: null })])).toContain("Después vale lo aprobado desde el 1 ene.");
  });
  it("avisa lo aprobado que deja de valer, y calla si no se pierde nada", () => {
    const enero = inicialDe({ ...guardada, id: "b", vigente_desde: "2027-01-01", vigente_hasta: null });
    const mandada = inicialDe({ ...guardada, id: "c", disponibilidad_bloques: [], vigente_hasta: null });
    expect(editor(mandada, "tu", [enero])).toContain("Desde el 1 ene deja de valer lo que tienes aprobado: «No puedes: los martes desde las 14:30.»");
    expect(editor(enero, "tu", [enero])).not.toContain("deja de valer");
    // Si vacía la que está cambiando, también: dejarla en «Puedo todo» se hace con un toque de más.
    expect(editor({ ...enero, semana: semanaVacia() }, "tu", [enero])).toContain("Desde el 1 ene deja de valer lo que tienes aprobado");
  });
  it("con fecha de fin avisa que lo aprobado no vuelve", () => {
    const rige = inicialDe({ ...guardada, id: "r", vigente_desde: "2026-10-01", vigente_hasta: null });
    const temporal = inicialDe({ ...guardada, id: "t", estado: "enviada", vigente_hasta: "2026-12-31", disponibilidad_bloques: [{ dia_semana: 4, desde: "08:00:00", hasta: "14:00:00", estado: "no_puede" }] });
    const html = editor(temporal, "tu", [rige]);
    expect(html).toContain("Desde el 27 dic deja de valer lo que tienes aprobado, y después del 31 dic no vuelve: «No puedes: los martes desde las 14:30.»");
    expect(html).toContain("Después quedas sin límites.");
  });
  it("dice qué pasa con el horario fijo: a la líder según su casilla, a ella solo lo seguro", () => {
    const enero = { ...inicialDe({ ...guardada, id: "b", vigente_desde: "2027-01-01", vigente_hasta: "2027-03-31" }), fijo: true };
    const conCasilla = (fijo: boolean) => renderToStaticMarkup(createElement(EditorDisponibilidad, {
      inicial: enero, aprobadas: [enero], quien: "ella", fijo, ventana: [], jornada: null, meses: 6, textoBoton: "Registrar", enviando: false, onEnviar: () => {},
    }));
    expect(conCasilla(false)).toContain("Desde el 1 ene deja de tener horario fijo.");
    expect(conCasilla(true)).not.toContain("tener horario fijo");
    expect(editor({ ...enero, hasta: "2027-01-31" }, "tu", [enero])).toContain("Desde el 1 feb dejas de tener horario fijo.");
    expect(editor(enero, "tu", [enero])).not.toContain("tener horario fijo");
  });
  it("los días de después del fin se dibujan con lo que sigue aprobado, no con la semana que se está marcando", () => {
    const hastaEl29 = inicialDe({ ...guardada, id: "t", estado: "enviada", vigente_hasta: "2026-12-29", disponibilidad_bloques: [{ dia_semana: 4, desde: null, hasta: null, estado: "no_puede" }, { fecha: "2026-12-31", desde: null, hasta: null, estado: "no_puede" }] });
    const del30 = inicialDe({ ...guardada, id: "s", vigente_desde: "2026-12-30", vigente_hasta: null, disponibilidad_bloques: [{ dia_semana: 3, desde: null, hasta: null, estado: "no_puede" }, { fecha: "2026-12-31", desde: null, hasta: null, estado: "no_puede" }] });
    const con = editor(hastaEl29, "tu", [del30]), sin = editor(hastaEl29);
    expect(etiquetas(con)).toContain("miércoles 30 dic: no puedes todo el día");
    // El 31 ya está aprobado en la que sigue: ni se envía ni se ofrece quitarlo.
    expect(con).toContain("Ya está aprobado.");
    expect(etiquetas(con)).not.toContain("Quitar el 31 dic");
    expect(etiquetas(sin)).toContain("miércoles 30 dic");
    expect(etiquetas(sin)).toContain("jueves 31 dic, distinta");
    expect(sin).toContain("No se envía: es después de la fecha de fin.");
  });
  it("los días de antes de que empiece se dibujan con lo ya aprobado", () => {
    const conFecha: Bloque[] = [{ fecha: "2026-12-30", desde: null, hasta: null, estado: "no_puede" }];
    const rige = inicialDe({ ...guardada, id: "r", vigente_desde: "2026-10-01", vigente_hasta: "2026-12-31", disponibilidad_bloques: conFecha });
    const enero = inicialDe({ ...guardada, id: "b", vigente_desde: "2026-12-29", vigente_hasta: null });
    // Empieza el 29: el calendario abre en diciembre y el 28 es de la que rige.
    expect(etiquetas(editor(enero, "tu", [{ ...rige, hasta: "2026-12-28", semana: { ...semanaVacia(), 1: { modo: "no_puede", tramos: [] } } }, enero])))
      .toContain("lunes 28 dic: no puedes todo el día");
    // Una fecha ya aprobada, de antes de lo que se está cambiando, no se ofrece como si faltara enviarla.
    const sinFin = inicialDe({ ...guardada, id: "s", vigente_desde: "2026-10-01", vigente_hasta: null, disponibilidad_bloques: conFecha });
    const html = editor(sinFin, "tu", [sinFin]);
    expect(html).toContain("Ya está aprobado.");
    expect(html).not.toContain("Quitar el 30 dic");
  });
  it("pregunta el relevo también en una fecha", () => {
    const html = editor(inicialDe({ ...guardada, disponibilidad_bloques: [{ fecha: "2027-01-12", desde: "10:00:00", hasta: "14:30:00", estado: "no_puede" }] }));
    expect(html).toContain("El 12 ene");
    expect(html).toContain("Sí, desde las 14:00");
  });
  it("a fin de mes se puede volver a este mes: «Mes anterior» no nace apagado", () => {
    const boton = editor().match(/<button[^>]*aria-label="Mes anterior"[^>]*>/)![0];
    expect(boton).not.toMatch(/\sdisabled(=|\s|>)/);
  });
  it("donde manda a escribir hay un campo con ese nombre", () => {
    const finde = editor({ ...inicialDe(guardada), semana: { ...semanaVacia(), 6: { modo: "no_puede", tramos: [] }, 0: { modo: "no_puede", tramos: [] } }, motivo: "estudios" });
    expect(finde).toContain("escríbelo en «Tu mensaje»");
    expect(finde).toContain("Tu mensaje (opcional)");
  });
  it("todo límite nace con fecha de fin, la más larga que se puede, y pasarse se dice antes de enviar", () => {
    const sinFin = inicialDe({ ...guardada, vigente_desde: "2027-01-01", vigente_hasta: null });
    expect(editor(sinFin)).toContain('value="2027-07-01"');
    expect(editor(sinFin)).toContain("Del 1 ene al 1 jul");
    expect(editor(sinFin)).not.toContain('aria-describedby="disponibilidad-falta"');
    expect(aLaVista(editor({ ...sinFin, hasta: "2027-08-01" }))).toContain("Un límite dura 6 meses como máximo: hasta el 1 jul.");
  });
  it("sin nada marcado no hay nada que enviar, salvo que sea para quitar uno aprobado", () => {
    expect(aLaVista(editor())).toContain("Si puedes siempre, no hace falta enviar nada.");
    const aprobada = inicialDe({ ...guardada, vigente_desde: "2027-01-01" });
    const quitando = editor({ ...aprobada, semana: semanaVacia() }, "tu", [aprobada]);
    expect(quitando).not.toContain('aria-describedby="disponibilidad-falta"');
    expect(quitando).not.toContain(">Termina<");
  });
  it("cada motivo dice qué constancia tener a la mano, sin pedir el diagnóstico", () => {
    expect(aLaVista(editor(inicialDe({ ...guardada, motivo: "estudios" })))).toContain("tu horario de clases o tu matrícula");
    expect(aLaVista(editor(inicialDe({ ...guardada, motivo: "salud" })))).toContain("No hace falta decir qué tienes.");
  });
  it("a la líder le habla de otra persona, no de ella", () => {
    const html = editor(undefined, "ella");
    expect(html).toContain("Puede todo");
    expect(html).not.toMatch(/>(Puedo|No puedo|Prefiero)/);
  });
  it("en el teléfono se ve una parte a la vez, y con ancho de sobra las tres", () => {
    const clases = [...editor().matchAll(/<section aria-label="([^"]+)" class="([^"]+)"/g)].map((m) => [m[1], m[2].split(" ").includes("hidden"), m[2].includes("@2xl:flex")]);
    expect(clases).toEqual([["Tu semana normal", false, false], ["Fechas distintas", true, true], ["Enviar", true, true]]);
  });
  it("lo que explica va detrás de la «ⓘ»; lo que decide se ve sin tocar nada", () => {
    const enero = inicialDe({ ...guardada, id: "b", vigente_desde: "2027-01-01", vigente_hasta: null });
    const visto = aLaVista(editor({ ...enero, semana: aplicarAtajo(semanaVacia(), "solo_tardes"), motivo: null }, "tu", [enero, inicialDe(guardada)]));
    for (const x of ["Falta elegir por qué no puedes.", "No puedes todos los días antes de 14:00", "deja de valer lo que tienes aprobado", "Decide tu líder de equipo o DO."]) expect(visto).toContain(x);
    for (const x of ["Volver a tocar lo quita", "no se sube ni se guarda", "Revisa siempre tus turnos"]) {
      expect(editor(enero)).toContain(x);
      expect(visto).not.toContain(x);
    }
  });
  it("el motivo se elige de una lista que no trae ninguno puesto", () => {
    const html = editor({ ...inicialDe(guardada), motivo: null });
    const caja = html.match(/<select[^>]*data-campo="motivo"[^>]*>(.*?)<\/select>/)![1];
    expect(caja).toMatch(/<option value="" selected="">Elige un motivo<\/option>/);
    expect([...caja.matchAll(/<option/g)]).toHaveLength(5);
    expect(caja).not.toContain(">Otro<");
  });
  it("el botón de enviar no es lo último: en la ventana de la líder flotaría y taparía lo que se lee antes de aprobar", () => {
    const html = editor();
    expect(html.lastIndexOf('id="disponibilidad-falta"')).toBeGreaterThan(html.lastIndexOf("<button"));
  });
  it("el texto a la vista no vuelve a crecer: lo nuevo que explique algo va en la «ⓘ»", () => {
    // Sin contar los días ni las mitades de cada barra. Antes de esta forma eran más del doble.
    const palabras = aLaVista(editor()).replace(/ (lun|mar|mié|jue|vie|sáb|dom) Mañana Tarde/g, "").match(/[a-záéíóúñ]{2,}/gi)!;
    expect(palabras.length).toBeLessThan(90);
  });
  it("no promete lo que el sistema no garantiza", () => {
    expect(editor()).not.toContain("No te ponen en ese horario");
    expect(editor()).toContain("Cuando lo aprueben, la propuesta de turnos no te pone ahí, y quien te ponga un turno encima ve un aviso.");
  });
});
