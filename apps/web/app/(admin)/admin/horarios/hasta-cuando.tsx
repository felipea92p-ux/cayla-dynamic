"use client";

// ============================================================================
// HastaCuando — hasta cuándo se queda una persona, decidido desde Horarios (0653). Solo DO.
// ============================================================================
// No es una fecha propia de Horarios: es la MISMA decisión que «Renovar» y «No renovar» de Contratos (0633), y «Deshacer» es la
// de la 0638. Una fecha aparte dejaría a la persona terminando un día para el horario y otro para su contrato y su pago.
// Aquí no se prepara ni se firma ningún contrato: eso sigue en Contratos.
// ============================================================================

import { useMemo, useState } from "react";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { PlazoEnMeses } from "@/components/contratos/plazo-en-meses";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { Modal } from "@/components/ui/modal";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { PLAZO_BASE_MESES, finDePlazo } from "@/lib/admin/renovaciones";
import { diaCorto, fraseDeFechas, type Ventana } from "@/lib/admin/ventanas-horario";
import { sumarDias } from "@cayla-dynamic/shared";

export function HastaCuando({ nombre, ventana, hoy, alCerrar, alGuardar }: {
  nombre: string;
  ventana: Ventana;
  hoy: string;
  alCerrar: () => void;
  alGuardar: (texto: string) => void;
}) {
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const [meses, setMeses] = useState(PLAZO_BASE_MESES);
  const [guardando, setGuardando] = useState<"sigue" | "no" | "deshacer" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const vence = ventana.vence;
  if (vence === null) return null;
  const nuevoFin = finDePlazo(sumarDias(vence, 1), meses);
  const noContinua = ventana.situacion === "no_continua";

  async function guardar(cual: "sigue" | "no" | "deshacer", texto: string) {
    setGuardando(cual);
    setError(null);
    const { error: e } = cual === "deshacer"
      ? await supabase.rpc("fn_renovacion_deshacer", { p_persona: ventana.persona_id })
      : await supabase.rpc("fn_renovacion_decidir", { p_persona: ventana.persona_id, p_decision: cual === "sigue" ? "renovar" : "no_renovar", p_meses: meses });
    setGuardando(null);
    if (e) { setError(mensajeDeError(e, "guardar la decisión")); return; }
    alGuardar(texto);
  }

  return (
    <Modal abierto onCerrar={alCerrar} bloqueado={guardando !== null} ancho="sm" titulo={`Hasta cuándo se queda ${nombre}`}>
      <div className="space-y-4">
        <p className="text-sm">{fraseDeFechas(ventana, hoy)}</p>
        <div className="space-y-2">
          <p className="text-sm font-medium">Si sigue, ¿cuánto más?</p>
          <PlazoEnMeses etiqueta={`Cuánto más se queda ${nombre}`} valor={meses} alElegir={setMeses} />
          <Boton variante="primario" className="w-full" disabled={guardando !== null} cargando={guardando === "sigue"}
            onClick={() => void guardar("sigue", `Queda en Horarios hasta el ${diaCorto(nuevoFin, hoy)}. Falta hacer su contrato en Contratos.`)}>
            Sigue hasta el {diaCorto(nuevoFin, hoy)}
          </Boton>
        </div>
        <div className="space-y-2 border-t border-sand pt-4">
          {noContinua ? (
            <Boton variante="secundario" className="w-full" disabled={guardando !== null} cargando={guardando === "deshacer"}
              onClick={() => void guardar("deshacer", "Se quitó «no continúa». Falta decidir si sigue.")}>
              Quitar «no continúa»
            </Boton>
          ) : (
            <Boton variante="secundario" className="w-full" disabled={guardando !== null} cargando={guardando === "no"}
              onClick={() => void guardar("no", `No continúa: sale de Horarios después del ${diaCorto(vence, hoy)}.`)}>
              No continúa: su último día es el {diaCorto(vence, hoy)}
            </Boton>
          )}
        </div>
        <p className="text-xs text-taupe">Es la misma decisión de Contratos. Ahí se prepara y se firma su renovación; el último día, su baja se registra en Equipo.</p>
        {error && <BannerAviso variante="alerta" role="alert" className="text-sm">{error}</BannerAviso>}
      </div>
    </Modal>
  );
}
