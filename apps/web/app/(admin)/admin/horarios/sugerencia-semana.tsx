"use client";

// ============================================================================
// PropuestaDeLaSemana — el aviso de una propuesta sin guardar (Turnos · Integrada)
// ============================================================================
// Mientras hay una propuesta, Semana la dibuja en lugar de lo guardado; esto
// dice en una franja que NO está guardada, qué cambia y cómo publicarla o
// descartarla. Las horas de cada quien se ven en «Por persona». La propuesta sale de
// lib/admin/sugerencia-turnos.ts; publicar es fn_publicar_semana (0586).
// ============================================================================

import { Boton } from "@/components/ui/boton";
import { Insignia } from "@/components/ui/insignia";
import { Pista } from "@/components/ui/pista";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import type { Propuesta } from "@/lib/admin/sugerencia-turnos";

export function PropuestaDeLaSemana({
  propuesta,
  semana,
  cambios,
  publicando,
  notas,
  porAprobar,
  onPublicar,
  onDescartar,
  onGuardarBorrador,
  guardando = false,
  hayBorrador = false,
}: {
  propuesta: Propuesta;
  /** «del 9 al 15 de noviembre». */
  semana: string;
  /** Cuántos días-persona cambian respecto de lo guardado. */
  cambios: number;
  publicando: boolean;
  /** Lo que se dice aparte del motor: la venta que no se leyó, el turno propio que no va… */
  notas: string[];
  /** Disponibilidades que esperan a la líder; null si no se pudo saber. */
  porAprobar: number | null;
  onPublicar: () => void;
  onDescartar: () => void;
  /** Guardarla como borrador de la semana (0593), sin publicar; undefined si la 0593 no está. */
  onGuardarBorrador?: () => void;
  guardando?: boolean;
  /** Ya hay un borrador de esta semana: guardar lo reemplaza. */
  hayBorrador?: boolean;
}) {
  const horasCortas = Object.values(propuesta.cobertura).flat().filter((c) => c.enPiso < c.pedia).length;
  const avisos = [...notas, ...propuesta.avisos];
  return (
    <TarjetaInfo como="section" aria-label={`Propuesta para la semana ${semana}`} className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <h2 className="flex items-center font-serif text-xl">Propuesta
        <Pista sobre="la propuesta">Todavía no está guardada. Respeta la disponibilidad aprobada, las ausencias y los horarios fijos, y nadie pasa de su jornada.</Pista>
      </h2>
      <div className="flex flex-1 flex-wrap items-center gap-2">
        <Insignia variante="informativo">{cambios} {cambios === 1 ? "turno cambia" : "turnos cambian"}</Insignia>
        <Insignia variante={horasCortas > 0 ? "advertencia" : "positivo"}>{horasCortas > 0 ? `${horasCortas} ${horasCortas === 1 ? "hora corta" : "horas cortas"}` : "Cubre la venta"}</Insignia>
        {Boolean(porAprobar) && <Insignia variante="advertencia">{porAprobar} sin aprobar, no entra{porAprobar === 1 ? "" : "n"}</Insignia>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Boton variante="primario" disabled={publicando || cambios === 0} onClick={onPublicar}>
          {publicando ? "Publicando…" : cambios === 0 ? "Sin cambios" : "Publicar la semana"}
        </Boton>
        {onGuardarBorrador && (
          <Boton variante="secundario" disabled={publicando || guardando} onClick={onGuardarBorrador}
            title={hayBorrador ? "Reemplaza el borrador guardado de esta semana" : "Guárdala sin publicar: la ves, la comparas y la publicas después"}>
            {guardando ? "Guardando…" : hayBorrador ? "Reemplazar el borrador" : "Guardar borrador"}
          </Boton>
        )}
        <Boton variante="secundario" disabled={publicando} onClick={onDescartar}>Descartar</Boton>
      </div>
      {avisos.length > 0 && (
        <details className="w-full text-sm">
          <summary className="cursor-pointer text-ambar">{avisos.length} {avisos.length === 1 ? "cosa" : "cosas"} por mirar antes de publicar</summary>
          <ul className="mt-2 list-disc space-y-0.5 pl-5">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>
        </details>
      )}
    </TarjetaInfo>
  );
}
