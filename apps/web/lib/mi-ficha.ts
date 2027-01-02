// ============================================================================
// mi-ficha.ts — qué datos van en cada tema de «Mis datos», y qué falta
// ============================================================================
// QUÉ PROMETE
//   Una sola respuesta para «Mis datos» y «Editar datos» (Lo mío): qué renglones
//   tiene cada tema, cómo se llama cada uno, cuáles puede cambiar la persona y qué
//   le falta completar. Sin React ni Supabase: se prueba con vitest
//   (`tests/mi-ficha.test.ts`). Hasta el 2026-12-30 cada pantalla tenía su lista y
//   no decían lo mismo de los hijos (ver abajo).
//
// LOS TEMAS SE ORDENAN POR QUIÉN LOS CORRIGE. Primero los que la persona puede
//   cambiar —contacto, emergencia, banco, familia y estudios— y después los que
//   corrige Desarrollo Organizacional. Es lo que alguien viene a averiguar.
//
// HIJOS: DOS DATOS DISTINTOS, CON DOS NOMBRES
//   `datos_personales.hijos_menores` es lo que la persona declara y puede cambiar.
//   `personas.con_hijos` es el que decide si se le paga la asignación familiar, y lo
//   escribe DO desde Equipo. Nada los mantiene de acuerdo (ver
//   `desacuerdoAsignacionFamiliar` en shared). «Mis datos» mostraba el segundo con el
//   nombre del primero («¿Con hijos? No»), y a la misma persona «Editar datos» le decía
//   «SIN DATO». Ahora cada uno lleva su nombre, y la asignación solo se dice a quien
//   está en planilla: a los demás vínculos no se les promete ni se les niega.
//
// LO QUE FALTA NO SE ADIVINA
//   Un dato que ya está en revisión no «falta». Y si no se pudo leer qué está en
//   revisión (`null`), no se avisa nada: pedirle otra vez la cuenta a quien ya la
//   mandó es un aviso falso.
// ============================================================================

import {
  ESTADO_CIVIL_LABELS, esTipoDocumento, GENERO_LABELS, GRADO_INSTRUCCION_LABELS, TIPO_DOCUMENTO_LABEL, TIPO_VINCULO_LABEL,
} from "@cayla-dynamic/shared";

/** Lo que las dos pantallas leen de `personas` y `datos_personales`, con los mismos nombres. */
export interface FichaPropia {
  tipoDocumento: string | null;
  documento: string | null;
  /** `datos_personales.nombre_dni`: el nombre tal como aparece en el DNI. */
  nombreDni: string | null;
  fechaNacimiento: string | null;
  genero: string | null;
  estadoCivil: string | null;
  gradoInstruccion: string | null;
  hijosMenores: boolean | null;
  discapacidad: boolean | null;
  discapacidadConadis: string | null;
  celular: string | null;
  email: string | null;
  direccion: string | null;
  entidadBancaria: string | null;
  numeroCuenta: string | null;
  emergenciaNombre: string | null;
  emergenciaVinculo: string | null;
  emergenciaTelefono: string | null;
}

/** Los campos de `catalogo_campos_perfil` que la persona puede proponer desde «Editar datos». */
export type CampoEditable =
  | "celular" | "direccion" | "contacto_emergencia" | "cuenta_bancaria"
  | "estado_civil" | "hijos_menores" | "grado_instruccion" | "documento";

export type TemaEditable = "contacto" | "emergencia" | "banco" | "familia" | "identidad";
export type Tema = TemaEditable | "trabajo" | "pension" | "familiares";

export const TEMAS: Record<Tema, { titulo: string }> = {
  contacto: { titulo: "Contacto" },
  emergencia: { titulo: "Contacto de emergencia" },
  banco: { titulo: "Cuenta de banco" },
  familia: { titulo: "Familia y estudios" },
  identidad: { titulo: "Identidad" },
  trabajo: { titulo: "Trabajo" },
  pension: { titulo: "Pensión" },
  familiares: { titulo: "Familiares registrados" },
};

/**
 * Qué campos se proponen desde cada tema. «Identidad» solo tiene el documento, y solo para quien no lo tiene cargado
 * (0513): el resto de ese tema lo corrige DO.
 */
