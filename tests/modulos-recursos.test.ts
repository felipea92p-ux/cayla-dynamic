import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { describe, expect, it } from "vitest";
import type { ClaveModulo } from "../packages/shared/src";
import { GRUPOS } from "@/app/(admin)/admin/nav-items";
import { MODULOS_BANDEJA } from "@/lib/admin/bandeja-fuentes";

// ============================================================================
// Lo que llama cada pantalla contra lo que la base cree que llama (0650)
// ============================================================================
// Un módulo apagado se cierra en la base función por función, según la lista `modulos_panel_recursos`. Si una pantalla
// empieza a usar una función que en la lista es solo de OTRO módulo, a quien tenga el primero encendido y el segundo
// apagado esa pantalla le falla. Con todo encendido no se nota: se nota el día que alguien apaga algo.
//
// Se lee el código, no se ejecuta: de cada pantalla, todo lo que importa, y de ahí cada `"fn_…"` y cada `.from("tabla")`.
// Por eso sobra (una función importada y no llamada cuenta igual), y sobrar es el lado seguro: abre de más, no rompe.
//
// SI TE FRENÓ: agrega en tu migración lo que dice el mensaje. No le quita ni le da nada a nadie hoy.
// ============================================================================

const WEB = "apps/web";
const ADMIN = `${WEB}/app/(admin)/admin`;

// Dónde se corta la cadena de imports. La Bandeja junta lo de los demás módulos, y quien la importa (el Dashboard,
// Equipo) no pide lo que su rol tiene apagado: cada fuente ya dice de qué módulo es. Se comprueba más abajo.
const FRONTERA = new Set([
  `${WEB}/lib/admin/bandeja-fuentes.ts`, `${WEB}/lib/admin/bandeja-equipo.ts`, `${WEB}/lib/admin/bandeja-compartida.ts`,
  `${WEB}/lib/admin/bandeja-temas.ts`, `${WEB}/lib/bandeja-mia.ts`, `${ADMIN}/nav.tsx`,
]);

function archivos(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === "node_modules" || e.name.startsWith(".")) return [];
    const p = join(dir, e.name);
    return e.isDirectory() ? archivos(p) : /\.tsx?$/.test(e.name) ? [p] : [];
  });
}
const FUENTE = new Map(archivos(WEB).map((f) => [f, readFileSync(f, "utf8")]));

