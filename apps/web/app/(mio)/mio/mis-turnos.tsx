"use client";

import { useState } from "react";
import type { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { sumarDias } from "@cayla-dynamic/shared";
import { Filtro } from "@/components/ui/filtro";
import { Pestanas } from "@/components/ui/pestanas";
import { DESFASES, etiquetaDeSemana, type Desfase } from "@/lib/equipo-semana";
import { lunesDe } from "@/lib/mi-semana";
import { CambiarConCompanera, type PedidoDeCambio } from "./cambiar-con-companera";
import { EsteDiaNoMeCalza } from "./este-dia-no-me-calza";
import { TuEquipo, useTuEquipo } from "./tu-equipo";
import { TuSemana, type MiSemana } from "./tu-semana";

/**
 * «Mis turnos»: una sola semana elegida para todo lo que hay debajo (ADR 0011, punto 9).
 *
 * QUÉ PROMETE · que lo suyo, lo de su equipo y los dos formularios hablen siempre de la MISMA semana. Antes cada parte traía la suya: se podía
 *               mirar una y pedir un día de otra.
 * QUÉ ASUME   · `fn_horario_del_equipo` (0662). Si todavía no está, o en su sede no hay con quién comparar, «Todo el equipo» no aparece y la
 *               sección queda como antes.
 */
type Cliente = ReturnType<typeof createAdminSupabaseClient>;
type Vista = "yo" | "equipo";

export function MisTurnos({ supabase, personaId, miSemana }: { supabase: Cliente; personaId: string; miSemana: MiSemana }) {
  const [vista, setVista] = useState<Vista>("yo");
  const [desfase, setDesfase] = useState<Desfase>(0);
  const [pedido, setPedido] = useState<(PedidoDeCambio & { n: number }) | null>(null);
  const lunesDeEsta = lunesDe(miSemana.hoy);
  // La tabla del equipo no muestra semanas pasadas: con «Anterior» elegida se lee la de ahora, que es la que se abriría.
  const equipo = useTuEquipo(supabase, sumarDias(lunesDeEsta, 7 * Math.max(0, desfase)));
  const hayEquipo = equipo.personas !== null && equipo.personas.some((p) => !p.soyYo);
  const enEquipo = vista === "equipo" && hayEquipo;

  const elegirVista = (v: Vista) => {
    setVista(v);
    if (v === "equipo" && desfase < 0) setDesfase(0);
  };
  const elegirSemana = (d: Desfase) => { setDesfase(d); setPedido(null); };

  return (
    <>
      {hayEquipo
        ? <Pestanas etiqueta="De quién es el horario" className="!mb-3" activa={enEquipo ? "equipo" : "yo"} alElegir={elegirVista}
            pestanas={[{ clave: "yo", texto: "Tu semana" }, { clave: "equipo", texto: <span data-tour="mio-turnos-equipo">Todo el equipo</span> }]} />
        : <h2 className="mb-1 font-serif text-lg">Tu semana</h2>}
      <p className="mb-3 text-sm text-taupe">
        {enEquipo
          ? "El horario de tu sede, como lo armó tu líder de equipo. Toca un día para ver quién viene y con quién puedes cambiar."
          : "Lo que te toca trabajar. Lo que de verdad marcaste está en «Mis días»."}
      </p>
      <div role="group" aria-label="Qué semana ver" data-tour="mio-turnos-semanas" className="mb-4 flex flex-wrap gap-2">
        {DESFASES.filter((d) => !enEquipo || d >= 0).map((d) => (
          <Filtro key={d} activo={d === desfase} tamano="sm" onClick={() => elegirSemana(d)}>{etiquetaDeSemana(d, lunesDeEsta)}</Filtro>
        ))}
      </div>
      {enEquipo
        ? <TuEquipo datos={equipo} semana={miSemana.semanas[desfase]} hoy={miSemana.hoy}
            alPedir={(fecha, companeraId) => setPedido((p) => ({ fecha, companeraId, n: (p?.n ?? 0) + 1 }))} />
        : <TuSemana datos={miSemana} desfase={desfase} />}
      <EsteDiaNoMeCalza supabase={supabase} personaId={personaId} semana={miSemana} desfase={desfase} />
      <CambiarConCompanera key={pedido?.n ?? 0} supabase={supabase} semana={miSemana} desfase={desfase} inicial={pedido}
        alCambiar={() => { miSemana.releer(); equipo.releer(); }} />
    </>
  );
}
