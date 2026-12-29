"use client";

// ============================================================================
// El día abierto: qué marcó, qué tiene de malo, qué se hace y cómo queda
// ============================================================================
// ORDEN (2026-12-29)
//   1. La fecha y el horario contra el que se mide.
//   2. La línea del día, con el hueco en su sitio.
//   3. Lo que hay que atender, dicho con nombre y con el botón que lo resuelve.
//   4. Horas, tardanza y estado, en una franja.
//   5. Lo que explica el cálculo sin pedir nada (el horario cambió después, turno viejo, sin horario).
//
// QUIÉN DECIDE · si el día está roto lo dice la base en vivo (`fn_dia_incoherente`), no el sello guardado en las marcas: el sello
//   dice que estuvo roto alguna vez. `problemaDelDia` solo le pone nombre. Dynamic avisa y ofrece; confirmar es de una persona.
// ============================================================================
import type { ReactNode } from "react";
import { ArrowUpRight, Clock, Plus } from "lucide-react";
import {
  JORNADA_ESTADO_LABELS, MINUTOS_MAXIMOS_TARDANZA_MEDIBLE, TIPO_MARCA_LABELS, formatoMinutos, type TipoMarca,
} from "@cayla-dynamic/shared";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { Insignia } from "@/components/ui/insignia";
import { Rotulo } from "@/components/ui/rotulo";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import type { MarcaApartada, MotivoRevision, Pendiente } from "@/lib/admin/cola-correcciones";
import { horaDeMarca } from "@/lib/admin/hora-de-marca";
import type { Esperado } from "@/lib/admin/jornada-esperada";
import { laMarca, problemaDelDia, type Arreglo } from "@/lib/admin/problema-del-dia";
import { tipoQueFalta } from "@/lib/admin/marcaje-faltante";
import { dosSalidasFinales, sePuedeConfirmar } from "@/lib/admin/salida-del-sistema";
import { diaCorto } from "./cola";
import { LineaDelDia } from "./linea-del-dia";
import type { Accion, Jornada, Marcaje } from "./tipos";

/** «Lunes 28 de diciembre». */
export function diaLargo(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, m - 1, d))).replace(",", "");
  return t[0].toLocaleUpperCase("es") + t.slice(1);
}

type Variante = "alerta" | "advertencia" | "informativo" | "positivo" | "neutral";

