// ============================================================================
// politica-salarial.test.ts — El aviso de escala desordenada
// ============================================================================
// `categoriasFueraDeOrden` es el único freno que queda cuando la escala del
// cuadro de categorías se desordena: Felipe decidió avisar en pantalla y NO
// bloquear la carga en la base. Un aviso que no salta es lo mismo que no tener
// aviso, y esto es lo que evita repetir lo que se publicó en producción el
// 2026-08-04 — ArchiCayla (la categoría más alta) a S/1500 debajo de Oráculo a
// S/1800.
//
// La lógica vive solo en el navegador, así que ninguna prueba pgTAP la alcanza.
// Vive acá y en ningún otro sitio: no hay gemelo en SQL que pueda separarse.
// ============================================================================
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  categoriasFueraDeOrden,
  construirDocumento,
  documentoAJson,
  documentoATexto,
  documentoDesdeGuardado,
  documentoTieneCambios,
  type CategoriaCuadro,
  type Cuadro,
} from "@/lib/politica-salarial";

/** Una categoría con lo mínimo que mira la función. El resto no interviene. */
const cat = (rango: string, orden: number, declarado: number | null): CategoriaCuadro => ({
  rango,
  orden,
  proposito: null,
  funciones: null,
  requisitos: null,
  criterio: null,
  personas: 0,
  salario_declarado: declarado,
  salario_min: null,
  salario_max: null,
  tope_educacion: null,
  factores: [],
});

/** La escala acordada el 2026-08-04, en orden. */
const escalaBuena = [
  cat("colibri", 1, 1130),
  cat("cayla", 2, 1185),
  cat("support", 3, 1260),
  cat("aurora", 4, 1360),
  cat("oraculo", 5, 1440),
  cat("archicaylo", 6, 1500),
];

describe("categoriasFueraDeOrden — el aviso de la escala", () => {
  it("con la escala acordada no avisa nada", () => {
    expect(categoriasFueraDeOrden(escalaBuena)).toEqual([]);
  });

  it("detecta el caso real de producción: la categoría más alta por debajo de la anterior", () => {
    const rota = [
      cat("colibri", 1, 1130),
      cat("cayla", 2, 1185),
      cat("support", 3, 1260),
      cat("aurora", 4, 1360),
      cat("oraculo", 5, 1800),
      cat("archicaylo", 6, 1500), // lo que se publicó y no debía
    ];
    expect(categoriasFueraDeOrden(rota)).toEqual(["ArchiCayla"]);
  });

  it("dos categorías iguales también avisan: valer lo mismo no justifica dos categorías", () => {
    const empatadas = [cat("colibri", 1, 1130), cat("cayla", 2, 1130)];
    expect(categoriasFueraDeOrden(empatadas)).toEqual(["Cayla"]);
  });

  it("nombra todas las que están fuera de orden, no solo la primera", () => {
    const muyRota = [
      cat("colibri", 1, 1500),
      cat("cayla", 2, 1185),
      cat("support", 3, 1100),
      cat("aurora", 4, 1360),
    ];
    expect(categoriasFueraDeOrden(muyRota)).toEqual(["Cayla", "Support"]);
  });

  it("no se confía del orden en que llegan: las ordena por su número de categoría", () => {
    const desordenadas = [...escalaBuena].reverse();
    expect(categoriasFueraDeOrden(desordenadas)).toEqual([]);
  });

  it("una categoría sin monto declarado no dispara el aviso ni arrastra a la siguiente", () => {
    // Falla abierto a propósito: «todavía no se cargó» no es lo mismo que «está
    // mal cargado», y un aviso por un dato ausente entrena a ignorar los avisos.
    const conHueco = [
      cat("colibri", 1, 1130),
      cat("cayla", 2, null),
      cat("support", 3, 1260),
    ];
    expect(categoriasFueraDeOrden(conHueco)).toEqual([]);
  });
});

