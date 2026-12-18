// La causa objetiva por defecto de un contrato a plazo fijo no puede afirmar un crecimiento que CAYLA no tiene
// (la plantilla pasó de ~19 a ~13 personas en planilla). Una causa temporal falsa expone a la empresa a que el
// contrato se considere indefinido, así que esta prueba falla si el texto vuelve a hablar de crecimiento.
import { describe, expect, it } from "vitest";
import { CAUSA_OBJETIVA_POR_DEFECTO } from "../apps/web/lib/admin/contrato-causa";

describe("causa objetiva por defecto", () => {
  it("no afirma crecimiento, incremento ni expansión", () => {
    expect(CAUSA_OBJETIVA_POR_DEFECTO).not.toMatch(/crecimient|increment|expansi[oó]n|expandi|aument/i);
  });

  it("dice lo aprobado: reorganiza la plantilla y evalúa la demanda", () => {
    expect(CAUSA_OBJETIVA_POR_DEFECTO).toMatch(/reorganiza su plantilla y reduce su personal/);
    expect(CAUSA_OBJETIVA_POR_DEFECTO).toMatch(/mientras eval[uú]a la demanda/);
  });

  it("no lleva la nota «[REVISAR…]» que bloquea la generación ni nombra una sede", () => {
    expect(CAUSA_OBJETIVA_POR_DEFECTO).not.toContain("[REVISAR");
    expect(CAUSA_OBJETIVA_POR_DEFECTO).not.toMatch(/Central|Taller|Tienda|\$\{/);
  });
});
