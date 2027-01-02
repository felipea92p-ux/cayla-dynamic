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

import { useState, type ReactNode } from "react";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { CampoCasilla } from "@/components/ui/campo";
import type { Aviso } from "@/lib/admin/edicion-semana";
import { TEXTO_CONFIRMAR_TRABAJO_EN_FERIADO } from "@/lib/admin/prueba-en-feriado";
import type { Alcance } from "@/lib/admin/use-alcance-de-cambios";
import { BotonesDeAlcance, QueVaACambiar } from "./alcance-de-los-cambios";

/** Más avisos que estos se cuentan. Fijo o entre fechas, menos: lo primero que se lee es qué va a cambiar. */
const A_LA_VISTA = { semana: 4, fijo: 2, fechas: 2 };

export function CambiosSinGuardar({ cuantos, personas, avisos, alCorregirAlmuerzo, urgente, porConfirmar, alcance, manana, controles, textoGuardar, guardando, alGuardar, alDeshacer, alDescartar }: {
  cuantos: number;
  personas: number;
  /** Del que más pesa al que menos. */
  avisos: Aviso[];
  /** El botón del aviso del almuerzo: a todas las de ese aviso. */
  alCorregirAlmuerzo: (almuerzo: NonNullable<Aviso["almuerzo"]>) => void;
  /** Lo que acaba de pasar y pide decidir aquí: no se guardó, o quiso irse con esto pendiente. Va en la franja y no en la esquina: ahí tapaba «Guardar». */
  urgente: string | null;
  /** Quien está en preselección y quedaría trabajando un feriado: «Mariel, vie 1». */
  porConfirmar: string[];
  /** Solo esta semana, fijo o entre fechas; y qué cambiaría. */
  alcance: Alcance;
  manana: string;
  /** En vez de los tres botones de alcance: Horario base solo pregunta desde cuándo. */
  controles?: ReactNode;
  textoGuardar?: string;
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
  // El que trae un botón se ve siempre: escondido, nadie corrige ese almuerzo.
  const vista = avisos.filter((a, i) => todos || i < A_LA_VISTA[alcance.alcance] || a.almuerzo), escondidos = avisos.length - vista.length;
  return (
    <div role="region" aria-label="Cambios sin guardar" className="flex flex-col gap-2.5">
      {urgente && <p role="alert" className="text-sm font-medium text-rojo-profundo">{urgente}</p>}
      {/* Se desplaza aquí dentro: con varias personas, los avisos y lo que cambia llegaban a sacar «Guardar» de una pantalla baja. */}
      {(avisos.length > 0 || alcance.alcance !== "semana") && (
        <div role="region" aria-label="Antes de guardar" tabIndex={0} className="max-h-[22vh] space-y-2 overflow-y-auto">
          {avisos.length > 0 && (
            <BannerAviso enLinea className="!py-2 text-[13px]">
              <ul className="space-y-0.5">{vista.map(({ texto, almuerzo }) => (
                <li key={texto}>
                  {texto}{almuerzo && <> <Boton variante="enlace" className="text-[13px]" disabled={guardando} onClick={() => alCorregirAlmuerzo(almuerzo)}>{almuerzo.almuerza ? "Ponerles almuerzo" : "Quitar ese almuerzo"}</Boton></>}
                </li>
              ))}</ul>
              {(todos || escondidos > 0) && (
                <Boton variante="enlace" className="mt-1 text-xs" onClick={() => setTodos((v) => !v)}>{todos ? "Ver menos" : `Ver ${escondidos} más`}</Boton>
              )}
            </BannerAviso>
          )}
          <QueVaACambiar de={alcance} guardando={guardando} />
        </div>
      )}
      {porConfirmar.length > 0 && (
        <div className="text-[13px]">
          <p>En preselección y con turno en feriado: {porConfirmar.join("; ")}. Lo recomendable es darle descanso.</p>
          <CampoCasilla etiqueta={TEXTO_CONFIRMAR_TRABAJO_EN_FERIADO} checked={listo} disabled={guardando} onChange={(e) => setConfirmado(e.target.checked ? aQuienes : "")} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {controles ?? <BotonesDeAlcance de={alcance} manana={manana} guardando={guardando} />}
        {/* Juntos: si no entran al lado del alcance, bajan los cuatro y «Guardar» sigue en su esquina. */}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
          <p role="status" className="text-sm">
            <strong className="font-medium">{cuantos === 1 ? "1 cambio" : `${cuantos} cambios`}</strong> de {personas === 1 ? "una persona" : `${personas} personas`}, sin guardar
          </p>
          <Boton disabled={guardando} onClick={alDeshacer}>Deshacer</Boton>
          <Boton disabled={guardando} onClick={alDescartar}>Descartar</Boton>
          <Boton variante="primario" cargando={guardando} disabled={!listo || !alcance.listo} onClick={alGuardar}>{textoGuardar ?? (alcance.alcance === "fijo" ? "Dejar fijo" : "Guardar")}</Boton>
        </div>
      </div>
    </div>
  );
}
