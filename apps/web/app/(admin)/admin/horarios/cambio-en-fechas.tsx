"use client";

// ============================================================================
// CambioEnFechas — la mitad de abajo del editor de turno cuando el cambio es de más de un día (0650)
// ============================================================================
// Qué días de la semana, desde cuándo y hasta cuándo; debajo, lo que va a pasar; y Guardar.
//
// Lo que va a pasar lo contesta la base (fn_horario_en_fechas_plan) y es exactamente lo que recorre la función que guarda.
// Mientras no se sabe, no se guarda: así nadie se entera después de que un lunes ya tenía otro turno.
//
// El error se dice aquí mismo y no en un aviso de la esquina: con la ventana abierta todo lo demás está desenfocado, y quien
// mira el botón no mira la esquina.
// ============================================================================

import { useEffect, useMemo, useState } from "react";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { Campo, CampoCasilla } from "@/components/ui/campo";
import { Filtro } from "@/components/ui/filtro";
import { Rotulo } from "@/components/ui/rotulo";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { DIAS_SEMANA, hastaPorDefecto, losDias, resumenDelPlan, type Alcance, type FilaDelPlan } from "@/lib/admin/horario-en-fechas";
import { limitesPorDia, resumenDeChoques, type LimitesPorDia } from "@/lib/admin/limites-en-turnos";
import { aMinutos } from "@/lib/admin/sugerencia-entrada";
import { diaMes } from "@/lib/disponibilidad";
import { sumarDias } from "@cayla-dynamic/shared";

/** Lo que se espera a que dejen de escribir antes de preguntarle a la base. */
const ESPERA_MS = 250;
/** Hasta dónde se miran los límites de esa persona: lo más que contesta fn_disponibilidad_vigente. Uno de cada semana ya salió para entonces. */
const DIAS_DE_LIMITES = 62;