// ============================================================================
// La escala se publica aunque la categoría esté vacía
// ============================================================================
// El 2026-08-04 el documento en producción decía, en la fila de Oráculo:
//
//     Oráculo | Sin personas asignadas hoy | S/ 420.00 al mes
//
// Una categoría sin nadie SIGUE valiendo lo que la empresa declaró: el cuadro
// describe los puestos que existen, no quién los ocupa hoy. Y es justo la fila
// que más importa que tenga monto, porque es la que alguien va a leer cuando
// pregunte cuánto se gana si asciende ahí.
//
// Venía de armar la remuneración con los sueldos reales: sin personas no había
// sueldos, y sin sueldos no había nada que mostrar.
// ============================================================================
describe("la escala publica el monto aunque la categoría esté vacía", () => {
  const cuadro = (): Cuadro => ({
    categorias: [
      { ...cat("colibri", 1, 1130), personas: 13 },
      { ...cat("oraculo", 5, 1440), personas: 0 }, // vacía hoy
      { ...cat("archicaylo", 6, 1500), personas: 1 },
    ],
    movilidad: [],
    brecha: null,
  });

  /** Las filas de la tabla titulada «La escala». */
  const filasEscala = (): string[][] => {
    const doc = construirDocumento(cuadro(), "2026-08-04");
    const seccion = doc.secciones.find((s) => s.titulo === "La escala");
    const tabla = seccion?.bloques.find((b) => b.tipo === "tabla");
    if (tabla === undefined || tabla.tipo !== "tabla") throw new Error("no hay tabla de escala");
    return tabla.filas;
  };

  it("una categoría con 0 personas muestra su monto, no «sin personas asignadas»", () => {
    const oraculo = filasEscala().find((f) => f[0] === "Oráculo");
    expect(oraculo?.[1]).toBe("S/ 1440.00");
  });

  // El 2026-08-07 se quitó la columna «Personas hoy» de la tabla publicada.
  // Con Support, Aurora y ArchiCayla en una sola persona cada una, el conteo
  // junto al monto revelaba el sueldo de tres personas identificables en un
  // documento que se entrega a todo el equipo con acuse. Y como el texto se
  // congela al publicarse (0141), el número quedaba falso a la primera
  // contratación. El dato sigue en /admin/equipo; lo que se quitó es publicarlo.
  it("la tabla NO publica cuántas personas hay en cada categoría", () => {
    const doc = construirDocumento(cuadro(), "2026-08-07");
    const seccion = doc.secciones.find((s) => s.titulo === "La escala");
    const tabla = seccion?.bloques.find((b) => b.tipo === "tabla");
    if (tabla === undefined || tabla.tipo !== "tabla") throw new Error("no hay tabla de escala");
    expect(tabla.cabeceras).not.toContain("Personas hoy");
    expect(tabla.cabeceras).toHaveLength(3);
    expect(tabla.filas.every((f) => f.length === 3)).toBe(true);
  });

  it("las categorías con gente muestran su monto declarado, no el sueldo de nadie", () => {
    const filas = filasEscala();
    expect(filas.find((f) => f[0] === "Colibrí")?.[1]).toBe("S/ 1130.00");
    expect(filas.find((f) => f[0] === "ArchiCayla")?.[1]).toBe("S/ 1500.00");
  });

  it("si la base todavía no tiene la columna, no muestra «—»: vuelve a lo de antes", () => {
    // Desplegar la pantalla antes de aplicar la 0145 no puede dejar el documento
    // legal en blanco. Sin monto declarado se degrada al comportamiento viejo.
    const sinColumna: Cuadro = {
      categorias: [
        { ...cat("colibri", 1, null), personas: 13, salario_min: 1130, salario_max: 1130 },
      ],
      movilidad: [],
      brecha: null,
    };
    const doc = construirDocumento(sinColumna, "2026-08-04");
    const seccion = doc.secciones.find((s) => s.titulo === "La escala");
    const tabla = seccion?.bloques.find((b) => b.tipo === "tabla");
    if (tabla === undefined || tabla.tipo !== "tabla") throw new Error("no hay tabla de escala");
    expect(tabla.filas[0]?.[1]).toBe("S/ 1130.00");
  });

  it("la categoría vacía también aparece en la referencia mensual", () => {
    // La otra tabla del documento filtraba por el sueldo real, así que una
    // categoría sin gente desaparecía de ahí sin que nadie lo notara.
    const conMovilidad: Cuadro = { ...cuadro(), movilidad: [{ sede: null, valor: 10 }] };
    const doc = construirDocumento(conMovilidad, "2026-08-04");
    const seccion = doc.secciones.find((s) => s.titulo === "Cuánto significa esto al mes");
    const tabla = seccion?.bloques.find((b) => b.tipo === "tabla");
    if (tabla === undefined || tabla.tipo !== "tabla") throw new Error("no hay tabla de referencia");
    expect(tabla.filas.map((f) => f[0])).toContain("Oráculo");
  });
  it("declara jornada ordinaria de 48 h y horario programado de 45 h", () => {
    const doc = construirDocumento(cuadro(), "2026-08-07");
    const sec = doc.secciones.find((s) => s.titulo === "La jornada y cómo se calcula tu remuneración");
    expect(sec).toBeDefined();
    const texto = (sec?.bloques ?? []).map((b) => ("texto" in b ? b.texto : "")).join(" ");
    // La distinción entre las dos cifras es lo que evita que las horas 46 a 48
    // se vuelvan sobretiempo con recargo. Si alguien las iguala, esto salta.
    expect(texto).toContain("cuarenta y ocho (48) horas semanales");
    expect(texto).toContain("45 horas semanales");
    expect(texto).toContain("no constituye condición más beneficiosa");
  });

  it("aclara que la remuneración de la categoría es por el horario completo", () => {
    const doc = construirDocumento(cuadro(), "2026-08-07");
    const sec = doc.secciones.find((s) => s.titulo === "La jornada y cómo se calcula tu remuneración");
    const texto = (sec?.bloques ?? []).map((b) => ("texto" in b ? b.texto : "")).join(" ");
    // Sin esta frase, el documento promete que ninguna categoría baja de la RMV
    // mientras el sistema paga por horas: dos afirmaciones que se contradicen
    // para quien trabaja menos del horario completo.
    expect(texto).toContain("corresponde al horario completo del periodo");
    expect(texto).toContain("parte proporcional");
  });

  it("la jornada va antes de los conceptos no remunerativos", () => {
    const doc = construirDocumento(cuadro(), "2026-08-07");
    const titulos = doc.secciones.map((s) => s.titulo);
    const iJornada = titulos.indexOf("La jornada y cómo se calcula tu remuneración");
    const iConceptos = titulos.indexOf("Lo que se recibe además de la remuneración");
    expect(iJornada).toBeGreaterThan(-1);
    expect(iJornada).toBeLessThan(iConceptos);
  });
});