export const CAMPOS_DE_TEMA: Record<TemaEditable, readonly CampoEditable[]> = {
  contacto: ["celular", "direccion"],
  emergencia: ["contacto_emergencia"],
  banco: ["cuenta_bancaria"],
  familia: ["estado_civil", "hijos_menores", "grado_instruccion"],
  identidad: ["documento"],
};

export function esTemaEditable(t: string | null): t is TemaEditable {
  return t !== null && Object.hasOwn(CAMPOS_DE_TEMA, t);
}

export interface DatoDeFicha {
  rotulo: string;
  /** `null` = no está registrado. La pantalla lo dice con «Falta», nunca con un texto que parezca un dato. */
  valor: string | null;
  /** La persona ya mandó un cambio y DO todavía no lo resuelve. */
  enRevision?: boolean;
}

const texto = (v: string | null): string | null => (v?.trim() ? v.trim() : null);
const siONo = (v: boolean | null): string | null => (v === null ? null : v ? "Sí" : "No");
/** La etiqueta del catálogo; si el catálogo no conoce el valor, el valor crudo. */
const etiqueta = (v: string | null, mapa: Record<string, string>): string | null => {
  const t = texto(v);
  return t === null ? null : (mapa[t] ?? t);
};

// «setiembre», como se escribe acá. La fecha llega sin hora (`date`), así que no hay huso que decidir.
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];

