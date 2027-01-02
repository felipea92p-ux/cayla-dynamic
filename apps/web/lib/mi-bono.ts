import type { ClienteCayla } from "@cayla-dynamic/database";
import { nombreDelMesLima } from "@cayla-dynamic/shared";
import { compartirMientrasVuela } from "./compartir-mientras-vuela";

/**
 * Tu bono de cumpleaños, tal como lo contesta `fn_mi_bono_cumpleanos` (0478).
 *
 * POR QUÉ UN ARCHIVO PARA ESTO. Info (/mio), la Bandeja mía y /mio/cumpleanos
 * hacen la misma pregunta —«¿qué me toca con mi bono?»— y la base ya la
 * contesta en UNA función, que además es la puerta del pedido. Acá solo se lee
 * esa respuesta y se decide lo que es de pantalla (cuándo mostrar la tarjeta).
 * Nadie en el frontend vuelve a mirar `bono_estado` del tablero: ese no sabe
 * distinguir un pedido ya hecho pero todavía sin pagar de uno entregado (0478/
 * 0479): para el tablero toda constancia vigente es «entregado». Quién puede recibir el bono —en planilla o
 * practicante, nunca en periodo de prueba ni con un contrato de menos de una semana— lo dice la base
 * (`fn_persona_le_corresponde_bono`, 0520, que unió la 0518 y la 0519).
 */

export type EstadoMiBono =
  /**
   * Lo pidió (firmó) y NO está en ninguna boleta: DO todavía no confirma la
   * transferencia. Es el respaldo —no había periodo de planilla al firmar, o
   * alguien quitó la línea (0479)—; lo normal desde la 0479 es `en_boleta`.
   */
  | "pedido"
  /** Lo firmó, ya está en su boleta y el periodo todavía no se paga (0479). */
  | "en_boleta"
  /** No le corresponde (RxH, en prueba, contrato de menos de una semana — 0520), o su cumpleaños de este año cayó antes del bono o de su ingreso. */
  | "no_aplica"
  /** Falta su fecha de nacimiento en la ficha. */
  | "sin_fecha"
  /** Cumple más adelante este año. */
  | "proximo"
  /** Es su mes y no pasó su plazo (`plazo_hasta`): puede pedirlo. */
  | "este_mes"
  /**
   * Su mes pasó —o su plazo cerró— sin pedirlo: ya no se puede (0630). El
   * plazo es del día 1 de su mes hasta dos días antes del cierre del periodo
   * de pago que termina ese mes; lo calcula `fn_bono_cumpleanos_plazo`.
   */
  | "no_pidio"
  /**
   * SOLO ANTES DE LA 0630: ya cumplió y no lo pidió, y la base todavía lo
   * dejaba pedir. Se conserva para que una base sin la 0630 —o una que la
   * revierta— no rompa la pantalla: la puerta sigue siendo la base.
   */
  | "vencido"
  /** Ya se entregó este año: planilla pagada, transferencia confirmada, o cargo en papel. */
  | "entregado";

/** Por dónde le llega el bono (0479). Null mientras no hay constancia. */
export type ViaBono = "boleta" | "transferencia" | "papel";

export interface MiBono {
  estado: EstadoMiBono;
  mes_cumpleanos: number | null;
  anio: number;
  monto: number | null;
  documento_id: string | null;
  /** Cuándo lo pidió. Null si nunca lo pidió desde el sistema (o si fue en papel). */
  pedido_el: string | null;
  /**
   * Cuándo se lo entregaron: la fecha que confirmó DO, o la escrita en el cargo
   * en papel. Null cuando la vía es la boleta: la planilla no guarda el día
   * exacto en que se transfirió a cada persona, solo el periodo (`periodo_fin`).
   */
  entregado_el: string | null;
  /**
   * Por dónde le llegó o le va a llegar. Opcional en el tipo a propósito: entre
   * que se fusiona el frontend y se pega la 0479, la base todavía no lo manda,
   * y una pantalla que asume que existe se rompería. Sin `via` se lee como el
   * comportamiento de antes de la 0479 (transferencia o papel).
   */
  via?: ViaBono | null;
  /** El cierre del periodo cuya boleta lleva el bono. Solo si la vía es la boleta. */
  periodo_fin?: string | null;
  /**
   * El último día para pedirlo este año (0630). Opcional por la misma razón
   * que `via`: una base sin la 0630 no lo manda, y entonces no se promete fecha.
   */
  plazo_hasta?: string | null;
}

