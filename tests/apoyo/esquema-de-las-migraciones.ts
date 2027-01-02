// QUÉ LEE Y QUÉ ESCRIBE CADA FUNCIÓN DE LA BASE, leído de `supabase/migrations` — sin levantar Postgres.
//
// QUÉ PROMETE
//   `leerEsquema()` recorre las migraciones en orden y se queda con la versión VIGENTE de cada función (la última
//   definición de cada firma que nadie borró después), cada vista, cada política y cada trigger. Con eso contesta:
//     · `tablasQueLee(...)`: las tablas y vistas a las que llega una función o una lectura directa de una tabla,
//       pasando por las funciones que llama, las vistas que usa y las políticas de las tablas que toca.
//     · `tablasQueEscribe(...)`: las tablas que termina escribiendo, pasando por las funciones que llama y los
//       triggers de las tablas que escribe.
//
// ES UN LECTOR DE NOMBRES, NO UN COMPILADOR. Una tabla nombrada en el cuerpo de una función cuenta como leída,
// aunque esté en una rama que casi nunca corre: se equivoca hacia «depende de más», que es el lado seguro para
// quien lo usa (ver `tests/bandeja-temas.test.ts`). Lo que NO ve: una consulta armada con `execute format(...)`
// —hoy ninguna función que lea o guarde datos lo hace— y lo que se cambie en producción sin migración.
//
// Mismo criterio que `scripts/donde-vive.sh` para «cuál es la vigente»: cuenta `create or replace function`, el
// `drop function` + `create function` de las que devuelven TABLE, y las sobrecargas (una firma borrada no borra a
// la otra: pasó con `fn_vacaciones_por_vencer`, 0297/0299/0301).

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export interface Esquema {
  tablas: Set<string>;
  vistas: Map<string, string>;
  /** nombre → los cuerpos de sus firmas vigentes, y la última migración que la define. */
  funciones: Map<string, { archivo: string; cuerpos: string[] }>;
  /** tabla → los textos de sus políticas vigentes. */
  politicas: Map<string, string[]>;
  /** tabla → las funciones de sus triggers. */
  triggers: Map<string, Set<string>>;
}

/** Quita `-- …` y `/* … *\/` fuera de las cadenas entre comillas simples. */
function quitarComentarios(sql: string): string {
  let salida = "";
  let i = 0;
  let desde = 0;
  let enCadena = false;
  const n = sql.length;
  while (i < n) {
    const c = sql.charCodeAt(i);
    if (enCadena) {
      if (c === 39) { // '
        if (sql.charCodeAt(i + 1) === 39) { i += 2; continue; }
        enCadena = false;
      }
      i += 1;
      continue;
    }
    if (c === 39) { enCadena = true; i += 1; continue; }
    if (c === 45 && sql.charCodeAt(i + 1) === 45) { // --
      salida += sql.slice(desde, i);
      const fin = sql.indexOf("\n", i);
      i = fin === -1 ? n : fin;
      desde = i;
      continue;
    }
    if (c === 47 && sql.charCodeAt(i + 1) === 42) { // /*
      salida += sql.slice(desde, i);
      const fin = sql.indexOf("*/", i + 2);
      i = fin === -1 ? n : fin + 2;
      desde = i;
      continue;
    }
    i += 1;
  }
  return salida + sql.slice(desde);
}

/** `sql[desde]` es «(»: devuelve lo de adentro y la posición tras el cierre. */
function parentesis(sql: string, desde: number): [string, number] {
  let prof = 0;
  let enCadena = false;
  for (let i = desde; i < sql.length; i += 1) {
    const c = sql[i];
    if (enCadena) {
      if (c === "'") {
        if (sql[i + 1] === "'") { i += 1; continue; }
        enCadena = false;
      }
    } else if (c === "'") enCadena = true;
    else if (c === "(") prof += 1;
    else if (c === ")") {
      prof -= 1;
      if (prof === 0) return [sql.slice(desde + 1, i), i + 1];
    }
  }
  return [sql.slice(desde + 1), sql.length];
}

/** Cuántos argumentos de ENTRADA tiene una lista de argumentos: es lo que distingue dos firmas de un mismo nombre. */
function aridad(args: string): number {
  if (args.trim() === "") return 0;
  const partes: string[] = [];
  let prof = 0;
  let actual = "";
  let enCadena = false;
  for (const c of args) {
    if (enCadena) { actual += c; if (c === "'") enCadena = false; continue; }
    if (c === "'") { enCadena = true; actual += c; }
    else if (c === "(") { prof += 1; actual += c; }
    else if (c === ")") { prof -= 1; actual += c; }
    else if (c === "," && prof === 0) { partes.push(actual); actual = ""; }
    else actual += c;
  }
  partes.push(actual);
  return partes.filter((p) => !/^\s*(out|table)\s/i.test(p)).length;
}

