"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { esRolIntegrante, puedeFijarJornada, puedeVerDisponibilidadEquipo } from "@cayla-dynamic/shared";
import { usePersonaActual } from "@/lib/admin/use-rol";
import { useAlDia } from "@/lib/tiempo-real";

/**
 * Cuántas respuestas esperan en «Disponibilidad», por sede: disponibilidades enviadas, días que no les calzan y cambios entre
 * compañeras. Es el número de la pestaña, y tiene que ser el de lo que esa persona puede resolver al entrar: lo suyo propio y
 * lo que le toca a DO no se le cuenta a una líder, o el número nunca bajaría a cero para ella.
 *
 * Lo que no se puede leer no cuenta: un número es una ayuda, y la sección dice lo suyo.
 */
export function useAvisosHorarios(): { total: number; porSede: Record<string, number> } {
  const yo = usePersonaActual();
  const [porSede, setPorSede] = useState<Record<string, number>>({});
  const cliente = useRef<ReturnType<typeof createAdminSupabaseClient> | null>(null);
  const puede = Boolean(yo && puedeVerDisponibilidadEquipo(yo.rol));

  const leer = useCallback(async () => {
    if (!yo || !puede) return;
    const supabase = (cliente.current ??= createAdminSupabaseClient());
    const [d, p, c] = await Promise.all([
      supabase.from("disponibilidades").select("persona_id").eq("estado", "enviada"),
      supabase.from("turno_pedidos").select("persona_id").eq("estado", "abierto"),
      supabase.from("turno_cambios").select("solicitante_id, companera_id").eq("estado", "aceptado"),
    ]);
    const deUna = [...(d.data ?? []), ...(p.data ?? [])].map((x) => x.persona_id).filter((id) => id !== yo.id);
    const deDos = (c.data ?? []).filter((x) => x.solicitante_id !== yo.id && x.companera_id !== yo.id).map((x) => x.solicitante_id);
    const ids = [...new Set([...deUna, ...deDos])];
    const { data: personas } = ids.length ? await supabase.from("personas").select("id, sede_base_id, rol").in("id", ids).eq("estado", "activo") : { data: [] };
    const de = new Map((personas ?? []).map((x) => [x.id, x]));
    const esDO = puedeFijarJornada(yo.rol);
    const cuenta: Record<string, number> = {};
    const sumar = (id: string, soloDeIntegrantes: boolean) => {
      const x = de.get(id);
      if (x?.sede_base_id && (esDO || !soloDeIntegrantes || esRolIntegrante(x.rol))) cuenta[x.sede_base_id] = (cuenta[x.sede_base_id] ?? 0) + 1;
    };
    deUna.forEach((id) => sumar(id, true));
    deDos.forEach((id) => sumar(id, false));
    setPorSede(cuenta);
  }, [yo, puede]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- es una lectura de la base: el estado se pone cuando contesta
  useEffect(() => { void leer(); }, [leer]);
  useAlDia(["horarios"], () => { void leer(); }, { activo: puede });

  return { total: Object.values(porSede).reduce((a, b) => a + b, 0), porSede };
}
