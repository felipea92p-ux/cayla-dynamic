import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  TEMAS,
  cuandoLeer,
  alVolverHayQueLeer,
  tocaElRespaldo,
  escucharTema,
  conexionDeTodos,
  juntarCambios,
  cadaCuantoRevisarElRespaldo,
  crearRitmoDeLectura,
  ESPERA_RAFAGA_MS,
  MINIMO_ENTRE_LECTURAS_MS,
  MINIMO_AL_VOLVER_MS,
  RESPALDO_MS,
  CIERRE_DIFERIDO_MS,
  REVISION_DEL_RESPALDO_MS,
  type Cambio,
  type ClienteTiempoReal,
  type ResultadoDeLeer,
} from "@/lib/tiempo-real";

// Tiempo real, lote 1 (2026-11-07, migración 0604). Lo que se prueba es CUÁNDO vuelve a leer una pantalla y cómo se
// comparten los canales; qué lee sigue siendo de la pantalla. Que la base avise de verdad lo prueba la pgTAP 491.

describe("cuandoLeer", () => {
  const base = { pendiente: true, visible: true, escribiendo: false, ahora: 100_000, ultimaLectura: 0 };

  it("con un aviso pendiente lee enseguida, esperando solo lo justo para juntar los avisos de una ráfaga", () => {
    expect(cuandoLeer(base)).toBe(ESPERA_RAFAGA_MS);
  });

  it("sin nada pendiente no lee", () => {
    expect(cuandoLeer({ ...base, pendiente: false })).toBeNull();
  });

  it("con la pestaña escondida espera: nadie la mira (al volver lee)", () => {
    expect(cuandoLeer({ ...base, visible: false })).toBeNull();
  });

  it("mientras alguien escribe espera: leer le pisaría lo que tecleó", () => {
    expect(cuandoLeer({ ...base, escribiendo: true })).toBeNull();
  });

  it("nunca dos lecturas en menos de un segundo, aunque los avisos no paren", () => {
    expect(cuandoLeer({ ...base, ultimaLectura: base.ahora - 100 })).toBe(MINIMO_ENTRE_LECTURAS_MS - 100);
    expect(cuandoLeer({ ...base, ultimaLectura: base.ahora })).toBe(MINIMO_ENTRE_LECTURAS_MS);
  });
});

describe("al volver y el respaldo", () => {
  it("al volver a la pestaña relee si la última lectura no fue recién", () => {
    expect(alVolverHayQueLeer(MINIMO_AL_VOLVER_MS, 0)).toBe(true);
    expect(alVolverHayQueLeer(MINIMO_AL_VOLVER_MS - 1, 0)).toBe(false);
  });

  it("el respaldo solo lee si en todo ese rato nadie leyó por otro motivo", () => {
    expect(tocaElRespaldo(RESPALDO_MS, 0)).toBe(true);
    expect(tocaElRespaldo(RESPALDO_MS, 60_000)).toBe(false);
  });
});

// ── Qué pudo cambiar: los avisos de una ráfaga se juntan ─────────────────────────────────────────────────────────
describe("juntarCambios", () => {
  it("sin nada pendiente, lo que llega es lo pendiente", () => {
    expect(juntarCambios(undefined, { temas: ["asistencia"], desde: null })).toEqual({ temas: ["asistencia"], desde: null });
  });

  it("dos avisos del mismo tema son un tema; de temas distintos, los dos", () => {
    const uno = { temas: ["asistencia"], desde: null } as const;
    expect(juntarCambios(uno, uno).temas).toEqual(["asistencia"]);
    expect(juntarCambios(uno, { temas: ["horarios"], desde: null }).temas).toEqual(["asistencia", "horarios"]);
  });

  it("el «desde» de un respaldo no borra los temas que ya habían avisado, ni al revés", () => {
    expect(juntarCambios({ temas: ["asistencia"], desde: null }, { temas: [], desde: 5_000 })).toEqual({ temas: ["asistencia"], desde: 5_000 });
    expect(juntarCambios({ temas: [], desde: 5_000 }, { temas: ["horarios"], desde: null })).toEqual({ temas: ["horarios"], desde: 5_000 });
  });

  it("entre dos «desde» gana el más reciente, que es el que pide releer más", () => {
    expect(juntarCambios({ temas: [], desde: 5_000 }, { temas: [], desde: 9_000 }).desde).toBe(9_000);
    expect(juntarCambios({ temas: [], desde: 9_000 }, { temas: [], desde: 5_000 }).desde).toBe(9_000);
  });
});

