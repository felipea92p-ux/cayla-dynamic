// ============================================================================
// cambio-de-perfil.test.ts — lo que DO lee antes de aprobar un cambio de ficha
// ============================================================================
// Con esto se aprueba, entre otras cosas, a qué cuenta se le paga a alguien. Hasta el 2026-12-30 la Bandeja mostraba las
// claves de la base pegadas: «de: entidad_bancaria: BCP · numero_cuenta: 123». Lo que se cuida: que cada dato lleve su nombre
// en palabras, que se vea qué cambia de verdad y que una clave nueva no aparezca cruda sin que nadie se entere.
// ============================================================================
import { describe, expect, it } from "vitest";
import { cambiosDePerfil, resumenValorPerfil, ROTULO_DE_CAMPO } from "@/lib/admin/bandeja-fuentes";

describe("cambiosDePerfil", () => {
  it("una cuenta de banco: cada dato con su nombre, lo de antes y lo de ahora", () => {
    expect(cambiosDePerfil({ entidad_bancaria: "BCP", numero_cuenta: "123" }, { entidad_bancaria: "BCP", numero_cuenta: "456" })).toEqual([
      { rotulo: "Banco", antes: "BCP", ahora: "BCP", cambia: false },
      { rotulo: "N.° de cuenta", antes: "123", ahora: "456", cambia: true },
    ]);
  });
  it("salen en el orden en que se leen, no en el que los devuelve la base (jsonb ordena por largo de la clave)", () => {
    expect(cambiosDePerfil({}, { numero_cuenta: "456", entidad_bancaria: "BCP" }).map((c) => c.rotulo)).toEqual(["Banco", "N.° de cuenta"]);
    expect(resumenValorPerfil({ numero_cuenta: "456", entidad_bancaria: "BCP" })).toBe("Banco: BCP, N.° de cuenta: 456");
  });
  it("lo que no estaba es null, no un guion", () => {
    expect(cambiosDePerfil({ celular: null }, { celular: "999888777" })).toEqual([{ rotulo: "Celular", antes: null, ahora: "999888777", cambia: true }]);
  });
  it("las listas cerradas y los sí o no se leen en palabras", () => {
    expect(cambiosDePerfil({ hijos_menores: null }, { hijos_menores: true })[0]).toMatchObject({ rotulo: "Hijos menores a cargo", ahora: "Sí" });
    expect(cambiosDePerfil({ estado_civil: "soltera" }, { estado_civil: "casada" })[0]).toMatchObject({ antes: "Soltera/o", ahora: "Casada/o" });
    expect(cambiosDePerfil({}, { vinculo: "hijo" })[0].ahora).not.toBe("hijo");
  });
  it("una foto que reemplaza a otra CAMBIA, y ninguna de las dos rutas se muestra", () => {
    const c = cambiosDePerfil({ foto_dni_anverso_ruta: "abc/anverso.jpg" }, { foto_dni_anverso_ruta: "solicitud/x/1.jpg" });
    expect(c).toEqual([{ rotulo: "Anverso del DNI", antes: "Imagen adjunta", ahora: "Imagen adjunta", cambia: true }]);
  });
  it("si el pedido no guardó qué había antes, no se afirma que no había nada", () => {
    // Un familiar nuevo es siempre un alta: la base guarda «{}» como anterior. `undefined` es «no consta»; `null`, «estaba vacío».
    expect(cambiosDePerfil({}, { nombres: "Luz" })[0].antes).toBeUndefined();
    expect(cambiosDePerfil({ celular: null }, { celular: "9" })[0].antes).toBeNull();
  });
  it("la fecha de nacimiento se lee como fecha, con su año", () => {
    expect(cambiosDePerfil({}, { fecha_nacimiento: "1999-04-02" })[0].ahora).toBe("2 de abril de 1999");
  });
  it("un dato que se borra se ve", () => {
    expect(cambiosDePerfil({ direccion: "Calle 1" }, { direccion: "" })[0]).toMatchObject({ antes: "Calle 1", ahora: null, cambia: true });
  });
  it("una clave que nadie nombró se muestra legible, sin guiones bajos", () => {
    expect(cambiosDePerfil({}, { campo_nuevo: "x" })[0].rotulo).toBe("Campo nuevo");
  });
  it("todo lo que «Editar datos» manda tiene su nombre", () => {
    for (const k of ["celular", "direccion", "emergencia_nombre", "emergencia_vinculo", "emergencia_telefono", "estado_civil", "grado_instruccion",
      "hijos_menores", "entidad_bancaria", "numero_cuenta", "tipo_documento", "documento"]) expect(ROTULO_DE_CAMPO[k], k).toBeTruthy();
  });
});

describe("resumenValorPerfil", () => {
  it("la línea de la lista también va en palabras y sin « · »", () => {
    const t = resumenValorPerfil({ entidad_bancaria: "BCP", numero_cuenta: "123" });
    expect(t).toBe("Banco: BCP, N.° de cuenta: 123");
  });
});
