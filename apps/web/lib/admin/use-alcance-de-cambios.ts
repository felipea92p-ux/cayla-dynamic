"use client";

// Hasta cuándo valen los cambios de la semana que están por guardar, y lo que la base dice que pasaría (0655).
//
// PROMETE: empezar siempre en «Solo esta semana», también con la próxima tanda de cambios: dejar algo fijo mueve las tardanzas de todos los
//          días que siguen, así que se elige a propósito cada vez. Y no dar por bueno un plan que ya no es de lo que se ve.
//          En Horario base no hay nada que elegir: todo cambio es fijo, y lo único que se decide es desde cuándo (`soloFijo`).
// NO HACE: guardar, ni decidir qué cambia. Lo contesta fn_cambios_de_semana_plan, y es lo que recorre la que guarda.

import { useEffect, useMemo, useState } from "react";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { resumenDeVarias, type AlcanceDeCambios, type FilaDeVarias } from "./alcance-de-cambios";
import { filasDeCambios, type Cambio } from "./edicion-semana";
import { hastaPorDefecto } from "./horario-en-fechas";
import { mensajeDeError } from "./mensaje-error";
import { conNombresDeHoy } from "./secciones-horarios";

/** Lo que se espera a que dejen de tocar antes de preguntarle a la base. */
const ESPERA_MS = 250;
const NACE = { alcance: "semana" as AlcanceDeCambios, desde: null as string | null, hasta: null as string | null, descansos: false };

export function useAlcanceDeCambios(cambios: readonly Cambio[], nombre: (personaId: string) => string, version: number, soloFijo?: { desde: string }) {
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const [elegido, setElegido] = useState(NACE);
  const [plan, setPlan] = useState<{ clave: string; filas: FilaDeVarias[]; error: string | null } | null>(null);
  if (cambios.length === 0 && elegido !== NACE) setElegido(NACE); // se guardó, se descartó o se deshizo todo

  const alcance = soloFijo ? "fijo" : elegido.alcance, { descansos } = elegido;
  // Mientras nadie elija otra fecha, empieza el primer día que se cambió.
  const desde = elegido.desde ?? soloFijo?.desde ?? cambios.map((c) => c.fecha).sort()[0] ?? "";
  const hasta = elegido.hasta ?? (desde && hastaPorDefecto(desde));
  const problema = alcance === "fechas" && hasta < desde ? "La fecha final va después de la inicial." : null;

  /** Lo que se le manda a la base, en un texto: si cambió desde que contestó, esa respuesta ya no vale. */
  const pedido = alcance === "semana" || cambios.length === 0 || problema ? "" : JSON.stringify({
    p_cambios: filasDeCambios(cambios), p_desde: desde, p_hasta: alcance === "fechas" ? hasta : null, p_descansos: descansos,
  });
  // Si alguien más guarda algo en esta sede, se vuelve a preguntar: lo que se lee tiene que ser lo que se va a hacer.
  const clave = pedido && `${version}|${pedido}`;
  useEffect(() => {
    if (!clave) return;
    let vivo = true;
    const t = window.setTimeout(async () => {
      const { data, error } = await supabase.rpc("fn_cambios_de_semana_plan", JSON.parse(clave.slice(clave.indexOf("|") + 1)));
      if (vivo) setPlan({ clave, filas: (data as FilaDeVarias[] | null) ?? [], error: error ? conNombresDeHoy(mensajeDeError(error)) : null });
    }, ESPERA_MS);
    return () => { vivo = false; window.clearTimeout(t); };
  }, [clave, supabase]);

  const alDia = clave && plan?.clave === clave ? plan : null;
  const resumen = alDia && !alDia.error && alcance !== "semana" ? resumenDeVarias(alDia.filas, { alcance, desde, hasta, cambios, nombre, sinFechas: Boolean(soloFijo) }) : null;
  return {
    alcance, desde, hasta, descansos, sinFechas: Boolean(soloFijo),
    resumen,
    malo: problema ?? alDia?.error ?? null,
    /** Con «Solo esta semana» no hay nada que esperar; con lo demás, no se guarda hasta leer qué cambia. */
    listo: alcance === "semana" || (resumen !== null && !resumen.nada),
    /** Lo que va con la lista de cambios a fn_cambios_de_semana_guardar. */
    paraGuardar: alcance === "semana" ? {} : { p_desde: desde, p_hasta: alcance === "fechas" ? hasta : null, p_descansos: descansos },
    elegir: (mas: Partial<typeof NACE>) => setElegido((e) => ({ ...e, ...mas })),
  };
}
export type Alcance = ReturnType<typeof useAlcanceDeCambios>;