// ── El ritmo entero: lo que `useAlDia` decide, sin React ni navegador ────────────────────────────────────────────
// Se maneja a mano lo que en el navegador viene de fuera: si la pestaña se ve y si alguien escribe. El reloj es el
// de mentira de vitest, que mueve también `Date.now()`.
function ritmoDePrueba(opciones: { leePorTema?: boolean; respaldoMs?: number } = {}) {
  const lecturas: Cambio[] = [];
  const mundo = { visible: true, escribiendo: false, contesta: undefined as ResultadoDeLeer };
  const ritmo = crearRitmoDeLectura({
    leer: (cambio) => { lecturas.push(cambio); return mundo.contesta; },
    visible: () => mundo.visible,
    escribiendo: () => mundo.escribiendo,
    ...opciones,
  });
  return { ritmo, lecturas, mundo };
}
const temasDe = (lecturas: Cambio[]) => lecturas.map((l) => l.temas);

describe("crearRitmoDeLectura", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("los avisos que llegan en un instante son UNA lectura, con los temas que avisaron", () => {
    const { ritmo, lecturas } = ritmoDePrueba();
    vi.advanceTimersByTime(10_000);
    ritmo.avisar("asistencia");
    ritmo.avisar("asistencia");
    ritmo.avisar("horarios");
    expect(lecturas).toEqual([]);
    vi.advanceTimersByTime(ESPERA_RAFAGA_MS);
    expect(lecturas).toEqual([{ temas: ["asistencia", "horarios"], desde: null }]);
  });

  it("nunca dos lecturas en menos de un segundo; lo que llega mientras tanto no se pierde", () => {
    const { ritmo, lecturas } = ritmoDePrueba();
    vi.advanceTimersByTime(10_000);
    ritmo.avisar("asistencia");
    vi.advanceTimersByTime(ESPERA_RAFAGA_MS);
    ritmo.avisar("horarios"); // 0 ms después de la lectura
    vi.advanceTimersByTime(MINIMO_ENTRE_LECTURAS_MS - 1);
    expect(lecturas).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(temasDe(lecturas)).toEqual([["asistencia"], ["horarios"]]);
  });

  it("con la pestaña escondida no lee: lo anota y lo lee al volver", () => {
    const { ritmo, lecturas, mundo } = ritmoDePrueba();
    vi.advanceTimersByTime(10_000);
    ritmo.avisar("personas");
    vi.advanceTimersByTime(ESPERA_RAFAGA_MS);
    expect(temasDe(lecturas)).toEqual([["personas"]]);

    mundo.visible = false;
    ritmo.avisar("asistencia");
    vi.advanceTimersByTime(2_000);
    expect(lecturas).toHaveLength(1); // escondida: nada
    mundo.visible = true;
    ritmo.alVolver(); // 2 s después de la última lectura: no hace falta leer todo, solo lo anotado
    vi.advanceTimersByTime(ESPERA_RAFAGA_MS);
    expect(lecturas.at(-1)).toEqual({ temas: ["asistencia"], desde: null });
  });

  it("al volver a la pestaña después de un rato lee TODO, haya llegado aviso o no", () => {
    const { ritmo, lecturas, mundo } = ritmoDePrueba();
    mundo.visible = false;
    vi.advanceTimersByTime(MINIMO_AL_VOLVER_MS);
    mundo.visible = true;
    const alVolver = Date.now();
    ritmo.alVolver();
    vi.advanceTimersByTime(ESPERA_RAFAGA_MS);
    expect(lecturas).toEqual([{ temas: [], desde: alVolver }]); // «lo leído antes de ahora ya no vale»
  });

  it("al volver enseguida de haber leído no relee nada", () => {
    const { ritmo, lecturas } = ritmoDePrueba();
    vi.advanceTimersByTime(MINIMO_AL_VOLVER_MS - 1);
    ritmo.alVolver();
    vi.advanceTimersByTime(60_000);
    expect(lecturas).toEqual([]);
  });

  it("no lee encima de quien escribe: espera a que suelte el campo", () => {
    const { ritmo, lecturas, mundo } = ritmoDePrueba();
    vi.advanceTimersByTime(10_000);
    mundo.escribiendo = true;
    ritmo.avisar("horarios");
    vi.advanceTimersByTime(60_000);
    expect(lecturas).toEqual([]);
    mundo.escribiendo = false;
    ritmo.reintentar();
    vi.advanceTimersByTime(ESPERA_RAFAGA_MS);
    expect(temasDe(lecturas)).toEqual([["horarios"]]);
  });

  it("si la pantalla dice «ahora no pude», lo MISMO sigue pendiente y se reintenta al segundo", () => {
    const { ritmo, lecturas, mundo } = ritmoDePrueba();
    vi.advanceTimersByTime(10_000);
    mundo.contesta = false;
    ritmo.avisar("asistencia");
    vi.advanceTimersByTime(ESPERA_RAFAGA_MS);
    expect(temasDe(lecturas)).toEqual([["asistencia"]]);
    mundo.contesta = undefined;
    vi.advanceTimersByTime(MINIMO_ENTRE_LECTURAS_MS);
    expect(temasDe(lecturas)).toEqual([["asistencia"], ["asistencia"]]);
    vi.advanceTimersByTime(60_000);
    expect(lecturas).toHaveLength(2); // ya se leyó: no insiste
  });

  it("después de detenerse no lee más, aunque quedara algo pendiente o llegue un aviso tardío", () => {
    const { ritmo, lecturas } = ritmoDePrueba();
    vi.advanceTimersByTime(10_000);
    ritmo.avisar("asistencia");
    ritmo.detener();
    ritmo.avisar("horarios");
    ritmo.reintentar();
    vi.advanceTimersByTime(60_000);
    expect(lecturas).toEqual([]);
  });

  // El respaldo. Quien relee todo siempre (las pantallas de antes) lo cuenta desde su última lectura, sea por lo
  // que sea, y este ritmo decide por ella. Quien lee por tema lleva la edad de cada parte: aquí no se decide nada,
  // se le pasa «desde cuándo no vale lo leído» y ella relee lo que sea más viejo.
  it("quien relee todo: una lectura por aviso hace poco deja al respaldo sin nada que hacer", () => {
    const { ritmo, lecturas } = ritmoDePrueba();
    vi.advanceTimersByTime(RESPALDO_MS - 60_000);
    ritmo.avisar("asistencia");
    vi.advanceTimersByTime(60_000);
    expect(lecturas).toHaveLength(1);
    ritmo.revisarRespaldo(); // a los 5 min de montar, pero se leyó hace uno
    vi.advanceTimersByTime(ESPERA_RAFAGA_MS);
    expect(lecturas).toHaveLength(1);
  });

  it("quien relee todo: sin ninguna lectura en 5 min, el respaldo lee", () => {
    const { ritmo, lecturas } = ritmoDePrueba();
    vi.advanceTimersByTime(RESPALDO_MS);
    const alRevisar = Date.now();
    ritmo.revisarRespaldo();
    vi.advanceTimersByTime(ESPERA_RAFAGA_MS);
    expect(lecturas).toEqual([{ temas: [], desde: alRevisar }]);
  });

  it("quien lee por tema: haber leído lo de «asistencia» hace un minuto no dice nada del resto, y el respaldo pasa el plazo", () => {
    const { ritmo, lecturas } = ritmoDePrueba({ leePorTema: true });
    vi.advanceTimersByTime(RESPALDO_MS - 60_000);
    ritmo.avisar("asistencia");
    vi.advanceTimersByTime(60_000);
    expect(temasDe(lecturas)).toEqual([["asistencia"]]);
    const alRevisar = Date.now();
    ritmo.revisarRespaldo();
    vi.advanceTimersByTime(ESPERA_RAFAGA_MS);
    // «Relee lo que cumpliría 5 min antes de la próxima mirada»: lo de asistencia tiene uno y la pantalla no lo
    // repite; lo demás tiene cinco, y sí.
    expect(lecturas.at(-1)).toEqual({ temas: [], desde: alRevisar - RESPALDO_MS + REVISION_DEL_RESPALDO_MS });
  });

  it("quien lee por tema: al volver pasa «lo de hace más de 5 s», por reciente que haya sido una lectura de un tema", () => {
    const { ritmo, lecturas, mundo } = ritmoDePrueba({ leePorTema: true });
    vi.advanceTimersByTime(10_000);
    ritmo.avisar("asistencia");
    vi.advanceTimersByTime(ESPERA_RAFAGA_MS);
    expect(lecturas).toHaveLength(1); // hace nada, pero solo lo de asistencia

    mundo.visible = false;
    vi.advanceTimersByTime(2_000);
    mundo.visible = true;
    const alVolver = Date.now();
    ritmo.alVolver();
    vi.advanceTimersByTime(ESPERA_RAFAGA_MS);
    expect(lecturas.at(-1)).toEqual({ temas: [], desde: alVolver - MINIMO_AL_VOLVER_MS });
  });

  it("quien lee por tema: lo que avisó con la pestaña escondida y la vuelta salen en una sola lectura", () => {
    const { ritmo, lecturas, mundo } = ritmoDePrueba({ leePorTema: true });
    vi.advanceTimersByTime(10_000);
    mundo.visible = false;
    ritmo.avisar("horarios");
    vi.advanceTimersByTime(30_000);
    mundo.visible = true;
    const alVolver = Date.now();
    ritmo.alVolver();
    vi.advanceTimersByTime(ESPERA_RAFAGA_MS);
    expect(lecturas).toEqual([{ temas: ["horarios"], desde: alVolver - MINIMO_AL_VOLVER_MS }]);
  });

  it("el respaldo no lee con la pestaña escondida, lea como lea la pantalla", () => {
    for (const leePorTema of [false, true]) {
      const { ritmo, lecturas, mundo } = ritmoDePrueba({ leePorTema });
      mundo.visible = false;
      vi.advanceTimersByTime(RESPALDO_MS);
      ritmo.revisarRespaldo();
      vi.advanceTimersByTime(60_000);
      expect(lecturas).toEqual([]);
    }
  });

  it("quien lee por tema mira el respaldo cada minuto; las pantallas de siempre, a su ritmo de siempre", () => {
    expect(cadaCuantoRevisarElRespaldo(RESPALDO_MS, true)).toBe(REVISION_DEL_RESPALDO_MS);
    expect(cadaCuantoRevisarElRespaldo(30_000, true)).toBe(30_000);
    expect(cadaCuantoRevisarElRespaldo(RESPALDO_MS, false)).toBe(RESPALDO_MS);
  });
});

