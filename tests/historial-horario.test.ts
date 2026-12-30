import { describe, it, expect } from "vitest";
import {
  armarHistorial, desdeAuditoria, desdeDisponibilidad, diaDelMotivo, loQueSeVe,
  type FilaAuditoria, type FilaDisponibilidad,
} from "@/lib/historial-horario";

const ELLA = "p-ella";
const LIDER = "p-lider";
const DO = "p-do";

function aud(campo: string, antes: string | null, despues: string | null, motivo: string, cuando: string, id = campo): FilaAuditoria {
  return { id, persona_id: ELLA, campo_modificado: campo, valor_anterior: antes, valor_nuevo: despues,
    corregido_at: cuando, motivo, corregido_por: LIDER };
}

function disp(over: Partial<FilaDisponibilidad>): FilaDisponibilidad {
  return {
    id: "d1", persona_id: ELLA, tipo: "parcial", estado: "aprobada", vigente_desde: "2026-11-10", vigente_hasta: null,
    horario_fijo: false, registrada_por: ELLA, creada_at: "2026-11-03T10:00:00+00:00",
    resuelta_por: LIDER, resuelta_at: "2026-11-04T09:00:00+00:00", respuesta: null,
    disponibilidad_bloques: [{ dia_semana: 2, desde: "08:30:00", hasta: "14:00:00", estado: "no_puede" }],
    ...over,
  };
}

describe("el día que afecta sale del motivo que arma la función", () => {
  it("turno y puesto traen el día; si no, no se inventa", () => {
    expect(diaDelMotivo("Turno del 12/11/2026 cambiado desde la pantalla de Turnos.")).toBe("2026-11-12");
    expect(diaDelMotivo("Puesto del 05/12/2026 planificado desde la pantalla de Turnos.")).toBe("2026-12-05");
    // fn_set_descanso escribe otra frase (0298). Sin ella, los 62 descansos que había en producción salían sin día.
    expect(diaDelMotivo("El 10/01/2027 pasa a descanso desde la pantalla de Turnos. Ese día deja de esperarse trabajo.")).toBe("2027-01-10");
    // Lo que escribe una persona en el motivo de su horario base no es el día que afecta.
    expect(diaDelMotivo("El 05/01/2027 empieza el instituto")).toBeNull();
    expect(diaDelMotivo("Cambio de horario por estudios")).toBeNull();
    expect(diaDelMotivo(null)).toBeNull();
  });
});

describe("cada cambio de la auditoría", () => {
  it("un turno: qué cambió, de qué a qué, qué día y quién", () => {
    const e = desdeAuditoria(aud("turnos.horario", "08:30–14:30", "descanso",
      "Turno del 12/11/2026 cambiado desde la pantalla de Turnos.", "2026-11-03T15:00:00+00:00"))!;
    expect(e.tipo).toBe("turno");
    expect(e.accion).toBe("Turno cambiado");
    expect(e.detalle).toBe("08:30–14:30 → descanso");
    expect(e.dia).toBe("2026-11-12");
    expect(e.quien).toBe(LIDER);
    expect(e.motivo).toBeNull();   // la frase de la función no se repite como motivo
  });

  it("la jornada: en horas, con el motivo que escribió DO y sin la coletilla", () => {
    const e = desdeAuditoria(aud("personas.jornada_semanal_horas", null, "45",
      "Contrato a tiempo completo — No cambia su pago: es la referencia de su semana.", "2026-11-03T15:00:00+00:00"))!;
    expect(e.accion).toBe("Jornada cambiada");
    expect(e.detalle).toBe("Pasa de sin registrar a 45 h por semana");
    expect(e.motivo).toBe("Contrato a tiempo completo");
  });

  it("lo que no es de horario no entra", () => {
    expect(desdeAuditoria(aud("timestamp_marca", "a", "b", "x", "2026-11-03T15:00:00+00:00"))).toBeNull();
  });
});

