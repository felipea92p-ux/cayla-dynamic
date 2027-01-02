"use client";

// ============================================================================
// Una sola ventana para agregar, corregir, anular, reactivar y confirmar una marca
// ============================================================================
// ORDEN · qué marca y a qué hora; cómo queda el día con eso; qué pasó; guardar. De arriba abajo, sin volver.
// QUÉ PROMETE   · mostrar el día con el cambio puesto antes de guardar, pedir el motivo y entregar el cambio completo. No llama a
//                 la base: eso lo hace la pantalla.
// QUÉ NO DICE   · cuántas horas quedarían. Eso lo calcula `fn_recalcular_jornada`; hacerlo aquí sería una segunda versión del
//                 pago. Va cuando la base pueda ensayarlo.
//
// Se monta con una `key` por acción: cada apertura arranca limpia, sin un efecto que resetee campos.
// ============================================================================
import { useState } from "react";
import { TIPOS_MARCA, TIPO_MARCA_LABELS, fechaLima, hoyLima, horaLima, type TipoMarca } from "@cayla-dynamic/shared";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { Campo, CampoCasilla, CampoSelect } from "@/components/ui/campo";
import { CampoHora } from "@/components/ui/campo-hora";
import { Modal } from "@/components/ui/modal";
import { asiQueda, quizaDeLaTarde, type CambioPensado } from "@/lib/admin/asi-queda";
import { horaDeMarca, instanteDeMarca } from "@/lib/admin/hora-de-marca";
import { leerHora } from "@/lib/admin/hora-escrita";
import type { Esperado } from "@/lib/admin/jornada-esperada";
import { entradaYaMarcada, horaDelHorario, tipoQueFalta } from "@/lib/admin/marcaje-faltante";
import { avisoAlAgregar } from "@/lib/admin/salida-del-sistema";
import { AsiQuedaElDia } from "./asi-queda-el-dia";
import { CampoMotivo, SIN_MOTIVO, motivoListo, textoDelMotivo } from "./campo-motivo";
import { familiaDe, type Accion, type CambioListo, type Marcaje } from "./tipos";

