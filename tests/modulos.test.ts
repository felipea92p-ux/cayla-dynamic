import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  alcanzaElNivel, cambiosDeModulos, controlDe, MODULOS, moduloPorClave, modulosPorGrupo, modulosQueSeMueven, motivoParaNoAsignar,
  motivoParaNoTocar, NIVELES_A_MEDIDA, nivelesQuePuedeCrear, puedeDarRol, RANGO, veModulo,
  type CuentaConRol, type QuienAdministraRoles, type RolAcceso,
} from "../packages/shared/src";
import { aterrizajeDe, GRUPOS, moduloApagadoEn, moduloEncendido } from "@/app/(admin)/admin/nav-items";

// El catálogo de módulos vive en cuatro sitios que tienen que decir lo mismo: `modulos.ts` (cómo se lee), la tabla
// `modulos_panel` (qué existe para la base), el menú (dónde se abre) y `modulos_panel_recursos` (qué se cierra). Esta
// prueba compara los tres primeros; el cuarto, tests/modulos-recursos.test.ts y la pgTAP 535.

const DIR = "supabase/migrations";
const sql = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort()
  .map((f) => readFileSync(`${DIR}/${f}`, "utf8").replace(/--[^\n]*/g, "")).join("\n");
const ITEMS = GRUPOS.flatMap((g) => g.items.map((i) => ({ ...i, grupo: g.label ?? "General" })));

describe("el mismo catálogo en la web, en la base y en el menú", () => {
  const enLaBase = new Map<string, { nombre: string; nivel: string; fijo: boolean }>();
  for (const bloque of sql.matchAll(/insert into modulos_panel \(clave, nombre, nivel_minimo, fijo\) values([\s\S]*?)on conflict/g)) {
    for (const f of bloque[1].matchAll(/\('([a-z_]+)',\s*'([^']+)',\s*'([a-z_]+)',\s*(true|false)\)/g)) {
      enLaBase.set(f[1], { nombre: f[2], nivel: f[3], fijo: f[4] === "true" });
    }
  }

  it("cada módulo de la web está en la base, con el mismo nombre, nivel y candado", () => {
    const enLaWeb = new Map(MODULOS.map((m) => [m.clave as string, { nombre: m.nombre as string, nivel: m.nivelMinimo as string, fijo: "fijo" in m }]));
    expect(enLaWeb).toEqual(enLaBase);
  });

  it("toda pantalla del menú dice su módulo, menos «Info», que es de cada quien", () => {
    expect(ITEMS.filter((i) => !i.modulo).map((i) => i.href)).toEqual(["/mio"]);
  });

  it("y todo módulo tiene su renglón, en el mismo grupo y con el mismo nombre", () => {
    expect(ITEMS.filter((i) => i.modulo).map((i) => [i.modulo, i.grupo, i.label]))
      .toEqual(MODULOS.map((m) => [m.clave, m.grupo, m.nombre]));
  });

  it("el nivel del módulo es el que ya pedía su renglón", () => {
    for (const i of ITEMS) {
      if (!i.modulo || i.modulo === "cuentas") continue; // a Cuentas entra también la líder de equipo, a cambiar SU contraseña
      const roles = i.roles ?? Object.keys(RANGO);
      for (const nivel of Object.keys(RANGO)) expect([i.modulo, nivel, alcanzaElNivel(nivel, i.modulo)]).toEqual([i.modulo, nivel, roles.includes(nivel)]);
    }
  });

  it("lo que no se apaga dice por qué", () => {
    expect(MODULOS.filter((m) => "fijo" in m).map((m) => m.clave)).toEqual(["casos", "politica_salarial", "normas", "anuncios"]);
    for (const m of MODULOS) if ("fijo" in m) expect(m.fijo.length).toBeGreaterThan(10);
  });
});

describe("qué ve quien mira", () => {
  it("sin respuesta de la base vale el nivel", () => {
    expect(veModulo(null, "lider_do", "planilla")).toBe(true);
    expect(veModulo(undefined, "supervisor_sede", "planilla")).toBe(false);
  });
  it("con respuesta, solo lo encendido", () => {
    expect(veModulo(["horarios"], "lider_do", "planilla")).toBe(false);
    expect(veModulo(["horarios"], "lider_do", "horarios")).toBe(true);
  });
  it("una lista nunca da más que el nivel, ni a quien no tiene nivel", () => {
    expect(veModulo(["planilla"], "supervisor_sede", "planilla")).toBe(false);
    expect(veModulo(["planilla"], null, "planilla")).toBe(false);
    expect(veModulo(null, "rol_inventado", "dashboard")).toBe(false);
  });
});

