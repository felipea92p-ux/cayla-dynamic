import { describe, it, expect } from "vitest";
import {
  aBloques, aplicarAtajo, avisoDeHoras, avisosAlAprobar, avisosDelFijo, copiarDia, ESTADOS_DE_TRAMO, LIMITES, MOTIVOS, SUSTENTOS, desdeBloques, enMeses, finMaximo, horasDisponibles, opcionesHora,
  ajustarTramo, conFecha, dentroDeVigencia, deslizar, desdeSugerido, diaDeFecha, diaDeFilas, diaEnPalabras, estadoDeFranja, fotoDe, inicialDe, juntar, laQueRige, laQueSigue,
  loDeDespues, loQueNoVuelve, loQueSeQuita, pintar, pisaElRelevo, queHay, rangoDeslizado, rangoVisible, soltarRelevo, tarjetasPorResponder, tieneHorarioFijo, tocarDia, tramosDe, vigenciaInicial,
  resumenCorto, resumenEnPalabras, semanaVacia, soloLimites, tocarFranja, validar, vigenciaCorta,
  type Bloque, type DiaTipo, type EstadoBloque, type FilaDisponibilidad, type Franja, type SemanaTipo, type Tramo, type Ventana,
} from "@/lib/disponibilidad";

// La ventana de TRU: lunes a sábado 08:30–20:15; domingo 10:00–18:15.
const TRU: Ventana[] = [
  ...[1, 2, 3, 4, 5, 6].map((dia) => ({ dia, abre: "08:30:00", cierra: "20:15:00" })),
  { dia: 0, abre: "10:00:00", cierra: "18:15:00" },
];

describe("la semana tipo y los bloques", () => {
  it("ida y vuelta: lo que se guarda se vuelve a dibujar igual", () => {
    const s = semanaVacia();
    s[2] = { modo: "horas", tramos: [{ desde: "08:30", hasta: "14:00", estado: "no_puede" }] };
    s[0] = { modo: "prefiere_no", tramos: [] };
    const exc = [{ fecha: "2026-11-15", desde: null, hasta: null, estado: "no_puede" as const }];
    const bloques = aBloques(s, exc);
    expect(bloques).toEqual([
      { dia_semana: 2, desde: "08:30", hasta: "14:00", estado: "no_puede" },
      { dia_semana: 0, desde: null, hasta: null, estado: "prefiere_no" },
      { fecha: "2026-11-15", desde: null, hasta: null, estado: "no_puede" },
    ]);
    // Como vuelven de la base: con segundos.
    const devuelta = desdeBloques(bloques.map((b) => ({ ...b, desde: b.desde && `${b.desde}:00`, hasta: b.hasta && `${b.hasta}:00` })));
    expect(devuelta.semana).toEqual(s);
    expect(devuelta.excepciones).toEqual(exc);
  });

  it("sin nada marcado no hay restricciones", () => {
    expect(aBloques(semanaVacia(), [])).toEqual([]);
    expect(aBloques(semanaVacia(), [])).toEqual([]);
  });
});

describe("los atajos", () => {
  it("«Solo mañanas» deja libre el bloque de mañana, que termina 14:15: no puedo desde las 14:30", () => {
    const s = aplicarAtajo(semanaVacia(), "solo_mananas");
    for (let d = 0; d < 7; d++) expect(s[d].tramos).toEqual([{ desde: "14:30", hasta: "24:00", estado: "no_puede" }]);
  });
  it("«Solo tardes» deja libre el bloque de tarde, que empieza 14:00", () => {
    const s = aplicarAtajo(semanaVacia(), "solo_tardes");
    expect(s[3].tramos).toEqual([{ desde: "06:00", hasta: "14:00", estado: "no_puede" }]);
  });
  it("«No domingos» y después «Solo mañanas» se suman; «Puedo todo» limpia", () => {
    const s = aplicarAtajo(aplicarAtajo(semanaVacia(), "no_domingos"), "solo_mananas");
    expect(s[0]).toEqual({ modo: "no_puede", tramos: [] });
    expect(s[1].modo).toBe("horas");
    expect(aBloques(aplicarAtajo(s, "puedo_todo"), [])).toEqual([]);
  });
  it("las horas del selector van de 06:00 a 24:00, de media en media hora", () => {
    const o = opcionesHora();
    expect(o[0]).toBe("06:00");
    expect(o[o.length - 1]).toBe("24:00");
    expect(o).toContain("14:00");
    expect(o).not.toContain("14:15");
  });
});

describe("validar, igual que la base", () => {
  it("dos tramos del mismo día que se cruzan", () => {
    const s = semanaVacia();
    s[1] = { modo: "horas", tramos: [
      { desde: "08:30", hasta: "12:00", estado: "no_puede" },
      { desde: "11:00", hasta: "13:00", estado: "prefiere_no" },
    ] };
    expect(validar(s, [])).toContain("se cruzan");
  });
  it("un tramo al revés", () => {
    const s = semanaVacia();
    s[1] = { modo: "horas", tramos: [{ desde: "12:00", hasta: "10:00", estado: "no_puede" }] };
    expect(validar(s, [])).toContain("termina antes de empezar");
  });
  it("tocarse no es cruzarse", () => {
    const s = semanaVacia();
    s[1] = { modo: "horas", tramos: [
      { desde: "08:30", hasta: "12:00", estado: "no_puede" },
      { desde: "12:00", hasta: "13:00", estado: "prefiere_no" },
    ] };
    expect(validar(s, [])).toBeNull();
  });
  it("una fecha con «todo el día» y además un tramo", () => {
    expect(validar(semanaVacia(), [
      { fecha: "2026-11-15", desde: null, hasta: null, estado: "no_puede" },
      { fecha: "2026-11-15", desde: "10:00", hasta: "11:00", estado: "no_puede" },
    ])).toContain("todo el día");
  });
});

describe("las horas libres contra la jornada", () => {
  it("toda la ventana de TRU: 6 × 11.75 + 8.25 = 78.75 h", () => {
    expect(horasDisponibles(semanaVacia(), TRU)).toBeCloseTo(78.75);
  });
  it("solo mañanas: cada día queda de que abre a las 14:30", () => {
    // 6 × 6 (08:30–14:30) + 4.5 (10:00–14:30) = 40.5
    expect(horasDisponibles(aplicarAtajo(semanaVacia(), "solo_mananas"), TRU)).toBeCloseTo(40.5);
  });
  it("«prefiero no» sigue contando como disponible; «no puedo» no", () => {
    const s = semanaVacia();
    s[0] = { modo: "prefiere_no", tramos: [] };
    expect(horasDisponibles(s, TRU)).toBeCloseTo(78.75);
    s[0] = { modo: "no_puede", tramos: [] };
    expect(horasDisponibles(s, TRU)).toBeCloseTo(70.5);
  });
  it("sin ventana no se mide, y el aviso solo sale si no alcanza", () => {
    expect(horasDisponibles(semanaVacia(), [])).toBeNull();
    expect(avisoDeHoras(37, 45)).toBe(
      "Te quedan 37 h a la semana y tu jornada es de 45 h. Tu líder de equipo lo va a conversar contigo.");
    expect(avisoDeHoras(50, 45)).toBeNull();
    expect(avisoDeHoras(30, null)).toBeNull();
    expect(avisoDeHoras(32.5, 45, "ella")).toBe("Le quedan 32,5 h a la semana y su jornada es de 45 h.");
  });
});

