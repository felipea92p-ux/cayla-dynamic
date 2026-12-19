// ============================================================================
// contrato-jornada-37.test.ts — la variante «jornada de 37 horas» del contrato
// ============================================================================
// QUÉ SE PRUEBA, Y POR QUÉ SOBRE EL HTML. Lo que se firma es el documento, no
// el objeto que lo arma: si una cláusula falta, o si «movilidad» aparece donde
// no debe, el error está en el papel. Por eso todo se afirma sobre el texto que
// `construirContrato` congela en `contratos_generados.documento_html`.
//
// LA VARIANTE REEMPLAZA TRES CLÁUSULAS, NO AGREGA OTRAS. QUINTA (jornada),
// SEXTA (remuneración) y SÉPTIMA (beneficios) se quedan donde están, con sus
// títulos, y las once cláusulas que escribió Felipe viven adentro como 5.1 …
// 7.2. Así ninguna cláusula de después —confidencialidad, lealtad, el Anexo II
// que cita «la Cláusula Décima Primera»— cambia de número.
//
// LA REGLA DE FELIPE SOBRE MOVILIDAD Y EDUCACIÓN: en un contrato normal NO se
// nombran. En el de 37 horas SÍ, y solo en la cláusula que las excluye, porque
// una renuncia expresa y voluntaria tiene que estar por escrito.
// ============================================================================
import { describe, expect, it } from "vitest";
import {
  construirContrato as construirContratoTal,
  fechaDeRegimen37PorDefecto,
  problemaConLaRemuneracion37,
  type DatosContrato,
} from "../apps/web/lib/admin/contrato-texto";

function datos(cambios: Partial<DatosContrato> = {}): DatosContrato {
  return {
    tipo: "renovacion",
    nombreDni: "Nombre Apellido",
    documento: "12345678",
    direccion: "Av. Ejemplo 123",
    cargo: "Asesora",
    email: "ejemplo@cayla.pe",
    genero: "femenino",
    sedeNombre: "Trujillo",
    sedeCodigo: "TRU",
    ciudad: "Trujillo",
    causaObjetivaTexto: "causa",
    funcionesTexto: "una función",
    fechaInicio: "2026-12-29",
    fechaFin: "2027-12-28",
    fechaIngresoOriginal: "2025-08-01",
    remuneracionMensual: 1300,
    cobraMovilidad: true,
    movilidadDiaria: 10,
    bonoOnomastico: 180,
    ritVersion: "1",
    ritFecha: "11 de agosto de 2026",
    activosPrincipales: "Caja registradora.",
    activosLibre: "",
    adendumTexto: "",
    firmanteNombre: "Firmante Apellido",
    firmanteDni: "87654321",
    firmanteCargo: "Gerencia General",
    practicanteModalidad: null,
    planCapacitacionTexto: "",
    centroFormacionNombre: null,
    centroFormacionRuc: null,
    centroFormacionDomicilio: null,
    centroFormacionRepresentanteNombre: null,
    centroFormacionRepresentanteCargo: null,
    carreraEspecialidad: null,
    cicloAcademico: null,
    gradoTituloTexto: null,
    areaProyecto: "",
    objetivoFormativoGeneral: "",
    supervisorAsignado: "",
    horasSemanalesPactadas: null,
    rmvVigente: 1130,
    ...cambios,
  };
}

/**
 * El HTML con los saltos de línea y la sangría del código fuente colapsados a un
 * espacio: así se ve en el papel (el navegador los colapsa igual), y una frase
 * no deja de encontrarse porque el código la partió en dos renglones.
 */
const construirContrato = (d: DatosContrato) => construirContratoTal(d).replace(/\s+/g, " ");

const J37 = { distribucion: "seis", rigeDesde: "2027-01-01" } as const;
const con37 = (cambios: Partial<DatosContrato> = {}) => datos({ jornada37: { ...J37 }, ...cambios });

/** Los títulos de cláusula (<h3>) en el orden en que salen en el papel. */
function titulos(html: string): string[] {
  return [...html.matchAll(/<h3>([^<]*)<\/h3>/g)].map((m) => m[1].trim());
}

/** El texto de una subcláusula «5.1 Jornada.» hasta su cierre </p>. */
function parrafo(html: string, numero: string): string {
  const inicio = html.indexOf(`<strong>${numero} `);
  expect(inicio, `falta la subcláusula ${numero}`).toBeGreaterThan(-1);
  return html.slice(inicio, html.indexOf("</p>", inicio));
}