// ============================================================================
// El documento publicado se ve igual que el que se va a publicar
// ============================================================================
// La 0141 congela el documento como texto para que las constancias apunten a
// algo inmutable. Pero se guardaba texto PLANO —títulos en mayúsculas, tablas
// con `|`, guiones de subrayado— y la pantalla lo mostraba en un <pre>: el
// documento se veía peor DESPUÉS de publicarlo que antes.
//
// Guardarlo como JSON cumple lo mismo —también es texto, también es inmutable—
// y conserva la estructura, así que se pinta con el mismo renderizador. Estas
// pruebas fijan las dos mitades: que el viaje de ida y vuelta no pierda nada, y
// que lo publicado con el formato viejo se siga pudiendo leer.
// ============================================================================
describe("cómo se congela el documento al publicarlo", () => {
  const cuadroPropio = (): Cuadro => ({
    categorias: [
      { ...cat("colibri", 1, 1130), personas: 13 },
      { ...cat("cayla", 2, 1185), personas: 5 },
      { ...cat("archicaylo", 6, 1500), personas: 1 },
    ],
    movilidad: [{ sede: "LIM", valor: 12 }],
    brecha: 1.33,
  });
  const doc = () => construirDocumento(cuadroPropio(), "2026-08-07");

  it("guardar y recuperar devuelve el mismo documento, sin perder nada", () => {
    const original = doc();
    const recuperado = documentoDesdeGuardado(documentoAJson(original));
    expect(recuperado).toEqual(original);
  });

  it("conserva las tablas como tablas, no como texto con barras", () => {
    const recuperado = documentoDesdeGuardado(documentoAJson(doc()));
    const escala = recuperado?.secciones.find((s) => s.titulo === "La escala");
    const tabla = escala?.bloques.find((b) => b.tipo === "tabla");
    expect(tabla?.tipo).toBe("tabla");
  });

  it("una versión guardada con el formato viejo devuelve null, para mostrarla tal cual", () => {
    // Las que la gente ya firmó se siguen leyendo como se firmaron: no se tocan.
    expect(documentoDesdeGuardado("CUADRO DE CATEGORÍAS\n----\nTexto plano")).toBeNull();
  });

  it("un JSON que no es un documento tampoco pasa", () => {
    // Empieza con `{` y parsea, pero no tiene la forma: no alcanza con que sea
    // JSON válido para tratarlo como documento.
    expect(documentoDesdeGuardado('{"algo":1}')).toBeNull();
    expect(documentoDesdeGuardado("{ roto")).toBeNull();
  });
});

