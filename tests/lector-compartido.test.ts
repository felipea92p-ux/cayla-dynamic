// ============================================================================
// lector-compartido.test.ts — Una lectura cara se hace una vez por pestaña
// ============================================================================
// Lo que se defiende acá:
//
// 1. DOS QUE PIDEN A LA VEZ COMPARTEN UNA LECTURA. El menú y la pantalla
//    Bandeja pedían cada uno las mismas ~28 consultas.
// 2. QUIEN ACABA DE GUARDAR NO RECIBE UNA LECTURA DE ANTES. Una lectura que
//    salió antes del guardado no sirve aunque llegue después: se espera a la
//    siguiente, y esa siguiente es UNA para todos los que esperan.
// 3. NUNCA HAY DOS EN VUELO, así que la última publicada es la más nueva.
// 4. UN FALLO NO DEJA EL LECTOR TRABADO.
// 5. LA EDAD ES POR PARTE (2026-12-22). `refrescar` vuelve a pedir solo unas
//    partes y deja las demás como estaban; `pedir(frescaDesde)` vuelve a pedir solo
//    las más viejas que eso. Leer una parte no rejuvenece a las otras: quien acaba
//    de guardar algo sigue recibiendo TODO leído después de su guardado.
// ============================================================================
import { describe, expect, it } from "vitest";
import { crearLectorCompartido } from "../apps/web/lib/lector-compartido";

/** Una lectura a mano: cada llamada queda pendiente hasta que la prueba la resuelve. */
function lecturaControlada() {
  const pendientes: { resolver: (v: string) => void; rechazar: (e: unknown) => void }[] = [];
  let llamadas = 0;
  const leer = () => {
    llamadas += 1;
    return new Promise<string>((resolver, rechazar) => { pendientes.push({ resolver, rechazar }); });
  };
  return {
    leer,
    llamadas: () => llamadas,
    resolver: (i: number, v: string) => pendientes[i]?.resolver(v),
    rechazar: (i: number, e: unknown) => pendientes[i]?.rechazar(e),
  };
}

/** Un reloj que solo avanza cuando la prueba lo dice. */
function reloj(inicio = 1_000) {
  let t = inicio;
  return { ahora: () => t, avanzar: (ms: number) => { t += ms; } };
}

const respiro = () => new Promise<void>((r) => setTimeout(r, 0));

