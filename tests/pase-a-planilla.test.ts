import { describe, expect, it } from "vitest";
import {
  bloqueoDeOpcion,
  consecuenciaDeOpcion,
  contratoDelPase,
  paseParaContrato,
  textoContratoDelPase,
  tipoDeContratoConPase,
  cuandoSeAplica,
  ESTADO_PASE,
  paseDe,
  personasConPaseEnMarcha,
  situacionDelPase,
  textoImposible,
  tituloDeOpcion,
  type FilaPase,
  type OpcionDePase,
} from "../apps/web/lib/admin/pase-a-planilla";

// El pase de honorarios a planilla (0639). Qué fechas son posibles lo decide la base; aquí se prueba que cada
// una se diga sin ambigüedad, porque de esa frase depende por cuál vínculo se paga un mes.

const opcion = (o: Partial<OpcionDePase>): OpcionDePase => ({
  desde: "2026-12-03",
  clase: "primer_dia",
  periodo_ini: "2026-11-29",
  periodo_fin: "2026-12-31",
  por_pagar: [],
  falta_fecha: false,
  aplicable_hoy: true,
  imposible: null,
  choca_ini: null,
  choca_fin: null,
  ...o,
});

const pase = (p: Partial<FilaPase>): FilaPase => ({
  id: "pase-1",
  persona_id: "persona-1",
  persona: "Rosa Lab",
  sede: "TRU",
  desde: "2027-01-01",
  clase: "periodo_siguiente",
  estado: "espera_pago",
  imposible: null,
  choca_ini: null,
  choca_fin: null,
  por_pagar: [{ fecha_ini: "2026-11-29", fecha_fin: "2026-12-31" }],
  falta_fecha: true,
  programado_at: "2026-12-17T15:00:00Z",
  programado_por: "Dana Lab",
  aplicado_at: null,
  aplicado_solo: false,
  ...p,
});

describe("las tres fechas posibles", () => {
  it("cada clase tiene su título, con la fecha a la vista", () => {
    expect(tituloDeOpcion(opcion({}))).toBe("Desde su primer día, el 03/12/2026");
    expect(tituloDeOpcion(opcion({ clase: "inicio_de_periodo", desde: "2026-11-29" })))
      .toBe("Desde el inicio del periodo, el 29/11/2026");
    expect(tituloDeOpcion(opcion({ clase: "periodo_siguiente", desde: "2027-01-01" })))
      .toBe("Desde el periodo que viene, el 01/01/2027");
  });

  it("desde su primer día: todo va por planilla y no hace falta locación", () => {
    const texto = consecuenciaDeOpcion(opcion({}));
    expect(texto).toContain("Todo lo que trabajó se paga por planilla");
    expect(texto).toContain("No necesita contrato de locación");
  });

  it("desde el inicio de un periodo: ese periodo entero por planilla, los anteriores no se tocan", () => {
    const texto = consecuenciaDeOpcion(opcion({ clase: "inicio_de_periodo", desde: "2026-11-29" }));
    expect(texto).toContain("del 29/11/2026 al 31/12/2026 se paga entero por planilla");
    expect(texto).toContain("Los anteriores quedan como se pagaron");
  });

  it("desde el periodo que viene: el corte es la víspera, no el mismo día", () => {
    const texto = consecuenciaDeOpcion(opcion({
      clase: "periodo_siguiente", desde: "2027-01-01", periodo_ini: null, periodo_fin: null,
    }));
    expect(texto).toBe("Lo trabajado hasta el 31/12/2026 se paga por honorarios. Desde el 01/01/2027, por planilla.");
  });
});

describe("una fecha que solo bloquea el pago marcado de la persona", () => {
  it("la que se puede elegir no trae bloqueo", () => {
    expect(bloqueoDeOpcion(opcion({}))).toBeNull();
  });

  it("la bloqueada dice en qué periodo figura pagada y cómo se destraba", () => {
    const texto = bloqueoDeOpcion(opcion({
      imposible: "pago_marcado", choca_ini: "2026-11-29", choca_fin: "2026-12-31", aplicable_hoy: false,
    }));
    expect(texto).toBe(
      "En el periodo del 29/11/2026 al 31/12/2026 ya figura marcada como pagada. Si ese pago no se hizo, desmárcalo en Planilla y vuelve aquí.",
    );
  });
});

