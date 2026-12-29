// La semana por persona, editada como una hoja de cálculo (ADR 0010).
import { describe, expect, it } from "vitest";
import { aTexto, avisosDeLosCambios, claveDe, conPedidos, deTexto, diasIguales, estirar, filasDeCambios, hojaDe, leerHoras, nombreDelTramo, pedidosDeEstirar, pedidosDePegar, porGuardar, rectangulo, sinPisarFeriados, turnosMasUsados, type Cambio, type Cambios, type Pedido } from "@/lib/admin/edicion-semana";
import type { Turno } from "@/lib/admin/sugerencia-turnos";

const ABR = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const mismos = (a: string, b: string) => a === b && a !== "";
const tramos = (semana: string[]) => diasIguales(semana, mismos).map((t) => [t.desde, t.hasta]);

describe("diasIguales: qué se une en un bloque", () => {
  it("une los días seguidos con lo mismo", () => expect(tramos(["T", "T", "T", "T", "", "L", "M"])).toEqual([[0, 3], [4, 4], [5, 5], [6, 6]]));
  it("un día distinto en medio parte el bloque en dos", () => expect(tramos(["T", "T", "M", "T", "T", "T", "T"])).toEqual([[0, 1], [2, 2], [3, 6]]));
  it("dos descansos seguidos no se unen: ahí no hay un turno que leer", () => expect(tramos(["", "", "T", "", "", "", ""])).toHaveLength(7));
  it("ningún día se pierde ni se repite", () => {
    for (const s of [["T"], [], ["T", "T"], ["T", "", "T", "T", "M", "M", "T"]]) {
      const dias = diasIguales(s, mismos).flatMap((t) => Array.from({ length: t.hasta - t.desde + 1 }, (_, i) => t.desde + i));
      expect(dias).toEqual(s.map((_, i) => i));
    }
  });
});

describe("nombreDelTramo", () => {
  it("dice los días como se dicen", () => {
    expect(nombreDelTramo({ desde: 0, hasta: 3 }, ABR)).toBe("lun a jue");
    expect(nombreDelTramo({ desde: 5, hasta: 6 }, ABR)).toBe("sáb y dom");
    expect(nombreDelTramo({ desde: 2, hasta: 2 }, ABR)).toBe("mié");
  });
});

const T = (entrada: string, salida: string): Turno => {
  const m = (h: string) => Number(h.split(":")[0]) * 60 + Number(h.split(":")[1]);
  return { entrada: m(entrada), salida: m(salida) };
};
const TARDE = T("14:00", "20:45"), MANANA = T("07:45", "14:15");

describe("leerHoras: lo que se escribe sobre una casilla", () => {
  it.each([
    ["14:00-20:45", TARDE], ["14-20:45", TARDE], ["1400 2045", TARDE], ["14:00 a 20:45", TARDE], ["14:00–20:45", TARDE], ["2 a 8:45", TARDE],
    ["2-8:45", TARDE], ["2p-8:45p", TARDE], ["2:00 p. m. a 8:45 p. m.", TARDE], ["2 pm - 8:45 pm", TARDE], ["14:00:", undefined],
    ["7:45-14:15", MANANA], ["745-1415", MANANA], ["7:45-2:15", MANANA], ["7:45a-2:15p", MANANA],
    ["8-4:30", T("8:00", "16:30")], ["8a-4p", T("8:00", "16:00")], ["8 a 4:30", T("8:00", "16:30")], ["8 a. m. a 4 p. m.", T("8:00", "16:00")], ["9-12", T("9:00", "12:00")], ["9-5", T("9:00", "17:00")], ["12-8", T("12:00", "20:00")], ["12p-8p", T("12:00", "20:00")],
  ])("«%s»", (texto, esperado) => expect(leerHoras(texto)).toEqual(esperado));
  it.each(["descanso", "Descanso", " d ", "libre"])("«%s» es descanso", (t) => expect(leerHoras(t)).toBeNull());
  // Con una de estas mal leída alguien quedaría con una hora de entrada que nadie quiso poner, y de ahí sale su tardanza.
  it.each(["", "14:00", "8", "hola", "14:00-25:00", "8:75-16:00", "8-16-20", "20:45-14:00", "6-23:30", "13p-20:00", "0a-8a"])("«%s» no se entiende", (t) => expect(leerHoras(t)).toBeUndefined());
});

