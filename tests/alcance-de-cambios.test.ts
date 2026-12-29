// Lo que se lee antes de dejar fijos los cambios de una semana a varias personas (0655).
import { describe, expect, it } from "vitest";
import { diasEnPalabras, resumenDeVarias as talCual, type FilaDeVarias } from "@/lib/admin/alcance-de-cambios";
import { claveDe, conAlmuerzos, conPedidos, filasDeCambios, porGuardar, type Cambio, type Cambios } from "@/lib/admin/edicion-semana";

/** Los espacios que no se parten son para la pantalla: aquí se comparan las palabras. */
const plano = (t: string) => t.replaceAll("\u00a0", " ").replaceAll("\u2060", "");
const NOMBRES: Record<string, string> = { ana: "Ana T.", luz: "Luz Q.", eva: "Eva R.", mia: "Mía S.", sol: "Sol V." };
const MANANA = { entrada: 465, salida: 855 }, TARDE = { entrada: 840, salida: 1245 };
/** La semana del lunes 4 al domingo 10 de enero de 2027. */
const c = (personaId: string, dia: number, turno: Cambio["turno"], refrigerio?: number): Cambio => ({ personaId, fecha: `2027-01-${String(dia).padStart(2, "0")}`, turno, antes: null, refrigerio });
const f = (persona_id: string, dia: string, que: string, antes: string | null = null): FilaDeVarias => ({ persona_id, dia: `2027-${dia}`, que, antes });
const resumen = (plan: FilaDeVarias[], cambios: Cambio[], mas: Partial<Parameters<typeof talCual>[1]> = {}) => {
  const r = talCual(plan, { alcance: "fijo", desde: "2027-01-04", hasta: "2027-01-31", cambios, nombre: (id) => NOMBRES[id], ...mas });
  return { ...r, quienes: r.quienes.map((q) => `${q.nombre}: ${plano(q.texto)}`), ademas: r.ademas.map(plano) };
};

describe("los días, como se dicen", () => {
  it("tres o más seguidos son un tramo; sueltos, se nombran", () => {
    expect(diasEnPalabras([1, 2, 3, 4, 5])).toBe("de lunes a viernes");
    expect(diasEnPalabras([5, 6, 0])).toBe("de viernes a domingo");
    expect(diasEnPalabras([2, 1])).toBe("los lunes y martes");
    expect(diasEnPalabras([1, 3, 5])).toBe("los lunes, miércoles y viernes");
    expect(diasEnPalabras([0, 1, 2])).toBe("los lunes, martes y domingos"); // el domingo cierra la semana, no la abre
  });
});

describe("fijo desde una fecha", () => {
  it("una línea por persona, en orden, con lo que le queda", () => {
    const r = resumen([f("luz", "01-04", "horario"), f("ana", "01-04", "horario")],
      [c("luz", 5, TARDE, 0), c("ana", 4, MANANA), c("ana", 5, MANANA), c("ana", 6, MANANA), c("ana", 9, null)]);
    expect(r.quienes).toEqual(["Ana T.: 7:45–14:15 de lunes a miércoles; descansa los sábados", "Luz Q.: 14:00–20:45 los martes; se quita el almuerzo"]);
    expect(r).toMatchObject({ ademas: [], nada: false, descansos: 0 });
  });
  it("si el almuerzo cambia solo algunos días, dice cuáles: los otros quizá nunca lo llevaron", () =>
    expect(resumen([], [c("ana", 5, MANANA, 0), c("ana", 6, MANANA), c("ana", 7, TARDE, 60)]).quienes).toEqual([
      "Ana T.: 7:45–14:15 los martes y miércoles; 14:00–20:45 los jueves; se quita el almuerzo los martes; se agrega el almuerzo los jueves",
    ]));
  it("en Horario base los cambios son de «los lunes», no de un lunes: ninguno queda fuera de la fecha elegida", () => {
    const lunesTipo = { ...c("ana", 4, MANANA), fecha: "2001-01-01" };
    expect(resumen([], [lunesTipo], { sinFechas: true })).toMatchObject({ quienes: ["Ana T.: 7:45–14:15 los lunes"], ademas: [] });
    expect(resumen([], [lunesTipo]).ademas).toEqual(["Queda fuera de esas fechas y no cambia: Ana T. (lun 1 ene)."]);
  });
  it("lo que no se ve en esta semana: turnos ya puestos, el horario cargado para después y los descansos que se quedan", () => {
    const r = resumen([
      f("ana", "01-04", "horario"), f("ana", "02-01", "horario"), f("ana", "01-04", "libera"), f("ana", "01-11", "libera"), f("ana", "01-18", "cambia"),
      f("luz", "01-05", "libera"), f("luz", "01-12", "descanso"), f("luz", "01-19", "descanso"),
    ], [c("ana", 4, TARDE), c("luz", 5, TARDE)]);
    expect(r.ademas).toEqual([
      "Ya tenía otro turno puesto, y también cambia: Ana T. (lun 11 ene y lun 18 ene).",
      "También cambia el horario que ya estaba listo para después: Ana T. (desde el 1 feb).",
      "Se queda su descanso: Luz Q. (mar 12 ene y mar 19 ene).",
    ]);
    expect(r.descansos).toBe(2);
  });
  it("si empieza después, dice qué días de esta semana se quedan como están", () =>
    expect(resumen([], [c("ana", 4, TARDE), c("ana", 6, TARDE)], { desde: "2027-01-06" }).ademas).toEqual(["Queda fuera de esas fechas y no cambia: Ana T. (lun 4 ene)."]));
  it("con muchas fechas o muchas personas, las cuenta", () => {
    const lunes = ["01-11", "01-18", "01-25", "02-01", "02-08"];
    expect(resumen(lunes.map((d) => f("ana", d, "libera")), [c("ana", 4, TARDE)]).ademas[0]).toBe("Ya tenía otro turno puesto, y también cambia: Ana T. (lun 11 ene, lun 18 ene y 3 más).");
    const todas = Object.keys(NOMBRES);
    expect(resumen(todas.map((p) => f(p, "01-11", "descanso")), todas.map((p) => c(p, 4, TARDE))).ademas[0]).toBe("Se queda su descanso: Ana T. (lun 11 ene), Eva R. (lun 11 ene), Luz Q. (lun 11 ene) y 2 personas más.");
  });
});

