// Cómo se reconoce una sede de un vistazo: su ícono, su color y su nombre en dos renglones.
//
// PROMETE: que todo sale de la fila de `sedes` (tipo y ciudad), no de una lista de códigos. Una sede creada hoy en /admin/sedes tiene
//          emblema sin tocar este archivo.
// ASUME:   que el nombre lo decide `etiquetaDeSede` (packages/shared/src/sedes.ts); acá solo se parte en dos renglones.
// NO HACE: distinguir dos sedes con el mismo título. Eso lo hace el código, y quien dibuja una lista lo agrega (`titulosDeSedes`).
//
// El color es el que Retail ya usa para cada una (`color-sede-*`). La lista de ciudades de abajo solo elige color: una ciudad que no está
// sale en el gris de Central, con su ícono de tienda y su nombre completos.

import { TIPO_SEDE_LABELS, TIPOS_SEDE, etiquetaDeSede, type SedeParaRotular, type TipoSede } from "@cayla-dynamic/shared";

const COLOR_DE_TIENDA: Record<string, string> = { trujillo: "bg-sede-tru", arequipa: "bg-sede-aqp", lima: "bg-sede-lim" };
const GRIS = "bg-sede-central";

/** El tipo, o `central` si llega algo que la base no debería tener: un edificio es lo más neutro. */
export function tipoDeSede(s: SedeParaRotular): TipoSede {
  return TIPOS_SEDE.find((t) => t === s.tipo) ?? "central";
}

export function colorDeSede(s: SedeParaRotular): string {
  const tipo = tipoDeSede(s);
  if (tipo === "central") return GRIS;
  if (tipo === "taller") return "bg-sede-taller";
  return COLOR_DE_TIENDA[s.ciudad?.trim().toLowerCase() ?? ""] ?? GRIS;
}

/** «Tienda» arriba y «Trujillo» abajo. Una central no se dice por su ciudad: «Sede» y su nombre («Central», «Oficina TRU»). */
export function renglonesDeSede(s: SedeParaRotular): { arriba: string; abajo: string } {
  const { titulo } = etiquetaDeSede(s);
  const palabra = TIPO_SEDE_LABELS[tipoDeSede(s)];
  return titulo.startsWith(`${palabra} `) ? { arriba: palabra, abajo: titulo.slice(palabra.length + 1) } : { arriba: "Sede", abajo: titulo };
}

/** El título de cada sede para una lista. Si dos se llaman igual, llevan su código: es lo único que las separa. */
export function titulosDeSedes<S extends SedeParaRotular>(sedes: readonly S[]): { sede: S; titulo: string }[] {
  const rotulos = sedes.map((sede) => ({ sede, ...etiquetaDeSede(sede) }));
  return rotulos.map(({ sede, titulo, texto }) => ({ sede, titulo: rotulos.filter((r) => r.titulo === titulo).length > 1 ? texto : titulo }));
}