/** «2026-07-29» → «29 de julio de 2026». */
export function fechaConAnio(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${Number(d)} de ${MESES[Number(m) - 1]} de ${a}`;
}

/** Los renglones de un tema. `enRevision` son los campos del catálogo con un pedido pendiente; `null` = no se pudo saber. */
export function datosDeTema(tema: TemaEditable, f: FichaPropia, enRevision: ReadonlySet<string> | null): DatoDeFicha[] {
  const rev = (campo: CampoEditable) => enRevision?.has(campo) === true;
  switch (tema) {
    case "contacto":
      return [
        { rotulo: "Celular", valor: texto(f.celular), enRevision: rev("celular") },
        { rotulo: "Correo", valor: texto(f.email) },
        { rotulo: "Dirección", valor: texto(f.direccion), enRevision: rev("direccion") },
      ];
    case "emergencia": {
      const enRev = rev("contacto_emergencia");
      return [
        { rotulo: "Nombre", valor: texto(f.emergenciaNombre), enRevision: enRev },
        { rotulo: "Vínculo", valor: texto(f.emergenciaVinculo), enRevision: enRev },
        { rotulo: "Teléfono", valor: texto(f.emergenciaTelefono), enRevision: enRev },
      ];
    }
    case "banco": {
      const enRev = rev("cuenta_bancaria");
      return [
        { rotulo: "Banco", valor: texto(f.entidadBancaria), enRevision: enRev },
        { rotulo: "N.° de cuenta", valor: texto(f.numeroCuenta), enRevision: enRev },
      ];
    }
    case "familia":
      return [
        { rotulo: "Estado civil", valor: etiqueta(f.estadoCivil, ESTADO_CIVIL_LABELS), enRevision: rev("estado_civil") },
        { rotulo: "Hijos menores a cargo", valor: siONo(f.hijosMenores), enRevision: rev("hijos_menores") },
        { rotulo: "Grado de instrucción", valor: etiqueta(f.gradoInstruccion, GRADO_INSTRUCCION_LABELS), enRevision: rev("grado_instruccion") },
      ];
    case "identidad":
      return [
        {
          rotulo: texto(f.documento) && esTipoDocumento(f.tipoDocumento) ? TIPO_DOCUMENTO_LABEL[f.tipoDocumento] : "Documento de identidad",
          valor: texto(f.documento), enRevision: rev("documento"),
        },
        { rotulo: "Nombre oficial", valor: texto(f.nombreDni) },
        { rotulo: "Fecha de nacimiento", valor: f.fechaNacimiento ? fechaConAnio(f.fechaNacimiento) : null },
        { rotulo: "Género", valor: etiqueta(f.genero, GENERO_LABELS) },
        // Sin registrar no se menciona: silencio es distinto de «No», y no declararla es legítimo.
        ...(f.discapacidad === null ? [] : [{ rotulo: "Discapacidad", valor: siONo(f.discapacidad) }]),
        ...(f.discapacidad ? [{ rotulo: "N.° de CONADIS", valor: texto(f.discapacidadConadis) }] : []),
      ];
  }
}

export interface TrabajoPropio {
  cargo: string | null; area: string | null; sede: string | null; tipoVinculo: string; fechaIngreso: string | null; conHijos: boolean;
}

export function datosDeTrabajo(t: TrabajoPropio): DatoDeFicha[] {
  return [
    { rotulo: "Cargo", valor: texto(t.cargo) },
    { rotulo: "Área", valor: texto(t.area) },
    { rotulo: "Sede", valor: texto(t.sede) },
    { rotulo: "Vínculo", valor: etiqueta(t.tipoVinculo, TIPO_VINCULO_LABEL) },
    { rotulo: "Ingreso", valor: t.fechaIngreso ? fechaConAnio(t.fechaIngreso) : null },
    ...(t.tipoVinculo === "planilla" ? [{ rotulo: "Asignación familiar", valor: siONo(t.conHijos) }] : []),
  ];
}

export interface Faltante { nombre: string; tema: TemaEditable }

/** Lo que la persona puede completar y no está ni registrado ni en revisión. La cuenta va primero: es la que le impide cobrar. */
export function loQueFalta(f: FichaPropia, enRevision: ReadonlySet<string> | null): Faltante[] {
  if (enRevision === null) return [];
  const candidatos: { falta: boolean; campo: CampoEditable; nombre: string; tema: TemaEditable }[] = [
    { falta: !texto(f.numeroCuenta) || !texto(f.entidadBancaria), campo: "cuenta_bancaria", nombre: "tu cuenta de banco", tema: "banco" },
    { falta: !texto(f.documento), campo: "documento", nombre: "tu documento de identidad", tema: "identidad" },
    { falta: !texto(f.celular), campo: "celular", nombre: "tu celular", tema: "contacto" },
    { falta: !texto(f.direccion), campo: "direccion", nombre: "tu dirección", tema: "contacto" },
    // Sin a quién llamar o sin a qué número, el contacto no sirve para una emergencia.
    { falta: !texto(f.emergenciaNombre) || !texto(f.emergenciaTelefono), campo: "contacto_emergencia", nombre: "tu contacto de emergencia", tema: "emergencia" },
    { falta: !texto(f.estadoCivil), campo: "estado_civil", nombre: "tu estado civil", tema: "familia" },
    { falta: f.hijosMenores === null, campo: "hijos_menores", nombre: "tu respuesta sobre hijos menores a cargo", tema: "familia" },
    { falta: !texto(f.gradoInstruccion), campo: "grado_instruccion", nombre: "tu grado de instrucción", tema: "familia" },
  ];
  return candidatos.filter((c) => c.falta && !enRevision.has(c.campo)).map(({ nombre, tema }) => ({ nombre, tema }));
}

const LISTA = new Intl.ListFormat("es", { style: "long", type: "conjunction" });

/** El aviso de arriba, o `null` si no hay nada que completar. Lleva al primer tema que falta. */
export function avisoDeLoQueFalta(faltan: readonly Faltante[]): { titulo: string; detalle: string | null; tema: TemaEditable } | null {
  if (faltan.length === 0) return null;
  const titulo = faltan.length > 3
    ? `Faltan ${faltan.length} datos que puedes completar tú.`
    : `Falta${faltan.length > 1 ? "n" : ""} ${LISTA.format(faltan.map((x) => x.nombre))}.`;
  const sinBanco = faltan.some((x) => x.tema === "banco");
  const detalle = !sinBanco ? null
    : faltan.length === 1 ? "Sin ella no se te puede pagar por transferencia."
    : "Sin tu cuenta de banco no se te puede pagar por transferencia.";
  return { titulo, detalle, tema: faltan[0].tema };
}

/** Una fila de `derechohabientes`: a quién cubre su Seguro de Vida Ley o su EsSalud. La registra DO; aquí solo se ve. */
export interface FamiliarPropio {
  id: string; nombres: string; apellidos: string; vinculo: string; documento: string | null;
  fechaNacimiento: string | null; essalud: boolean; vidaLey: boolean;
  /** Con fecha, DO ya cerró ese registro. */
  vigenteHasta: string | null;
}

/** Los que siguen registrados primero; cada grupo conserva el orden en que llegó. */
export function ordenarFamiliares(filas: readonly FamiliarPropio[]): FamiliarPropio[] {
  return [...filas.filter((f) => f.vigenteHasta === null), ...filas.filter((f) => f.vigenteHasta !== null)];
}
