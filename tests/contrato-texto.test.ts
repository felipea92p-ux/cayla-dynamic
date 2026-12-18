// ============================================================================
// contrato-texto.test.ts — el monto en letras del contrato, y la numeración
// ============================================================================
// EL MONTO EN LETRAS NO ES DECORACIÓN. En un contrato de trabajo, si la cifra
// en números y la cifra en letras discrepan, manda la de letras. Y estaba mal
// justo en el rango donde caen los sueldos de CAYLA: S/ 1,125.00 salía como
// «Mil ciento veinte y cinco» en vez de «Mil ciento veinticinco».
//
// El 21 al 29 se escriben en UNA palabra. Es la clase de error que nadie ve al
// revisar un PDF por encima —se lee casi bien— y que queda firmado.
//
// La segunda mitad fija la numeración del Anexo I: se numera para poder
// citarlo («la función 14 del Anexo I») el día que haya que sustentar un
// incumplimiento, y las secciones no pueden reiniciar la cuenta.
// ============================================================================
import { describe, expect, it } from "vitest";
import {
  construirContrato,
  finDelPeriodoDePrueba,
  movilidadEnResumen,
  numeroALetras,
  sinNumeroEscrito,
  tipoQueCorresponde,
  type DatosContrato,
} from "../apps/web/lib/admin/contrato-texto";

describe("numeroALetras", () => {
  it("escribe el 21–29 en una sola palabra", () => {
    // El caso que motivó la prueba: un sueldo real.
    expect(numeroALetras(1125)).toBe("Mil ciento veinticinco y 00/100");
    expect(numeroALetras(1122)).toBe("Mil ciento veintidós y 00/100");
    expect(numeroALetras(1129)).toBe("Mil ciento veintinueve y 00/100");
    expect(numeroALetras(21)).toBe("Veintiuno y 00/100");
  });

  it("apocopa el uno delante de «mil»", () => {
    expect(numeroALetras(21000)).toBe("Veintiún mil y 00/100");
    expect(numeroALetras(31500)).toBe("Treinta y un mil quinientos y 00/100");
    // Pero NO cuando el uno es la última palabra del número.
    expect(numeroALetras(1001)).toBe("Mil uno y 00/100");
  });

  it("mantiene lo que ya funcionaba", () => {
    expect(numeroALetras(1130)).toBe("Mil ciento treinta y 00/100");
    expect(numeroALetras(1360)).toBe("Mil trescientos sesenta y 00/100");
    expect(numeroALetras(100)).toBe("Cien y 00/100");
    expect(numeroALetras(1000)).toBe("Mil y 00/100");
    expect(numeroALetras(1450.5)).toBe("Mil cuatrocientos cincuenta y 50/100");
  });
});

/** Los datos mínimos de un contrato, para que cada prueba cambie solo lo suyo. */
function datos(cambios: Partial<DatosContrato> = {}): DatosContrato {
  return {
    tipo: "nuevo",
    nombreDni: "Nombre Apellido",
    documento: "12345678",
    direccion: null,
    cargo: "Asesora",
    email: null,
    genero: null,
    sedeNombre: "Trujillo",
    sedeCodigo: "TRU",
    ciudad: "Trujillo",
    causaObjetivaTexto: "causa",
    funcionesTexto: "una función",
    fechaInicio: "2026-08-01",
    fechaFin: "2026-12-31",
    fechaIngresoOriginal: "2025-08-01",
    remuneracionMensual: 1130,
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
    centroFormacionRepresentante: null,
    carreraEspecialidad: null,
    cicloAcademico: null,
    gradoTituloTexto: null,
    areaProyecto: "",
    objetivoFormativoGeneral: "",
    supervisorAsignado: "",
    hitoMes3: "",
    hitoMes6: "",
    horasSemanalesPactadas: null,
    rmvVigente: null,
    ...cambios,
  };
}

