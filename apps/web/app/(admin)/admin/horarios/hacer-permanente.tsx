"use client";

// ============================================================================
// HacerPermanente — el turno de un día pasa a ser su horario base (0650)
// ============================================================================
// Hasta el 2026-12-28 era un clic que guardaba en el acto, por fn_set_horario_semanal: si la persona ya tenía cargado el horario
// que empezaba después, se borraba entero, y las otras semanas ya puestas seguían con la hora vieja. Ahora usa la misma pieza que
// «De aquí en adelante»: dice qué va a cambiar y recién ahí se guarda.
//
// Un turno que era DESCANSO también se puede hacer permanente: ese día sale de su horario.
// ============================================================================

import { useState } from "react";
import { Campo } from "@/components/ui/campo";
import { Modal } from "@/components/ui/modal";
import { CambioEnFechas } from "./cambio-en-fechas";
import { diaYFecha } from "@/lib/admin/horario-en-fechas";

export interface TurnoParaSiempre {
  personaId: string;
  persona: string;
  fecha: string;
  /** null = ese día descansó. */
  entrada: string | null;
  salida: string | null;
  /** Lo que se decidió de su almuerzo para ese día (0649): 0 = no almuerza. null = nadie decidió nada, manda su horario. */
  refrigerio: number | null;
}

export function HacerPermanente({ turno, sedeId, hoy, alCerrar, alGuardar }: {
  turno: TurnoParaSiempre;
  sedeId: string;
  hoy: string;
  alCerrar: () => void;
  alGuardar: (texto: string) => void;
}) {
  const [entrada, setEntrada] = useState(turno.entrada ?? "");
  const [salida, setSalida] = useState(turno.salida ?? "");
  const [guardando, setGuardando] = useState(false);
  const descansa = turno.entrada === null;
  return (
    <Modal abierto onCerrar={alCerrar} bloqueado={guardando} ancho="lg" titulo={`${turno.persona}, ${diaYFecha(turno.fecha)}`}>
      {descansa ? <p className="text-sm">Ese día es de descanso.</p> : (
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Entrada" type="time" value={entrada} disabled={guardando} onChange={(e) => setEntrada(e.target.value)} />
          <Campo etiqueta="Salida" type="time" value={salida} disabled={guardando} onChange={(e) => setSalida(e.target.value)} />
        </div>
      )}
      {!descansa && turno.refrigerio === 0 && <p className="mt-2 text-xs text-taupe">Turno corrido, sin almuerzo: también queda así.</p>}
      <CambioEnFechas
        personaId={turno.personaId} sedeId={sedeId} abierto={turno.fecha} hoy={hoy} alcance="adelante" entrada={entrada} salida={salida}
        refrigerio={descansa ? null : turno.refrigerio} descansa={descansa}
        guardando={guardando} alGuardando={setGuardando} alGuardar={alGuardar} alCancelar={alCerrar}
      />
    </Modal>
  );
}
