// Las dos cuentas de fechas de las que depende que la siembra termine. Aparte de sembrar.mjs, que al importarse ya siembra,
// para que tests/siembra-local.test.ts las recorra día por día: hasta el 2026-12-29 fallaban solo en algunas fechas.

const fecha = (d) => d.toISOString().slice(0, 10);
export const sumarDias = (iso, n) => fecha(new Date(Date.parse(iso) + n * 86400000));

/**
 * El periodo de planilla de `hoy` (atras = 0) o uno anterior. Todos terminan el 28 y cada uno empieza al día siguiente del anterior: el 29 o,
 * si febrero no lo tiene, el 1 de marzo. Se cuenta desde el cierre a propósito: armar «el 29 de febrero» daba el 1 de marzo, y con ese
 * mes de más los periodos se pisaban de marzo a mayo.
 */
export function periodo(hoy, atras = 0) {
  const [anio, mes, dia] = hoy.split("-").map(Number);
  const cierre = (n) => fecha(new Date(Date.UTC(anio, mes - 1 + (dia > 28 ? 1 : 0) - n, 28)));
  return { ini: sumarDias(cierre(atras + 1), 1), fin: cierre(atras) };
}

/**
 * El día en que alguien olvida marcar su salida, para que Correcciones tenga un caso: hace dos días o, si no, ayer. Siempre dentro del
 * periodo abierto: los anteriores se pagan en la misma siembra, y la base no deja cerrar un mes con un día sin salida (0629). El día en
 * que empieza un periodo no hay ninguno así, y nadie olvida nada: null.
 */
export function diaDelOlvido(hoy) {
  const { ini } = periodo(hoy);
  return [sumarDias(hoy, -2), sumarDias(hoy, -1)].find((d) => d >= ini) ?? null;
}