describe("crearLectorCompartido", () => {
  it("dos que piden a la vez comparten una sola lectura", async () => {
    const c = lecturaControlada();
    const r = reloj();
    const lector = crearLectorCompartido(c.leer, r.ahora);

    const a = lector.pedir();
    const b = lector.pedir();
    expect(c.llamadas()).toBe(1);

    c.resolver(0, "uno");
    expect((await a).valor).toBe("uno");
    expect((await b).valor).toBe("uno");
  });

  it("entrega la guardada si salió después de lo pedido, sin ir a la base", async () => {
    const c = lecturaControlada();
    const r = reloj();
    const lector = crearLectorCompartido(c.leer, r.ahora);

    const primera = lector.pedir();
    c.resolver(0, "uno");
    await primera;

    r.avanzar(30_000);
    const reusada = await lector.pedir(r.ahora() - 60_000); // «me sirve una de hasta un minuto»
    expect(reusada.valor).toBe("uno");
    expect(c.llamadas()).toBe(1);
  });

  it("no entrega una guardada más vieja que lo pedido", async () => {
    const c = lecturaControlada();
    const r = reloj();
    const lector = crearLectorCompartido(c.leer, r.ahora);

    const primera = lector.pedir();
    c.resolver(0, "uno");
    await primera;

    r.avanzar(30_000);
    const nueva = lector.pedir(r.ahora() - 10_000); // la guardada tiene 30 s: no sirve
    expect(c.llamadas()).toBe(2);
    c.resolver(1, "dos");
    expect((await nueva).valor).toBe("dos");
  });

  it("quien acaba de guardar no recibe la lectura que salió antes de su guardado", async () => {
    const c = lecturaControlada();
    const r = reloj();
    const lector = crearLectorCompartido(c.leer, r.ahora);

    const vieja = lector.pedir(); // sale en t=1000
    r.avanzar(200); // … alguien guarda en t=1200 …
    const trasGuardar = lector.pedir(); // quiere una que haya salido en t>=1200
    expect(c.llamadas()).toBe(1); // todavía no sale la segunda: nunca dos en vuelo

    c.resolver(0, "antes del guardado");
    await vieja;
    await respiro();
    expect(c.llamadas()).toBe(2);

    c.resolver(1, "después del guardado");
    const lectura = await trasGuardar;
    expect(lectura.valor).toBe("después del guardado");
    expect(lectura.pedidaEn).toBeGreaterThanOrEqual(1_200);
  });

  it("todos los que esperan mientras hay una en vuelo comparten UNA lectura siguiente", async () => {
    const c = lecturaControlada();
    const r = reloj();
    const lector = crearLectorCompartido(c.leer, r.ahora);

    const primera = lector.pedir();
    r.avanzar(50);
    const b = lector.pedir();
    r.avanzar(50);
    const d = lector.pedir();
    r.avanzar(50);
    const e = lector.pedir();

    c.resolver(0, "uno");
    await primera;
    await respiro();
    expect(c.llamadas()).toBe(2); // una sola siguiente para los tres

    c.resolver(1, "dos");
    expect((await b).valor).toBe("dos");
    expect((await d).valor).toBe("dos");
    expect((await e).valor).toBe("dos");
    expect(c.llamadas()).toBe(2);
  });

  it("publica cada lectura a quien escucha, en el orden en que salieron", async () => {
    const c = lecturaControlada();
    const r = reloj();
    const lector = crearLectorCompartido(c.leer, r.ahora);
    const vistas: string[] = [];
    const dejar = lector.escuchar((l) => vistas.push(l.valor));

    expect(lector.ultima()).toBeNull();
    const a = lector.pedir();
    r.avanzar(10);
    const b = lector.pedir();
    c.resolver(0, "uno");
    await a;
    await respiro();
    c.resolver(1, "dos");
    await b;

    expect(vistas).toEqual(["uno", "dos"]);
    expect(lector.ultima()?.valor).toBe("dos");

    dejar();
    r.avanzar(10);
    const tercera = lector.pedir();
    c.resolver(2, "tres");
    await tercera;
    expect(vistas).toEqual(["uno", "dos"]); // dejó de escuchar
    expect(lector.ultima()?.valor).toBe("tres");
  });

  it("un fallo se le dice a quien esperaba y no deja el lector trabado", async () => {
    const c = lecturaControlada();
    const r = reloj();
    const lector = crearLectorCompartido(c.leer, r.ahora);

    const falla = lector.pedir();
    r.avanzar(10);
    const enCola = lector.pedir(); // esperaba a la que va a fallar
    c.rechazar(0, new Error("sin red"));
    await expect(falla).rejects.toThrow("sin red");

    await respiro();
    expect(c.llamadas()).toBe(2); // la siguiente salió igual
    c.resolver(1, "ya hay red");
    expect((await enCola).valor).toBe("ya hay red");
    expect(lector.ultima()?.valor).toBe("ya hay red");
  });

  it("si leer revienta antes de devolver su promesa, también es un fallo y no una excepción suelta", async () => {
    const lector = crearLectorCompartido<string>(() => { throw new Error("roto"); });
    await expect(lector.pedir()).rejects.toThrow("roto");
    await expect(lector.pedir()).rejects.toThrow("roto"); // sigue respondiendo
  });
});

// ── La edad es por parte ─────────────────────────────────────────────────────
// El valor tiene tres partes: «a», «b» y «c». Cada lectura —completa o de unas partes— queda pendiente hasta que la
// prueba la resuelve, y anota qué partes pidió.
type Tres = { a: string; b: string; c: string };
type Parte = keyof Tres;

