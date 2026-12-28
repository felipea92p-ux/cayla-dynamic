import { describe, it, expect } from "vitest";
import {
  aBloques, aplicarAtajo, avisoDeHoras, copiarDia, ESTADOS_DE_TRAMO, hayRestriccion, MOTIVOS, MOTIVOS_A_ELEGIR, desdeBloques, horasDisponibles, opcionesHora,
  cambiarTramo, cerrarRelevo, conFecha, dentroDeVigencia, desdeSugerido, diaDeFecha, diaEnPalabras, estadoDeFranja, inicialDe, juntar, pintar, pisanElRelevo, queRige,
  rangoDeslizado, rangoVisible, soloLoQueAgrega, soltarRelevo, tramosDe,
  resumenEnPalabras, semanaSinRestricciones, semanaVacia, tocarFranja, vaDiaEntero, validar, type DiaTipo, type EstadoBloque, type Franja, type Ventana,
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
    expect(semanaSinRestricciones(semanaVacia())).toBe(true);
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
    expect(semanaSinRestricciones(aplicarAtajo(s, "puedo_todo"))).toBe(true);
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
      "Con lo que marcaste quedan 37 h disponibles a la semana y tu jornada es de 45 h. Tu líder de equipo lo va a conversar contigo.");
    expect(avisoDeHoras(50, 45)).toBeNull();
    expect(avisoDeHoras(30, null)).toBeNull();
    expect(avisoDeHoras(32.5, 45, "ella")).toBe("Con lo que marcó quedan 32,5 h disponibles a la semana y su jornada es de 45 h.");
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

