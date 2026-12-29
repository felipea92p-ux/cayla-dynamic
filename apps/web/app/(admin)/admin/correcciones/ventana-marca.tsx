"use client";

// ============================================================================
// Una sola ventana para agregar, corregir, anular, reactivar y confirmar una marca
// ============================================================================
// QUÉ PROMETE   · mostrar qué había y qué queda antes de guardar, pedir el motivo y entregar el cambio completo. No llama a la
//                 base: eso lo hace la pantalla.
// QUÉ NO DICE   · cuántas horas quedarían. Eso lo calcula `fn_recalcular_jornada`; hacerlo aquí sería una segunda versión del
//                 pago. Va cuando la base pueda ensayarlo.
//
// Se monta con una `key` por acción: cada apertura arranca limpia, sin un efecto que resetee campos.
// ============================================================================
import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { TIPOS_MARCA, TIPO_MARCA_LABELS, hoyLima, horaLima, type TipoMarca } from "@cayla-dynamic/shared";
import { AreaTexto } from "@/components/ui/area-texto";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { Campo, CampoCasilla, CampoSelect } from "@/components/ui/campo";
import { Modal } from "@/components/ui/modal";
import { AVISO_HORA_INCOMPLETA, horaCompleta, horaDeMarca, instanteDeMarca } from "@/lib/admin/hora-de-marca";
import type { Esperado } from "@/lib/admin/jornada-esperada";
import { entradaYaMarcada, horaDelHorario } from "@/lib/admin/marcaje-faltante";
import { avisoAlAgregar } from "@/lib/admin/salida-del-sistema";
import { familiaDe, type Accion, type CambioListo, type Marcaje } from "./tipos";

// Lo que casi siempre pasó. Un toque llena el motivo y se puede seguir escribiendo: lo que se guarda es el texto.
const MOTIVOS_FRECUENTES = ["Olvidó marcar", "Falló el terminal", "Marcó dos veces", "Eligió otro tipo de marca"] as const;

const TITULO: Record<Accion["modo"], string> = {
  agregar: "Agregar una marca",
  editar: "Corregir la marca",
  anular: "Anular la marca",
  reactivar: "Devolver la marca al día",
  confirmar: "Confirmar la salida del sistema",
};
const BOTON: Record<Accion["modo"], string> = {
  agregar: "Agregar", editar: "Guardar", anular: "Anular", reactivar: "Devolver al día", confirmar: "Confirmar",
};