const VENTANA: Record<Accion["modo"], { titulo: string; boton: string; motivos: readonly string[] }> = {
  agregar: { titulo: "Registrar una marca", boton: "Registrar", motivos: ["Olvidó marcar", "Falló el terminal"] },
  editar: { titulo: "Corregir la marca", boton: "Guardar", motivos: ["Olvidó marcar", "Falló el terminal", "Eligió otra marca", "Marcó por error"] },
  anular: { titulo: "Anular la marca", boton: "Anular", motivos: ["Marcó dos veces", "Marcó por error"] },
  reactivar: { titulo: "Devolver la marca al día", boton: "Devolver", motivos: ["Se anuló por error"] },
  confirmar: { titulo: "Confirmar la salida", boton: "Confirmar", motivos: ["La hora es correcta"] },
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
  const v = VENTANA[accion.modo];
  const marca = accion.modo === "agregar" ? null : accion.marcaje;
  const horaDeAntes = marca ? horaDeMarca(marca.timestamp_marca) : null;
  const activas = marcajes.filter((m) => m.anulada_at === null);
  // Una marca se corrige dentro de su propio día de reloj: la salida de las 00:20 es de la jornada de ayer, pero su hora es de hoy.
  const diaDeReloj = marca ? fechaLima(marca.timestamp_marca) : fecha;

  const [tipo, setTipo] = useState<TipoMarca | null>(accion.modo === "agregar" ? accion.tipo : accion.marcaje.tipo);
  // `null` = nadie la tocó: manda la sugerencia. Lo que se ve y lo que se guarda son el mismo valor derivado.
  const [horaEscrita, setHoraEscrita] = useState<string | null>(null);
  const [motivoOtro, setMotivoOtro] = useState("");
  const [motivo, setMotivo] = useState(SIN_MOTIVO);
  // Las marcas de después de una salida final casi siempre sobran: se proponen marcadas, pero a la vista.
  const [conservar, setConservar] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<{ campo: "tipo" | "hora" | "otro" | "motivo"; texto: string } | null>(null);
  const errorDe = (campo: "tipo" | "hora" | "otro" | "motivo") => (error?.campo === campo ? error.texto : undefined);

  const sugerida = accion.modo === "agregar" && tipo ? horaDelHorario(tipo, esperado, { fecha, hoy: hoyLima(), ahora: horaLima() }) : null;
  const textoHora = horaEscrita ?? horaDeAntes ?? sugerida ?? "";
  const hora = leerHora(textoHora);
  const editaCampos = accion.modo === "agregar" || accion.modo === "editar";
  const cambia = accion.modo !== "editar" || tipo !== accion.marcaje.tipo || hora !== horaDeAntes;

  const otraEntrada = accion.modo === "agregar" ? entradaYaMarcada(tipo, activas) : null;
  const avisoSistema = accion.modo === "agregar" && tipo ? avisoAlAgregar(tipo, marcajes) : null;
  const impedido = otraEntrada !== null || avisoSistema?.clase === "confirmada";

  // Recién con un cambio: al abrir la ventana todavía no se está decidiendo nada sobre las otras marcas.
  const instante = instanteDeMarca(diaDeReloj, hora);
  const posteriores = accion.modo === "editar" && cambia && tipo === "salida_final" && instante
    ? activas.filter((m) => m.id !== accion.marcaje.id && Date.parse(m.timestamp_marca) > Date.parse(instante))
    : [];
  const anularTambien = posteriores.filter((p) => !conservar[p.id]);

  // La salida del sistema se retira sola al poner la real: en el día que queda ya no está.
  const base = avisoSistema?.clase === "se_retira" ? activas.filter((m) => m.id !== avisoSistema.sistema.id) : activas;
  const pensado: CambioPensado = accion.modo === "agregar" ? { modo: "agregar", tipo, hora }
    : accion.modo === "editar" ? { modo: "editar", id: accion.marcaje.id, tipo: tipo ?? accion.marcaje.tipo, hora, anularTambien: anularTambien.map((p) => p.id) }
    : accion.modo === "reactivar" ? { modo: "reactivar", marca: accion.marcaje }
    : { modo: accion.modo, id: accion.marcaje.id };
  const resultado = asiQueda(base, pensado, diaDeReloj);
  // En un día que ya terminó, ordenado no basta: sin salida final no se cuentan las horas.
  const falta = fecha < hoyLima() && resultado.completo && !resultado.problema && resultado.quedan.length > 0
    ? tipoQueFalta(resultado.quedan.map((m) => ({ tipo: m.tipo, timestamp: m.timestamp_marca })), esperado, { fecha, hoy: hoyLima(), ahora: "00:00" }) : null;
  const tarde = cambia ? quizaDeLaTarde(base, pensado, diaDeReloj) : null;

  // A «Otra salida» no se llega corrigiendo: exige decir a qué salió, y `fn_corregir_marca` no lo recibe. Se anula y se agrega.
  const opciones = marca ? TIPOS_MARCA.filter((t) => familiaDe(t) === familiaDe(marca.tipo) && (t !== "salida_otro" || marca.tipo === t)) : TIPOS_MARCA;

  function guardar() {
    if (editaCampos && !tipo) { setError({ campo: "tipo", texto: "Elige la marca" }); return; }
    if (editaCampos && !hora) { setError({ campo: "hora", texto: textoHora ? "Hora incompleta" : "Escribe la hora" }); return; }
    if (!cambia) { setError({ campo: "hora", texto: "Sin cambios" }); return; }
    // La base no guarda «Otra salida» sin decir a qué (marcajes_check).
    if (accion.modo === "agregar" && tipo === "salida_otro" && motivoOtro.trim().length < 3) { setError({ campo: "otro", texto: "Escribe a qué salió" }); return; }
    if (!motivoListo(motivo)) { setError({ campo: "motivo", texto: "Elige o escribe qué pasó." }); return; }
    setError(null);
    const m = textoDelMotivo(motivo);
    if (accion.modo === "agregar") alGuardar({ modo: "agregar", tipo: tipo!, hora: hora!, motivoOtro: motivoOtro.trim(), motivo: m });
    else if (accion.modo === "editar") alGuardar({ modo: "editar", marcaje: accion.marcaje, nuevoTipo: tipo!, nuevaHora: hora!, anularTambien, motivo: m });
    else alGuardar({ modo: accion.modo, marcaje: accion.marcaje, motivo: m });
  }

  return (
    <Modal abierto onCerrar={alCerrar} bloqueado={procesando} titulo={v.titulo}>
      <div className="flex flex-col gap-5">
        <p className="-mt-4 text-sm text-taupe">{nombre}, {dia.toLocaleLowerCase("es")}</p>

        {editaCampos && (
          <div>
            <div className="grid grid-cols-[minmax(0,1fr)_7rem] items-start gap-3">
              <CampoSelect
                etiqueta="Marca"
                className="h-11"
                value={tipo ?? ""}
                disabled={opciones.length === 1}
                error={errorDe("tipo")}
                onChange={(e) => { setTipo((e.target.value || null) as TipoMarca | null); setError(null); }}
              >
                {tipo === null && <option value="">Elige una</option>}
                {opciones.map((t) => <option key={t} value={t}>{TIPO_MARCA_LABELS[t]}</option>)}
              </CampoSelect>
              <CampoHora etiqueta="Hora" texto={textoHora} error={errorDe("hora")} alEscribir={(t) => { setHoraEscrita(t); setError(null); }} />
            </div>
            {/* Un valor que llega solo tiene que decir de dónde salió. */}
            {horaEscrita === null && sugerida && <p className="mt-1 text-xs text-taupe">Es la hora de su horario. Cámbiala si fue otra.</p>}
            {tarde && (
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-taupe">
                ¿Fue en la tarde? <Boton tamano="sm" className="max-md:min-h-11!" onClick={() => setHoraEscrita(tarde)}>Usar {tarde}</Boton>
              </p>
            )}
            {accion.modo === "agregar" && tipo === "salida_otro" && (
              <div className="mt-3"><Campo etiqueta="A qué salió" value={motivoOtro} error={errorDe("otro")} onChange={(e) => { setMotivoOtro(e.target.value); setError(null); }} placeholder="ej. trámite en el banco" /></div>
            )}
          </div>
        )}

        {otraEntrada ? (
          <BannerAviso enLinea>Ya tiene una entrada a las {horaDeMarca(otraEntrada.timestamp_marca)}. Corrígela o anúlala: un día lleva una sola.</BannerAviso>
        ) : avisoSistema?.clase === "confirmada" ? (
          <BannerAviso enLinea>La salida del sistema ({horaDeMarca(avisoSistema.sistema.timestamp_marca)}) ya se confirmó. Corrígela o anúlala primero.</BannerAviso>
        ) : (
          <AsiQuedaElDia resultado={resultado} falta={falta} horaAnterior={accion.modo === "editar" && hora !== horaDeAntes ? horaDeAntes : null} />
        )}
        {avisoSistema?.clase === "se_retira" && (
          <p className="-mt-3 text-xs text-taupe">La salida que puso el sistema ({horaDeMarca(avisoSistema.sistema.timestamp_marca)}) se anula sola.</p>
        )}

        {posteriores.length > 0 && (
          <div className="flex flex-col gap-1.5 text-sm">
            <p className="text-taupe">Se {posteriores.length === 1 ? "anula" : "anulan"} también, por ser después de la salida:</p>
            {posteriores.map((p) => (
              <CampoCasilla
                key={p.id}
                checked={!conservar[p.id]}
                onChange={(e) => setConservar({ ...conservar, [p.id]: !e.target.checked })}
                etiqueta={`${TIPO_MARCA_LABELS[p.tipo]}, ${horaDeMarca(p.timestamp_marca)}${p.origen === "auto_cierre" ? " (del sistema)" : ""}`}
              />
            ))}
          </div>
        )}

        {!impedido && <CampoMotivo opciones={v.motivos} valor={motivo} alCambiar={(cambio) => { setMotivo((antes) => ({ ...antes, ...cambio })); setError(null); }} error={errorDe("motivo")} />}

        <div className="flex items-center justify-end gap-2">
          {accion.modo === "editar" && <Boton variante="peligro" className="mr-auto" disabled={procesando} onClick={() => alAnular(accion.marcaje)}>Anular</Boton>}
          <Boton className="min-w-24" onClick={alCerrar} disabled={procesando}>Cancelar</Boton>
          <Boton variante="primario" className="min-w-24" onClick={guardar} cargando={procesando} disabled={impedido}>{v.boton}</Boton>
        </div>
      </div>
    </Modal>
  );
}
