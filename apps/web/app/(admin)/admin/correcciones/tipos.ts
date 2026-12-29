import type { TipoMarca } from "@cayla-dynamic/shared";

export interface Marcaje {
  id: string;
  tipo: TipoMarca;
  motivo_otro: string | null;
  timestamp_marca: string;
  /** Solo la lleva la marca que cerró la jornada del día anterior (0240): quien salió pasada la medianoche. */
  fecha_jornada: string | null;
  origen: string;
  estado_revision: string;
  // Anulada (mig. 0081): la marca sigue aquí, tachada, pero no cuenta para la jornada.
  anulada_at: string | null;
  anulada_por: string | null;
  anulada_motivo: string | null;
}

export interface HorarioAplicado {
  fuente: "turnos" | "horarios_asignados";
  horario_id: string | null;
  entrada: string | null;
  salida: string | null;
  refrigerio_min: number;
  es_descanso: boolean;
}

export interface Jornada {
  estado: string;
  horas_trabajadas: number | null;
  minutos_tarde: number | null;
  entrada_ts: string | null;
  salida_final_ts: string | null;
  // 0446 — la foto de con qué horario se calculó ESTA jornada. `null` en
  // jornadas de antes de esa migración, hasta su próximo recálculo.
  horario_aplicado: HorarioAplicado | null;
}

/** Lo que se está por hacer con una marca, antes de escribir el motivo. */
export type Accion =
  | { modo: "agregar"; tipo: TipoMarca | null }
  | { modo: "editar" | "anular" | "reactivar" | "confirmar"; marcaje: Marcaje };

/** Lo que la ventana entrega ya completo: con esto se llama a la base. */
export type CambioListo =
  | { modo: "agregar"; tipo: TipoMarca; hora: string; motivoOtro: string; motivo: string }
  | { modo: "editar"; marcaje: Marcaje; nuevoTipo: TipoMarca; nuevaHora: string; anularTambien: Marcaje[]; motivo: string }
  | { modo: "anular" | "reactivar" | "confirmar"; marcaje: Marcaje; motivo: string };

// A qué familia pertenece cada tipo. Espeja fn_familia_marca (mig. 0081): una
// salida solo puede pasar a ser otra salida, y un retorno a otro retorno. Nunca
// una entrada en salida — dejaría el día con dos salidas y sin entrada.
export function familiaDe(tipo: TipoMarca): "entrada" | "salida" | "retorno" {
  if (tipo === "entrada") return "entrada";
  return tipo.startsWith("retorno") ? "retorno" : "salida";
}
