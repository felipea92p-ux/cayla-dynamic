/**
 * ¿El papel que se está viendo saldría con un hueco donde va el cargo?
 *
 * Solo el certificado de trabajo lo imprime («desempeñando el cargo de …»). Sin cargo en la ficha salía «el cargo de —» sin que
 * nada avisara, y el papel no se corrige una vez entregado. Acá no se usa `cargoParaUnPapel` (que cae al nombre del área): el
 * certificado da fe del puesto que la persona desempeñó, y un área puesta por defecto no lo es.
 */
export function faltaElCargoEnElPapel(
  documento: "liquidacion" | "certificado" | "constancia" | null,
  papeles: { cargo: string | null } | null,
): boolean {
  return documento === "certificado" && papeles !== null && !papeles.cargo?.trim();
}