describe("«prefiero trabajar» (0591): solo por horas", () => {
  it("ida y vuelta: unas horas de un día, como se guardan y como se dibujan", () => {
    const s = semanaVacia();
    s[4] = { modo: "horas", tramos: [{ desde: "14:00", hasta: "18:30", estado: "prefiere_trabajar" }] };
    const bloques = aBloques(s, []);
    expect(bloques).toEqual([{ dia_semana: 4, desde: "14:00", hasta: "18:30", estado: "prefiere_trabajar" }]);
    const devuelta = desdeBloques(bloques.map((b) => ({ ...b, desde: b.desde && `${b.desde}:00`, hasta: b.hasta && `${b.hasta}:00` })));
    expect(devuelta.semana).toEqual(s);
  });

  it("no es un estado de día entero: solo «no puedo» y «prefiero no» lo son", () => {
    expect(vaDiaEntero("no_puede")).toBe(true);
    expect(vaDiaEntero("prefiere_no")).toBe(true);
    expect(vaDiaEntero("prefiere_trabajar")).toBe(false);
    expect(ESTADOS_DE_TRAMO).toEqual(["no_puede", "prefiere_no", "prefiere_trabajar"]);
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

  it("no es una restricción: no resta horas disponibles ni cuenta como «hay algo que justificar»", () => {
    const s = semanaVacia();
    s[4] = { modo: "horas", tramos: [{ desde: "14:00", hasta: "18:30", estado: "prefiere_trabajar" }] };
    expect(semanaSinRestricciones(s)).toBe(true);
    expect(horasDisponibles(s, TRU)).toBe(horasDisponibles(semanaVacia(), TRU));
    expect(hayRestriccion(aBloques(s, []))).toBe(false);
    s[1] = { modo: "no_puede", tramos: [] };
    expect(semanaSinRestricciones(s)).toBe(false);
    expect(hayRestriccion(aBloques(s, []))).toBe(true);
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

  it("«preferencia» es un motivo que se muestra pero no se elige", () => {
    expect(MOTIVOS.some((m) => m.valor === "preferencia")).toBe(true);
    expect(MOTIVOS_A_ELEGIR.some((m) => m.valor === "preferencia")).toBe(false);
    expect(MOTIVOS_A_ELEGIR.map((m) => m.valor)).toEqual(["estudios", "hijos", "salud", "otro_trabajo", "otro"]);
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
    const { desde, hasta } = rangoDeslizado(R.abre, 14 * 60, R);
    expect(cerrarRelevo(pintar(tocarFranja(puedo, "tarde", "no_puede", R), desde, hasta, "no_puede"))).toEqual(noPuedo);
  });
  it("«Solo mañanas» guardado con el corte viejo se detecta y se suelta; lo nuevo no avisa", () => {
    const vieja = { ...semanaVacia(), 2: { modo: "horas" as const, tramos: [{ desde: "14:00", hasta: "21:00", estado: "no_puede" as const }] } };
    expect(pisanElRelevo(vieja, R)).toEqual({ manana: [2], tarde: [] });
    const nueva = soltarRelevo(vieja, [2]);
    expect(choca(vieja[2], ...MANANA)).toBe(true);
    expect(choca(nueva[2], ...MANANA)).toBe(false);
    for (const s of [nueva, aplicarAtajo(semanaVacia(), "solo_mananas"), aplicarAtajo(semanaVacia(), "solo_tardes"), aplicarAtajo(semanaVacia(), "no_domingos")])
      expect(pisanElRelevo(s, R)).toEqual({ manana: [], tarde: [] });
    // El día entero no es un relevo pisado: ahí no hay otra mitad que cuidar.
    expect(pisanElRelevo({ ...semanaVacia(), 1: pintar(tocarFranja(puedo, "manana", "no_puede", R), 840, 1440, "no_puede") }, R)).toEqual({ manana: [], tarde: [] });
  });
  it("«Horas exactas»: de abrir a cerrar es el día entero, y «Solo mañanas» después no lo pisa", () => {
    const d = cambiarTramo(cambiarTramo(pintar(puedo, 600, 720, "no_puede"), 0, { desde: "06:00" }), 0, { hasta: "24:00" });
    expect(d).toEqual(noPuedo);
    expect(aplicarAtajo({ ...semanaVacia(), 0: d }, "solo_mananas")[0]).toEqual(noPuedo);
  });
  it("«Horas exactas»: al revés se corre entero, y si pisa a otro manda el que se tocó", () => {
    const d = pintar(puedo, 600, 720, "no_puede");
    expect(cambiarTramo(d, 0, { desde: "16:00" }).tramos).toEqual([{ desde: "16:00", hasta: "18:00", estado: "no_puede" }]);
    expect(cambiarTramo(d, 0, { hasta: "08:00" }).tramos).toEqual([{ desde: "06:00", hasta: "08:00", estado: "no_puede" }]);
    expect(cambiarTramo(pintar(d, 840, 960, "prefiere_no"), 0, { hasta: "15:00" }).tramos).toEqual([
      { desde: "10:00", hasta: "15:00", estado: "no_puede" }, { desde: "15:00", hasta: "16:00", estado: "prefiere_no" }]);
  });
  it("tocar dos veces deja el día como estaba", () => {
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
      else if (que === 1 && n > 0) d = cambiarTramo(d, azar(n), azar(2) ? { desde: horas[azar(horas.length - 1)] } : { hasta: horas[1 + azar(horas.length - 1)] });
      else {
        const celdas = (R.cierra - R.abre) / 30;
        const { desde, hasta } = rangoDeslizado(R.abre + azar(celdas) * 30, R.abre + azar(celdas) * 30, R);
        d = cerrarRelevo(pintar(d, desde, hasta, pinceles[azar(4)]));
      }
      expect(validar({ ...semanaVacia(), 1: d }, [])).toBeNull();
      expect(d.modo === "horas").toBe(d.tramos.length > 0);
      const s = { ...semanaVacia(), 1: d };
      expect(desdeBloques(aBloques(s, [])).semana[1]).toEqual(d); // guardar y volver a abrir no cambia nada
    }
  });
});

describe("las fechas distintas y desde cuándo rige", () => {
  it("una fecha va y vuelve, y «Puedo» la quita", () => {
    const R = rangoVisible([]);
    const d = tocarFranja({ modo: "puede", tramos: [] }, "tarde", "no_puede", R);
    const xs = conFecha([], "2027-01-12", d);
    expect(xs).toEqual([{ fecha: "2027-01-12", desde: "14:30", hasta: "24:00", estado: "no_puede" }]);
    expect(diaDeFecha(xs, "2027-01-12")).toEqual(d);
    expect(conFecha(xs, "2027-01-12", { modo: "no_puede", tramos: [] })).toEqual([{ fecha: "2027-01-12", desde: null, hasta: null, estado: "no_puede" }]);
    expect(conFecha(xs, "2027-01-12", { modo: "puede", tramos: [] })).toEqual([]);
  });
  it("en una fecha también vale lo de la semana: se junta para mostrarla, y solo se guarda lo que agrega", () => {
    const puedo: DiaTipo = { modo: "puede", tramos: [] };
    const prefiereNo: DiaTipo = { modo: "prefiere_no", tramos: [] };
    const examen = pintar(puedo, 600, 720, "no_puede");
    expect(diaEnPalabras(juntar(examen, prefiereNo), "tu")).toBe("prefieres no antes de las 10:00, no puedes de 10:00 a 12:00 y prefieres no desde las 12:00");
    expect(soloLoQueAgrega(examen, prefiereNo)).toEqual(examen);
    // Marcar encima de lo que la semana ya prohíbe no tendría efecto: no se manda a la líder algo que se contradice.
    const sinTardes = aplicarAtajo(semanaVacia(), "solo_mananas")[1];
    expect(soloLoQueAgrega(pintar(puedo, 960, 1110, "prefiere_trabajar"), sinTardes)).toEqual(puedo);
    expect(soloLoQueAgrega({ modo: "no_puede", tramos: [] }, sinTardes).tramos).toEqual([{ desde: "06:00", hasta: "14:30", estado: "no_puede" }]);
    expect(juntar(puedo, sinTardes)).toEqual(sinTardes);
    expect(diaEnPalabras(puedo, "ella")).toBe("puede todo el día");
  });
  it("a fin de mes hay dos aprobadas: la que rige hoy y la que está por empezar", () => {
    const vieja = { id: "v", estado: "aprobada", vigente_desde: "2026-10-01", vigente_hasta: "2026-12-31" };
    const nueva = { id: "n", estado: "aprobada", vigente_desde: "2027-01-01", vigente_hasta: null };
    const otra = { id: "e", estado: "enviada", vigente_desde: "2027-02-01", vigente_hasta: null };
    const ids = (hoy: string, filas = [nueva, otra, vieja]) => { const q = queRige(filas, hoy); return [q.vigente?.id, q.proxima?.id]; };
    expect(ids("2026-12-29")).toEqual(["v", "n"]);
    expect(ids("2027-01-01")).toEqual(["n", undefined]);
    expect(ids("2026-12-29", [nueva])).toEqual([undefined, "n"]);
    expect(ids("2027-05-01", [vieja, otra])).toEqual([undefined, undefined]);
  });
  it("al reabrir vuelve todo: la semana, las fechas, el motivo, hasta cuándo y lo que escribió", () => {
    expect(inicialDe({
      motivo: "otro", nota: "Cuido a alguien", vigente_desde: "2026-12-27", vigente_hasta: "2027-03-31",
      disponibilidad_bloques: [{ dia_semana: 2, desde: "14:30:00", hasta: "24:00:00", estado: "no_puede" }],
    })).toEqual({
      semana: { ...semanaVacia(), 2: { modo: "horas", tramos: [{ desde: "14:30", hasta: "24:00", estado: "no_puede" }] } },
      excepciones: [], motivo: "otro", nota: "Cuido a alguien", desde: "2026-12-27", hasta: "2027-03-31",
    });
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