function lectorDeTresPartes() {
  const r = reloj();
  const lecturas: { partes: string[] | "todo"; resolver: (v: Partial<Tres>) => void; rechazar: (e: unknown) => void }[] = [];
  const leer = () => new Promise<Tres>((resolver, rechazar) => {
    lecturas.push({ partes: "todo", resolver: (v) => resolver(v as Tres), rechazar });
  });
  const leerPartes = (partes: ReadonlySet<Parte>, anterior: Tres) =>
    new Promise<Tres>((resolver, rechazar) => {
      lecturas.push({
        partes: [...partes].sort(),
        // Quien resuelve da solo lo releído; lo demás sale de lo anterior, como hace la Bandeja.
        resolver: (v) => resolver({ ...anterior, ...Object.fromEntries([...partes].map((p) => [p, v[p]])) }),
        rechazar,
      });
    });
  const lector = crearLectorCompartido<Tres, Parte>(leer, r.ahora, { partes: ["a", "b", "c"], leer: leerPartes });
  /** Deja el lector con una lectura completa que salió en t=1000. */
  const yaLeido = async () => {
    const completa = lector.pedir();
    lecturas[0].resolver({ a: "a1", b: "b1", c: "c1" });
    await completa;
  };
  return { r, lecturas, lector, yaLeido };
}