describe("cuándo se aplica", () => {
  it("sin nada que esperar, en el momento", () => {
    expect(cuandoSeAplica(opcion({}))).toBe("Se aplica en el momento.");
  });

  it("si solo falta la fecha, dice la fecha", () => {
    expect(cuandoSeAplica(opcion({ desde: "2027-01-01", falta_fecha: true }))).toBe("Se aplica sola el 01/01/2027.");
  });

  it("si falta pagar un periodo, lo nombra y dice que son los dos grupos", () => {
    expect(cuandoSeAplica(opcion({
      desde: "2027-01-01", falta_fecha: true, por_pagar: [{ fecha_ini: "2026-11-29", fecha_fin: "2026-12-31" }],
    }))).toBe(
      "Se aplica sola desde el 01/01/2027, cuando el periodo del 29/11/2026 al 31/12/2026 esté pagado del todo: honorarios y planilla.",
    );
  });

  it("con varios periodos por pagar, concuerda en plural", () => {
    const texto = cuandoSeAplica(opcion({
      desde: "2026-11-29",
      por_pagar: [
        { fecha_ini: "2026-09-29", fecha_fin: "2026-10-28" },
        { fecha_ini: "2026-10-29", fecha_fin: "2026-11-28" },
      ],
    }));
    expect(texto).toBe(
      "Se aplica sola cuando los periodos del 29/09/2026 al 28/10/2026 y del 29/10/2026 al 28/11/2026 estén pagados del todo: honorarios y planilla.",
    );
  });
});

describe("un pase ya programado", () => {
  it("mientras espera, dice qué espera y que la persona sigue por honorarios", () => {
    const texto = situacionDelPase(pase({}));
    expect(texto).toContain("cuando el periodo del 29/11/2026 al 31/12/2026 esté pagado del todo");
    expect(texto).toContain("Hasta entonces sigue por honorarios.");
  });

  it("lista: avisa que se aplica sola de madrugada", () => {
    expect(situacionDelPase(pase({ estado: "lista", por_pagar: [], falta_fecha: false })))
      .toContain("se aplica sola esta madrugada");
  });

  it("un pase que quedó imposible no promete aplicarse: manda a cancelarlo", () => {
    const texto = situacionDelPase(pase({ estado: "imposible", imposible: "mes_con_pago" }));
    expect(texto).toContain("pagada a medias");
    expect(texto).toContain("Cancela este pase");
    expect(texto).not.toContain("Se aplica sola");
  });

  it("un motivo que la pantalla no conoce sigue mandando a cancelar, no queda mudo", () => {
    expect(textoImposible({ imposible: "algo_nuevo", desde: "2027-01-01", choca_ini: null, choca_fin: null }))
      .toContain("Cancélalo");
  });

  it("si después de programar se le marcó un pago, nombra el periodo y da las dos salidas", () => {
    const texto = situacionDelPase(pase({
      estado: "imposible", imposible: "pago_marcado", choca_ini: "2026-11-29", choca_fin: "2026-12-31",
    }));
    expect(texto).toContain("En el periodo del 29/11/2026 al 31/12/2026 ya figura marcada como pagada");
    expect(texto).toContain("desmárcalo en Planilla");
    expect(texto).toContain("cancela este pase");
  });

  it("si la persona dejó de estar por honorarios, el pase no se va a aplicar y lo dice", () => {
    expect(situacionDelPase(pase({ estado: "ya_no_es_honorarios" }))).toContain("no se va a aplicar");
  });

  it("uno aplicado por la tarea de la madrugada lo dice", () => {
    expect(situacionDelPase(pase({ estado: "aplicado", aplicado_at: "2027-01-03T05:10:00Z", aplicado_solo: true })))
      .toContain("Se aplicó sola");
  });

  it("todo estado tiene su etiqueta", () => {
    for (const e of ["lista", "espera_pago", "espera_fecha", "imposible", "ya_no_es_honorarios", "aplicado"] as const) {
      expect(ESTADO_PASE[e].texto.length).toBeGreaterThan(0);
    }
  });
});

