// ============================================================================
// problema-del-dia.ts — qué tiene de malo un día, dicho con su nombre
// ============================================================================
// QUÉ PROMETE   · para las marcas activas de un día, decir en palabras por qué no cuadran («Falta la entrada», «Entrada
//                 repetida», «Marcas cruzadas»), cuáles son las marcas en cuestión, dónde está el hueco y qué se puede
//                 hacer. `null` = la secuencia es posible.
// QUÉ ASUME     · que QUIÉN decide si un día está roto es la base (`fn_dia_incoherente`, 0082). Esto recorre las marcas con
//                 sus mismas reglas solo para ponerle nombre: `tests/problema-del-dia.test.ts` compara las dos con todas
//                 las secuencias de hasta cuatro marcas.
// POR QUÉ       · hasta el 2026-12-29 Correcciones mostraba el mismo párrafo para todo («La secuencia de marcas de este día
//                 no es posible. Por ejemplo, dos salidas seguidas…») y quien corregía tenía que descubrir solo qué pasaba.
// QUÉ NO HACE   · no elige por nadie. Propone arreglos; cada uno abre la ventana donde se confirma con su motivo.
// ============================================================================
import { PARES_SALIDA_RETORNO, TIPO_MARCA_LABELS, type TipoMarca } from "@cayla-dynamic/shared";
import { horaDeMarca } from "./hora-de-marca";

export interface MarcaDeSecuencia {
  id: string;
  tipo: TipoMarca;
  timestamp_marca: string;
}

export type Arreglo =
  | { clase: "agregar"; tipo: TipoMarca }
  | { clase: "editar"; id: string }
  | { clase: "anular"; id: string };

export interface ProblemaDelDia {
  /** Para la lista de pendientes: cabe en una línea. */
  corto: string;
  titulo: string;
  explicacion: string;
  /** Las marcas de las que se habla, para señalarlas en el día. */
  ids: string[];
  /** La marca que no está, y delante de cuál iría. */
  falta: { tipo: TipoMarca; antesDe: string } | null;
  /** Del más probable al menos probable; el primero es el botón principal. */
  arreglos: Arreglo[];
}

/** Lo que dice la lista cuando la base marca un día roto y sus marcas no se pudieron leer. */
export const PROBLEMA_SIN_NOMBRE = "Marcas desordenadas";

/** «la entrada», «el regreso de almuerzo»: el tipo de marca dentro de una frase. */
export function laMarca(tipo: TipoMarca): string {
  // «Otra salida» y «Regreso» son rótulos de un botón; dentro de una frase no se entienden.
  if (tipo === "salida_otro") return "la salida por otro motivo";
  if (tipo === "retorno_otro") return "el regreso de la otra salida";
  const texto = TIPO_MARCA_LABELS[tipo];
  return `${tipo.startsWith("retorno") ? "el" : "la"} ${texto[0].toLocaleLowerCase("es")}${texto.slice(1)}`;
}

/** La salida a la que le corresponde ese regreso. */
const SALIDA_DE = Object.fromEntries(
  Object.entries(PARES_SALIDA_RETORNO).map(([salida, retorno]) => [retorno, salida]),
) as Partial<Record<TipoMarca, TipoMarca>>;

const mayuscula = (t: string) => t[0].toLocaleUpperCase("es") + t.slice(1);
const hora = (m: MarcaDeSecuencia) => horaDeMarca(m.timestamp_marca);

function falta(tipo: TipoMarca, antesDe: MarcaDeSecuencia, explicacion: string, otros: Arreglo[] = []): ProblemaDelDia {
  const titulo = `Falta ${laMarca(tipo)}`;
  return { corto: titulo, titulo, explicacion, ids: [], falta: { tipo, antesDe: antesDe.id }, arreglos: [{ clase: "agregar", tipo }, ...otros] };
}