describe("en palabras", () => {
  it("dice qué no puede, qué prefiere no y las fechas", () => {
    const s = semanaVacia();
    s[2] = { modo: "horas", tramos: [{ desde: "08:30", hasta: "14:00", estado: "no_puede" }] };
    s[4] = { modo: "horas", tramos: [{ desde: "08:30", hasta: "14:00", estado: "no_puede" }] };
    s[0] = { modo: "prefiere_no", tramos: [] };
    expect(resumenEnPalabras(s, [{ fecha: "2026-11-15", desde: "16:00", hasta: "20:00", estado: "no_puede" }])).toEqual([
      "No puedes: los martes y jueves de 08:30 a 14:00.",
      "Prefieres no: los domingos todo el día.",
      "Además: el 15 nov no puedes de 16:00 a 20:00.",
    ]);
  });
  it("en el panel habla de ella, y sin nada dice que puede todo", () => {
    expect(resumenEnPalabras(semanaVacia(), [], "ella")).toEqual(["Puede cualquier día y hora."]);
    const s = semanaVacia();
    s[6] = { modo: "no_puede", tramos: [] };
    expect(resumenEnPalabras(s, [], "ella")).toEqual(["No puede: los sábados todo el día."]);
  });
});


describe("en corto, para leer de un vistazo", () => {
  const corto = (...a: Parameters<typeof resumenCorto>) => resumenCorto(...a).map((l) => `${l.verbo}: ${l.partes.join(", ")}`);
  const horas = (desde: string, hasta: string, estado: "no_puede" | "prefiere_no" | "prefiere_trabajar" = "no_puede") => ({ modo: "horas" as const, tramos: [{ desde, hasta, estado }] });
  const fecha = (f: string, desde: string | null = null, hasta: string | null = null) => ({ fecha: f, desde, hasta, estado: "no_puede" as const });

  it("junta la semana y las fechas en una línea por estado", () => {
    const s = { ...semanaVacia(), 1: horas("14:30", "24:00"), 2: horas("14:30", "24:00"), 3: horas("14:30", "18:00"), 5: horas("08:30", "12:00", "prefiere_no") };
    expect(corto(s, [fecha("2027-01-12", "06:00", "14:00")])).toEqual([
      "No puedes: lun y mar desde 14:30, mié 14:30–18:00, 12 ene antes de 14:00",
      "Prefieres no: vie 8:30–12:00",
    ]);
  });
  it("el día entero se dice entero, y sin nada marcado también", () => {
    expect(corto({ ...semanaVacia(), 6: { modo: "no_puede", tramos: [] } }, [], "ella")).toEqual(["No puede: sáb todo el día"]);
    expect(corto(semanaVacia(), [], "ella")).toEqual(["Puede: cualquier día y hora"]);
    expect(corto(aplicarAtajo(semanaVacia(), "solo_mananas"), [])).toEqual(["No puedes: todos los días desde 14:30"]);
  });
  it("un viaje se dice de punta a punta, y dos fechas sueltas, una por una", () => {
    const viaje = ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"].map((f) => fecha(f));
    expect(corto(semanaVacia(), [...viaje].reverse())).toEqual(["No puedes: 30 dic al 2 ene todo el día"]);
    expect(corto(semanaVacia(), [fecha("2027-01-10"), fecha("2027-01-11"), fecha("2027-01-20")])).toEqual(["No puedes: 10 ene, 11 ene y 20 ene todo el día"]);
    expect(corto(semanaVacia(), ["2027-01-10", "2027-01-11", "2027-01-12"].map((f) => fecha(f)))).toEqual(["No puedes: 10 al 12 ene todo el día"]);
  });
  it("dice lo mismo que en palabras: cada estado, cada día y cada fecha están en las dos", () => {
    const s = { ...semanaVacia(), 0: { modo: "no_puede" as const, tramos: [] }, 4: { modo: "horas" as const, tramos: [
      { desde: "06:00", hasta: "10:00", estado: "no_puede" as const }, { desde: "15:00", hasta: "17:00", estado: "prefiere_trabajar" as const }] } };
    expect(resumenEnPalabras(s, [fecha("2027-01-12")])).toEqual([
      "No puedes: los jueves antes de las 10:00 y los domingos todo el día.", "Prefieres trabajar: los jueves de 15:00 a 17:00.", "Además: el 12 ene no puedes todo el día."]);
    expect(corto(s, [fecha("2027-01-12")])).toEqual(["No puedes: jue antes de 10:00, dom todo el día, 12 ene todo el día", "Prefieres trabajar: jue 15:00–17:00"]);
  });
  it("desde cuándo vale", () => {
    expect([vigenciaCorta("2027-01-01", null), vigenciaCorta("2027-01-01", "2027-01-31"), vigenciaCorta("2026-12-28", "2027-01-03"), vigenciaCorta("2027-01-05", "2027-01-05")])
      .toEqual(["Desde el 1 ene", "Del 1 al 31 ene", "Del 28 dic al 3 ene", "Solo el 5 ene"]);
  });
});

describe("copiar un día a los demás", () => {
  it("repite el modo y los tramos en los siete días, sin compartir referencias", () => {
    const s = semanaVacia();
    s[1] = { modo: "horas", tramos: [{ desde: "14:00", hasta: "18:30", estado: "no_puede" }] };
    s[3] = { modo: "no_puede", tramos: [] };
    const c = copiarDia(s, 1);
    for (let d = 0; d < 7; d++) expect(c[d]).toEqual(s[1]);
    c[2].tramos[0].desde = "09:00";
    expect(c[1].tramos[0].desde).toBe("14:00");
    expect(s[3].modo).toBe("no_puede"); // la semana de entrada no se toca
  });
});

describe("el motivo del registro (0589)", () => {
  it("es la misma lista que el CHECK de la base, en el mismo orden", async () => {
    const { readFileSync, readdirSync } = await import("node:fs");
    const { join } = await import("node:path");
    const { MOTIVOS_REGISTRO } = await import("@/lib/disponibilidad");
    const dir = join(__dirname, "..", "supabase", "migrations");
    const sql = readFileSync(join(dir, readdirSync(dir).find((f) => f.startsWith("0589_"))!), "utf8");
    const enSql = sql.match(/registro_motivo in \(\s*([^)]*)\)/)![1].match(/'([a-z_]+)'/g)!.map((x) => x.slice(1, -1));
    expect(MOTIVOS_REGISTRO.map((m) => m.valor)).toEqual(enSql);
  });
  it("«Otro» se muestra con lo que escribió; los demás con su etiqueta", async () => {
    const { textoMotivoRegistro } = await import("@/lib/disponibilidad");
    expect(textoMotivoRegistro("otro", "Lo dejó en el cuaderno")).toBe("Lo dejó en el cuaderno");
    expect(textoMotivoRegistro("en_persona")).toBe("Me lo dijo en persona");
    expect(textoMotivoRegistro(null)).toBeNull();
  });
});

