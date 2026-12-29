"use client";

// ============================================================================
// CambiosSinGuardar — lo que se cambió en la semana y todavía no se guarda (ADR 0010, 2026-12-29)
// ============================================================================
// Cuánto cambia, qué conviene mirar antes, y Guardar. Va dentro de la franja de la tabla y, en las otras vistas, sola: quien mira el
// mapa para ver si alcanza tiene que poder guardar desde ahí.
//
// Los avisos no apagan «Guardar»: Dynamic avisa y decide la persona. La única excepción es la que ya tenía la ventana del turno: quien
// está en preselección trabaja un feriado solo si alguien lo confirma, porque ese día se paga más.
// ============================================================================

import { useState } from "react";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { CampoCasilla } from "@/components/ui/campo";
import { TEXTO_CONFIRMAR_TRABAJO_EN_FERIADO } from "@/lib/admin/prueba-en-feriado";

/** Más avisos que estos se cuentan. */
const A_LA_VISTA = 4;

export function CambiosSinGuardar({ cuantos, personas, avisos, urgente, porConfirmar, guardando, alGuardar, alDeshacer, alDescartar }: {
  cuantos: number;
  personas: number;
  /** Del que más pesa al que menos. */
  avisos: string[];
  /** Lo que acaba de pasar y pide decidir aquí: no se guardó, o quiso irse con esto pendiente. Va en la franja y no en la esquina: ahí tapaba «Guardar». */
  urgente: string | null;
  /** Quien está en preselección y quedaría trabajando un feriado: «Mariel, vie 1». */
  porConfirmar: string[];
  guardando: boolean;
  alGuardar: () => void;
  alDeshacer: () => void;
  alDescartar: () => void;
}) {
  const [todos, setTodos] = useState(false);
  // Se confirma a unas personas y unos días concretos: si cambian, se vuelve a preguntar.
  const aQuienes = porConfirmar.join("|");
  const [confirmado, setConfirmado] = useState("");
  const listo = porConfirmar.length === 0 || confirmado === aQuienes;
  const vista = todos ? avisos : avisos.slice(0, A_LA_VISTA);
  return (
    <div role="region" aria-label="Cambios sin guardar" className="flex flex-col gap-2.5">
      {urgente && <p role="alert" className="text-sm font-medium text-rojo-profundo">{urgente}</p>}
      {avisos.length > 0 && (
        <BannerAviso enLinea className="!py-2 text-[13px]">
          <ul className="space-y-0.5">{vista.map((t) => <li key={t}>{t}</li>)}</ul>
          {avisos.length > A_LA_VISTA && (
            <Boton variante="enlace" className="mt-1 text-xs" onClick={() => setTodos((v) => !v)}>{todos ? "Ver menos" : `Ver ${avisos.length - A_LA_VISTA} más`}</Boton>
          )}
        </BannerAviso>
      )}
      {porConfirmar.length > 0 && (
        <div className="text-[13px]">
          <p>En preselección y con turno en feriado: {porConfirmar.join("; ")}. Lo recomendable es darle descanso.</p>
          <CampoCasilla etiqueta={TEXTO_CONFIRMAR_TRABAJO_EN_FERIADO} checked={listo} disabled={guardando} onChange={(e) => setConfirmado(e.target.checked ? aQuienes : "")} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p role="status" className="min-w-0 flex-1 basis-48 text-sm">
          <strong className="font-medium">{cuantos === 1 ? "1 cambio" : `${cuantos} cambios`}</strong> de {personas === 1 ? "una persona" : `${personas} personas`}, sin guardar
        </p>
        <Boton disabled={guardando} onClick={alDeshacer}>Deshacer</Boton>
        <Boton disabled={guardando} onClick={alDescartar}>Descartar</Boton>
        <Boton variante="primario" cargando={guardando} disabled={!listo} onClick={alGuardar}>Guardar</Boton>
      </div>
    </div>
  );
}
