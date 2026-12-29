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
        <div className="min-w-0 flex-[1_1_12rem]">
          <p className="font-medium text-tinta">{titulo}</p>
          {children && <p className="text-taupe">{children}</p>}
        </div>
        {botones && <div className="flex w-full gap-2 @lg:w-auto">{botones}</div>}
      </div>
    </BannerAviso>
  );
}

// Con `!`: el vidrio fija 40 px en el botón primario, y con el dedo tienen que ser 44.
// Parejos: con ancho, todos miden lo mismo como mínimo; sin ancho, se reparten la línea y no se salen del aviso.
const BOTON_AVISO = "min-w-0 flex-1 whitespace-nowrap max-md:min-h-11! @max-lg:px-2! @lg:min-w-32 @lg:flex-none";

export function DiaAbierto({
  fecha,
  hoy,
  marcajes,
  deMadrugada,
  parcial,
  jornada,
  esperado,
  leTocaHorario,
  esDireccion,
  fallas,
  incoherente: incoherenteSegunLaBase,
  motivoAviso,
  apartadas,
  turnoViejo,
  levantada,
  soloVeSuSede,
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
  /** La salida de la jornada anterior que cae en la madrugada de este día. No es de este día. */
  deMadrugada: Marcaje | null;
  /** Quien mira no ve todas las marcas del día: alguna se hizo en otra sede. */
  parcial: boolean;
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
  /** Una líder de equipo: no puede afirmar que alguien no marcó, solo que no marcó en su sede. */
  soloVeSuSede: boolean;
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
  // La base recorre las marcas por calendario: la salida de madrugada de ayer le hace ver roto un día que está bien.
  const soloPorLaMadrugada = incoherenteSegunLaBase && deMadrugada !== null && problemaDelDia(activas) === null;
  const incoherente = incoherenteSegunLaBase && !soloPorLaMadrugada && !parcial;
  const problema = incoherente ? problemaDelDia(activas) : null;
  const delSistema = activas.find((m) => m.origen === "auto_cierre" && m.estado_revision === "pendiente_revision") ?? null;
  // Solo en un día que ya terminó: a quien hoy sigue trabajando, o está almorzando, no le falta ninguna marca.
  // Y si la base ya pudo contar las horas, tampoco: tiene todo lo que necesita.
  const faltaAlFinal = fecha < hoy && !incoherente && !parcial && activas.length > 0 && jornada?.horas_trabajadas == null
    ? tipoQueFalta(activas.map((m) => ({ tipo: m.tipo, timestamp: m.timestamp_marca })), esperado, { fecha, hoy, ahora: "00:00" })
    : null;

  // Rótulos cortos y parejos: qué marca es ya lo dice el aviso. Solo si hay dos para elegir, la hora las distingue. El lector de
  // pantalla oye la frase completa.
  const rotulo = (a: Arreglo): { corto: string; completo: string } => {
    if (a.clase === "agregar") return { corto: "Registrar", completo: `Registrar ${laMarca(a.tipo)}` };
    const m = porId.get(a.id);
    const verbo = a.clase === "anular" ? "Anular" : "Corregir";
    return m ? { corto: `${verbo} ${horaDeMarca(m.timestamp_marca)}`, completo: `${verbo} ${laMarca(m.tipo)} de las ${horaDeMarca(m.timestamp_marca)}` } : { corto: verbo, completo: verbo };
  };
  const hacer = (a: Arreglo) => {
    if (a.clase === "agregar") { alAccion({ modo: "agregar", tipo: a.tipo }); return; }
    const marcaje = porId.get(a.id);
    if (marcaje) alAccion({ modo: a.clase, marcaje });
  };
  const botonesDe = (arreglos: Arreglo[]) => puedeCorregir && arreglos.map((a, i) => (
    <Boton key={rotulo(a).completo} aria-label={rotulo(a).completo} variante={i === 0 ? "primario" : "secundario"} className={BOTON_AVISO} onClick={() => hacer(a)}>{rotulo(a).corto}</Boton>
  ));

  // Arriba a la derecha si hay ancho; debajo de las marcas en el teléfono, para no separar la fecha de su línea.
  const agregarOtra = (clase: string) => puedeCorregir && activas.length > 0 && (
    <Boton variante="sutil" tamano="sm" className={`${clase} min-h-11 items-center gap-1 md:min-h-0`} onClick={() => alAccion({ modo: "agregar", tipo: null })}>
      <Plus size={13} strokeWidth={2} aria-hidden /> Agregar marca
    </Boton>
  );

  const horario = esperado?.entrada
    ? <>Horario de {esperado.entrada}{esperado.salida ? ` a ${esperado.salida}` : ""}, {esperado.origen === "turno" ? "por un turno de ese día" : "su horario base"}</>
    : fallas.esperado ? "No se pudo consultar su horario"
    : esperado?.origen === "sin_horario" ? (leTocaHorario ? "Sin horario vigente en esa fecha" : esDireccion ? "Personal de dirección, no lleva horario" : "Por su vínculo no lleva horario")
    : esperado ? "Descanso según su horario" : null;

  const aplicado = jornada?.horario_aplicado ?? null;
  // horario_aplicado sale de Postgres con segundos («08:30:00») y esperado.entrada ya viene a «08:30».
  const deAntes = [aplicado?.entrada, aplicado?.salida].map((h) => h?.slice(0, 5) ?? null);
  const cambioDespues = aplicado !== null && esperado !== null && (deAntes[0] !== esperado.entrada || (deAntes[1] !== null && deAntes[1] !== esperado.salida));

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
          fecha={fecha}
          marcas={activas}
          problema={problema}
          faltaAlFinal={faltaAlFinal}
          puedeCorregir={puedeCorregir}
          alEditar={(marcaje) => alAccion({ modo: "editar", marcaje })}
          alAgregar={(tipo) => alAccion({ modo: "agregar", tipo })}
        />
      )}
      {agregarOtra("inline-flex self-start @lg:hidden")}

      {parcial && (
        <Atender variante="informativo" titulo="Marcó en otra sede">Hay marcas de este día que no ves. Lo corrige Desarrollo Organizacional.</Atender>
      )}
      {/* La persona sí marcó: mientras no se reponga, ese día se paga como si no hubiera venido. */}
      {apartadas.map((a) => (
        <Atender
          key={a.id}
          variante="alerta"
          titulo={`${TIPO_MARCA_LABELS[a.tipo as TipoMarca] ?? a.tipo} de las ${horaDeMarca(a.timestamp_cliente)} sin registrar`}
          botones={puedeCorregir && (
            <>
              <Boton variante="primario" className={BOTON_AVISO} onClick={() => alApartada(a, "repuesta")}>Registrar</Boton>
              <Boton className={BOTON_AVISO} onClick={() => alApartada(a, "improcedente")}>Descartar</Boton>
            </>
          )}
        >
          Sí marcó, pero el terminal no pudo enviarla.
        </Atender>
      ))}

      {/* 0605: un día con la salida del sistema Y otra salida final, las dos activas. DO elige; la base no lo arregla sola. */}
      {dosSalidas ? (
        <Atender
          variante="alerta"
          titulo="Dos salidas finales"
          botones={botonesDe([{ clase: "anular", id: dosSalidas.sistema.id }, { clase: "anular", id: dosSalidas.otra.id }])}
        >
          {horaDeMarca(dosSalidas.sistema.timestamp_marca)} del sistema y {horaDeMarca(dosSalidas.otra.timestamp_marca)}. Se paga la de las {horaDeMarca(dosSalidas.pagada.timestamp_marca)}.
        </Atender>
      ) : incoherente ? (
        problema ? (
          <Atender variante="advertencia" titulo={problema.titulo} botones={botonesDe(problema.arreglos)}>{problema.explicacion}</Atender>
        ) : (
          <Atender variante="advertencia" titulo="Las marcas no cuadran">
            Toca la que esté mal para corregirla o anularla.
          </Atender>
        )
      ) : delSistema ? (
        <Atender
          variante="informativo"
          titulo="Salida por confirmar"
          botones={puedeCorregir && (
            <>
              {sePuedeConfirmar(delSistema, marcajes) && (
                <Boton variante="primario" className={BOTON_AVISO} onClick={() => alAccion({ modo: "confirmar", marcaje: delSistema })}>
                  Confirmar
                </Boton>
              )}
              <Boton className={BOTON_AVISO} onClick={() => alAccion({ modo: "agregar", tipo: "salida_final" })}>Cambiar</Boton>
            </>
          )}
        >
          Nadie la marcó. El sistema puso las {horaDeMarca(delSistema.timestamp_marca)}.
        </Atender>
      ) : faltaAlFinal ? (
        <Atender variante="advertencia" titulo={`Falta ${laMarca(faltaAlFinal)}`} botones={botonesDe([{ clase: "agregar", tipo: faltaAlFinal }])}>
          Sin ella no se cuentan las horas.
        </Atender>
      ) : null}

      {/* Un día sin marcas NO es un pendiente ni una sospecha: puede ser descanso, vacaciones, feriado, falta, o que hoy todavía no
          le toca entrar. Aquí no se sabe cuál, así que no se insinúa. */}
      {activas.length === 0 && apartadas.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-6 text-center text-sm text-taupe">
          <p className="max-w-md">
            {fecha > hoy ? "Este día todavía no llega."
              : soloVeSuSede ? "Sin marcas en tu sede este día."
              : "Sin marcas este día."}
          </p>
          {puedeCorregir && fecha <= hoy && (
            <Boton className="min-w-32 max-md:min-h-11!" onClick={() => alAccion({ modo: "agregar", tipo: "entrada" })}>Registrar</Boton>
          )}
        </div>
      )}

      {guardado && (
        <Atender
          variante="positivo"
          titulo="Corrección guardada"
          botones={siguiente && !hayAlgoQueAtender && (
            <Boton className={BOTON_AVISO} onClick={() => alSiguiente(siguiente)}>Siguiente</Boton>
          )}
        >
          {siguiente && !hayAlgoQueAtender ? <>Sigue {siguiente.nombre}, {diaCorto(siguiente.fecha).toLocaleLowerCase("es")}.</> : "Quedó en el historial."}
        </Atender>
      )}

      {activas.length > 0 && !parcial && (
        // Juntas y centradas bajo la línea del día, con un filo entre ellas. En el teléfono, un renglón por dato.
        <dl className="mx-auto flex w-full flex-col divide-y divide-sand border-t border-sand pt-1 text-sm @lg:grid @lg:max-w-2xl @lg:grid-cols-3 @lg:divide-x @lg:divide-y-0 @lg:border-t-0 @lg:pt-0">
          <Dato rotulo="Horas trabajadas">
            {jornada?.horas_trabajadas != null ? <span className="font-medium text-tinta">{formatoMinutos(Math.round(jornada.horas_trabajadas * 60))}</span> : <span className="text-taupe">Sin calcular</span>}
            {/* Con una marca de menos o de más, el número que hay no es el bueno: se dice. */}
            {jornada?.horas_trabajadas != null && incoherente && <span className="text-xs text-taupe">(puede cambiar)</span>}
          </Dato>
          <Dato rotulo="Tardanza">
            <Tardanza jornada={jornada} esperado={esperado} fallas={fallas} levantada={levantada} puedeCorregir={puedeCorregir} alLevantar={alLevantar} alQuitar={alQuitarLevantamiento} />
          </Dato>
          <Dato rotulo="Estado del día"><span className="font-medium text-tinta">{jornada ? (JORNADA_ESTADO_LABELS[jornada.estado] ?? jornada.estado) : "Sin jornada"}</span></Dato>
        </dl>
      )}

      {anuladas.length > 0 && (
        <div className="border-t border-sand pt-4">
          <Rotulo como="h3" className="mb-1.5">Marcas anuladas, no cuentan</Rotulo>
          <ul className="flex flex-col gap-1.5">
            {anuladas.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-taupe">
                <span className="min-w-0"><s>{TIPO_MARCA_LABELS[m.tipo]}, {horaDeMarca(m.timestamp_marca)}</s>{m.anulada_motivo && <> (“{m.anulada_motivo}”)</>}</span>
                {puedeCorregir && <Boton variante="sutil" tamano="sm" className="max-md:min-h-11!" onClick={() => alAccion({ modo: "reactivar", marcaje: m })}>Devolver</Boton>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Lo que explica el cálculo y no se corrige aquí. */}
      {cambioDespues && (
        <BannerAviso enLinea variante="neutral" titulo="Su horario cambió después.">
          <span className="text-taupe">
            El día se calculó con {aplicado.es_descanso ? "descanso" : deAntes[0] ? `${deAntes[0]}${deAntes[1] ? ` a ${deAntes[1]}` : ""}` : "ningún horario"} y ahora dice {esperado.entrada ? `${esperado.entrada}${esperado.salida ? ` a ${esperado.salida}` : ""}` : "descanso"}.
          </span>
        </BannerAviso>
      )}
      {/* Caso Diana (set-2026): un turno puntual que copia un horario que la persona ya no tiene sigue mandando sobre una tardanza real. */}
      {turnoViejo && (
        <BannerAviso enLinea titulo="El turno puede estar desactualizado.">
          <span className="text-taupe">Copia un horario que ya no tiene. Revísalo en Horarios.</span>
        </BannerAviso>
      )}
      {esperado?.origen === "sin_horario" && leTocaHorario && activas.length > 0 && (
        <BannerAviso enLinea titulo="Sin horario vigente.">
          <span className="text-taupe">No se mide tardanza ni tiempo adicional. Se carga en Horarios.</span>
        </BannerAviso>
      )}
      {motivoAviso === "grupo_pagado_periodo_abierto" && (
        <BannerAviso enLinea variante="informativo" titulo="Su grupo ya figura pagado.">
          <span className="text-taupe">Las horas de este día no se recalculan. Se revisa en Planilla.</span>
        </BannerAviso>
      )}
      {(motivoAviso === "sello_sin_levantar" || soloPorLaMadrugada) && !hayAlgoQueAtender && (
        <BannerAviso enLinea variante="neutral" titulo="Este día ya cuadra.">
          <span className="text-taupe">{soloPorLaMadrugada ? <>La salida de las {horaDeMarca(deMadrugada.timestamp_marca)} es del día anterior.</> : "No hay nada que corregir."}</span>
        </BannerAviso>
      )}
    </TarjetaInfo>
  );
}

/** Un dato del resumen: rótulo y valor centrados. El alto del valor es fijo para que «Levantar» no desalinee a sus vecinos. */
function Dato({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 @lg:flex-col @lg:justify-start @lg:gap-0.5 @lg:px-4 @lg:py-0 @lg:text-center">
      <dt className="shrink-0 text-xs text-taupe">{rotulo}</dt>
      <dd className="flex min-h-8 flex-wrap items-center justify-end gap-x-2 gap-y-1 text-right @lg:justify-center @lg:text-center">{children}</dd>
    </div>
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
        : puedeCorregir && <Boton variante="sutil" tamano="sm" className="max-md:min-h-11!" onClick={alLevantar}>Levantar</Boton>}
    </span>
  );
}