// ============================================================================
// El documento no puede convertir el horario de 45 h en la jornada pactada
// ============================================================================
// Felipe lo levantó el 2026-08-08, al decidir reforzar en el documento que CAYLA
// programa 45 horas cuando la ley permite 48: «cuidado, las legales y las de
// contrato siguen siendo 48 horas, que nunca nos juegue en contra».
//
// El riesgo es real y de dos filos. Cuanto más se destaca el beneficio, más se
// parece a una condición consolidada — y si alguien llegara a sostener que la
// jornada pactada de CAYLA son 45 h, las horas 46, 47 y 48 pasarían a ser
// sobretiempo con recargo del 25 % / 35 % para todo el equipo, todas las semanas.
//
// Por eso el documento tiene que decir SIEMPRE tres cosas juntas, y estas
// pruebas no dejan que se caiga ninguna al reescribir la sección:
//
//   1. la jornada ordinaria es 48 y es la del contrato;
//   2. el horario de 45 es una decisión de la empresa, sin derecho adquirido;
//   3. el sobretiempo se cuenta desde la hora 49, no desde la 46.
//
// Las tres se ganan por escrito, no por omisión: un documento que solo callara
// el punto 3 seguiría siendo cierto y sería mucho más fácil de discutir.
describe("la sección de jornada se blinda sola", () => {
  // Fixture propio: `cuadro()` vive dentro de otro describe y no se ve desde
  // acá. Esta sección no depende de las categorías, así que basta una.
  const cuadroMinimo = (): Cuadro => ({
    categorias: [{ ...cat("colibri", 1, 1130), personas: 13 }],
    movilidad: [],
    brecha: null,
  });

  const jornada = (): string => {
    const doc = construirDocumento(cuadroMinimo(), "2026-08-08");
    const s = doc.secciones.find((x) => x.titulo.includes("jornada"));
    if (s === undefined) throw new Error("no hay sección de jornada");
    return s.bloques
      .map((b) => (b.tipo === "parrafo" || b.tipo === "destacado" ? b.texto : ""))
      .join(" ");
  };

  it("dice que la jornada ordinaria es de 48 horas y que es la del contrato", () => {
    const t = jornada();
    expect(t).toContain("cuarenta y ocho (48) horas semanales");
    expect(t).toContain("Es la jornada que figura en tu contrato de trabajo");
  });

  it("dice que el horario de 45 NO es condición más beneficiosa ni derecho adquirido", () => {
    const t = jornada();
    expect(t).toContain("no constituye condición más beneficiosa");
    expect(t).toContain("no genera derecho adquirido");
    expect(t).toContain("no modifica la jornada establecida en tu contrato");
  });

  it("dice que el sobretiempo empieza en la hora 49, no en la 46", () => {
    // Esta es la que se puede perder al reescribir «para que quede más corto»,
    // y es la que traduce el blindaje jurídico a algo operativo.
    expect(jornada()).toContain("desde la hora 49 de la semana y no desde la 46");
  });

  it("nunca llama «jornada» a las 45 horas: eso es el HORARIO", () => {
    // La palabra importa. «Jornada de 45 horas» es exactamente la frase que
    // convertiría las horas 46 a 48 en sobretiempo.
    const t = jornada().toLowerCase();
    expect(t).not.toContain("jornada de 45");
    expect(t).not.toContain("jornada ordinaria es de 45");
    expect(t).not.toContain("jornada de cuarenta y cinco");
  });

  it("y avisa del cambio en el neto antes de que llegue la boleta", () => {
    const t = jornada();
    expect(t).toContain("un neto algo menor");
    expect(t).toContain("no se queda en CAYLA");
  });
});