describe("refrescar: volver a leer solo unas partes", () => {
  it("pide solo esas partes y deja las otras como estaban", async () => {
    const { r, lecturas, lector, yaLeido } = lectorDeTresPartes();
    await yaLeido();

    r.avanzar(5_000);
    const parcial = lector.refrescar(["a"]);
    expect(lecturas).toHaveLength(2);
    expect(lecturas[1].partes).toEqual(["a"]);
    lecturas[1].resolver({ a: "a2", b: "NO SE PIDIÓ" });
    expect((await parcial).valor).toEqual({ a: "a2", b: "b1", c: "c1" });
    expect(lector.ultima()?.valor).toEqual({ a: "a2", b: "b1", c: "c1" });
  });

  it("no rejuvenece a las demás: la edad de la lectura es la de su parte más vieja", async () => {
    const { r, lecturas, lector, yaLeido } = lectorDeTresPartes();
    await yaLeido(); // todo salió en t=1000

    r.avanzar(90_000);
    const parcial = lector.refrescar(["a"]);
    lecturas[1].resolver({ a: "a2" });
    expect((await parcial).pedidaEn).toBe(1_000);
  });

  it("quien acaba de guardar no se conforma con una lectura de partes en vuelo, por reciente que sea", async () => {
    const { r, lecturas, lector, yaLeido } = lectorDeTresPartes();
    await yaLeido();

    r.avanzar(1_000);
    const parcial = lector.refrescar(["a"]); // en vuelo
    r.avanzar(10); // … alguien resuelve una fila de «b» …
    const trasGuardar = lector.pedir();
    expect(lecturas).toHaveLength(2); // nunca dos en vuelo

    lecturas[1].resolver({ a: "a2" });
    await parcial;
    await respiro();
    expect(lecturas).toHaveLength(3);
    expect(lecturas[2].partes).toBe("todo"); // también «a»: la que voló salió antes del guardado
    lecturas[2].resolver({ a: "a3", b: "b3", c: "c3" });
    const lectura = await trasGuardar;
    expect(lectura.valor).toEqual({ a: "a3", b: "b3", c: "c3" });
    expect(lectura.pedidaEn).toBeGreaterThanOrEqual(2_010);
  });

  it("las partes pedidas mientras hay una en vuelo salen juntas, en UNA lectura, cuando esa termina", async () => {
    const { r, lecturas, lector } = lectorDeTresPartes();
    const completa = lector.pedir(); // la primera, en vuelo
    r.avanzar(100);
    const x = lector.refrescar(["a"]); // llegó un aviso mientras volaba
    r.avanzar(100);
    const y = lector.refrescar(["b"]);
    expect(lecturas).toHaveLength(1);

    lecturas[0].resolver({ a: "a1", b: "b1", c: "c1" });
    await completa;
    await respiro();
    expect(lecturas).toHaveLength(2);
    expect(lecturas[1].partes).toEqual(["a", "b"]); // «c» no: nadie la pidió más fresca
    lecturas[1].resolver({ a: "a2", b: "b2" });
    expect((await x).valor).toEqual({ a: "a2", b: "b2", c: "c1" });
    expect(await y).toBe(await x);
  });

  it("si mientras tanto alguien pide todo, la siguiente lectura es completa y cubre a las partes", async () => {
    const { r, lecturas, lector } = lectorDeTresPartes();
    const primera = lector.pedir();
    r.avanzar(100);
    const parcial = lector.refrescar(["a"]);
    r.avanzar(100);
    const todo = lector.pedir();

    lecturas[0].resolver({ a: "a1", b: "b1", c: "c1" });
    await primera;
    await respiro();
    expect(lecturas).toHaveLength(2);
    expect(lecturas[1].partes).toBe("todo");
    lecturas[1].resolver({ a: "a2", b: "b2", c: "c2" });
    expect(await parcial).toBe(await todo);
    await respiro();
    expect(lecturas).toHaveLength(2); // no salió una tercera para la parte
  });

  it("sin ninguna lectura todavía, refrescar lee todo: no hay sobre qué dejar «lo demás como estaba»", async () => {
    const { lecturas, lector } = lectorDeTresPartes();
    const p = lector.refrescar(["a"]);
    expect(lecturas[0].partes).toBe("todo");
    lecturas[0].resolver({ a: "a1", b: "b1", c: "c1" });
    expect((await p).valor).toEqual({ a: "a1", b: "b1", c: "c1" });
  });

  it("si la primera lectura falla, la parte que esperaba detrás se lee con todo lo demás", async () => {
    const { r, lecturas, lector } = lectorDeTresPartes();
    const falla = lector.pedir();
    r.avanzar(10);
    const parcial = lector.refrescar(["a"]);
    lecturas[0].rechazar(new Error("sin red"));
    await expect(falla).rejects.toThrow("sin red");
    await respiro();
    expect(lecturas[1].partes).toBe("todo");
    lecturas[1].resolver({ a: "a1", b: "b1", c: "c1" });
    expect((await parcial).valor).toEqual({ a: "a1", b: "b1", c: "c1" });
  });

  it("una lectura de partes que falla no borra lo que había, no las da por leídas y no deja el lector trabado", async () => {
    const { r, lecturas, lector, yaLeido } = lectorDeTresPartes();
    await yaLeido();

    r.avanzar(10);
    const parcial = lector.refrescar(["a"]);
    lecturas[1].rechazar(new Error("sin red"));
    await expect(parcial).rejects.toThrow("sin red");
    expect(lector.ultima()?.valor).toEqual({ a: "a1", b: "b1", c: "c1" });

    const otra = lector.refrescar(["a"]);
    expect(lecturas[2].partes).toEqual(["a"]);
    lecturas[2].resolver({ a: "a2" });
    expect((await otra).valor).toEqual({ a: "a2", b: "b1", c: "c1" });
  });

  it("sin partes que releer no va a la base", async () => {
    const { lecturas, lector, yaLeido } = lectorDeTresPartes();
    await yaLeido();
    expect((await lector.refrescar([])).valor).toEqual({ a: "a1", b: "b1", c: "c1" });
    expect(lecturas).toHaveLength(1);
  });

  it("cada lectura de partes se publica a quien escucha, como las completas", async () => {
    const { r, lecturas, lector, yaLeido } = lectorDeTresPartes();
    const vistas: Tres[] = [];
    lector.escuchar((l) => vistas.push(l.valor));
    await yaLeido();
    r.avanzar(10);
    const parcial = lector.refrescar(["b"]);
    lecturas[1].resolver({ b: "b2" });
    await parcial;
    expect(vistas).toEqual([{ a: "a1", b: "b1", c: "c1" }, { a: "a1", b: "b2", c: "c1" }]);
  });

  it("pedir todas las partes una por una es pedir todo: sale la lectura completa", async () => {
    const { r, lecturas, lector, yaLeido } = lectorDeTresPartes();
    await yaLeido();
    r.avanzar(10);
    const p = lector.refrescar(["a", "b", "c"]);
    expect(lecturas[1].partes).toBe("todo");
    lecturas[1].resolver({ a: "a2", b: "b2", c: "c2" });
    expect((await p).pedidaEn).toBe(1_010);
  });

  it("un lector que no sabe leer por partes lee todo, como siempre", async () => {
    const c = lecturaControlada();
    const r = reloj();
    const lector = crearLectorCompartido<string, string>(c.leer, r.ahora);
    const primera = lector.pedir();
    c.resolver(0, "uno");
    await primera;
    r.avanzar(10);
    const p = lector.refrescar(["lo que sea"]);
    expect(c.llamadas()).toBe(2);
    c.resolver(1, "dos");
    expect((await p).valor).toBe("dos");
  });
});