function cruzadas(primera: MarcaDeSecuencia, segunda: MarcaDeSecuencia): ProblemaDelDia {
  return {
    corto: "Marcas cruzadas",
    titulo: "Hay dos marcas en el orden equivocado",
    explicacion: `${mayuscula(laMarca(primera.tipo))} (${hora(primera)}) está antes que ${laMarca(segunda.tipo)} (${hora(segunda)}).`,
    ids: [primera.id, segunda.id],
    falta: null,
    arreglos: [{ clase: "editar", id: primera.id }, { clase: "editar", id: segunda.id }],
  };
}

function repetida(primera: MarcaDeSecuencia, segunda: MarcaDeSecuencia, corto: string, nota: string): ProblemaDelDia {
  return {
    corto,
    titulo: corto,
    explicacion: `Hay una a las ${hora(primera)} y otra a las ${hora(segunda)}. ${nota}`,
    ids: [primera.id, segunda.id],
    falta: null,
    arreglos: [{ clase: "anular", id: segunda.id }, { clase: "anular", id: primera.id }],
  };
}

/** `marcas`: las del día SIN las anuladas, en cualquier orden. */
export function problemaDelDia(marcas: readonly MarcaDeSecuencia[]): ProblemaDelDia | null {
  // Mismo orden que la base: por hora y, si empatan, por id.
  const orden = [...marcas].sort((a, b) => Date.parse(a.timestamp_marca) - Date.parse(b.timestamp_marca) || (a.id < b.id ? -1 : 1));
  let entrada: MarcaDeSecuencia | null = null;
  let abierta: MarcaDeSecuencia | null = null; // la salida temporal que espera su regreso
  let final: MarcaDeSecuencia | null = null;

  for (const [i, m] of orden.entries()) {
    const despues = (tipo: TipoMarca) => orden.slice(i + 1).find((x) => x.tipo === tipo);

    if (!entrada) {
      if (m.tipo === "entrada") { entrada = m; continue; }
      const tardia = despues("entrada");
      return tardia ? cruzadas(m, tardia) : falta("entrada", m, `Su primera marca es ${laMarca(m.tipo)}, a las ${hora(m)}.`);
    }

    if (final) {
      if (m.tipo === "salida_final") return repetida(final, m, "Dos salidas finales", "El día se calcula con la última.");
      return {
        corto: "Marcas después de salir",
        titulo: "Hay marcas después de la salida final",
        explicacion: `Salió a las ${hora(final)} y después está ${laMarca(m.tipo)}, a las ${hora(m)}. Quizá esa salida no era la final.`,
        ids: [final.id, m.id],
        falta: null,
        arreglos: [{ clase: "editar", id: final.id }, { clase: "anular", id: m.id }],
      };
    }

    if (abierta) {
      const regreso = PARES_SALIDA_RETORNO[abierta.tipo] as TipoMarca;
      if (m.tipo === regreso) { abierta = null; continue; }
      const tardio = despues(regreso);
      if (tardio) return cruzadas(m, tardio);
      if (m.tipo === abierta.tipo) return repetida(abierta, m, `${TIPO_MARCA_LABELS[m.tipo]} repetida`, "Falta el regreso entre las dos, o una sobra.");
      return falta(regreso, m, `Salió a las ${hora(abierta)} y la siguiente marca es ${laMarca(m.tipo)}, a las ${hora(m)}.`);
    }

    // Está adentro.
    if (m.tipo === "salida_final") { final = m; continue; }
    if (m.tipo in PARES_SALIDA_RETORNO) { abierta = m; continue; }
    if (m.tipo === "entrada") return repetida(entrada, m, "Entrada repetida", "El día se calcula con la primera.");
    const salida = SALIDA_DE[m.tipo] as TipoMarca;
    const salidaTardia = despues(salida);
    return salidaTardia
      ? cruzadas(m, salidaTardia)
      : falta(salida, m, `Hay un regreso a las ${hora(m)}, pero no cuándo salió.`, [{ clase: "anular", id: m.id }]);
  }
  return null;
}