export function VentanaMarca({
  accion,
  nombre,
  dia,
  fecha,
  esperado,
  marcajes,
  procesando,
  alCerrar,
  alAnular,
  alGuardar,
}: {
  accion: Accion;
  nombre: string;
  /** «Lunes 28 de diciembre». */
  dia: string;
  fecha: string;
  esperado: Esperado | null;
  marcajes: Marcaje[];
  procesando: boolean;
  alCerrar: () => void;
  /** Desde «Corregir», pasar a anular esa misma marca. */
  alAnular: (m: Marcaje) => void;
  alGuardar: (cambio: CambioListo) => void;
}) {
  const marca = accion.modo === "agregar" ? null : accion.marcaje;
  const activas = marcajes.filter((m) => m.anulada_at === null);
  const momento = { fecha, hoy: hoyLima(), ahora: horaLima() };

  const [tipo, setTipo] = useState<TipoMarca | null>(accion.modo === "agregar" ? accion.tipo : accion.marcaje.tipo);
  // `null` = nadie la tocó: manda la sugerencia. Lo que se ve y lo que se guarda son el mismo valor derivado.
  const [horaEscrita, setHoraEscrita] = useState<string | null>(null);
  const [motivoOtro, setMotivoOtro] = useState("");
  const [motivo, setMotivo] = useState("");
  // Las marcas de después de una salida final casi siempre sobran: se proponen marcadas, pero a la vista.
  const [conservar, setConservar] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<{ campo: "tipo" | "hora" | "motivo"; texto: string } | null>(null);
  const horaRef = useRef<HTMLInputElement>(null);

  const sugerida = accion.modo === "agregar" && tipo ? horaDelHorario(tipo, esperado, momento) : null;
  const hora = horaEscrita ?? (marca ? horaDeMarca(marca.timestamp_marca) : sugerida ?? "");
  const editaCampos = accion.modo === "agregar" || accion.modo === "editar";

  const otraEntrada = accion.modo === "agregar" ? entradaYaMarcada(tipo, activas) : null;
  const avisoSistema = accion.modo === "agregar" && tipo ? avisoAlAgregar(tipo, marcajes) : null;
  const impedido = otraEntrada !== null || avisoSistema?.clase === "confirmada";

  const instante = instanteDeMarca(fecha, hora);
  const cambia = accion.modo !== "editar" || tipo !== accion.marcaje.tipo || horaCompleta(hora) !== horaDeMarca(accion.marcaje.timestamp_marca);
  // Recién con un cambio: al abrir la ventana todavía no se está decidiendo nada sobre las otras marcas.
  const posteriores = accion.modo === "editar" && cambia && tipo === "salida_final" && instante
    ? activas.filter((m) => m.id !== accion.marcaje.id && Date.parse(m.timestamp_marca) > Date.parse(instante))
    : [];

  const opciones = marca ? TIPOS_MARCA.filter((t) => familiaDe(t) === familiaDe(marca.tipo)) : TIPOS_MARCA;
  const antes = marca ? `${TIPO_MARCA_LABELS[marca.tipo]}, ${horaDeMarca(marca.timestamp_marca)}` : "Sin marca";
  const despues = accion.modo === "anular" ? "No cuenta para el día"
    : accion.modo === "reactivar" ? "Vuelve a contar"
    : accion.modo === "confirmar" ? "Confirmada"
    : !cambia ? "Sin cambios todavía"
    : tipo && horaCompleta(hora) ? `${TIPO_MARCA_LABELS[tipo]}, ${horaCompleta(hora)}` : "—";

  function guardar() {
    if (editaCampos && !tipo) { setError({ campo: "tipo", texto: "Elige qué marca falta." }); return; }
    // Lo que el campo tiene AHORA, no lo último que avisó: el navegador puede completar la hora sin disparar el evento.
    const horaFinal = horaCompleta(horaRef.current?.value) ?? horaCompleta(hora);
    if (editaCampos && !horaFinal) { setError({ campo: "hora", texto: hora ? AVISO_HORA_INCOMPLETA : "Escribe la hora." }); return; }
    if (accion.modo === "editar" && !cambia && horaFinal === horaDeMarca(accion.marcaje.timestamp_marca)) {
      setError({ campo: "hora", texto: "Todavía no cambiaste nada." });
      return;
    }
    const m = motivo.trim();
    if (m.length < 3) { setError({ campo: "motivo", texto: "Escribe el motivo: queda en el historial." }); return; }
    setError(null);
    if (accion.modo === "agregar") alGuardar({ modo: "agregar", tipo: tipo!, hora: horaFinal!, motivoOtro: motivoOtro.trim(), motivo: m });
    else if (accion.modo === "editar") {
      alGuardar({ modo: "editar", marcaje: accion.marcaje, nuevoTipo: tipo!, nuevaHora: horaFinal!, anularTambien: posteriores.filter((p) => !conservar[p.id]), motivo: m });
    } else alGuardar({ modo: accion.modo, marcaje: accion.marcaje, motivo: m });
  }

  return (
    <Modal abierto onCerrar={alCerrar} bloqueado={procesando} titulo={TITULO[accion.modo]}>
      <p className="-mt-2 mb-4 text-sm text-taupe">{nombre}, {dia.toLocaleLowerCase("es")}</p>

      {editaCampos && (
        <div className="mb-4 grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(0,1fr)_9rem]">
          <CampoSelect
            etiqueta="Marca"
            value={tipo ?? ""}
            disabled={opciones.length === 1}
            error={error?.campo === "tipo" ? error.texto : undefined}
            onChange={(e) => { setTipo((e.target.value || null) as TipoMarca | null); setError(null); }}
          >
            {tipo === null && <option value="">Elige una</option>}
            {opciones.map((t) => <option key={t} value={t}>{TIPO_MARCA_LABELS[t]}</option>)}
          </CampoSelect>
          <Campo
            etiqueta="Hora"
            type="time"
            ref={horaRef}
            value={hora}
            error={error?.campo === "hora" ? error.texto : undefined}
            onChange={(e) => { setHoraEscrita(e.target.value); setError(null); }}
            onBlur={(e) => setHoraEscrita(e.currentTarget.value === hora ? horaEscrita : e.currentTarget.value)}
          />
          {/* Un valor que llega solo tiene que decir de dónde salió. */}
          {horaEscrita === null && sugerida && (
            <p className="text-xs text-taupe min-[420px]:col-span-2">Las {sugerida} es la hora de su horario. Cámbiala si marcó a otra.</p>
          )}
          {accion.modo === "agregar" && tipo === "salida_otro" && (
            <div className="min-[420px]:col-span-2">
              <Campo etiqueta="A qué salió" value={motivoOtro} onChange={(e) => setMotivoOtro(e.target.value)} placeholder="ej. trámite en el banco" />
            </div>
          )}
        </div>
      )}

      {otraEntrada && (
        <BannerAviso enLinea className="mb-4 leading-relaxed">
          Este día ya tiene una entrada a las {horaDeMarca(otraEntrada.timestamp_marca)}. Si está mal, corrígela o anúlala: un día lleva una sola.
        </BannerAviso>
      )}
      {avisoSistema?.clase === "se_retira" && (
        <BannerAviso enLinea variante="informativo" className="mb-4 leading-relaxed">
          El sistema le puso la salida a las {horaDeMarca(avisoSistema.sistema.timestamp_marca)}. Al agregar la real, esa se anula sola y queda en el historial.
        </BannerAviso>
      )}
      {avisoSistema?.clase === "confirmada" && (
        <BannerAviso enLinea className="mb-4 leading-relaxed">
          La salida que puso el sistema ({horaDeMarca(avisoSistema.sistema.timestamp_marca)}) ya se confirmó. Corrige su hora o anúlala; después podrás agregar la real.
        </BannerAviso>
      )}

      <dl className="mb-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-control bg-sand/30 px-4 py-3 text-sm">
        <div>
          <dt className="text-xs text-taupe">Antes</dt>
          <dd className="text-tinta">{antes}</dd>
        </div>
        <ArrowRight size={16} strokeWidth={1.8} className="text-taupe" aria-hidden />
        <div>
          <dt className="text-xs text-taupe">Después</dt>
          <dd className="font-medium text-tinta">{despues}</dd>
        </div>
      </dl>
      {accion.modo === "anular" && <p className="mb-4 text-sm text-taupe">Se queda en el historial y se puede devolver al día.</p>}
      {accion.modo === "confirmar" && (
        <p className="mb-4 text-sm text-taupe">El día deja de estar pendiente y se mide entero, incluida la salida anticipada y el tiempo adicional.</p>
      )}

      {posteriores.length > 0 && (
        <BannerAviso enLinea className="mb-4">
          <p className="mb-2 text-taupe">
            Después de esa salida {posteriores.length === 1 ? "queda una marca. Se anulará" : `quedan ${posteriores.length} marcas. Se anularán`} con el mismo motivo; desmarca la que quieras conservar.
          </p>
          {posteriores.map((p) => (
            <CampoCasilla
              key={p.id}
              checked={!conservar[p.id]}
              onChange={(e) => setConservar({ ...conservar, [p.id]: !e.target.checked })}
              etiqueta={`${TIPO_MARCA_LABELS[p.tipo]}, ${horaDeMarca(p.timestamp_marca)}${p.origen === "auto_cierre" ? " (del sistema)" : ""}`}
            />
          ))}
        </BannerAviso>
      )}

      {accion.modo !== "confirmar" && accion.modo !== "reactivar" && (
        <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Motivos frecuentes">
          {MOTIVOS_FRECUENTES.map((m) => (
            <Boton key={m} variante="sutil" tamano="sm" className="min-h-11 md:min-h-0" onClick={() => { setMotivo(m); setError(null); }}>{m}</Boton>
          ))}
        </div>
      )}
      <label className="mb-1 flex flex-col gap-1 text-sm text-taupe">
        Motivo
        <AreaTexto value={motivo} onChange={(e) => { setMotivo(e.target.value); setError(null); }} rows={2} placeholder="Qué pasó y quién lo confirmó" />
      </label>
      <p role="alert" className="mb-4 min-h-4 text-xs text-rojo-profundo">{error?.campo === "motivo" ? error.texto : ""}</p>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {accion.modo === "editar" && (
          <Boton variante="peligro" className="mr-auto" disabled={procesando} onClick={() => alAnular(accion.marcaje)}>Anular</Boton>
        )}
        <Boton onClick={alCerrar} disabled={procesando}>Cancelar</Boton>
        <Boton variante="primario" onClick={guardar} cargando={procesando} disabled={impedido}>{BOTON[accion.modo]}</Boton>
      </div>
    </Modal>
  );
}