/** «29 de diciembre», de una fecha de Lima ya resuelta (`2026-12-29`). */
function diaDelMes(iso: string): string {
  return `${Number(iso.slice(8, 10))} de ${nombreDelMesLima(iso)}`;
}

/**
 * «Tienes hasta el 29 de diciembre.», o nada si la base no manda el plazo. La
 * única forma de decirle a alguien hasta cuándo puede pedirlo: la usan la
 * invitación de abajo y el saludo de cumpleaños de Info. El saludo era la
 * cuarta copia que la 0630 no vio: siguió diciendo «Tienes todo el mes» del
 * 2026-12-07 al 2026-12-21, con el plazo ya en dos días antes del cierre.
 */
export function plazoParaPedirBono(b: MiBono): string {
  return b.plazo_hasta ? `Tienes hasta el ${diaDelMes(b.plazo_hasta)}.` : "";
}

/**
 * La frase que la invita a pedirlo. Una sola, para Info, su tarjeta y la
 * Bandeja: hasta la 0630 eran tres copias del mismo texto, y la que se olvide
 * al cambiar la regla es la que le promete a alguien un plazo que ya no existe
 * —«aún estás a tiempo» fue exactamente eso.
 */
export function invitacionAPedirBono(b: MiBono): string {
  if (b.estado === "vencido") {
    return "Ya pasó tu cumpleaños y todavía no lo pides: aún estás a tiempo.";
  }
  const plazo = plazoParaPedirBono(b);
  return `Es el mes de tu cumpleaños. Pídelo firmando tu constancia.${plazo ? ` ${plazo}` : ""}`;
}

/**
 * Por qué ya no está el botón. No promete nada que el sistema no haga: no
 * dice «pídelo a DO», dice que hable con DO si algo se lo impidió, porque esa
 * conversación es de una persona, no de una regla.
 */
export function plazoCerradoBono(b: MiBono): string {
  const cuando = b.plazo_hasta ? ` el ${diaDelMes(b.plazo_hasta)}` : "";
  return `El plazo para pedir tu bono de este año cerró${cuando}. Si algo te impidió pedirlo, conversa con Desarrollo Organizacional.`;
}

/** Lo único que habilita el botón «Pedir mi bono». Es la misma condición que exige la base. */
export function puedePedirBono(b: MiBono | null | undefined): boolean {
  return b?.estado === "este_mes" || b?.estado === "vencido";
}

/**
 * ¿Va la tarjeta del bono en el Resumen de Info?
 *
 * Sí cuando hay algo que hacer o que esperar (pedirlo, o ver que ya lo pidió o
 * que ya está en su boleta),
 * y en el mes de su cumpleaños también cuando ya se entregó: es el mes en que
 * lo va a buscar. Y en su mes cuando el plazo ya cerró sin pedirlo (0630): son
 * los dos o tres últimos días, justo cuando va a buscar el botón y ya no está;
 * la tarjeta le dice por qué. Fuera de eso no: una tarjeta que dice «tu
 * cumpleaños es en marzo» durante once meses es ruido que enseña a no mirar el
 * Resumen.
 */
export function mostrarBonoEnInfo(b: MiBono | null | undefined, hoy: string): boolean {
  if (!b) return false;
  if (b.estado === "este_mes" || b.estado === "vencido" || b.estado === "pedido"
      || b.estado === "en_boleta") return true;
  const esSuMes = b.mes_cumpleanos === Number(hoy.slice(5, 7));
  return (b.estado === "entregado" || b.estado === "no_pidio") && esSuMes;
}

/** Lee tu bono. Una sola fila, o null si la sesión no está enlazada con una persona. */
export async function traerMiBono(
  supabase: ClienteCayla,
): Promise<{ bono: MiBono | null; error: { message: string; code?: string } | null }> {
  const { data, error } = await compartirMientrasVuela("fn_mi_bono_cumpleanos", async () => await supabase.rpc("fn_mi_bono_cumpleanos"));
  if (error) return { bono: null, error };
  const fila = ((data ?? []) as unknown as MiBono[])[0] ?? null;
  return {
    bono: fila ? { ...fila, monto: fila.monto === null ? null : Number(fila.monto) } : null,
    error: null,
  };
}