// Un cliente de mentira con lo único que el archivo usa: `channel` y `removeChannel`.
function clienteFalso() {
  const canales: {
    topic: string;
    opciones: unknown;
    alAviso?: () => void;
    alEstado?: (estado: string, error?: Error) => void;
  }[] = [];
  const quitados: string[] = [];
  const cliente = {
    channel(topic: string, opciones: unknown) {
      const c: (typeof canales)[number] = { topic, opciones };
      canales.push(c);
      const canal = {
        on(_tipo: string, _filtro: unknown, cb: () => void) {
          c.alAviso = cb;
          return canal;
        },
        subscribe(cb: (estado: string, error?: Error) => void) {
          c.alEstado = cb;
          return canal;
        },
        topic,
      };
      return canal;
    },
    removeChannel(canal: { topic: string }) {
      quitados.push(canal.topic);
      return Promise.resolve("ok");
    },
  } as unknown as ClienteTiempoReal;
  return { cliente, canales, quitados };
}

describe("escucharTema", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("pide un canal PRIVADO llamado dynamic:<tema> (la política de la 0604 solo deja escuchar los privados)", () => {
    const { cliente, canales } = clienteFalso();
    escucharTema(cliente, "asistencia", { alAviso() {}, alConectar() {} });
    expect(canales).toHaveLength(1);
    expect(canales[0].topic).toBe("dynamic:asistencia");
    expect(canales[0].opciones).toEqual({ config: { private: true } });
  });

  it("dos pantallas que escuchan el mismo tema comparten UN canal, y el aviso les llega a las dos", () => {
    const { cliente, canales } = clienteFalso();
    const a = { alAviso: vi.fn(), alConectar: vi.fn() };
    const b = { alAviso: vi.fn(), alConectar: vi.fn() };
    escucharTema(cliente, "horarios", a);
    escucharTema(cliente, "horarios", b);
    expect(canales).toHaveLength(1);
    canales[0].alAviso!();
    expect(a.alAviso).toHaveBeenCalledTimes(1);
    expect(b.alAviso).toHaveBeenCalledTimes(1);
  });

  it("al quedar escuchando —la primera vez y tras cada corte— avisa que pudo perderse algo", () => {
    const { cliente, canales } = clienteFalso();
    const e = { alAviso: vi.fn(), alConectar: vi.fn() };
    escucharTema(cliente, "personas", e);
    canales[0].alEstado!("SUBSCRIBED");
    canales[0].alEstado!("CLOSED");
    canales[0].alEstado!("SUBSCRIBED");
    expect(e.alConectar).toHaveBeenCalledTimes(2);
    expect(e.alAviso).not.toHaveBeenCalled();
  });

  it("navegar no cierra el canal: sin nadie que lo escuche, se cierra recién pasado el diferido", () => {
    const { cliente, canales, quitados } = clienteFalso();
    const dejar = escucharTema(cliente, "asistencia", { alAviso() {}, alConectar() {} });
    dejar();
    vi.advanceTimersByTime(CIERRE_DIFERIDO_MS - 1);
    escucharTema(cliente, "asistencia", { alAviso() {}, alConectar() {} }); // la pantalla siguiente
    vi.advanceTimersByTime(CIERRE_DIFERIDO_MS * 2);
    expect(canales).toHaveLength(1);
    expect(quitados).toEqual([]);
  });

  it("sí se cierra cuando de verdad nadie lo escucha", () => {
    const { cliente, quitados } = clienteFalso();
    const dejar = escucharTema(cliente, "asistencia", { alAviso() {}, alConectar() {} });
    dejar();
    vi.advanceTimersByTime(CIERRE_DIFERIDO_MS);
    expect(quitados).toEqual(["dynamic:asistencia"]);
  });

  it("si la base dice que esta sesión no puede escuchar, no lo reintenta para siempre", () => {
    const { cliente, canales, quitados } = clienteFalso();
    escucharTema(cliente, "asistencia", { alAviso() {}, alConectar() {} });
    canales[0].alEstado!("CHANNEL_ERROR", new Error("Unauthorized: You do not have permissions to read from this Channel topic"));
    expect(quitados).toEqual(["dynamic:asistencia"]);
    escucharTema(cliente, "asistencia", { alAviso() {}, alConectar() {} });
    expect(canales).toHaveLength(1);
  });

  it("un corte cualquiera no cuenta como «no puede»: lo reintenta la librería", () => {
    const { cliente, canales, quitados } = clienteFalso();
    escucharTema(cliente, "asistencia", { alAviso() {}, alConectar() {} });
    canales[0].alEstado!("CHANNEL_ERROR", new Error("socket closed"));
    canales[0].alEstado!("TIMED_OUT");
    expect(quitados).toEqual([]);
  });
});