// Ya no se envía (0656), pero lo guardado mientras valió se sigue leyendo en el historial.
describe("«prefiero trabajar» (0591), lo que quedó guardado", () => {
  it("ida y vuelta: unas horas de un día, como se guardan y como se dibujan", () => {
    const s = semanaVacia();
    s[4] = { modo: "horas", tramos: [{ desde: "14:00", hasta: "18:30", estado: "prefiere_trabajar" }] };
    const bloques = aBloques(s, []);
    expect(bloques).toEqual([{ dia_semana: 4, desde: "14:00", hasta: "18:30", estado: "prefiere_trabajar" }]);
    const devuelta = desdeBloques(bloques.map((b) => ({ ...b, desde: b.desde && `${b.desde}:00`, hasta: b.hasta && `${b.hasta}:00` })));
    expect(devuelta.semana).toEqual(s);
  });

  it("si la base trae un día entero que prefiere trabajar, se dibuja como un horario que cubre el día", () => {
    const { semana, excepciones } = desdeBloques([
      { dia_semana: 2, desde: null, hasta: null, estado: "prefiere_trabajar" },
      { fecha: "2026-11-15", desde: null, hasta: null, estado: "prefiere_trabajar" },
      { fecha: "2026-11-16", desde: null, hasta: null, estado: "no_puede" },
    ]);
    const [primera, ultima] = [opcionesHora()[0], opcionesHora().at(-1)];
    expect(semana[2]).toEqual({ modo: "horas", tramos: [{ desde: primera, hasta: ultima, estado: "prefiere_trabajar" }] });
    expect(excepciones).toEqual([
      { fecha: "2026-11-15", desde: primera, hasta: ultima, estado: "prefiere_trabajar" },
      { fecha: "2026-11-16", desde: null, hasta: null, estado: "no_puede" },
    ]);
  });

  it("no resta horas disponibles", () => {
    const s = semanaVacia();
    s[4] = { modo: "horas", tramos: [{ desde: "14:00", hasta: "18:30", estado: "prefiere_trabajar" }] };
    expect(horasDisponibles(s, TRU)).toBe(horasDisponibles(semanaVacia(), TRU));
  });

  it("se dice en palabras, en las dos voces y también en una fecha puntual", () => {
    const s = semanaVacia();
    s[2] = { modo: "no_puede", tramos: [] };
    s[6] = { modo: "horas", tramos: [{ desde: "10:00", hasta: "14:00", estado: "prefiere_trabajar" }] };
    const exc = [{ fecha: "2026-11-15", desde: "16:00", hasta: "20:00", estado: "prefiere_trabajar" as const }];
    expect(resumenEnPalabras(s, exc, "tu")).toEqual([
      "No puedes: los martes todo el día.",
      "Prefieres trabajar: los sábados de 10:00 a 14:00.",
      "Además: el 15 nov prefieres trabajar de 16:00 a 20:00.",
    ]);
    expect(resumenEnPalabras(s, [], "ella")[1]).toBe("Prefiere trabajar: los sábados de 10:00 a 14:00.");
  });

  it("los estados y motivos de la web son los mismos que los CHECK de la 0591", async () => {
    const { readFileSync, readdirSync } = await import("node:fs");
    const { join } = await import("node:path");
    const dir = join(__dirname, "..", "supabase", "migrations");
    const sql = readFileSync(join(dir, readdirSync(dir).find((f) => f.startsWith("0591_"))!), "utf8");
    const lista = (re: RegExp) => sql.match(re)![1].match(/'([a-z_]+)'/g)!.map((x) => x.slice(1, -1));
    expect(lista(/disponibilidad_bloque_estado_valido\s+check \(estado in \(([^)]*)\)\)/)).toEqual([...ESTADOS_DE_TRAMO]);
    expect(lista(/disponibilidad_motivo_valido\s+check \(motivo in \(([^)]*)\)\)/)).toEqual(MOTIVOS.map((m) => m.valor));
  });
});

describe("solo límites con sustento (0656)", () => {
  const sql0656 = async () => {
    const { readFileSync, readdirSync } = await import("node:fs");
    const { join } = await import("node:path");
    const dir = join(__dirname, "..", "supabase", "migrations");
    return readFileSync(join(dir, readdirSync(dir).find((f) => f.startsWith("0656_"))!), "utf8");
  };
  const lista = (sql: string, re: RegExp) => sql.match(re)![1].match(/'([a-z_]+)'/g)!.map((x) => x.slice(1, -1)).sort();

  it("los motivos que se eligen son los cuatro que acepta la base, y ninguno es «Otro» ni una preferencia", async () => {
    const web = LIMITES.map((m) => m.valor).sort();
    expect(web).toEqual(["estudios", "hijos", "otro_trabajo", "salud"]);
    const sql = await sql0656();
    expect(lista(sql, /p_motivo not in \(([^)]*)\)/)).toEqual(web);
    // Y el cierre de las que esperaban usa la misma lista: si no, cerraría una válida.
    expect(lista(sql, /and \(tipo = 'total' or motivo not in \(([^)]*)\)/)).toEqual(web);
  });
  it("lo que se responde por la constancia es lo que acepta la base", async () => {
    expect(lista(await sql0656(), /sustento is null or sustento in \(([^)]*)\)/)).toEqual(SUSTENTOS.map((s) => s.valor).sort());
  });
  it("de los guardados antes, solo cuenta lo que no puede", () => {
    const bloques: Bloque[] = [
      { dia_semana: 1, desde: null, hasta: null, estado: "no_puede" }, { dia_semana: 2, desde: "08:00", hasta: "14:00", estado: "prefiere_trabajar" },
      { dia_semana: 0, desde: null, hasta: null, estado: "prefiere_no" },
    ];
    expect(soloLimites(bloques)).toEqual([bloques[0]]);
  });
  it("el fin máximo es la misma cuenta que hace Postgres, también a fin de mes", () => {
    expect(finMaximo("2027-01-01", 6)).toBe("2027-07-01");
    expect(finMaximo("2026-08-31", 6)).toBe("2027-02-28");
    expect([enMeses(1), enMeses(6)]).toEqual(["1 mes", "6 meses"]);
  });
});