describe("entre dos fechas", () => {
  const fechas = { alcance: "fechas" as const };
  it("cuenta los días y dice que después vuelve su horario base", () => {
    const r = resumen([f("ana", "01-04", "cambia"), f("ana", "01-11", "cambia"), f("ana", "01-18", "feriado")], [c("ana", 4, TARDE)], fechas);
    expect(r.ademas).toEqual(["Cambian 2 días. Después vuelve a mandar su horario base.", "Feriado sin turno, se queda así: Ana T. (lun 18 ene)."]);
  });
  it("si ningún día cambia, no hay nada que guardar; quien no tiene días en el rango no sale", () => {
    expect(resumen([f("ana", "01-04", "igual")], [c("ana", 4, TARDE)], fechas).nada).toBe(true);
    expect(resumen([f("ana", "01-04", "cambia")], [c("ana", 4, TARDE), c("luz", 9, TARDE)], { ...fechas, hasta: "2027-01-06" })).toMatchObject({
      quienes: ["Ana T.: 14:00–20:45 los lunes"], ademas: ["Cambia un día. Después vuelve a mandar su horario base.", "Queda fuera de esas fechas y no cambia: Luz Q. (sáb 9 ene)."],
    });
  });
});

describe("el almuerzo que se decide junto con el turno", () => {
  const tiene = () => TARDE, uno = conPedidos(new Map() as Cambios, [{ personaId: "ana", fecha: "d1", turno: MANANA }, { personaId: "ana", fecha: "d2", turno: null }], tiene).cambios;
  const sin = conAlmuerzos(uno, [{ personaId: "ana", fecha: "d1", minutos: 0 }, { personaId: "ana", fecha: "d2", minutos: 0 }, { personaId: "luz", fecha: "d1", minutos: 0 }]);
  it("viaja en la fila; un descanso o alguien sin cambios no lo lleva", () =>
    expect(filasDeCambios([...sin.values()])).toEqual([
      { persona_id: "ana", fecha: "d1", entrada: "07:45", salida: "14:15", refrigerio: 0 }, { persona_id: "ana", fecha: "d2", entrada: null, salida: null, refrigerio: null },
    ]));
  it("no toca lo de antes: por eso se puede deshacer", () => expect(uno.get(claveDe("ana", "d1"))?.refrigerio).toBeUndefined());
  it("con otra hora se vuelve a mirar: era de ese turno", () =>
    expect(conPedidos(sin, [{ personaId: "ana", fecha: "d1", turno: { entrada: 465, salida: 1245 } }], tiene).cambios.get(claveDe("ana", "d1"))?.refrigerio).toBeUndefined());
  it("si otra persona ya puso ese turno, el almuerzo decidido todavía se guarda", () => {
    expect(porGuardar(sin, () => MANANA).map((x) => x.fecha)).toEqual(["d1", "d2"]);
    expect(porGuardar(uno, () => MANANA).map((x) => x.fecha)).toEqual(["d2"]);
  });
});