describe("rectangulo: lo que abarca un arrastre", () => {
  const P = ["ana", "luz", "eva"], F = ["d1", "d2", "d3"];
  it("da lo mismo desde qué esquina se arrastre", () => {
    const esperado = ["ana|d2", "ana|d3", "luz|d2", "luz|d3"];
    expect(rectangulo(P, F, "ana|d2", "luz|d3")).toEqual(esperado);
    expect(rectangulo(P, F, "luz|d3", "ana|d2")).toEqual(esperado);
    expect(rectangulo(P, F, "ana|d3", "luz|d2")).toEqual(esperado);
  });
  it("si la primera ya no está a la vista, no inventa: solo la de ahora", () => expect(rectangulo(P, F, "ida|d1", "luz|d2")).toEqual(["luz|d2"]));
});

describe("turnosMasUsados", () => {
  it("los que más se repiten, en orden de hora", () => {
    expect(turnosMasUsados([TARDE, MANANA, TARDE, null, T("9:00", "18:00"), MANANA, TARDE], 2)).toEqual([MANANA, TARDE]);
    expect(turnosMasUsados([null, null])).toEqual([]);
  });
});

describe("lo que está por guardar", () => {
  const base: Record<string, Turno | null> = { "ana|d1": MANANA, "ana|d2": null };
  const tiene = (p: string, f: string) => base[claveDe(p, f)] ?? null;
  const vacio: Cambios = new Map();
  const pide = (fecha: string, turno: Turno | null): Pedido => ({ personaId: "ana", fecha, turno });

  it("anota lo que cambia y con qué estaba", () => {
    const r = conPedidos(vacio, [pide("d1", TARDE), pide("d2", TARDE)], tiene);
    expect(r.cuantos).toBe(2);
    expect(r.cambios.get("ana|d1")).toEqual({ personaId: "ana", fecha: "d1", turno: TARDE, antes: MANANA });
  });
  it("pedir lo que ya tiene no es un cambio", () => expect(conPedidos(vacio, [pide("d1", MANANA), pide("d2", null)], tiene)).toEqual({ cambios: vacio, cuantos: 0 }));
  it("volver un día a como estaba lo saca de la lista", () => {
    const uno = conPedidos(vacio, [pide("d1", TARDE)], tiene).cambios;
    const r = conPedidos(uno, [pide("d1", MANANA)], tiene);
    expect(r).toEqual({ cambios: new Map(), cuantos: 1 });
  });
  it("cambiarlo dos veces recuerda cómo estaba al principio, no lo del medio", () => {
    const uno = conPedidos(vacio, [pide("d1", TARDE)], tiene).cambios;
    expect(conPedidos(uno, [pide("d1", null)], tiene).cambios.get("ana|d1")).toMatchObject({ turno: null, antes: MANANA });
  });
  it("no toca la lista que recibió: «Deshacer» vuelve a ella", () => {
    const uno = conPedidos(vacio, [pide("d1", TARDE)], tiene).cambios;
    conPedidos(uno, [pide("d2", TARDE)], tiene);
    expect([...uno.keys()]).toEqual(["ana|d1"]);
  });
  it("si otra persona ya lo dejó así, no hay nada que guardar", () => {
    const { cambios } = conPedidos(vacio, [pide("d1", TARDE), pide("d2", TARDE)], tiene);
    expect(porGuardar(cambios, (p, f) => (f === "d1" ? TARDE : tiene(p, f))).map((c) => c.fecha)).toEqual(["d2"]);
  });
  it("las filas que se guardan: horas con cero delante, y un descanso sin horas", () => {
    expect(filasDeCambios([pide("d1", MANANA), pide("d2", null)])).toEqual([
      { persona_id: "ana", fecha: "d1", entrada: "07:45", salida: "14:15", refrigerio: null }, { persona_id: "ana", fecha: "d2", entrada: null, salida: null, refrigerio: null },
    ]);
  });
});