describe("tocar media jornada y deslizar horas", () => {
  const R = rangoVisible(TRU);
  const puedo: DiaTipo = { modo: "puede", tramos: [] };
  const noPuedo: DiaTipo = { modo: "no_puede", tramos: [] };
  // Los dos bloques de la tienda (14:15 y 14:00 no caen en media hora: por eso se pisan).
  const choca = (d: DiaTipo, ini: number, fin: number) =>
    d.modo === "no_puede" || d.tramos.some((t) => t.estado === "no_puede"
      && Number(t.desde.slice(0, 2)) * 60 + Number(t.desde.slice(3)) < fin && Number(t.hasta.slice(0, 2)) * 60 + Number(t.hasta.slice(3)) > ini);
  const MANANA = [7 * 60 + 45, 14 * 60 + 15] as const, TARDE = [14 * 60, 20 * 60 + 45] as const;

  it("marcar la tarde no quita el bloque de la mañana, ni al revés", () => {
    const sinTarde = tocarFranja(puedo, "tarde", "no_puede", R);
    expect(choca(sinTarde, ...MANANA)).toBe(false);
    expect(choca(sinTarde, ...TARDE)).toBe(true);
    const sinManana = tocarFranja(puedo, "manana", "no_puede", R);
    expect(choca(sinManana, ...TARDE)).toBe(false);
    expect(choca(sinManana, ...MANANA)).toBe(true);
  });
  it("las dos mitades, en cualquier orden, son «todo el día»; quitar una deja la otra bien", () => {
    for (const [a, b] of [["manana", "tarde"], ["tarde", "manana"]] as [Franja, Franja][]) {
      expect(tocarFranja(tocarFranja(puedo, a, "no_puede", R), b, "no_puede", R)).toEqual(noPuedo);
      expect(tocarFranja(noPuedo, a, "no_puede", R)).toEqual(tocarFranja(puedo, b, "no_puede", R));
    }
  });
  it("un «No puedo» en una mitad nunca prohíbe el turno de la otra, se toque en el orden que se toque", () => {
    for (const otro of ["prefiere_no", "prefiere_trabajar"] as EstadoBloque[]) for (const primero of ["bloqueo", "gusto"]) for (const f of ["manana", "tarde"] as Franja[]) {
      const otra: Franja = f === "manana" ? "tarde" : "manana";
      const pasos: [Franja, EstadoBloque][] = [[f, "no_puede"], [otra, otro]];
      const d = (primero === "bloqueo" ? pasos : [...pasos].reverse()).reduce((x, [g, e]) => tocarFranja(x, g, e, R), puedo);
      expect(choca(d, ...(f === "manana" ? TARDE : MANANA)), `${f} no puede, ${otra} ${otro}, primero ${primero}`).toBe(false);
      expect(choca(d, ...(f === "manana" ? MANANA : TARDE))).toBe(true);
    }
  });
  it("deslizar justo una mitad es esa mitad: pasarse de la raya no prohíbe el otro turno", () => {
    expect(rangoDeslizado(R.abre, 14 * 60, R)).toEqual({ desde: 360, hasta: 840 });
    expect(rangoDeslizado(R.cierra - 30, 14 * 60, R)).toEqual({ desde: 870, hasta: 1440 });
    expect(deslizar(tocarFranja(puedo, "tarde", "no_puede", R), R.abre, 14 * 60, "no_puede", R)).toEqual(noPuedo);
  });
  it("deslizar una mitad deja lo mismo que tocarla, también al borrar y con los otros pinceles", () => {
    const manana = [R.abre, 14 * 60] as const, tarde = [R.cierra - 30, 14 * 60] as const;
    for (const [f, [a, b]] of [["manana", manana], ["tarde", tarde]] as const) {
      expect(deslizar(noPuedo, a, b, null, R), `borrar ${f}`).toEqual(tocarFranja(noPuedo, f, "no_puede", R));
      for (const e of ["prefiere_no", "prefiere_trabajar"] as const) expect(deslizar(noPuedo, a, b, e, R)).toEqual(tocarFranja(noPuedo, f, e, R));
    }
    expect(choca(deslizar(noPuedo, ...manana, null, R), ...MANANA)).toBe(false);
    expect(choca(deslizar(noPuedo, ...tarde, null, R), ...TARDE)).toBe(false);
  });
  it("tocar una mitad no le quita nada a un «No puedo» de la otra: si pisa el relevo, se pregunta", () => {
    const clase = pintar(puedo, 14 * 60, 16 * 60, "no_puede"), viaje = pintar(puedo, 10 * 60, 14 * 60 + 30, "no_puede");
    expect(tocarFranja(clase, "manana", "prefiere_trabajar", R).tramos).toContainEqual({ desde: "14:00", hasta: "16:00", estado: "no_puede" });
    expect(pisaElRelevo(tocarFranja(clase, "manana", "prefiere_trabajar", R), R)).toBe("manana");
    expect(tocarFranja(viaje, "tarde", "prefiere_no", R).tramos).toContainEqual({ desde: "10:00", hasta: "14:30", estado: "no_puede" });
    expect(pisaElRelevo(tocarFranja(viaje, "tarde", "prefiere_no", R), R)).toBe("tarde");
  });
  it("un «No puedo» justo en el relevo no se borra al marcar a los dos lados", () => {
    const recoge = pintar(puedo, 14 * 60, 14 * 60 + 30, "no_puede");
    const d = deslizar(deslizar(recoge, 12 * 60, 13 * 60 + 30, "prefiere_no", R), 14 * 60 + 30, 16 * 60 + 30, "prefiere_no", R);
    expect(d.tramos.map((t) => `${t.desde} ${t.estado}`)).toEqual(["12:00 prefiere_no", "14:00 no_puede", "14:30 prefiere_no"]);
  });
  it("«Solo mañanas» guardado con el corte viejo se detecta y se suelta; lo nuevo no avisa", () => {
    const vieja: DiaTipo = { modo: "horas", tramos: [{ desde: "14:00", hasta: "21:00", estado: "no_puede" }] };
    expect(pisaElRelevo(vieja, R)).toBe("manana");
    expect(choca(vieja, ...MANANA)).toBe(true);
    expect(choca(soltarRelevo(vieja), ...MANANA)).toBe(false);
    for (const d of [soltarRelevo(vieja), noPuedo, ...(["solo_mananas", "solo_tardes", "no_domingos"] as const).map((a) => aplicarAtajo(semanaVacia(), a)[0])])
      expect(pisaElRelevo(d, R)).toBeNull();
    // Si esa mitad ya no se puede por otra cosa, no hay nada que preguntar.
    expect(pisaElRelevo(vieja, R, noPuedo)).toBeNull();
  });
  it("«Horas exactas»: al revés se corre entero, y si pisa a otro manda el que se tocó", () => {
    const t: Tramo = { desde: "10:00", hasta: "12:00", estado: "no_puede" };
    expect(ajustarTramo(t, { desde: "16:00" })).toEqual({ ...t, desde: "16:00", hasta: "18:00" });
    expect(ajustarTramo(t, { hasta: "08:00" })).toEqual({ ...t, desde: "06:00", hasta: "08:00" });
    expect(ajustarTramo(ajustarTramo(t, { desde: "06:00" }), { hasta: "24:00" })).toEqual({ ...t, desde: "06:00", hasta: "24:00" });
    const otro: Tramo = { desde: "14:00", hasta: "16:00", estado: "prefiere_no" };
    expect(diaDeFilas([{ ...t, hasta: "15:00" }, otro], 0).tramos).toEqual([{ ...t, hasta: "15:00" }, { ...otro, desde: "15:00" }]);
    expect(diaDeFilas([{ ...t, hasta: "15:00" }, otro], 1).tramos).toEqual([{ ...t, hasta: "14:00" }, otro]);
    expect(diaDeFilas([{ desde: "06:00", hasta: "24:00", estado: "no_puede" }])).toEqual(noPuedo);
  });
  it("«Horas exactas»: mover un horario en dos pasos no se come al de al lado", () => {
    let filas: Tramo[] = [{ desde: "08:00", hasta: "10:00", estado: "no_puede" }, { desde: "12:00", hasta: "14:00", estado: "no_puede" }];
    for (const cambio of [{ desde: "10:00" }, { hasta: "11:00" }]) filas = [ajustarTramo(filas[0], cambio), filas[1]];
    expect(diaDeFilas(filas, 0).tramos).toEqual([{ desde: "10:00", hasta: "11:00", estado: "no_puede" }, { desde: "12:00", hasta: "14:00", estado: "no_puede" }]);
  });
  it("tocar dos veces deja el día como estaba", () => {
    for (const e of ["no_puede", "prefiere_no"] as const) expect(tocarDia(tocarDia(puedo, e, R), e, R)).toEqual(puedo);
    for (const f of ["manana", "tarde"] as Franja[]) for (const e of ESTADOS_DE_TRAMO)
      expect(tocarFranja(tocarFranja(puedo, f, e, R), f, e, R)).toEqual(puedo);
  });
  it("lo guardado antes con el corte de las 14:00 se reconoce como la tarde entera y no se toca al abrirlo", () => {
    const viejo: DiaTipo = { modo: "horas", tramos: [{ desde: "14:00", hasta: "21:00", estado: "no_puede" }] };
    expect(estadoDeFranja(viejo, "tarde", R)).toBe("no_puede");
    expect(estadoDeFranja(viejo, "manana", R)).toBe("puede");
    expect(tocarFranja(viejo, "tarde", "no_puede", R)).toEqual(puedo);
  });
  it("deslizar recorta lo que había y limpiar deja el hueco", () => {
    const d = pintar(noPuedo, 10 * 60, 12 * 60, null);
    expect(d.tramos).toEqual([
      { desde: "06:00", hasta: "10:00", estado: "no_puede" }, { desde: "12:00", hasta: "24:00", estado: "no_puede" }]);
    expect(pintar(d, 10 * 60, 12 * 60, "no_puede")).toEqual(noPuedo);
    expect(pintar(d, 10 * 60, 12 * 60, "prefiere_no").tramos.map((t) => t.estado)).toEqual(["no_puede", "prefiere_no", "no_puede"]);
  });
  it("llegar al borde es «desde que abre» o «hasta el cierre», en los dos sentidos", () => {
    expect(rangoDeslizado(600, 690, R)).toEqual({ desde: 600, hasta: 720 });
    expect(rangoDeslizado(690, 600, R)).toEqual({ desde: 600, hasta: 720 });
    expect(rangoDeslizado(R.cierra - 30, 960, R)).toEqual({ desde: 960, hasta: 1440 });
    expect(rangoDeslizado(R.abre, R.abre, R)).toEqual({ desde: 360, hasta: R.abre + 30 });
  });
  it("aunque se toque y deslice al azar, nunca sale algo que la base rechace", () => {
    let n = 7;
    const azar = (k: number) => (n = (n * 1103515245 + 12345) % 2147483648) % k;
    let d = puedo;
    const pinceles: (EstadoBloque | null)[] = [...ESTADOS_DE_TRAMO, null];
    for (let i = 0; i < 3000; i++) {
      const horas = opcionesHora();
      const que = azar(4), n = tramosDe(d).length;
      if (que === 0) d = tocarFranja(d, azar(2) ? "manana" : "tarde", ESTADOS_DE_TRAMO[azar(3)], R);
      else if (que === 1 && n > 0) {
        const i = azar(n), filas = tramosDe(d);
        d = diaDeFilas(filas.map((t, j) => (j !== i ? t : ajustarTramo(t, azar(2) ? { desde: horas[azar(horas.length - 1)] } : { hasta: horas[1 + azar(horas.length - 1)] }))), i);
      } else {
        const celdas = (R.cierra - R.abre) / 30;
        d = deslizar(d, R.abre + azar(celdas) * 30, R.abre + azar(celdas) * 30, pinceles[azar(4)], R);
      }
      expect(validar({ ...semanaVacia(), 1: d }, [])).toBeNull();
      expect(d.modo === "horas").toBe(d.tramos.length > 0);
      const s = { ...semanaVacia(), 1: d };
      expect(desdeBloques(aBloques(s, [])).semana[1]).toEqual(d); // guardar y volver a abrir no cambia nada
    }
  });
});