export function CambioEnFechas({ personaId, sedeId, abierto, hoy, alcance, entrada, salida, refrigerio, descansa = false, falta = false, guardando, alGuardando, alGuardar, alCancelar }: {
  personaId: string;
  sedeId: string;
  /** El día que se abrió: con él nacen el día de la semana y la fecha. */
  abierto: string;
  hoy: string;
  alcance: Exclude<Alcance, "dia">;
  entrada: string;
  salida: string;
  /** Lo que dice «Almuerza en su turno»: 0 = no almuerza; si no, cuántos minutos. null = no se ofreció, y nada de eso cambia. */
  refrigerio: number | null;
  /** Esos días dejan de trabajarse: no hay horas que poner. Solo «de aquí en adelante». */
  descansa?: boolean;
  /** Hay algo por confirmar arriba (el feriado de quien está en preselección). */
  falta?: boolean;
  guardando: boolean;
  alGuardando: (v: boolean) => void;
  /** Se guardó; `texto` es lo que se le dice a quien guardó. */
  alGuardar: (texto: string) => void;
  alCancelar: () => void;
}) {
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  // Un horario nuevo no reescribe días que ya pasaron (0444): si se abrió uno pasado, empieza hoy.
  const [desde, setDesde] = useState(abierto > hoy ? abierto : hoy);
  const [hasta, setHasta] = useState(() => hastaPorDefecto(abierto > hoy ? abierto : hoy));
  const [dias, setDias] = useState<number[]>([new Date(`${abierto}T12:00:00Z`).getUTCDay()]);
  /** También los días que hoy tiene de descanso. Apagado: quitarle a alguien su día libre se decide, no se da por hecho. */
  const [descansos, setDescansos] = useState(false);
  const [plan, setPlan] = useState<{ clave: string; filas: FilaDelPlan[]; error: string | null } | null>(null);

  // Una hora a medias llega vacía, y Safari la pinta como si estuviera completa (hora-de-marca.ts): por eso «aunque ya se vean».
  const problema = !descansa && (!entrada || !salida) ? "Escribe la entrada y la salida completas, aunque ya se vean: hora, minutos y a.\u00a0m. o p.\u00a0m."
    : dias.length === 0 ? "Elige al menos un día de la semana."
    : alcance === "fechas" && hasta < desde ? "La fecha final va después de la inicial." : null;

  // Lo que se pide, en un texto: si cambió desde que la base contestó, esa respuesta ya no vale.
  const clave = problema ? "" : JSON.stringify({
    p_persona_id: personaId, p_dias: [...dias].sort(), p_entrada: descansa ? null : entrada, p_salida: descansa ? null : salida,
    p_desde: desde, p_hasta: alcance === "fechas" ? hasta : null, p_dia_abierto: abierto, p_descansos: descansos, p_refrigerio: refrigerio,
  });
  useEffect(() => {
    if (!clave) return;
    let vivo = true;
    const t = window.setTimeout(async () => {
      const { data, error } = await supabase.rpc("fn_horario_en_fechas_plan", JSON.parse(clave));
      if (vivo) setPlan({ clave, filas: (data as FilaDelPlan[] | null) ?? [], error: error ? mensajeDeError(error) : null });
    }, ESPERA_MS);
    return () => { vivo = false; window.clearTimeout(t); };
  }, [clave, supabase]);

  // Lo que esa persona no puede, ya aprobado (0656). null = no se pudo leer, y se dice.
  const [limites, setLimites] = useState<{ desde: string; por: LimitesPorDia | null } | null>(null);
  useEffect(() => {
    let vivo = true;
    void supabase.rpc("fn_disponibilidad_vigente", { p_desde: desde, p_hasta: sumarDias(desde, DIAS_DE_LIMITES), p_sede_id: sedeId })
      .then(({ data, error }) => { if (vivo) setLimites({ desde, por: error ? null : limitesPorDia((data ?? []).filter((x) => x.persona_id === personaId)) }); });
    return () => { vivo = false; };
  }, [supabase, sedeId, personaId, desde]);

  const alDia = !problema && plan?.clave === clave ? plan : null;
  const resumen = alDia && !alDia.error ? resumenDelPlan(alDia.filas, { alcance, dias, desde, hasta, abierto, descansa }) : null;
  const malo = problema ?? alDia?.error ?? null;
  const encima = descansa || problema || limites?.desde !== desde ? null
    : limites.por === null ? "No se pudo leer si tiene límites de horario: míralo en Disponibilidad."
    : resumenDeChoques(limites.por, personaId, Array.from({ length: DIAS_DE_LIMITES + 1 }, (_, i) => sumarDias(desde, i))
      .filter((f) => dias.includes(new Date(`${f}T12:00:00Z`).getUTCDay()) && (alcance === "adelante" || f <= hasta)), { entrada: aMinutos(entrada), salida: aMinutos(salida) },
      alcance === "adelante" || hasta > sumarDias(desde, DIAS_DE_LIMITES));

  async function guardar() {
    if (!resumen) return;
    alGuardando(true);
    const { data, error } = await supabase.rpc("fn_set_horario_en_fechas", JSON.parse(clave));
    alGuardando(false);
    if (error) { setPlan({ clave, filas: [], error: mensajeDeError(error) }); return; }
    const horas = `de ${entrada.slice(0, 5)} a ${salida.slice(0, 5)}`;
    alGuardar(alcance === "adelante"
      ? `Listo: ${losDias(dias)}, ${descansa ? "descansa" : horas}, desde el ${diaMes(desde)}.`
      : `Listo: ${data === 1 ? "cambió un día" : `cambiaron ${data ?? 0} días`}, ${horas}, entre el ${diaMes(desde)} y el ${diaMes(hasta)}.`);
  }

  return (
    <div className="mt-4 space-y-4">
      <div>
        <Rotulo>Qué días</Rotulo>
        <div role="group" aria-label="Qué días de la semana" className="mt-1.5 flex flex-wrap gap-1.5">
          {DIAS_SEMANA.map((d) => (
            <Filtro key={d.dia} tamano="sm" className="max-sm:min-h-10" activo={dias.includes(d.dia)} disabled={guardando} aria-label={d.plural}
              onClick={() => setDias((xs) => (xs.includes(d.dia) ? xs.filter((x) => x !== d.dia) : [...xs, d.dia]))}>
              {d.corto}
            </Filtro>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Desde" type="date" min={hoy} value={desde} disabled={guardando}
          onChange={(e) => { const v = e.target.value || hoy; setDesde(v); if (hasta < v) setHasta(hastaPorDefecto(v)); }} />
        {alcance === "fechas" && (
          <Campo etiqueta="Hasta" type="date" min={desde} value={hasta} disabled={guardando} onChange={(e) => setHasta(e.target.value || hastaPorDefecto(desde))} />
        )}
      </div>
      {/* Alto mínimo para que Guardar no salte de sitio mientras la base contesta. */}
      <div aria-live="polite" aria-busy={!malo && !resumen} className="min-h-10 space-y-1 text-sm">
        {malo ? <p className="text-rojo-profundo">{malo}</p>
          : resumen ? (<>
            <p className="text-tinta">{resumen.hace}</p>
            {resumen.ademas.map((t) => <p key={t} className="text-taupe">{t}</p>)}
            {encima && <BannerAviso variante="advertencia" enLinea className="text-xs">{encima}</BannerAviso>}
            {(descansos || resumen.descansos > 0) && (
              <CampoCasilla etiqueta="Que también trabaje sus días de descanso" checked={descansos} disabled={guardando} onChange={(e) => setDescansos(e.target.checked)} />
            )}
          </>) : <p className="text-taupe">Viendo qué días cambian…</p>}
      </div>
      <div className="flex justify-end gap-2">
        <Boton variante="secundario" disabled={guardando} onClick={alCancelar}>Cancelar</Boton>
        <Boton variante="primario" disabled={falta || !resumen || resumen.nada} cargando={guardando} onClick={() => void guardar()}>Guardar</Boton>
      </div>
    </div>
  );
}
