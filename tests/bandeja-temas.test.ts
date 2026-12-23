// ============================================================================
// bandeja-temas.test.ts — Ante un aviso, la Bandeja relee solo lo que depende de él
// ============================================================================
// Desde el 2026-12-22 una marcación de asistencia ya no rehace la Bandeja entera
// en cada pestaña del panel: `lib/admin/bandeja-temas.ts` dice qué fuentes
// dependen de cada tema del tiempo real, y solo esas se vuelven a pedir.
//
// Un mapa así se pudre en silencio: basta que una función empiece a leer
// `jornadas` para que su fuente quede con un dato viejo hasta la siguiente
// lectura completa, sin que nada falle. Lo que se defiende acá:
//
// 1. EL MAPA NO SE ESCRIBE DE MEMORIA. Se deriva de las migraciones —qué lee
//    cada función, y qué se escribe junto con qué— y esta prueba falla si al
//    mapa le FALTA un tema. Que le sobre uno no falla: solo cuesta consultas.
// 2. EL MAPA HABLA DE LO QUE EL CÓDIGO PIDE DE VERDAD. Cada fuente se pide sola
//    contra un cliente de mentira y se compara con lo que el mapa declara.
// 3. UN TEMA QUE EL MAPA NO CONOCE RELEE TODO. Nunca se pierde un aviso.
// 4. UNA LECTURA PARCIAL NO INVENTA NI ESCONDE. Lo que no se pidió queda como
//    estaba; lo que falló queda vacío y marcado, y se vuelve a pedir en la
//    lectura siguiente, sea del tema que sea.
// ============================================================================
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { TEMAS } from "@/lib/tiempo-real";
import { DEPENDENCIAS, TEMAS_DEL_MAPA, dependeDe, partesQueDependenDe } from "@/lib/admin/bandeja-temas";
import { FUENTES_VACIAS, traerFuentesBandeja, type FuentesBandeja, type ParteBandeja } from "@/lib/admin/bandeja-fuentes";
import { traerFuentesYNormas } from "@/lib/admin/bandeja-equipo";
import { crearLectorDeLaBandeja, ponerAlDia } from "@/lib/admin/bandeja-compartida";
import { MINIMO_AL_VOLVER_MS, RESPALDO_MS, REVISION_DEL_RESPALDO_MS } from "@/lib/tiempo-real";
import { leerEsquema, tablasQueEscribe, tablasQueLee } from "./apoyo/esquema-de-las-migraciones";

const PARTES = Object.keys(DEPENDENCIAS) as ParteBandeja[];
const RAIZ = path.resolve(import.meta.dirname, "..");

// ── 3 · El mapa, usado ───────────────────────────────────────────────────────
describe("partesQueDependenDe", () => {
  it("el mapa conoce exactamente los temas que la base avisa", () => {
    // Si esto falla, hay un tema nuevo: mientras no se declare aquí, cada aviso suyo relee TODO (que es lo seguro).
    // Decide qué fuentes dependen de él en `DEPENDENCIAS` y súmalo a `TEMAS_DEL_MAPA`.
    expect([...TEMAS_DEL_MAPA].sort()).toEqual([...TEMAS].sort());
  });

  it("una marcación mueve los días por revisar y las revisiones; no los seguros, los casos ni la disciplina", () => {
    const partes = partesQueDependenDe(["asistencia"])!;
    for (const p of ["diasPorRevisar", "revisiones", "marcasApartadas", "sinHorario", "feriados", "contratos", "liquidacionesVencidas"] as const) {
      expect(partes.has(p), p).toBe(true);
    }
    for (const p of ["segurosEquipo", "segurosPolizas", "segurosCambios", "casos", "disciplina", "conductaRegistrada",
      "lecturasPendientes", "entregasEducacion", "revisionesContrato", "bonosPorTransferir", "constanciasNormas"] as const) {
      expect(partes.has(p), p).toBe(false);
    }
    // El número que se cita en el menú (`nav.tsx`) y en `docs/estado.md`.
    expect(partes.size).toBe(15);
    expect(PARTES).toHaveLength(31);
  });

  it("un cambio de horarios mueve cuatro fuentes", () => {
    expect([...partesQueDependenDe(["horarios"])!].sort()).toEqual(["casos", "feriados", "liquidacionesVencidas", "sinHorario"]);
  });

  it("varios temas juntos son la unión", () => {
    const juntos = partesQueDependenDe(["asistencia", "horarios"])!;
    expect(juntos.has("casos")).toBe(true);
    expect(juntos.has("diasPorRevisar")).toBe(true);
    expect(juntos.size).toBe(16);
  });

  it("de «personas» depende todo: se relee entero (null), no parte por parte", () => {
    expect(partesQueDependenDe(["personas"])).toBeNull();
    expect(partesQueDependenDe(["asistencia", "personas"])).toBeNull();
  });

  it("un tema que el mapa no conoce relee todo: nunca se pierde un aviso por un mapa viejo", () => {
    expect(partesQueDependenDe(["solicitudes"])).toBeNull();
    expect(partesQueDependenDe(["asistencia", "planilla"])).toBeNull();
  });

  it("sin temas no hay nada que releer", () => {
    expect(partesQueDependenDe([])?.size).toBe(0);
  });

  it("dependeDe contesta por una fuente, y ante la duda dice que sí", () => {
    expect(dependeDe("revisiones", ["asistencia"])).toBe(true);
    expect(dependeDe("revisiones", ["horarios"])).toBe(false);
    expect(dependeDe("revisiones", ["un_tema_nuevo"])).toBe(true);
  });
});