describe("las fechas distintas y desde cuándo rige", () => {
  const puedo: DiaTipo = { modo: "puede", tramos: [] };
  it("una fecha va y vuelve, y «Puedo» la quita", () => {
    const R = rangoVisible([]);
    const d = tocarFranja({ modo: "puede", tramos: [] }, "tarde", "no_puede", R);
    const xs = conFecha([], "2027-01-12", d);
    expect(xs).toEqual([{ fecha: "2027-01-12", desde: "14:30", hasta: "24:00", estado: "no_puede" }]);
    expect(diaDeFecha(xs, "2027-01-12")).toEqual(d);
    expect(conFecha(xs, "2027-01-12", { modo: "no_puede", tramos: [] })).toEqual([{ fecha: "2027-01-12", desde: null, hasta: null, estado: "no_puede" }]);
    expect(conFecha(xs, "2027-01-12", { modo: "puede", tramos: [] })).toEqual([]);
  });
  it("en una fecha también vale lo de la semana: se junta para mostrarla, y pesa lo más restrictivo", () => {
    const examen = pintar(puedo, 600, 720, "no_puede");
    expect(diaEnPalabras(juntar(examen, { modo: "prefiere_no", tramos: [] }), "tu"))
      .toBe("prefieres no antes de las 10:00, no puedes de 10:00 a 12:00 y prefieres no desde las 12:00");
    const sinTardes = aplicarAtajo(semanaVacia(), "solo_mananas")[1];
    expect(juntar(puedo, sinTardes)).toEqual(sinTardes);
    expect(diaEnPalabras(puedo, "ella")).toBe("puede todo el día");
  });
  it("más de 60 horarios se dicen antes de enviar, no después", () => {
    const xs = Array.from({ length: 31 }, (_, i) => `2027-01-${String(i + 1).padStart(2, "0")}`)
      .flatMap((fecha) => [["08:00", "10:00"], ["16:00", "18:00"]].map(([desde, hasta]) => ({ fecha, desde, hasta, estado: "no_puede" as const })));
    expect(validar(semanaVacia(), xs)).toContain("entran 60");
    expect(validar(semanaVacia(), xs.slice(0, 60))).toBeNull();
  });
  it("lo que cae fuera de la vigencia no se envía", () => {
    const xs = ["2026-12-30", "2027-01-05", "2027-03-01"].map((fecha) => ({ fecha, desde: null, hasta: null, estado: "no_puede" as const }));
    expect(dentroDeVigencia(xs, "2027-01-01", "2027-01-31").map((x) => x.fecha)).toEqual(["2027-01-05"]);
    expect(dentroDeVigencia(xs, "2027-01-01", null)).toHaveLength(2);
  });
  it("a una semana o menos de fin de mes propone el mes siguiente: el que ya está armado no se mueve", () => {
    expect(desdeSugerido("2026-12-27")).toBe("2027-01-01");
    expect(desdeSugerido("2026-12-23")).toBe("2026-12-23");
    expect(desdeSugerido("2027-02-21")).toBe("2027-03-01");
    expect(desdeSugerido("2027-01-10")).toBe("2027-01-10");
  });
  it("las palabras juntan los días iguales y no dicen «hasta las 24:00»", () => {
    expect(resumenEnPalabras(aplicarAtajo(semanaVacia(), "solo_mananas"), [])).toEqual(["No puedes: todos los días desde las 14:30."]);
    expect(resumenEnPalabras(aplicarAtajo(aplicarAtajo(semanaVacia(), "no_domingos"), "solo_tardes"), []))
      .toEqual(["No puedes: los lunes, martes, miércoles, jueves, viernes y sábados antes de las 14:00 y los domingos todo el día."]);
  });
});