describe("el estado del canal, para no decir «en vivo» si no lo es", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("empieza conectando, pasa a conectado, y un corte lo deja sin conexión hasta que vuelve", () => {
    const { cliente, canales } = clienteFalso();
    const estados: string[] = [];
    escucharTema(cliente, "asistencia", { alAviso() {}, alConectar() {}, alCambiarConexion: (e) => estados.push(e) });
    canales[0].alEstado!("SUBSCRIBED");
    canales[0].alEstado!("TIMED_OUT");
    canales[0].alEstado!("SUBSCRIBED");
    expect(estados).toEqual(["conectando", "conectado", "sin_conexion", "conectado"]);
  });

  it("quien llega a un canal ya abierto se entera en el acto de cómo está", () => {
    const { cliente, canales } = clienteFalso();
    escucharTema(cliente, "horarios", { alAviso() {}, alConectar() {} });
    canales[0].alEstado!("SUBSCRIBED");
    const estados: string[] = [];
    escucharTema(cliente, "horarios", { alAviso() {}, alConectar() {}, alCambiarConexion: (e) => estados.push(e) });
    expect(estados).toEqual(["conectado"]);
  });

  it("un tema que esta sesión no puede escuchar queda sin conexión, también para quien llega después", () => {
    const { cliente, canales } = clienteFalso();
    const a: string[] = [];
    escucharTema(cliente, "personas", { alAviso() {}, alConectar() {}, alCambiarConexion: (e) => a.push(e) });
    canales[0].alEstado!("CHANNEL_ERROR", new Error("Unauthorized: You do not have permissions to read from this Channel topic"));
    const b: string[] = [];
    escucharTema(cliente, "personas", { alAviso() {}, alConectar() {}, alCambiarConexion: (e) => b.push(e) });
    expect(a.at(-1)).toBe("sin_conexion");
    expect(b).toEqual(["sin_conexion"]);
  });

  it("varios temas juntos: basta uno cortado para no ser «al instante»", () => {
    expect(conexionDeTodos(["conectado", "conectado"])).toBe("conectado");
    expect(conexionDeTodos(["conectado", "conectando"])).toBe("conectando");
    expect(conexionDeTodos(["conectado", "sin_conexion"])).toBe("sin_conexion");
    expect(conexionDeTodos([])).toBe("conectando");
  });
});