describe("la disponibilidad", () => {
  it("enviada por ella y aprobada por su líder son dos momentos", () => {
    const es = desdeDisponibilidad(disp({}));
    expect(es.map((e) => e.accion)).toEqual(["Disponibilidad enviada", "Disponibilidad aprobada"]);
    expect(es[0].quien).toBeNull();
    expect(es[0].detalle).toBe("No puede: los martes de 08:30 a 14:00. Desde el 10 nov.");
    expect(es[1].quien).toBe(LIDER);
  });
  it("registrada por otra persona es un solo momento, y dice quién", () => {
    const es = desdeDisponibilidad(disp({ registrada_por: DO, resuelta_por: DO, horario_fijo: true }));
    expect(es).toHaveLength(1);
    expect(es[0].accion).toBe("Disponibilidad registrada por otra persona");
    expect(es[0].quien).toBe(DO);
    expect(es[0].motivo).toBeNull();   // de antes de la 0589: sin motivo del registro
  });
  it("registrada por su líder (0589): dice por qué", () => {
    const es = desdeDisponibilidad(disp({ registrada_por: LIDER, resuelta_por: LIDER, registro_motivo: "otro", registro_detalle: "Lo dejó en el cuaderno" }));
    expect(es).toHaveLength(1);
    expect(es[0].quien).toBe(LIDER);
    expect(es[0].motivo).toBe("Lo dejó en el cuaderno");
  });
  it("conversada: muestra lo que le escribió su líder", () => {
    const es = desdeDisponibilidad(disp({ estado: "conversar", respuesta: "¿Lo vemos el jueves?" }));
    expect(es[1].accion).toBe("Disponibilidad: pidió conversarla");
    expect(es[1].detalle).toBe("«¿Lo vemos el jueves?»");
  });
  it("cerrada (0656): dice por qué y no se la atribuye a nadie", () => {
    const es = desdeDisponibilidad(disp({ estado: "cerrada", resuelta_por: null, respuesta: "Desde ahora van solo límites." }));
    expect(es.map((x) => x.accion)).toEqual(["Disponibilidad enviada", "Disponibilidad cerrada sin aprobar"]);
    expect(es[1]).toMatchObject({ detalle: "Desde ahora van solo límites.", quien: null });
  });
  it("en «Lo mío» le habla a ella", () => {
    expect(desdeDisponibilidad(disp({}), "tu")[0].detalle).toContain("No puedes:");
  });
});

describe("todo junto", () => {
  it("de lo más reciente a lo más viejo, mezclando auditoría y disponibilidad", () => {
    const h = armarHistorial(
      [aud("turnos.horario", "a", "b", "Turno del 12/11/2026 x", "2026-11-05T10:00:00+00:00", "t1"),
       aud("horarios_asignados", null, null, "Cambio por estudios", "2026-11-01T10:00:00+00:00", "h1")],
      [disp({})],
    );
    expect(h.map((e) => e.clave)).toEqual(["a-t1", "d-d1-resuelta", "d-d1-envio", "a-h1"]);
  });
});

describe("lo que todavía no se leyó se dice, no se esconde", () => {
  const t = (id: string, dia: string) => aud("turnos.horario", "a", "b", "Turno del 12/11/2026 x", `2026-11-${dia}T10:00:00+00:00`, id);

  it("con todo leído se ve todo y no falta nada", () => {
    const h = armarHistorial([t("t1", "05")], [disp({})]);
    expect(loQueSeVe(h, 0)).toEqual({ visibles: h, faltan: 0 });
  });

  it("una disponibilidad más vieja que el último cambio leído espera su tanda, y se cuenta", () => {
    // Leídos dos turnos (6 y 5 de nov.) de cinco: la disponibilidad del 4 y del 3 está más atrás de lo que ya se sabe.
    const h = armarHistorial([t("t2", "06"), t("t1", "05")], [disp({})]);
    const { visibles, faltan } = loQueSeVe(h, 3);
    expect(visibles.map((e) => e.clave)).toEqual(["a-t2", "a-t1"]);
    expect(faltan).toBe(5);
  });

  it("la que cae entre dos cambios leídos sí se ve", () => {
    const h = armarHistorial([t("t2", "06"), t("t0", "02")], [disp({})]);
    const { visibles, faltan } = loQueSeVe(h, 1);
    expect(visibles.map((e) => e.clave)).toEqual(["a-t2", "d-d1-resuelta", "d-d1-envio", "a-t0"]);
    expect(faltan).toBe(1);
  });
});