// ============================================================================
// documentoTieneCambios — no todo lo que mueve la huella cambia el papel
// ============================================================================
// El 2026-08-31 la pantalla avisaba «el cuadro cambió» comparando la huella
// cruda de fn_cuadro_categorias(), que incluye personas y salario_min/max
// aunque la categoría tenga monto declarado —caso en el que remuneracion()
// los ignora por completo—. Una alta o un cambio de categoría movía la huella
// sin que una sola palabra del documento cambiara, y el aviso pedía publicar
// de nuevo y volver a juntar las 17 constancias por nada.
//
// Se auditó contra producción el mismo día: seis categorías, cuatro tarifas
// de movilidad, todas idénticas a la última versión publicada. Lo único que
// había cambiado era cuánta gente hay hoy en cada categoría.
// ============================================================================
describe("documentoTieneCambios — compara el papel, no el cuadro crudo", () => {
  const cuadroConGente = (personas: Partial<Record<string, number>>): Cuadro => ({
    categorias: escalaBuena.map((c) => ({ ...c, personas: personas[c.rango] ?? 0 })),
    movilidad: [{ sede: "LIM", valor: 12 }, { sede: "TRU", valor: 10 }],
    brecha: 1.33,
  });

  it("misma fecha o no: la fecha nunca cuenta como cambio", () => {
    const publicado = construirDocumento(cuadroConGente({}), "8 de agosto de 2026");
    const hoy = construirDocumento(cuadroConGente({}), "31 de agosto de 2026");
    expect(documentoTieneCambios(hoy, publicado)).toBe(false);
  });

  it("el caso real del 2026-08-31: solo cambió cuánta gente hay por categoría", () => {
    // Con monto declarado en las seis, remuneracion() nunca mira `personas`:
    // este es exactamente el caso que producía el falso aviso.
    const publicado = construirDocumento(
      cuadroConGente({ colibri: 3, cayla: 4, support: 1, aurora: 1, oraculo: 0, archicaylo: 1 }),
      "8 de agosto de 2026",
    );
    const hoy = construirDocumento(
      cuadroConGente({ colibri: 10, cayla: 4, support: 1, aurora: 1, oraculo: 0, archicaylo: 1 }),
      "31 de agosto de 2026",
    );
    expect(documentoTieneCambios(hoy, publicado)).toBe(false);
  });

  it("un monto declarado que sí cambia se detecta", () => {
    const publicado = construirDocumento(cuadroConGente({}), "8 de agosto de 2026");
    const subida: Cuadro = {
      ...cuadroConGente({}),
      categorias: cuadroConGente({}).categorias.map((c) =>
        c.rango === "cayla" ? { ...c, salario_declarado: 1250 } : c,
      ),
    };
    const hoy = construirDocumento(subida, "31 de agosto de 2026");
    expect(documentoTieneCambios(hoy, publicado)).toBe(true);
  });

  it("una tarifa de movilidad que cambia se detecta", () => {
    const publicado = construirDocumento(cuadroConGente({}), "8 de agosto de 2026");
    const otraTarifa: Cuadro = { ...cuadroConGente({}), movilidad: [{ sede: "LIM", valor: 15 }, { sede: "TRU", valor: 10 }] };
    const hoy = construirDocumento(otraTarifa, "31 de agosto de 2026");
    expect(documentoTieneCambios(hoy, publicado)).toBe(true);
  });

  it("la brecha SÍ se publica en prosa, así que si cambia, cuenta como cambio", () => {
    const publicado = construirDocumento(cuadroConGente({}), "8 de agosto de 2026");
    const otraBrecha: Cuadro = { ...cuadroConGente({}), brecha: 1.94 };
    const hoy = construirDocumento(otraBrecha, "31 de agosto de 2026");
    expect(documentoTieneCambios(hoy, publicado)).toBe(true);
  });
});