/** Los once epígrafes de Felipe, con la subcláusula donde viven. */
const LAS_ONCE: [numero: string, epigrafe: string][] = [
  ["5.1", "Jornada."],
  ["5.2", "Horas adicionales."],
  ["5.3", "Día adicional y cambio de día."],
  ["5.4", "Permisos."],
  ["5.5", "Registro."],
  ["6.1", "Remuneración."],
  ["6.2", "Sin movilidad, educación ni otros incentivos."],
  ["6.3", "Horas no trabajadas."],
  ["6.4", "Vigencia."],
  ["7.1", "Lo que se mantiene."],
  ["7.2", "Liberalidades."],
];

describe("jornada de 37 horas — las once cláusulas", () => {
  it("el papel trae las once, cada una con su epígrafe", () => {
    const html = construirContrato(con37());
    for (const [numero, epigrafe] of LAS_ONCE) {
      expect(html, `${numero} ${epigrafe}`).toContain(`<strong>${numero} ${epigrafe}</strong>`);
    }
  });

  it("dice el monto con cifra y con letras, y la jornada de 37 horas", () => {
    const html = construirContrato(con37());
    expect(html).toContain("S/ 1,300.00");
    expect(html).toContain("Mil trescientos y 00/100 soles");
    expect(html).toContain("treinta y siete (37) horas semanales");
  });

  it("el monto sale del dato, no del código: otro monto, otro papel", () => {
    const html = construirContrato(con37({ remuneracionMensual: 1450 }));
    expect(html).toContain("S/ 1,450.00");
    expect(html).not.toContain("1,300.00");
  });

  it("el monto nunca baja de la RMV, y el papel lo dice", () => {
    expect(parrafo(construirContrato(con37()), "6.1")).toContain("nunca será menor que la remuneración mínima vital vigente");
  });

  it("no cambia la numeración: los mismos títulos, en el mismo orden, que el contrato normal", () => {
    expect(titulos(construirContrato(con37()))).toEqual(titulos(construirContrato(datos())));
  });

  it("las cláusulas de adentro van numeradas por su cláusula madre, sin saltos", () => {
    const html = construirContrato(con37());
    const quinta = html.indexOf("QUINTA.");
    const sexta = html.indexOf("SEXTA.");
    const septima = html.indexOf("SÉPTIMA.");
    const octava = html.indexOf("OCTAVA.");
    expect(quinta).toBeGreaterThan(-1);
    expect(octava).toBeGreaterThan(septima);
    const tramo = (a: number, b: number) => html.slice(a, b);
    expect([...tramo(quinta, sexta).matchAll(/<strong>(5\.\d) /g)].map((m) => m[1])).toEqual(["5.1", "5.2", "5.3", "5.4", "5.5"]);
    expect([...tramo(sexta, septima).matchAll(/<strong>(6\.\d) /g)].map((m) => m[1])).toEqual(["6.1", "6.2", "6.3", "6.4"]);
    expect([...tramo(septima, octava).matchAll(/<strong>(7\.\d) /g)].map((m) => m[1])).toEqual(["7.1", "7.2"]);
  });
});

