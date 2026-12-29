// ============================================================================
// alcance-de-cambios.ts — hasta cuándo valen los cambios de la semana: solo esos días, fijos o entre dos fechas (0655)
// ============================================================================
// PROMETE: decir en palabras, ANTES de guardar y persona por persona, qué va a quedar; y, por tema, lo que cambia o se queda igual sin
//          que se vea en la semana que se mira.
// ASUME:   que el plan viene de fn_cambios_de_semana_plan. Qué cambia lo decide la base, una sola vez, y es lo que recorre la función
//          que guarda. Aquí solo se redacta, igual que en horario-en-fechas.ts, que hace esto mismo para una persona.
// ============================================================================
import { diaMes, lista } from "@/lib/disponibilidad";
import type { Cambio } from "./edicion-semana";
import { DIAS_SEMANA, diaYFecha, losDias } from "./horario-en-fechas";
import { horaCorta } from "./vista-horarios";

export type AlcanceDeCambios = "semana" | "fijo" | "fechas";

/** Una fila de fn_cambios_de_semana_plan. Qué significa cada `que` está en la 0650. */
export interface FilaDeVarias {
  persona_id: string;
  dia: string;
  que: string;
  antes: string | null;
}

const diaDe = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const POSICION = new Map(DIAS_SEMANA.map((d, i) => [d.dia, i]));

/** «de lunes a viernes» si van seguidos y son tres o más; si no, «los lunes y jueves». */
export function diasEnPalabras(dias: readonly number[]): string {
  const en = [...new Set(dias)].map((d) => POSICION.get(d)!).sort((a, b) => a - b);
  const seguidos = en.length >= 3 && en.at(-1)! - en[0] === en.length - 1;
  const singular = (i: number) => DIAS_SEMANA[i].plural.replace(/(sábado|domingo)s$/, "$1");
  return seguidos ? `de ${singular(en[0])} a ${singular(en.at(-1)!)}` : losDias(dias);
}

export interface ResumenDeVarias {
  /** Lo que queda, una línea por persona. */
  quienes: { id: string; nombre: string; texto: string }[];
  /** Lo que no se ve en la semana que se mira, una línea por tema. */
  ademas: string[];
  /** Guardar no cambiaría ningún día. */
  nada: boolean;
  /** Cuántos descansos de otras semanas se quedan: si hay, se ofrece cambiarlos también. */
  descansos: number;
}

/** Más fechas que estas de una persona se cuentan; y más personas que estas, también. */
const FECHAS = 3, PERSONAS = 4;

export function resumenDeVarias(plan: readonly FilaDeVarias[], pedido: {
  alcance: Exclude<AlcanceDeCambios, "semana">;
  desde: string;
  hasta: string;
  cambios: readonly Cambio[];
  nombre: (personaId: string) => string;
  /** Los cambios son de «los lunes» y no de un lunes: ninguno puede quedar fuera de las fechas elegidas (Horario base). */
  sinFechas?: boolean;
}): ResumenDeVarias {
  const { alcance, desde, hasta, cambios, nombre, sinFechas = false } = pedido;
  const gente = [...new Set(cambios.map((c) => c.personaId))].map((id) => ({ id, nombre: nombre(id), suyos: cambios.filter((c) => c.personaId === id) }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const del = (id: string, ...que: string[]) => plan.filter((f) => f.persona_id === id && que.includes(f.que));
  /** «Ana T. (lun 11 ene y lun 18 ene) y Luz Q. (mar 12 ene)». */
  const aQuienes = (fechas: (g: (typeof gente)[number]) => string[], decir = diaYFecha): { cuantas: number; texto: string } => {
    const filas = gente.flatMap((g) => {
      const f = [...new Set(fechas(g))].sort().map(decir);
      return f.length ? [`${g.nombre} (${f.length <= FECHAS ? lista(f) : `${f.slice(0, FECHAS - 1).join(", ")} y ${f.length - FECHAS + 1} más`})`] : [];
    });
    return { cuantas: filas.length, texto: filas.length <= PERSONAS ? lista(filas) : `${filas.slice(0, PERSONAS - 1).join(", ")} y ${filas.length - PERSONAS + 1} personas más` };
  };
  const dentro = (f: string) => sinFechas || (f >= desde && (alcance === "fijo" || f <= hasta));

  // Entre fechas, quien no tiene ningún día en ese rango no sale: no le cambia nada.
  const quienes = gente.flatMap((g) => {
    if (alcance === "fechas" && !plan.some((f) => f.persona_id === g.id)) return [];
    const porTurno = new Map<string, number[]>();
    for (const c of [...g.suyos].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
      const texto = c.turno ? `${horaCorta(c.turno.entrada / 60)}–${horaCorta(c.turno.salida / 60)}` : "descansa";
      porTurno.set(texto, [...(porTurno.get(texto) ?? []), diaDe(c.fecha)]);
    }
    // Aparte y como acción: «sin almuerzo los martes» hacía pensar que los otros días sí almuerza, y quizá nunca lo llevaron.
    const almuerzo = (pone: boolean) => {
      const dias = g.suyos.filter((c) => c.turno && c.refrigerio !== undefined && c.refrigerio > 0 === pone).map((c) => diaDe(c.fecha));
      const deQue = dias.length === g.suyos.filter((c) => c.turno).length ? "" : ` ${diasEnPalabras(dias)}`;
      return dias.length ? [`se ${pone ? "agrega" : "quita"} el almuerzo${deQue}`] : [];
    };
    return [{ id: g.id, nombre: g.nombre, texto: [...[...porTurno].map(([texto, dias]) => `${texto} ${diasEnPalabras(dias)}`), ...almuerzo(false), ...almuerzo(true)].join("; ") }];
  });

  const elegido = (g: (typeof gente)[number], f: string) => g.suyos.some((c) => c.fecha === f);
  const puestos = aQuienes((g) => (alcance === "fijo" ? del(g.id, "cambia", "libera").map((f) => f.dia).filter((f) => !elegido(g, f)) : []));
  const despues = aQuienes((g) => del(g.id, "horario").map((f) => f.dia).filter((f) => f > desde), (f) => `desde el ${diaMes(f)}`);
  const descansos = aQuienes((g) => del(g.id, "descanso").map((f) => f.dia));
  const feriados = aQuienes((g) => del(g.id, "feriado").map((f) => f.dia));
  const fuera = aQuienes((g) => g.suyos.map((c) => c.fecha).filter((f) => !dentro(f)));
  const cambian = plan.filter((f) => f.que === "cambia" || f.que === "libera").length;
  const s = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

  return {
    quienes,
    ademas: [
      ...(alcance === "fechas" && cambian > 0 ? [`${s(cambian, "Cambia un día", `Cambian ${cambian} días`)}. Después vuelve a mandar su horario base.`] : []),
      ...(puestos.cuantas ? [`${s(puestos.cuantas, "Ya tenía", "Ya tenían")} otro turno puesto, y también cambia: ${puestos.texto}.`] : []),
      ...(despues.cuantas ? [`También cambia el horario que ya estaba listo para después: ${despues.texto}.`] : []),
      ...(descansos.cuantas ? [`Se queda su descanso: ${descansos.texto}.`] : []),
      ...(feriados.cuantas ? [`Feriado sin turno, se queda así: ${feriados.texto}.`] : []),
      ...(fuera.cuantas ? [`Queda fuera de esas fechas y no cambia: ${fuera.texto}.`] : []),
    ],
    nada: alcance === "fechas" && cambian === 0,
    descansos: plan.filter((f) => f.que === "descanso").length,
  };
}
