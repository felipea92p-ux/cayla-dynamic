// ============================================================================
// mi-ficha.test.ts — qué dice «Mis datos» de cada dato, y cuándo avisa
// ============================================================================
// Lo que se cuida: un aviso falso. «Falta tu cuenta de banco» dicho a quien ya
// la mandó a revisión, o a todo el equipo porque se cayó la red, enseña a no
// leer el aviso el día que sí importa.
// ============================================================================
import { describe, expect, it } from "vitest";
import {
  avisoDeLoQueFalta, CAMPOS_DE_TEMA, datosDeTema, datosDeTrabajo, esTemaEditable, loQueFalta,
  ordenarFamiliares, TEMAS, type FichaPropia,
} from "@/lib/mi-ficha";

const COMPLETA: FichaPropia = {
  tipoDocumento: "dni", documento: "70000548", nombreDni: "ANA TORRES RUIZ", fechaNacimiento: "1994-05-15",
  genero: "femenino", estadoCivil: "soltero", gradoInstruccion: "secundaria", hijosMenores: false,
  discapacidad: null, discapacidadConadis: null,
  celular: "900000000", email: "ana@dynamic.local", direccion: "Calle Inventada 123",
  entidadBancaria: "Interbank", numeroCuenta: "123",
  emergenciaNombre: "Contacto Inventado", emergenciaVinculo: "Hermana", emergenciaTelefono: "900000001",
};
const NADA: ReadonlySet<string> = new Set();
const valor = (f: FichaPropia, tema: Parameters<typeof datosDeTema>[0], rotulo: string, rev = NADA) =>
  datosDeTema(tema, f, rev).find((d) => d.rotulo === rotulo);

describe("los datos de cada tema", () => {
  it("un vacío es null y no un texto que se confunda con un dato", () => {
    const f = { ...COMPLETA, celular: null, direccion: "   ", numeroCuenta: "" };
    expect(valor(f, "contacto", "Celular")?.valor).toBeNull();
    expect(valor(f, "contacto", "Dirección")?.valor).toBeNull();
    expect(valor(f, "banco", "N.° de cuenta")?.valor).toBeNull();
  });

  it("hijos menores: «No» y «no se sabe» son respuestas distintas", () => {
    expect(valor(COMPLETA, "familia", "Hijos menores a cargo")?.valor).toBe("No");
    expect(valor({ ...COMPLETA, hijosMenores: null }, "familia", "Hijos menores a cargo")?.valor).toBeNull();
  });

  it("las fechas se escriben como acá: «setiembre»", () => {
    expect(valor({ ...COMPLETA, fechaNacimiento: "1994-09-05" }, "identidad", "Fecha de nacimiento")?.valor).toBe("5 de setiembre de 1994");
  });

  it("una etiqueta que el catálogo no conoce se muestra cruda, nunca vacía", () => {
    expect(valor({ ...COMPLETA, estadoCivil: "algo_viejo" }, "familia", "Estado civil")?.valor).toBe("algo_viejo");
  });

  it("discapacidad: sin registrar no se menciona; CONADIS solo si la hay", () => {
    expect(valor(COMPLETA, "identidad", "Discapacidad")).toBeUndefined();
    expect(valor({ ...COMPLETA, discapacidad: false }, "identidad", "Discapacidad")?.valor).toBe("No");
    expect(valor({ ...COMPLETA, discapacidad: false }, "identidad", "N.° de CONADIS")).toBeUndefined();
    expect(valor({ ...COMPLETA, discapacidad: true }, "identidad", "N.° de CONADIS")?.valor).toBeNull();
  });

  it("el documento se llama por su tipo", () => {
    expect(valor(COMPLETA, "identidad", "DNI")?.valor).toBe("70000548");
    expect(datosDeTema("identidad", { ...COMPLETA, documento: null, tipoDocumento: null }, NADA)[0].rotulo).toBe("Documento de identidad");
  });

  it("lo que está en revisión se marca en sus renglones y en ningún otro", () => {
    const rev = new Set(["cuenta_bancaria"]);
    expect(datosDeTema("banco", COMPLETA, rev).every((d) => d.enRevision)).toBe(true);
    expect(datosDeTema("contacto", COMPLETA, rev).some((d) => d.enRevision)).toBe(false);
  });
});