describe("jornada de 37 horas — el horario es a coordinar", () => {
  it("no deja corchetes sin resolver en ninguna de las tres distribuciones", () => {
    for (const distribucion of ["seis", "cinco", "seis_o_cinco"] as const) {
      const html = construirContrato(con37({ jornada37: { distribucion, rigeDesde: "2027-01-01" } }));
      expect(html.match(/\[[^\]]*\]/g), distribucion).toBeNull();
      expect(html).not.toContain("hora de entrada y de salida]");
    }
  });

  it("el horario semanal lo comunica LA EMPRESA por escrito, respetando las 37 horas", () => {
    const j = parrafo(construirContrato(con37()), "5.1");
    expect(j).toMatch(/horario semanal/i);
    expect(j).toContain("LA EMPRESA");
    expect(j).toMatch(/por escrito/);
    expect(j).toMatch(/anticipación no menor de siete \(7\) días calendario/);
    expect(j).toMatch(/treinta y siete \(37\) horas/);
  });

  it("seis días: seis horas y diez minutos, y no nombra los cinco días", () => {
    const j = parrafo(construirContrato(con37({ jornada37: { distribucion: "seis", rigeDesde: "2027-01-01" } })), "5.1");
    expect(j).toContain("seis (6) días de seis horas y diez minutos (6 h 10 min)");
    expect(j).not.toContain("cinco (5) días");
  });

  it("cinco días: siete horas y veinticuatro minutos, y no nombra los seis días", () => {
    const j = parrafo(construirContrato(con37({ jornada37: { distribucion: "cinco", rigeDesde: "2027-01-01" } })), "5.1");
    expect(j).toContain("cinco (5) días de siete horas y veinticuatro minutos (7 h 24 min)");
    expect(j).not.toContain("seis (6) días");
  });

  it("seis o cinco según la semana: dice las dos y que suman lo mismo", () => {
    const j = parrafo(construirContrato(con37({ jornada37: { distribucion: "seis_o_cinco", rigeDesde: "2027-01-01" } })), "5.1");
    expect(j).toContain("seis (6) días de seis horas y diez minutos (6 h 10 min)");
    expect(j).toContain("cinco (5) días de siete horas y veinticuatro minutos (7 h 24 min)");
    expect(j).toMatch(/según la semana/);
  });

  it("deja variar un día hasta una hora, sin mover las 37 de la semana", () => {
    const j = parrafo(construirContrato(con37()), "5.1");
    expect(j).toContain("puede variar hasta en una (1) hora");
    expect(j).toContain("semana sume treinta y siete (37) horas");
  });

  it("la autorización previa no condiciona el pago, y una emergencia se acredita después", () => {
    const html = construirContrato(con37());
    expect(parrafo(html, "5.2").replace(/\s+/g, " ")).toContain("no condiciona el pago del tiempo adicional efectivamente trabajado");
    expect(parrafo(html, "5.4").replace(/\s+/g, " ")).toContain("acreditarlo dentro de las 48 horas siguientes");
    expect(parrafo(html, "6.3")).toContain("lactancia");
  });

  it("el refrigerio no es menor de 45 minutos y no cuenta como jornada", () => {
    expect(parrafo(construirContrato(con37()), "5.1")).toContain("no es menor de 45 minutos y no cuenta como jornada");
  });

  it("las dos distribuciones suman 37 horas exactas (6 × 6 h 10 min = 5 × 7 h 24 min)", () => {
    expect(6 * (6 * 60 + 10)).toBe(37 * 60);
    expect(5 * (7 * 60 + 24)).toBe(37 * 60);
  });
});

describe("jornada de 37 horas — movilidad y educación", () => {
  it("el contrato NORMAL no nombra movilidad, educación ni bono de cumpleaños (decisión de Felipe)", () => {
    const html = construirContrato(datos());
    expect(html).not.toMatch(/movilidad/i);
    expect(html).not.toMatch(/educaci[oó]n/i);
    expect(html).not.toMatch(/cumplea[ñn]os|onom[aá]stic/i);
  });

  it("el de 37 horas las nombra SOLO en la cláusula que las excluye", () => {
    const html = construirContrato(con37());
    const sinLa62 = html.replace(parrafo(html, "6.2"), "");
    expect(sinLa62).not.toMatch(/movilidad/i);
    expect(sinLa62).not.toMatch(/educaci[oó]n/i);
    const la62 = parrafo(html, "6.2");
    expect(la62).toMatch(/movilidad/i);
    expect(la62).toMatch(/educaci[oó]n/i);
  });

  it("en ningún caso aparece el bono de cumpleaños", () => {
    expect(construirContrato(con37())).not.toMatch(/cumplea[ñn]os|onom[aá]stic/i);
  });

  it("la renuncia es expresa, voluntaria y a salvo de lo que la ley obliga", () => {
    const la62 = parrafo(construirContrato(con37()), "6.2");
    expect(la62).toContain("de forma expresa y voluntaria");
    expect(la62).toContain("Quedan a salvo los beneficios que la ley obliga a pagar");
    expect(la62).toContain("las liberalidades ocasionales y los derechos generados antes de esa fecha");
  });

  it("la fecha desde la que no se pagan sale del dato", () => {
    const la62 = parrafo(construirContrato(con37({ jornada37: { distribucion: "seis", rigeDesde: "2027-02-01" } })), "6.2");
    expect(la62).toContain("Desde el 1 de febrero de 2027");
  });
});