describe("construirContrato", () => {
  it("numera las funciones y no reinicia la cuenta en cada sección", () => {
    const html = construirContrato(
      datos({ funcionesTexto: "PRIMERA PARTE:\nfunción A\nfunción B\nSEGUNDA PARTE:\nfunción C" }),
    );
    // La segunda sección arranca en 3, no vuelve a 1: si reiniciara, habría dos
    // «función 1» y citar una sería ambiguo.
    expect(html).toContain('<ol start="1">');
    expect(html).toContain('<ol start="3">');
  });

  it("firma el contrato Y cada uno de los cuatro anexos", () => {
    const html = construirContrato(datos());
    // Un anexo que se separa de su contrato sin firma no es atribuible a nadie.
    expect(html.match(/class="firmas"/g)).toHaveLength(5);
    expect(html.match(/<section class="anexo">/g)).toHaveLength(4);
  });

  it("deja el hueco de la firma como marcador, nunca como imagen", () => {
    const html = construirContrato(datos());
    // La 0272 congela el borrador SIN firmar: una imagen dentro del texto
    // congelado haría que un borrador pareciera un documento ya firmado.
    expect(html).toContain("<!--FIRMA_EMPRESA-->");
    expect(html).not.toContain("<img");
  });

  it("dice que falta la ciudad en vez de inventarla", () => {
    const html = construirContrato(datos({ ciudad: null }));
    expect(html).toContain("FALTA LA CIUDAD");
    expect(html).not.toContain("En la ciudad de ,");
  });

  it("incorpora el Anexo IV al contrato desde una cláusula", () => {
    // Sin esta incorporación, el anexo que sostiene el reclamo de devolución de
    // los equipos no forma parte de lo pactado.
    // Se compara con los espacios colapsados: el HTML parte la frase en dos
    // líneas y el texto impreso no.
    const texto = construirContrato(datos()).replace(/\s+/g, " ");
    expect(texto).toContain(
      "se detallan en el ANEXO IV — Constancia de Recepción y Responsabilidad de Activos, el cual forma parte integrante del presente contrato",
    );
  });

  // El Anexo III fija el correo de LA COLABORADORA como domicilio válido
  // para notificaciones — incluida la entrega del RIT. Sin esta prueba, un
  // cambio accidental en `d.email` podía imprimir "[completar]" en un
  // contrato real sin que ninguna prueba lo cazara (docs/hallazgos-abiertos.md).
  it("el Anexo III lleva el correo de la colaboradora, y dice [completar] si falta", () => {
    const conCorreo = construirContrato(datos({ email: "colaboradora@ejemplo.com" }));
    expect(conCorreo).toContain("DOMICILIO ELECTRÓNICO Y COMUNICACIONES");
    expect(conCorreo).toContain("El domicilio electrónico de LA COLABORADORA es colaboradora@ejemplo.com.");
    expect(conCorreo).toContain("LA EMPRESA: info@cayla.pe · LA COLABORADORA: colaboradora@ejemplo.com</p>");

    const sinCorreo = construirContrato(datos({ email: null }));
    expect(sinCorreo).not.toContain("El domicilio electrónico de LA COLABORADORA es");
    expect(sinCorreo).toContain("LA EMPRESA: info@cayla.pe · LA COLABORADORA: [completar]</p>");
  });

  it("el adendum no repite el contrato ni sus anexos", () => {
    const html = construirContrato(datos({ tipo: "adendum", adendumTexto: "Se modifica la Cláusula Sexta." }));
    expect(html).toContain("ADENDUM AL CONTRATO DE TRABAJO");
    expect(html).toContain("Se modifica la Cláusula Sexta.");
    // Dos documentos que dicen ser el mismo vínculo con plazos distintos se
    // contradicen: el adendum no lleva ni período de prueba ni anexos.
    expect(html).not.toContain("PERÍODO DE PRUEBA");
    expect(html).not.toContain("ANEXO I");
  });

  it("escapa el texto que viene de datos de la persona", () => {
    const html = construirContrato(datos({ cargo: 'Asesora <script>alert("x")</script>' }));
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

// ── El género en el contrato de trabajo ────────────────────────────────────
// Hasta la 0369 el sistema no guardaba el género, y el contrato de trabajo
// decía siempre «LA COLABORADORA»: a un hombre le salía impreso, firmado y
// registrado ante la Autoridad de Trabajo con el género equivocado. El
// convenio de prácticas ya lo resolvía (PR #233); esto es el espejo para el
// contrato de planilla y el adendum, con la misma convención: `null` (dato no
// cargado) mantiene el femenino por ser el uso previo del documento, no una
// suposición de género.
describe("el género en el contrato de trabajo", () => {
  it("con género masculino dice EL COLABORADOR en todo el contrato, y nunca LA COLABORADORA", () => {
    const texto = construirContrato(datos({ genero: "masculino" }));
    // Muchas veces, no una: cuerpo, firma y cada anexo. La etiqueta tiene que
    // llegar a los bloques que se firman por separado, no solo al primer párrafo.
    expect(texto.match(/EL COLABORADOR/g)!.length).toBeGreaterThan(10);
    expect(texto).not.toContain("LA COLABORADORA");
  });

  it("con género masculino concuerdan también los participios que describen a la persona", () => {
    const texto = construirContrato(datos({ genero: "masculino" })).replace(/\s+/g, " ");
    expect(texto).toContain("Nombre Apellido, identificado con D.N.I. N.° 12345678");
    expect(texto).toContain("EL COLABORADOR es contratado para desempeñar");
    expect(texto).toContain("EL COLABORADOR está obligado a participar");
    // La empresa sigue en femenino: el género es de la persona, no del documento.
    expect(texto).toContain(", identificada con R.U.C.");
  });

  it("el indefinido y el adendum también cambian — tienen cláusulas propias que nombran a la persona", () => {
    const indefinido = construirContrato(datos({ tipo: "indefinido", genero: "masculino" })).replace(/\s+/g, " ");
    expect(indefinido).toContain("renuncia voluntaria de EL COLABORADOR");
    expect(indefinido).not.toContain("LA COLABORADORA");

    const adendum = construirContrato(
      datos({ tipo: "adendum", adendumTexto: "Se modifica la Cláusula Sexta.", genero: "masculino" }),
    ).replace(/\s+/g, " ");
    expect(adendum).toContain("Nombre Apellido, identificado con D.N.I. N.° 12345678");
    expect(adendum).toContain("se denominará EL COLABORADOR");
    expect(adendum).not.toContain("LA COLABORADORA");
  });

  it("femenino, o sin el dato cargado, sigue diciendo LA COLABORADORA — nunca EL COLABORADOR", () => {
    for (const genero of ["femenino", null] as const) {
      const texto = construirContrato(datos({ genero })).replace(/\s+/g, " ");
      expect(texto).toContain("LA COLABORADORA");
      expect(texto).toContain("Nombre Apellido, identificada con D.N.I. N.° 12345678");
      expect(texto).toContain("LA COLABORADORA es contratada para desempeñar");
      expect(texto).not.toContain("EL COLABORADOR");
    }
  });
});

// ── El convenio de prácticas (0333) no es un contrato de trabajo ───────────
// La mitad de las cláusulas del contrato de planilla son directamente falsas
// para una practicante (0322: no es relación laboral, no tiene causa
// objetiva, no tiene período de prueba, no se le mide disciplina). Esta
// prueba cuida las dos mitades: que el convenio diga lo que le corresponde, y
// que NO herede por accidente el lenguaje del contrato de trabajo.
describe("documentoConvenio", () => {
  function datosConvenio(cambios: Partial<DatosContrato> = {}): DatosContrato {
    return datos({
      tipo: "convenio_practicas",
      practicanteModalidad: "preprofesional",
      planCapacitacionTexto: "Apoyo en el área de sistemas.",
      ...cambios,
    });
  }

  it("dice modalidad formativa y subvención, nunca contrato de trabajo ni remuneración", () => {
    const html = datosConvenio();
    const texto = construirContrato(html);
    expect(texto).toContain("CONVENIO DE MODALIDAD FORMATIVA");
    expect(texto).toContain("Ley N.° 28518");
    expect(texto).toContain("LA PRACTICANTE");
    expect(texto).toContain("subvención económica");
    expect(texto).not.toContain("CONTRATO DE TRABAJO");
    expect(texto).not.toContain("LA COLABORADORA");
    expect(texto).not.toContain("D.Leg. 728");
  });

  it("no lleva causa objetiva, período de prueba ni régimen disciplinario del contrato de planilla", () => {
    const texto = construirContrato(datosConvenio());
    expect(texto).not.toContain("CAUSA OBJETIVA");
    expect(texto).not.toContain("PERÍODO DE PRUEBA");
    expect(texto).not.toContain("RÉGIMEN DISCIPLINARIO");
    expect(texto).not.toContain("FALTAS GRAVES");
    // La causa objetiva de relleno del formulario (fixture `datos()`, texto
    // literal "causa") no debe colarse ni por accidente: el convenio no lee
    // `causaObjetivaTexto` en absoluto.
    expect(texto).not.toContain(">causa<");
  });

  // 0504: CAYLA asegura a sus practicantes con un seguro privado FOLA, no con
  // EsSalud. El papel que se firma tiene que decir lo mismo que la póliza.
  it("la cláusula de seguro dice seguro privado y no promete afiliación a EsSalud", () => {
    const texto = construirContrato(datosConvenio());
    expect(texto).toContain("seguro privado");
    expect(texto).toContain("artículo 42.8");
    expect(texto).toContain("catorce (14)");
    expect(texto).toContain("treinta (30)");
    expect(texto).not.toContain("mediante su afiliación a EsSalud");
    expect(texto).not.toContain("artículo 43");
  });

  it("la jornada depende de la modalidad, nunca 48h fijas como en un contrato", () => {
    const preprofesional = construirContrato(datosConvenio({ practicanteModalidad: "preprofesional" }));
    const profesional = construirContrato(datosConvenio({ practicanteModalidad: "profesional" }));
    expect(preprofesional).toContain("treinta (30) horas semanales");
    expect(profesional).toContain("cuarenta y ocho (48) horas semanales");
  });

  it("sin modalidad asignada, avisa en el propio documento en vez de inventar una jornada", () => {
    const texto = construirContrato(datosConvenio({ practicanteModalidad: null }));
    expect(texto).toContain("FALTA ASIGNAR LA MODALIDAD");
  });

  // Auditoría 2026-09-14 (hallazgo #1): el artículo 45 de la Ley 28518 compara
  // contra el tope de CADA modalidad (30h para preprofesional), no contra 48h
  // a secas. Quien cumple las 30h de su modalidad ya está en su jornada
  // máxima y le corresponde una RMV completa — sin prorratear.
  it("preprofesional a las 30h completas: RMV completa, sin prorratear", () => {
    const texto = construirContrato(
      datosConvenio({ horasSemanalesPactadas: 30, rmvVigente: 1130 }),
    );
    // Desde la 0576 la subvención se paga por hora: la cláusula dice la base y que se paga en
    // proporción a las horas realizadas, y no anuncia una equivalencia para quien cumple las 30 h.
    expect(texto).toContain("por una jornada de treinta (30)");
    expect(texto).toContain("en proporción a las horas efectivamente realizadas");
    expect(texto).not.toContain("aproximadamente");
    // "proporcional" a secas no sirve de negativo: la cláusula de DURACIÓN de
    // un preprofesional ya dice "por un periodo proporcional a la duración de
    // la formación", sin relación con la subvención. Lo que hay que negar es
    // el prorrateo DE LA SUBVENCIÓN específicamente.
    expect(texto).not.toContain("monto proporcional");
  });

  it("preprofesional con menos de 30h: prorratea la RMV y lo dice en soles", () => {
    // 20 de 30 horas → 2/3 de la RMV de 1,130: S/ 753.33.
    const texto = construirContrato(
      datosConvenio({ horasSemanalesPactadas: 20, rmvVigente: 1130 }),
    );
    expect(texto).toContain("jornada pactada de 20 horas semanales");
    expect(texto).toContain("S/ 753.33");
    expect(texto).toContain("en proporción a las horas efectivamente realizadas");
    expect(texto).toContain("es de 20 horas semanales");
  });

  it("profesional nunca prorratea, aunque llegara horasSemanalesPactadas", () => {
    const texto = construirContrato(
      datosConvenio({ practicanteModalidad: "profesional", horasSemanalesPactadas: 20, rmvVigente: 1130 }),
    );
    // 0576: el egresado se paga por hora sobre 45 h, con tope de 48 h por semana; sus horas
    // pactadas no le cambian nada, así que el texto no anuncia ninguna equivalencia.
    expect(texto).toContain("por una jornada de cuarenta y cinco (45)");
    expect(texto).not.toContain("aproximadamente");
    expect(texto).not.toContain("monto proporcional");
    expect(texto).toContain("cuarenta y ocho (48) horas semanales");
  });

  it("firma como LA PRACTICANTE en el cuerpo y en cada anexo — nunca LA COLABORADORA", () => {
    const texto = construirContrato(datosConvenio());
    expect(texto.match(/LA PRACTICANTE/g)!.length).toBeGreaterThan(3);
    expect(texto).not.toContain("LA COLABORADORA");
  });

  it("firma como EL PRACTICANTE cuando el género es masculino, nunca LA PRACTICANTE", () => {
    const texto = construirContrato(datosConvenio({ genero: "masculino" }));
    expect(texto).toContain("EL PRACTICANTE");
    expect(texto).not.toContain("LA PRACTICANTE");
  });

  // Con los espacios colapsados, como lo imprime el navegador: la prueba de
  // arriba no veía un «LA PRACTICANTE» partido en dos líneas del molde, y
  // «trabajadora» se quedó fijo cuando el resto del convenio ya concordaba.
  it("con género masculino no queda ningún femenino suelto en el convenio", () => {
    const texto = construirContrato(datosConvenio({ genero: "masculino" })).replace(/\s+/g, " ");
    expect(texto).toContain("no tiene la condición de trabajador, no mantiene relación laboral");
    expect(texto).not.toContain("trabajadora");
    expect(texto).not.toContain("LA PRACTICANTE");
  });

  it("el Anexo I es el plan específico de aprendizaje, no las funciones del cargo", () => {
    const texto = construirContrato(datosConvenio({ planCapacitacionTexto: "Apoyo específico en X." }));
    expect(texto).toContain("ANEXO I — PLAN ESPECÍFICO DE APRENDIZAJE");
    expect(texto).toContain("Apoyo específico en X.");
    expect(texto).not.toContain("ANEXO I — FUNCIONES DEL CARGO");
  });

  // El objetivo formativo general se escribe en un cuadro de varias líneas
  // (era un renglón y un párrafo entero no se veía). Un Enter ahí tiene que
  // llegar al papel como salto de línea, no colapsar a un espacio dentro
  // del <p>; y vacío sigue diciendo «[completar]», como antes.
  it("el objetivo formativo general conserva sus saltos de línea en el Anexo I", () => {
    const texto = construirContrato(
      datosConvenio({
        objetivoFormativoGeneral: "Al finalizar, desarrolla módulos completos del ERP.\n  Y documenta cada uno.  \n\n",
      }),
    );
    expect(texto).toContain(
      "<strong>Objetivo formativo general:</strong> Al finalizar, desarrolla módulos completos del ERP.<br/>Y documenta cada uno.</p>",
    );
    const vacio = construirContrato(datosConvenio({ objetivoFormativoGeneral: "  \n " }));
    expect(vacio).toContain("<strong>Objetivo formativo general:</strong> [completar]</p>");
  });

  // ── 0348: preprofesional es TRIPARTITO, profesional es BIPARTITO ──────────
  // El modelo de referencia de DO (`CAYLA_CORP_CONT_202609_ConvenioPracticas.
  // docx`) trae la diferencia de fondo que la versión anterior no modelaba:
  // el centro de formación FIRMA en el preprofesional (art. 12 y ss., Ley
  // 28518) y solo REFERENCIA al egresado en el profesional, sin firmar.
  it("el preprofesional es tripartito: firma también el centro de formación", () => {
    const texto = construirContrato(
      datosConvenio({
        practicanteModalidad: "preprofesional",
        centroFormacionNombre: "Universidad de Ejemplo",
        centroFormacionRuc: "20999999999",
      }),
    );
    expect(texto).toContain("EL CENTRO DE FORMACIÓN PROFESIONAL");
    expect(texto).toContain("Universidad de Ejemplo");
    expect(texto).toContain("se suscribe por triplicado");
    expect(texto.match(/class="firmas"/g)!.length).toBeGreaterThanOrEqual(1);
  });

  it("el profesional es bipartito: no lleva al centro de formación como firmante", () => {
    const texto = construirContrato(datosConvenio({ practicanteModalidad: "profesional" }));
    expect(texto).not.toContain("EL CENTRO DE FORMACIÓN PROFESIONAL");
    expect(texto).toContain("se suscribe por duplicado");
  });

  it("las cláusulas se numeran corridas y sin huecos en los dos casos", () => {
    // El preprofesional suma una cláusula (OBLIGACIONES DEL CENTRO DE
    // FORMACIÓN) que el profesional no lleva — por eso termina una posición
    // más adelante en el arreglo de ordinales.
    const preprofesional = construirContrato(datosConvenio({ practicanteModalidad: "preprofesional" }));
    const profesional = construirContrato(datosConvenio({ practicanteModalidad: "profesional" }));
    expect(preprofesional).toContain("NOVENA. OBLIGACIONES DEL CENTRO DE FORMACIÓN PROFESIONAL");
    expect(preprofesional).toContain("DÉCIMA NOVENA. EXTINCIÓN");
    expect(profesional).not.toContain("OBLIGACIONES DEL CENTRO DE FORMACIÓN");
    expect(profesional).toContain("DÉCIMA OCTAVA. EXTINCIÓN");
  });

  // El convenio no es un contrato de trabajo, pero sí necesita un domicilio
  // electrónico válido para notificarle a LA PRACTICANTE — el mismo correo
  // que ya vive en su ficha (Equipo), no uno nuevo que haya que inventar.
  it("autoriza el domicilio electrónico con el correo de la practicante, y avisa si falta", () => {
    const conCorreo = construirContrato(datosConvenio({ email: "practicante@ejemplo.com" }));
    expect(conCorreo).toContain("DOMICILIO ELECTRÓNICO Y COMUNICACIONES");
    expect(conCorreo).toContain("El domicilio electrónico de LA PRACTICANTE es practicante@ejemplo.com.");
    expect(conCorreo).toContain("ANEXO III — DOMICILIO ELECTRÓNICO Y COMUNICACIONES");
    expect(conCorreo).toContain("LA EMPRESA: info@cayla.pe · LA PRACTICANTE: practicante@ejemplo.com</p>");

    const sinCorreo = construirContrato(datosConvenio({ email: null }));
    expect(sinCorreo).toContain("DOMICILIO ELECTRÓNICO Y COMUNICACIONES");
    expect(sinCorreo).not.toContain("El domicilio electrónico de LA PRACTICANTE es");
    expect(sinCorreo).toContain("LA EMPRESA: info@cayla.pe · LA PRACTICANTE: [completar]</p>");
  });
});

// ── «Nuevo» o «renovación»: lo decide el vínculo, no este sistema ──────────
// El 2026-08-24 Felipe avisó de algo que la pantalla afirmaba y era falso:
// «todo mi personal tiene contrato, solo que aún no se ha escaneado». El
// tablero decía «sin contrato» de veinte personas porque el generador no tenía
// una fila suya —se estrenó en agosto de 2026—, y de esa misma confusión salía
// el tipo del contrato a generar.
//
// El daño no era la palabra: un contrato «nuevo» imprime un período de prueba
// de tres meses en el que cualquiera de las partes puede resolverlo sin causa y
// sin indemnización. Las veinte renovaciones de fin de año habrían salido
// quitándole por escrito, a gente con años de servicio, la estabilidad que el
// artículo 79 del TUO del D. Leg. 728 ya le reconoce.
describe("tipoQueCorresponde", () => {
  it("quien ya ingresó recibe una RENOVACIÓN, aunque no tenga contrato en el sistema", () => {
    expect(tipoQueCorresponde("2024-03-01", "2026-08-24")).toBe("renovacion");
  });

  it("solo es NUEVO cuando el vínculo todavía no empezó", () => {
    expect(tipoQueCorresponde("2026-09-01", "2026-08-24")).toBe("nuevo");
  });

  it("quien ingresa hoy mismo ya tiene vínculo: renovación no, pero nuevo sí", () => {
    expect(tipoQueCorresponde("2026-08-24", "2026-08-24")).toBe("renovacion");
  });

  it("sin fecha de ingreso elige la opción que NO le quita un derecho a nadie", () => {
    expect(tipoQueCorresponde(null, "2026-08-24")).toBe("renovacion");
    expect(tipoQueCorresponde(undefined, "2026-08-24")).toBe("renovacion");
  });

  it("y un contrato de renovación NO abre un período de prueba nuevo", () => {
    // Un contrato nuevo de verdad: empieza el día en que la persona ingresa.
    const conPrueba = construirContrato(datos({ tipo: "nuevo", fechaIngresoOriginal: "2026-08-01", fechaInicio: "2026-08-01" }));
    const sinPrueba = construirContrato(datos({ tipo: "renovacion" }));
    expect(conPrueba).toContain("sin expresión de causa");
    expect(sinPrueba).not.toContain("sin expresión de causa");
    expect(sinPrueba).toContain("No aplica un nuevo período de prueba");
  });
});

// ── El período de prueba se afirma solo cuando de verdad corrió ────────────
// La auditoría del 2026-08-24 (229 agentes) encontró que `tipoQueCorresponde`
// devuelve «renovacion» para CUALQUIER fecha de ingreso pasada — también la de
// quien entró hace tres semanas —, y la rama de renovación afirmaba como hecho
// que «ya superó el período de prueba». Eso es una declaración falsa en un
// documento firmado, y regala la estabilidad del art. 79 antes de que la ley la
// reconozca. El art. 10 de la LPCL cuenta tres meses desde el INICIO DEL
// VÍNCULO: renovar no lo reinicia, pero tampoco lo completa.
describe("período de prueba", () => {
  it("a quien lleva años, el contrato le reconoce que ya lo superó", () => {
    const html = construirContrato(
      datos({ tipo: "renovacion", fechaIngresoOriginal: "2022-03-01", fechaInicio: "2027-01-01" }),
    );
    expect(html).toContain("ya superó el período");
    expect(html).not.toContain("sin expresión de causa");
  });

  it("a un ingreso reciente NO le declara superado lo que no ha corrido", () => {
    const html = construirContrato(
      datos({ tipo: "renovacion", fechaIngresoOriginal: "2026-08-01", fechaInicio: "2026-09-01" }),
    );
    expect(html).not.toContain("ya superó el período");
    expect(html).toContain("NO se reinicia con la celebración del presente contrato");
    // Y dice CUÁNDO termina, que es el dato que hace verificable la cláusula.
    expect(html).toContain("1 de noviembre de 2026");
    // Sigue sin abrirle un período nuevo de tres meses sin causa.
    expect(html).not.toContain("sin expresión de causa");
  });

  it("justo el día en que se cumplen los tres meses, ya está superado", () => {
    const html = construirContrato(
      datos({ tipo: "renovacion", fechaIngresoOriginal: "2026-06-01", fechaInicio: "2026-09-01" }),
    );
    expect(html).toContain("ya superó el período");
  });

  it("un contrato nuevo sí abre período de prueba", () => {
    const html = construirContrato(datos({ tipo: "nuevo", fechaIngresoOriginal: "2026-08-01", fechaInicio: "2026-08-01" }));
    expect(html).toContain("sin expresión de causa");
    expect(html).toContain("contados a partir de la fecha");
  });

  // Quien pasa de honorarios a planilla recibe un contrato «nuevo» que empieza después de su primer día
  // (0639). Los tres meses se cuentan desde que empezó a trabajar, no desde ese contrato.
  it("un contrato nuevo que empieza después del primer día cuenta la prueba desde ese primer día", () => {
    const html = construirContrato(datos({ tipo: "nuevo", fechaIngresoOriginal: "2026-11-03", fechaInicio: "2026-11-29" }));
    expect(html).toContain("PERÍODO DE PRUEBA");
    expect(html).toContain("3 de noviembre de 2026");
    // Dice cuándo termina: tres meses desde su ingreso, no desde el inicio del contrato (que daría el 28 de febrero).
    expect(html).toContain("culmina el 3 de febrero de 2027");
    expect(html).not.toContain("contados a partir de la fecha");
    // Sigue siendo un período de prueba: la salida sin causa vale hasta esa fecha.
    expect(html).toContain("sin expresión de causa");
  });

  it("y si a su inicio los tres meses ya pasaron, no le abre uno nuevo", () => {
    const html = construirContrato(datos({ tipo: "nuevo", fechaIngresoOriginal: "2026-06-01", fechaInicio: "2026-12-01" }));
    expect(html).toContain("No aplica período de prueba");
    expect(html).toContain("1 de junio de 2026");
    expect(html).not.toContain("sin expresión de causa");
  });

  it("el día exacto en que se cumplen los tres meses ya no hay prueba que correr", () => {
    const html = construirContrato(datos({ tipo: "nuevo", fechaIngresoOriginal: "2026-09-01", fechaInicio: "2026-12-01" }));
    expect(html).toContain("No aplica período de prueba");
  });
});

// La SEGUNDA de un contrato de atención a la clienta avisa «el plazo no excede el periodo de prueba» cuando el
// contrato termina antes que la prueba. Tiene que medirla desde el MISMO día que la TERCERA. El 2026-12-17 no lo
// hacía: a quien pasó de honorarios a planilla el 01/01/2027 con un contrato hasta el 31/03, la TERCERA le decía
// que la prueba terminaba el 03/02 (contada desde su ingreso) y la SEGUNDA, contándola desde el 01/01, que el
// contrato no la excedía. Las dos cláusulas en el mismo papel, diciendo lo contrario.
describe("el aviso de la SEGUNDA mide la prueba igual que la TERCERA", () => {
  const AVISO = "no excede el periodo de prueba";
  const atencion = { tipo: "nuevo" as const, cargo: "Atención al cliente" };

  it("a quien entra con el contrato, tres meses justos no exceden la prueba", () => {
    const html = construirContrato(
      datos({ ...atencion, fechaIngresoOriginal: "2027-01-01", fechaInicio: "2027-01-01", fechaFin: "2027-03-31" }),
    );
    expect(html).toContain(AVISO);
  });

  it("a quien ya trabajaba, la prueba corre desde su ingreso: si el contrato pasa de ahí, no hay aviso", () => {
    const html = construirContrato(
      datos({ ...atencion, fechaIngresoOriginal: "2026-11-03", fechaInicio: "2027-01-01", fechaFin: "2027-03-31" }),
    );
    expect(html).toContain("culmina el 3 de febrero de 2027");
    expect(html).not.toContain(AVISO);
  });

  it("el mismo caso con otro cargo: el que trae tildes también es de atención", () => {
    const almacen = {
      ...atencion,
      cargo: "Almacén y atención al cliente",
      fechaIngresoOriginal: "2026-12-03",
      fechaInicio: "2027-01-01",
    };
    const html = construirContrato(datos({ ...almacen, fechaFin: "2027-03-31" }));
    expect(html).toContain("culmina el 3 de marzo de 2027");
    expect(html).not.toContain(AVISO);
    // El control con el MISMO cargo: si termina antes del 3 de marzo, el aviso sale. Sin esto, la prueba de
    // arriba también pasaría con un cargo que no se reconoce como de atención (el aviso no saldría nunca).
    expect(construirContrato(datos({ ...almacen, fechaFin: "2027-02-28" }))).toContain(AVISO);
  });

  it("y si el contrato termina ANTES de que acabe la prueba contada desde el ingreso, el aviso sí va", () => {
    const html = construirContrato(
      datos({ ...atencion, fechaIngresoOriginal: "2026-12-03", fechaInicio: "2027-01-01", fechaFin: "2027-02-28" }),
    );
    expect(html).toContain("culmina el 3 de marzo de 2027");
    expect(html).toContain(AVISO);
  });

  it("si la prueba ya pasó cuando empieza el contrato, no se avisa de una prueba que no existe", () => {
    const html = construirContrato(
      datos({ ...atencion, fechaIngresoOriginal: "2026-06-01", fechaInicio: "2026-12-01", fechaFin: "2027-02-28" }),
    );
    expect(html).toContain("No aplica período de prueba");
    expect(html).not.toContain(AVISO);
  });
});

describe("finDelPeriodoDePrueba", () => {
  it("suma tres meses de calendario, no noventa días", () => {
    expect(finDelPeriodoDePrueba("2026-01-15")).toBe("2026-04-15");
    expect(finDelPeriodoDePrueba("2026-08-01")).toBe("2026-11-01");
  });

  it("un día que no existe en el mes destino cae al último de ese mes", () => {
    // 31 de agosto + 3 meses = 30 de noviembre, no 1 de diciembre.
    expect(finDelPeriodoDePrueba("2026-08-31")).toBe("2026-11-30");
  });

  it("cruza el año sin perderse", () => {
    expect(finDelPeriodoDePrueba("2026-11-20")).toBe("2027-02-20");
  });
});

// ============================================================================
// El inventario de huecos del convenio — el canario de la próxima 0333
// ============================================================================
// El generador no inventa un dato que falta: escribe «[completar]» y sigue. Lo
// que faltaba era que nada impidiera IMPRIMIR ese hueco, y eso ya está
// arreglado: `/admin/contratos` bloquea el botón campo por campo.
//
// PERO ESE BLOQUEO ES UNA SEGUNDA LISTA, y así nació el defecto: la 0333 le
// agregó trece campos al convenio y la lista de la pantalla no se enteró. Nada
// impide que vuelva a pasar — un campo nuevo en el documento no obliga a nadie
// a sumarlo a los `bloqueos`.
//
// Esta prueba no puede comprobar el bloqueo (vive dentro de un componente de
// React, sin costura). Lo que sí puede es fijar el INVENTARIO: cuántos huecos
// distintos llega a imprimir un convenio vacío. El día que alguien agregue un
// campo al texto, este número sube y la prueba se pone roja — y quien la vea
// tiene que ir a `bloqueos` a decidir si ese campo también se bloquea.
//
// No es un freno: es un aviso en el único sitio donde nadie tiene que acordarse
// de mirar.
describe("el convenio no gana huecos sin que nadie lo note", () => {
  function convenioVacio(modalidad: "preprofesional" | "profesional"): DatosContrato {
    return datos({
      tipo: "convenio_practicas",
      practicanteModalidad: modalidad,
      planCapacitacionTexto: "Plan mínimo.",
      centroFormacionNombre: null,
      centroFormacionRuc: null,
      centroFormacionDomicilio: null,
      centroFormacionRepresentante: null,
      carreraEspecialidad: null,
      cicloAcademico: null,
      gradoTituloTexto: null,
      areaProyecto: "",
      objetivoFormativoGeneral: "",
      supervisorAsignado: "",
      hitoMes3: "",
      hitoMes6: "",
    });
  }

  // Los textos exactos que el documento imprime hoy cuando falta cada dato. Si
  // este arreglo se queda corto, es que el documento aprendió un hueco nuevo.
  it("preprofesional: imprime exactamente los huecos conocidos, ni uno más", () => {
    const html = construirContrato(convenioVacio("preprofesional"));
    const huecos = [...html.matchAll(/\[completar[^\]]*\]/g)].map((m) => m[0]);
    expect(new Set(huecos)).toEqual(new Set([
      "[completar — razón social del centro de formación]",
      "[completar]",
    ]));
    // Y que de verdad los esté imprimiendo: si esto da 0, la prueba se volvió
    // decorativa porque el montaje dejó de producir un convenio vacío.
    expect(huecos.length).toBeGreaterThanOrEqual(9);
  });

  it("profesional: no pide centro de formación ni ciclo, pero sí su grado", () => {
    const html = construirContrato(convenioVacio("profesional"));
    expect(html).toContain("[completar — grado/título y universidad de egreso]");
    expect(html).not.toContain("razón social del centro de formación");
  });
});

// El HTML numera la lista (`<ol>`), así que el número que alguien escribió a mano salía dos veces: un convenio de
// prácticas firmado el 2026-10-28 dice «1. 1. Reclutamiento y selección…» en sus ocho actividades. Se quita la marca
// del principio de cada línea, y solo esa: un número que es parte de lo que se dice se queda.
describe("lo numerado a mano no se numera dos veces", () => {
  it.each([
    ["1. Atender a las clientas", "Atender a las clientas"],
    ["2) Atender a las clientas", "Atender a las clientas"],
    ["3.- Atender a las clientas", "Atender a las clientas"],
    ["4 - Atender a las clientas", "Atender a las clientas"],
    ["1.1. Atender a las clientas", "Atender a las clientas"],
    ["12. Atender a las clientas", "Atender a las clientas"],
    ["a) Atender a las clientas", "Atender a las clientas"],
    ["B) Atender a las clientas", "Atender a las clientas"],
    ["- Atender a las clientas", "Atender a las clientas"],
    ["• Atender a las clientas", "Atender a las clientas"],
    ["* Atender a las clientas", "Atender a las clientas"],
    ["– Atender a las clientas", "Atender a las clientas"],
  ])("quita la marca de «%s»", (linea, esperado) => {
    expect(sinNumeroEscrito(linea)).toBe(esperado);
  });

  it.each([
    "30 minutos de inducción diaria",
    "1.5 horas de capacitación",
    "2026: cierre del inventario anual",
    "-5 % de merma como meta",
    "Atender a las clientas",
    "1.",
  ])("deja «%s» como está: el número es parte de lo que se dice", (linea) => {
    expect(sinNumeroEscrito(linea)).toBe(linea);
  });

  it("quita solo la primera marca, no lo que viene después", () => {
    expect(sinNumeroEscrito("1. 2 vitrinas por semana")).toBe("2 vitrinas por semana");
  });

  it("las funciones del Anexo I numeradas a mano salen con un solo número", () => {
    const html = construirContrato(datos({ funcionesTexto: "1. Atender a las clientas\n2. Ordenar la vitrina" }));
    expect(html).toContain('<ol start="1"><li>Atender a las clientas</li><li>Ordenar la vitrina</li></ol>');
  });

  it("sin números escritos, la lista sale igual que antes", () => {
    const html = construirContrato(datos({ funcionesTexto: "Atender a las clientas\nOrdenar la vitrina" }));
    expect(html).toContain('<ol start="1"><li>Atender a las clientas</li><li>Ordenar la vitrina</li></ol>');
  });

  it("con secciones, la cuenta sigue corrida y el título se queda como se escribió", () => {
    const html = construirContrato(
      datos({ funcionesTexto: "A) EN TIENDA:\n1. función A\n2. función B\nB) EN ALMACÉN:\n3. función C" }),
    );
    expect(html).toContain("<p><strong>A) EN TIENDA:</strong></p>");
    expect(html).toContain('<ol start="1"><li>función A</li><li>función B</li></ol>');
    expect(html).toContain('<ol start="3"><li>función C</li></ol>');
  });

  it("el plan de capacitación de un convenio, con líneas en blanco entre actividades, sale con un solo número", () => {
    const html = construirContrato(
      datos({
        tipo: "convenio_practicas",
        practicanteModalidad: "profesional",
        planCapacitacionTexto:
          "1. Reclutamiento y selección: Apoyar en la revisión de currículums.\n\n2. Inducción e integración: Acompañar la inducción.",
      }),
    );
    expect(html).toContain(
      '<ol start="1"><li>Reclutamiento y selección: Apoyar en la revisión de currículums.</li><li>Inducción e integración: Acompañar la inducción.</li></ol>',
    );
    expect(html).not.toMatch(/<li>\d/);
  });
});

// El resumen del generador decía «no aplica — no está en planilla (0322)» en todo convenio, aunque desde la 0397 la
// planilla le paga movilidad a la practicante que la tiene marcada. Se leyó como «no se le va a pagar» (2026-11-24).
describe("lo que el resumen dice de la movilidad es lo que paga la planilla", () => {
  it("una practicante que cobra movilidad la ve con su tarifa, por día asistido y como beneficio voluntario", () => {
    const texto = movilidadEnResumen({ esConvenio: true, cobraMovilidad: true, tarifaDiaria: 10 });
    expect(texto).toBe("S/ 10 por día asistido — beneficio voluntario, no remunerativo");
    expect(texto).not.toContain("no aplica");
  });

  it("una practicante sin movilidad en su ficha no la cobra, igual que cualquiera", () => {
    expect(movilidadEnResumen({ esConvenio: true, cobraMovilidad: false, tarifaDiaria: 10 })).toBe("no cobra");
  });

  it("sin tarifa vigente lo dice, sea convenio o contrato", () => {
    expect(movilidadEnResumen({ esConvenio: true, cobraMovilidad: true, tarifaDiaria: null })).toBe("sin tarifa vigente para su sede");
    expect(movilidadEnResumen({ esConvenio: false, cobraMovilidad: true, tarifaDiaria: null })).toBe("sin tarifa vigente para su sede");
  });

  it("en un contrato de trabajo dice lo mismo que antes", () => {
    expect(movilidadEnResumen({ esConvenio: false, cobraMovilidad: true, tarifaDiaria: 12 })).toBe("S/ 12/día");
    expect(movilidadEnResumen({ esConvenio: false, cobraMovilidad: false, tarifaDiaria: 12 })).toBe("no cobra");
  });
});

describe("remuneración de un contrato que cruza de año", () => {
  const cambios = [{ desde: "2027-01-01", monto: 1300 }];

  it("dice los dos montos y desde cuándo rige cada uno", () => {
    const html = construirContrato(datos({ remuneracionMensual: 1230, cambiosRemuneracion: cambios }));
    expect(html).toContain("1,230.00");
    expect(html).toContain("hasta el 31 de diciembre de 2026");
    expect(html).toContain("1,300.00");
    expect(html).toContain("desde el 1 de enero de 2027");
  });

  it("sin cambios dice un solo monto", () => {
    const html = construirContrato(datos({ remuneracionMensual: 1300 }));
    expect(html).toContain("1,300.00");
    expect(html).not.toContain("hasta el 31 de diciembre");
  });

  it("el convenio de prácticas también", () => {
    const html = construirContrato(
      datos({ tipo: "convenio_practicas", practicanteModalidad: "profesional", remuneracionMensual: 1230, cambiosRemuneracion: cambios }),
    );
    expect(html).toContain("desde el 1 de enero de 2027");
    expect(html).toContain("1,300.00");
  });
});

describe("beneficios no computables", () => {
  const html = () => construirContrato(datos({ cobraMovilidad: true, movilidadDiaria: 7, bonoOnomastico: 180 })).replace(/\s+/g, " ");

  it("no se nombran ni se les pone monto", () => {
    for (const palabra of ["Movilidad:", "Asignación por educación", "Bono de onomástico", "180.00"]) {
      expect(html()).not.toContain(palabra);
    }
  });

  it("queda dicho que todo extra es decisión de la empresa y se puede retirar", () => {
    expect(html()).toContain("constituye una liberalidad");
    expect(html()).toContain("puede modificarlo o retirarlo en cualquier momento");
  });
});

// LA MODALIDAD NO SE NOMBRA (2026-12-18). El título, el subtítulo y la PRIMERA
// decían «inicio o incremento de actividad (art. 57)» mientras la causa de las
// renovaciones 2027 dice que la empresa reduce su personal: el papel se
// desmentía solo. El art. 72 pide duración y causa, no el nombre de la
// modalidad. Si alguien vuelve a escribir el art. 57 en la plantilla, esto falla.
describe("contrato a plazo fijo: no nombra una modalidad que la causa desmiente", () => {
  const plano = (d: DatosContrato) => construirContrato(d).replace(/\s+/g, " ");
  const plazoFijo: Partial<DatosContrato>[] = [
    { tipo: "nuevo" },
    { tipo: "renovacion" },
    { tipo: "renovacion", jornada37: { distribucion: "seis_o_cinco", rigeDesde: "2027-01-01" } },
  ];

  it.each(plazoFijo)("tipo %o: sin art. 57 ni «incremento», con art. 72", (cambios) => {
    const html = plano(datos(cambios));
    expect(html).not.toMatch(/inicio o incremento|incremento de actividad|art(\.|ículo) 57\b/i);
    expect(html).toContain("<h1>CONTRATO DE TRABAJO SUJETO A MODALIDAD</h1>");
    expect(html).toContain("Título II, Art. 72");
    expect(html).toContain("conforme a su artículo 72, su duración y su causa objetiva.");
    expect(html).toContain("PRIMERA. NATURALEZA, PLAZO Y CAUSA OBJETIVA");
    expect(html).toContain("es de duración determinada y no genera estabilidad laboral indefinida");
  });

  it("no repite «determinante de la contratación» cuando la causa ya lo dice", () => {
    const causa = "La causa objetiva determinante de la contratación es la siguiente: algo.";
    const html = plano(datos({ tipo: "renovacion", causaObjetivaTexto: causa }));
    expect(html.match(/determinante de la contratación/g)).toHaveLength(1);
  });

  it("el indefinido conserva su título y no dice «sujeto a modalidad»", () => {
    const html = plano(datos({ tipo: "indefinido" }));
    expect(html).toContain("<h1>CONTRATO DE TRABAJO A PLAZO INDETERMINADO</h1>");
    expect(html).not.toMatch(/sujeto a modalidad/i);
  });
});