// ── 2 · Lo que el código pide de verdad ──────────────────────────────────────
// Un cliente de mentira que anota cada función y cada tabla que se le pide, y contesta con filas inventadas
// suficientes para que las fuentes que encadenan consultas (Disciplina) lleguen hasta la última.

const HACE_20_DIAS = new Date(Date.now() - 20 * 864e5).toISOString();
const FILAS: Record<string, Record<string, unknown>[]> = {
  expediente_disciplinario: [{
    id: "e1", persona_id: "p1", nivel: "amonestacion", estado: "entregado", tipo_causal: "conducta",
    creado_at: HACE_20_DIAS, creado_por: "lider", firmado_at: HACE_20_DIAS, entregado_at: HACE_20_DIAS, medio_entrega: "fisico",
    cargos_comunicados_at: null, descargo_vence_at: null, descargo_acogido: null, resuelto_at: null,
    firma_sancionado_confirmada_at: null, tomado_por: null, falta_rit_version: 1, falta_numeral: "1", falta_literal: "a",
  }],
  expediente_traspasos: [{ id: "t1", expediente_id: "e1", accion: "tomar", motivo: "", hecho_at: HACE_20_DIAS }],
  personas: [
    { id: "p1", nombres: "Integrante", apellidos: "De Prueba", rol: "integrante", sede_base_id: "s1" },
    { id: "lider", nombres: "Líder", apellidos: "De Prueba", rol: "supervisor_sede", sede_base_id: "s1" },
  ],
  sedes: [{ id: "s1", codigo: "TRU" }],
};

