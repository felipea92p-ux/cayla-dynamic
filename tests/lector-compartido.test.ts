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
// 5. LEER UNA PARTE NO ES LEERLO TODO (2026-12-22). `refrescar` vuelve a pedir solo
//    unas partes y las publica sobre la última completa. No rejuvenece la lectura:
//    quien acaba de guardar algo sigue recibiendo una COMPLETA posterior a su
//    guardado, nunca una parcial que casualmente salió después.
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

// ── Leer solo una parte ──────────────────────────────────────────────────────
// El valor es un objeto con dos partes, «a» y «b». Cada lectura —completa o parcial— queda pendiente hasta que la
// prueba la resuelve, y anota qué partes pidió.
type Dos = { a: string; b: string };

function lectorDeDosPartes() {
  const r = reloj();
  const lecturas: { partes: string[] | "todo"; resolver: (v: Dos) => void; rechazar: (e: unknown) => void }[] = [];
  const leer = () => new Promise<Dos>((resolver, rechazar) => { lecturas.push({ partes: "todo", resolver, rechazar }); });
  const leerPartes = (partes: ReadonlySet<"a" | "b">, anterior: Dos) =>
    new Promise<Dos>((resolver, rechazar) => {
      lecturas.push({
        partes: [...partes].sort(),
        // Quien resuelve da solo lo releído; lo demás sale de lo anterior, como hace la Bandeja.
        resolver: (v) => resolver({ ...anterior, ...Object.fromEntries([...partes].map((p) => [p, v[p]])) }),
        rechazar,
      });
    });
  return { r, lecturas, lector: crearLectorCompartido<Dos, "a" | "b">(leer, r.ahora, leerPartes) };
}