describe("el menú y la puerta de cada pantalla", () => {
  it("frena la pantalla y todo lo que cuelga de ella", () => {
    expect(moduloApagadoEn("/admin/disciplina/memo/123", ["equipo"], "supervisor_sede")?.modulo).toBe("disciplina");
    expect(moduloApagadoEn("/admin/personas/123", ["disciplina"], "supervisor_sede")?.modulo).toBe("equipo");
    expect(moduloApagadoEn("/admin/planilla/boletas", ["planilla"], "lider_do")?.modulo).toBe("boletas");
  });
  it("no frena lo encendido, ni lo que el nivel no alcanza (eso ya lo dice cada pantalla)", () => {
    expect(moduloApagadoEn("/admin/disciplina", ["disciplina"], "supervisor_sede")).toBeNull();
    expect(moduloApagadoEn("/admin/planilla", ["disciplina"], "supervisor_sede")).toBeNull();
    expect(moduloApagadoEn("/admin/disciplina", null, "supervisor_sede")).toBeNull();
  });
  it("sin el módulo Cuentas, cada quien sigue pudiendo cambiar su contraseña", () => {
    expect(moduloApagadoEn("/admin/cuentas", [], "lider_do")).toBeNull();
    expect(moduloEncendido(ITEMS.find((i) => i.href === "/admin/cuentas")!, [], "lider_do")).toBe(true);
  });
});

describe("a dónde entra cada quien", () => {
  it("con todo encendido, donde entraba antes", () => {
    for (const nivel of ["admin", "lider_do", "supervisor_sede"]) expect(aterrizajeDe(nivel, null)).toBe("/admin/dashboard");
    expect(aterrizajeDe("integrante", null)).toBe("/mio");
    expect(aterrizajeDe(null, null)).toBe("/mio");
  });
  it("a la pantalla elegida si la ve; si no, a la primera de su menú", () => {
    expect(aterrizajeDe("lider_do", ["planilla", "boletas"], "boletas")).toBe("/admin/planilla/boletas");
    expect(aterrizajeDe("lider_do", ["planilla", "boletas"], "horarios")).toBe("/admin/planilla");
    expect(aterrizajeDe("lider_do", ["planilla", "boletas"])).toBe("/admin/planilla");
  });
  it("sin ningún módulo, a «Lo mío»: ni a Normas ni a Casos, que siempre están", () => {
    expect(aterrizajeDe("supervisor_sede", ["casos", "normas", "anuncios", "politica_salarial"])).toBe("/mio");
  });
});

// ── Las reglas de la pantalla «Roles»: lo mismo que exige la base (pgTAP 534) ──
const rol = (x: Partial<RolAcceso>): RolAcceso => ({
  id: "r", nombre: "Rol", descripcion: null, nivel: "supervisor_sede", esSistema: false, archivado: false, modulos: [], pantallaAlEntrar: null, version: 1, ...x,
});
const DIRECCION: QuienAdministraRoles = { id: "yo", nivel: "admin", modulos: MODULOS.map((m) => m.clave) };
const DO: QuienAdministraRoles = { id: "yo", nivel: "lider_do", modulos: MODULOS.map((m) => m.clave) };
const DO_SIN_EQUIPO: QuienAdministraRoles = { ...DO, modulos: ["roles", "horarios"] };
const m = (clave: string) => moduloPorClave(clave)!;

describe("quién toca qué rol", () => {
  it("Dirección e Integrante no se recortan, ni desde Dirección", () => {
    expect(motivoParaNoTocar(rol({ nivel: "admin" }), DIRECCION)).toMatch(/No se recorta/);
    expect(motivoParaNoTocar(rol({ nivel: "integrante" }), DIRECCION)).toMatch(/No abre módulos/);
  });
  it("cada quien, por debajo de lo suyo", () => {
    expect(motivoParaNoTocar(rol({ nivel: "lider_do" }), DIRECCION)).toBeNull();
    expect(motivoParaNoTocar(rol({ nivel: "lider_do" }), DO)).toMatch(/por debajo del tuyo/);
    expect(motivoParaNoTocar(rol({ nivel: "supervisor_sede" }), DO)).toBeNull();
    expect(motivoParaNoTocar(rol({ nivel: "supervisor_sede" }), { nivel: "supervisor_sede" })).toMatch(/por debajo del tuyo/);
  });
  it("y crea en los mismos niveles", () => {
    expect(nivelesQuePuedeCrear(DIRECCION)).toEqual(NIVELES_A_MEDIDA);
    expect(nivelesQuePuedeCrear(DO)).toEqual(["supervisor_sede"]);
    expect(nivelesQuePuedeCrear({ nivel: "integrante" })).toEqual([]);
  });
});