// La lista de temas del navegador tiene que ser la misma que la base deja escuchar. Si no, una pantalla escucharía
// un tema que nadie puede oír —y se quedaría con el respaldo de 5 min sin que nadie lo note—, o la base avisaría a
// un tema que ninguna pantalla sabe pedir.
describe("los temas coinciden con la base", () => {
  it("TEMAS es exactamente lo que deja escuchar la última versión de fn_tiempo_real_puede_escuchar", () => {
    const dir = path.resolve(import.meta.dirname, "..", "supabase", "migrations");
    const archivo = readdirSync(dir)
      .filter((f) => /^\d{4}_.*\.sql$/.test(f))
      .sort()
      .filter((f) => /function\s+(public\.)?fn_tiempo_real_puede_escuchar\s*\(/i.test(readFileSync(path.join(dir, f), "utf8")))
      .at(-1);
    expect(archivo).toBeDefined();
    const sql = readFileSync(path.join(dir, archivo!), "utf8");
    const cuerpo = sql.slice(sql.search(/function\s+(public\.)?fn_tiempo_real_puede_escuchar\s*\(/i));
    const hasta = cuerpo.indexOf("$$;");
    const temas = [...cuerpo.slice(0, hasta).matchAll(/'dynamic:([a-z_]+)'/g)].map((m) => m[1]);
    expect([...new Set(temas)].sort()).toEqual([...TEMAS].sort());
  });
});
