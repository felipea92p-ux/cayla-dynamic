// ============================================================================
// archivos-en-la-fila.test.ts — Una lista no baja el archivo que no va a mostrar
// ============================================================================
// Varias tablas de Dynamic guardan un archivo DENTRO de la fila: la imagen de
// una firma (hasta 400 KB), el documento congelado de un contrato, el texto
// entero del reglamento. Medido en producción el 2026-12-22: `documentos_firmados`,
// `contratos_generados` y `firmas_escaneadas` pesan de 1 a 8 MB con decenas de
// filas. Leer «la fila entera» de una de ellas para pintar una lista o contar
// algo es bajar megas que nadie mira.
//
// Lo que se defiende, leyendo el código de `apps/web`:
// 1. NUNCA `select("*")` sobre una de esas tablas.
// 2. UNA COLUMNA QUE GUARDA UN ARCHIVO SE PIDE PARA UNA FILA, no para una lista:
//    la consulta que la nombra elige una sola fila.
// 3. LAS DOS FUNCIONES QUE DEVUELVEN EL ARCHIVO DENTRO DE CADA FILA
//    (`fn_documentos_vigentes`, `fn_documentos_listar`) se piden acotadas: con
//    las columnas que hacen falta, o con la fila que se va a mostrar.
// Lo que queda fuera está nombrado abajo, con su porqué. Para sumar una
// excepción hace falta una razón que se pueda leer; «la lista casi no pesa» no
// lo es, porque estas tablas solo crecen.
// ============================================================================
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const WEB = path.resolve(import.meta.dirname, "..", "apps", "web");

/** Cada tabla que guarda un archivo en la fila, y en qué columnas. */
const ARCHIVOS_EN_LA_FILA: Record<string, readonly string[]> = {
  firmas_escaneadas: ["imagen"],
  documentos_firmados: ["documento_html", "firma_persona", "firma_empresa"],
  contratos_generados: ["documento_html", "firma_persona", "firma_empresa"],
  contratos_locacion: ["documento_html", "firma_persona", "firma_empresa"],
  expediente_disciplinario: ["firma_sancionado"],
  boletas_acuses: ["firma"],
  actas_descanso_sustitutorio: ["archivo_base64"],
  documentos_institucionales: ["documento"],
  politica_salarial: ["documento", "firma_empresa"],
};

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    if (nombre === "node_modules" || nombre.startsWith(".")) return [];
    const ruta = path.join(dir, nombre);
    if (statSync(ruta).isDirectory()) return archivos(ruta);
    return /\.tsx?$/.test(nombre) && !nombre.endsWith(".d.ts") ? [ruta] : [];
  });
}

const FUENTES = archivos(WEB).map((ruta) => ({ ruta: path.relative(WEB, ruta), texto: readFileSync(ruta, "utf8") }));

/**
 * Cada `.from("tabla"` o `.rpc("funcion"` con la consulta que le sigue, hasta donde termina la cadena de llamadas.
 * El patrón tiene que terminar DENTRO del paréntesis que abre (sin cerrarlo): de ahí en adelante se cuentan.
 */