describe("cada interruptor", () => {
  it("lo que la ley obliga lleva candado con su motivo", () => {
    expect(controlDe(rol({}), m("normas"), DIRECCION, true)).toMatchObject({ tipo: "candado", corto: "Siempre" });
  });
  it("lo que el nivel no alcanza no se ofrece como apagado", () => {
    expect(controlDe(rol({}), m("planilla"), DIRECCION, false)).toMatchObject({ tipo: "candado", corto: "Solo DO" });
    expect(controlDe(rol({ nivel: "lider_do" }), m("planilla"), DIRECCION, false)).toEqual({ tipo: "interruptor" });
  });
  it("«solo das lo que tienes»: no se enciende lo que uno no ve, pero sí se apaga", () => {
    expect(controlDe(rol({}), m("equipo"), DO_SIN_EQUIPO, false)).toMatchObject({ tipo: "candado", corto: "No lo tienes" });
    expect(controlDe(rol({}), m("equipo"), DO_SIN_EQUIPO, true)).toEqual({ tipo: "interruptor" });
  });
  it("los que se mueven son los de su nivel, menos los fijos", () => {
    expect(modulosQueSeMueven("integrante")).toEqual([]);
    expect(modulosQueSeMueven("supervisor_sede").some((x) => x.nivelMinimo !== "supervisor_sede" || x.fijo)).toBe(false);
  });
  it("los cambios salen en el orden del menú", () => {
    expect(cambiosDeModulos(["equipo", "horarios"], ["disciplina", "horarios", "bandeja"])).toEqual({ prende: ["bandeja", "disciplina"], apaga: ["equipo"] });
  });
});

describe("darle un rol a alguien", () => {
  const cuenta = (x: Partial<CuentaConRol>): CuentaConRol => ({ personaId: "p", nombre: "Ana", sede: "TRU", nivel: "integrante", rolId: "otro", conCuenta: true, ...x });
  it("nadie se cambia el suyo, ni al que está a su altura", () => {
    expect(motivoParaNoAsignar(rol({}), cuenta({ personaId: "yo" }), DIRECCION)).toMatch(/propio/);
    expect(motivoParaNoAsignar(rol({}), cuenta({ nivel: "lider_do" }), DO)).toMatch(/tu nivel/);
    expect(motivoParaNoAsignar(rol({ nivel: "lider_do" }), cuenta({}), DO)).toMatch(/tu nivel/);
  });
  it("Dirección alcanza a otra persona de Dirección: si no, dos podrían quedar bloqueadas", () => {
    expect(motivoParaNoAsignar(rol({}), cuenta({ nivel: "admin" }), DIRECCION)).toBeNull();
  });
  it("ni se da un rol que ve más que uno", () => {
    expect(motivoParaNoAsignar(rol({ modulos: ["equipo"] }), cuenta({}), DO_SIN_EQUIPO)).toMatch(/más que tú/);
    expect(puedeDarRol(rol({ modulos: ["equipo"] }), DO_SIN_EQUIPO)).toBe(false);
    expect(puedeDarRol(rol({ modulos: ["horarios"] }), DO_SIN_EQUIPO)).toBe(true);
  });
  it("ni uno archivado, ni el que ya tiene", () => {
    expect(motivoParaNoAsignar(rol({ archivado: true }), cuenta({}), DIRECCION)).toMatch(/archivado/);
    expect(motivoParaNoAsignar(rol({}), cuenta({ rolId: "r" }), DIRECCION)).toBe("Ya lo tiene");
  });
});

it("los grupos salen en el orden del menú", () => {
  expect(modulosPorGrupo().map((g) => g.grupo)).toEqual(GRUPOS.map((g) => g.label ?? "General"));
});