/** Un aviso que se resuelve ahí mismo: qué pasa a la izquierda, qué se hace a la derecha (debajo, en el teléfono). */
function Atender({ variante, titulo, children, botones }: { variante: Variante; titulo: string; children?: ReactNode; botones?: ReactNode }) {
  return (
    <BannerAviso enLinea variante={variante}>
      {/* El texto pide su ancho: si con los botones no alcanza, bajan ellos y no se aprieta la explicación. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-[1_1_15rem]">
          <p className="font-medium text-tinta">{titulo}</p>
          {children && <p className="text-taupe">{children}</p>}
        </div>
        {botones && <div className="flex w-full flex-col gap-2 min-[420px]:w-auto min-[420px]:flex-row min-[420px]:flex-wrap">{botones}</div>}
      </div>
    </BannerAviso>
  );
}

// Con `!`: el vidrio fija 40 px en el botón primario, y con el dedo tienen que ser 44.
const BOTON_AVISO = "max-md:min-h-11!";

export function DiaAbierto({
  fecha,
  hoy,
  marcajes,
  jornada,
  esperado,
  leTocaHorario,
  esDireccion,
  fallas,
  incoherente,
  motivoAviso,
  apartadas,
  turnoViejo,
  levantada,
  puedeCorregir,
  guardado,
  siguiente,
  alSiguiente,
  alAccion,
  alApartada,
  alLevantar,
  alQuitarLevantamiento,
  alReintentar,
}: {
  fecha: string;
  hoy: string;
  marcajes: Marcaje[];
  jornada: Jornada | null;
  esperado: Esperado | null;
  /** ¿A esta persona le corresponde llevar horario? A un RxH o a dirección, no. */
  leTocaHorario: boolean;
  esDireccion: boolean;
  /** Consultas de contexto que no contestaron: lo que no se pudo saber no se afirma. */
  fallas: { esperado: boolean; levantamiento: boolean; secuencia: boolean };
  incoherente: boolean;
  /** Por qué la base señala este día cuando no hay nada que corregir en él. */
  motivoAviso: MotivoRevision | null;
  apartadas: MarcaApartada[];
  turnoViejo: boolean;
  levantada: { motivo: string } | null;
  puedeCorregir: boolean;
  /** Se acaba de guardar algo en este día. */
  guardado: boolean;
  siguiente: Pendiente | null;
  alSiguiente: (p: Pendiente) => void;
  alAccion: (a: Accion) => void;
  alApartada: (m: MarcaApartada, resolucion: "repuesta" | "improcedente") => void;
  alLevantar: () => void;
  alQuitarLevantamiento: () => void;
  alReintentar: () => void;
}) {
  // Por hora y, si empatan, por id: el mismo orden con que las recorre la base.
  const activas = marcajes.filter((m) => m.anulada_at === null)
    .sort((a, b) => Date.parse(a.timestamp_marca) - Date.parse(b.timestamp_marca) || (a.id < b.id ? -1 : 1));
  const anuladas = marcajes.filter((m) => m.anulada_at !== null);
  const porId = new Map(activas.map((m) => [m.id, m]));
  const dosSalidas = dosSalidasFinales(marcajes);
  const problema = incoherente ? problemaDelDia(activas) : null;
  const delSistema = activas.find((m) => m.origen === "auto_cierre" && m.estado_revision === "pendiente_revision") ?? null;
  // Solo en un día que ya terminó: a quien hoy sigue trabajando, o está almorzando, no le falta ninguna marca.
  const faltaAlFinal = fecha < hoy && !incoherente && activas.length > 0
    ? tipoQueFalta(activas.map((m) => ({ tipo: m.tipo, timestamp: m.timestamp_marca })), esperado, { fecha, hoy, ahora: "00:00" })
    : null;

  const textoArreglo = (a: Arreglo): string => {
    if (a.clase === "agregar") return `Registrar ${laMarca(a.tipo)}`;
    const m = porId.get(a.id);
    if (!m) return "";
    return a.clase === "anular" ? `Anular la de las ${horaDeMarca(m.timestamp_marca)}` : `Corregir ${laMarca(m.tipo)}`;
  };
  const hacer = (a: Arreglo) => {
    if (a.clase === "agregar") { alAccion({ modo: "agregar", tipo: a.tipo }); return; }
    const marcaje = porId.get(a.id);
    if (marcaje) alAccion({ modo: a.clase, marcaje });
  };
  const botonesDe = (arreglos: Arreglo[]) => puedeCorregir && arreglos.map((a, i) => (
    <Boton key={textoArreglo(a)} variante={i === 0 ? "primario" : "secundario"} className={BOTON_AVISO} onClick={() => hacer(a)}>{textoArreglo(a)}</Boton>
  ));

  // Arriba a la derecha si hay ancho; debajo de las marcas en el teléfono, para no separar la fecha de su línea.
  const agregarOtra = (clase: string) => puedeCorregir && activas.length > 0 && (
    <Boton variante="sutil" tamano="sm" className={`${clase} min-h-11 items-center gap-1 md:min-h-0`} onClick={() => alAccion({ modo: "agregar", tipo: null })}>
      <Plus size={13} strokeWidth={2} aria-hidden /> Agregar otra marca
    </Boton>
  );

  const horario = esperado?.entrada
    ? <>Horario de {esperado.entrada}{esperado.salida ? ` a ${esperado.salida}` : ""}, {esperado.origen === "turno" ? "por un turno de ese día" : "su horario base"}</>
    : fallas.esperado ? "No se pudo consultar su horario"
    : esperado?.origen === "sin_horario" ? (leTocaHorario ? "Sin horario vigente en esa fecha" : esDireccion ? "Personal de dirección, no lleva horario" : "Por su vínculo no lleva horario")
    : esperado ? "Descanso según su horario" : null;

  const aplicado = jornada?.horario_aplicado ?? null;
  // horario_aplicado sale de Postgres con segundos («08:30:00») y esperado.entrada ya viene a «08:30».
  const cambioDespues = aplicado !== null && esperado !== null && (aplicado.entrada?.slice(0, 5) ?? null) !== esperado.entrada;

  const hayAlgoQueAtender = apartadas.length > 0 || dosSalidas !== null || incoherente || delSistema !== null || faltaAlFinal !== null;

  return (
    <TarjetaInfo como="section" aria-label={diaLargo(fecha)} className="@container flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-serif text-lg text-tinta">{diaLargo(fecha)}</h3>
          {horario && (
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-taupe">
              <Clock size={14} strokeWidth={1.8} aria-hidden />
              <span>{horario}</span>
              {esperado?.origen === "turno" && (
                <a href={`/admin/horarios?fecha=${fecha}`} className="inline-flex items-center gap-0.5 text-rojo-profundo underline decoration-rojo/40 underline-offset-2 hover:decoration-rojo">
                  Ver en Horarios <ArrowUpRight size={12} strokeWidth={2} aria-hidden />
                </a>
              )}
            </p>
          )}
        </div>
        {agregarOtra("hidden @lg:inline-flex")}
      </div>

      {(fallas.esperado || fallas.levantamiento || fallas.secuencia) && (
        <BannerAviso role="alert" enLinea titulo="No se pudo consultar todo.">
          <span className="text-taupe">
            Falta: {[
              fallas.esperado && "el horario que le tocaba ese día",
              fallas.levantamiento && "si la tardanza fue levantada",
              fallas.secuencia && "si la secuencia de marcas es posible",
            ].filter(Boolean).join(", ")}. Lo que no aparece no quiere decir que no exista.{" "}
          </span>
          <Boton variante="enlace" className="font-medium" onClick={alReintentar}>Reintentar</Boton>
        </BannerAviso>
      )}

      {activas.length > 0 && (
        <LineaDelDia
          marcas={activas}
          problema={problema}
          faltaAlFinal={faltaAlFinal}
          puedeCorregir={puedeCorregir}
          alEditar={(marcaje) => alAccion({ modo: "editar", marcaje })}
          alAgregar={(tipo) => alAccion({ modo: "agregar", tipo })}
        />
      )}
      {agregarOtra("inline-flex self-start @lg:hidden")}

      {/* La persona sí marcó: mientras no se reponga, ese día se paga como si no hubiera venido. */}
      {apartadas.map((a) => (
        <Atender
          key={a.id}
          variante="alerta"
          titulo={`Marcó ${a.tipo in TIPO_MARCA_LABELS ? laMarca(a.tipo as TipoMarca) : a.tipo} a las ${horaDeMarca(a.timestamp_cliente)} y no llegó a registrarse`}
          botones={puedeCorregir && (
            <>
              <Boton variante="primario" className={BOTON_AVISO} onClick={() => alApartada(a, "repuesta")}>Registrar con su hora</Boton>
              <Boton className={BOTON_AVISO} onClick={() => alApartada(a, "improcedente")}>No corresponde</Boton>
            </>
          )}
        >
          El terminal la guardó porque no pudo enviarla. Sin ella, el día se paga como si no hubiera venido.
          {a.ultimo_error && <> Lo que dijo el terminal: {a.ultimo_error}.</>}
        </Atender>
      ))}

      {/* 0605: un día con la salida del sistema Y otra salida final, las dos activas. DO elige; la base no lo arregla sola. */}
      {dosSalidas ? (
        <Atender
          variante="alerta"
          titulo="Este día tiene dos salidas finales"
          botones={botonesDe([{ clase: "anular", id: dosSalidas.sistema.id }, { clase: "anular", id: dosSalidas.otra.id }])}
        >
          La que puso el sistema a las {horaDeMarca(dosSalidas.sistema.timestamp_marca)} y otra a las {horaDeMarca(dosSalidas.otra.timestamp_marca)}.
          Hoy se paga la más tarde, la de las {horaDeMarca(dosSalidas.pagada.timestamp_marca)}.
        </Atender>
      ) : incoherente ? (
        problema ? (
          <Atender variante="advertencia" titulo={problema.titulo} botones={botonesDe(problema.arreglos)}>{problema.explicacion}</Atender>
        ) : (
          <Atender variante="advertencia" titulo="Las marcas de este día no cuadran">
            Corrige la hora o el tipo de la que esté mal, o anula la que sobre. El aviso se va en cuanto el día cuadre.
          </Atender>
        )
      ) : delSistema ? (
        <Atender
          variante="informativo"
          titulo={`Nadie marcó la salida: el sistema puso las ${horaDeMarca(delSistema.timestamp_marca)}`}
          botones={puedeCorregir && (
            <>
              {sePuedeConfirmar(delSistema, marcajes) && (
                <Boton variante="primario" className={BOTON_AVISO} onClick={() => alAccion({ modo: "confirmar", marcaje: delSistema })}>
                  Confirmar las {horaDeMarca(delSistema.timestamp_marca)}
                </Boton>
              )}
              <Boton className={BOTON_AVISO} onClick={() => alAccion({ modo: "agregar", tipo: "salida_final" })}>Poner la hora real</Boton>
            </>
          )}
        >
          Hasta que alguien la revise, ese día no mide salida anticipada ni tiempo adicional.
        </Atender>
      ) : faltaAlFinal ? (
        <Atender variante="advertencia" titulo={`Falta ${laMarca(faltaAlFinal)}`} botones={botonesDe([{ clase: "agregar", tipo: faltaAlFinal }])}>
          Sin ella no se pueden contar las horas de ese día.
        </Atender>
      ) : null}

      {/* Un día sin marcas NO es un pendiente ni una acusación: puede ser descanso, permiso o falta, y eso se ve en otro lado. */}
      {activas.length === 0 && apartadas.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-6 text-center text-sm text-taupe">
          <p className="max-w-md">
            {fecha > hoy ? "Este día todavía no llega."
              : esperado?.trabaja ? "No hay marcas este día y su horario decía que trabajaba. Si vino y no marcó, agrega su entrada. Si no vino, se ve en Incidencias."
              : "No hay marcas este día."}
          </p>
          {puedeCorregir && fecha <= hoy && (
            <Boton className={BOTON_AVISO} onClick={() => alAccion({ modo: "agregar", tipo: "entrada" })}>Agregar la entrada</Boton>
          )}
        </div>
      )}

      {guardado && (
        <Atender
          variante="positivo"
          titulo="Corrección guardada"
          botones={siguiente && !hayAlgoQueAtender && (
            <Boton className={BOTON_AVISO} onClick={() => alSiguiente(siguiente)}>Siguiente: {siguiente.nombre}, {diaCorto(siguiente.fecha).toLocaleLowerCase("es")}</Boton>
          )}
        >
          Quedó en el historial con su motivo.
        </Atender>
      )}

      {activas.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-sand pt-4 text-sm @lg:grid-cols-3">
          <div>
            <dt className="text-xs text-taupe">Horas trabajadas</dt>
            <dd className="mt-0.5 font-medium text-tinta">
              {jornada?.horas_trabajadas != null ? formatoMinutos(Math.round(jornada.horas_trabajadas * 60)) : <span className="font-normal text-taupe">Aún sin calcular</span>}
              {/* Con una marca de menos o de más, el número que hay no es el bueno: se dice. */}
              {jornada?.horas_trabajadas != null && incoherente && <span className="block text-xs font-normal text-taupe">Puede cambiar al corregir</span>}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-taupe">Tardanza</dt>
            <dd className="mt-0.5"><Tardanza jornada={jornada} esperado={esperado} fallas={fallas} levantada={levantada} puedeCorregir={puedeCorregir} alLevantar={alLevantar} alQuitar={alQuitarLevantamiento} /></dd>
          </div>
          <div className="col-span-2 @lg:col-span-1">
            <dt className="text-xs text-taupe">Estado del día</dt>
            <dd className="mt-0.5 font-medium text-tinta">{jornada ? (JORNADA_ESTADO_LABELS[jornada.estado] ?? jornada.estado) : "Sin jornada"}</dd>
          </div>
        </dl>
      )}

      {anuladas.length > 0 && (
        <div className="border-t border-sand pt-4">
          <Rotulo como="h3" className="mb-1.5">Marcas anuladas, no cuentan</Rotulo>
          <ul className="flex flex-col gap-1.5">
            {anuladas.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-taupe">
                <span className="min-w-0"><s>{TIPO_MARCA_LABELS[m.tipo]}, {horaDeMarca(m.timestamp_marca)}</s>{m.anulada_motivo && <> (“{m.anulada_motivo}”)</>}</span>
                {puedeCorregir && <Boton variante="sutil" tamano="sm" className={BOTON_AVISO} onClick={() => alAccion({ modo: "reactivar", marcaje: m })}>Devolver al día</Boton>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Lo que explica el cálculo y no se corrige aquí. */}
      {cambioDespues && (
        <BannerAviso enLinea variante="neutral" titulo="Su horario cambió después de calcular este día.">
          <span className="text-taupe">
            Se calculó con {aplicado.es_descanso ? "descanso" : aplicado.entrada ? `entrada a las ${aplicado.entrada.slice(0, 5)}` : "ningún horario"}; ahora, para esta fecha, dice {esperado.entrada ? `entrada a las ${esperado.entrada}` : "que no hay entrada"}.
          </span>
        </BannerAviso>
      )}
      {/* Caso Diana (set-2026): un turno puntual que copia un horario que la persona ya no tiene sigue mandando sobre una tardanza real. */}
      {turnoViejo && (
        <BannerAviso enLinea titulo="Este turno coincide con un horario que ya no tiene.">
          <span className="text-taupe">Puede haber quedado desactualizado cuando cambió su horario base. Revísalo en Horarios.</span>
        </BannerAviso>
      )}
      {esperado?.origen === "sin_horario" && leTocaHorario && activas.length > 0 && (
        <BannerAviso enLinea titulo="No tiene horario vigente en esa fecha.">
          <span className="text-taupe">Sin horario no se mide tardanza, salida anticipada ni tiempo adicional, aunque tenga marcas. Se carga en Horarios.</span>
        </BannerAviso>
      )}
      {motivoAviso === "grupo_pagado_periodo_abierto" && (
        <BannerAviso enLinea variante="informativo" titulo="El pago de su grupo ya se marcó y el periodo sigue abierto.">
          <span className="text-taupe">Mientras siga así, las horas de este día no se vuelven a calcular. Se revisa en Planilla.</span>
        </BannerAviso>
      )}
      {motivoAviso === "sello_sin_levantar" && !hayAlgoQueAtender && (
        <BannerAviso enLinea variante="neutral" titulo="Este día ya cuadra.">
          <span className="text-taupe">Quedó señalado de cuando estuvo desordenado. Sale de la lista en cuanto se corrija algo de ese día.</span>
        </BannerAviso>
      )}
    </TarjetaInfo>
  );
}

function Tardanza({ jornada, esperado, fallas, levantada, puedeCorregir, alLevantar, alQuitar }: {
  jornada: Jornada | null; esperado: Esperado | null; fallas: { esperado: boolean; levantamiento: boolean };
  levantada: { motivo: string } | null; puedeCorregir: boolean; alLevantar: () => void; alQuitar: () => void;
}) {
  // «—» decía cuatro cosas distintas: puntual, sin jornada, sin horario contra qué medir y aún sin entrada. Cada una se dice, y
  // lo que no se pudo comprobar no se afirma.
  const gris = (t: string) => <span className="text-taupe">{t}</span>;
  if (!jornada) return gris("Sin jornada ese día");
  if (jornada.minutos_tarde == null) return gris(esperado?.origen === "sin_horario" ? "No se mide sin horario" : "Aún sin medir");
  if (jornada.minutos_tarde === 0) {
    // «Puntual» solo si había una hora contra qué medir.
    return esperado?.entrada ? <span className="font-medium text-tinta">Puntual</span> : gris(fallas.esperado ? "No se pudo comprobar" : "Sin hora contra qué medir");
  }
  const minutos = formatoMinutos(jornada.minutos_tarde);
  if (jornada.minutos_tarde > MINUTOS_MAXIMOS_TARDANZA_MEDIBLE) {
    // RIT 17.5: más de 3 h no es una medición confiable; el día no computa hasta verificar el horario.
    return <span className="text-taupe">{minutos}. Más de 3 h no cuenta hasta verificar su horario.</span>;
  }
  if (levantada) {
    return (
      <span className="flex flex-wrap items-center gap-1.5">
        <s className="text-taupe">{minutos}</s>
        <Insignia variante="positivo" tamano="sm">levantada por {levantada.motivo}</Insignia>
        {puedeCorregir && <Boton variante="enlace" className="text-xs" onClick={alQuitar}>Quitar</Boton>}
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="font-medium text-rojo-profundo">{minutos}</span>
      {fallas.levantamiento ? <span className="text-xs text-taupe">No se pudo comprobar si fue levantada.</span>
        : puedeCorregir && <Boton variante="sutil" tamano="sm" className={BOTON_AVISO} onClick={alLevantar}>Levantar</Boton>}
    </span>
  );
}