function resolver(desde: string, ruta: string): string | null {
  const base = ruta.startsWith("@/") ? join(WEB, ruta.slice(2)) : ruta.startsWith(".") ? normalize(join(dirname(desde), ruta)) : null;
  if (!base) return null;
  return ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((s) => base + s).find((p) => FUENTE.has(p)) ?? null;
}
const IMPORTA = new Map([...FUENTE].map(([f, s]) => [
  f, [...s.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((m) => resolver(f, m[1])).filter((x): x is string => x !== null),
]));
const USA = new Map([...FUENTE].map(([f, s]) => {
  const c = s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[\s;,{(])\/\/[^\n]*/g, "$1");
  const u = new Set([...c.matchAll(/["'`](fn_[a-z_0-9]+)["'`]/g)].map((m) => `rpc/${m[1]}`));
  // `storage.from("actas")` es un depósito de archivos, no una tabla.
  for (const m of c.matchAll(/(storage\s*)?\.from\(\s*["'`]([a-z_0-9]+)["'`]\s*\)\s*\.?\s*(\w+)?/g)) {
    if (!m[1]) u.add(m[2] + (/^(insert|update|delete|upsert)$/.test(m[3] ?? "") ? ":escribir" : ""));
  }
  return [f, u];
}));

function todoLoQueUsa(pantalla: string): Set<string> {
  const vistos = new Set<string>(), pila = [pantalla], usa = new Set<string>();
  while (pila.length) {
    const f = pila.pop()!;
    if (vistos.has(f) || FRONTERA.has(f)) continue;
    vistos.add(f);
    for (const u of USA.get(f)!) usa.add(u);
    pila.push(...IMPORTA.get(f)!);
  }
  return usa;
}

// Contesta sobre quien pregunta, sin mirar el rol: no es de ningún módulo.
const DE_CADA_QUIEN = new Set(["rpc/fn_mi_acceso"]);

/** Las pantallas de un módulo: las que cuelgan de su renglón y de ningún otro más específico. */
const RUTAS = GRUPOS.flatMap((g) => g.items).filter((i) => i.modulo && i.href.startsWith("/admin/"));
function moduloDe(archivo: string): ClaveModulo | null {
  const ruta = archivo.replace(`${WEB}/app/(admin)`, "").replace(/\/page\.tsx$/, "").replace(/^\/admin\/personas(\/|$)/, "/admin/equipo$1");
  const candidatas = RUTAS.filter((i) => ruta === i.href || ruta.startsWith(`${i.href}/`)).sort((a, b) => b.href.length - a.href.length);
  return candidatas[0]?.modulo ?? null;
}

const LISTA = new Map<string, Set<string>>();
for (const f of readdirSync("supabase/migrations").filter((x) => x.endsWith(".sql")).sort()) {
  const s = readFileSync(`supabase/migrations/${f}`, "utf8").replace(/--[^\n]*/g, "");
  for (const b of s.matchAll(/insert into modulos_panel_recursos \(modulo, recurso\)([\s\S]*?)on conflict/g)) {
    const anotar = (m: string, r: string) => LISTA.set(r, (LISTA.get(r) ?? new Set()).add(m));
    for (const g of b[1].matchAll(/\('([a-z_]+)',\s*array\[([\s\S]*?)\]\)/g)) for (const r of g[2].matchAll(/'([^']+)'/g)) anotar(g[1], r[1]);
    for (const p of b[1].matchAll(/\('([a-z_]+)',\s*'([^']+)'\)/g)) anotar(p[1], p[2]);
  }
}

describe("la lista de recursos dice la verdad", () => {
  const pantallas = [...FUENTE.keys()].filter((f) => f.startsWith(ADMIN) && f.endsWith("/page.tsx"));

  it("lee de verdad: hay pantallas, hay lista y Contratos usa lo suyo", () => {
    expect(pantallas.length).toBeGreaterThan(40);
    expect(LISTA.size).toBeGreaterThan(400);
    expect(todoLoQueUsa(`${ADMIN}/contratos/page.tsx`).has("rpc/fn_contratos_tablero")).toBe(true);
    expect(FRONTERA.size).toBe([...FRONTERA].filter((f) => existsSync(f) && statSync(f).isFile()).length);
  });

  it("cada función y cada tabla que usa una pantalla está anotada en su módulo", () => {
    const faltan = pantallas.flatMap((p) => {
      const modulo = moduloDe(p);
      if (!modulo || modulo === "bandeja") return [];
      return [...todoLoQueUsa(p)].filter((r) => !DE_CADA_QUIEN.has(r) && !LISTA.get(r)?.has(modulo)).map((r) => `('${modulo}', '${r}')`);
    });
    expect([...new Set(faltan)].sort(), "Agrega en tu migración: insert into modulos_panel_recursos (modulo, recurso) values … on conflict do nothing;").toEqual([]);
  });

  it("la Bandeja no pide nada que su módulo del panel no abra", () => {
    const s = FUENTE.get(`${WEB}/lib/admin/bandeja-fuentes.ts`)!;
    const pedidos = [...s.matchAll(/supabase\.rpc\("(fn_[a-z_]+)"[^)]*\)?\)[\s\S]{0,40}?,\s*"([a-z_]+)",\s*"/g)].map((m) => [m[1], m[2]] as const);
    expect(pedidos.length).toBeGreaterThan(20);
    const panelDe = new Map(MODULOS_BANDEJA.map((m) => [m.clave as string, m.panel]));
    const faltan = pedidos.flatMap(([fn, modulo]) => (panelDe.get(modulo) ?? []).filter((c) => !LISTA.get(`rpc/${fn}`)?.has(c)).map((c) => `('${c}', 'rpc/${fn}')`));
    expect(faltan).toEqual([]);
  });
});
