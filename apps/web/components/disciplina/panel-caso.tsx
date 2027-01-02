"use client";

// El panel de un caso disciplinario: todo lo que hace falta para entender por
// qué alguien aparece en Disciplina ANTES de tocar un documento.
//
// Nació en el rediseño del 2026-09-15 (decisión «revisar primero»). Hasta
// entonces el caso se leía desde un contador —«2 de 3 en setiembre · aviso»—
// y el botón «Generar borrador» estaba en la misma fila, así que se podía
// preparar un documento sin haber visto un solo día de evidencia.
//
// Promete: mostrar la regla que se activó, cada día de evidencia con lo que
// dice HOY la asistencia, los antecedentes y el rastro del documento.
// No promete: decidir nada. Las acciones llegan hechas desde la página
// (`acciones`) porque son las mismas que ofrece la fila; dos listas de
// acciones para el mismo documento terminan ofreciendo cosas distintas.

import { useEffect, useState, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import type { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { Drawer } from "@/components/ui/drawer";
import { FichaDatos, type RenglonDeFicha } from "@/components/ui/ficha-datos";
import { Insignia } from "@/components/ui/insignia";
import { Fila, Tabla, TablaEncabezado, Th } from "@/components/ui/tabla";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { cx } from "@/components/ui/cx";
import {
  NIVEL_DISCIPLINARIO_LABELS, fechaLima, hoyLima, nombreDelMesLima, primeroDeMesLima, rangoDelDiaLima,
  sumarMeses,
} from "@cayla-dynamic/shared";
import {
  antecedentesVigentes, esGradual, estadoDeLectura, estadoDeRecepcionCargos, etapaDelBorrador, eventosDeObservacion, explicarPasoTardanza, SIN_FOTO_DEL_HORARIO, UMBRAL_FALTAS,
  type Adjunto, type DescargoPresentado, type DocDisciplina, type FaltaRow, type LecturaMemo, type RecepcionCargos, type SituacionDeteccion, type TardanzaRow, type TipoPapel,
} from "@/lib/admin/disciplina";
import { evidenciaDeDocumento, evidenciaDeTardanzasDelMes, type Evidencia } from "@/lib/admin/disciplina-evidencia";
import { citaDeFalta, traspasosDe, type FaltaCatalogo, type Traspaso } from "@/lib/admin/conducta";
import { fechaConAnio, fechaCorta, selloLima, ultimoDiaDelMes } from "./formato";

type Cliente = ReturnType<typeof createAdminSupabaseClient>;

export type CasoAbierto =
  | { tipo: "tardanza"; personaId: string }
  | { tipo: "falta"; personaId: string }
  | { tipo: "documento"; id: string };

/** `sede` es el código (la llave); `sedeRotulo` es lo que se lee: «Taller Lima». */
export interface PersonaInfo { nombre: string; sede: string; sedeRotulo?: string; estado: string; fechaCese: string | null; rol?: string; tieneCuenta?: boolean }

export const CAUSAL_LABEL: Record<string, string> = { tardanza: "Tardanzas", falta: "Faltas", conducta: "Conducta" };

/** Cómo se dice en pantalla cada medio de entrega. */
export const MEDIO_ENTREGA: Record<string, string> = {
  fisico: "en mano",
  correo: "por correo",
  notarial: "por conducto notarial",
  acta_negativa: "con acta de negativa a firmar",
  // 0486: la persona lo abrió en su Info y confirmó que lo recibió.
  digital: "por Info, con su confirmación",
};

export const ETIQUETA_PAPEL: Record<TipoPapel, string> = {
  cargo_firmado: "Ver cargo", acta_negativa: "Ver acta de negativa", descargo: "Ver descargo",
};

export const ESTADO_DOCUMENTO: Record<string, { texto: string; variante: "neutral" | "alerta" | "advertencia" | "positivo" | "informativo" }> = {
  borrador: { texto: "Borrador", variante: "informativo" },
  firmado: { texto: "Firmado · por entregar", variante: "advertencia" },
  entregado: { texto: "Entregado", variante: "positivo" },
  anulado: { texto: "Anulado", variante: "neutral" },
  cerrado_sin_entrega: { texto: "Cerrado sin entrega", variante: "neutral" },
};

const ETIQUETA_DESCARGO: Record<string, string> = {
  sin_descargo: "no presentó descargo", total: "descargo acogido", parcial: "descargo acogido en parte", no: "descargo no acogido",
};

export function PanelCaso(props: {
  caso: CasoAbierto | null;
  onCerrar: () => void;
  volverElFocoA: RefObject<HTMLElement | null>;
  /** Mientras hay un Modal abierto encima: Escape no debe cerrar también el panel. */
  bloqueado: boolean;
  supabase: Cliente;
  docs: DocDisciplina[];
  adjuntos: Map<string, Adjunto[]>;
  personas: Map<string, PersonaInfo>;
  tardanza: TardanzaRow | null;
  falta: FaltaRow | null;
  situacion: SituacionDeteccion | null;
  mesTard: string;
  nombresAusencia: Map<string, string>;
  evidenciaPrevia: Evidencia | undefined;
  sinConstancia: string | null;
  exigeDescargo: boolean;
  puedeAnular: boolean;
  acciones: ReactNode;
  editores: ReactNode;
  onVerPapel: (path: string) => void;
  /** El catálogo de faltas del RIT (0510), para nombrar la que cita un documento de conducta. */
  faltas?: FaltaCatalogo[];
  /** Las vueltas del caso entre la líder y DO (0511). */
  traspasos?: Traspaso[];
  /** Quién abrió y quién leyó lo entregado en papel (0516). */
  lecturas?: LecturaMemo[];
  /** Si abrió y confirmó los cargos en su Info, y lo que escribió de descargo (0581). */
  recepciones?: RecepcionCargos[];
  descargos?: DescargoPresentado[];
}) {
  const { caso } = props;
  const doc = caso?.tipo === "documento" ? props.docs.find((d) => d.id === caso.id) ?? null : null;
  const personaId = caso?.tipo === "documento" ? doc?.persona_id ?? null : caso?.personaId ?? null;
  const persona = personaId ? props.personas.get(personaId) ?? null : null;
  const nombre = persona?.nombre ?? props.tardanza?.nombre ?? props.falta?.nombre ?? "Caso";
  const clave = caso ? `${caso.tipo}:${"id" in caso ? caso.id : caso.personaId}:${props.mesTard}` : "cerrado";

  return (
    <Drawer abierto={caso !== null} onCerrar={props.onCerrar} titulo={nombre}
      volverElFocoA={props.volverElFocoA} bloqueado={props.bloqueado} ancho="amplio">
      {caso && <ContenidoCaso key={clave} {...props} caso={caso} doc={doc} personaId={personaId} persona={persona} />}
    </Drawer>
  );
}

function ContenidoCaso({
  caso, doc, personaId, persona, supabase, docs, adjuntos, personas, tardanza, falta, situacion, mesTard,
  nombresAusencia, evidenciaPrevia, sinConstancia, exigeDescargo, puedeAnular, acciones, editores, onVerPapel, faltas = [], traspasos = [], lecturas = [],
  recepciones = [], descargos = [],
}: Parameters<typeof PanelCaso>[0] & {
  caso: CasoAbierto; doc: DocDisciplina | null; personaId: string | null; persona: PersonaInfo | null;
}) {
  const [cargada, setCargada] = useState<Evidencia | null>(null);
  const esMesActual = mesTard === primeroDeMesLima();
  const hastaMes = esMesActual ? hoyLima() : ultimoDiaDelMes(mesTard);

  useEffect(() => {
    if (evidenciaPrevia) return;
    let vivo = true;
    const lectura = caso.tipo === "documento" && doc
      ? evidenciaDeDocumento(supabase, doc, docs, nombresAusencia)
      : caso.tipo === "tardanza"
        ? evidenciaDeTardanzasDelMes(supabase, caso.personaId, mesTard, hastaMes, docs, nombresAusencia)
        : null;
    void lectura?.then((e) => { if (vivo) setCargada(e); });
    return () => { vivo = false; };
  }, [caso, doc, docs, supabase, nombresAusencia, mesTard, hastaMes, evidenciaPrevia]);

  const evidencia = evidenciaPrevia ?? cargada;
  const causal = doc?.tipo_causal ?? caso.tipo;
  // La falta que cita un documento de conducta, con SU versión del RIT: un
  // documento de la v4.0 sigue citando la v4.0 aunque haya salido otra.
  const faltaDoc = doc?.tipo_causal === "conducta"
    ? faltas.find((f) => Number(f.rit_version) === Number(doc.falta_rit_version)
        && f.numeral === doc.falta_numeral && f.literal === doc.falta_literal) ?? null
    : null;
  const relato = doc?.tipo_causal === "conducta" ? doc.hechos?.[0] ?? null : null;
  // Quién tiene el caso, y las vueltas que dio (0511).
  const vueltas = doc ? traspasosDe(traspasos, doc.id) : [];
  const tomadoPor = doc?.tomado_por ? personas.get(doc.tomado_por)?.nombre ?? "Desarrollo Organizacional" : null;
  // La constancia de lectura de lo entregado en papel (0516): lo que DO necesita para saber
  // si la persona de verdad se enteró, sin preguntarle. Lo recibido por Info no la tiene
  // porque su entrega ya es la constancia.
  const lectura = doc ? estadoDeLectura(doc, lecturas.find((l) => l.expediente_id === doc.id), new Date()) : null;
  const cesada = persona?.estado === "inactivo";
  const papeles = doc ? adjuntos.get(doc.id) ?? [] : [];

  // La referencia de los antecedentes: el cierre del periodo que el documento
  // cubre (19.1 c: «doce meses anteriores AL HECHO»), o el cierre de hoy.
  const referencia = rangoDelDiaLima(doc?.periodo_hasta ?? hoyLima()).fin;
  const antecedentes = personaId ? antecedentesVigentes(docs, personaId, causal, referencia, doc?.id) : [];
  const enTramite = personaId
    ? docs.filter((x) => x.persona_id === personaId && x.tipo_causal === causal && x.id !== doc?.id
        && (x.estado === "borrador" || x.estado === "firmado"))
    : [];

  return (
    <div className="grid gap-6 text-sm">
      {/* ── Qué es este caso ─────────────────────────────────────────── */}
      <div className="-mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-taupe">
        {persona?.sede && <span>Sede <strong className="font-medium text-tinta">{persona.sedeRotulo || persona.sede}</strong></span>}
        <span>{CAUSAL_LABEL[causal] ?? causal}</span>
        {doc
          ? doc.periodo_desde && <span className="tabular-nums">{fechaCorta(doc.periodo_desde)}{doc.periodo_hasta && doc.periodo_hasta !== doc.periodo_desde ? ` al ${fechaCorta(doc.periodo_hasta)}` : ""}</span>
          : <span>{caso.tipo === "tardanza" ? `${nombreDelMesLima(mesTard)} ${mesTard.slice(0, 4)}` : "Últimos 180 días"}</span>}
        {doc
          ? <Insignia variante={ESTADO_DOCUMENTO[doc.estado]?.variante ?? "neutral"}>{ESTADO_DOCUMENTO[doc.estado]?.texto ?? doc.estado}</Insignia>
          : situacion && <Insignia variante={situacion.variante}>{situacion.etiqueta}</Insignia>}
        {cesada && <Insignia variante="advertencia">Cesó{persona?.fechaCese ? ` el ${fechaCorta(persona.fechaCese)}` : ""}</Insignia>}
      </div>

      {/* ── Alertas: lo que cambia qué se puede hacer ────────────────── */}
      {doc?.tomado_por && (
        <BannerAviso variante="informativo" titulo={`Este caso lo tiene ${tomadoPor}`} className="p-4">
          <p className="text-tinta">
            {doc.tomado_at ? `Lo tomó el ${selloLima(doc.tomado_at)}. ` : ""}
            Quien lo inició lo sigue viendo, pero no puede modificarlo ni agregarle papeles mientras DO lo tenga.
            {vueltas[0] ? <> Motivo: «{vueltas[0].motivo}»</> : null}
          </p>
        </BannerAviso>
      )}
      {doc?.estado === "firmado" && cesada && (
        <BannerAviso variante="advertencia" titulo="La persona ya cesó y no consta la entrega" className="p-4">
          <p className="text-tinta">
            El documento se firmó {doc.firmado_at ? `el ${selloLima(doc.firmado_at)}` : ""} y no se registró su entrega.
            Si no se le entregó antes del cese, ciérralo sin entrega: el documento era válido, pero ya no hay a quién
            notificarlo y no cuenta como antecedente. Si sí se le entregó antes, regístralo con esa fecha desde el menú.
          </p>
        </BannerAviso>
      )}
      {doc && evidencia && evidencia.noCuentan > 0 && (
        doc.estado === "borrador" ? (
          <BannerAviso variante="alerta" titulo={`${evidencia.noCuentan} de los ${evidencia.filas.length} días de este borrador ya no se sostienen`} className="p-4">
            <p className="text-tinta">
              La asistencia cambió después de generarlo. Comunicar los cargos o firmar queda bloqueado en esta pantalla:
              {puedeAnular
                ? " anula el borrador y vuelve a generarlo desde «Requieren revisión», si todavía corresponde."
                : " pide a Desarrollo Organizacional que lo anule; si todavía corresponde, se vuelve a generar."}
            </p>
          </BannerAviso>
        ) : doc.estado === "firmado" || doc.estado === "entregado" ? (
          <BannerAviso variante="alerta" titulo={`El documento cita ${evidencia.noCuentan} día${evidencia.noCuentan === 1 ? "" : "s"} que hoy la asistencia ya no sostiene`} className="p-4">
            <p className="text-tinta">
              Probablemente se registró una ausencia o se corrigió algo después de firmar. El documento no se corrige solo:
              decide si corresponde anularlo. Mira la columna «Hoy» abajo.
            </p>
          </BannerAviso>
        ) : null
      )}
      {sinConstancia && (!doc || (doc.estado === "borrador" && doc.nivel !== "imputacion" && doc.nivel !== "despido")) && (
        <BannerAviso variante="alerta" titulo="Sin constancia del Reglamento" className="p-4">
          <p className="text-tinta">
            {doc
              ? "Este documento no se va a poder firmar hasta que se le entregue el Reglamento y quede registrado en Normas — también vale en papel (numeral 60.5)."
              : "Una amonestación o suspensión no se va a poder firmar hasta que se le entregue el Reglamento (numeral 60.5). Resuélvelo antes de empezar: citarla a descargo para nada es hacerle pasar el mal rato."}
          </p>
        </BannerAviso>
      )}
      {caso.tipo === "tardanza" && !esMesActual && (
        <BannerAviso variante="advertencia" titulo="Mes ya cerrado" className="p-4">
          <p className="text-tinta">
            El numeral 19.4 permite documentar un mes concluido, pero una demora injustificada equivale a condonación
            (art. 52). Si no hay motivo para el retraso, no lo emitas. Y emite del mes más viejo al más nuevo (56.6).
          </p>
        </BannerAviso>
      )}

      {/* ── Regla detectada ──────────────────────────────────────────── */}
      <Seccion titulo={doc ? "Documento" : "Regla detectada"}>
        <div className="grid gap-1 rounded-control bg-hueso px-4 py-3">
          {doc ? (
            <>
              <strong className="font-medium">
                {NIVEL_DISCIPLINARIO_LABELS[doc.nivel as keyof typeof NIVEL_DISCIPLINARIO_LABELS] ?? doc.nivel} por {(CAUSAL_LABEL[doc.tipo_causal] ?? doc.tipo_causal).toLowerCase()}
                {doc.correlativo && <span className="font-normal text-taupe"> · {doc.correlativo}</span>}
              </strong>
              <span className="text-taupe">
                {doc.estado === "borrador"
                  ? "Borrador sin número. El sistema lo preparó con las pruebas; quien firma decide si corresponde."
                  : doc.estado === "firmado"
                    ? "Firmado y no entregado: todavía no produce efecto ni cuenta como antecedente (numeral 56.2)."
                    : doc.estado === "entregado"
                      ? "Entregado: cuenta como antecedente doce meses desde su notificación (numeral 56.1)."
                      : "Ya no produce efecto."}
              </span>
              {lectura && lectura.tipo !== "no_aplica" && (
                <span className={cx("text-xs", lectura.tipo === "sin_abrir" && lectura.dias >= 7 ? "text-ambar" : "text-taupe")}>
                  {lectura.tipo === "leido" && `La persona leyó el documento el ${selloLima(lectura.leido_at)} (lo había abierto el ${selloLima(lectura.abierto_at)}).`}
                  {lectura.tipo === "firmo" && `La persona firmó su copia desde «Lo mío» el ${selloLima(lectura.firmado_at)}: firmar cuenta como haberlo leído.`}
                  {lectura.tipo === "abierto" && `La persona abrió el documento el ${selloLima(lectura.abierto_at)}, pero todavía no confirmó que lo leyó.`}
                  {lectura.tipo === "sin_abrir" && `La persona todavía no abrió el documento: se lo entregaron hace ${lectura.dias} día${lectura.dias === 1 ? "" : "s"}.`}
                </span>
              )}
              {doc.tipo_causal === "conducta" && (
                <div className="mt-2 grid gap-1 border-t border-sand pt-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-taupe">
                    {faltaDoc?.rotulo ? `${faltaDoc.rotulo} · ` : ""}
                    {doc.falta_numeral && doc.falta_literal ? citaDeFalta({ numeral: doc.falta_numeral, literal: doc.falta_literal }) : "falta"} del RIT
                    {faltaDoc ? ` · falta ${faltaDoc.gravedad}` : ""}
                  </span>
                  <span>{faltaDoc?.texto ?? "No se pudo leer el texto de la falta en el catálogo del Reglamento."}</span>
                  {doc.conocido_el && (
                    <span className="text-xs text-taupe">La empresa supo del hecho el {fechaCorta(doc.conocido_el)}: desde ahí corre el plazo para actuar (52.6).</span>
                  )}
                </div>
              )}
            </>
          ) : caso.tipo === "tardanza" && tardanza ? (
            <>
              <strong className="font-medium tabular-nums">
                {tardanza.tardanzas_mes} tardanza{tardanza.tardanzas_mes === 1 ? "" : "s"} medible{tardanza.tardanzas_mes === 1 ? "" : "s"} en {nombreDelMesLima(mesTard)}
                {tardanza.minimo !== null && <span className="font-normal text-taupe"> · el paso que le toca exige {tardanza.minimo}</span>}
              </strong>
              <span className="text-taupe">
                {explicarPasoTardanza(tardanza)} El sistema propone el paso; la decisión es de quien firma.
              </span>
              <span className="text-xs text-taupe">RIT 19.2 · el mes calendario manda; Incidencias cuenta 30 días corridos y puede dar más</span>
            </>
          ) : caso.tipo === "falta" && falta ? (
            <>
              <strong className="font-medium">Inasistencias sin justificar en los últimos 180 días</strong>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                <Medidor etiqueta="Seguidas" valor={falta.consecutivas} umbral={UMBRAL_FALTAS.consecutivas} />
                <Medidor etiqueta="En 30 días" valor={falta.en_30} umbral={UMBRAL_FALTAS.en_30} />
                <Medidor etiqueta="En 180 días" valor={falta.en_180} umbral={UMBRAL_FALTAS.en_180} />
              </div>
              <span className="mt-1 text-xs text-taupe">
                Umbral grave art. 25 h) de la LPCL. «En 30 días» es el mayor número de faltas dentro de cualquier ventana de 30 días.
                Esta cuenta todavía no descuenta faltas ya sancionadas: mira los antecedentes antes de actuar.
              </span>
            </>
          ) : (
            <span className="text-taupe">Esta persona ya no aparece en la cuenta. Vuelve a cargar la página.</span>
          )}
        </div>
      </Seccion>

      {/* ── Evidencia ────────────────────────────────────────────────── */}
      {/* La conducta no tiene marcajes que mirar: su prueba es el relato de
          quien lo vio, y lo que se adjunte. Es lo que la persona va a leer. */}
      {causal === "conducta" ? (
        <Seccion titulo="Lo que pasó">
          {relato?.relato ? (
            <div className="grid gap-1 rounded-control bg-hueso px-4 py-3">
              <span className="text-xs text-taupe tabular-nums">{fechaCorta(relato.fecha)}</span>
              <p className="whitespace-pre-line">{relato.relato}</p>
            </div>
          ) : (
            <p className="text-taupe">Este documento no trae relato.</p>
          )}
        </Seccion>
      ) : (
      <Seccion titulo="Evidencia, día por día">
        {caso.tipo === "falta" ? (
          <p className="text-taupe">
            Las fechas exactas se fijan al preparar el borrador y se revisan ahí, con lo que dice hoy la asistencia de
            cada una, antes de comunicar los cargos. Para mirarlas ahora, abre{" "}
            <Link href="/admin/incidencias" className="text-tinta underline underline-offset-2">Incidencias</Link>.
          </p>
        ) : !evidencia ? (
          <p className="text-taupe">Leyendo la asistencia…</p>
        ) : evidencia.filas.length === 0 ? (
          <p className="text-taupe">
            {evidencia.fallo ?? (doc ? "Este documento no cita días concretos." : `Sin tardanzas registradas en ${nombreDelMesLima(mesTard)}.`)}
          </p>
        ) : (
          <>
            {evidencia.fallo && (
              <p className="mb-2 text-rojo-profundo">
                No se pudo leer la asistencia de hoy ({evidencia.fallo}). La columna «Hoy» no está verificada.
              </p>
            )}
            <Tabla className="[&>table]:min-w-[480px] [&>table]:text-xs">
                <TablaEncabezado>
                    <Th className="px-3">Fecha</Th>
                    <Th className="px-3">Esperada</Th>
                    <Th className="px-3">Marcó</Th>
                    {causal === "tardanza" && <Th className="px-3">Minutos</Th>}
                    <Th className="px-3">Hoy</Th>
                </TablaEncabezado>
                <tbody className="tabular-nums">
                  {evidencia.filas.map((f) => (
                    <Fila key={f.fecha}>
                      <td className={cx("px-3 py-2", !f.hoy.cuenta && "text-taupe line-through")}>{fechaCorta(f.fecha)}</td>
                      <td className={cx("px-3 py-2", !f.hoy.cuenta && "text-taupe")}>{f.esperada}</td>
                      <td className={cx("px-3 py-2", !f.hoy.cuenta && "text-taupe")}>{f.marco}</td>
                      {causal === "tardanza" && (
                        <td className={cx("px-3 py-2", !f.hoy.cuenta && "text-taupe")}>
                          {(f.minutosCitados ?? f.minutosHoy) ?? "—"}′
                        </td>
                      )}
                      <td className="px-3 py-2">
                        <Insignia
                          variante={f.hoy.cuenta ? "neutral" : doc && doc.estado !== "anulado" && doc.estado !== "cerrado_sin_entrega" ? "alerta" : "neutral"}
                          atenuada={!f.hoy.cuenta && !doc}>
                          {f.hoy.etiqueta}
                        </Insignia>
                      </td>
                    </Fila>
                  ))}
                </tbody>
            </Tabla>
            <p className="mt-2 text-xs text-taupe">
              {doc
                ? `El documento cita ${evidencia.filas.length} día${evidencia.filas.length === 1 ? "" : "s"}; hoy se sostienen ${evidencia.filas.length - evidencia.noCuentan}. «Esperada» es el horario con que se midió ese día.`
                : `Cuentan ${evidencia.filas.length - evidencia.noCuentan}; la cuenta del mes dice ${tardanza?.tardanzas_mes ?? "—"}. Si no coinciden, manda la cuenta del mes: es la que usa el sistema para preparar el borrador.`}
            </p>
            {evidencia.filas.some((f) => f.esperada === SIN_FOTO_DEL_HORARIO) && (
              <p className="mt-2 text-xs text-taupe">
                «{SIN_FOTO_DEL_HORARIO}»: ese día se midió antes de que el sistema guardara con qué horario, así que aquí
                no se puede mostrar. Confirma en Horarios que la hora de entrada era la correcta antes de
                comunicar los cargos.
              </p>
            )}
          </>
        )}
      </Seccion>
      )}

      {vueltas.length > 0 && (
        <Seccion titulo="Quién lo ha tenido">
          <ol className="grid gap-2">
            {vueltas.map((t) => (
              <li key={t.id} className="rounded-control border border-sand px-3 py-2">
                <span className="block text-tinta">
                  <strong className="font-medium">{personas.get(t.por)?.nombre ?? "Desarrollo Organizacional"}</strong>
                  {t.accion === "tomar" ? " tomó el caso" : " devolvió el caso a la líder"}
                </span>
                <span className="block text-xs text-taupe">{selloLima(t.hecho_at)}</span>
                <span className="mt-1 block">«{t.motivo}»</span>
              </li>
            ))}
          </ol>
        </Seccion>
      )}

      {/* ── Antecedentes ─────────────────────────────────────────────── */}
      <Seccion titulo="Antecedentes">
        {antecedentes.length === 0 && enTramite.length === 0 ? (
          <p className="text-taupe">Sin documentos entregados de esta causal en los doce meses previos.</p>
        ) : (
          <ul className="divide-y divide-sand">
            {antecedentes.map((a) => (
              <li key={a.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                <span className="min-w-0">
                  <span className="block font-medium tabular-nums">{a.correlativo ?? "Sin número"}</span>
                  <span className="block text-xs text-taupe">
                    Entregado el {fechaConAnio(fechaLima(a.entregado_at!))}, vigente hasta el {fechaConAnio(sumarMeses(fechaLima(a.entregado_at!), 12))}
                    {a.nivel === "verbal" && " (no agrava)"}
                  </span>
                </span>
                <Insignia variante={a.nivel === "verbal" ? "neutral" : "advertencia"} tamano="sm">
                  {NIVEL_DISCIPLINARIO_LABELS[a.nivel as keyof typeof NIVEL_DISCIPLINARIO_LABELS] ?? a.nivel}
                </Insignia>
              </li>
            ))}
            {enTramite.map((a) => (
              <li key={a.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2.5 text-taupe first:pt-0 last:pb-0">
                <span className="min-w-0">
                  <span className="block font-medium">
                    {NIVEL_DISCIPLINARIO_LABELS[a.nivel as keyof typeof NIVEL_DISCIPLINARIO_LABELS] ?? a.nivel}{a.correlativo ? ` ${a.correlativo}` : ""}
                  </span>
                  <span className="block text-xs">Todavía no cuenta como antecedente</span>
                </span>
                <Insignia variante="informativo" tamano="sm">{ESTADO_DOCUMENTO[a.estado]?.texto ?? a.estado}</Insignia>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-taupe">
          Referencia para leer el caso. El paso que toca lo calcula el sistema con los documentos entregados, y además descuenta lo ya sancionado.
        </p>
      </Seccion>

      {/* ── Información relevante ────────────────────────────────────── */}
      {doc && (
        <InformacionDelDocumento doc={doc} papeles={papeles} exigeDescargo={exigeDescargo} editores={editores} onVerPapel={onVerPapel}
          recepcion={recepciones.find((r) => r.expediente_id === doc.id)}
          descargos={descargos.filter((x) => x.expediente_id === doc.id)} />
      )}
      {!doc && tardanza && tardanza.sin_medir > 0 && (
        <Seccion titulo="Información relevante">
          <p className="text-taupe">
            Tiene {tardanza.sin_medir} día{tardanza.sin_medir === 1 ? "" : "s"} de más de tres horas tarde que no suman
            al umbral: casi siempre significa que ese día tenía otro turno y se comparó contra el equivocado. Revísalo en Horarios.
          </p>
        </Seccion>
      )}

      {/* ── Historial ────────────────────────────────────────────────── */}
      {doc && <HistorialDelDocumento doc={doc} papeles={papeles} personas={personas} />}

      {/* ── Acciones ─────────────────────────────────────────────────── */}
      <div className="sticky bottom-0 -mx-6 -mb-6 border-t border-sand bg-papel px-6 py-4">{acciones}</div>
    </div>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-medium uppercase tracking-[0.08em] text-taupe">{titulo}</h3>
      {children}
    </section>
  );
}

function Medidor({ etiqueta, valor, umbral }: { etiqueta: string; valor: number; umbral: number }) {
  const pct = Math.min(100, Math.round((valor / umbral) * 100));
  return (
    <div className="grid gap-1">
      <span className="flex items-baseline justify-between text-xs text-taupe">
        {etiqueta}
        <span className="tabular-nums text-tinta">{valor} / {umbral}</span>
      </span>
      <span className="h-1.5 overflow-hidden rounded-full bg-sand" aria-hidden>
        <span className={cx("block h-full", valor >= umbral ? "bg-rojo" : "bg-tinta")} style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}

function InformacionDelDocumento({
  doc, papeles, exigeDescargo, editores, onVerPapel, recepcion, descargos,
}: {
  doc: DocDisciplina; papeles: Adjunto[]; exigeDescargo: boolean; editores: ReactNode; onVerPapel: (path: string) => void;
  recepcion: RecepcionCargos | undefined; descargos: DescargoPresentado[];
}) {
  const llegada = estadoDeRecepcionCargos(doc, recepcion);
  const notas = eventosDeObservacion(doc.observacion).filter((e) => e.tipo === "nota");
  const etapa = doc.estado === "borrador" ? etapaDelBorrador(doc, exigeDescargo) : null;
  const papelesIlegibles = doc.estado === "anulado" || doc.estado === "cerrado_sin_entrega";
  // Las fechas y los hechos, cada uno en su renglón. Iban dentro de frases largas, y el plazo —lo único que apura— no se veía.
  const conPlazo = etapa !== null && etapa !== "comunicar" && exigeDescargo && esGradual(doc.nivel);
  const hechos: RenglonDeFicha[] = [
    ...(conPlazo ? [
      { rotulo: "Cargos comunicados", valor: doc.cargos_comunicados_at && selloLima(doc.cargos_comunicados_at) },
      { rotulo: etapa === "esperando" ? "Su plazo de descargo vence" : "Su plazo de descargo venció", valor: doc.descargo_vence_at && selloLima(doc.descargo_vence_at) },
    ] : []),
    ...(conPlazo && etapa === "firmar" ? [{
      rotulo: "Su descargo", valor: ETIQUETA_DESCARGO[doc.descargo_acogido ?? ""] ?? doc.descargo_acogido, nota: doc.descargo_valoracion ?? undefined,
    }] : []),
    ...(doc.estado === "entregado" ? [
      {
        rotulo: "Entregado", valor: doc.entregado_at && selloLima(doc.entregado_at),
        nota: doc.medio_entrega ? (MEDIO_ENTREGA[doc.medio_entrega] ?? doc.medio_entrega) : undefined,
      },
      ...(doc.entrega_testigo_nombre ? [{ rotulo: "Testigo", valor: doc.entrega_testigo_nombre }] : []),
    ] : []),
  ];
  // Un título sin nada debajo se lee como «falta algo», no como «no hay nada».
  const hayAlgo = (etapa !== null && exigeDescargo && esGradual(doc.nivel)) || editores !== null
    || notas.length > 0 || doc.estado === "entregado" || papeles.length > 0 || descargos.length > 0;
  if (!hayAlgo) return null;
  return (
    <Seccion titulo="Información relevante">
      <div className="grid gap-2">
        {hechos.length > 0 && <FichaDatos datos={hechos} />}
        {etapa && exigeDescargo && esGradual(doc.nivel) && etapa !== "firmar" && (
          <p className="text-tinta">
            {etapa === "comunicar"
              ? "Falta comunicarle los cargos. Al comunicarlos le aparecen en su Info en Dynamic —los hechos con sus fechas, la norma que se le imputa y el detalle de la medición— y desde ese momento corren dos días hábiles para su descargo (art. 55.2 del RIT). Hasta entonces no se puede firmar."
              : etapa === "esperando"
                ? "Firmar antes de que venza su plazo de descargo invalidaría la sanción."
                : "Falta dejar por escrito si su descargo se acoge, y hacerlo constar también si no presentó ninguno (art. 19.3 del RIT)."}
          </p>
        )}
        {llegada.tipo !== "no_aplica" && (
          // El plazo corre desde que se comunican, no desde que ella los abre
          // (Felipe, 2026-11-03): «sin abrir» es lo que hay que mirar.
          <p className={cx("text-sm", llegada.tipo === "sin_abrir" ? "text-ambar" : "text-taupe")}>
            {llegada.tipo === "recibido" && `Confirmó en su Info que recibió los cargos el ${selloLima(llegada.recibido_at)}.`}
            {llegada.tipo === "abierto" && `Abrió los cargos en su Info el ${selloLima(llegada.abierto_at)}, pero todavía no confirma que los recibió.`}
            {llegada.tipo === "sin_abrir" && "Todavía no abre los cargos en su Info. Su plazo corre igual desde que se comunicaron: avísale (en «⋯», «Copiar el aviso para ella»)."}
          </p>
        )}
        {descargos.length > 0 && (
          <div className="grid gap-2">
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-taupe">Su descargo, escrito en su Info</p>
            {descargos.map((x) => (
              <blockquote key={x.id} className="border-l-2 border-sand pl-3">
                <p className="whitespace-pre-line text-tinta">{x.texto}</p>
                <p className="text-xs text-taupe">{selloLima(x.presentado_at)}</p>
              </blockquote>
            ))}
          </div>
        )}
        {etapa && etapa !== "comunicar" && exigeDescargo && esGradual(doc.nivel) && doc.cargos_comunicados_at && descargos.length === 0 && (
          <p className="text-xs text-taupe">
            No presentó descargo escrito en su Info. Si lo dio de palabra, levanta el acta (Modelo 3 del Manual) y
            resúmelo al valorar.
          </p>
        )}
        {editores}
        {notas.map((n, i) => (
          <p key={i} className="whitespace-pre-line text-taupe">{n.texto}</p>
        ))}
        {doc.nivel === "imputacion" && doc.estado === "entregado" && (
          doc.resuelto_at ? (
            <p className="text-taupe">
              <strong className="font-medium text-tinta">{doc.resuelto_resultado === "despido" ? "Resuelto con despido" : "Archivado sin sancionar"}</strong>
              {" "}el {selloLima(doc.resuelto_at)} — {doc.resuelto_motivo}
            </p>
          ) : (
            <p className="text-rojo-profundo">
              Procedimiento abierto. Tras evaluar sus descargos, registra la decisión: si no, el sistema seguirá
              pidiéndola durante doce meses.
            </p>
          )
        )}
        {papeles.length > 0 && (
          papelesIlegibles ? (
            <p className="text-xs text-taupe">
              Tiene {papeles.length} papel{papeles.length === 1 ? "" : "es"} archivado{papeles.length === 1 ? "" : "s"}, pero hoy no se
              pueden abrir: la regla de archivos solo abre los de documentos firmados o entregados.
            </p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {papeles.map((a) => (
                <button key={a.id} type="button" onClick={() => onVerPapel(a.storage_path)}
                  className="text-sm font-medium text-tinta underline underline-offset-2 hover:text-taupe">
                  {ETIQUETA_PAPEL[a.tipo] ?? "Ver papel"}
                </button>
              ))}
            </div>
          )
        )}
      </div>
    </Seccion>
  );
}

interface Evento { cuando: string; titulo: string; quien: string | null }

function HistorialDelDocumento({ doc, papeles, personas }: { doc: DocDisciplina; papeles: Adjunto[]; personas: Map<string, PersonaInfo> }) {
  const nombre = (id: string | null) => (id ? personas.get(id)?.nombre ?? null : null);
  const eventos: Evento[] = [{ cuando: doc.creado_at, titulo: "Se generó el borrador", quien: nombre(doc.creado_por) }];
  if (doc.cargos_comunicados_at) eventos.push({ cuando: doc.cargos_comunicados_at, titulo: "Se comunicaron los cargos", quien: null });
  if (doc.firmado_at) eventos.push({ cuando: doc.firmado_at, titulo: `Firmado${doc.correlativo ? ` · ${doc.correlativo}` : ""}`, quien: nombre(doc.firmante_id) });
  // El envío a Info NO es la entrega (0486): queda como un paso propio para que
  // se lea que entre «enviado» y «entregado» pasó el tiempo que ella tardó en abrirlo.
  if (doc.enviado_a_info_at) eventos.push({ cuando: doc.enviado_a_info_at, titulo: "Enviado a su Info", quien: nombre(doc.enviado_a_info_por) });
  if (doc.entregado_at) eventos.push({
    cuando: doc.entregado_at,
    titulo: `Entregado${doc.medio_entrega ? ` ${MEDIO_ENTREGA[doc.medio_entrega] ?? doc.medio_entrega}` : ""}`,
    quien: nombre(doc.entregado_por),
  });
  if (doc.resuelto_at) eventos.push({
    cuando: doc.resuelto_at,
    titulo: doc.resuelto_resultado === "despido" ? "Se resolvió con despido" : "Se archivó sin sancionar",
    quien: nombre(doc.resuelto_por),
  });
  for (const a of papeles) eventos.push({ cuando: a.subido_at, titulo: `Se archivó ${ETIQUETA_PAPEL[a.tipo]?.replace("Ver ", "el ") ?? "un papel"}`, quien: null });
  for (const e of eventosDeObservacion(doc.observacion)) {
    if (e.tipo === "nota" || !e.fecha) continue;
    const titulo = e.tipo === "anulado" ? `Anulado: ${e.texto}`
      : e.tipo === "reabierto" ? `Vuelto a borrador: ${e.texto}`
      : e.tipo === "recomunicado" ? `Plazo de descargo reabierto: ${e.texto}`
      : `Cerrado sin entrega: ${e.texto}`;
    eventos.push({ cuando: rangoDelDiaLima(e.fecha).inicio, titulo, quien: null });
  }
  eventos.sort((a, b) => Date.parse(b.cuando) - Date.parse(a.cuando));

  return (
    <Seccion titulo="Historial del caso">
      <ol className="grid gap-3 border-l border-sand pl-4">
        {eventos.map((e, i) => (
          <li key={i} className="relative">
            <span className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-taupe" aria-hidden />
            <span className="block text-tinta">{e.titulo}</span>
            <span className="block text-xs text-taupe">
              {selloLima(e.cuando)}{e.quien ? ` · ${e.quien}` : ""}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-taupe">
        Quién anuló, volvió a borrador o cerró sin entrega todavía no se guarda: solo la fecha y el motivo.
      </p>
    </Seccion>
  );
}