describe("sinPisarFeriados", () => {
  const tiene = (_: string, f: string) => (f === "fer2" ? MANANA : null), esFeriado = (f: string) => f.startsWith("fer");
  const pide = (fecha: string, turno: Turno | null = TARDE): Pedido => ({ personaId: "ana", fecha, turno });
  it("un arrastre que pasa por un feriado sin turno lo deja como está, y lo dice", () => {
    const r = sinPisarFeriados([pide("lun"), pide("fer1"), pide("fer2")], esFeriado, tiene);
    expect(r.pedidos.map((p) => p.fecha)).toEqual(["lun", "fer2"]);
    expect(r.quedan).toEqual(["fer1"]);
  });
  it("si es lo único elegido, alguien lo decidió", () => expect(sinPisarFeriados([pide("fer1")], esFeriado, tiene)).toEqual({ pedidos: [pide("fer1")], quedan: [] }));
  it("dar descanso en un feriado no necesita cuidado", () => expect(sinPisarFeriados([pide("lun", null), pide("fer1", null)], esFeriado, tiene).quedan).toEqual([]));
});

describe("avisosDeLosCambios: lo que conviene mirar antes de guardar", () => {
  const F = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"], LARGO = T("07:45", "20:45");
  const cambio = (fecha: string, turno: Turno | null, antes: Turno | null = null, personaId = "ana"): Cambio => ({ personaId, fecha, turno, antes });
  const avisos = (cambios: Cambio[], mas: Partial<Parameters<typeof avisosDeLosCambios>[0]> = {}) => avisosDeLosCambios({
    cambios, fechas: F, tiene: () => null, horas: () => 40, refrigerio: () => 0, almuerza: () => null, faltaSiNoViene: () => false, enBorrador: () => false, limite: () => null,
    nombre: (id) => ({ ana: "Ana T.", luz: "Luz Q." })[id] ?? id, dia: (f) => f, ...mas,
  });
  const mira = (...a: Parameters<typeof avisos>) => avisos(...a).map((x) => x.texto);

  it("si no hay nada que mirar, no dice nada", () => expect(mira([cambio("lun", MANANA), cambio("mar", TARDE)])).toEqual([]));
  it("pasar de 48 h; con 48 justas, no", () => {
    expect(mira([cambio("lun", LARGO)], { horas: () => 54.75 })).toEqual(["Pasa de 48 h en la semana: Ana T. (54.8 h)."]);
    expect(mira([cambio("lun", LARGO)], { horas: () => 48 })).toEqual([]);
  });
  it("menos de 12 h entre un turno y el otro; con 12 justas, no", () => {
    expect(mira([cambio("lun", LARGO), cambio("mar", LARGO), cambio("mié", LARGO)])).toEqual(["Menos de 12 h entre un turno y el otro: Ana T. (lun a mar y mar a mié)."]);
    expect(mira([cambio("lun", T("08:00", "20:00")), cambio("mar", T("08:00", "20:00"))])).toEqual([]);
  });
  it("si el cambio empieza cuando ya rige otro horario, el día de al lado es el de ese horario", () =>
    expect(mira([cambio("mar", MANANA)], { tiene: () => null, alrededor: (_, f) => (f === "lun" ? TARDE : null) })).toEqual(["Menos de 12 h entre un turno y el otro: Ana T. (lun a mar)."]));
  it("mira también el día de al lado, que no se cambió", () => expect(mira([cambio("mar", MANANA)], { tiene: (_, f) => (f === "lun" ? TARDE : null) })).toEqual(["Menos de 12 h entre un turno y el otro: Ana T. (lun a mar)."]));
  it("un descanso corto que ya estaba no es noticia de este guardado", () => expect(mira([cambio("sáb", MANANA)], { tiene: (_, f) => (f === "lun" || f === "mar" ? LARGO : null) })).toEqual([]));
  it("un turno encima de un límite aprobado lo dice con sus horas; quitarle el turno, no (0656)", () => {
    const limite = (_: string, f: string, t: Turno) => (f === "mar" && t.salida > 14 * 60 + 30 ? "no puede desde las 14:30" : null);
    expect(mira([cambio("mar", TARDE)], { limite })).toEqual(["Encima de un límite aprobado: Ana T. (mar, no puede desde las 14:30)."]);
    expect(mira([cambio("mar", MANANA), cambio("mié", TARDE)], { limite })).toEqual([]);
    expect(mira([cambio("mar", null)], { limite })).toEqual([]);
  });
  it("si alguien más cambió ese día mientras tanto, va primero", () => {
    const r = mira([cambio("lun", TARDE, MANANA)], { tiene: (_, f) => (f === "lun" ? LARGO : null), horas: () => 50 });
    expect(r[0]).toBe("Otra persona cambió mientras editabas a Ana T. (lun): si guardas, queda lo tuyo.");
    expect(r).toHaveLength(2);
  });
  it("el almuerzo que se descuenta y no toma, y el que toma y no se descuenta", () => {
    expect(mira([cambio("lun", MANANA), cambio("mar", MANANA)], { refrigerio: () => 60, almuerza: () => false })[0]).toBe("Se descuenta un almuerzo que con ese turno no suele tomar: Ana T. (lun y mar).");
    expect(mira([cambio("lun", LARGO)], { refrigerio: () => 0, almuerza: () => true })[0]).toBe("Sin almuerzo, y con ese turno sí suele almorzar: Ana T. (lun).");
    expect(mira([cambio("lun", LARGO)], { refrigerio: () => 60, almuerza: () => true })).toEqual([]);
    expect(mira([cambio("lun", MANANA)], { refrigerio: () => 60, almuerza: () => null })).toEqual([]);
  });
  it("trae a quiénes corregirles el almuerzo, y no vuelve a preguntar por lo que ya se decidió", () => {
    const dos = [cambio("lun", MANANA), cambio("mar", MANANA, null, "luz")], sobra = { refrigerio: () => 60, almuerza: () => false };
    expect(avisos(dos, sobra)[0].almuerzo).toEqual({ almuerza: false, casillas: [{ personaId: "ana", fecha: "lun" }, { personaId: "luz", fecha: "mar" }] });
    expect(avisos([{ ...dos[0], refrigerio: 60 }, dos[1]], sobra)[0].almuerzo?.casillas).toEqual([{ personaId: "luz", fecha: "mar" }]);
    expect(avisos([cambio("lun", LARGO)], { refrigerio: () => 0, almuerza: () => true })[0].almuerzo?.almuerza).toBe(true);
  });
  it("un renglón por tema, no por persona", () => {
    const r = mira([cambio("lun", LARGO), cambio("mar", LARGO), cambio("lun", LARGO, null, "luz")], { horas: (id) => (id === "ana" ? 60 : 50.5) });
    expect(r).toEqual(["Pasan de 48 h en la semana: Ana T. (60 h) y Luz Q. (50.5 h).", "Menos de 12 h entre un turno y el otro: Ana T. (lun a mar)."]);
  });
  it("un descanso no necesita almuerzo", () => expect(mira([cambio("lun", null, MANANA)], { tiene: (_, f) => (f === "lun" ? MANANA : null), refrigerio: () => 60, almuerza: () => false })).toEqual([]));
  it("un feriado con turno dice qué pasa si no viene, y junta a quienes son", () => {
    const faltaSiNoViene = (_: string, f: string) => f === "vie";
    expect(mira([cambio("vie", MANANA)], { faltaSiNoViene })).toEqual(["Con turno en feriado: Ana T. (vie). Si no viene, cuenta como falta."]);
    expect(mira([cambio("vie", MANANA, null, "luz"), cambio("vie", MANANA)], { faltaSiNoViene })).toEqual(["Con turno en feriado: Ana T. (vie) y Luz Q. (vie). Si no vienen, cuenta como falta."]);
    expect(mira([cambio("vie", null)], { faltaSiNoViene })).toEqual([]);
    // Quien cobra por honorarios no tiene faltas: de ella no se dice.
    expect(mira([cambio("vie", MANANA, null, "luz"), cambio("vie", MANANA)], { faltaSiNoViene: (id, f) => f === "vie" && id !== "luz" })).toEqual(["Con turno en feriado: Ana T. (vie). Si no viene, cuenta como falta."]);
  });
  it("si hay un borrador que la cambia, dice cuál manda", () => expect(mira([cambio("lun", MANANA)], { enBorrador: () => true })).toEqual(["El borrador guardado también cambia a Ana T.: si después se publica, manda el borrador."]));
});