function clienteQueAnota(fallan: ReadonlySet<string> = new Set()) {
  const pedido: string[] = [];
  /** Las columnas con que se acotó cada función (`rpc(...).select(columnas)`), por nombre. */
  const columnas = new Map<string, string>();
  const contestar = (nombre: string, filas: unknown) =>
    fallan.has(nombre) ? { data: null, error: { message: `falló ${nombre}` } } : { data: filas, error: null };
  const consulta = (tabla: string) => {
    let unica = false;
    const proxy: unknown = new Proxy({}, {
      get: (_t, prop) => {
        if (prop === "then") {
          return (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => {
            const filas = FILAS[tabla] ?? [];
            return Promise.resolve(contestar(tabla, unica ? (filas[0] ?? null) : filas)).then(ok, ko);
          };
        }
        if (prop === "maybeSingle") return () => { unica = true; return proxy; };
        return () => proxy;
      },
    });
    return proxy;
  };
  const supabase = {
    rpc: (nombre: string) => {
      pedido.push(nombre);
      const respuesta = Promise.resolve(contestar(nombre, []));
      return Object.assign(respuesta, { select: (cols: string) => { columnas.set(nombre, cols); return respuesta; } });
    },
    from: (tabla: string) => { pedido.push(tabla); return consulta(tabla); },
    auth: { getUser: () => Promise.resolve({ data: { user: { id: "u1" } }, error: null }) },
  };
  return { supabase: supabase as never, pedido, columnas };
}

const unicos = (xs: readonly string[]) => [...new Set(xs)].sort();
const VACIO = { fuentes: FUENTES_VACIAS, constanciasNormas: 0, normasPorReintentar: false };

describe("cada fuente pide a la base lo que el mapa dice que pide", () => {
  // La líder DO ve todas las fuentes menos una, que es solo de la líder de equipo.
  const rolDe = (parte: ParteBandeja) => (parte === "casosTraspasados" ? "supervisor_sede" : "lider_do");

  for (const parte of PARTES) {
    it(`${parte}: ${DEPENDENCIAS[parte].pide.join(", ")}`, async () => {
      const { supabase, pedido } = clienteQueAnota();
      await traerFuentesYNormas(supabase, rolDe(parte), () => {}, { solo: new Set([parte]), anterior: VACIO });
      expect(unicos(pedido)).toEqual(unicos(DEPENDENCIAS[parte].pide));
    });
  }

  it("y entre todas son lo que pide una lectura completa: no hay una consulta de la Bandeja fuera del mapa", async () => {
    for (const rol of ["lider_do", "admin", "supervisor_sede"]) {
      const { supabase, pedido } = clienteQueAnota();
      await traerFuentesYNormas(supabase, rol, () => {});
      const declarado = new Set(PARTES.flatMap((p) => DEPENDENCIAS[p].pide));
      expect(unicos(pedido).filter((x) => !declarado.has(x)), rol).toEqual([]);
    }
  });

  it("y el archivo no nombra ninguna función ni tabla que el mapa no tenga", () => {
    // Red de abajo de la prueba anterior: una consulta detrás de una condición que el cliente de mentira no dispara.
    const fuente = ["apps/web/lib/admin/bandeja-fuentes.ts", "apps/web/lib/admin/bandeja-equipo.ts"]
      .map((f) => readFileSync(path.join(RAIZ, f), "utf8")).join("\n");
    const nombrado = [...fuente.matchAll(/\.(?:rpc|from)\(\s*"(\w+)"/g)].map((m) => m[1]);
    const declarado = new Set(PARTES.flatMap((p) => DEPENDENCIAS[p].pide));
    expect(unicos(nombrado).filter((x) => !declarado.has(x))).toEqual([]);
  });
});

// ── Las peticiones por aviso: el número que justifica todo esto ──────────────
describe("cuántas consultas cuesta un aviso", () => {
  const contar = async (rol: string, temas: string[] | null) => {
    const { supabase, pedido } = clienteQueAnota();
    const partes = temas === null ? null : partesQueDependenDe(temas);
    await traerFuentesYNormas(supabase, rol, () => {}, partes === null ? undefined : { solo: partes, anterior: VACIO });
    return pedido.length;
  };

  it("líder DO: de 41 consultas por marcación a 15", async () => {
    expect(await contar("lider_do", null)).toBe(41);
    expect(await contar("lider_do", ["asistencia"])).toBe(15);
    expect(await contar("lider_do", ["horarios"])).toBe(4);
    expect(await contar("lider_do", ["personas"])).toBe(41);
  });

  it("administración: de 32 a 15", async () => {
    expect(await contar("admin", null)).toBe(32);
    expect(await contar("admin", ["asistencia"])).toBe(15);
  });

  it("líder de equipo: de 20 a 7", async () => {
    expect(await contar("supervisor_sede", null)).toBe(20);
    expect(await contar("supervisor_sede", ["asistencia"])).toBe(7);
    expect(await contar("supervisor_sede", ["horarios"])).toBe(2);
  });
});

// ── Un rato en el panel: lo que sale hacia la base en cada momento ───────────
// El lector de verdad (`crearLectorDeLaBandeja`) con un cliente y un reloj de mentira, y los mismos pasos que da el
// menú (`nav.tsx`): `ponerAlDia` con lo que le pasa `useAlDia`, y `pedir()` cuando eso es «todo».
describe("un rato en el panel de la Líder DO", () => {
  const respiro = async () => { for (let i = 0; i < 5; i += 1) await new Promise<void>((r) => setTimeout(r, 0)); };
  const MINUTO = 60_000;

  it("cada momento pide solo lo que le toca, y el respaldo no repite lo que un aviso releyó hace poco", async () => {
    const { supabase, pedido } = clienteQueAnota();
    let t = 1_000_000;
    const lector = crearLectorDeLaBandeja(() => supabase, "lider_do", () => t);
    /** Lo que salió hacia la base desde la última vez que se preguntó. */
    let vistas = 0;
    const nuevas = async () => { await respiro(); const n = pedido.slice(vistas); vistas = pedido.length; return n; };
    /** Lo que hace el menú con un `Cambio`. */
    const llega = (temas: string[], desde: number | null) => { if (ponerAlDia(lector, temas, desde) === null) void lector.pedir(); };
    // Lo que el respaldo le pasa cada minuto: «lo que cumpliría 5 min antes de la próxima mirada».
    const respaldo = () => llega([], t - RESPALDO_MS + REVISION_DEL_RESPALDO_MS);

    // Entra al panel: todo. (La lectura sale un cuarto de segundo después de la mirada del respaldo, que es lo
    // que el ritmo espera para juntar avisos: por eso las miradas de abajo caen «un cuarto de segundo antes».)
    const entrada = t;
    void lector.pedir();
    expect(await nuevas()).toHaveLength(41);

    // A los 2 min alguien marca en una sede: lo que depende de «asistencia».
    t = entrada + 2 * MINUTO;
    llega(["asistencia"], null);
    const porLaMarcacion = await nuevas();
    expect(porLaMarcacion).toHaveLength(15);
    expect(porLaMarcacion).toContain("fn_dias_por_revisar");
    expect(porLaMarcacion).not.toContain("fn_seguros_equipo");

    // Las miradas de los minutos 3 y 4 no piden nada: todavía nada cumpliría 5 min antes de la siguiente.
    for (const minuto of [3, 4]) {
      t = entrada + minuto * MINUTO - 250;
      respaldo();
      expect(await nuevas(), `minuto ${minuto}`).toEqual([]);
    }

    // A los 5 min: lo que nadie releyó desde la entrada. Lo de asistencia tiene 3 min y NO se repite.
    t = entrada + 5 * MINUTO - 250;
    respaldo();
    const porElRespaldo = await nuevas();
    expect(porElRespaldo).toHaveLength(41 - 15);
    expect(porElRespaldo).toContain("fn_seguros_equipo");
    expect(porElRespaldo).not.toContain("fn_dias_por_revisar");
    expect(porElRespaldo).not.toContain("fn_liquidaciones_vencidas_bandeja");

    // Al minuto siguiente el respaldo vuelve a mirar: nada.
    t = entrada + 6 * MINUTO - 250;
    respaldo();
    expect(await nuevas()).toEqual([]);

    // A los 7 min, sin más marcaciones, lo de asistencia (releído en el minuto 2) cumple sus 5: ahora sí, y solo eso.
    t = entrada + 7 * MINUTO - 250;
    respaldo();
    expect(await nuevas()).toHaveLength(15);

    // Cambia un horario: cuatro consultas.
    t += 10_000;
    llega(["horarios"], null);
    expect((await nuevas()).sort()).toEqual(["fn_feriados_laborados", "fn_liquidaciones_vencidas_bandeja", "fn_personas_sin_horario_vigente", "fn_reportes_bandeja"]);

    // Cambia una persona: de eso depende todo.
    t += 10_000;
    llega(["personas"], null);
    expect(await nuevas()).toHaveLength(41);

    // Vuelve a la pestaña 3 s después: todo tiene menos de 5 s, no se pide nada.
    t += 3_000;
    llega([], t - MINIMO_AL_VOLVER_MS);
    expect(await nuevas()).toEqual([]);

    // Vuelve después de diez minutos con la pestaña escondida: todo.
    t += 10 * MINUTO;
    llega([], t - MINIMO_AL_VOLVER_MS);
    expect(await nuevas()).toHaveLength(41);
  });

  it("un aviso de un tema que el mapa no conoce relee todo", async () => {
    const { supabase, pedido } = clienteQueAnota();
    let t = 1_000_000;
    const lector = crearLectorDeLaBandeja(() => supabase, "lider_do", () => t);
    void lector.pedir();
    await respiro();
    t += MINUTO;
    expect(ponerAlDia(lector, ["solicitudes"], null)).toBeNull(); // no pidió nada: le toca al que llama…
    void lector.pedir(); // …que pide todo, como siempre
    await respiro();
    expect(pedido).toHaveLength(82);
  });

  it("lo que avisa mientras la primera lectura todavía vuela se lee después, y solo eso", async () => {
    const { supabase, pedido } = clienteQueAnota();
    let t = 1_000_000;
    const lector = crearLectorDeLaBandeja(() => supabase, "lider_do", () => t);
    void lector.pedir(); // en vuelo
    t += 300; // el canal quedó escuchando «horarios» 300 ms después
    ponerAlDia(lector, ["horarios"], null);
    await respiro();
    expect(pedido).toHaveLength(41 + 4);
  });
});

// ── 4 · Una lectura parcial no inventa ni esconde ────────────────────────────
describe("la lectura parcial", () => {
  const revision = { id: "r1", persona_id: "p1", nombre: "Integrante De Prueba", sede: "TRU", fecha: "2026-12-01", comentario: "", pedida_at: HACE_20_DIAS };
  const anterior: FuentesBandeja = {
    ...FUENTES_VACIAS,
    revisiones: [revision],
    casos: [{ id: "c1", codigo: "R-1", tipo: "queja", via: "formulario", estado: "abierto", urgente: false, sede_codigo: "TRU", proximo_plazo: null, proximo_norma: null, proximo_vence_at: null }],
    seguros: { equipo: [], polizas: [], cambios: [] },
  };

  it("lo que no se pidió queda exactamente como estaba; lo pedido se reemplaza", async () => {
    const { supabase, pedido } = clienteQueAnota();
    const f = await traerFuentesBandeja(supabase, "lider_do", () => {}, "2026-12-22", { solo: new Set(["revisiones"]), anterior });
    expect(pedido).toEqual(["fn_revisiones_pedidas"]);
    expect(f.revisiones).toEqual([]); // la base contestó que ya no hay
    expect(f.casos).toBe(anterior.casos); // ni se tocó
    expect(f.seguros).toBe(anterior.seguros);
    expect(anterior.revisiones).toEqual([revision]); // y lo anterior no se escribió por dentro
  });

  it("si lo pedido falla queda VACÍO y marcado —nunca la lista vieja pintada sobre un error— y se avisa", async () => {
    const { supabase } = clienteQueAnota(new Set(["fn_revisiones_pedidas"]));
    const avisos: string[] = [];
    const f = await traerFuentesBandeja(supabase, "lider_do", (que) => avisos.push(que), "2026-12-22", { solo: new Set(["revisiones"]), anterior });
    expect(f.revisiones).toEqual([]);
    expect(f.fallidas).toEqual(["correcciones"]);
    expect(f.porReintentar).toEqual(["revisiones"]);
    expect(avisos).toEqual(["revisiones pedidas"]);
  });

  it("lo que falló se vuelve a pedir en la lectura siguiente, aunque sea de otro tema, y al contestar se cura", async () => {
    const fallo = clienteQueAnota(new Set(["fn_revisiones_pedidas"]));
    const conFallo = await traerFuentesBandeja(fallo.supabase, "lider_do", () => {}, "2026-12-22", { solo: new Set(["revisiones"]), anterior });

    const despues = clienteQueAnota();
    const f = await traerFuentesBandeja(despues.supabase, "lider_do", () => {}, "2026-12-22", { solo: new Set(["casos"]), anterior: conFallo });
    expect(unicos(despues.pedido)).toEqual(["fn_reportes_bandeja", "fn_revisiones_pedidas"]);
    expect(f.fallidas).toEqual([]);
    expect(f.porReintentar).toEqual([]);
  });

  it("también lo que falla callado (el periodo, la salud de los correos) se vuelve a pedir", async () => {
    const fallo = clienteQueAnota(new Set(["periodos_planilla", "fn_alertas_despacho_resumen"]));
    const avisos: string[] = [];
    const conFallo = await traerFuentesBandeja(fallo.supabase, "lider_do", (que) => avisos.push(que), "2026-12-22");
    expect(avisos).toEqual([]); // calladas, como siempre
    expect(conFallo.fallidas).toEqual([]);
    expect(conFallo.porReintentar.sort()).toEqual(["periodo", "resumenAlertas"]);

    const despues = clienteQueAnota();
    await traerFuentesBandeja(despues.supabase, "lider_do", () => {}, "2026-12-22", { solo: new Set(["casos"]), anterior: conFallo });
    expect(unicos(despues.pedido)).toEqual(["fn_alertas_despacho_resumen", "fn_reportes_bandeja", "periodos_planilla"]);
  });

  it("una lectura completa no arrastra nada de una anterior: parte de cero", async () => {
    const { supabase } = clienteQueAnota();
    const f = await traerFuentesBandeja(supabase, "lider_do", () => {}, "2026-12-22");
    expect(f.revisiones).toEqual([]);
    expect(f.porReintentar).toEqual([]);
    expect(FUENTES_VACIAS.porReintentar).toEqual([]); // y el objeto compartido sigue intacto
  });

  it("la cuenta de Normas pide tres columnas, no el texto entero de cada documento vigente", async () => {
    // `fn_documentos_vigentes` devuelve también `documento`: el reglamento completo. Para un número no se baja.
    const { supabase, columnas } = clienteQueAnota();
    await traerFuentesYNormas(supabase, "lider_do", () => {});
    expect(columnas.get("fn_documentos_vigentes")).toBe("requiere_acuse, poblacion, total_acuses");
  });

  it("Normas viaja aparte y sigue la misma regla: se pide si toca o si había fallado", async () => {
    const base = { fuentes: FUENTES_VACIAS, constanciasNormas: 7, normasPorReintentar: false };
    const sinTocar = clienteQueAnota();
    const a = await traerFuentesYNormas(sinTocar.supabase, "lider_do", () => {}, { solo: new Set(["casos"]), anterior: base });
    expect(sinTocar.pedido).toEqual(["fn_reportes_bandeja"]);
    expect(a.constanciasNormas).toBe(7);

    const falla = clienteQueAnota(new Set(["fn_documentos_vigentes"]));
    const b = await traerFuentesYNormas(falla.supabase, "lider_do", () => {}, { solo: new Set(["constanciasNormas"]), anterior: base });
    expect(b).toMatchObject({ constanciasNormas: 0, normasPorReintentar: true });

    const despues = clienteQueAnota();
    await traerFuentesYNormas(despues.supabase, "lider_do", () => {}, { solo: new Set(["casos"]), anterior: b });
    expect(unicos(despues.pedido)).toEqual(["fn_documentos_vigentes", "fn_reportes_bandeja"]);
  });
});

// ── 1 · El mapa contra las migraciones ───────────────────────────────────────
// Qué tabla avisa a qué tema lo dice la pgTAP 491, que es la que obliga a decidirlo para cada tabla nueva.
function temaDeCadaTabla(): Map<string, string> {
  const dir = path.join(RAIZ, "supabase", "tests");
  const archivo = readdirSync(dir).find((f) => /^491_.*\.test\.sql$/.test(f));
  if (!archivo) throw new Error("No está la prueba 491: de ahí sale qué tabla avisa a qué tema.");
  const sql = readFileSync(path.join(dir, archivo), "utf8");
  return new Map([...sql.matchAll(/\('(\w+)',\s*'vigilada',\s*'(\w+)'\)/g)].map((m) => [m[1], m[2]] as const));
}

/**
 * Funciones que escriben una tabla de asistencia u horarios junto con otras que no avisan, y que SIEMPRE que lo
 * hacen escriben también `personas` (leído en su cuerpo vigente, con la línea). El aviso de «personas» sale en el
 * mismo guardado y relee todo, así que no hace falta atar esas otras fuentes a asistencia ni a horarios.
 *
 * Para sumar una: su `update personas` tiene que estar FUERA de todo `if` que no cubra también las demás
 * escrituras. Si no es así, lo que toca es declarar el tema en `DEPENDENCIAS`.
 */
const ESCRIBEN_PERSONAS_SIEMPRE: Record<string, string> = {
  // 0563: cierra salario y horario vigentes y termina con `update personas set estado = 'inactivo', fecha_cese = …`, sin condición.
  fn_cese_aplicar: "da de baja: el `update personas` del final no está bajo ningún `if`",
  // 0535: solo valida quién pide y llama a `fn_cese_aplicar`.
  fn_cesar_persona: "llama a `fn_cese_aplicar`",
  // 0563: el único camino que toca horarios es `perform fn_cese_aplicar(...)` (no apto o se retiró).
  fn_prueba_cerrar: "lo que toca horarios es `fn_cese_aplicar`",
  // 0327: empieza con `update personas set estado = 'activo', fecha_cese = null, …` antes de reponer salario y horario.
  fn_reactivar_persona: "reactiva: el `update personas` va primero y sin condición",
};

describe("el mapa contra las migraciones", () => {
  const esquema = leerEsquema();
  const temaDe = temaDeCadaTabla();
  const avisa = (tabla: string) => temaDe.get(tabla);

  it("la lista de tablas que avisan salió entera de la 491, y solo con temas conocidos", () => {
    expect(temaDe.size).toBeGreaterThanOrEqual(22);
    expect(unicos([...temaDe.values()])).toEqual(unicos([...TEMAS]));
    for (const tabla of temaDe.keys()) expect(esquema.tablas.has(tabla), tabla).toBe(true);
  });

  it("todo lo que el mapa dice que se pide existe en las migraciones", () => {
    for (const parte of PARTES) {
      for (const nombre of DEPENDENCIAS[parte].pide) {
        expect(esquema.funciones.has(nombre) || esquema.tablas.has(nombre), `${parte} pide ${nombre}`).toBe(true);
      }
    }
  });

  // Regla 1: lee una tabla del tema.
  it("ninguna fuente LEE una tabla de un tema que el mapa no le declare", () => {
    const faltan: string[] = [];
    for (const parte of PARTES) {
      for (const [objeto, camino] of tablasQueLee(esquema, DEPENDENCIAS[parte].pide)) {
        const tema = avisa(objeto);
        if (tema && !(DEPENDENCIAS[parte].temas as readonly string[]).includes(tema)) {
          faltan.push(`${parte} depende de «${tema}»: ${camino.join(" → ")}`);
        }
      }
    }
    expect(faltan).toEqual([]);
  });

  // Regla 2: alguien escribe, en un mismo guardado, una tabla del tema y una tabla que la fuente lee.
  it("ningún guardado escribe a la vez algo que avisa un tema y algo que lee una fuente que no depende de ese tema", () => {
    const funcionesDeTrigger = new Set([...esquema.triggers.values()].flatMap((fs) => [...fs]));
    // Cada cosa que un cliente puede lanzar: una función (las de trigger no: corren dentro de otra escritura, y
    // ahí ya están contadas) o una escritura directa a una tabla, con sus triggers.
    const guardados: { nombre: string; desde: { funcion: string } | { tabla: string } }[] = [
      ...[...esquema.funciones.keys()].filter((f) => !funcionesDeTrigger.has(f)).map((f) => ({ nombre: f, desde: { funcion: f } })),
      ...[...esquema.tablas].map((t) => ({ nombre: `una escritura directa a ${t}`, desde: { tabla: t } })),
    ];
    const noAvisaYLaLee = new Map(PARTES.map((parte) => [
      parte,
      new Set([...tablasQueLee(esquema, DEPENDENCIAS[parte].pide).keys()].filter((o) => esquema.tablas.has(o) && !avisa(o))),
    ] as const));

    const faltan: string[] = [];
    for (const g of guardados) {
      const escribe = tablasQueEscribe(esquema, g.desde, "personas");
      // Los temas que este guardado avisa SIN que haya pasado por escribir `personas` (si pasó, «personas» también
      // avisa y se relee todo).
      const temas = new Set(
        [...escribe.sinPasarPor].map(avisa).filter((t): t is string => t !== undefined && t !== "personas"),
      );
      if (temas.size === 0 || g.nombre in ESCRIBEN_PERSONAS_SIEMPRE) continue;
      for (const parte of PARTES) {
        const compartidas = [...noAvisaYLaLee.get(parte)!].filter((t) => escribe.tablas.has(t));
        if (compartidas.length === 0) continue;
        for (const tema of temas) {
          if ((DEPENDENCIAS[parte].temas as readonly string[]).includes(tema)) continue;
          faltan.push(`${parte} depende de «${tema}»: ${g.nombre} escribe ${compartidas.join(", ")} y también avisa ${tema}`);
        }
      }
    }
    // Si esto falla: o se declara el tema en `DEPENDENCIAS` (lo seguro), o —solo si esa función escribe `personas`
    // SIEMPRE que escribe lo demás— se suma a `ESCRIBEN_PERSONAS_SIEMPRE` con la línea que lo prueba.
    expect(unicos(faltan)).toEqual([]);
  });

  it("las funciones de la lista de excepciones siguen existiendo y siguen escribiendo `personas`", () => {
    for (const fn of Object.keys(ESCRIBEN_PERSONAS_SIEMPRE)) {
      expect(esquema.funciones.has(fn), fn).toBe(true);
      expect(tablasQueEscribe(esquema, { funcion: fn }).tablas.has("personas"), `${fn} ya no escribe personas`).toBe(true);
    }
  });
});