/** El primer bloque `$etiqueta$ … $etiqueta$` a partir de `desde`. */
function cuerpoEntreDolares(sql: string, desde: number): string | null {
  const abre = /\$[A-Za-z_]*\$/g;
  abre.lastIndex = desde;
  const m = abre.exec(sql);
  if (!m) return null;
  const cierra = sql.indexOf(m[0], m.index + m[0].length);
  return cierra === -1 ? null : sql.slice(m.index + m[0].length, cierra);
}

/** Desde `desde` hasta el primer «;» que no esté dentro de paréntesis ni de una cadena. */
function hastaPuntoYComa(sql: string, desde: number): string {
  let prof = 0;
  let enCadena = false;
  for (let i = desde; i < sql.length; i += 1) {
    const c = sql[i];
    if (enCadena) {
      if (c === "'") {
        if (sql[i + 1] === "'") { i += 1; continue; }
        enCadena = false;
      }
    } else if (c === "'") enCadena = true;
    else if (c === "(") prof += 1;
    else if (c === ")") prof -= 1;
    else if (c === ";" && prof <= 0) return sql.slice(desde, i);
  }
  return sql.slice(desde);
}

const RE_FUNCION = /create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?"?(\w+)"?\s*\(/gi;
const RE_BORRA_FUNCION = /drop\s+function\s+(?:if\s+exists\s+)?(?:public\.)?"?(\w+)"?/gi;
const RE_TABLA = /create\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?"?(\w+)"?/gi;
const RE_VISTA = /create\s+(?:or\s+replace\s+)?(?:materialized\s+)?view\s+(?:if\s+not\s+exists\s+)?(?:public\.)?"?(\w+)"?/gi;
const RE_POLITICA = /(?:create|alter)\s+policy\s+"?([\w ]+?)"?\s+on\s+(?:public\.)?"?(\w+)"?/gi;
const RE_BORRA_POLITICA = /drop\s+policy\s+(?:if\s+exists\s+)?"?([\w ]+?)"?\s+on\s+(?:public\.)?"?(\w+)"?/gi;
const RE_TRIGGER = /create\s+(?:or\s+replace\s+)?(?:constraint\s+)?trigger\s+"?(\w+)"?\s+[\s\S]*?\s+on\s+(?:public\.)?"?(\w+)"?[\s\S]*?execute\s+(?:function|procedure)\s+(?:public\.)?"?(\w+)"?/gi;
const RE_BORRA_TRIGGER = /drop\s+trigger\s+(?:if\s+exists\s+)?"?(\w+)"?\s+on\s+(?:public\.)?"?(\w+)"?/gi;

const todas = (re: RegExp, texto: string) => [...texto.matchAll(new RegExp(re.source, re.flags))];

let enMemoria: Esquema | null = null;

export function leerEsquema(dir: string = path.resolve(import.meta.dirname, "..", "..", "supabase", "migrations")): Esquema {
  if (enMemoria) return enMemoria;
  const tablas = new Set<string>();
  const vistas = new Map<string, string>();
  const vivas = new Map<string, Map<number, { archivo: string; cuerpo: string }>>();
  const politicas = new Map<string, string>(); // «tabla::política» → texto
  const triggersPorNombre = new Map<string, string>(); // «tabla::trigger» → función

  for (const archivo of readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) {
    const sql = quitarComentarios(readFileSync(path.join(dir, archivo), "utf8"));
    for (const m of todas(RE_TABLA, sql)) tablas.add(m[1].toLowerCase());

    // Las funciones, en el orden en que aparecen: un `drop` seguido de un `create` deja viva la nueva.
    const eventos: { pos: number; nombre: string; aridad: number | null; cuerpo: string | null }[] = [];
    for (const m of todas(RE_FUNCION, sql)) {
      const [args, tras] = parentesis(sql, m.index + m[0].length - 1);
      eventos.push({ pos: m.index, nombre: m[1].toLowerCase(), aridad: aridad(args), cuerpo: cuerpoEntreDolares(sql, tras) ?? hastaPuntoYComa(sql, tras) });
    }
    for (const m of todas(RE_BORRA_FUNCION, sql)) {
      let j = m.index + m[0].length;
      while (j < sql.length && /\s/.test(sql[j])) j += 1;
      eventos.push({ pos: m.index, nombre: m[1].toLowerCase(), aridad: sql[j] === "(" ? aridad(parentesis(sql, j)[0]) : null, cuerpo: null });
    }
    eventos.sort((a, b) => a.pos - b.pos);
    for (const e of eventos) {
      const firmas = vivas.get(e.nombre) ?? new Map<number, { archivo: string; cuerpo: string }>();
      vivas.set(e.nombre, firmas);
      if (e.cuerpo !== null && e.aridad !== null) firmas.set(e.aridad, { archivo, cuerpo: e.cuerpo });
      else if (e.aridad === null) firmas.clear();
      else firmas.delete(e.aridad);
    }

    for (const m of todas(RE_VISTA, sql)) vistas.set(m[1].toLowerCase(), hastaPuntoYComa(sql, m.index + m[0].length));

    const creadas = todas(RE_POLITICA, sql);
    for (const m of creadas) politicas.set(`${m[2].toLowerCase()}::${m[1].toLowerCase()}`, hastaPuntoYComa(sql, m.index + m[0].length));
    for (const m of todas(RE_BORRA_POLITICA, sql)) {
      const clave = `${m[2].toLowerCase()}::${m[1].toLowerCase()}`;
      const vuelveACrearse = creadas.some((c) => c.index > m.index && `${c[2].toLowerCase()}::${c[1].toLowerCase()}` === clave);
      if (!vuelveACrearse) politicas.delete(clave);
    }

    const triggersCreados = todas(RE_TRIGGER, sql);
    for (const m of triggersCreados) triggersPorNombre.set(`${m[2].toLowerCase()}::${m[1].toLowerCase()}`, m[3].toLowerCase());
    for (const m of todas(RE_BORRA_TRIGGER, sql)) {
      const clave = `${m[2].toLowerCase()}::${m[1].toLowerCase()}`;
      const vuelveACrearse = triggersCreados.some((c) => c.index > m.index && `${c[2].toLowerCase()}::${c[1].toLowerCase()}` === clave);
      if (!vuelveACrearse) triggersPorNombre.delete(clave);
    }
  }

  for (const v of vistas.keys()) tablas.delete(v);
  const funciones = new Map<string, { archivo: string; cuerpos: string[] }>();
  for (const [nombre, firmas] of vivas) {
    if (firmas.size === 0) continue;
    const definiciones = [...firmas.values()];
    funciones.set(nombre, {
      archivo: definiciones.map((d) => d.archivo).sort().at(-1)!,
      cuerpos: definiciones.map((d) => d.cuerpo),
    });
  }
  const politicasPorTabla = new Map<string, string[]>();
  for (const [clave, texto] of politicas) {
    const tabla = clave.split("::")[0];
    politicasPorTabla.set(tabla, [...(politicasPorTabla.get(tabla) ?? []), texto]);
  }
  const triggers = new Map<string, Set<string>>();
  for (const [clave, fn] of triggersPorNombre) {
    const tabla = clave.split("::")[0];
    triggers.set(tabla, (triggers.get(tabla) ?? new Set<string>()).add(fn));
  }
  enMemoria = { tablas, vistas, funciones, politicas: politicasPorTabla, triggers };
  return enMemoria;
}

// ── Qué nombra cada cuerpo ───────────────────────────────────────────────────

const RE_PALABRA = /[A-Za-z_][A-Za-z0-9_]*/g;
const RE_ESCRIBE = /(?:insert\s+into|update(?:\s+only)?|delete\s+from|merge\s+into|truncate(?:\s+table)?)\s+(?:public\.)?"?(\w+)"?/gi;

interface Nombrado { objetos: Set<string>; funciones: Set<string>; escribe: Set<string> }

const nombradoPorCuerpo = new WeakMap<Esquema, Map<string, Nombrado>>();

function nombrado(e: Esquema, clave: string, cuerpo: () => string): Nombrado {
  const cache = nombradoPorCuerpo.get(e) ?? new Map<string, Nombrado>();
  nombradoPorCuerpo.set(e, cache);
  const guardado = cache.get(clave);
  if (guardado) return guardado;
  const texto = cuerpo();
  const palabras = new Set((texto.match(RE_PALABRA) ?? []).map((p) => p.toLowerCase()));
  const n: Nombrado = {
    objetos: new Set([...palabras].filter((p) => e.tablas.has(p) || e.vistas.has(p))),
    funciones: new Set([...palabras].filter((p) => e.funciones.has(p))),
    escribe: new Set(todas(RE_ESCRIBE, texto).map((m) => m[1].toLowerCase()).filter((t) => e.tablas.has(t))),
  };
  cache.set(clave, n);
  return n;
}

const deFuncion = (e: Esquema, fn: string) => nombrado(e, `f:${fn}`, () => (e.funciones.get(fn)?.cuerpos ?? []).join("\n"));
const deVista = (e: Esquema, v: string) => nombrado(e, `v:${v}`, () => e.vistas.get(v) ?? "");
const dePoliticas = (e: Esquema, t: string) => nombrado(e, `p:${t}`, () => (e.politicas.get(t) ?? []).join("\n"));

/**
 * Las tablas y vistas a las que se llega leyendo desde esas funciones y tablas, con el camino por el que se llegó
 * a cada una (para poder decirlo cuando una prueba falla).
 */
export function tablasQueLee(e: Esquema, desde: readonly string[]): Map<string, string[]> {
  const objetos = new Map<string, string[]>();
  const funciones = new Map<string, string[]>();
  const cola: { tipo: "o" | "f"; nombre: string }[] = [];
  const llegarA = (tipo: "o" | "f", nombre: string, camino: string[]) => {
    const visto = tipo === "o" ? objetos : funciones;
    if (visto.has(nombre)) return;
    visto.set(nombre, camino);
    cola.push({ tipo, nombre });
  };
  for (const d of desde) {
    if (e.funciones.has(d)) llegarA("f", d, [`${d}()`]);
    else llegarA("o", d, [d]);
  }
  while (cola.length > 0) {
    const { tipo, nombre } = cola.shift()!;
    if (tipo === "f") {
      const camino = funciones.get(nombre)!;
      const n = deFuncion(e, nombre);
      for (const o of n.objetos) llegarA("o", o, [...camino, o]);
      for (const g of n.funciones) llegarA("f", g, [...camino, `${g}()`]);
      continue;
    }
    const camino = objetos.get(nombre)!;
    if (e.vistas.has(nombre)) {
      const n = deVista(e, nombre);
      for (const o of n.objetos) llegarA("o", o, [...camino, o]);
      for (const g of n.funciones) llegarA("f", g, [...camino, `${g}()`]);
    }
    const p = dePoliticas(e, nombre);
    for (const o of p.objetos) llegarA("o", o, [...camino, "[política]", o]);
    for (const g of p.funciones) llegarA("f", g, [...camino, "[política]", `${g}()`]);
  }
  return objetos;
}

export interface Escritura {
  /** tabla → el camino por el que se llega a escribirla. */
  tablas: Map<string, string[]>;
  /** Las que se escriben SIN pasar por un trigger de `sinTriggersDe`: ver `tablasQueEscribe`. */
  sinPasarPor: Set<string>;
}

/**
 * Las tablas que se terminan escribiendo al llamar a esa función —o al escribir directo en esa tabla—, siguiendo
 * las funciones que llama y los triggers de lo que escribe. `sinPasarPor` son las que se alcanzan sin atravesar un
 * trigger de la tabla `sinTriggersDe`: sirve para preguntar «¿esto se escribe solo cuando se escribió aquella?».
 */
export function tablasQueEscribe(e: Esquema, desde: { funcion: string } | { tabla: string }, sinTriggersDe?: string): Escritura {
  const recorrer = (cortarEn?: string) => {
    const tablas = new Map<string, string[]>();
    const funciones = new Map<string, string[]>();
    const cola: { tipo: "t" | "f"; nombre: string }[] = [];
    if ("funcion" in desde) { funciones.set(desde.funcion, [`${desde.funcion}()`]); cola.push({ tipo: "f", nombre: desde.funcion }); }
    else { tablas.set(desde.tabla, [`(escritura directa) ${desde.tabla}`]); cola.push({ tipo: "t", nombre: desde.tabla }); }
    while (cola.length > 0) {
      const { tipo, nombre } = cola.pop()!;
      if (tipo === "f") {
        const camino = funciones.get(nombre)!;
        const n = deFuncion(e, nombre);
        for (const t of n.escribe) if (!tablas.has(t)) { tablas.set(t, [...camino, t]); cola.push({ tipo: "t", nombre: t }); }
        for (const g of n.funciones) if (!funciones.has(g)) { funciones.set(g, [...camino, `${g}()`]); cola.push({ tipo: "f", nombre: g }); }
        continue;
      }
      if (nombre === cortarEn) continue;
      const camino = tablas.get(nombre)!;
      for (const g of e.triggers.get(nombre) ?? []) {
        if (!funciones.has(g)) { funciones.set(g, [...camino, "[trigger]", `${g}()`]); cola.push({ tipo: "f", nombre: g }); }
      }
    }
    return tablas;
  };
  return { tablas: recorrer(), sinPasarPor: new Set(sinTriggersDe ? recorrer(sinTriggersDe).keys() : []) };
}
