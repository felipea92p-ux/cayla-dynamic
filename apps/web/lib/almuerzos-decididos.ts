// Los días en que alguien decidió CUÁNTO almuerza una persona (0649): el interruptor «Almuerza en su turno» de Horarios.
//
// PROMETE  un mapa «persona|fecha» → minutos (0 = ese día no almuerza), solo de los días distintos de su horario. Es lo que
//          `esperadoDelDia` recibe para contar las horas que le tocaban.
// ASUME    la RLS de `almuerzos_planificados` (0647): cada quien lo suyo, la líder su sede, DO todo.
// SI FALLA devuelve el mapa vacío: las horas salen con el refrigerio de su horario, como antes de que esto existiera. No se
//          frena una pantalla entera por un dato que casi nadie tiene.
import type { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { traerTodo } from "@/lib/admin/traer-todo";

export async function leerAlmuerzosDecididos(
  supabase: ReturnType<typeof createAdminSupabaseClient>, desde: string, hasta: string, personaId?: string,
): Promise<Map<string, number>> {
  const { data, error } = await traerTodo((ini, fin) => {
    const q = supabase.from("almuerzos_planificados").select("persona_id, fecha, minutos")
      .not("minutos", "is", null).gte("fecha", desde).lte("fecha", hasta);
    return (personaId ? q.eq("persona_id", personaId) : q).order("fecha").order("persona_id").range(ini, fin);
  });
  if (error) return new Map();
  return new Map((data ?? []).flatMap((f) => (f.minutos === null ? [] : [[`${f.persona_id}|${f.fecha}`, f.minutos] as const])));
}
