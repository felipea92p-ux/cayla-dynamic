"use client";

// ============================================================================
// «Solo esta semana», «Fijo desde» o «Entre fechas», para todo lo que está por guardar (0655)
// ============================================================================
// Son dos piezas: los botones van en la fila de «Guardar», porque dicen qué hace ese botón; y lo que va a pasar, encima. La franja está
// pegada abajo y cada fila de más tapa a quien se está cambiando.
//
// Lo que va a pasar lo contesta la base y es lo mismo que recorre la función que guarda; mientras no se sabe, «Guardar» espera.
// ============================================================================

import { Campo, CampoCasilla } from "@/components/ui/campo";
import { Filtro } from "@/components/ui/filtro";
import type { AlcanceDeCambios } from "@/lib/admin/alcance-de-cambios";
import { hastaPorDefecto } from "@/lib/admin/horario-en-fechas";
import type { Alcance } from "@/lib/admin/use-alcance-de-cambios";

const OPCIONES: readonly [AlcanceDeCambios, string][] = [["semana", "Solo esta semana"], ["fijo", "Fijo desde"], ["fechas", "Entre fechas"]];

export function BotonesDeAlcance({ de, manana, guardando }: {
  de: Alcance;
  /** El primer día que se puede: hoy ya se está marcando. */
  manana: string;
  guardando: boolean;
}) {
  const { alcance, desde, hasta, elegir } = de;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
      <div role="group" aria-label="Para qué fechas vale el cambio" className="flex flex-wrap gap-1.5">
        {OPCIONES.map(([cual, texto]) => (
          <Filtro key={cual} tamano="sm" className="pointer-coarse:min-h-10" activo={alcance === cual} disabled={guardando} onClick={() => elegir({ alcance: cual, descansos: false })}>{texto}</Filtro>
        ))}
      </div>
      {alcance !== "semana" && (
        <div className="flex items-center gap-1.5 text-[13px] text-taupe">
          <div className="w-38"><Campo tamano="sm" type="date" aria-label="Desde" min={manana} value={desde} disabled={guardando}
            onChange={(e) => { const v = e.target.value; if (v) elegir({ desde: v, ...(hasta < v ? { hasta: hastaPorDefecto(v) } : {}) }); }} /></div>
          {alcance === "fechas" && (<>
            <span>al</span>
            <div className="w-38"><Campo tamano="sm" type="date" aria-label="Hasta" min={desde} value={hasta} disabled={guardando} onChange={(e) => { if (e.target.value) elegir({ hasta: e.target.value }); }} /></div>
          </>)}
        </div>
      )}
    </div>
  );
}

/** Una línea por persona y, después, lo que cambia o se queda igual en semanas que no se están viendo. */
export function QueVaACambiar({ de, guardando }: { de: Alcance; guardando: boolean }) {
  const { alcance, descansos, resumen, malo, elegir } = de;
  if (alcance === "semana") return null;
  return (
    <div aria-live="polite" aria-busy={!malo && !resumen} role="group" aria-label="Qué va a cambiar" className="min-h-10 space-y-0.5 text-[13px]">
      {malo ? <p className="text-rojo-profundo">{malo}</p>
        : resumen ? (<>
          {resumen.nada && <p>Entre esas dos fechas no cambia ningún día.</p>}
          <ul className="space-y-0.5">{!resumen.nada && resumen.quienes.map((q) => <li key={q.id}><strong className="font-medium">{q.nombre}</strong>: {q.texto}</li>)}</ul>
          {resumen.ademas.map((t) => <p key={t} className="text-taupe">{t}</p>)}
          {(descansos || resumen.descansos > 0) && (
            <CampoCasilla etiqueta={de.sinFechas ? "Que también trabajen los descansos que ya tienen puestos" : "Que también trabajen sus días de descanso de las otras semanas"} checked={descansos} disabled={guardando} onChange={(e) => elegir({ descansos: e.target.checked })} />
          )}
        </>) : <p className="text-taupe">Viendo qué días cambian…</p>}
    </div>
  );
}
