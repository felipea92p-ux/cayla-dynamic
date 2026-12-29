"use client";

// Las tres ventanas que solo piden un motivo: reponer (o descartar) una marca que el terminal apartó, reponerlas todas, y levantar
// una tardanza. Cada una guarda su propio texto y se monta al abrirse, así que siempre arranca vacía.
import { useState } from "react";
import { AreaTexto } from "@/components/ui/area-texto";
import { Boton } from "@/components/ui/boton";
import { CampoSelect } from "@/components/ui/campo";
import { Modal } from "@/components/ui/modal";
import type { MarcaApartada } from "@/lib/admin/cola-correcciones";
import { horaDeMarca } from "@/lib/admin/hora-de-marca";

const FALTA_MOTIVO = "Escribe el motivo: esto decide si un día de trabajo queda registrado o no.";

function Motivo({ valor, alCambiar, ejemplo, error }: { valor: string; alCambiar: (t: string) => void; ejemplo: string; error: string | null }) {
  return (
    <>
      <label className="mb-1 flex flex-col gap-1 text-sm text-taupe">
        Motivo
        <AreaTexto value={valor} onChange={(e) => alCambiar(e.target.value)} rows={2} placeholder={ejemplo} />
      </label>
      <p role="alert" className="mb-4 min-h-4 text-xs text-rojo-profundo">{error ?? ""}</p>
    </>
  );
}

export type AccionApartada = { marca: MarcaApartada; resolucion: "repuesta" | "improcedente" };

export function VentanaApartada({ accion, dia, procesando, alCerrar, alGuardar }: {
  accion: AccionApartada; dia: string; procesando: boolean; alCerrar: () => void; alGuardar: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { marca, resolucion } = accion;
  const repone = resolucion === "repuesta";
  return (
    <Modal abierto onCerrar={alCerrar} bloqueado={procesando} titulo={repone ? "Registrar la marca con su hora" : "La marca no corresponde"} ancho="sm">
      <p className="mb-4 text-sm text-taupe">
        {marca.persona}, {dia.toLocaleLowerCase("es")}, a las {horaDeMarca(marca.timestamp_cliente)}.{" "}
        {repone ? "Se registra con esa hora, la original." : "No se va a registrar ningún marcaje y ese día queda sin ella."}
      </p>
      <Motivo valor={motivo} alCambiar={(t) => { setMotivo(t); setError(null); }} ejemplo="ej. el terminal se quedó sin señal" error={error} />
      <div className="flex justify-end gap-2">
        <Boton onClick={alCerrar} disabled={procesando}>Cancelar</Boton>
        <Boton
          variante={repone ? "primario" : "peligro"}
          cargando={procesando}
          onClick={() => (motivo.trim().length < 3 ? setError(FALTA_MOTIVO) : alGuardar(motivo.trim()))}
        >
          {repone ? "Registrar" : "No corresponde"}
        </Boton>
      </div>
    </Modal>
  );
}

export function VentanaTodasLasApartadas({ cuantas, procesando, alCerrar, alGuardar }: {
  cuantas: number; procesando: boolean; alCerrar: () => void; alGuardar: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal abierto onCerrar={alCerrar} bloqueado={procesando} titulo="Registrar las marcas del terminal" ancho="sm">
      <p className="mb-4 text-sm text-taupe">
        Son <strong className="text-tinta">{cuantas} marcas</strong> de todas las sedes que ves. Se registran con su hora original y en orden. La que
        no corresponda, por ejemplo porque ya se corrigió a mano, se rechaza y queda en la lista.
      </p>
      <Motivo valor={motivo} alCambiar={(t) => { setMotivo(t); setError(null); }} ejemplo="ej. el terminal estaba mal vinculado" error={error} />
      <div className="flex justify-end gap-2">
        <Boton onClick={alCerrar} disabled={procesando}>Cancelar</Boton>
        <Boton variante="primario" cargando={procesando} onClick={() => (motivo.trim().length < 3 ? setError(FALTA_MOTIVO) : alGuardar(motivo.trim()))}>
          Registrar todas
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
        Deja de contar para la escalera disciplinaria y para el umbral del mes.
        <strong> La hora real no se toca</strong>: queda tachada con su motivo.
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
        <Boton onClick={alCerrar} disabled={procesando}>Cancelar</Boton>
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