// ============================================================================
// La base legal que cita el documento
// ============================================================================
// Desde la primera versión publicada (2026-08-04), con constancia del equipo,
// el documento citaba para la asignación por cumpleaños el art. 19 inciso d del D.S. 001-97-TR, que
// es la canasta de Navidad. El cumpleaños es el inciso g, y es lo que citaban
// desde el principio el contrato (cláusula «Bono de onomástico») y la constancia
// del bono. Que S/ 180 al año no paguen EsSalud ni pensión se sostiene con ese
// inciso: tres papeles que citan dos incisos distintos son el primer argumento
// de quien quiera discutirlo en una fiscalización. Lo mismo con el feriado: el
// art. 8 del D. Leg. 713 no es el de la sobretasa, el 9 sí.
//
// La tabla se fija entera, y no solo la fila del cumpleaños, porque es la tabla
// de bases legales: un inciso movido en cualquier fila es el mismo defecto.
// ============================================================================
describe("la base legal que cita el documento", () => {
  const cuadroMinimo = (): Cuadro => ({
    categorias: [{ ...cat("colibri", 1, 1130), personas: 13 }],
    movilidad: [{ sede: "LIM", valor: 12 }],
    brecha: null,
    bono_cumpleanos: 180,
  });
  const doc = () => construirDocumento(cuadroMinimo(), "7 de diciembre de 2026");

  const tablaDeBases = (): string[][] => {
    const sec = doc().secciones.find((s) => s.titulo === "Lo que se recibe además de la remuneración");
    const tabla = sec?.bloques.find((b) => b.tipo === "tabla" && b.cabeceras[1] === "Base legal");
    if (tabla === undefined || tabla.tipo !== "tabla") throw new Error("no hay tabla de bases legales");
    return tabla.filas;
  };

  it("el cumpleaños se cita por el inciso g, no por el d (canasta de Navidad)", () => {
    const fila = tablaDeBases().find((f) => f[0] === "Asignación por cumpleaños");
    expect(fila?.[1]).toBe("D.S. 001-97-TR, art. 19 inciso g");
  });

  it("cada concepto no remunerativo cita su propio inciso del art. 19", () => {
    expect(tablaDeBases()).toEqual([
      ["Movilidad supeditada a asistencia", "D.S. 001-97-TR, art. 19 inciso e"],
      ["Apoyo a los estudios", "D.S. 001-97-TR, art. 19 inciso f"],
      ["Asignación por cumpleaños", "D.S. 001-97-TR, art. 19 inciso g"],
      ["Viáticos por viaje, contra comprobante", "D.S. 001-97-TR, art. 19 inciso i"],
    ]);
  });

  it("el feriado trabajado cita el artículo 9 del D. Leg. 713, que es el de la sobretasa", () => {
    const texto = documentoATexto(doc()).replace(/\s+/g, " ");
    expect(texto).toContain("conforme al artículo 9 del Decreto Legislativo 713");
    expect(texto).not.toContain("artículo 8 del Decreto Legislativo 713");
  });

  // El contrato y la constancia no se arman con esta estructura: se leen como
  // texto fuente. Basta con que cada uno nombre el inciso g junto al art. 19;
  // si alguien cambia el inciso en uno solo, los tres dejan de coincidir.
  it("el contrato y la constancia del bono citan el mismo inciso que la política", () => {
    const raiz = path.resolve(import.meta.dirname, "..");
    const leer = (ruta: string) => readFileSync(path.join(raiz, ruta), "utf8").replace(/\s+/g, " ");
    expect(leer("apps/web/lib/admin/contrato-texto.ts")).toContain("artículo 19 inciso g) del Decreto Supremo N.° 001-97-TR");
    expect(leer("apps/web/components/papel-bono.tsx")).toContain("literal g) del artículo 19");
  });
});

// ============================================================================
// El plazo del bono de cumpleaños queda escrito
// ============================================================================
// Decidido el 2026-12-07 (docs/bono-cumpleanos.md, regla 3): se pide firmando
// desde el día 1 del mes del cumpleaños hasta dos días antes del cierre de la
// planilla de ese mes. Vencerlo hace perder S/ 180, y el contrato deja el bono
// «sujeto a la política de la empresa»: si este párrafo desaparece, el sistema
// aplica un plazo que nadie recibió por escrito.
//
// La última prueba impide volver a escribir un día fijo. Hasta el 2026-12-07
// el párrafo decía «el último día para firmar es el 26», calculado sobre un
// cierre el 28; ese día producción mostró que diciembre de 2026 cierra el 31.
// El cierre lo decide DO periodo por periodo, así que el día exacto lo dice Lo
// mío y el papel solo dice la regla.
// ============================================================================
describe("el plazo del bono de cumpleaños queda escrito", () => {
  const cuadroMinimo = (): Cuadro => ({
    categorias: [{ ...cat("colibri", 1, 1130), personas: 13 }],
    movilidad: [],
    brecha: null,
    bono_cumpleanos: 180,
  });
  const texto = () => documentoATexto(construirDocumento(cuadroMinimo(), "7 de diciembre de 2026")).replace(/\s+/g, " ");

  it("dice desde cuándo y hasta cuándo se pide, y dónde", () => {
    const t = texto();
    expect(t).toContain("firmando su constancia en Lo mío");
    expect(t).toContain("desde el día 1 del mes de tu cumpleaños");
    expect(t).toContain("hasta dos días antes del cierre de la planilla de ese mes");
  });

  it("dice qué pasa si el plazo vence, y que el fin de contrato no lo quita", () => {
    const t = texto();
    expect(t).toContain("Si el plazo pasa sin que la firmes, la asignación de ese año ya no se entrega");
    expect(t).toContain("Si tu contrato termina ese mes, también te corresponde");
  });

  it("no promete un día fijo: remite a Lo mío, que lo lee del periodo", () => {
    const t = texto();
    expect(t).toContain("Lo mío te muestra ese último día");
    expect(t).not.toMatch(/último día para firmar es el \d+/);
    expect(t).not.toMatch(/Si cumples después del \d+/);
  });
});