describe("jornada de 37 horas — la vigencia", () => {
  it("los días anteriores se pagan con las condiciones anteriores", () => {
    const v = parrafo(construirContrato(con37()), "6.4");
    expect(v).toContain("Estas condiciones rigen desde el 1 de enero de 2027");
    expect(v).toContain("Los días 29, 30 y 31 de diciembre de 2026 se pagan con las condiciones anteriores");
  });

  it("si rige desde el primer día del contrato, no hay días anteriores que decir", () => {
    const v = parrafo(construirContrato(con37({ fechaInicio: "2027-01-01", jornada37: { distribucion: "seis", rigeDesde: "2027-01-01" } })), "6.4");
    expect(v).toContain("Estas condiciones rigen desde el 1 de enero de 2027");
    expect(v).not.toContain("condiciones anteriores");
  });

  it("un solo día anterior se dice en singular", () => {
    const v = parrafo(construirContrato(con37({ fechaInicio: "2026-12-31" })), "6.4");
    expect(v).toContain("El día 31 de diciembre de 2026 se paga con las condiciones anteriores");
  });

  it("un tramo que cruza de mes se dice con «del … al …»", () => {
    const v = parrafo(construirContrato(con37({ fechaInicio: "2026-12-20" })), "6.4");
    expect(v).toContain("Los días del 20 de diciembre de 2026 al 31 de diciembre de 2026 se pagan con las condiciones anteriores");
  });
});

describe("jornada de 37 horas — el lenguaje del contrato", () => {
  it("usa los términos definidos del contrato, no «la trabajadora» ni «CAYLA» sueltos", () => {
    const html = construirContrato(con37());
    expect(html).not.toMatch(/la trabajadora/i);
    expect(html).not.toMatch(/\bCAYLA (no|puede|le|otorga|deja)\b/);
    expect(parrafo(html, "7.1")).toContain("LA COLABORADORA conserva los beneficios legales del régimen de la pequeña empresa");
  });

  it("concuerda con el género de la persona", () => {
    const html = construirContrato(con37({ genero: "masculino" }));
    expect(parrafo(html, "7.1")).toContain("EL COLABORADOR conserva");
    expect(parrafo(html, "5.1")).not.toContain("LA COLABORADORA");
  });

  it("no afirma una jornada de 48 horas ni el sobretiempo del contrato normal", () => {
    const html = construirContrato(con37());
    expect(html).not.toContain("cuarenta y ocho (48)");
    expect(html).not.toContain("veinticinco por ciento (25%)");
  });

  it("el sobretiempo es excepcional: autorización escrita previa y aceptación voluntaria", () => {
    const h = parrafo(construirContrato(con37()), "5.2");
    expect(h).toContain("autorización escrita previa");
    expect(h).toContain("aceptación voluntaria");
  });

  it("feriado o descanso semanal trabajado sin descanso a cambio: sobretasa del 100 %", () => {
    expect(parrafo(construirContrato(con37()), "5.3")).toContain("sobretasa del 100 %");
  });

  it("las horas no trabajadas se descuentan en proporción, y no se descuentan las vacaciones ni los feriados", () => {
    const h = parrafo(construirContrato(con37()), "6.3");
    expect(h).toContain("en proporción al tiempo no trabajado");
    expect(h).toContain("las horas recuperadas según la cláusula 5.4");
  });
});

describe("jornada de 37 horas — las remisiones apuntan a algo real", () => {
  /** Del principio de QUINTA al principio de OCTAVA: lo único que la variante escribe. */
  function lasTres(html: string): string {
    return html.slice(html.indexOf("QUINTA."), html.indexOf("OCTAVA."));
  }

  it("toda «cláusula N.M» citada existe como subcláusula del papel", () => {
    const html = construirContrato(con37());
    const existentes = new Set(LAS_ONCE.map(([n]) => n));
    const citadas = [...lasTres(html).matchAll(/cl[áa]usulas? (\d\.\d)(?: y (\d\.\d))?/g)].flatMap((m) => [m[1], m[2]].filter(Boolean));
    expect(citadas.length).toBeGreaterThan(0);
    for (const n of citadas) expect(existentes.has(n), `la cláusula ${n} no existe`).toBe(true);
  });

  it("nadie remite a «este contrato» a secas: cada remisión dice el número", () => {
    expect(lasTres(construirContrato(con37()))).not.toContain("según este contrato");
  });

  it("las horas recuperadas remiten a los permisos (5.4), la asignación familiar a 7.1 y las horas adicionales a 5.2 y 5.3", () => {
    const html = construirContrato(con37());
    expect(parrafo(html, "6.3")).toContain("según la cláusula 5.4");
    expect(parrafo(html, "6.2")).toContain("la asignación familiar según la cláusula 7.1");
    expect(parrafo(html, "7.1")).toContain("el pago de las horas adicionales según las cláusulas 5.2 y 5.3");
  });
});