describe("pedir: solo lo que es más viejo que lo pedido", () => {
  it("«me sirve una de hasta un minuto» vuelve a leer solo las partes que tienen más", async () => {
    const { r, lecturas, lector, yaLeido } = lectorDeTresPartes();
    await yaLeido(); // todo salió en t=1000

    r.avanzar(90_000); // … llega un aviso que mueve «a» …
    const parcial = lector.refrescar(["a"]);
    lecturas[1].resolver({ a: "a2" });
    await parcial;

    r.avanzar(5_000);
    const deUnMinuto = lector.pedir(r.ahora() - 60_000);
    expect(lecturas).toHaveLength(3);
    expect(lecturas[2].partes).toEqual(["b", "c"]); // «a» tiene 5 s: no se vuelve a pedir
    lecturas[2].resolver({ b: "b3", c: "c3" });
    const l = await deUnMinuto;
    expect(l.valor).toEqual({ a: "a2", b: "b3", c: "c3" });
    expect(l.pedidaEn).toBe(91_000); // ahora la más vieja es «a»
  });

  it("si todo es bastante nuevo no va a la base, aunque cada parte se haya leído en un momento distinto", async () => {
    const { r, lecturas, lector, yaLeido } = lectorDeTresPartes();
    await yaLeido();
    r.avanzar(30_000);
    const parcial = lector.refrescar(["a"]);
    lecturas[1].resolver({ a: "a2" });
    await parcial;

    r.avanzar(20_000); // «a» tiene 20 s; «b» y «c», 50 s
    await lector.pedir(r.ahora() - 60_000);
    expect(lecturas).toHaveLength(2);
  });

  it("se suma a la lectura de partes que está en vuelo si con ella ya queda servido", async () => {
    const { r, lecturas, lector, yaLeido } = lectorDeTresPartes();
    await yaLeido();
    r.avanzar(70_000);
    const parcial = lector.pedir(r.ahora() - 60_000); // las tres tienen 70 s → completa, en vuelo
    r.avanzar(1_000);
    const otra = lector.pedir(r.ahora() - 60_000); // la que vuela salió hace 1 s: sirve
    expect(lecturas).toHaveLength(2);
    lecturas[1].resolver({ a: "a2", b: "b2", c: "c2" });
    expect(await otra).toBe(await parcial);
  });

  it("refrescar unas partes y, de paso, lo que tenga más de cierta edad: una sola lectura con las dos cosas", async () => {
    const { r, lecturas, lector, yaLeido } = lectorDeTresPartes();
    await yaLeido(); // todo en t=1000
    r.avanzar(200_000);
    const b = lector.refrescar(["b"]);
    lecturas[1].resolver({ b: "b2" });
    await b; // «b» en t=201000

    r.avanzar(200_000); // «a» y «c» tienen 400 s; «b», 200 s
    const p = lector.refrescar(["a"], r.ahora() - 300_000); // «a» ya, y lo que tenga más de 5 min
    expect(lecturas[2].partes).toEqual(["a", "c"]);
    lecturas[2].resolver({ a: "a3", c: "c3" });
    expect((await p).valor).toEqual({ a: "a3", b: "b2", c: "c3" });
  });

  it("lo que espera en la cola se decide al salir: no vuelve a pedir lo que la lectura en vuelo ya dejó al día", async () => {
    const { r, lecturas, lector, yaLeido } = lectorDeTresPartes();
    await yaLeido(); // todo en t=1000
    r.avanzar(400_000);
    const aviso = lector.refrescar(["a"]); // sale en t=401000, en vuelo
    r.avanzar(100);
    const respaldo = lector.pedir(r.ahora() - 300_000); // quiere todo con menos de 5 min: faltan «b» y «c»; «a» está en camino
    expect(lecturas).toHaveLength(2);

    lecturas[1].resolver({ a: "a2" });
    await aviso;
    await respiro();
    expect(lecturas).toHaveLength(3);
    expect(lecturas[2].partes).toEqual(["b", "c"]);
    lecturas[2].resolver({ b: "b3", c: "c3" });
    expect((await respaldo).valor).toEqual({ a: "a2", b: "b3", c: "c3" });
  });
});