// ============================================================================
// El monto del bono lo dice la base, no este archivo
// ============================================================================
// Hasta el 2026-12-07 la política escribía «S/ 180» a mano en dos lugares,
// mientras el monto que se paga vive en `parametros_laborales` (clave
// `bono_onomastico`). Si el bono subía, el documento seguía diciendo 180 y
// `documentoTieneCambios` no pedía publicarlo de nuevo, porque el texto no
// cambiaba: el equipo habría seguido dejando constancia de un monto falso.
//
// La primera prueba usa un monto que no es 180 a propósito: si alguien vuelve a
// escribir el número a mano, el documento dice dos montos y salta.
// ============================================================================
describe("el monto del bono lo dice la base, no este archivo", () => {
  const cuadroCon = (bono: number | string | null | undefined): Cuadro => ({
    categorias: [{ ...cat("colibri", 1, 1130), personas: 13 }],
    movilidad: [{ sede: "LIM", valor: 12 }],
    brecha: null,
    ...(bono === undefined ? {} : { bono_cumpleanos: bono }),
  });
  const texto = (c: Cuadro) => documentoATexto(construirDocumento(c, "7 de diciembre de 2026")).replace(/\s+/g, " ");

  it("dice el monto que trae la base, y ningún otro", () => {
    const t = texto(cuadroCon(200));
    expect(t).toContain("Asignación por cumpleaños. S/ 200.00, UNA SOLA VEZ AL AÑO");
    expect(t).toContain("se suman los S/ 200.00 de la asignación por cumpleaños");
    expect(t).not.toMatch(/S\/ ?180\b/);
  });

  it("PostgREST puede traer el numeric como texto: se lee igual", () => {
    expect(texto(cuadroCon("180.00"))).toContain("Asignación por cumpleaños. S/ 180.00, UNA SOLA VEZ AL AÑO");
  });

  it("si el monto cambia, el documento cambia y pide publicarse de nuevo", () => {
    const publicado = construirDocumento(cuadroCon(180), "1 de diciembre de 2026");
    const hoy = construirDocumento(cuadroCon(200), "7 de diciembre de 2026");
    expect(documentoTieneCambios(hoy, publicado)).toBe(true);
  });

  it("el mismo monto con otra fecha no es un cambio", () => {
    const publicado = construirDocumento(cuadroCon(180), "1 de diciembre de 2026");
    const hoy = construirDocumento(cuadroCon(180), "7 de diciembre de 2026");
    expect(documentoTieneCambios(hoy, publicado)).toBe(false);
  });

  // Sin monto vigente el bono no existe, y el papel no puede prometerlo. Lo
  // mismo con una base que todavía no trae el campo: calla en vez de inventar.
  it.each([
    ["sin monto vigente", null],
    ["con monto cero", 0],
    ["con una base que todavía no trae el campo", undefined],
  ])("%s, el documento no menciona el bono en ninguno de sus tres lugares", (_caso, bono) => {
    const doc = construirDocumento(cuadroCon(bono), "7 de diciembre de 2026");
    expect(documentoATexto(doc)).not.toMatch(/cumpleaños/i);
    const sec = doc.secciones.find((s) => s.titulo === "Lo que se recibe además de la remuneración");
    const tabla = sec?.bloques.find((b) => b.tipo === "tabla" && b.cabeceras[1] === "Base legal");
    if (tabla === undefined || tabla.tipo !== "tabla") throw new Error("no hay tabla de bases legales");
    expect(tabla.filas.map((f) => f[0])).toEqual([
      "Movilidad supeditada a asistencia",
      "Apoyo a los estudios",
      "Viáticos por viaje, contra comprobante",
    ]);
  });
});