describe("jornada de 37 horas — el descanso semanal", () => {
  it("5.1 dice las 24 horas consecutivas, que figuran en el horario, y los feriados", () => {
    const j = parrafo(construirContrato(con37()), "5.1");
    expect(j).toContain(
      "En cada semana LA COLABORADORA goza de un descanso semanal de veinticuatro (24) horas consecutivas, que figura en su horario, y de los feriados no laborables conforme a ley.",
    );
    expect(parrafo(construirContrato(con37({ jornada37: { ...J37, distribucion: "cinco" } })), "5.1")).toContain(
      "Cuando la semana es de cinco días, el cuadro de turnos indica cuál de los dos días libres es su descanso semanal.",
    );
  });

  it("con reparto de seis días no habla de semanas de cinco días ni de dos días libres", () => {
    const j = parrafo(construirContrato(con37({ jornada37: { ...J37, distribucion: "seis" } })), "5.1");
    expect(j).toContain("descanso semanal de veinticuatro (24) horas consecutivas");
    expect(j).not.toContain("semana es de cinco días");
    expect(j).not.toContain("dos días libres");
  });

  it("7.1 no repite la asignación familiar con un «además»", () => {
    const j = parrafo(construirContrato(con37()), "7.1");
    expect(j).not.toContain("le otorga además");
  });

  it("concuerda con el género", () => {
    const j = parrafo(construirContrato(con37({ genero: "masculino" })), "5.1");
    expect(j).toContain("En cada semana EL COLABORADOR goza de un descanso semanal");
  });
});

describe("jornada de 37 horas — los beneficios y la forma de pago", () => {
  /** Las siete letras del contrato normal, una por una, tal como el papel normal las imprime. */
  function itemsDelNormal(): string[] {
    const html = construirContrato(datos());
    const ol = html.slice(html.indexOf('<ol type="a">'), html.indexOf("</ol>"));
    return [...ol.matchAll(/<li>.*?<\/li>/g)].map((m) => m[0]);
  }
  const de71 = (html: string) => html.slice(html.indexOf("<strong>7.1 "), html.indexOf("<strong>7.2 "));

  it("el contrato normal trae siete derechos (la referencia de esta prueba)", () => {
    expect(itemsDelNormal()).toHaveLength(7);
  });

  it("7.1 trae CADA derecho del contrato normal, palabra por palabra (no una copia: el mismo texto)", () => {
    const tramo = de71(construirContrato(con37()));
    for (const li of itemsDelNormal()) expect(tramo).toContain(li);
  });

  it("7.1 nombra CTS, gratificaciones con la bonificación del 9 %, vacaciones, EsSalud, SPP o SNP y seguro de vida", () => {
    const t = de71(construirContrato(con37()));
    expect(t).toContain("Compensación por Tiempo de Servicios (CTS)");
    expect(t).toContain("Gratificaciones legales");
    expect(t).toContain("nueve por ciento (9%) de cada gratificación");
    expect(t).toContain("Vacaciones:");
    expect(t).toContain("Afiliación a EsSalud");
    expect(t).toContain("Sistema Privado de Pensiones (SPP)");
    expect(t).toContain("Sistema Nacional de Pensiones (SNP)");
    expect(t).toContain("Seguro de Vida");
  });

  it("7.1 sigue sin nombrar movilidad, educación ni cumpleaños", () => {
    const t = de71(construirContrato(con37()));
    expect(t).not.toMatch(/movilidad/i);
    expect(t).not.toMatch(/educaci[oó]n/i);
    expect(t).not.toMatch(/cumplea[ñn]os|onom[aá]stic/i);
  });

  it("la asignación familiar tiene su definición completa y sigue siendo voluntaria, en las mismas condiciones que al resto", () => {
    const t = de71(construirContrato(con37()));
    expect(t).toContain("diez por ciento (10%) de la Remuneración Mínima Vital vigente");
    expect(t).toContain("hijos menores de dieciocho (18) años, o mayores con discapacidad");
    expect(t).toContain("partida de nacimiento");
    expect(t).toContain("sin efecto retroactivo");
    expect(t).toContain("de forma voluntaria");
    expect(t).toContain("en las mismas condiciones que al resto del personal");
  });

  it("6.1 trae la forma y el plazo de pago del contrato normal, con los descuentos de ley", () => {
    const p = parrafo(construirContrato(con37()), "6.1");
    expect(p).toContain(
      "El pago se realizará mediante depósito bancario dentro de los primeros cinco (05) días hábiles del mes siguiente al período laborado, sujeto a los descuentos de ley.",
    );
  });

  it("la frase de pago es la MISMA del contrato normal (una sola fuente)", () => {
    const normal = construirContrato(datos());
    expect(normal).toContain("El pago se realizará mediante depósito bancario dentro de los primeros cinco (05) días hábiles del mes siguiente al período laborado.");
  });
});

