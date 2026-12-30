// La semana que se estaba mirando al pasar a «Siempre», para volver a la misma (ADR 0010, punto 19).
//
// Vive en la memoria de la pestaña y no en la dirección ni en localStorage: Horarios abre siempre en la semana en curso, y quien vuelve al
// día siguiente no tiene por qué encontrar la que miró ayer.

let guardada: string | null = null;

export const recordarSemana = (lunes: string) => { guardada = lunes; };
export const semanaRecordada = (): string | null => guardada;
export const olvidarSemana = () => { guardada = null; };