describe("lo guardado: qué rige, qué viene, qué espera y qué se pierde", () => {
  const HOY = "2026-12-27";
  const martesTarde: Bloque[] = [{ dia_semana: 2, desde: "14:30:00", hasta: "24:00:00", estado: "no_puede" }];
  let n = 0;
  const fila = (x: Partial<FilaDisponibilidad>): FilaDisponibilidad => ({
    id: `f${++n}`, estado: "aprobada", creada_at: `2026-12-01T10:00:${String(n % 60).padStart(2, "0")}Z`, motivo: "estudios", nota: null,
    vigente_desde: "2026-10-01", vigente_hasta: null, horario_fijo: false, disponibilidad_bloques: martesTarde, ...x,
  });
  const nueva = (semana: SemanaTipo, desde: string, hasta: string | null = null) => ({ semana, excepciones: [], desde, hasta });

  it("todas las aprobadas por empezar, no solo la primera", () => {
    const rige = fila({ vigente_hasta: "2026-12-31" }), enero = fila({ vigente_desde: "2027-01-01", vigente_hasta: "2027-01-31" }), febrero = fila({ vigente_desde: "2027-02-01" });
    const q = queHay([febrero, rige, enero], HOY);
    expect([q.vigente, ...q.proximas]).toEqual([rige, enero, febrero]);
    expect(queHay([febrero, rige, enero], "2027-01-15").vigente).toBe(enero);
    expect(queHay([fila({ vigente_hasta: "2026-12-26" })], HOY)).toEqual({ vigente: null, proximas: [], pendiente: null, conversar: null, cerrada: null });
  });
  it("«quiere conversarlo» se muestra solo si es lo último que pasó", () => {
    const conversar = fila({ estado: "conversar", creada_at: "2026-12-10T10:00:00Z" });
    expect(queHay([fila({ creada_at: "2026-11-01T10:00:00Z" }), conversar], HOY).conversar).toBe(conversar);
    expect(queHay([fila({ creada_at: "2026-12-20T10:00:00Z" }), conversar], HOY).conversar).toBeNull();
    expect(queHay([fila({ estado: "enviada", creada_at: "2026-12-20T10:00:00Z" }), conversar], HOY).conversar).toBeNull();
  });
  it("el horario fijo lo pone quien aprueba: se parte del que tiene, no de «no»", () => {
    const enviada = fila({ estado: "enviada" });
    expect(tieneHorarioFijo([enviada, fila({ horario_fijo: true })], HOY, HOY)).toBe(true);
    expect(tieneHorarioFijo([enviada], HOY, HOY)).toBe(false);
  });
  it("el horario fijo sale de la que cubre el día en que empezaría lo nuevo, no de la última aprobada", () => {
    const filas = [fila({ horario_fijo: true, vigente_hasta: "2026-12-31" }), fila({ vigente_desde: "2027-01-01", vigente_hasta: "2027-01-31" }), fila({ vigente_desde: "2027-03-01", horario_fijo: true })];
    // Lo que queda de diciembre: el de diciembre, aunque ya haya otra aprobada para enero. Si ya empezó, cuenta hoy.
    expect(tieneHorarioFijo(filas, HOY, HOY)).toBe(true);
    expect(tieneHorarioFijo(filas, "2026-12-01", HOY)).toBe(true);
    expect(tieneHorarioFijo(filas, "2027-01-01", HOY)).toBe(false);
    // Ninguna cubre febrero: la que sigue. Y si tampoco hay otra después, la última que tuvo.
    expect(tieneHorarioFijo(filas, "2027-02-10", HOY)).toBe(true);
    expect(tieneHorarioFijo(filas.slice(0, 1), "2027-01-01", HOY)).toBe(true);
    expect(tieneHorarioFijo(filas.slice(0, 2), "2027-02-10", HOY)).toBe(false);
    // Una que ya terminó no dice nada de lo de ahora.
    expect(tieneHorarioFijo([fila({ horario_fijo: true, vigente_hasta: "2026-12-15" })], HOY, HOY)).toBe(false);
  });
  it("al reabrir vuelve todo: la semana, las fechas, el motivo, hasta cuándo y lo que escribió", () => {
    expect(inicialDe(fila({ id: "x", motivo: "hijos", nota: "Cuido a alguien", vigente_desde: HOY, vigente_hasta: "2027-03-31" }))).toEqual({
      id: "x", semana: { ...semanaVacia(), 2: { modo: "horas", tramos: [{ desde: "14:30", hasta: "24:00", estado: "no_puede" }] } },
      excepciones: [], motivo: "hijos", nota: "Cuido a alguien", desde: HOY, hasta: "2027-03-31", fijo: false,
    });
  });
  it("lo de antes de la 0656 vuelve sin sus preferencias y sin «Otro»: el motivo se elige de nuevo", () => {
    const x = inicialDe(fila({ motivo: "otro", disponibilidad_bloques: [...martesTarde, { dia_semana: 4, desde: "08:00:00", hasta: "14:00:00", estado: "prefiere_trabajar" }] }));
    expect(x.motivo).toBeNull();
    expect(aBloques(x.semana, x.excepciones)).toEqual([{ dia_semana: 2, desde: "14:30", hasta: "24:00", estado: "no_puede" }]);
  });
  it("la que se cerró sin aprobar se dice solo si es lo último que pasó", () => {
    const cerrada = fila({ estado: "cerrada", creada_at: "2026-12-06T10:00:00Z" });
    expect(queHay([cerrada], HOY).cerrada).toBe(cerrada);
    expect(queHay([cerrada, fila({ estado: "enviada", creada_at: "2026-12-29T10:00:00Z" })], HOY).cerrada).toBeNull();
  });
  it("lo temporal nunca se vuelve permanente al reabrirlo", () => {
    const v = (desde: string, hasta: string | null, hoy = HOY) => vigenciaInicial({ desde, hasta }, hoy);
    expect(vigenciaInicial(undefined, HOY)).toEqual({ desde: "2027-01-01", hasta: null });
    expect(v("2027-02-01", "2027-02-10")).toEqual({ desde: "2027-02-01", hasta: "2027-02-10" });
    expect(v("2026-10-01", null)).toEqual({ desde: "2027-01-01", hasta: null });
    expect(v("2026-10-01", "2027-03-31")).toEqual({ desde: "2027-01-01", hasta: "2027-03-31" });
    // Termina antes del día 1 que se propondría: se cambia desde hoy.
    expect(v("2026-10-01", "2026-12-31")).toEqual({ desde: HOY, hasta: "2026-12-31" });
    // Ya terminó: vuelve como algo de un mes.
    expect(v("2026-12-06", "2026-12-15")).toEqual({ desde: "2027-01-01", hasta: "2027-01-31" });
    expect(v("2026-12-06", "2026-12-08", "2026-12-10")).toEqual({ desde: "2026-12-10", hasta: "2026-12-31" });
  });
  it("cuál vale cada día, para dibujar los de antes de que empiece lo nuevo", () => {
    const [rige, enero] = [inicialDe(fila({ vigente_hasta: "2026-12-31" })), inicialDe(fila({ vigente_desde: "2027-01-01" }))];
    expect(laQueRige([rige, enero], "2026-12-30")).toBe(rige);
    expect(laQueRige([rige, enero], "2027-01-01")).toBe(enero);
    expect(laQueRige([enero], "2026-12-30")).toBeNull();
  });
  it("lo que deja de valer: solo lo que se cruza y solo lo que la nueva no dice ya", () => {
    const rige = inicialDe(fila({ vigente_hasta: "2026-12-31" })), enero = inicialDe(fila({ vigente_desde: "2027-01-01" }));
    // Cambiar solo lo que queda de diciembre no toca enero.
    expect(loQueSeQuita(enero, nueva(semanaVacia(), HOY, "2026-12-31"), HOY)).toBeNull();
    expect(loQueSeQuita(rige, nueva(semanaVacia(), "2027-01-01"), HOY)).toBeNull();
    // Sin fecha de fin sí, y dice qué y desde cuándo.
    const q = loQueSeQuita(enero, nueva(semanaVacia(), HOY), HOY)!;
    expect([q.desde, ...resumenEnPalabras(q.semana, q.excepciones)]).toEqual(["2027-01-01", "No puedes: los martes desde las 14:30."]);
    expect(loQueSeQuita(enero, nueva(enero.semana, HOY), HOY)).toBeNull();
    expect(loQueSeQuita(enero, nueva(aplicarAtajo(semanaVacia(), "solo_mananas"), HOY), HOY)).toBeNull();
  });
  it("lo que deja de valer incluye las fechas ya aprobadas, y no las que ya pasaron", () => {
    const rige = inicialDe(fila({ vigente_hasta: "2026-12-31", disponibilidad_bloques: ["2026-12-24", "2026-12-30"].map((fecha) => ({ fecha, desde: null, hasta: null, estado: "no_puede" })) }));
    expect(loQueSeQuita(rige, nueva(semanaVacia(), HOY), HOY)!.excepciones.map((x) => x.fecha)).toEqual(["2026-12-30"]);
    expect(loQueSeQuita(rige, { ...nueva(semanaVacia(), HOY), excepciones: conFecha([], "2026-12-30", { modo: "no_puede", tramos: [] }) }, HOY)).toBeNull();
  });
  it("lo que deja de valer no cuenta lo que ya pasó ni los días de la semana que no caen en el cruce", () => {
    // Rige desde octubre y lo nuevo también dice «desde el 1 de diciembre»: hasta hoy ya no se pierde nada.
    expect(loQueSeQuita(inicialDe(fila({})), nueva(semanaVacia(), "2026-12-01"), HOY)!.desde).toBe(HOY);
    const de = (dias: number[], hasta: string | null) => inicialDe(fila({ vigente_hasta: hasta, disponibilidad_bloques: dias.map((dia_semana) => ({ dia_semana, desde: null, hasta: null, estado: "no_puede" })) }));
    // Del domingo 27 al jueves 31 hay un martes y ningún viernes.
    const q = loQueSeQuita(de([2, 5], "2026-12-31"), nueva(semanaVacia(), HOY), HOY)!;
    expect(resumenEnPalabras(q.semana, q.excepciones)).toEqual(["No puedes: los martes todo el día."]);
    expect(loQueSeQuita(de([5], "2026-12-31"), nueva(semanaVacia(), HOY), HOY)).toBeNull();
    expect(loQueSeQuita(de([5], null), nueva(semanaVacia(), HOY, "2026-12-31"), HOY)).toBeNull();
    // El único martes del cruce ya lo marcó como fecha: no se pierde nada. Con otro martes más adelante, sí.
    const elMartes = conFecha([], "2026-12-29", { modo: "no_puede", tramos: [] });
    expect(loQueSeQuita(de([2], "2026-12-31"), { ...nueva(semanaVacia(), HOY), excepciones: elMartes }, HOY)).toBeNull();
    expect(loQueSeQuita(de([2], "2027-01-05"), { ...nueva(semanaVacia(), HOY), excepciones: elMartes }, HOY)).not.toBeNull();
    // Marcó solo la mañana de ese martes: se pierde la tarde.
    const manana = conFecha([], "2026-12-29", { modo: "horas", tramos: [{ desde: "05:00", hasta: "14:00", estado: "no_puede" }] });
    const tarde = loQueSeQuita(de([2], "2026-12-31"), { ...nueva(semanaVacia(), HOY), excepciones: manana }, HOY)!;
    expect(resumenEnPalabras(tarde.semana, [])).toEqual(["No puedes: los martes desde las 14:00."]);
  });
  it("lo que no vuelve cuando la nueva termina: también si mientras rige no se pierde nada", () => {
    const rige = inicialDe(fila({}));
    // Más estricta hasta fin de mes: mientras rige no se pierde nada, y después el martes desaparece para siempre.
    const todoMartes = { ...semanaVacia(), 2: { modo: "no_puede" as const, tramos: [] } };
    const n = nueva(todoMartes, HOY, "2026-12-31");
    expect(loQueSeQuita(rige, n, HOY)).toBeNull();
    expect(loQueNoVuelve([rige], n, HOY)!.desde).toBe("2027-01-01");
    expect(avisosAlAprobar([rige], n, HOY, "ella")).toEqual(["Después del 31 dic no vuelve lo que tiene aprobado: «No puede: los martes desde las 14:30.»"]);
    expect(loDeDespues([rige], n, "ella")).toBe("Después queda sin límites.");
    // Sin fin, o si la aprobada termina antes o el mismo día, no hay nada que perder después.
    expect(avisosAlAprobar([rige], nueva(todoMartes, HOY), HOY, "ella")).toEqual([]);
    expect(avisosAlAprobar([inicialDe(fila({ vigente_hasta: "2026-12-31" }))], n, HOY, "ella")).toEqual([]);
    // La que se está cambiando no repite lo que le quitaron, pero sí que no vuelve.
    expect(avisosAlAprobar([rige], nueva(semanaVacia(), HOY, "2026-12-31"), HOY, "tu", rige.id)).toEqual(["Después del 31 dic no vuelve lo que tienes aprobado: «No puedes: los martes desde las 14:30.»"]);
    // Lo que se quita y lo que no vuelve son lo mismo: una sola frase. Si lo nuevo ya cubría una parte, son dos cosas y se dicen las dos.
    expect(avisosAlAprobar([rige], nueva(semanaVacia(), HOY, "2026-12-31"), HOY, "ella"))
      .toEqual([`Desde el ${Number(HOY.slice(8))} dic deja de valer lo que tiene aprobado, y después del 31 dic no vuelve: «No puede: los martes desde las 14:30.»`]);
  });
  it("dice que se pierde el horario fijo cuando la nueva termina y el fijo seguía", () => {
    const fija = inicialDe(fila({ horario_fijo: true, disponibilidad_bloques: [] }));
    expect(avisosDelFijo([fija], nueva(semanaVacia(), HOY, "2026-12-31"), HOY, true)).toEqual(["Desde el 1 ene deja de tener horario fijo."]);
    expect(avisosDelFijo([fija], nueva(semanaVacia(), HOY, "2026-12-31"), HOY, null)).toEqual(["Desde el 1 ene dejas de tener horario fijo."]);
    expect(avisosDelFijo([fija], nueva(semanaVacia(), HOY), HOY, true)).toEqual([]);
    // Si el fijo terminaba ese mismo día, no se pierde nada.
    expect(avisosDelFijo([{ ...fija, hasta: "2026-12-31" }], nueva(semanaVacia(), HOY, "2026-12-31"), HOY, true)).toEqual([]);
  });
  it("con lo aprobado mezclado —un mes fijo y el otro no— siempre dice qué cambia, marque o no la casilla", () => {
    const par = (dic: boolean, ene: boolean) => [inicialDe(fila({ vigente_hasta: "2026-12-31", horario_fijo: dic })), inicialDe(fila({ vigente_desde: "2027-01-01", horario_fijo: ene }))];
    const sinFin = nueva(semanaVacia(), HOY), al15 = nueva(semanaVacia(), HOY, "2027-01-15");
    // Enero era fijo y la casilla salió de diciembre, que no: se pierde desde el 1, no desde que termina la nueva.
    expect(avisosDelFijo(par(false, true), sinFin, HOY, false)).toEqual(["Desde el 1 ene deja de tener horario fijo."]);
    expect(avisosDelFijo(par(false, true), al15, HOY, false)).toEqual(["Desde el 1 ene deja de tener horario fijo."]);
    expect(avisosDelFijo(par(false, true), al15, HOY, true)).toEqual(["Desde el 27 dic pasa a tener horario fijo.", "Desde el 16 ene deja de tener horario fijo."]);
    expect(avisosDelFijo(par(true, false), sinFin, HOY, true)).toEqual(["Desde el 1 ene pasa a tener horario fijo."]);
    expect(avisosDelFijo(par(true, false), sinFin, HOY, false)).toEqual(["Desde el 27 dic deja de tener horario fijo."]);
    // Sin mezcla, la casilla ya lo dice todo. Y lo que no se cruza no cuenta.
    expect(avisosDelFijo(par(false, false), sinFin, HOY, true)).toEqual([]);
    expect(avisosDelFijo(par(true, true), sinFin, HOY, true)).toEqual([]);
    expect(avisosDelFijo(par(true, false), nueva(semanaVacia(), "2027-01-01"), HOY, false)).toEqual([]);
  });
  it("nota cualquier cambio en lo que espera o está aprobado, no solo una fila nueva", () => {
    const d1 = { id: "d1", estado: "enviada", vigente_hasta: null }, v = { id: "v", estado: "aprobada", vigente_hasta: null };
    const alAbrir = fotoDe([d1, v]);
    expect(fotoDe([v, d1])).toBe(alAbrir);
    expect(fotoDe([d1, v, { id: "c", estado: "conversar", vigente_hasta: null }])).toBe(alAbrir);
    expect(fotoDe([{ ...d1, estado: "aprobada" }, v])).not.toBe(alAbrir);
    expect(fotoDe([v])).not.toBe(alAbrir);
    expect(fotoDe([d1, { ...v, vigente_hasta: "2026-12-31" }])).not.toBe(alAbrir);
    expect(fotoDe([d1, v, { ...d1, id: "d2" }])).not.toBe(alAbrir);
  });
  it("las tarjetas por responder no cambian ni se mueven mientras alguien las lee", () => {
    const de = (id: string, persona_id: string) => ({ id, persona_id });
    const ids = (ts: { d: { id: string }; llego: boolean }[]) => ts.map((t) => `${t.d.id}${t.llego ? " llegó" : ""}`);
    const alAbrir = tarjetasPorResponder(null, [de("b1", "beatriz"), de("c1", "carla")]);
    expect(ids(alAbrir)).toEqual(["b1", "c1"]);
    // Beatriz manda otra, la de Carla la responde DO y llega la de Ana, que por nombre iría primero.
    const luego = tarjetasPorResponder(alAbrir, [de("a1", "ana"), de("b2", "beatriz")]);
    expect(ids(luego)).toEqual(["b1", "c1", "a1 llegó"]);
    expect(ids(tarjetasPorResponder(luego, [de("a1", "ana"), de("b2", "beatriz")]))).toEqual(["b1", "c1", "a1 llegó"]);
  });
  it("qué vale después: otra aprobada, nada, o nada hasta que empiece otra", () => {
    const enero = inicialDe(fila({ vigente_desde: "2027-01-01" })), febrero = inicialDe(fila({ vigente_desde: "2027-02-01" }));
    const n = nueva(aplicarAtajo(semanaVacia(), "solo_mananas"), HOY, "2026-12-31");
    expect(loDeDespues([enero], n, "tu")).toBe("Después vale lo aprobado desde el 1 ene.");
    expect(loDeDespues([febrero], n, "tu")).toBe("Después, y hasta el 31 ene, quedas sin límites.");
    expect(loDeDespues([], n, "tu")).toBe("Después quedas sin límites.");
    expect(loDeDespues([], { ...n, hasta: null }, "tu")).toBe("");
    // Si puede todo y nada aprobado la limitaba, no hay nada que decir. Si la limitaba algo que no vuelve, sí.
    expect(loDeDespues([], nueva(semanaVacia(), HOY, "2026-12-31"), "tu")).toBe("");
    expect(loDeDespues([inicialDe(fila({}))], nueva(semanaVacia(), HOY, "2026-12-31"), "tu")).toBe("Después quedas sin límites.");
    // Solo «Prefiero trabajar», con fin: su «No puedo» de siempre tampoco vuelve.
    const prefiere = { ...semanaVacia(), 2: { modo: "horas" as const, tramos: [{ desde: "08:00", hasta: "14:00", estado: "prefiere_trabajar" as const }] } };
    expect(loDeDespues([inicialDe(fila({}))], nueva(prefiere, HOY, "2026-12-31"), "tu")).toBe("Después quedas sin límites.");
  });
  it("cuál sigue valiendo fuera de los días de la nueva: después del fin, solo una que empieza después", () => {
    const rige = inicialDe(fila({})), enero = inicialDe(fila({ vigente_desde: "2027-01-01" }));
    const dias = { desde: "2026-12-29", hasta: "2026-12-31" };
    expect(laQueSigue([rige], dias, "2026-12-28")).toBe(rige);
    expect(laQueSigue([rige], dias, "2027-01-02")).toBeNull();
    expect(laQueSigue([enero], dias, "2027-01-02")).toBe(enero);
    expect(laQueSigue([rige], dias, "2026-12-30")).toBeNull();
  });
});
