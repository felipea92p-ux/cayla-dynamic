// La causa objetiva con que nace un contrato a plazo fijo (cláusula PRIMERA).
//
// Por qué dice esto y no lo de antes: el texto anterior afirmaba «crecimiento sostenido» y «etapa de
// expansión», y eso es falso para CAYLA (la plantilla pasó de ~19 a ~13 personas en planilla). Una causa
// temporal que no es verdad expone a la empresa a que el contrato se considere de plazo indeterminado.
// Tampoco se interpola la sede: la misma causa vale para Central y para las tiendas.
//
// El texto lo aprobó Felipe; falta que lo valide el contador. Si cambia la realidad de la empresa, se
// cambia acá y no en la pantalla. `tests/contrato-causa.test.ts` falla si vuelve a hablar de crecimiento.
export const CAUSA_OBJETIVA_POR_DEFECTO =
  `La causa objetiva determinante de la contratación es la siguiente: LA EMPRESA reorganiza su plantilla ` +
  `y reduce su personal, y mantiene a quienes han demostrado buen desempeño por un plazo determinado, ` +
  `mientras evalúa la demanda de su actividad comercial. La presente contratación responde a esa ` +
  `necesidad temporal.`;
