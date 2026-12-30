"use client";

// Las tres ventanas que solo piden un motivo: reponer (o descartar) una marca que el terminal apartó, reponerlas todas, y levantar
// una tardanza. Cada una guarda su propio texto y se monta al abrirse, así que siempre arranca vacía.
import { useState } from "react";
import { TIPO_MARCA_LABELS, type TipoMarca } from "@cayla-dynamic/shared";
import { AreaTexto } from "@/components/ui/area-texto";
import { Boton } from "@/components/ui/boton";
import { CampoSelect } from "@/components/ui/campo";
import { Modal } from "@/components/ui/modal";
import type { MarcaApartada } from "@/lib/admin/cola-correcciones";
import { horaDeMarca } from "@/lib/admin/hora-de-marca";
import { CampoMotivo, SIN_MOTIVO, motivoListo, textoDelMotivo } from "./campo-motivo";
import { diaCorto } from "./cola";

const FALTA_MOTIVO = "Elige o escribe qué pasó.";

export type AccionApartada = { marca: MarcaApartada; resolucion: "repuesta" | "improcedente" };

export function VentanaApartada({ accion, dia, procesando, alCerrar, alGuardar }: {
  accion: AccionApartada; dia: string; procesando: boolean; alCerrar: () => void; alGuardar: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState(SIN_MOTIVO);
  const [error, setError] = useState<string | null>(null);
  const { marca, resolucion } = accion;
  const repone = resolucion === "repuesta";
  return (
    <Modal abierto onCerrar={alCerrar} bloqueado={procesando} titulo={repone ? "Registrar la marca" : "Descartar la marca"} ancho="sm">
      <p className="mb-4 text-sm text-taupe">
        {marca.persona}, {dia.toLocaleLowerCase("es")}, a las {horaDeMarca(marca.timestamp_cliente)}.{" "}
        {repone ? "Se registra con esa hora." : "Ese día queda sin ella."}
        {marca.ultimo_error && <span className="mt-1 block text-xs">El terminal dijo: {marca.ultimo_error}</span>}
      </p>
      <div className="mb-5"><CampoMotivo opciones={repone ? ["Falló el terminal", "Se fue la señal"] : ["Ya se corrigió a mano", "Marcó por error"]} valor={motivo} alCambiar={(cambio) => { setMotivo((antes) => ({ ...antes, ...cambio })); setError(null); }} error={error} /></div>
      <div className="flex justify-end gap-2">
        <Boton className="min-w-24" onClick={alCerrar} disabled={procesando}>Cancelar</Boton>
        <Boton
          variante={repone ? "primario" : "peligro"}
          cargando={procesando}
          onClick={() => (motivoListo(motivo) ? alGuardar(textoDelMotivo(motivo)) : setError(FALTA_MOTIVO))}
        >
          {repone ? "Registrar" : "Descartar"}
        </Boton>
      </div>
    </Modal>
  );
}

export function VentanaTodasLasApartadas({ marcas, procesando, alCerrar, alGuardar }: {
  marcas: MarcaApartada[]; procesando: boolean; alCerrar: () => void; alGuardar: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState(SIN_MOTIVO);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal abierto onCerrar={alCerrar} bloqueado={procesando} titulo={`Registrar ${marcas.length} marcas`}>
      <p className="mb-4 text-sm text-taupe">
        Entran con su hora original. Si alguna ya se corrigió a mano, descártala antes: quedaría dos veces.
      </p>
      {/* A la vista, una por una: registrar a ciegas una que ya se arregló deja el día con la marca repetida. */}
      <ul className="mb-4 max-h-56 divide-y divide-sand overflow-y-auto rounded-control border border-sand px-3 text-sm">
        {marcas.map((m) => (
          <li key={m.id} className="flex items-baseline justify-between gap-3 py-2">
            <span className="min-w-0 truncate text-tinta">{m.persona}</span>
            <span className="shrink-0 text-xs text-taupe">{TIPO_MARCA_LABELS[m.tipo as TipoMarca] ?? m.tipo}, {diaCorto(m.fecha).toLocaleLowerCase("es")}, {horaDeMarca(m.timestamp_cliente)}</span>
          </li>
        ))}
      </ul>
      <div className="mb-5"><CampoMotivo opciones={["Falló el terminal", "Se fue la señal"]} valor={motivo} alCambiar={(cambio) => { setMotivo((antes) => ({ ...antes, ...cambio })); setError(null); }} error={error} /></div>
      <div className="flex justify-end gap-2">
        <Boton className="min-w-24" onClick={alCerrar} disabled={procesando}>Cancelar</Boton>
        <Boton variante="primario" cargando={procesando} onClick={() => (motivoListo(motivo) ? alGuardar(textoDelMotivo(motivo)) : setError(FALTA_MOTIVO))}>
          Registrar
        </Boton>
      </div>
    </Modal>
  );
}

const MOTIVOS_TARDANZA = [
  { valor: "fuerza_mayor", label: "Fuerza mayor" },
  { valor: "salud", label: "Salud" },
  { valor: "transporte", label: "Transporte" },
  { valor: "otro", label: "Otro" },
];
export const motivoDeTardanza = (m: string): string => MOTIVOS_TARDANZA.find((x) => x.valor === m)?.label ?? m;

export function VentanaLevantarTardanza({ procesando, alCerrar, alGuardar }: {
  procesando: boolean; alCerrar: () => void; alGuardar: (motivo: string, observacion: string | null) => void;
}) {
  const [motivo, setMotivo] = useState("fuerza_mayor");
  const [observacion, setObservacion] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal abierto onCerrar={alCerrar} bloqueado={procesando} titulo="Levantar la tardanza" ancho="sm">
      <p className="mb-4 text-sm text-taupe">
        Deja de contar para la escalera disciplinaria y el umbral del mes. La hora real no se toca.
      </p>
      <div className="mb-3">
        <CampoSelect etiqueta="Motivo" value={motivo} onChange={(e) => { setMotivo(e.target.value); setError(null); }}>
          {MOTIVOS_TARDANZA.map((m) => <option key={m.valor} value={m.valor}>{m.label}</option>)}
        </CampoSelect>
      </div>
      <label className="mb-1 flex flex-col gap-1 text-sm text-taupe">
        Observación {motivo === "otro" ? "(obligatoria)" : "(opcional)"}
        <AreaTexto value={observacion} onChange={(e) => { setObservacion(e.target.value); setError(null); }} rows={2} placeholder="ej. paro de transporte" />
      </label>
      <p role="alert" className="mb-4 min-h-4 text-xs text-rojo-profundo">{error ?? ""}</p>
      <div className="flex justify-end gap-2">
        <Boton className="min-w-24" onClick={alCerrar} disabled={procesando}>Cancelar</Boton>
        <Boton
          variante="primario"
          cargando={procesando}
          onClick={() => (motivo === "otro" && observacion.trim().length < 3 ? setError("Para «Otro» la observación es obligatoria.") : alGuardar(motivo, observacion.trim() || null))}
        >
          Levantar
        </Boton>
      </div>
    </Modal>
  );
}