describe("copiar y pegar, también con Excel", () => {
  const tabla = { personas: ["ana", "luz", "eva"], fechas: ["d1", "d2", "d3", "d4"] };
  const base: Record<string, Turno | null> = { "ana|d1": MANANA, "ana|d2": TARDE };
  const queda = (p: string, f: string) => base[claveDe(p, f)] ?? null;
  const corto = (ps: Pedido[]) => ps.map((p) => `${p.personaId}|${p.fecha} ${p.turno === null ? "-" : p.turno === MANANA ? "M" : p.turno === TARDE ? "T" : "?"}`);

  it("ida y vuelta: lo copiado se vuelve a leer igual", () => {
    const hoja = [[MANANA, null], [TARDE, T("08:00", "16:30")]];
    expect(aTexto(hoja)).toBe("7:45-14:15\tdescanso\n14:00-20:45\t8:00-16:30");
    expect(deTexto(aTexto(hoja))).toEqual(hoja);
  });
  it("lo que viene de Excel en Windows, con su renglón final y sus casillas vacías", () => expect(deTexto("14:00-20:45\t\r\n\t7:45-14:15\r\n")).toEqual([[TARDE, null], [null, MANANA]]));
  it("si algo no es una hora, no se pega nada a medias", () => {
    for (const t of ["", "  ", "Ana\t14:00-20:45", "14:00-20:45\n14:00-20:45\t14:00-20:45", "14:00"]) expect(deTexto(t)).toBeNull();
  });
  it("copia el rectángulo que contiene lo elegido", () => expect(hojaDe(tabla, new Set(["ana|d1", "luz|d2"]), queda)).toEqual([[MANANA, TARDE], [null, null]]));
  it("con una sola casilla elegida se pega entero desde ahí", () => expect(corto(pedidosDePegar(tabla, new Set(["luz|d2"]), [[MANANA, TARDE]]))).toEqual(["luz|d2 M", "luz|d3 T"]));
  it("si lo elegido es más grande, se repite hasta llenarlo", () => {
    expect(corto(pedidosDePegar(tabla, new Set(rectangulo(tabla.personas, tabla.fechas, "ana|d1", "luz|d3")), [[MANANA, TARDE]]))).toEqual(["ana|d1 M", "ana|d2 T", "ana|d3 M", "luz|d1 M", "luz|d2 T", "luz|d3 M"]);
  });
  it("lo que se sale de la tabla no se pega", () => expect(corto(pedidosDePegar(tabla, new Set(["eva|d4"]), [[MANANA, TARDE], [MANANA, TARDE]]))).toEqual(["eva|d4 M"]));
});