describe("la asignación familiar", () => {
  const base = { cargo: "Asesora", area: "Calidad", sede: "Tienda TRU", fechaIngreso: "2025-09-14", conHijos: false };
  const fila = (tipoVinculo: string, conHijos = false) =>
    datosDeTrabajo({ ...base, tipoVinculo, conHijos }).find((d) => d.rotulo === "Asignación familiar")?.valor;
  it("a quien está en planilla se le dice si la recibe", () => {
    expect(fila("planilla")).toBe("No");
    expect(fila("planilla", true)).toBe("Sí");
  });
  it("a los demás vínculos no se les promete ni se les niega", () => {
    for (const v of ["prueba", "practicante", "rxh", ""]) expect(fila(v, true)).toBeUndefined();
  });
});

describe("el aviso de lo que falta", () => {
  it("con todo cargado no hay aviso", () => {
    expect(avisoDeLoQueFalta(loQueFalta(COMPLETA, NADA))).toBeNull();
  });

  it("la cuenta de banco dice qué pasa sin ella, y lleva a su tema", () => {
    const a = avisoDeLoQueFalta(loQueFalta({ ...COMPLETA, numeroCuenta: null }, NADA));
    expect(a).toEqual({ titulo: "Falta tu cuenta de banco.", detalle: "Sin ella no se te puede pagar por transferencia.", tema: "banco" });
  });

  it("lo que ya mandó a revisión no se le vuelve a pedir", () => {
    expect(loQueFalta({ ...COMPLETA, numeroCuenta: null }, new Set(["cuenta_bancaria"]))).toEqual([]);
  });

  it("si no se sabe qué está en revisión, no avisa", () => {
    expect(loQueFalta({ ...COMPLETA, numeroCuenta: null }, null)).toEqual([]);
  });

  it("dos o tres se nombran; con el banco adentro, el banco va primero", () => {
    const a = avisoDeLoQueFalta(loQueFalta({ ...COMPLETA, celular: null, numeroCuenta: null }, NADA));
    expect(a?.titulo).toBe("Faltan tu cuenta de banco y tu celular.");
    expect(a?.tema).toBe("banco");
  });

  it("más de tres se cuentan, sin enumerarlas", () => {
    const vacia = Object.fromEntries(Object.keys(COMPLETA).map((k) => [k, null])) as unknown as FichaPropia;
    const a = avisoDeLoQueFalta(loQueFalta(vacia, NADA));
    expect(a?.titulo).toBe("Faltan 8 datos que puedes completar tú.");
    expect(a?.detalle).toContain("cuenta de banco");
  });

  it("un contacto de emergencia sin teléfono no sirve: falta", () => {
    expect(loQueFalta({ ...COMPLETA, emergenciaTelefono: null }, NADA).map((x) => x.tema)).toEqual(["emergencia"]);
  });

  it("no pide lo que solo DO puede corregir", () => {
    expect(loQueFalta({ ...COMPLETA, genero: null, fechaNacimiento: null, email: null, nombreDni: null }, NADA)).toEqual([]);
  });
});

describe("los temas que se editan", () => {
  it("cada campo editable vive en un solo tema", () => {
    const todos = Object.values(CAMPOS_DE_TEMA).flat();
    expect(new Set(todos).size).toBe(todos.length);
    expect([...todos].sort()).toEqual([
      "celular", "contacto_emergencia", "cuenta_bancaria", "direccion", "documento", "estado_civil", "grado_instruccion", "hijos_menores",
    ]);
  });
  it("un ?tema= inventado no abre nada", () => {
    expect(esTemaEditable("banco")).toBe(true);
    expect(esTemaEditable("trabajo")).toBe(false);
    expect(esTemaEditable(null)).toBe(false);
  });
  it("cada tema tiene su título", () => {
    for (const t of Object.values(TEMAS)) expect(t.titulo).not.toBe("");
  });
});

describe("los familiares", () => {
  const f = (nombres: string, vigenteHasta: string | null) => ({
    id: nombres, nombres, apellidos: "X", vinculo: "hijo", documento: null, fechaNacimiento: null, essalud: true, vidaLey: false, vigenteHasta,
  });
  it("los que siguen registrados van antes que los cerrados", () => {
    expect(ordenarFamiliares([f("Cerrado", "2026-01-01"), f("Vigente", null)]).map((x) => x.nombres)).toEqual(["Vigente", "Cerrado"]);
  });
});