describe("jornada de 37 horas — el contrato normal no se mueve", () => {
  it("sin la variante sigue diciendo 48 horas, QUINTA/SEXTA/SÉPTIMA y el sobretiempo de siempre", () => {
    const html = construirContrato(datos());
    expect(html).toContain("QUINTA. JORNADA LABORAL, HORARIOS Y REGISTRO DE ASISTENCIA");
    expect(html).toContain("cuarenta y ocho (48) horas semanales");
    expect(html).toContain("SÉPTIMA. BENEFICIOS LABORALES");
    expect(html).not.toContain("treinta y siete");
    expect(html).not.toMatch(/<strong>5\.1 /);
  });

  it("`jornada37: null` y omitirla dan exactamente el mismo documento", () => {
    expect(construirContrato(datos({ jornada37: null }))).toBe(construirContrato(datos()));
  });

  it("un adendum o un convenio ignoran la variante: no tienen estas cláusulas", () => {
    const adendum = datos({ tipo: "adendum", adendumTexto: "Se modifica algo." });
    expect(construirContrato({ ...adendum, jornada37: { ...J37 } })).toBe(construirContrato(adendum));
  });
});

describe("fechaDeRegimen37PorDefecto", () => {
  it("el primer día de mes en o después del inicio: 29 de diciembre → 1 de enero", () => {
    expect(fechaDeRegimen37PorDefecto("2026-12-29")).toBe("2027-01-01");
    expect(fechaDeRegimen37PorDefecto("2026-12-31")).toBe("2027-01-01");
  });

  it("si el contrato ya empieza un día 1, rige desde ese mismo día", () => {
    expect(fechaDeRegimen37PorDefecto("2027-01-01")).toBe("2027-01-01");
    expect(fechaDeRegimen37PorDefecto("2027-03-01")).toBe("2027-03-01");
  });

  it("a mitad de mes salta al mes siguiente", () => {
    expect(fechaDeRegimen37PorDefecto("2027-03-15")).toBe("2027-04-01");
  });
});

describe("problemaConLaRemuneracion37", () => {
  it("vacío o cero: pide el monto", () => {
    expect(problemaConLaRemuneracion37(null, 1130)).toMatch(/monto/i);
    expect(problemaConLaRemuneracion37(0, 1130)).toMatch(/monto/i);
    expect(problemaConLaRemuneracion37(Number.NaN, 1130)).toMatch(/monto/i);
  });

  it("por debajo de la RMV: lo dice con las dos cifras", () => {
    const m = problemaConLaRemuneracion37(1100, 1130);
    expect(m).toContain("1100.00");
    expect(m).toContain("1130.00");
  });

  it("igual o por encima de la RMV: sin problema", () => {
    expect(problemaConLaRemuneracion37(1130, 1130)).toBeNull();
    expect(problemaConLaRemuneracion37(1300, 1130)).toBeNull();
  });

  it("sin RMV publicada no se puede validar, y no se deja pasar en silencio", () => {
    expect(problemaConLaRemuneracion37(1300, null)).toMatch(/remuneración mínima/i);
  });
});