describe("el cuadrito: arrastrar una copia", () => {
  const tabla = { personas: ["ana", "luz", "eva"], fechas: ["d1", "d2", "d3", "d4", "d5"] };
  const base: Record<string, Turno | null> = { "ana|d2": MANANA, "ana|d3": TARDE };
  const queda = (p: string, f: string) => base[claveDe(p, f)] ?? null, dos = new Set(["ana|d2", "ana|d3"]);
  it("va en una sola dirección, la que más se alejó", () => {
    expect(estirar(tabla, dos, "luz|d5")).toEqual(["ana|d2", "ana|d3", "ana|d4", "ana|d5"]);
    expect(estirar(tabla, dos, "eva|d3")).toEqual(["ana|d2", "ana|d3", "luz|d2", "luz|d3", "eva|d2", "eva|d3"]);
    expect(estirar(tabla, dos, "ana|d1")).toEqual(["ana|d1", "ana|d2", "ana|d3"]);
  });
  it("repite el patrón hacia los dos lados", () => {
    const turnos = (hasta: string) => pedidosDeEstirar(tabla, dos, estirar(tabla, dos, hasta), queda).map((p) => (p.turno === MANANA ? "M" : p.turno === TARDE ? "T" : "-")).join("");
    expect(turnos("ana|d5")).toBe("MTMT"); // d2 a d5
    expect(turnos("ana|d1")).toBe("TMT"); // d1 a d3: hacia atrás sigue la vuelta
  });
});
