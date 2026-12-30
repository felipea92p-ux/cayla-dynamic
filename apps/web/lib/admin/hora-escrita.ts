// ============================================================================
// hora-escrita.ts — una hora de 24 h que se teclea de corrido
// ============================================================================
// QUÉ PROMETE   · entender lo que alguien escribe («1832», «18:32», «6:32 pm») y devolver «HH:MM», o `null` si no es una hora.
// POR QUÉ       · `<input type="time">` se dibuja como diga el idioma del navegador: en unas computadoras pide a. m. o p. m. y en
//                 otras no, mientras el resto de la pantalla está en 24 h. Y es el campo que ya perdió una hora completa
//                 (ver hora-de-marca.ts, 2026-11-13). Un texto propio se ve igual en todas y avisa siempre lo que tiene.
// ============================================================================

const dos = (n: number) => String(n).padStart(2, "0");

/** «HH:MM» de lo que se escribió, o `null`. Con «p» o «a» se entiende la forma de 12 horas. */
export function leerHora(texto: string): string | null {
  const t = texto.trim().toLowerCase();
  const digitos = t.replace(/\D/g, "");
  if (digitos.length < 3 || digitos.length > 4) return null;
  // Con separador manda el separador («6:32», «18.05»); sin él, los dos últimos son los minutos («632», «1832»).
  const partes = /^(\d{1,2})\D+(\d{2})(?!\d)/.exec(t);
  // «14:3» está a medio escribir. Leerlo sin el separador daría 01:43: otra hora, y una que la base aceptaría (2026-12-29).
  if (!partes && /\d\D+\d/.test(t)) return null;
  let h = Number(partes ? partes[1] : digitos.slice(0, -2));
  const m = Number(partes ? partes[2] : digitos.slice(-2));
  if (m > 59) return null;
  if (/[ap]/.test(t)) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (t.includes("p") ? 12 : 0);
  }
  return h > 23 ? null : `${dos(h)}:${dos(m)}`;
}

/**
 * Lo que debe mostrar el campo mientras se escribe: pone solo los dos puntos y el cero de adelante («8» → «08:», «183» → «18:3»).
 * Al borrar no agrega nada, o los dos puntos no se podrían quitar.
 */
export function mientrasEscribe(nuevo: string, anterior: string): string {
  if (/[ap]/i.test(nuevo)) return leerHora(nuevo) ?? nuevo.slice(0, 10);
  const borra = nuevo.length < anterior.length;
  let d = nuevo.replace(/\D/g, "");
  if (borra) {
    // Borrar los dos puntos borra también el número que tenían al lado: es lo que la persona quería quitar.
    if (anterior.endsWith(":") && nuevo === anterior.slice(0, -1)) d = d.slice(0, -1);
    return d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2, 4)}` : d;
  }
  // «1:» es la una, no el comienzo de las diez.
  if (/^\d[:.\s]$/.test(nuevo) || /^[3-9]/.test(d)) d = `0${d}`;
  d = d.slice(0, 4);
  return d.length >= 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d;
}

/** «6:32 p. m.»: la misma hora como se dice, para confirmar de un vistazo que no se escribió la mañana por la tarde. */
export function horaHablada(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${dos(m)} ${h < 12 ? "a. m." : "p. m."}`;
}

/** La misma hora doce horas después, si existe: «06:32» → «18:32». */
export function docePasadas(hhmm: string): string | null {
  const [h, m] = hhmm.split(":").map(Number);
  return h < 12 ? `${dos(h + 12)}:${dos(m)}` : null;
}
