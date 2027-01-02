// ============================================================================
// asi-queda.ts — cómo quedarían las marcas del día con el cambio que se está por guardar
// ============================================================================
// QUÉ PROMETE   · la lista de marcas del día con el cambio puesto, y si esa secuencia sería posible. Se ve ANTES de guardar.
// QUÉ NO DICE   · horas ni tardanza: eso lo calcula la base, y repetirlo aquí sería una segunda versión del pago.
// ============================================================================
import type { TipoMarca } from "@cayla-dynamic/shared";
import { instanteDeMarca } from "./hora-de-marca";
import { docePasadas } from "./hora-escrita";
import { problemaDelDia, type MarcaDeSecuencia, type ProblemaDelDia } from "./problema-del-dia";

export type CambioPensado =
  | { modo: "agregar"; tipo: TipoMarca | null; hora: string | null }
  | { modo: "editar"; id: string; tipo: TipoMarca; hora: string | null; anularTambien: readonly string[] }
  | { modo: "anular"; id: string }
  | { modo: "reactivar"; marca: MarcaDeSecuencia }
  | { modo: "confirmar"; id: string };

export interface PasoPensado {
  clave: string;
  tipo: TipoMarca;
  /** `null`: la marca que se agrega todavía no tiene hora. */
  marca: MarcaDeSecuencia | null;
  estado: "igual" | "cambia" | "se_anula";
}

export const ID_NUEVA = "nueva";

export function asiQueda(activas: readonly MarcaDeSecuencia[], c: CambioPensado, fecha: string): {
  pasos: PasoPensado[];
  /** `null` si queda en orden. No se dice nada mientras falte la hora. */
  problema: ProblemaDelDia | null;
  completo: boolean;
  /** Las que contarían, ya con el cambio. */
  quedan: MarcaDeSecuencia[];
} {
  const quedan: MarcaDeSecuencia[] = [];
  const seAnulan: MarcaDeSecuencia[] = [];
  let cambiada: string | null = null;
  let completo = true;

  for (const m of activas) {
    const fuera = (c.modo === "anular" && c.id === m.id) || (c.modo === "editar" && c.anularTambien.includes(m.id));
    if (fuera) { seAnulan.push(m); continue; }
    if (c.modo === "editar" && c.id === m.id) {
      const instante = instanteDeMarca(fecha, c.hora);
      cambiada = m.id;
      completo = instante !== null;
      quedan.push({ id: m.id, tipo: c.tipo, timestamp_marca: instante ?? m.timestamp_marca });
      continue;
    }
    if (c.modo === "confirmar" && c.id === m.id) cambiada = m.id;
    quedan.push(m);
  }
  if (c.modo === "reactivar") { quedan.push(c.marca); cambiada = c.marca.id; }
  if (c.modo === "agregar") {
    const instante = instanteDeMarca(fecha, c.hora);
    completo = c.tipo !== null && instante !== null;
    if (c.tipo !== null && instante !== null) { quedan.push({ id: ID_NUEVA, tipo: c.tipo, timestamp_marca: instante }); cambiada = ID_NUEVA; }
  }

  const orden = (a: MarcaDeSecuencia, b: MarcaDeSecuencia) => Date.parse(a.timestamp_marca) - Date.parse(b.timestamp_marca) || (a.id < b.id ? -1 : 1);
  const pasos: PasoPensado[] = [...quedan, ...seAnulan].sort(orden).map((m) => ({
    clave: m.id, tipo: m.tipo, marca: m, estado: seAnulan.includes(m) ? "se_anula" : m.id === cambiada ? "cambia" : "igual",
  }));

  // La que se agrega y aún no tiene hora se dibuja en el hueco que le toca: donde el día la está pidiendo, o al principio o al final.
  if (c.modo === "agregar" && c.tipo !== null && !completo) {
    const falta = problemaDelDia(activas)?.falta;
    const i = falta?.tipo === c.tipo ? pasos.findIndex((p) => p.clave === falta.antesDe) : c.tipo === "entrada" ? 0 : pasos.length;
    pasos.splice(i, 0, { clave: ID_NUEVA, tipo: c.tipo, marca: null, estado: "cambia" });
  }
  return { pasos, problema: completo ? problemaDelDia(quedan) : null, completo, quedan };
}

/**
 * ¿Escribió la hora de la tarde como si fuera de la mañana? Si con «06:32» el día no cuadra y con «18:32» sí, devuelve «18:32».
 * Se ofrece; no se cambia solo.
 */
export function quizaDeLaTarde(activas: readonly MarcaDeSecuencia[], c: CambioPensado, fecha: string): string | null {
  if ((c.modo !== "agregar" && c.modo !== "editar") || !c.hora) return null;
  const tarde = docePasadas(c.hora);
  if (!tarde || asiQueda(activas, c, fecha).problema === null) return null;
  return asiQueda(activas, { ...c, hora: tarde }, fecha).problema === null ? tarde : null;
}