function consultas(texto: string, patron: RegExp): { nombre: string; cadena: string; linea: number }[] {
  const salida: { nombre: string; cadena: string; linea: number }[] = [];
  for (const m of texto.matchAll(patron)) {
    // La cadena sigue mientras lo que venga sea «.metodo(...)», con sus paréntesis balanceados.
    let i = m.index + m[0].length;
    let prof = 1; // ya se abrió el paréntesis de `from(`/`rpc(`
    for (;;) {
      while (i < texto.length && prof > 0) {
        const c = texto[i];
        if (c === "(") prof += 1;
        else if (c === ")") prof -= 1;
        else if (c === "`" || c === '"' || c === "'") {
          const fin = texto.indexOf(c, i + 1);
          i = fin === -1 ? texto.length : fin;
        }
        i += 1;
      }
      const sigue = /^\s*(?:\/\/[^\n]*\n\s*)*\.\w+\(/.exec(texto.slice(i));
      if (!sigue) break;
      i += sigue[0].length;
      prof = 1;
    }
    salida.push({ nombre: m[1], cadena: texto.slice(m.index, i), linea: texto.slice(0, m.index).split("\n").length });
  }
  return salida;
}

const ELIGE_UNA_FILA = /\.(maybeSingle|single)\(|\.eq\(\s*"id"|\.limit\(\s*1\s*\)|\.eq\(\s*"version"/;

describe("las tablas que guardan un archivo en la fila", () => {
  const lecturas = FUENTES.flatMap((f) =>
    consultas(f.texto, /\.from\(\s*"(\w+)"/g)
      .filter((c) => c.nombre in ARCHIVOS_EN_LA_FILA && /\.select\(/.test(c.cadena))
      .map((c) => ({ ...c, ruta: f.ruta })));

  it("la prueba encuentra las lecturas (si no, el patrón dejó de ver el código y no estaría vigilando nada)", () => {
    expect(lecturas.length).toBeGreaterThan(20);
    expect(lecturas.some((l) => l.nombre === "contratos_generados")).toBe(true);
  });

  it("nunca se leen con `select(\"*\")` ni con un `select()` sin columnas", () => {
    const enteras = lecturas.filter((l) => /\.select\(\s*(["'`]\s*\*|\))/.test(l.cadena));
    expect(enteras.map((l) => `${l.ruta}:${l.linea} ${l.nombre}`)).toEqual([]);
  });

  /**
   * Listas que hoy bajan el archivo de varias filas A PROPÓSITO. Cada una es una decisión anotada, no un descuido:
   *   · `/mio/contrato` trae el documento y las firmas de TODOS los contratos de la persona para que «Ver» cambie
   *     de uno a otro sin esperar. Pedir solo el que se ve obligaría a esperar al tocar «Ver» en los otros: eso
   *     cambia lo que la persona ve, y lo decide Felipe.
   */
  const LISTAS_CON_ARCHIVO = new Set(["app/(mio)/mio/contrato/page.tsx contratos_generados"]);

  it("una columna que guarda un archivo se pide para UNA fila, no para una lista", () => {
    const listas = lecturas.filter((l) => {
      const columnas = /\.select\(\s*["'`]([^"'`]*)["'`]/.exec(l.cadena)?.[1] ?? "";
      const nombra = ARCHIVOS_EN_LA_FILA[l.nombre].some((col) => new RegExp(`(^|[\\s,])${col}(\\s*,|\\s*$)`).test(columnas));
      return nombra && !ELIGE_UNA_FILA.test(l.cadena) && !LISTAS_CON_ARCHIVO.has(`${l.ruta} ${l.nombre}`);
    });
    expect(listas.map((l) => `${l.ruta}:${l.linea} ${l.nombre}`)).toEqual([]);
  });

  it("las excepciones anotadas siguen existiendo (si ya no, se borran de la lista)", () => {
    for (const excepcion of LISTAS_CON_ARCHIVO) {
      const [ruta, tabla] = excepcion.split(" ");
      expect(lecturas.some((l) => l.ruta === ruta && l.nombre === tabla), excepcion).toBe(true);
    }
  });
});

describe("las funciones que devuelven el archivo dentro de cada fila", () => {
  const llamadas = FUENTES.flatMap((f) =>
    consultas(f.texto, /\.rpc\(\s*"(fn_documentos_vigentes|fn_documentos_listar)"/g).map((c) => ({ ...c, ruta: f.ruta })));

  /**
   * Quién las pide ENTERAS a propósito:
   *   · Normas muestra el texto del documento al abrirlo: necesita `documento`.
   *   · Documentación (DO) usa la lista entera con sus firmas: las mira para saber cuál fue firma digital y las
   *     muestra al tocar «Ver» sin esperar. Dejar de bajarlas pide cambiar eso, o una función nueva en la base.
   */
  const ENTERAS = new Set([
    "app/(admin)/admin/normas/page.tsx fn_documentos_vigentes",
    "app/(admin)/admin/documentacion/page.tsx fn_documentos_listar",
  ]);

  it("la prueba encuentra las llamadas", () => {
    expect(llamadas.filter((l) => l.nombre === "fn_documentos_vigentes").length).toBeGreaterThanOrEqual(5);
    expect(llamadas.filter((l) => l.nombre === "fn_documentos_listar").length).toBeGreaterThanOrEqual(3);
  });

  it("`fn_documentos_vigentes` se pide con columnas: el texto entero de cada documento solo viaja a Normas", () => {
    const sinColumnas = llamadas.filter((l) => l.nombre === "fn_documentos_vigentes"
      && !/\.select\(\s*(["'`]|[A-Z_]+\s*\))/.test(l.cadena) && !ENTERAS.has(`${l.ruta} ${l.nombre}`));
    expect(sinColumnas.map((l) => `${l.ruta}:${l.linea}`)).toEqual([]);
    // Y nadie fuera de Normas pide la columna `documento`.
    const conTexto = llamadas.filter((l) => l.nombre === "fn_documentos_vigentes" && /\.select\(\s*["'`][^"'`]*\bdocumento\b(?!_)/.test(l.cadena));
    expect(conTexto.map((l) => `${l.ruta}:${l.linea}`)).toEqual([]);
  });

  it("`fn_documentos_listar` se pide acotada a los documentos que la pantalla muestra", () => {
    const sinAcotar = llamadas.filter((l) => l.nombre === "fn_documentos_listar"
      && !/\.eq\(\s*"(tipo|id)"/.test(l.cadena) && !ENTERAS.has(`${l.ruta} ${l.nombre}`));
    expect(sinAcotar.map((l) => `${l.ruta}:${l.linea}`)).toEqual([]);
  });

  it("las excepciones anotadas siguen existiendo", () => {
    for (const excepcion of ENTERAS) {
      const [ruta, fn] = excepcion.split(" ");
      expect(llamadas.some((l) => l.ruta === ruta && l.nombre === fn), excepcion).toBe(true);
    }
  });
});