describe("refrescar: volver a leer solo una parte", () => {
  it("pide solo esa parte y deja la otra como estaba", async () => {
    const { r, lecturas, lector } = lectorDeDosPartes();
    const completa = lector.pedir();
    lecturas[0].resolver({ a: "a1", b: "b1" });
    await completa;

    r.avanzar(5_000);
    const parcial = lector.refrescar(["a"]);
    expect(lecturas).toHaveLength(2);
    expect(lecturas[1].partes).toEqual(["a"]);
    lecturas[1].resolver({ a: "a2", b: "NO SE PIDIÓ" });
    expect((await parcial).valor).toEqual({ a: "a2", b: "b1" });
    expect(lector.ultima()?.valor).toEqual({ a: "a2", b: "b1" });
  });

  it("no rejuvenece la lectura: su edad sigue siendo la de la última completa", async () => {
    const { r, lecturas, lector } = lectorDeDosPartes();
    const completa = lector.pedir(); // sale en t=1000
    lecturas[0].resolver({ a: "a1", b: "b1" });
    await completa;

    r.avanzar(90_000);
    const parcial = lector.refrescar(["a"]);
    lecturas[1].resolver({ a: "a2", b: "" });
    expect((await parcial).pedidaEn).toBe(1_000);

    // «Me sirve una de hasta un minuto»: la parcial salió hace nada, pero «b» tiene minuto y medio.
    const deUnMinuto = lector.pedir(r.ahora() - 60_000);
    expect(lecturas).toHaveLength(3);
    expect(lecturas[2].partes).toBe("todo");
    lecturas[2].resolver({ a: "a3", b: "b3" });
    expect((await deUnMinuto).valor).toEqual({ a: "a3", b: "b3" });
  });

  it("quien acaba de guardar no se conforma con una parcial en vuelo, por reciente que sea", async () => {
    const { r, lecturas, lector } = lectorDeDosPartes();
    const completa = lector.pedir();
    lecturas[0].resolver({ a: "a1", b: "b1" });
    await completa;

    r.avanzar(1_000);
    const parcial = lector.refrescar(["a"]); // en vuelo
    r.avanzar(10); // … alguien resuelve una fila de «b» …
    const trasGuardar = lector.pedir();
    expect(lecturas).toHaveLength(2); // nunca dos en vuelo

    lecturas[1].resolver({ a: "a2", b: "" });
    await parcial;
    await respiro();
    expect(lecturas).toHaveLength(3);
    expect(lecturas[2].partes).toBe("todo");
    lecturas[2].resolver({ a: "a3", b: "b3" });
    const lectura = await trasGuardar;
    expect(lectura.valor).toEqual({ a: "a3", b: "b3" });
    expect(lectura.pedidaEn).toBeGreaterThanOrEqual(2_010);
  });

  it("las partes pedidas mientras hay una en vuelo salen juntas, en UNA lectura, cuando esa termina", async () => {
    const { r, lecturas, lector } = lectorDeDosPartes();
    const completa = lector.pedir();
    r.avanzar(100);
    const x = lector.refrescar(["a"]); // llegó un aviso mientras la completa volaba
    r.avanzar(100);
    const y = lector.refrescar(["b"]);
    expect(lecturas).toHaveLength(1);

    lecturas[0].resolver({ a: "a1", b: "b1" });
    await completa;
    await respiro();
    expect(lecturas).toHaveLength(2);
    expect(lecturas[1].partes).toEqual(["a", "b"]);
    lecturas[1].resolver({ a: "a2", b: "b2" });
    expect((await x).valor).toEqual({ a: "a2", b: "b2" });
    expect(await y).toBe(await x);
  });

  it("si mientras tanto alguien pide una completa, la siguiente es completa y cubre a las partes", async () => {
    const { r, lecturas, lector } = lectorDeDosPartes();
    const primera = lector.pedir();
    r.avanzar(100);
    const parcial = lector.refrescar(["a"]);
    r.avanzar(100);
    const completa = lector.pedir();

    lecturas[0].resolver({ a: "a1", b: "b1" });
    await primera;
    await respiro();
    expect(lecturas).toHaveLength(2);
    expect(lecturas[1].partes).toBe("todo");
    lecturas[1].resolver({ a: "a2", b: "b2" });
    expect(await parcial).toBe(await completa);
    await respiro();
    expect(lecturas).toHaveLength(2); // no salió una tercera para la parte
  });

  it("sin ninguna lectura completa todavía, refrescar lee todo: no hay sobre qué publicar una parte", async () => {
    const { lecturas, lector } = lectorDeDosPartes();
    const p = lector.refrescar(["a"]);
    expect(lecturas[0].partes).toBe("todo");
    lecturas[0].resolver({ a: "a1", b: "b1" });
    expect((await p).valor).toEqual({ a: "a1", b: "b1" });
  });

  it("si la completa en vuelo falla, la parte que esperaba detrás se lee completa", async () => {
    const { r, lecturas, lector } = lectorDeDosPartes();
    const falla = lector.pedir();
    r.avanzar(10);
    const parcial = lector.refrescar(["a"]);
    lecturas[0].rechazar(new Error("sin red"));
    await expect(falla).rejects.toThrow("sin red");
    await respiro();
    expect(lecturas[1].partes).toBe("todo");
    lecturas[1].resolver({ a: "a1", b: "b1" });
    expect((await parcial).valor).toEqual({ a: "a1", b: "b1" });
  });

  it("una parcial que falla no borra lo que había ni deja el lector trabado", async () => {
    const { r, lecturas, lector } = lectorDeDosPartes();
    const completa = lector.pedir();
    lecturas[0].resolver({ a: "a1", b: "b1" });
    await completa;

    r.avanzar(10);
    const parcial = lector.refrescar(["a"]);
    lecturas[1].rechazar(new Error("sin red"));
    await expect(parcial).rejects.toThrow("sin red");
    expect(lector.ultima()?.valor).toEqual({ a: "a1", b: "b1" });

    const otra = lector.refrescar(["a"]);
    lecturas[2].resolver({ a: "a2", b: "" });
    expect((await otra).valor).toEqual({ a: "a2", b: "b1" });
  });

  it("sin partes que releer no va a la base", async () => {
    const { lecturas, lector } = lectorDeDosPartes();
    const completa = lector.pedir();
    lecturas[0].resolver({ a: "a1", b: "b1" });
    await completa;
    expect((await lector.refrescar([])).valor).toEqual({ a: "a1", b: "b1" });
    expect(lecturas).toHaveLength(1);
  });

  it("cada lectura parcial se publica a quien escucha, como las completas", async () => {
    const { lecturas, lector } = lectorDeDosPartes();
    const vistas: Dos[] = [];
    lector.escuchar((l) => vistas.push(l.valor));
    const completa = lector.pedir();
    lecturas[0].resolver({ a: "a1", b: "b1" });
    await completa;
    const parcial = lector.refrescar(["b"]);
    lecturas[1].resolver({ a: "", b: "b2" });
    await parcial;
    expect(vistas).toEqual([{ a: "a1", b: "b1" }, { a: "a1", b: "b2" }]);
  });

  it("un lector que no sabe leer por partes lee todo, como siempre", async () => {
    const c = lecturaControlada();
    const lector = crearLectorCompartido(c.leer);
    const primera = lector.pedir();
    c.resolver(0, "uno");
    await primera;
    const p = lector.refrescar([]);
    expect(c.llamadas()).toBe(2);
    c.resolver(1, "dos");
    expect((await p).valor).toBe("dos");
  });
});