describe("el pase abierto de una persona", () => {
  it("«en marcha» deja fuera al aplicado y al imposible: ese no llega solo", () => {
    const de = (estado: "espera_pago" | "imposible" | "aplicado" | "lista") => ({ persona_id: estado, estado });
    expect([...personasConPaseEnMarcha([de("espera_pago"), de("imposible"), de("aplicado"), de("lista")])]).toEqual(["espera_pago", "lista"]);
  });

  it("uno aplicado no cuenta como abierto: la persona puede programar otro", () => {
    const pases = [pase({ estado: "aplicado" })];
    expect(paseDe(pases, "persona-1")).toBeNull();
  });

  it("encuentra el suyo y no el de otra persona", () => {
    const pases = [pase({ id: "a", persona_id: "otra" }), pase({ id: "b" })];
    expect(paseDe(pases, "persona-1")?.id).toBe("b");
    expect(paseDe(pases, "nadie")).toBeNull();
  });
});

// El contrato de trabajo se genera y se firma antes de que el pase se aplique. De esto depende con qué tipo y
// con qué fecha de inicio nace: «nuevo», desde el día del pase.
describe("el contrato de trabajo de quien pasa a planilla", () => {
  const pases = [
    { persona_id: "ana", estado: "espera_pago" as const, desde: "2026-11-29" },
    { persona_id: "may", estado: "aplicado" as const, desde: "2026-12-03" },
  ];
  const firmado = { fecha_inicio: "2026-11-29", fecha_firma: "2026-12-18" };
  const borrador = { fecha_inicio: "2026-11-29", fecha_firma: null };
  // De una etapa anterior: empezó antes del pase.
  const viejo = { fecha_inicio: "2024-01-01", fecha_firma: "2024-01-01" };

  it("falta mientras no haya uno que empiece con el pase o después", () => {
    expect(contratoDelPase(pases[0]!, [])).toBe("falta");
    expect(contratoDelPase(pases[0]!, [viejo])).toBe("falta");
  });

  it("generado sin firma no es firmado", () => {
    expect(contratoDelPase(pases[0]!, [borrador])).toBe("por_firmar");
    expect(contratoDelPase(pases[0]!, [viejo, borrador])).toBe("por_firmar");
    expect(contratoDelPase(pases[0]!, [borrador, firmado])).toBe("firmado");
  });

  it("cada estado se dice con una frase distinta", () => {
    const frases = (["falta", "por_firmar", "firmado"] as const).map(textoContratoDelPase);
    expect(new Set(frases).size).toBe(3);
  });

  it("el pase decide el contrato que falta, esté abierto o ya aplicado", () => {
    expect(paseParaContrato(pases, "ana", [])?.desde).toBe("2026-11-29");
    expect(paseParaContrato(pases, "may", [])?.desde).toBe("2026-12-03");
  });

  it("y deja de decidir cuando ese contrato ya existe, o si la persona no tiene pase", () => {
    expect(paseParaContrato(pases, "ana", [borrador])).toBeNull();
    expect(paseParaContrato(pases, "ana", [viejo])?.desde).toBe("2026-11-29");
    expect(paseParaContrato(pases, "otra", [])).toBeNull();
  });
});

describe("el tipo de contrato de quien pasa a planilla", () => {
  it("su «renovación» es «nuevo»: no tiene contrato de trabajo que renovar", () => {
    expect(tipoDeContratoConPase("renovacion", true)).toBe("nuevo");
  });

  it("los demás tipos se respetan: DO puede elegirle un indefinido", () => {
    expect(tipoDeContratoConPase("indefinido", true)).toBe("indefinido");
    expect(tipoDeContratoConPase("nuevo", true)).toBe("nuevo");
    expect(tipoDeContratoConPase("adendum", true)).toBe("adendum");
  });

  it("sin pase, o con su contrato ya generado, nada cambia", () => {
    expect(tipoDeContratoConPase("renovacion", false)).toBe("renovacion");
    expect(tipoDeContratoConPase("nuevo", false)).toBe("nuevo");
  });
});
