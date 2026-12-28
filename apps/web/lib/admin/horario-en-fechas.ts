// ============================================================================
// horario-en-fechas.ts — cambiar una hora «de aquí en adelante» o «entre fechas» (0650)
// ============================================================================
// PROMETE: decir en palabras, ANTES de guardar, qué va a cambiar y qué se queda como está.
// ASUME:   que el plan viene de fn_horario_en_fechas_plan. Qué cambia lo decide la base, una sola vez, y es lo mismo que
//          recorre la función que guarda. Aquí no se vuelve a decidir nada: solo se redacta.
//
// Por qué existe: «De aquí en adelante» cambiaba el horario base y callaba que los días siguientes ya tenían su turno puesto,
// que manda sobre la base. La pantalla decía «actualizado» y el lunes siguiente seguía con la hora vieja (2026-12-28).
// ============================================================================
import { sumarDias } from "@cayla-dynamic/shared";
import { diaMes, lista as unir } from "@/lib/disponibilidad";

export type Alcance = "dia" | "adelante" | "fechas";

/** Una fila de fn_horario_en_fechas_plan. Qué significa cada `que` está en la 0650. */
export interface FilaDelPlan {
  dia: string;
  que: string;
  antes: string | null;
}

/** Lunes primero, como se piensa la semana; 0 = domingo, como guarda la base. */
export const DIAS_SEMANA: readonly { dia: number; corto: string; plural: string }[] = [
  { dia: 1, corto: "Lun", plural: "lunes" }, { dia: 2, corto: "Mar", plural: "martes" }, { dia: 3, corto: "Mié", plural: "miércoles" },
  { dia: 4, corto: "Jue", plural: "jueves" }, { dia: 5, corto: "Vie", plural: "viernes" }, { dia: 6, corto: "Sáb", plural: "sábados" },
  { dia: 0, corto: "Dom", plural: "domingos" },
];

/** Cuatro semanas, los dos días incluidos: el rango con el que nace «Entre fechas», para que ninguna fecha arranque vacía. */
export const hastaPorDefecto = (desde: string) => sumarDias(desde, 27);

const diaDe = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();

/** «los lunes», «los lunes, martes y sábados», en el orden de la semana. */
export const losDias = (dias: readonly number[]) => `los ${unir(DIAS_SEMANA.filter((d) => dias.includes(d.dia)).map((d) => d.plural))}`;

/** Que una fecha («lun 4 ene») o un rango de horas («07:45–14:15») no se parta entre dos renglones. */
const junto = (t: string) => t.replaceAll(" ", "\u00a0").replaceAll("–", "\u2060–\u2060");

/** «lun 4 ene». */
export const diaYFecha = (iso: string) => junto(`${DIAS_SEMANA.find((d) => d.dia === diaDe(iso))!.corto.toLowerCase()} ${diaMes(iso)}`);

const TOPE = 6;
/** Las fechas de una lista, con lo que decían si se pide. Pasadas seis se cuentan: con cuarenta escritas no se lee ninguna. */
function fechas(filas: readonly FilaDelPlan[], conAntes = false): string {
  const textos = filas.map((f) => `${diaYFecha(f.dia)}${conAntes && f.antes ? ` (${junto(f.antes)})` : ""}`);
  return textos.length <= TOPE ? unir(textos) : `${textos.slice(0, TOPE - 1).join(", ")} y ${textos.length - TOPE + 1} más`;
}

export interface Resumen {
  /** Qué hace guardar. */
  hace: string;
  /** Lo que conviene mirar antes: lo que cambia sin que se vea en esta semana, y lo que no cambia. */
  ademas: string[];
  /** Guardar no cambiaría nada. */
  nada: boolean;
  /** Cuántos días de descanso se quedan: si hay, la ventana ofrece cambiarlos también. */
  descansos: number;
}

export function resumenDelPlan(plan: readonly FilaDelPlan[], pedido: {
  alcance: Exclude<Alcance, "dia">;
  dias: readonly number[];
  desde: string;
  hasta: string;
  /** El día que se abrió. */
  abierto: string;
  /** Esos días dejan de trabajarse. Solo «de aquí en adelante». */
  descansa?: boolean;
}): Resumen {
  const { alcance, dias, desde, hasta, abierto, descansa = false } = pedido;
  const de = (...que: string[]) => plan.filter((f) => que.includes(f.que));
  const cambian = de("cambia", "libera"), descansos = de("descanso"), feriados = de("feriado");
  const dentro = dias.includes(diaDe(abierto)) && abierto >= desde && (alcance === "adelante" || abierto <= hasta);
  const quedan = [
    ...(descansos.length ? [`Se queda su descanso: ${fechas(descansos)}.`] : []),
    ...(feriados.length ? [`Feriado sin turno, se queda así: ${fechas(feriados)}.`] : []),
    ...(dentro ? [] : [`El ${diaYFecha(abierto)} no cambia.`]),
  ];

  if (alcance === "adelante") {
    const otros = cambian.filter((f) => f.dia !== abierto);
    const despues = de("horario").filter((f) => f.dia > desde);
    return {
      hace: descansa
        ? `Descansa ${losDias(dias)}, desde el ${junto(diaMes(desde))}: ${dias.length === 1 ? "ese día sale" : "esos días salen"} de su horario base.`
        : `Cambia su horario base de ${losDias(dias)}, desde el ${junto(diaMes(desde))}.`,
      ademas: [
        ...(otros.length ? [`${otros.length === 1 ? "Ya estaba puesto y también cambia" : "Ya estaban puestos y también cambian"}: ${fechas(otros, true)}.`] : []),
        ...(despues.length ? [`También cambia el horario que ya estaba listo para ${unir(despues.map((f) => `el ${junto(diaMes(f.dia))}`))}.`] : []),
        ...quedan,
      ],
      nada: false,
      descansos: descansos.length,
    };
  }
  if (cambian.length === 0) {
    return { hace: de("igual").length ? "Ya tiene esas horas en esos días." : "Ningún día cambiaría.", ademas: quedan, nada: true, descansos: descansos.length };
  }
  return {
    hace: `Cambia ${cambian.length === 1 ? "un día" : `${cambian.length} días`}: ${fechas(cambian)}. Después vuelve a su horario base.`,
    ademas: quedan,
    nada: false,
    descansos: descansos.length,
  };
}
