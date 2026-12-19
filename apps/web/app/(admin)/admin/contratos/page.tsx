"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { useRolActual } from "@/lib/admin/use-rol";
import { useTituloDocumento } from "@/lib/admin/use-titulo-documento";
import { nombreDelPdfDeContrato } from "@/lib/admin/contrato-nombre-pdf";
import { Cargando } from "@/components/cargando";
import { AreaTexto } from "@/components/ui/area-texto";
import { AyudaPantalla } from "@/components/ui/ayuda-pantalla";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Boton } from "@/components/ui/boton";
import { CabeceraPagina } from "@/components/ui/cabecera-pagina";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { ParaAtender } from "@/components/ui/para-atender";
import { Pestanas } from "@/components/ui/pestanas";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { bandaDe, ORDEN_BANDAS, pideAtencion, racimoDeVencimientos, TEXTO_BANDA, type Banda } from "@/lib/admin/contratos-bandas";
import { sobretituloDeHoy } from "@/lib/admin/sobretitulo";
import { interruptoresVidrio } from "@/lib/vidrio";
import { Campo, CampoCasilla, CampoSelect } from "@/components/ui/campo";
import { Modal } from "@/components/ui/modal";
import { BotonIcono } from "@/components/ui/boton-icono";
import { Insignia } from "@/components/ui/insignia";
import { sinTildes } from "@/lib/admin/sin-tildes";
import { SelectorPersona, type OpcionPersona } from "./selector-persona";
import { Menu, MenuItem } from "@/components/ui/menu";
import { ChevronDown, ChevronUp, Eye, EyeOff } from "lucide-react";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { vigentesAl } from "@/lib/admin/parametro-vigente";
import { subirArchivoConProgreso } from "@/lib/subir-archivo";
import { abrirArchivoFirmado } from "@/lib/abrir-archivo-firmado";
import { useToast } from "@/components/toast";
import { PanelPrueba } from "@/components/pruebas/panel-prueba";
import { ContratosHonorarios, useLocacionesTablero } from "@/components/contratos/honorarios";
import { usePasesAPlanilla } from "@/components/contratos/pasar-a-planilla";
import { contratoDelPase, paseAbierto, paseParaContrato, personasConPaseEnMarcha, tipoDeContratoConPase, type FilaPase } from "@/lib/admin/pase-a-planilla";
import { porAtenderRenovaciones, RenovacionesDO, useRenovaciones } from "@/components/contratos/renovaciones-do";
import { PlazoEnMeses } from "@/components/contratos/plazo-en-meses";
import {
  cartaNoRenovacion,
  fechasDeRenovacion,
  finDePlazo,
  plazoDe,
  PLAZO_BASE_MESES,
  tocaPreparar,
  type FilaRenovacion,
} from "@/lib/admin/renovaciones";
import { AVISO_FICHA_37, ETIQUETA_CASILLA_JORNADA_37, avisoRenovacionA37 } from "@/lib/admin/jornada-37-avisos";
import { cuantasParaAtender } from "@/lib/admin/locaciones";
import { etiquetaDePrueba, nombreDe as nombreDePrueba, puedeHacerContrato, textoDelDia, type FilaPrueba } from "@/lib/admin/pruebas";
import { hoyLima, maximoSemanalPracticante, puedeEstamparFirmaDeEmpresa, puedeGestionarContratos, sumarDias } from "@cayla-dynamic/shared";
import {
  construirContrato,
  formatearFecha,
  ACTIVOS_PRINCIPALES_POR_SEDE,
  DISTRIBUCIONES_JORNADA_37,
  FUNCIONES_PLACEHOLDER,
  HORAS_SEMANALES_JORNADA_37,
  MARCADOR_FIRMA_EMPRESA,
  MARCADOR_FIRMA_PERSONA,
  fechaDeRegimen37PorDefecto,
  movilidadEnResumen,
  problemaConLaRemuneracion37,
  tipoQueCorresponde,
  type DatosContrato,
  type DistribucionJornada37,
} from "@/lib/admin/contrato-texto";
import { RANGOS } from "@/lib/rangos";
import { sueldosDelContrato, type PasoEscala, type TramoSueldo } from "@/lib/admin/sueldo-contrato";
import { esAtencionClienta, FUNCIONES_ATENCION } from "@/lib/admin/contrato-atencion";

// Generador de contratos: se elige a la persona, el sistema jala lo que ya
// sabe de ella (DNI, sueldo vigente, horario, sede) y arma el contrato
// completo — listo para imprimir y firmar en físico.
//
// Es la pieza que docs/estado.md ya listaba como pendiente: "Generador de
// contratos — los tres conceptos [movilidad, educación, bono] tienen que
// estar en el contrato de trabajo | nada, pero no existe la pieza."
//
// El texto se persiste en `contratos_generados.documento_html` en el momento
// de generarse (borrador, sin firma) — antes de que exista el escaneo, no
// después — para que quede constancia de qué se imprimió aunque pasen días
// hasta que se firme. Ver migración 0272 y apps/web/lib/admin/contrato-texto.ts.
//
// LA JORNADA SIEMPRE ES DE 48 HORAS, NUNCA UN NÚMERO CALCULADO DEL HORARIO.
// Decisión de Felipe (2026-08-19): el horario real (hoy 45h en varias sedes)
// es una disposición voluntaria y ajustable de la empresa, no un tope legal —
// el contrato declara el máximo que la ley permite y que CAYLA se reserva el
// derecho de usar, igual que ya mide el sobretiempo `fn_planilla_calcular`
// (contra 48h fijas, nunca contra el horario nominal de cada quien). Por eso
// esta pantalla no lee `horarios_asignados` ni compara contra
// `horas_semana_objetivo`: esa comparación no alimentaba nada del contrato y
// Felipe la encontró más ruidosa que útil.

// Quién firma por CAYLA NO se escribe acá. Vive en `configuracion.firmante_empresa`
// (0147), validado por trigger: tiene que ser una persona activa con rol admin o
// lider_do. Antes estaban el nombre y el DNI de Felipe escritos a mano en este
// archivo — exactamente el tipo de dato que este repositorio prohíbe hardcodear:
// el día que firme otra persona, el contrato saldría con el nombre equivocado y
// nadie se enteraría hasta verlo impreso.
const FIRMANTE_POR_DEFECTO = { nombre: "", dni: "", cargo: "Gerencia General" };

const MAX_BYTES = 50 * 1024 * 1024;

// "2026-07-28" + 1 → "2026-07-29" (aritmética en UTC: sin sorpresas de zona)
// "Proyecto ERP\n" → "Proyecto ERP"; "a\n\n  b" → "a b". Para lo que se imprime
// dentro de una frase: ahí un salto de línea no significa nada y solo estorba.
function unaLinea(texto: string): string {
  return texto.replace(/\s+/g, " ").trim();
}

/**
 * El mismo tope que ya calcula `fn_contratos_tablero` (0336) para una
 * practicante: `fecha_ingreso + 12 meses` exactos — NO "el día antes del
 * aniversario" (esa cuenta es `finDePlazo`, para el plazo de un contrato, otra
 * pregunta). Se repite acá, con la misma fórmula, para que el aviso que ve
 * quien está eligiendo la fecha de fin diga lo mismo que el tablero va a decir
 * después: medido desde el ingreso real, no desde el inicio de ESTE convenio
 * (0336 decidió con Felipe no sumar convenios anteriores: la practicante es
 * continua desde que ingresó, no entra y sale del estatus).
 */
function topeConvenioDoceMeses(fechaIngresoIso: string): string {
  const [y, m, d] = fechaIngresoIso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + 12, d)).toISOString().slice(0, 10);
}

// ── ¿Se pisan dos periodos? ─────────────────────────────────────────────────
// Un documento sin fecha de fin —el indefinido— no termina nunca, así que se
// compara contra un tope imposible. Las fechas ISO se ordenan igual como texto
// que como fecha, así que basta comparar cadenas.
//
// ESTA REGLA VIVE DOS VECES, y a propósito: acá para AVISAR antes de que
// alguien llene ocho campos, y dentro de `fn_contrato_registrar` /
// `fn_contrato_editar` (migración 0388), que son las que de verdad mandan —
// esta pantalla no es la única puerta a esa función. Si cambia una, cambia la
// otra: el mismo trato que `jornada-esperada.ts` tiene con
// `fn_recalcular_jornada`.
const SIN_FIN = "9999-12-31";
function seSolapan(aIni: string, aFin: string | null, bIni: string, bFin: string | null): boolean {
  return aIni <= (bFin ?? SIN_FIN) && bIni <= (aFin ?? SIN_FIN);
}

/**
 * Lo que se tecleó en el formulario, tal cual, para poder volver a abrirlo.
 *
 * `documento_html` guarda el RESULTADO —el papel que se imprime—, no las
 * respuestas que lo produjeron: la causa objetiva, las funciones, los cinco
 * datos del centro de formación, el Anexo I. Sin esta foto, «editar»
 * obligaría a reescribir veinte campos para corregir una fecha, y nadie
 * corrige una fecha a ese precio: volvería a generar otro documento, que es
 * justo el duplicado que esta migración viene a impedir.
 *
 * Nace con la 0388, así que un borrador anterior la tiene en null — la
 * pantalla lo dice al abrirlo en vez de fingir que los textos son los suyos.
 */
// `type` y no `interface` a propósito: solo un alias de tipo recibe la firma
// de índice implícita que `Json` exige, y sin ella esto no se puede mandar
// como parámetro jsonb a la función.
type DatosFormulario = {
  cargo: string;
  ciudad: string;
  causa: string;
  funciones: string;
  activosLibre: string;
  sinActivosAdicionales: boolean;
  adendum: string;
  modalidadManual: string;
  // Solo preprofesional (auditoría 2026-09-14, hallazgo #1): cuántas horas
  // semanales se pactaron, cuando son MENOS que el tope de 30h de su
  // modalidad. "" = a la jornada completa de su modalidad (30h) — el mismo
  // comportamiento que tenía el sistema antes de que este campo existiera.
  horasSemanalesConvenio: string;
  /** Rango con que se contrata, si no es el de la ficha. "" = el de la ficha. No cambia la ficha ni la planilla. */
  rango: string;
  // La variante «jornada de 37 horas». Un borrador de antes de estos cuatro campos no los trae (se leen con `??`).
  // `jornada37Remuneracion` es el monto que se imprime: no sale de la escala salarial ni de la ficha, sale de acá.
  // `jornada37RigeDesde` "" = el valor de partida (`fechaDeRegimen37PorDefecto`).
  jornada37Activa: boolean;
  jornada37Distribucion: string;
  jornada37Remuneracion: string;
  jornada37RigeDesde: string;
  planCapacitacion: string;
  centroFormacionNombre: string;
  centroFormacionRuc: string;
  centroFormacionDomicilio: string;
  centroFormacionRepresentanteNombre: string;
  centroFormacionRepresentanteCargo: string;
  carreraEspecialidad: string;
  cicloAcademico: string;
  gradoTituloTexto: string;
  areaProyecto: string;
  objetivoFormativoGeneral: string;
  supervisorAsignado: string;
};

interface Persona {
  id: string;
  nombres: string;
  apellidos: string;
  documento: string | null;
  cargo: string | null;
  sede_base_id: string | null;
  // Dónde trabaja de verdad. La movilidad se paga por acá y no por la sede
  // base (0166), así que el contrato tiene que decir la misma tarifa que la
  // boleta: si no, el papel promete un monto y la planilla paga otro.
  sede_fisica_id: string | null;
  email: string | null;
  fecha_ingreso: string;
  fecha_fin_contrato: string | null;
  cobra_movilidad: boolean;
  // Las dos exclusiones que la planilla sí respeta y el contrato no miraba.
  personal_direccion: boolean;
  sueldo_fijo: boolean;
  // Decide qué documento le corresponde (0333): planilla/prueba generan un
  // contrato de trabajo, practicante genera un convenio de modalidad
  // formativa. `en_planilla` es la columna generada — no se recalcula acá.
  en_planilla: boolean;
  tipo_vinculo: string;
  // Solo tiene sentido con tipo_vinculo='practicante' (0324): decide 30h/48h.
  practicante_modalidad: string | null;
}
interface Sede {
  id: string;
  nombre: string;
  codigo: string;
  ciudad: string | null;
}
interface DatoPersonal {
  persona_id: string;
  nombre_dni: string | null;
  direccion: string | null;
  genero: string | null;
}
interface Salario extends TramoSueldo {
  persona_id: string;
}
interface Parametro {
  clave: string;
  valor: number;
  sede_codigo: string | null;
  vigente_desde: string;
  vigente_hasta: string | null;
}
interface ContratoFila {
  id: string;
  persona_id: string;
  persona: string;
  tipo: string;
  cargo: string;
  sede: string | null;
  remuneracion_mensual: number;
  fecha_inicio: string;
  // NULL cuando tipo="indefinido" (0347): ese documento no tiene fecha de término.
  fecha_fin: string | null;
  horas_semanales: number | null;
  generado_at: string;
  storage_path: string | null;
  fecha_firma: string | null;
  generado_por: string | null;
  copia_entregada_at: string | null;
  comunicado_mtpe_at: string | null;
  anulado_at: string | null;
  anulado_motivo: string | null;
  // Un borrador se puede corregir en su sitio (0388). Que se corrigió, y quién,
  // no se deduce: se anota, como todo lo que toca un documento que se firma.
  editado_at: string | null;
  editado_por: string | null;
  vigente: boolean;
  // Confirmación digital del colaborador (0402) — distinta de `fecha_firma`,
  // que sigue siendo el escaneado físico. Null = todavía no confirmó.
  firma_persona_confirmada_at: string | null;
}

interface FilaTablero {
  persona_id: string;
  persona: string;
  sede: string | null;
  fecha_fin_contrato: string | null;
  dias_restantes: number | null;
  contrato_id: string | null;
  tipo: string | null;
  fecha_firma: string | null;
  copia_entregada_at: string | null;
  comunicado_mtpe_at: string | null;
  copia_vence: string | null;
  mtpe_vence: string | null;
  dias_marcados_despues: number;
  estado: string;
  /** DO decidió «no renovar» esa fecha de fin; lo pone la pantalla, no el tablero. */
  no_continua?: boolean;
}

/** Cómo se dice cada tipo en pantalla. En la base son «nuevo»/«renovacion». */
const TIPO_CONTRATO: Record<string, string> = {
  nuevo: "Nuevo ingreso",
  renovacion: "Renovación",
  adendum: "Adendum",
  convenio_practicas: "Convenio de prácticas",
  indefinido: "Indefinido",
};

/** El orden en que se ofrecen las tarjetas del paso 1 — el mismo que ya
 * traía el `<select>` de "Tipo" antes del rediseño, con "Renovación" primero
 * porque es el caso más frecuente (es también el valor inicial de `tipo`). */
const ORDEN_TIPOS = ["renovacion", "nuevo", "indefinido", "convenio_practicas", "adendum"] as const;

/** Los contratos de TRABAJO: los que, firmados, sacan a alguien de «Prueba» y la pasan a «Planilla». Un convenio de prácticas o una adenda no. */
const TIPOS_QUE_PASAN_A_PLANILLA: ReadonlySet<string> = new Set(["nuevo", "renovacion", "indefinido"]);

/** Una frase que explica cada tarjeta de tipo, para elegir sin adivinar. */
const DESCRIPCION_TIPO: Record<string, string> = {
  renovacion: "Renueva las condiciones de una relación que ya vence.",
  nuevo: "El primer contrato de trabajo para esta persona.",
  indefinido: "A plazo indeterminado, sin fecha de fin ni causa objetiva.",
  convenio_practicas: "Formaliza la etapa formativa de una practicante.",
  adendum: "Modifica una cláusula puntual de un contrato ya firmado.",
};

/**
 * Qué significa cada estado, y cuál merece el rojo.
 *
 * `grave` NO quiere decir «hay algo que hacer» — en esta pantalla eso lo dicen
 * todas las filas. Quiere decir que el plazo YA SE PASÓ y cada día que corre
 * cuesta. Al principio, con veinte personas sin contrato todavía, marcar eso
 * como grave pintaba la pantalla entera de rojo, y una pantalla toda roja no
 * avisa de nada: el `rojo` de esta paleta es el acento sagrado, con un máximo
 * de usos por vista.
 */
/**
 * El nombre CORTO de cada estado, para la insignia de la tabla.
 *
 * `ESTADO_TABLERO` guarda frases que explican («marcó después del vencimiento —
 * riesgo art. 77»); eso sirve para una lista con espacio, pero dentro de una
 * insignia de una columna estrecha se desborda y tapa lo de al lado — pasó al
 * probarlo. La frase completa sigue viviendo en el visor, que es donde hay
 * sitio para leerla.
 */
const ETIQUETA_CORTA: Record<string, string> = {
  desnaturalizado: "Riesgo art. 77",
  vencido: "Vencido",
  sin_contrato: "Sin registrar",
  sin_firmar: "Sin firmar",
  sin_vencimiento: "Sin vencimiento",
  por_vencer: "Vence pronto",
  tramite_pendiente: "Falta la copia",
  ok: "Vigente",
};

/**
 * «06 mar 2026». La fecha corta de la línea de tiempo.
 *
 * `formatearFecha` da «6 de marzo de 2026», que en la columna estrecha de los
 * hitos ocupa tres renglones y rompe la lectura vertical de las fechas — se vio
 * al probarlo. Acá lo que importa es alinear seis fechas para leerlas de un
 * vistazo, no la prosa.
 */
const MES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
function fechaCorta(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d} ${MES_CORTO[Number(m) - 1]} ${y}`;
}

/** «en 9 días» · «hace 6 días» · «—». Lo que se lee en la columna Vence. */
function venceTexto(f: FilaTablero): { texto: string; alerta: boolean } {
  if (f.fecha_fin_contrato === null) return { texto: "—", alerta: false };
  if (f.dias_restantes === null) return { texto: formatearFecha(f.fecha_fin_contrato), alerta: false };
  if (f.dias_restantes < 0) {
    const d = Math.abs(f.dias_restantes);
    return { texto: d === 1 ? "hace 1 día" : `hace ${d} días`, alerta: true };
  }
  if (f.dias_restantes === 0) return { texto: "hoy", alerta: true };
  return { texto: f.dias_restantes === 1 ? "en 1 día" : `en ${f.dias_restantes} días`, alerta: false };
}

/**
 * Qué decir de quien NO tiene contrato en este sistema.
 *
 * `fn_contratos_tablero` responde «no hay fila acá», y eso NO es lo mismo que
 * «esta persona no tiene contrato»: el generador se estrenó en agosto de 2026 y
 * todo el equipo venía firmando en papel desde antes. Escribir «sin contrato»
 * al lado de veinte nombres es afirmar algo falso sobre gente real — y encima
 * en la pantalla que se abre para decidir a quién hay que renovarle.
 *
 * Se distingue con `fecha_fin_contrato`, que la persona ya trae puesta: si hay
 * fecha de vencimiento, el contrato existe y está firmado en un archivador; lo
 * que falta es traerlo acá. Si no hay ni fecha ni fila, ahí sí no se sabe de
 * ningún contrato, y eso es lo que hay que decir.
 */
function estadoSinContrato(f: FilaTablero, pasaAPlanilla = false): { texto: string; grave: boolean } {
  // Quien todavía cobra por honorarios y tiene su pase programado (0639): la fecha de término que trae es de
  // su locación, no de un contrato de trabajo en papel.
  if (pasaAPlanilla) return { texto: "pasa a planilla: falta su contrato de trabajo", grave: false };
  if (f.fecha_fin_contrato === null) return { texto: "sin contrato registrado", grave: false };
  return { texto: "en papel, sin registrar acá", grave: false };
}

const ESTADO_TABLERO: Record<string, { texto: string; grave: boolean }> = {
  desnaturalizado: { texto: "marcó después del vencimiento — riesgo art. 77", grave: true },
  vencido: { texto: "contrato vencido", grave: true },
  sin_contrato: { texto: "sin contrato registrado", grave: false },
  sin_firmar: { texto: "pendiente de firma", grave: false },
  sin_vencimiento: { texto: "sin fecha de vencimiento", grave: false },
  por_vencer: { texto: "vence pronto", grave: false },
  tramite_pendiente: { texto: "falta entregar copia", grave: false },
  ok: { texto: "al día", grave: false },
};

// Explica el número de "Riesgo de continuidad" sin repetir la jerga legal en
// la tarjeta misma — la tarjeta solo tiene sitio para una palabra.
const EXPLICACION_ART_77 =
  "Si alguien sigue marcando asistencia después de vencido su contrato, el artículo 77 del D. Leg. 728 " +
  "convierte su vínculo en indefinido por ley, sin que nadie lo decida.";

/** Color de la insignia de estado en la tabla compacta, con el mismo criterio
 * de uso del color que pide CLAUDE.md: rojo solo para lo que ya cuesta plata
 * (vencido / riesgo art. 77), ámbar para trámite a medias, verde para lo que
 * está bien, y el resto en tonos neutros — nunca "todo en rojo". */
function variantePorEstado(estado: string): "neutral" | "alerta" | "advertencia" | "positivo" | "informativo" {
  if (estado === "desnaturalizado" || estado === "vencido") return "alerta";
  if (estado === "tramite_pendiente" || estado === "por_vencer") return "advertencia";
  if (estado === "sin_contrato") return "informativo";
  if (estado === "sin_firmar") return "neutral";
  return "positivo"; // ok, sin_vencimiento
}

/**
 * El punto de partida de los campos editables para una persona.
 *
 * Vive acá, y devuelve el objeto entero, porque hay DOS caminos que necesitan
 * la misma respuesta: elegir a alguien en el desplegable, y abrir para editar
 * un borrador anterior a la 0388 —que no guardó lo que se tecleó— y por tanto
 * tiene que empezar de cero. Escritos por separado, el día que se agregue un
 * campo nuevo uno de los dos se queda sin reponerlo, y el formulario arrastra
 * al documento siguiente lo que quedó del anterior.
 */
type ClavePrincipal = "renovar" | "subir" | "copia";

/** Qué botón visible lleva la fila según su estado (nada si no hay nada que hacer hoy). Pura: no toca estado. */
function principalDe(estado: string): { clave: ClavePrincipal; texto: string } | null {
  switch (estado) {
    case "desnaturalizado":
    case "vencido":
      return { clave: "renovar", texto: "Regularizar" };
    case "por_vencer":
      return { clave: "renovar", texto: "Renovar" };
    case "sin_firmar":
      return { clave: "subir", texto: "Subir firmado" };
    case "tramite_pendiente":
      return { clave: "copia", texto: "Copia entregada" };
    default:
      return null;
  }
}

/** Una fila de la lista por urgencia: quién, qué documento y vigencia, cuánto falta, su estado y su acción. */
function FilaContrato({ v }: {
  v: { persona: string; documento: string; vigencia: string; sede: string | null; estadoLabel: string; estadoVariante: "neutral" | "alerta" | "advertencia" | "positivo" | "informativo";
       vence: string; venceAlerta: boolean; titulo: string; onClickRow: () => void; acciones: React.ReactNode };
}) {
  const detalle = [v.documento !== "—" ? v.documento : null, v.vigencia !== "—" ? v.vigencia : null, v.sede].filter(Boolean).join(" · ");
  return (
    <li
      onClick={v.onClickRow}
      title={v.titulo}
      className="flex cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-3 transition-colors duration-150 hover:bg-crema/60"
    >
      {/* En celular el nombre y el detalle se parten en vez de cortarse: ahí no hay `title` que mostrar al pasar el
          mouse, y lo que se perdía era el final de la vigencia, justo la fecha que se viene a mirar. Y las acciones
          también se parten: la tarjeta es `overflow-hidden`, así que una que no cupiera quedaría sin forma de pulsarse. */}
      <div className="min-w-0">
        <p className="font-medium text-tinta sm:truncate">{v.persona}</p>
        <p className="text-xs text-taupe sm:truncate">{detalle}</p>
      </div>
      <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">
        {v.vence !== "—" && (
          <span className={v.venceAlerta ? "text-xs font-medium text-rojo-profundo" : "text-xs text-taupe"}>{v.vence}</span>
        )}
        <Insignia variante={v.estadoVariante} tamano="sm">{v.estadoLabel}</Insignia>
        <span onClick={(e) => e.stopPropagation()}>{v.acciones}</span>
      </div>
    </li>
  );
}

function camposIniciales(p: Persona, sedeNombre: string, sedeCiudad: string | null): DatosFormulario {
  return {
    cargo: p.cargo ?? "",
    // Prellenada de verdad, no solo como placeholder (pedido de Felipe,
    // 2026-09-07): Central no tiene ciudad propia y se queda vacía a
    // propósito — su gente puede estar en cualquiera, así que se elige a mano.
    ciudad: sedeCiudad ?? "",
    causa:
      `La causa objetiva determinante de la contratación es la siguiente: LA EMPRESA opera la sede ` +
      `${sedeNombre}, que ha experimentado un crecimiento sostenido de su actividad y de atención al ` +
      `público. El volumen actual de operaciones no puede ser absorbido en su totalidad por el personal ` +
      `permanente ya registrado en planillas de LA EMPRESA. En consecuencia, la contratación bajo ` +
      `modalidad temporal resulta necesaria y proporcional a la naturaleza de esta etapa de expansión y ` +
      `consolidación operativa, en los términos del artículo 57 del TUO del Decreto Legislativo N.° 728. ` +
      `[REVISAR antes de imprimir — en especial si la sede es Central, que no es tienda y puede necesitar ` +
      `otra causa objetiva.]`,
    funciones: esAtencionClienta(p.cargo ?? "") ? FUNCIONES_ATENCION : FUNCIONES_PLACEHOLDER,
    activosLibre: "",
    sinActivosAdicionales: false,
    adendum: "",
    modalidadManual: "",
    horasSemanalesConvenio: "",
    rango: "",
    jornada37Activa: false,
    jornada37Distribucion: "",
    jornada37Remuneracion: "",
    jornada37RigeDesde: "",
    planCapacitacion: "",
    centroFormacionNombre: "",
    centroFormacionRuc: "",
    centroFormacionDomicilio: "",
    centroFormacionRepresentanteNombre: "",
    centroFormacionRepresentanteCargo: "",
    carreraEspecialidad: "",
    cicloAcademico: "",
    gradoTituloTexto: "",
    areaProyecto: "",
    objetivoFormativoGeneral: "",
    supervisorAsignado: "",
  };
}

export default function ContratosPage() {
  const router = useRouter();
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const rol = useRolActual();
  const puede = puedeGestionarContratos(rol);

  const [cargando, setCargando] = useState(true);
  // Todas las fichas activas; `personas` (más abajo) son las que tienen un documento que generar aquí.
  const [personasDeAlta, setPersonasDeAlta] = useState<Persona[]>([]);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [datosPersonales, setDatosPersonales] = useState<DatoPersonal[]>([]);
  const [salarios, setSalarios] = useState<Salario[]>([]);
  // La escala con fecha (0635). `null` = no se pudo leer: sin ella no se genera,
  // porque el monto propuesto podría ser el del año anterior.
  const [escala, setEscala] = useState<PasoEscala[] | null>(null);
  const [movilidadTarifas, setMovilidadTarifas] = useState<Parametro[]>([]);
  const [bonoOnomastico, setBonoOnomastico] = useState<number | null>(null);
  // Piso de la subvención de un convenio de prácticas (Ley 28518, art. 45).
  const [rmvVigente, setRmvVigente] = useState<number | null>(null);
  const [ritVersion, setRitVersion] = useState<string | null>(null);
  const [ritFecha, setRitFecha] = useState<string | null>(null);
  const [firmante, setFirmante] = useState(FIRMANTE_POR_DEFECTO);
  // La firma escaneada de QUIEN FIRMA POR CAYLA (`fn_firma_empresa`, 0398), no
  // la de quien tenga la sesión abierta. Es la misma fila que da el nombre
  // impreso (`firmante_empresa`, 0147), así que el nombre y la rúbrica no
  // pueden contradecirse aunque el contrato lo abra DO o la Gerencia: nunca sale
  // la firma de una persona bajo el nombre de otra. Antes se estampaba solo si
  // quien miraba ERA el firmante, y para el resto salía la raya en blanco.
  const [firmaUrl, setFirmaUrl] = useState<string | null>(null);
  const [contratos, setContratos] = useState<ContratoFila[]>([]);
  // `fn_contratos_listar` no filtra por `estado`: el historial de quien ya
  // cesó se queda en `contratos_generados` a propósito (no se borra), pero el
  // Archivo es una pantalla operativa — nada que hacer con el contrato de
  // alguien que ya no está. `personasActivasIds` es la ficha SIN el filtro de
  // `en_planilla`/practicante que sí aplica `personas` (línea ~687), porque
  // un RxH activo sin ese filtro igual merece verse aquí si tiene contrato.
  const [personasActivasIds, setPersonasActivasIds] = useState<Set<string>>(new Set());
  // El tablero parte de las PERSONAS, no de los contratos: el historial arranca
  // de `contratos_generados`, así que quien no tiene ninguno es invisible ahí —
  // y con veinte venciendo el mismo día, «¿a quién le falta?» es la pregunta
  // que hay que poder hacer. Ver migración 0287.
  const [tableroBase, setTablero] = useState<FilaTablero[]>([]);
  // ¿Falló la lectura del tablero o del historial? Distinto de «no hay nada»: sin esto, un error se veía como una
  // lista vacía y contadores en cero —y con ellos desaparecía el aviso del art. 77, justo lo que NO puede callarse—.
  // El Dashboard ya hacía lo mismo con `contratosNoRespondio`.
  const [falloTablero, setFalloTablero] = useState(false);
  const [falloHistorial, setFalloHistorial] = useState(false);
  // Quien cobra por honorarios no entra al tablero de arriba (0491): firma una locación de servicios, no un
  // contrato de trabajo. Su tablero es otro (0610) y vive en su propia pestaña; se lee aquí para el número rojo.
  const honorarios = useLocacionesTablero(supabase);
  // Los pases de honorarios a planilla (0639).
  const pases = usePasesAPlanilla(supabase);
  // Quién tiene un documento que generar aquí: planilla y preselección (`en_planilla`), practicantes (su convenio,
  // 0333) y quien todavía cobra por honorarios pero ya tiene su pase a planilla programado: su contrato de trabajo
  // se genera y se firma antes de que el pase se aplique. Mismo criterio que `fn_contratos_tablero`.
  const conPaseAbierto = useMemo(
    () => new Set(pases.filas.filter(paseAbierto).map((p) => p.persona_id)),
    [pases.filas],
  );
  const personas = useMemo(
    () => personasDeAlta.filter((p) => p.en_planilla || p.tipo_vinculo === "practicante" || conPaseAbierto.has(p.id)),
    [personasDeAlta, conPaseAbierto],
  );
  /** Con el pase programado ya se le trata como de planilla: su contrato lleva el sueldo y el rango de planilla. */
  const esOSeraDePlanilla = (p: Persona) => p.en_planilla || conPaseAbierto.has(p.id);
  /** Los contratos que valen de una persona (sin los anulados). */
  const contratosVivosDe = (personaId: string) => contratos.filter((c) => c.persona_id === personaId && c.anulado_at === null);
  /** El pase que decide cómo nace el contrato que le falta: «nuevo», desde el día del pase. `null` si no aplica. */
  const paseQueDecide = (personaId: string) => paseParaContrato(pases.filas, personaId, contratosVivosDe(personaId));
  // Renovaciones que se preparan solas (0633): lo que vence en 60 días, y por qué alguna no se pudo armar.
  const renovaciones = useRenovaciones(supabase, puede);
  const [decidiendo, setDecidiendo] = useState(false);
  // El tablero con la marca «no continúa»: así todo lo que pregunta `bandaDe` responde igual.
  // La fecha es la de la FICHA, que es contra la que se guarda la decisión: a una practicante el tablero le
  // puede mostrar el tope de 12 meses en su lugar.
  const tablero = useMemo(() => {
    const fin = new Map(personas.map((p) => [p.id, p.fecha_fin_contrato]));
    return tableroBase.map((f) => ({ ...f, no_continua: renovaciones.noContinuan.has(`${f.persona_id}|${fin.get(f.persona_id)}`) }));
  }, [tableroBase, personas, renovaciones.noContinuan]);
  const [sinTexto, setSinTexto] = useState<Record<string, string>>({});
  const preparando = useRef(false);

  const [personaId, setPersonaId] = useState("");
  // Las pruebas de tres días abiertas (0536). Quien está de prueba NO se contrata todavía:
  // su «documento» es la prueba (DNI de ambos lados y el plazo), y el contrato llega cuando
  // completa sus días. Se pide con `fn_pruebas_abiertas`; si falla, queda vacío y todo se ve como antes.
  const [pruebas, setPruebas] = useState<FilaPrueba[]>([]);
  // «Pasarla a Planilla» al registrar el contrato firmado de alguien que está de prueba.
  const [pasarAPlanilla, setPasarAPlanilla] = useState(false);
  const [tipo, setTipo] = useState<"nuevo" | "renovacion" | "adendum" | "convenio_practicas" | "indefinido">(
    "renovacion",
  );
  // El paso del generador (rediseño, Fase 2). Guarda el ID del paso, no un
  // índice: los pasos cambian de forma según el tipo de documento (ver
  // `pasosGenerador` más abajo), así que un índice numérico apuntaría a un
  // paso distinto apenas cambia el tipo. Si el id guardado no existe en la
  // lista vigente, el render cae al primero — no hace falta un efecto que lo
  // corrija.
  const [paso, setPaso] = useState("persona");
  const [cargoEditado, setCargoEditado] = useState("");
  const [rangoEditado, setRangoEditado] = useState("");
  // La variante «jornada de 37 horas» (solo contrato de trabajo). La distribución y el monto NACEN VACÍOS a
  // propósito y bloquean «Generar borrador» con su mensaje: un contrato no puede salir con 6 días o con un
  // sueldo que nadie eligió. La fecha desde la que rige sí nace con valor (ver `rige37`).
  const [jornada37Activa, setJornada37Activa] = useState(false);
  const [distribucion37Editada, setDistribucion37Editada] = useState<DistribucionJornada37 | "">("");
  const [remuneracion37Editada, setRemuneracion37Editada] = useState("");
  const [rige37Editada, setRige37Editada] = useState("");
  const [causaEditada, setCausaEditada] = useState("");
  const [funcionesEditadas, setFuncionesEditadas] = useState("");
  // Solo para tipo === "convenio_practicas" (0333). Desde la 0348 el
  // preprofesional es TRIPARTITO (CAYLA + centro de formación + practicante,
  // art. 12 y ss. Ley 28518) — estos cuatro son del centro, que solo
  // corresponde a esa modalidad.
  const [planCapacitacionEditado, setPlanCapacitacionEditado] = useState("");
  const [centroFormacionNombreEditado, setCentroFormacionNombreEditado] = useState("");
  const [centroFormacionRucEditado, setCentroFormacionRucEditado] = useState("");
  const [centroFormacionDomicilioEditado, setCentroFormacionDomicilioEditado] = useState("");
  const [centroFormacionRepresentanteNombreEditado, setCentroFormacionRepresentanteNombreEditado] = useState("");
  const [centroFormacionRepresentanteCargoEditado, setCentroFormacionRepresentanteCargoEditado] = useState("");
  const [carreraEspecialidadEditada, setCarreraEspecialidadEditada] = useState("");
  const [cicloAcademicoEditado, setCicloAcademicoEditado] = useState("");
  // Solo profesional (0348): "Bachiller en X — Universidad Y, egresado el Z".
  const [gradoTituloTextoEditado, setGradoTituloTextoEditado] = useState("");
  // Convenio elegido A MANO para alguien cuya ficha no dice tipo_vinculo=
  // 'practicante' (0348 — antes solo se podía generar cambiando la ficha
  // primero en Equipo). Sin esto, `persona.practicante_modalidad` sale
  // siempre null para esa persona y no hay de dónde sacar 30h/48h.
  const [modalidadManualEditada, setModalidadManualEditada] = useState<"preprofesional" | "profesional" | "">("");
  // Solo preprofesional (auditoría 2026-09-14, hallazgo #1): cuántas horas
  // semanales se pactaron de verdad, cuando son MENOS que el tope de 30h de
  // su modalidad. Texto libre y no number: así puede arrancar vacío (= "a las
  // 30h completas de su modalidad", el comportamiento de siempre) en vez de
  // forzar un 0 o un 30 que nadie tecleó.
  const [horasConvenioEditadas, setHorasConvenioEditadas] = useState("");
  // Identifica a la persona como practicante DESDE QUE SE GENERA el convenio,
  // no desde que se firma — a diferencia de un contrato de trabajo, que sí
  // necesita el papel firmado para ser real, la decisión de traer a alguien
  // como practicante ya se tomó antes de sentarse a redactarle el convenio.
  // Solo aplica mientras la ficha (Equipo) todavía no dice tipo_vinculo=
  // practicante — si ya lo dice, no hay nada que aplicar.
  const [aplicarModalidadFicha, setAplicarModalidadFicha] = useState(true);
  // Anexo I — Plan Específico de Aprendizaje (0348, ambas modalidades).
  const [areaProyectoEditado, setAreaProyectoEditado] = useState("");
  const [objetivoFormativoGeneralEditado, setObjetivoFormativoGeneralEditado] = useState("");
  const [supervisorAsignadoEditado, setSupervisorAsignadoEditado] = useState("");
  const [activosLibre, setActivosLibre] = useState("");
  const [adendumEditado, setAdendumEditado] = useState("");
  const [ciudadEditada, setCiudadEditada] = useState("");
  // Sin esto marcado, un Anexo IV vacío es indistinguible de uno olvidado —
  // decisión de Felipe (2026-08-19): un campo vacío no basta, hay que
  // declararlo a propósito.
  const [sinActivosAdicionales, setSinActivosAdicionales] = useState(false);
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");

  const [generando, setGenerando] = useState(false);
  const [borrador, setBorrador] = useState<{ id: string; html: string; titulo: string | null } | null>(null);
  // El texto congelado de un contrato del historial, al abrirlo para
  // reimprimirlo. Estado propio y no `borrador`: el efecto que descarta el
  // borrador al editar el formulario no debe cerrar lo que se está mirando.
  //
  // El TÍTULO viaja pegado al texto (2026-11-17): es el nombre con el que se
  // guarda el PDF, y tiene que ser el de la persona de ESTE documento. Antes se
  // sacaba de la persona elegida en el generador, que no cambia al abrir un
  // contrato del archivo: todos los que se bajaban de ahí salían con el nombre
  // de quien había quedado elegida. Ver `lib/admin/contrato-nombre-pdf.ts`.
  const [documentoAbierto, setDocumentoAbierto] = useState<{ html: string; titulo: string | null } | null>(null);
  // La firma que el colaborador confirmó en ESTE contrato (0402), congelada al
  // momento de confirmar — no la firma general de la persona, que puede haber
  // cambiado después. Un valor viejo acá no se ve nunca solo: `htmlFinalModal`
  // (más abajo) solo lo usa cuando `documentoAbierto` también está puesto, y
  // `abrirGenerado` siempre escribe los dos juntos — no hace falta limpiarlo
  // por separado en cada cierre del visor.
  const [firmaPersonaAbierta, setFirmaPersonaAbierta] = useState<string | null>(null);
  // La firma de CAYLA del contrato abierto desde el archivo: la que se congeló al
  // generarlo (0616), no la de hoy —si cambia el firmante o redibuja su firma, un
  // contrato ya firmado tiene que seguir mostrando la de su día—. `null` cuando
  // el visor muestra un borrador recién generado o corregido: nació con la firma
  // de este momento, que es la de `firmaUrl`.
  const [firmaEmpresaAbierta, setFirmaEmpresaAbierta] = useState<{ imagen: string | null } | null>(null);

  const [subiendoPara, setSubiendoPara] = useState<string | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  // NACE CON LA FECHA DE HOY, no vacía. Ver la regla en CLAUDE.md: un campo de
  // fecha vacío que bloquea el envío depende de que el navegador entregue el
  // valor, y Safari no siempre lo hace — el 2026-08-26 un descanso médico real
  // no se pudo registrar por eso, con la fecha pintada en el campo y vacía por
  // dentro. Hoy es lo más probable para un papel que se acaba de firmar, se ve
  // en pantalla y se corrige en un clic.
  const [fechaFirma, setFechaFirma] = useState(hoyLima());
  const [progreso, setProgreso] = useState<number | null>(null);
  const [guardandoFirma, setGuardandoFirma] = useState(false);

  const [anulando, setAnulando] = useState<string | null>(null);
  const [motivoAnular, setMotivoAnular] = useState("");

  // EL BORRADOR QUE SE ESTÁ CORRIGIENDO EN SU SITIO (0388).
  //
  // No nulo = el formulario dejó de generar documentos nuevos y está editando
  // este. Se guarda la fila entera y no solo el id porque de ella salen las
  // fechas y el tipo con los que se repuebla el formulario, y porque hay que
  // poder decir en pantalla cuál es sin volver a buscarlo en la lista.
  const [editando, setEditando] = useState<ContratoFila | null>(null);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  // Un borrador anterior a la 0388 no guardó lo que se tecleó. Se puede editar
  // igual —fechas, cargo, tipo— pero los textos largos vuelven a arrancar en su
  // relleno, y eso hay que DECIRLO: reimprimir creyendo que se conservaron
  // sería peor que no poder editarlo.
  const [edicionSinFoto, setEdicionSinFoto] = useState(false);

  // Filtra LAS DOS listas de la izquierda a la vez —lo pendiente y el archivo—,
  // que es como se busca de verdad: no se pregunta «¿está en pendientes o en el
  // archivo?», se pregunta «¿qué pasa con Danitza?». Con ~30 personas activas y
  // varios contratos por cabeza, eso se respondía recorriendo la pantalla.
  const [busca, setBusca] = useState("");
  // ?persona=<id> — llega desde la Bandeja (una revisión de contrato pedida).
  // Se aplica UNA vez: escribe su nombre en el buscador y abre «todos», porque
  // su contrato puede estar «al día» y el filtro de pendientes lo escondería.
  // El ref evita que cada `cargar()` posterior pise lo que se escribió.
  const personaUrlAplicada = useRef(false);
  // La persona con la que se llegó a la pestaña de honorarios (`?persona=`): su panel se abre solo, una vez.
  const [honorariosAbrir, setHonorariosAbrir] = useState<string | null>(null);
  // Los dos filtros de la tabla. `filtroEstado` arranca en «pendientes» y no en
  // «todos» a propósito: una tabla donde casi todas las filas dicen «al día»
  // enseña a ignorarla, que es el mismo criterio con el que el tablero viejo
  // escondía a quien no tenía nada pendiente. La diferencia es que ahora los
  // demás se pueden ver con un clic, en vez de no existir.
  const [filtroSede, setFiltroSede] = useState("");
  // Además de una clave real de ESTADO_TABLERO, admite tres sentinelas que
  // no existen en la base: "pendientes" (default), "todos", "vigentes" (une
  // ok + sin_vencimiento) y "archivados" (cambia la FUENTE de datos: deja de
  // leer el tablero y lee los contratos anulados). Ninguno inventa un estado
  // nuevo del lado del servidor — solo reagrupan, del lado del cliente,
  // estados que `fn_contratos_tablero` ya entrega.
  // Qué banda de urgencia se está mirando (la elige una pastilla de «Para atender»); `null` = todas.
  const [bandaElegida, setBandaElegida] = useState<Banda | null>(null);
  // El aviso del art. 77 arranca en una línea; la explicación legal se abre a pedido.
  const [art77Abierto, setArt77Abierto] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState<"pendientes" | "todos" | "vigentes" | "archivados" | string>(
    "pendientes",
  );
  // Nuevo (rediseño): filtrar por tipo de documento. Las opciones se leen de
  // lo que ya hay en pantalla (tablero + contratos), nunca de una lista
  // escrita a mano — mismo criterio que `sedesEnTablero`.
  const [filtroTipo, setFiltroTipo] = useState("");
  // EL CONTRATO QUE SE ESTÁ MIRANDO EN EL VISOR — se guarda su ID, no la fila.
  //
  // Marcar «copia entregada» desde el visor llama a `cargar()`, que trae la
  // lista de nuevo; con una copia de la fila guardada aquí, el visor seguiría
  // mostrando «falta» sobre un trámite que se acaba de anotar. Derivarlo del id
  // lo deja siempre fresco sin un efecto que lo sincronice — y sin un
  // `setState` dentro de un efecto, que es lo que el linter caza.
  const [detalleId, setDetalleId] = useState<string | null>(null);

  // EL GENERADOR SE VE COMO SU PROPIA PANTALLA, no como una sección más de
  // la página (rediseño, pedido explícito de Felipe: "se tiene que ver
  // principalmente la ventana del contrato"). Sigue siendo la misma página
  // de Next.js —no hay ruta propia todavía—, pero mientras esto es true se
  // dibuja como una superposición a pantalla completa que tapa el listado,
  // igual que pedía la spec original ("abrir una página dedicada... no un
  // modal pequeño"). Cerrarla NUNCA borra lo tecleado: solo dejar de verlo.
  const [generadorAbierto, setGeneradorAbierto] = useState(false);

  // DE DÓNDE SE TRAJERON LOS CAMPOS DE ABAJO, si se trajeron de un documento
  // anterior de la misma persona (ver el efecto que llama a
  // `traerDelAnteriorSiHay`). Solo para mostrar el aviso — no participa en
  // ninguna validación.
  const [prellenoAnterior, setPrellenoAnterior] = useState<{ tipo: string; generado_at: string } | null>(null);
  // ¿El contrato anterior de esta persona era de 37 horas? Solo alimenta el aviso de la casilla en una
  // renovación a mano (`avisoRenovacionA37`): NO marca la casilla, que la decide quien prepara el papel.
  const [anteriorEra37, setAnteriorEra37] = useState(false);

  const { avisar } = useToast();

  /** Vuelca al formulario los veinte campos editables, de una sola vez. */
  function aplicarCampos(d: DatosFormulario) {
    setCargoEditado(d.cargo);
    setCiudadEditada(d.ciudad);
    setCausaEditada(d.causa);
    setFuncionesEditadas(d.funciones);
    setActivosLibre(d.activosLibre);
    setSinActivosAdicionales(d.sinActivosAdicionales);
    setAdendumEditado(d.adendum);
    setModalidadManualEditada(
      d.modalidadManual === "preprofesional" || d.modalidadManual === "profesional" ? d.modalidadManual : "",
    );
    // `?? ""`: un borrador de antes de este campo no lo tiene en su
    // `datos_formulario` guardado — mismo caso que ya vive en `edicionSinFoto`,
    // a nivel de un campo en vez del objeto entero.
    setHorasConvenioEditadas(d.horasSemanalesConvenio ?? "");
    setRangoEditado(d.rango ?? "");
    setJornada37Activa(d.jornada37Activa ?? false);
    setDistribucion37Editada(
      d.jornada37Distribucion === "seis" || d.jornada37Distribucion === "cinco" || d.jornada37Distribucion === "seis_o_cinco"
        ? d.jornada37Distribucion
        : "",
    );
    setRemuneracion37Editada(d.jornada37Remuneracion ?? "");
    setRige37Editada(d.jornada37RigeDesde ?? "");
    setPlanCapacitacionEditado(d.planCapacitacion);
    setCentroFormacionNombreEditado(d.centroFormacionNombre);
    setCentroFormacionRucEditado(d.centroFormacionRuc);
    setCentroFormacionDomicilioEditado(d.centroFormacionDomicilio);
    setCentroFormacionRepresentanteNombreEditado(d.centroFormacionRepresentanteNombre);
    setCentroFormacionRepresentanteCargoEditado(d.centroFormacionRepresentanteCargo);
    setCarreraEspecialidadEditada(d.carreraEspecialidad);
    setCicloAcademicoEditado(d.cicloAcademico);
    setGradoTituloTextoEditado(d.gradoTituloTexto);
    setAreaProyectoEditado(d.areaProyecto);
    setObjetivoFormativoGeneralEditado(d.objetivoFormativoGeneral);
    setSupervisorAsignadoEditado(d.supervisorAsignado);
  }

  /**
   * La foto de lo que hay ahora en el formulario, para guardarla junto al
   * documento. Es la que permite volver a abrirlo tal cual meses después —ver
   * `DatosFormulario`— y la que hace que corregir una fecha cueste un clic en
   * vez de reescribir el convenio entero.
   */
  function camposActuales(): DatosFormulario {
    return {
      cargo: cargoEditado,
      ciudad: ciudadEditada,
      causa: causaEditada,
      funciones: funcionesEditadas,
      activosLibre,
      sinActivosAdicionales,
      adendum: adendumEditado,
      modalidadManual: modalidadManualEditada,
      horasSemanalesConvenio: horasConvenioEditadas,
      rango: rangoEditado,
      jornada37Activa,
      jornada37Distribucion: distribucion37Editada,
      jornada37Remuneracion: remuneracion37Editada,
      jornada37RigeDesde: rige37Editada,
      planCapacitacion: planCapacitacionEditado,
      centroFormacionNombre: centroFormacionNombreEditado,
      centroFormacionRuc: centroFormacionRucEditado,
      centroFormacionDomicilio: centroFormacionDomicilioEditado,
      centroFormacionRepresentanteNombre: centroFormacionRepresentanteNombreEditado,
      centroFormacionRepresentanteCargo: centroFormacionRepresentanteCargoEditado,
      carreraEspecialidad: carreraEspecialidadEditada,
      cicloAcademico: cicloAcademicoEditado,
      gradoTituloTexto: gradoTituloTextoEditado,
      areaProyecto: areaProyectoEditado,
      objetivoFormativoGeneral: objetivoFormativoGeneralEditado,
      supervisorAsignado: supervisorAsignadoEditado,
    };
  }

  /**
   * Trae el Anexo I / plan formativo del documento anterior VIVO de esta
   * persona, de la misma familia (contrato de trabajo o convenio), para no
   * obligar a re-escribirlo desde cero en cada renovación.
   *
   * Hallazgo de la auditoría 2026-09-14: `datos_formulario` guarda esto desde
   * la 0388, pero solo se leía al EDITAR un borrador propio (`empezarEdicion`)
   * — nunca al generar uno nuevo, aunque `FUNCIONES_PLACEHOLDER` le pide
   * explícitamente a quien usa la pantalla ir a buscarlo a mano ("usar como
   * referencia el Anexo I del contrato anterior de esta persona, si existe").
   *
   * Un adendum no tiene familia de la que traer nada (su `datos_formulario`
   * solo guarda `adendum`) y no participa. La causa objetiva NO se trae: es
   * la decisión legal más sensible del documento (ver el encabezado de
   * `contrato-texto.ts`) y una anterior puede haber quedado desactualizada;
   * se prefiere que arranque siempre en el texto de partida a revisar, nunca
   * en un texto viejo que parezca ya revisado.
   */
  async function traerDelAnteriorSiHay(
    personaIdBuscada: string,
    tipoBuscado: "nuevo" | "renovacion" | "adendum" | "convenio_practicas" | "indefinido",
  ) {
    const familia: string[] =
      tipoBuscado === "convenio_practicas"
        ? ["convenio_practicas"]
        : tipoBuscado === "adendum"
          ? []
          : ["nuevo", "renovacion", "indefinido"];
    if (familia.length === 0) return null;

    const { data, error } = await supabase
      .from("contratos_generados")
      .select("tipo, generado_at, datos_formulario")
      .eq("persona_id", personaIdBuscada)
      .is("anulado_at", null)
      .in("tipo", familia)
      .order("generado_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    return data as { tipo: string; generado_at: string; datos_formulario: DatosFormulario | null };
  }

  const sedeCodigo = useMemo(() => new Map(sedes.map((s) => [s.id, s.codigo])), [sedes]);
  const sedeNombreMap = useMemo(() => new Map(sedes.map((s) => [s.id, s.nombre])), [sedes]);
  const sedeCiudadMap = useMemo(() => new Map(sedes.map((s) => [s.id, s.ciudad])), [sedes]);

  // Sugerencias para "Cargo" y "Ciudad donde se firma": lo que YA se usó en el
  // sistema, no una lista escrita a mano (regla de la casa) — si mañana
  // alguien crea un cargo nuevo, aparece solo. Siguen siendo campos libres:
  // el `<datalist>` sugiere, nunca restringe a lo que ya existe.
  //
  // El cargo actual de `personas` (2026-09-07) se quedaba corto a propósito
  // de la pregunta: la mayoría de colaboradoras no tiene `cargo` propio —sin
  // él se les muestra el rol (0182)— así que solo aparecían los tres o cuatro
  // puestos de jefatura que sí lo tienen escrito. `contratos` (`fn_contratos_listar`)
  // ya trae el cargo con el que se generó CADA contrato de la historia, de
  // cualquier persona, activa o no: esa es la lista completa de puestos que
  // la empresa ha usado de verdad.
  //
  // Excluye los anulados a propósito (2026-09-07): un borrador de PRUEBA —con
  // "asdf" o cualquier relleno en Cargo— se descarta anulándolo, nunca
  // borrándolo (regla de la casa), así que sin este filtro cada prueba deja
  // basura permanente en esta lista. Un contrato anulado sigue siendo el
  // registro de lo que se pactó (no se toca su texto), solo deja de contar
  // como "un cargo que la empresa usa".
  const cargosExistentes = useMemo(
    () =>
      Array.from(
        new Set(
          [...personas.map((p) => p.cargo), ...contratos.filter((c) => !c.anulado_at).map((c) => c.cargo)]
            .map((c) => c?.trim())
            .filter((c): c is string => !!c),
        ),
      ).sort(),
    [personas, contratos],
  );
  const ciudadesExistentes = useMemo(
    () => Array.from(new Set(sedes.map((s) => s.ciudad?.trim()).filter((c): c is string => !!c))).sort(),
    [sedes],
  );

  // La tarifa de movilidad de una sede: SU fila, o la general. Mismo criterio
  // que usa fn_planilla_calcular y /admin/documentacion — el contrato y la
  // boleta no pueden decir montos distintos.
  const tarifaDeSede = useCallback(
    (sedeBaseId: string | null | undefined): number | null => {
      const codigo = sedeBaseId ? sedeCodigo.get(sedeBaseId) : undefined;
      const suya = codigo ? movilidadTarifas.find((t) => t.sede_codigo === codigo) : undefined;
      const fila = suya ?? movilidadTarifas.find((t) => !t.sede_codigo);
      const valor = fila ? Number(fila.valor) : NaN;
      return Number.isFinite(valor) && valor > 0 ? valor : null;
    },
    [sedeCodigo, movilidadTarifas],
  );

  const cargar = useCallback(async () => {
    const { data: sesion } = await supabase.auth.getSession();
    if (!sesion.session) {
      router.replace("/admin/login");
      return;
    }

    const hoy = hoyLima();
    const peticionPruebas = supabase.rpc("fn_pruebas_abiertas");
    const peticionEscala = supabase.from("escala_salarial_fechada").select("rango, vigente_desde, monto, desde_sueldo");
    const [ps, ss, dp, sal, params, rit, ctr, tab, cfg, fichas, firma] = await Promise.all([
      // Sin `.eq("en_planilla", true)`: una practicante también genera un
      // documento acá (su convenio, 0333) aunque `en_planilla` le salga
      // false. Se filtra en el cliente por `en_planilla || tipo_vinculo ===
      // "practicante"` — mismo criterio que ya usa `vinculo.ts` y la boleta,
      // no un `.or()` de PostgREST nuevo que aprender.
      supabase
        .from("personas")
        .select("id, nombres, apellidos, documento, cargo, sede_base_id, sede_fisica_id, email, fecha_ingreso, fecha_fin_contrato, cobra_movilidad, personal_direccion, sueldo_fijo, en_planilla, tipo_vinculo, practicante_modalidad")
        .eq("estado", "activo").eq("cuenta_de_servicio", false)
        .order("apellidos"),
      supabase.from("sedes").select("id, nombre, codigo, ciudad"),
      supabase.from("datos_personales").select("persona_id, nombre_dni, direccion, genero"),
      // Todos los tramos, no solo el abierto: el contrato dice el que rige en SUS fechas.
      supabase.from("asignaciones_salario").select("persona_id, rango, salario_mensual_soles, vigente_desde, vigente_hasta"),
      // Movilidad, bono y RMV: la fila vigente HOY. Sin fila aplicable, cae a
      // null y el contrato lo dice en vez de inventar un monto — misma
      // regla que /admin/documentacion. La RMV es el piso de la subvención
      // de un convenio de prácticas (Ley 28518, art. 45).
      //
      // «Vigente» es la condición de la planilla —`vigente_desde <= hoy` y
      // (`vigente_hasta` nula o `>= hoy`)—, NO «la fila abierta»: con `.is(null)`,
      // cerrar la RMV vieja (vigente_hasta = víspera) y abrir la nueva con fecha
      // futura dejaba la pantalla sin RMV hasta el día del cambio, y con las dos
      // abiertas se quedaba con la primera que llegara. Ver parametro-vigente.ts.
      supabase
        .from("parametros_laborales")
        .select("clave, valor, sede_codigo, vigente_desde, vigente_hasta")
        .in("clave", ["movilidad_diaria", "bono_onomastico", "rmv"])
        .lte("vigente_desde", hoy)
        .or(`vigente_hasta.is.null,vigente_hasta.gte.${hoy}`)
        .order("vigente_desde", { ascending: false }),
      // La versión vigente del RIT. Se lee de la tabla, no se escribe a
      // mano: es exactamente el dato que este repo prohíbe hardcodear.
      supabase
        .from("documentos_institucionales")
        .select("version, etiqueta_version, vigente_desde")
        .eq("tipo", "rit")
        .lte("vigente_desde", hoy)
        .order("vigente_desde", { ascending: false })
        .limit(1),
      supabase.rpc("fn_contratos_listar"),
      supabase.rpc("fn_contratos_tablero"),
      // Quién firma por CAYLA (0147) — dato administrable, no escrito acá.
      supabase.from("configuracion").select("valor").eq("clave", "firmante_empresa").maybeSingle(),
      // Las fichas SIN filtrar por `en_planilla`: quien firma por la empresa no
      // tiene por qué estar en planilla —puede ser accionista— y buscarlo en la
      // lista del desplegable lo dejaría sin nombre ni DNI en el contrato.
      supabase.from("personas").select("id, nombres, apellidos, documento").eq("estado", "activo").eq("cuenta_de_servicio", false),
      // La firma escaneada de quien firma por CAYLA. No recibe parámetros: nadie
      // puede pedir «la firma de fulano», solo la del firmante configurado.
      supabase.rpc("fn_firma_empresa"),
    ]);

    setPersonasDeAlta((ps.data as Persona[]) ?? []);
    setSedes((ss.data as Sede[]) ?? []);
    setPruebas(((await peticionPruebas).data as FilaPrueba[] | null) ?? []);
    setDatosPersonales((dp.data as DatoPersonal[]) ?? []);
    setSalarios((sal.data as Salario[]) ?? []);
    const pasos = await peticionEscala;
    setEscala(pasos.error ? null : (pasos.data as PasoEscala[]));

    // El firmante: su persona_id y cargo vienen de `configuracion`; su nombre y
    // su DNI, de la ficha de esa persona — no de un literal en este archivo.
    const cfgValor = (cfg.data as { valor: { persona_id?: string; cargo?: string } } | null)?.valor;
    const firmanteId = cfgValor?.persona_id ?? null;
    type Ficha = { id: string; nombres: string; apellidos: string; documento: string | null };
    const fichasActivas = (fichas.data as Ficha[]) ?? [];
    const fichaFirmante = fichasActivas.find((p) => p.id === firmanteId);
    setPersonasActivasIds(new Set(fichasActivas.map((p) => p.id)));
    setFirmante({
      nombre: fichaFirmante ? `${fichaFirmante.nombres} ${fichaFirmante.apellidos}` : FIRMANTE_POR_DEFECTO.nombre,
      dni: fichaFirmante?.documento ?? FIRMANTE_POR_DEFECTO.dni,
      cargo: cfgValor?.cargo ?? FIRMANTE_POR_DEFECTO.cargo,
    });

    const firmaEmpresa = typeof firma.data === "string" ? firma.data : null;
    setFirmaUrl(firmaEmpresa?.startsWith("data:image") ? firmaEmpresa : null);

    const paramsData = vigentesAl((params.data as Parametro[]) ?? [], hoy);
    setMovilidadTarifas(paramsData.filter((p) => p.clave === "movilidad_diaria"));
    const bono = paramsData.find((p) => p.clave === "bono_onomastico");
    setBonoOnomastico(bono ? Number(bono.valor) : null);
    const rmv = paramsData.find((p) => p.clave === "rmv");
    setRmvVigente(rmv ? Number(rmv.valor) : null);

    const ritFila = ((rit.data as { version: number; etiqueta_version: string | null; vigente_desde: string }[] | null) ?? [])[0];
    // `version` es un CORRELATIVO interno —cuántas veces se ha publicado un
    // documento de ese tipo—, no la versión editorial. La 0265 lo dejó escrito:
    // «con el Reglamento 4.0 publicado como `version = 1`, el 5.0 será la 2: el
    // desfase de tres se queda para siempre», y por eso agregó `etiqueta_version`.
    // Citándolo mal, los veinte contratos remitirían a un «RIT versión 1» que no
    // existe: el papel que el equipo firmó dice 4.0.
    setRitVersion(ritFila ? String(ritFila.etiqueta_version ?? ritFila.version) : null);
    setRitFecha(ritFila ? formatearFecha(ritFila.vigente_desde) : null);

    setFalloHistorial(!!ctr.error);
    setFalloTablero(!!tab.error);
    setContratos((ctr.data as ContratoFila[]) ?? []);
    setTablero((tab.data as FilaTablero[]) ?? []);
    if (!personaUrlAplicada.current) {
      personaUrlAplicada.current = true;
      const pid = new URLSearchParams(window.location.search).get("persona");
      const fila = pid ? ((tab.data as FilaTablero[]) ?? []).find((f) => f.persona_id === pid) : undefined;
      // Quien cobra por honorarios va a SU pestaña, con su panel abierto: ahí se programa su pase a planilla
      // (0639), y Equipo manda aquí con `?persona=`. Va antes que el tablero porque, con el pase ya
      // programado, también figura en él.
      if (pid && ((ps.data as Persona[]) ?? []).some((p) => p.id === pid && p.tipo_vinculo === "rxh")) {
        setFiltroEstado("honorarios");
        setHonorariosAbrir(pid);
      } else if (fila) { setBusca(fila.persona); setFiltroEstado("todos"); }
    }
    setCargando(false);
  }, [supabase, router]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  // EL TIPO SE REPONE AL CAMBIAR DE PERSONA, y esto no es comodidad.
  //
  // Sin este efecto, elegir «generar» en el tablero sobre un ingreso nuevo deja
  // `tipo = "nuevo"`, y al cambiar de persona en el desplegable ese «nuevo» se
  // queda pegado: el efecto de abajo repone cargo, causa, funciones y fechas
  // pero NO el tipo. La siguiente persona —con años de servicio— se llevaría la
  // cláusula TERCERA de contrato nuevo, o sea un período de prueba de tres
  // meses «sin expresión de causa y sin derecho a indemnización». Es el mismo
  // defecto que se cerró el 2026-08-24 por el otro camino; cerrarlo solo en el
  // botón del tablero dejaba esta puerta abierta.
  //
  // Va en su propio efecto y no dentro del de abajo porque aquel depende de
  // `tipo`: escribirlo ahí lo haría dispararse a sí mismo.
  useEffect(() => {
    const p = personas.find((x) => x.id === personaId);
    if (!p) return;
    // Al abrir un borrador para corregirlo, el tipo es EL SUYO —el del papel que
    // ya se imprimió— y no el que le tocaría hoy a esa persona. Los dos efectos
    // de repoblado se apartan mientras dure la edición: `editando` se fija en el
    // mismo lote de `setState` que `personaId`, así que cuando este efecto corre
    // ya lo ve puesto.
    if (editando) return;
    setTipo(tipoQueCorresponde(p.fecha_ingreso, hoyLima()));
    // `personas` fuera de las dependencias por la misma razón que el efecto de
    // abajo: `cargar()` la devuelve con otra referencia y repondría el tipo
    // que quien usa la pantalla acaba de elegir a mano.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personaId]);

  // Al cambiar de persona o de tipo, se reponen los campos editables con un
  // punto de partida razonable — y se descarta cualquier borrador anterior,
  // que ya no corresponde a lo que se está editando ahora.
  useEffect(() => {
    const p = personas.find((x) => x.id === personaId);
    setBorrador(null);
    // Nuevo sujeto (persona) o nuevo documento (tipo) = vuelve al primer paso
    // del stepper. Si ya estaba en "persona" no cambia nada; si estaba más
    // adelante, seguir ahí mostraría el paso 3 de un documento que recién
    // empieza.
    setPaso("persona");
    setPrellenoAnterior(null);
    setAnteriorEra37(false);
    // Acá NO se cierra el visor, y hace falta decir por qué: hasta el
    // 2026-09-08 sí lo hacía, por precaución. Era precaución muerta —mientras
    // el visor está abierto, su scrim tapa el desplegable de persona, así que
    // este efecto no puede correr con un documento a la vista— y desde que el
    // borrador corregido se abre en el visor pasó a ser dañina: `guardarEdicion`
    // limpia la persona en el mismo lote, así que este efecto se disparaba
    // después y cerraba de golpe el documento recién abierto. Quien cambia de
    // contexto a propósito ya lo cierra: `empezarEdicion` y `cancelarEdicion`.
    if (!p) return;
    // Ver el efecto de arriba: editar repuebla el formulario con lo que se
    // tecleó aquel día, y este efecto lo borraría entero un instante después.
    if (editando) return;

    aplicarCampos(
      camposIniciales(
        p,
        p.sede_base_id ? (sedeNombreMap.get(p.sede_base_id) ?? "") : "",
        p.sede_base_id ? (sedeCiudadMap.get(p.sede_base_id) ?? null) : null,
      ),
    )

    // El inicio nace donde empieza de verdad la relación: el día siguiente al
    // fin del documento anterior si es una continuación (renovación, o un
    // convenio que ya tiene uno registrado), y si no, la FECHA DE INGRESO de la
    // persona — no «hoy». Con «hoy», cada contrato de alguien que ya está
    // trabajando salía con inicio equivocado y había que corregirlo a mano
    // (Felipe, 2026-10-24). El fin sigue siendo de quien genera: abajo solo
    // nace con un plazo probable para no arrancar vacío.
    // Quien está en PRUEBA no tiene contrato anterior: su `fecha_fin_contrato` es
    // el fin de los días de prueba, y el contrato que se le genera arranca el
    // día que ingresó (caso Robert Cabrera, 2026-10-24: ingreso 19/10, prueba
    // hasta el 21/10, y la regla anterior proponía el 22).
    // El tipo, ya corregido para quien pasa de honorarios a planilla (ver `tipoEfectivo`).
    const paseDeEstaPersona = paseQueDecide(p.id);
    const tipoAqui = tipoDeContratoConPase(tipo, paseDeEstaPersona !== null);
    const esConvenioDeEstaPersona = p.tipo_vinculo === "practicante" || tipoAqui === "convenio_practicas";
    const continuaElAnterior =
      p.fecha_fin_contrato !== null &&
      p.tipo_vinculo !== "prueba" &&
      (tipoAqui === "renovacion" || p.tipo_vinculo === "practicante");
    // Y el contrato «nuevo» de quien pasa de honorarios a planilla empieza el día del pase: lo anterior fue
    // por honorarios, y la fecha de término que trae su ficha es de esa etapa.
    const paseDelContrato = tipoAqui === "nuevo" ? paseDeEstaPersona : null;
    const inicio = paseDelContrato
      ? paseDelContrato.desde
      : continuaElAnterior && p.fecha_fin_contrato ? sumarDias(p.fecha_fin_contrato, 1) : (p.fecha_ingreso || hoyLima());
    setFechaInicio(inicio);
    // La fecha de fin NO arranca vacía (regla de la casa del 2026-08-26): su
    // vacío bloquea «Generar borrador», y en Safari un valor tecleado a mano
    // puede verse en pantalla sin llegar nunca al estado de React. El 2026-09-04
    // pasó justo eso con un convenio: 03/12/2026 a la vista y el botón apagado.
    // Nace con el plazo más probable —tres meses para un convenio, seis para un
    // contrato (Felipe, 2026-12-17, lo mismo que propone Renovaciones; un adendum
    // sigue en un año)— y se cambia en un toque.
    setFechaFin(finDePlazo(inicio, esConvenioDeEstaPersona ? 3 : tipoAqui === "adendum" ? 12 : PLAZO_BASE_MESES));

    // TRAER EL ANEXO I / PLAN FORMATIVO DEL DOCUMENTO ANTERIOR, SI HAY (hallazgo
    // de la auditoría 2026-09-14, ver `traerDelAnteriorSiHay`). Async y con
    // bandera de cancelación: si la persona o el tipo cambian de nuevo antes de
    // que responda, esta respuesta ya no es de nadie y no debe escribir sobre
    // el formulario que se está mostrando ahora. Cada `set...` usa la forma
    // funcional y solo pisa el valor si sigue siendo el de partida (nadie
    // tecleó nada todavía) — así una respuesta lenta nunca borra lo que quien
    // usa la pantalla ya empezó a escribir.
    let cancelado = false;
    const tipoParaBuscar = p.tipo_vinculo === "practicante" ? "convenio_practicas" : tipoAqui;
    void traerDelAnteriorSiHay(p.id, tipoParaBuscar).then((anterior) => {
      if (cancelado || !anterior?.datos_formulario) return;
      const d = anterior.datos_formulario;
      setAnteriorEra37(d.jornada37Activa === true);
      if (tipoParaBuscar === "convenio_practicas") {
        // La modalidad decide la jornada y el piso de la subvención (art. 44/45
        // Ley 28518) — sin traerla, el resto de campos se prellenaba pero el
        // convenio seguía sin poder calcular ninguna de las dos. Si la ficha
        // (Equipo) YA dice `practicante_modalidad`, `modalidadEfectiva` la usa
        // primero (ver su cálculo más arriba) y esto queda sin efecto visible.
        if (d.modalidadManual === "preprofesional" || d.modalidadManual === "profesional") {
          const modalidadAnterior = d.modalidadManual;
          setModalidadManualEditada((prev) => (prev === "" ? modalidadAnterior : prev));
        }
        // `?.trim()` y no un acceso directo: un `datos_formulario` de antes de
        // este campo (auditoría 2026-09-14) simplemente no lo tiene.
        if (d.horasSemanalesConvenio?.trim())
          setHorasConvenioEditadas((prev) => (prev === "" ? d.horasSemanalesConvenio : prev));
        if (d.planCapacitacion?.trim()) setPlanCapacitacionEditado((prev) => (prev === "" ? d.planCapacitacion : prev));
        if (d.centroFormacionNombre?.trim())
          setCentroFormacionNombreEditado((prev) => (prev === "" ? d.centroFormacionNombre : prev));
        if (d.centroFormacionRuc?.trim()) setCentroFormacionRucEditado((prev) => (prev === "" ? d.centroFormacionRuc : prev));
        if (d.centroFormacionDomicilio?.trim())
          setCentroFormacionDomicilioEditado((prev) => (prev === "" ? d.centroFormacionDomicilio : prev));
        if (d.centroFormacionRepresentanteNombre?.trim())
          setCentroFormacionRepresentanteNombreEditado((prev) => (prev === "" ? d.centroFormacionRepresentanteNombre : prev));
        if (d.centroFormacionRepresentanteCargo?.trim())
          setCentroFormacionRepresentanteCargoEditado((prev) => (prev === "" ? d.centroFormacionRepresentanteCargo : prev));
        if (d.carreraEspecialidad?.trim()) setCarreraEspecialidadEditada((prev) => (prev === "" ? d.carreraEspecialidad : prev));
        if (d.cicloAcademico?.trim()) setCicloAcademicoEditado((prev) => (prev === "" ? d.cicloAcademico : prev));
        if (d.areaProyecto?.trim()) setAreaProyectoEditado((prev) => (prev === "" ? d.areaProyecto : prev));
        if (d.objetivoFormativoGeneral?.trim())
          setObjetivoFormativoGeneralEditado((prev) => (prev === "" ? d.objetivoFormativoGeneral : prev));
        if (d.supervisorAsignado?.trim()) setSupervisorAsignadoEditado((prev) => (prev === "" ? d.supervisorAsignado : prev));
      } else if (d.funciones?.trim() && d.funciones !== FUNCIONES_PLACEHOLDER) {
        setFuncionesEditadas((prev) => (prev === FUNCIONES_PLACEHOLDER ? d.funciones : prev));
      }
      if (d.activosLibre?.trim()) setActivosLibre((prev) => (prev === "" ? d.activosLibre : prev));
      setPrellenoAnterior({ tipo: anterior.tipo, generado_at: anterior.generado_at });
    });

    // Deliberadamente NO depende de `personas`/`sedeNombreMap`/`sedeCiudadMap`
    // (generar un borrador llama a `cargar()`, que trae esos tres arreglos de
    // nuevo con otra referencia, y repoblaría el formulario a medio llenar) ni
    // de `editando` (ya se lee arriba con un `return` temprano; no hace falta
    // volver a correr este efecto solo porque cambie) ni de
    // `traerDelAnteriorSiHay` (estable entre renders salvo por `contratos`,
    // que tampoco debe reiniciar el formulario en cada `cargar()`).
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personaId, tipo]);

  // Cualquier edición posterior invalida el borrador ya generado: lo que se
  // imprime tiene que ser exactamente lo que se congeló en la base, nunca una
  // versión editada después de generarlo.
  useEffect(() => {
    setBorrador(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    cargoEditado,
    causaEditada,
    funcionesEditadas,
    activosLibre,
    sinActivosAdicionales,
    adendumEditado,
    ciudadEditada,
    planCapacitacionEditado,
    centroFormacionNombreEditado,
    centroFormacionRucEditado,
    centroFormacionDomicilioEditado,
    centroFormacionRepresentanteNombreEditado,
    centroFormacionRepresentanteCargoEditado,
    carreraEspecialidadEditada,
    cicloAcademicoEditado,
    gradoTituloTextoEditado,
    areaProyectoEditado,
    objetivoFormativoGeneralEditado,
    supervisorAsignadoEditado,
    modalidadManualEditada,
    rangoEditado,
    jornada37Activa,
    distribucion37Editada,
    remuneracion37Editada,
    rige37Editada,
    fechaInicio,
    fechaFin,
  ]);

  const persona = personas.find((p) => p.id === personaId) ?? null;
  // LA PRUEBA DE TRES DÍAS. Quien está de prueba y todavía no completa sus días NO tiene un
  // contrato que generar: su documento es la prueba (DNI de ambos lados y el plazo). Cuando
  // completa el plazo —o lo pasa— el contrato se hace con el generador de siempre, y la persona
  // sigue «en prueba» hasta que quede firmado (ahí se pasa a Planilla).
  const pruebaDePersona = persona ? pruebas.find((x) => x.persona_id === persona.id) ?? null : null;
  const soloPrueba = pruebaDePersona !== null && !puedeHacerContrato(pruebaDePersona);
  // Una practicante no tiene "nuevo ingreso" ni "renovación" — su único
  // documento es el convenio (0333), y esto NO se resuelve reponiendo `tipo`
  // desde un efecto (ver el de abajo, que solo mira `fecha_ingreso`): es un
  // valor DERIVADO del render, para no encadenar un segundo `setState` por
  // cada cambio de persona. `tipo` sigue siendo la fuente para nuevo/
  // renovación/adendum — elegibles a mano — y esto solo la reemplaza cuando
  // la persona es practicante, sin que quien usa la pantalla tenga que saber
  // por qué el desplegable de tipo desaparece.
  // Y quien pasa de honorarios a planilla no tiene contrato de trabajo que renovar: su «renovación» es «nuevo»
  // (`tipoDeContratoConPase`). Derivado, igual que el convenio: quién es la persona manda sobre lo elegido.
  const tipoEfectivo = persona?.tipo_vinculo === "practicante"
    ? "convenio_practicas"
    : tipoDeContratoConPase(tipo, persona !== null && paseQueDecide(persona.id) !== null);
  // La modalidad efectiva: la de la ficha si la persona YA es practicante
  // (0324) — eso no se pisa a mano —, o la elegida en pantalla cuando el
  // convenio se generó eligiéndolo del desplegable para alguien que no está
  // marcado así (0348: antes esto no existía, había que ir a Equipo primero).
  const modalidadEfectiva: "preprofesional" | "profesional" | null =
    persona?.practicante_modalidad === "preprofesional" || persona?.practicante_modalidad === "profesional"
      ? persona.practicante_modalidad
      : modalidadManualEditada || null;
  // Solo tiene sentido para preprofesional — el profesional siempre se asume
  // a su jornada completa de 48h (ver contrato-texto.ts). `null` = a las 30h
  // completas de su modalidad, el mismo comportamiento que tenía el sistema
  // antes de este campo (auditoría 2026-09-14, hallazgo #1).
  const horasConvenioNumero =
    modalidadEfectiva === "preprofesional" && horasConvenioEditadas.trim() !== ""
      ? Number(horasConvenioEditadas)
      : null;
  const datoPersonal = persona ? (datosPersonales.find((d) => d.persona_id === persona.id) ?? null) : null;
  const sedeCod = persona?.sede_base_id ? (sedeCodigo.get(persona.sede_base_id) ?? "") : "";
  const sedeNom = persona?.sede_base_id ? (sedeNombreMap.get(persona.sede_base_id) ?? "") : "";
  // La ciudad donde se firma. Viene de la sede cuando la sede ES un local
  // (tienda, taller); Central no lo es —es una clasificación de personal
  // administrativo, y esa gente puede estar en cualquier ciudad (0282)—, así
  // que ahí se elige a mano. Editable siempre: un contrato puede firmarse en
  // otra ciudad por una razón puntual, y eso no debería obligar a tocar la sede.
  const ciudadDeLaSede = persona?.sede_base_id
    ? (sedes.find((s) => s.id === persona.sede_base_id)?.ciudad ?? null)
    : null;
  const ciudadFinal = (ciudadEditada.trim() || ciudadDeLaSede) ?? null;
  const esAdendum = tipoEfectivo === "adendum";
  const esConvenio = tipoEfectivo === "convenio_practicas";
  // Un indefinido no tiene causa objetiva (no es modalidad temporal) ni fecha
  // de fin — comparte todo lo demás con el contrato a plazo fijo (0347).
  const esIndefinido = tipoEfectivo === "indefinido";
  // El sueldo sale de las fechas del documento, no de «hoy».
  const sueldos = persona
    ? sueldosDe(persona, horasConvenioNumero !== null, fechaInicio || hoyLima(), esIndefinido ? null : fechaFin || null, rangoEditado)
    : null;
  const salarioVigente = sueldos?.alInicio ?? null;
  // LA VARIANTE «JORNADA DE 37 HORAS». Solo el contrato de trabajo la tiene: un adendum y un convenio no
  // llevan estas cláusulas. Con ella, el monto que se imprime es el que se eligió en el formulario —ya no el
  // de la escala— y no hay cambios de escala que listar: la cláusula 6.1 fija UN monto desde `rige37`.
  const aplicaJornada37 = !esAdendum && !esConvenio;
  const jornada37Vigente = aplicaJornada37 && jornada37Activa;
  const remuneracion37Numero =
    remuneracion37Editada.trim() !== "" && Number.isFinite(Number(remuneracion37Editada)) && Number(remuneracion37Editada) > 0
      ? Number(remuneracion37Editada)
      : null;
  // Lo que se muestra y lo que se manda son el MISMO valor (regla de la casa para las fechas): la fecha de
  // partida se deriva, no se copia al estado, así que nunca puede verse una y mandarse otra.
  const rige37 = rige37Editada || (fechaInicio ? fechaDeRegimen37PorDefecto(fechaInicio) : "");
  const remuneracionDelDocumento = jornada37Vigente ? remuneracion37Numero : salarioVigente;
  // Renovación a mano de quien firmó la jornada de 37 horas, con la casilla sin marcar: el papel saldría
  // normal, con 48 horas. Solo se avisa; marcarla es decisión de quien prepara el contrato.
  const avisoDeLaCasilla = avisoRenovacionA37({ tipo, anteriorEra37, marcadaAhora: jornada37Activa });

  /**
   * LOS PASOS DEL STEPPER (rediseño, Fase 2). Cada tipo de documento tiene su
   * propia forma — un adendum no tiene "Funciones y activos", un convenio no
   * tiene "Causa objetiva" — así que la lista se arma según `tipoEfectivo`,
   * nunca fija. Ninguno de estos pasos agrega un campo nuevo: cada uno
   * agrupa exactamente los campos que el formulario largo ya mostraba juntos
   * antes del rediseño (ver más abajo, en el render).
   */
  const pasosGenerador: { id: string; etiqueta: string }[] = !persona || soloPrueba
    ? [{ id: "persona", etiqueta: "Persona y documento" }]
    : esAdendum
      ? [
          { id: "persona", etiqueta: "Persona y documento" },
          { id: "vigencia", etiqueta: "Vigencia" },
          { id: "contenido", etiqueta: "Qué se modifica" },
          { id: "revision", etiqueta: "Revisión" },
        ]
      : esConvenio
        ? [
            { id: "persona", etiqueta: "Persona y documento" },
            { id: "vigencia", etiqueta: "Vigencia" },
            { id: "academico", etiqueta: "Datos académicos" },
            { id: "plan", etiqueta: "Plan formativo y activos" },
            { id: "revision", etiqueta: "Revisión" },
          ]
        : [
            { id: "persona", etiqueta: "Persona y documento" },
            { id: "vigencia", etiqueta: "Vigencia" },
            // Un indefinido no tiene causa objetiva (0347) — el paso no
            // existe para él, no se muestra vacío.
            ...(esIndefinido ? [] : [{ id: "causa", etiqueta: "Causa objetiva" }]),
            { id: "funciones", etiqueta: "Funciones y activos" },
            { id: "revision", etiqueta: "Revisión" },
          ];
  // `paso` guarda el id, así que si cambió el tipo y ese id ya no existe en
  // la lista vigente, cae al primero — sin efecto que lo corrija (ver la
  // declaración de `paso` más arriba).
  const indicePaso = Math.max(
    0,
    pasosGenerador.findIndex((p) => p.id === paso),
  );
  const pasoActual = pasosGenerador[indicePaso]?.id ?? "persona";

  /**
   * El Anexo IV de activos, rediseñado como dos opciones en vez de una
   * casilla suelta con un textarea al lado (spec §13) — usado igual en
   * "Plan formativo y activos" (convenio) y en "Funciones y activos" (el
   * resto). Es el MISMO estado de siempre (`sinActivosAdicionales`,
   * `activosLibre`) y la MISMA validación (`bloqueos`, sin tocar); solo
   * cambia cómo se elige.
   *
   * Ninguna de las dos opciones nace marcada: `sinActivosAdicionales` arranca
   * en `false` (ver `camposIniciales`) por una regla de Felipe que sigue
   * vigente acá — declarar "no tiene activos" es una decisión activa, nunca
   * un default silencioso. Mientras no se decide nada, el textarea queda
   * visible y vacío, que es precisamente lo que capturan los bloqueos.
   */
  function renderActivos(nombrePersona: string) {
    return (
      <div>
        <span className="text-sm text-taupe">Activos asignados</span>
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          <label
            className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm transition-colors duration-150 ${
              sinActivosAdicionales ? "border-rojo bg-rojo/5" : "border-sand hover:bg-hueso/60"
            }`}
          >
            <input
              type="radio"
              name="activos-asignados"
              className="accent-tinta"
              checked={sinActivosAdicionales}
              onChange={() => {
                setSinActivosAdicionales(true);
                setActivosLibre("");
              }}
            />
            No tiene activos adicionales
          </label>
          <label
            className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm transition-colors duration-150 ${
              !sinActivosAdicionales ? "border-rojo bg-rojo/5" : "border-sand hover:bg-hueso/60"
            }`}
          >
            <input
              type="radio"
              name="activos-asignados"
              className="accent-tinta"
              checked={!sinActivosAdicionales}
              onChange={() => setSinActivosAdicionales(false)}
            />
            Tiene activos específicos
          </label>
        </div>
        {!sinActivosAdicionales && (
          <AreaTexto
            etiqueta={`Activos de ${nombrePersona} — uno por línea`}
            className="mt-2"
            rows={2}
            value={activosLibre}
            onChange={(e) => setActivosLibre(e.target.value)}
          />
        )}
      </div>
    );
  }

  // ── LA RENOVACIÓN QUE SE PREPARA SOLA ─────────────────────────────────────
  // Arma el texto con lo mismo que el generador manual y lo registra SIN liberar. Lo que no se puede armar se
  // dice por persona; la base vuelve a comprobar todo y no crea dos (0633).
  function sueldosDe(p: Persona, jornadaReducida: boolean, inicio: string, fin: string | null, rangoElegido = "") {
    return sueldosDelContrato(
      salarios.filter((s) => s.persona_id === p.id),
      escala ?? [],
      { practicante: p.tipo_vinculo === "practicante", enPlanilla: esOSeraDePlanilla(p), jornadaReducida, rangoElegido },
      inicio,
      fin,
    );
  }

  async function prepararRenovaciones(filas: FilaRenovacion[]) {
    // Sin escala no se prepara nada: el borrador quedaría registrado con el monto viejo.
    if (preparando.current || escala === null) return;
    preparando.current = true;
    const faltan: Record<string, string> = {};
    let hechos = 0;
    for (const f of filas.filter((x) => tocaPreparar(x, hoyLima()))) {
      const p = personas.find((x) => x.id === f.persona_id);
      const dato = datosPersonales.find((x) => x.persona_id === f.persona_id);
      const { inicio, fin } = fechasDeRenovacion(f.vence, f.meses);
      const sueldos = p ? sueldosDe(p, false, inicio, fin) : null;
      const sueldo = sueldos?.alInicio;
      const sede = sedes.find((x) => x.id === f.sede_id);
      if (!firmante.nombre.trim() || !firmante.dni.trim()) {
        faltan[f.persona_id] = "sin_firmante";
        continue;
      }
      if (!p?.cargo || !p.documento || !dato?.nombre_dni || sueldo === undefined || !sede) {
        faltan[f.persona_id] = p && !p.cargo ? "sin_cargo" : "faltan_datos";
        continue;
      }
      const [{ data: causa }, { data: previos }] = await Promise.all([
        supabase.from("causas_objetivas_sede").select("texto").eq("sede_id", f.sede_id).maybeSingle(),
        supabase
          .from("contratos_generados")
          .select("generado_at, fecha_inicio, fecha_fin, datos_formulario")
          .eq("persona_id", f.persona_id)
          .is("anulado_at", null)
          .in("tipo", ["nuevo", "renovacion"])
          .order("fecha_inicio", { ascending: false })
          .order("generado_at", { ascending: false })
          .limit(1),
      ]);
      const previo = previos?.[0];
      const guardado = previo?.datos_formulario as Partial<DatosFormulario> | null | undefined;
      // Quien firmó la jornada de 37 horas no se renueva sola: el borrador saldría con la escala y las 48 horas,
      // y la renovación le quitaría en silencio lo que pactó. Se prepara a mano, eligiendo monto y reparto.
      if (guardado?.jornada37Activa) {
        faltan[f.persona_id] = "jornada_37";
        continue;
      }
      const funciones =
        guardado?.funciones && guardado.funciones !== FUNCIONES_PLACEHOLDER
          ? guardado.funciones
          : esAtencionClienta(p.cargo)
            ? FUNCIONES_ATENCION
            : null;
      if (!funciones || !causa?.texto) {
        faltan[f.persona_id] = funciones ? "sin_causa" : "sin_funciones";
        continue;
      }
      const formulario: DatosFormulario = {
        ...camposIniciales(p, sede.nombre, sede.ciudad),
        causa: causa.texto,
        funciones,
        activosLibre: guardado?.activosLibre ?? "",
        sinActivosAdicionales: !guardado?.activosLibre,
      };
      const html = construirContrato({
        tipo: "renovacion",
        nombreDni: dato.nombre_dni,
        documento: p.documento,
        direccion: dato.direccion,
        genero: dato.genero === "masculino" ? "masculino" : dato.genero === "femenino" ? "femenino" : null,
        cargo: p.cargo,
        email: p.email,
        sedeNombre: sede.nombre,
        sedeCodigo: sede.codigo,
        ciudad: sede.ciudad,
        causaObjetivaTexto: causa.texto,
        funcionesTexto: funciones,
        fechaInicio: inicio,
        fechaFin: fin,
        fechaIngresoOriginal: p.fecha_ingreso,
        remuneracionMensual: sueldo,
        cambiosRemuneracion: sueldos?.cambios,
        cobraMovilidad: p.cobra_movilidad,
        movilidadDiaria: tarifaDeSede(p.sede_fisica_id ?? p.sede_base_id),
        bonoOnomastico: bonoOnomastico ?? 0,
        ritVersion: ritVersion ?? "[sin publicar en el sistema]",
        ritFecha: ritFecha ?? "[sin publicar en el sistema]",
        activosPrincipales: ACTIVOS_PRINCIPALES_POR_SEDE[sede.codigo] ?? "",
        activosLibre: formulario.activosLibre,
        adendumTexto: "",
        firmanteNombre: firmante.nombre,
        firmanteDni: firmante.dni,
        firmanteCargo: firmante.cargo,
        practicanteModalidad: null,
        horasSemanalesPactadas: null,
        rmvVigente,
        planCapacitacionTexto: "",
        centroFormacionNombre: null,
        centroFormacionRuc: null,
        centroFormacionDomicilio: null,
        centroFormacionRepresentanteNombre: null,
        centroFormacionRepresentanteCargo: null,
        carreraEspecialidad: null,
        cicloAcademico: null,
        gradoTituloTexto: null,
        areaProyecto: "",
        objetivoFormativoGeneral: "",
        supervisorAsignado: "",
        contratoAnterior: previo?.fecha_fin === f.vence ? { fecha: previo.fecha_inicio, vence: f.vence } : null,
      });
      const { data: id, error } = await supabase.rpc("fn_renovacion_registrar_borrador", {
        p_persona: f.persona_id,
        p_html: html,
        p_datos: formulario,
        p_cargo: p.cargo,
        p_remuneracion: sueldo,
        p_inicio: inicio,
        p_fin: fin,
      });
      if (error) avisar("error", mensajeDeError(error, `preparar la renovación de ${f.persona}`));
      else if (id) hechos += 1;
    }
    setSinTexto(faltan);
    preparando.current = false;
    if (hechos > 0) {
      avisar("ok", `Se ${hechos === 1 ? "preparó 1 borrador" : `prepararon ${hechos} borradores`} de renovación. Revísalos y libéralos en «Renovaciones».`);
      await Promise.all([cargar(), renovaciones.recargar()]);
    }
  }

  function abrirCartaNoRenovacion(f: FilaRenovacion) {
    setFirmaPersonaAbierta(null);
    setFirmaEmpresaAbierta(null);
    setDocumentoAbierto({
      html: cartaNoRenovacion({ nombre: f.persona, sede: f.sede, vence: f.vence, hoy: hoyLima(), firmante: firmante.nombre, cargoFirmante: firmante.cargo }),
      titulo: `Aviso de no renovación - ${f.persona}`,
    });
  }

  // Una vez por visita, cuando la pantalla ya tiene sueldos, datos y firmante cargados.
  const yaPreparo = useRef(false);
  useEffect(() => {
    if (cargando || yaPreparo.current || !renovaciones.filas.some((f) => tocaPreparar(f, hoyLima()))) return;
    yaPreparo.current = true;
    const filas = renovaciones.filas;
    void Promise.resolve().then(() => prepararRenovaciones(filas));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se dispara por lo que llega, no por cada redibujo
  }, [cargando, renovaciones.filas]);

  // `coalesce(sede_fisica, sede_base)` — el mismo criterio de
  // `fn_planilla_calcular` (0166). Leerlo solo de la sede base le imprimía a
  // quien tiene base Central y trabaja en AQP la tarifa de Central, que no
  // existe, y el contrato salía prometiendo S/ 0.00 de movilidad.
  const movilidadTarifa = persona ? tarifaDeSede(persona.sede_fisica_id ?? persona.sede_base_id) : null;

  // ── LO QUE YA TIENE, Y QUE HACE QUE ESTE DOCUMENTO SOBRE ──────────────────
  //
  // El accidente que esto cierra está en el archivo: el 4 de setiembre de 2026
  // la misma persona quedó con DOS convenios idénticos —mismo tipo, mismas
  // fechas, los dos sin firmar—, porque nada en esta pantalla distinguía
  // «generar el suyo» de «generar uno más». Un documento sin firmar no es un
  // documento: es un borrador, y un borrador se corrige, no se duplica. Que
  // haya dos con el mismo periodo no es desorden de archivo — es dos papeles
  // que dicen a la vez qué se le debe a una persona.
  //
  // Los anulados no cuentan: anular es exactamente cómo dice este sistema «este
  // ya no vale» (acá nada se borra, se marca). Y el que se está editando
  // tampoco se cuenta contra sí mismo.
  // El que se acaba de generar tampoco cuenta contra sí mismo: `borrador.id`
  // es su id desde que `generarBorrador` lo guarda, y el formulario sigue
  // mostrando la misma persona/tipo/fechas para poder imprimirlo — sin este
  // descarte, el candado de arriba se disparaba contra el documento que
  // acababa de crear, como si fuera un segundo borrador. `borrador` se pone en
  // null en cuanto se toca cualquier campo (ver el efecto de arriba), así que
  // esto deja de aplicar apenas se intenta generar uno de verdad.
  const vivosDeLaPersona = persona
    ? contratos.filter(
        (c) => c.persona_id === persona.id && !c.anulado_at && c.id !== editando?.id && c.id !== borrador?.id,
      )
    : [];
  // CAMBIO (0430): antes medía `!c.storage_path` («sin escaneo»). Con la firma
  // digital, un contrato puede estar firmado y vigente SIN escaneo — medido
  // así, ese contrato ya firmado se seguía contando como "borrador" y esta
  // pantalla ofrecía editarlo o lo trataba como duplicado de un tipo que en
  // realidad ya estaba cerrado. El criterio real de "sigue siendo un
  // borrador" siempre fue `fecha_firma is null`, el mismo que ya usa el
  // servidor (`fn_contrato_firmado_vigente_de`, 0312).
  const borradoresVivos = vivosDeLaPersona.filter((c) => !c.fecha_firma);
  const borradorMismoTipo = borradoresVivos.find((c) => c.tipo === tipoEfectivo) ?? null;
  // El solape mira TAMBIÉN los firmados: dos papeles que cubren los mismos días
  // son el problema, esté uno firmado o no. El adendum queda fuera por los dos
  // lados — no define un vínculo, MODIFICA el que ya existe, así que se monta
  // sobre su contrato por definición y solaparse es lo que le toca.
  //
  // AL CORREGIR, LA PANTALLA AFLOJA IGUAL QUE EL SERVIDOR, y esto no es un
  // detalle: con dos borradores pisados —el caso que motiva todo esto— cada uno
  // pisa al otro, así que exigir aquí lo mismo que al generar dejaría los dos
  // sin poder arreglarse. La trampa se cerraría justo sobre los datos que esto
  // viene a rescatar, y se descubrió mirándolo en el navegador con los dos
  // convenios delante. `fn_contrato_editar` mide contra los FIRMADOS y nada
  // más; aquí, lo mismo — y "firmado" (0430) es `fecha_firma`, no `storage_path`.
  const candidatosASolape = vivosDeLaPersona.filter(
    (c) => c.tipo !== "adendum" && (!editando || c.fecha_firma !== null),
  );
  const solapado =
    persona && !esAdendum && fechaInicio && (fechaFin || esIndefinido)
      ? (candidatosASolape.find((c) =>
          seSolapan(c.fecha_inicio, c.fecha_fin, fechaInicio, esIndefinido ? null : fechaFin),
        ) ?? null)
      : null;

  /** «Convenio de prácticas del 3/09/2026 al 3/12/2026», para nombrar uno en una frase. */
  function describir(c: ContratoFila): string {
    const t = TIPO_CONTRATO[c.tipo] ?? c.tipo;
    return c.fecha_fin
      ? `${t} del ${formatearFecha(c.fecha_inicio)} al ${formatearFecha(c.fecha_fin)}`
      : `${t} desde el ${formatearFecha(c.fecha_inicio)}`;
  }

  // Un indefinido no exige fechaFin — es justamente lo que no tiene (0347).
  const datosParaGenerar: DatosContrato | null =
    persona &&
    datoPersonal?.nombre_dni &&
    persona.documento &&
    remuneracionDelDocumento !== null &&
    (jornada37Vigente ? distribucion37Editada !== "" && rige37 !== "" : escala !== null) &&
    fechaInicio &&
    (fechaFin || esIndefinido)
      ? {
          tipo: tipoEfectivo,
          nombreDni: datoPersonal.nombre_dni,
          documento: persona.documento,
          direccion: datoPersonal.direccion,
          genero: datoPersonal.genero === "masculino" ? "masculino" : datoPersonal.genero === "femenino" ? "femenino" : null,
          cargo: cargoEditado || persona.cargo || "",
          email: persona.email,
          sedeNombre: sedeNom,
          sedeCodigo: sedeCod,
          ciudad: ciudadFinal,
          causaObjetivaTexto: causaEditada,
          funcionesTexto: funcionesEditadas,
          fechaInicio,
          fechaFin,
          fechaIngresoOriginal: persona.fecha_ingreso,
          remuneracionMensual: remuneracionDelDocumento,
          cambiosRemuneracion: jornada37Vigente ? undefined : sueldos?.cambios,
          jornada37: jornada37Vigente && distribucion37Editada !== "" ? { distribucion: distribucion37Editada, rigeDesde: rige37 } : null,
          cobraMovilidad: persona.cobra_movilidad,
          movilidadDiaria: movilidadTarifa,
          bonoOnomastico: bonoOnomastico ?? 0,
          ritVersion: ritVersion ?? "[sin publicar en el sistema]",
          ritFecha: ritFecha ?? "[sin publicar en el sistema]",
          activosPrincipales: sedeCod ? (ACTIVOS_PRINCIPALES_POR_SEDE[sedeCod] ?? "") : "",
          activosLibre,
          adendumTexto: adendumEditado,
          firmanteNombre: firmante.nombre,
          firmanteDni: firmante.dni,
          firmanteCargo: firmante.cargo,
          practicanteModalidad: modalidadEfectiva,
          horasSemanalesPactadas: horasConvenioNumero,
          rmvVigente,
          planCapacitacionTexto: planCapacitacionEditado,
          centroFormacionNombre: centroFormacionNombreEditado.trim() || null,
          centroFormacionRuc: centroFormacionRucEditado.trim() || null,
          centroFormacionDomicilio: centroFormacionDomicilioEditado.trim() || null,
          centroFormacionRepresentanteNombre: centroFormacionRepresentanteNombreEditado.trim() || null,
          centroFormacionRepresentanteCargo: centroFormacionRepresentanteCargoEditado.trim() || null,
          carreraEspecialidad: carreraEspecialidadEditada.trim() || null,
          cicloAcademico: cicloAcademicoEditado.trim() || null,
          gradoTituloTexto: gradoTituloTextoEditado.trim() || null,
          // Estos cinco van dentro de una frase o de un «Etiqueta: valor» en
          // un solo párrafo. Desde que se escriben en un AreaTexto admiten
          // Enter, y un Enter final —el gesto natural al terminar— salía como
          // «Proyecto ERP , en el puesto» y un campo con solo «⏎» pasaba por
          // lleno. Se aplanan a una línea, igual que se leerán.
          areaProyecto: unaLinea(areaProyectoEditado),
          objetivoFormativoGeneral: unaLinea(objetivoFormativoGeneralEditado),
          supervisorAsignado: unaLinea(supervisorAsignadoEditado),
        }
      : null;

  // Campos que un olvido puede dejar exactamente iguales a como empezaron — y
  // un campo sin tocar no debe poder imprimirse como si fuera una respuesta.
  // Decisión de Felipe (2026-08-19).
  const bloqueos: string[] = [];
  // ── Los dos candados contra el duplicado (0388) ───────────────────────────
  // Van primero: si uno de estos dos habla, ninguno de los de abajo importa —
  // el documento entero sobra. Se dicen igual acá aunque la tarjeta de arriba
  // ya los explique con botones, porque esta lista es la que apaga el botón y
  // la que se lee cuando se llegó al final del formulario sin mirar arriba.
  //
  // Quien manda de verdad no es esto: es `fn_contrato_registrar`, que rechaza
  // lo mismo aunque la llamada no venga de esta pantalla.
  // El candado del borrador duplicado es SOLO al generar: corregir no crea nada,
  // y el otro borrador —que sigue anunciado en la tarjeta de arriba, con su
  // «Anular» al lado— es un problema aparte, no una razón para no poder tocar
  // este.
  if (persona && !editando && borradorMismoTipo) {
    bloqueos.push(
      `${persona.nombres} ya tiene un ${(TIPO_CONTRATO[borradorMismoTipo.tipo] ?? borradorMismoTipo.tipo).toLowerCase()} sin firmar (${describir(borradorMismoTipo)}). Edítalo o anúlalo — no se generan dos.`,
    );
  }
  if (persona && solapado) {
    bloqueos.push(
      `Estas fechas se pisan con un documento que sigue vigente: ${describir(solapado)}${solapado.fecha_firma ? ", ya firmado" : ", sin firmar"}. Cambia las fechas, o anúlalo si ya no vale.`,
    );
  }
  // Estos cuatro son los que dejan `datosParaGenerar` en null: sin ellos el
  // botón se apaga sin ninguna de las líneas rojas de abajo, y quien llena el
  // formulario de la derecha no tiene forma de saber que el problema está en
  // datos que se cargan en OTRA pantalla. Se ven en el resumen (DNI, Nombre
  // legal, Sueldo base vigente) pero un dato en gris no explica que bloquea.
  if (persona && !persona.documento) {
    bloqueos.push("Carga el DNI en Datos personales — sin DNI no se puede generar el contrato.");
  }
  if (persona && !datoPersonal?.nombre_dni) {
    bloqueos.push('Carga el nombre completo (como en el DNI) en Datos personales — sin él no se puede generar el contrato.');
  }
  // El domicilio del trabajador va en la cláusula de identificación de las
  // partes ("...con domicilio en X..."), en el contrato general y en el
  // convenio por igual. Sin este candado se imprimía sin esa frase, sin que
  // nadie lo notara antes de firmar — igual que pasaba con el correo. El
  // adendum no lo necesita: no repite la identificación de las partes.
  if (persona && !esAdendum && !datoPersonal?.direccion) {
    bloqueos.push("Carga el domicilio en Datos personales — el contrato debe consignar el domicilio del trabajador.");
  }
  // El Anexo III (Domicilio Electrónico) fija el correo de LA COLABORADORA o
  // LA PRACTICANTE como domicilio válido para notificaciones — incluida la
  // entrega del RIT en el contrato general. Sin este candado se imprimía
  // como "[completar]" sin que nadie lo notara antes de firmar. El adendum
  // no lo necesita: modifica un contrato que ya lo tiene, no repite anexos.
  if (persona && !esAdendum && !persona.email) {
    bloqueos.push("Carga el correo electrónico en Equipo — el Anexo III (Domicilio Electrónico) lo necesita para notificaciones válidas.");
  }
  // Con la jornada de 37 horas el monto no sale de la escala ni de la ficha: ninguno de estos dos aplica.
  if (persona && !jornada37Vigente && escala === null) {
    bloqueos.push("No se pudo leer la escala salarial con fecha. Recarga la página; si sigue, falta pegar la migración 0635.");
  }
  if (persona && !jornada37Vigente && salarioVigente === null) {
    bloqueos.push("No tiene un sueldo vigente asignado en Equipo — sin sueldo no se puede generar el contrato.");
  }
  // La jornada de 37 horas: lo que el formulario tiene que decir para que el papel salga completo. La
  // distribución y el monto nacen vacíos a propósito (ver su estado); la RMV es la misma que el papel
  // promete en la cláusula 6.1 («nunca será menor»).
  if (persona && jornada37Vigente) {
    if (distribucion37Editada === "") {
      bloqueos.push("Elige cómo se reparten las 37 horas: 6 días, 5 días o 6 o 5 según la semana.");
    }
    const problemaMonto = problemaConLaRemuneracion37(remuneracion37Numero, rmvVigente);
    if (problemaMonto) bloqueos.push(problemaMonto);
    if (fechaInicio && rige37 < fechaInicio) {
      bloqueos.push("La fecha desde la que rige la jornada de 37 horas no puede ser anterior al inicio del contrato.");
    }
    if (!esIndefinido && fechaFin && rige37 > fechaFin) {
      bloqueos.push("La fecha desde la que rige la jornada de 37 horas es posterior al fin del contrato: nunca llegaría a aplicarse.");
    }
  }
  if (persona && !fechaInicio) {
    bloqueos.push("Elige la fecha de inicio.");
  }
  if (persona && !esIndefinido && !fechaFin) {
    bloqueos.push("Elige la fecha de fin.");
  }
  // El input ya trae `min={fechaInicio}`, pero eso no borra un valor que
  // quedó cargado ANTES de mover la fecha de inicio — hace falta el mismo
  // candado acá, con un mensaje que diga cuál de las dos fechas está mal (el
  // error del servidor no lo dice).
  if (persona && !esIndefinido && fechaInicio && fechaFin && fechaFin < fechaInicio) {
    bloqueos.push("La fecha de fin no puede ser anterior a la fecha de inicio.");
  }
  if (persona && esAdendum && adendumEditado.trim() === "") {
    bloqueos.push("Escribe qué se modifica del contrato vigente.");
  }
  // Igualdad exacta contra el relleno NO basta: borrar el textarea —el gesto
  // natural antes de escribir— deja "" , que no es el placeholder, y el Anexo I
  // salía en blanco. Un anexo de funciones vacío es el que se cita («la función
  // 14 del Anexo I») el día que haya que sustentar un incumplimiento.
  if (persona && !esAdendum && !esConvenio && (funcionesEditadas.trim() === FUNCIONES_PLACEHOLDER || funcionesEditadas.trim() === "")) {
    bloqueos.push('Completa "Funciones del cargo" — está vacío o sigue con el texto de relleno.');
  }
  // La causa objetiva arranca con una nota dirigida a quien usa el panel. Esa
  // nota entra TAL CUAL a la cláusula PRIMERA (`<p>${d.causaObjetivaTexto}</p>`):
  // un contrato firmado que lleva dentro «[REVISAR antes de imprimir…]» no solo
  // queda en ridículo, debilita justo la cláusula que sustenta la modalidad
  // temporal ante una inspección. Ni un convenio ni un indefinido usan
  // `causaObjetivaTexto` (no tienen causa objetiva — uno no es contrato de
  // trabajo, el otro no es modalidad temporal), así que esta nota de relleno
  // no es asunto suyo. Un adendum tampoco: no imprime la causa ni tiene el paso
  // donde quitarla, y hasta el 2026-12-19 esta línea no dejaba generar ninguno.
  if (persona && !esAdendum && !esConvenio && !esIndefinido && causaEditada.includes("[REVISAR")) {
    bloqueos.push("Revisa y quita la nota «[REVISAR antes de imprimir…]» de la causa objetiva.");
  }
  // Un beneficio con monto es un monto REAL o no se imprime. Sin tarifa vigente
  // el contrato decía «asignación diaria de movilidad (S/ 0.00)», que promete
  // por escrito un beneficio de cero. Un convenio no pasa por estos dos frenos
  // porque no imprime ningún monto: la practicante cobra movilidad (0397) y el
  // bono de onomástico (0518/0520), pero su convenio solo los nombra como
  // beneficios voluntarios, sin cifra («Beneficios adicionales voluntarios»).
  // Con la jornada de 37 horas el papel dice que NO hay movilidad ni bono: no hay monto que imprimir, y
  // exigir una tarifa publicada bloquearía un contrato que no la usa.
  if (persona && !esAdendum && !esConvenio && !jornada37Vigente && persona.cobra_movilidad && movilidadTarifa === null) {
    bloqueos.push("No hay tarifa de movilidad vigente para su sede: publícala antes de generar el contrato.");
  }
  if (persona && !esAdendum && !esConvenio && !jornada37Vigente && !(bonoOnomastico && bonoOnomastico > 0)) {
    bloqueos.push("No hay monto vigente del bono de onomástico: publícalo antes de generar el contrato.");
  }
  // Las dos exclusiones de pago que el texto no sabe describir todavía. El
  // contrato les promete jornada de 48 h con sobretiempo al 25 %/35 % y pago
  // proporcional a las horas; a personal de dirección la ley lo excluye
  // (art. 5, D.S. 007-2002-TR) y a sueldo fijo su pago no depende de horas.
  // Se bloquea en vez de improvisar un texto: un contrato es para firmarlo.
  // Un convenio nunca declara jornada de 48h fija con sobretiempo — su
  // cláusula de jornada ya depende de la modalidad, no de estos dos flags.
  if (persona && !esAdendum && !esConvenio && persona.personal_direccion) {
    bloqueos.push("Está marcada como personal de dirección: el texto de jornada y sobretiempo no le corresponde. Revísalo con criterio legal antes de generar.");
  }
  if (persona && !esAdendum && !esConvenio && persona.sueldo_fijo) {
    bloqueos.push("Cobra sueldo fijo: la cláusula de remuneración proporcional a las horas no le corresponde. Revísalo con criterio legal antes de generar.");
  }
  // CAMBIO — el Anexo IV se imprime igual para un convenio (contrato-texto.ts
  // incluye anexoIV(d, "LA PRACTICANTE") también ahí), con el mismo fallback
  // silencioso a "no tiene activos adicionales" si el campo llega vacío. Antes
  // esta validación excluía `esConvenio` a propósito, así que ese texto se
  // podía imprimir sin que nadie lo hubiera confirmado.
  if (persona && !esAdendum && activosLibre.trim() === "" && !sinActivosAdicionales) {
    bloqueos.push("Marca la casilla de activos, o completa el ajuste específico del Anexo IV.");
  }
  // ── Lo que sí exige un convenio, y nada de lo anterior sabe pedir ─────────
  if (persona && esConvenio && planCapacitacionEditado.trim() === "") {
    bloqueos.push("Completa el plan de capacitación específico — un convenio no tiene funciones, tiene un plan de capacitación (Ley 28518, art. 15).");
  }
  if (persona && esConvenio && modalidadEfectiva === null) {
    bloqueos.push(
      persona.tipo_vinculo === "practicante"
        ? "Asígnale modalidad (preprofesional o profesional) en Equipo antes de generar su convenio — decide su jornada máxima (30h/48h)."
        : "Elige la modalidad (preprofesional o profesional) — decide su jornada máxima (30h/48h).",
    );
  }
  // CAMBIO (auditoría 2026-09-14, hallazgo #1): antes exigía SIEMPRE una RMV
  // completa, para cualquier modalidad. El artículo 45 de la Ley 28518 compara
  // contra "la jornada máxima prevista para CADA modalidad formativa" — 30h
  // para preprofesional (art. 44), no 48h — y solo prorratea a quien trabaja
  // MENOS que el tope de SU propia modalidad. Mismo cálculo que hace el texto
  // del convenio (`documentoConvenio`, contrato-texto.ts) para no poder
  // decirse a sí mismo dos cosas distintas.
  if (
    persona &&
    esConvenio &&
    modalidadEfectiva === "preprofesional" &&
    horasConvenioEditadas.trim() !== "" &&
    !(Number(horasConvenioEditadas) > 0 && Number(horasConvenioEditadas) <= 30)
  ) {
    bloqueos.push("Las horas semanales pactadas deben ser un número mayor que 0 y hasta 30 — el tope de la modalidad preprofesional (art. 44, Ley 28518).");
  }
  const pisoSubvencion =
    modalidadEfectiva === "preprofesional" && horasConvenioNumero !== null && rmvVigente !== null
      ? (rmvVigente * horasConvenioNumero) / 30
      : rmvVigente;
  if (persona && esConvenio && salarioVigente !== null && pisoSubvencion !== null && salarioVigente < pisoSubvencion) {
    bloqueos.push(
      horasConvenioNumero !== null && horasConvenioNumero < 30
        ? `La subvención (S/ ${salarioVigente.toFixed(2)}) está por debajo del piso proporcional a sus ${horasConvenioNumero} horas semanales pactadas (S/ ${pisoSubvencion.toFixed(2)} de la RMV vigente) — Ley 28518, art. 45.`
        : `La subvención (S/ ${salarioVigente.toFixed(2)}) está por debajo de la RMV vigente (S/ ${pisoSubvencion.toFixed(2)}) — Ley 28518, art. 45: le corresponde completa a quien cumple la jornada máxima de su modalidad.`,
    );
  }
  // Estos campos no tenían bloqueo (hallazgo #11, auditoría 2026-09-03/04):
  // vacíos, `contrato-texto.ts` los imprime tal cual como «[completar]» dentro
  // de una cláusula real del convenio o del Anexo I — no en un aparte, sino en
  // el cuerpo que las partes firman. `gradoTituloTexto` queda afuera a
  // propósito: su propia etiqueta en el formulario lo marca "referencial", no
  // una declaración que el centro de formación firme.
  if (persona && esConvenio && modalidadEfectiva === "preprofesional") {
    if (centroFormacionNombreEditado.trim() === "") {
      bloqueos.push("Completa la razón social del centro de formación.");
    }
    if (centroFormacionRucEditado.trim() === "") {
      bloqueos.push("Completa el RUC del centro de formación.");
    }
    if (centroFormacionDomicilioEditado.trim() === "") {
      bloqueos.push("Completa el domicilio del centro de formación.");
    }
    if (centroFormacionRepresentanteNombreEditado.trim() === "") {
      bloqueos.push("Completa el nombre del representante del centro de formación.");
    }
    if (centroFormacionRepresentanteCargoEditado.trim() === "") {
      bloqueos.push("Completa el cargo del representante del centro de formación.");
    }
    if (carreraEspecialidadEditada.trim() === "") {
      bloqueos.push("Completa la carrera / especialidad de la practicante.");
    }
    if (cicloAcademicoEditado.trim() === "") {
      bloqueos.push("Completa el ciclo académico de la practicante.");
    }
  }
  if (persona && esConvenio && areaProyectoEditado.trim() === "") {
    bloqueos.push("Completa el área / proyecto de destino (Anexo I).");
  }
  if (persona && esConvenio && objetivoFormativoGeneralEditado.trim() === "") {
    bloqueos.push("Completa el objetivo formativo general del Anexo I.");
  }
  if (persona && esConvenio && supervisorAsignadoEditado.trim() === "") {
    bloqueos.push("Completa el/la supervisor(a) asignado(a) del Anexo I.");
  }
  // La ciudad no bloquea —el documento lo dice en su propio texto— pero avisar
  // acá evita descubrirlo recién al leer el PDF impreso.
  if (persona && !ciudadFinal) {
    bloqueos.push("Escribe la ciudad donde se firma el contrato.");
  }
  // EL TOPE DE LA MODALIDAD. Desde el 2026-12-18 el contrato no nombra
  // modalidad («sujeto a modalidad», art. 72 — ver `contrato-texto.ts`), pero
  // si alguien lo encuadrara en una, la de inicio o incremento (art. 57)
  // tiene un máximo de TRES años; el art. 74 pone cinco al conjunto de
  // contratos sujetos a modalidad con el mismo empleador. Pasado el tope, el
  // art. 77 desnaturaliza el vínculo a indefinido POR LEY, sin que nadie lo
  // decida y sin que nada en el sistema lo dijera: `fn_contratos_desnaturalizados`
  // solo mira quien marcó DESPUÉS de su fecha de fin, no la acumulación.
  //
  // Avisa, no bloquea: renovar pasado el tope puede ser una decisión tomada a
  // sabiendas, y quien la tome tiene que verlo escrito antes de firmar.
  const avisos: string[] = [];
  if (persona && !esAdendum && !esConvenio && !esIndefinido && fechaFin) {
    const anios = (new Date(`${fechaFin}T00:00:00`).getTime() - new Date(`${persona.fecha_ingreso}T00:00:00`).getTime()) / 31_557_600_000;
    if (anios > 5) {
      avisos.push(`Al terminar este contrato acumularía ${anios.toFixed(1)} años a plazo fijo, sobre el tope de CINCO del artículo 74. El vínculo quedaría desnaturalizado a indefinido por el artículo 77.`);
    } else if (anios > 3) {
      avisos.push(`Al terminar este contrato acumularía ${anios.toFixed(1)} años a plazo fijo. El contrato no nombra modalidad, pero si se le encuadrara en una, la de inicio o incremento tiene un tope de TRES años y la de reconversión de DOS. Revísalo con el contador antes de firmar.`);
    }
  }
  // El tope del convenio (12 meses continuos, Ley 28518 art. 30 y ss.) tiene
  // una excepción legal real —que el centro de formación determine una
  // extensión mayor— que este sistema no puede verificar solo. Avisa, no
  // bloquea: mismo criterio que ya eligió la 0324 para la jornada 30h/48h
  // ("Dynamic avisa, nunca sanciona solo").
  //
  // CAMBIO (auditoría 2026-09-14): antes medía solo la duración de ESTE
  // tramo (`fechaFin - fechaInicio`), así que una renovación corta después de
  // convenios anteriores largos salía "dentro del tope" aunque lo acumulado
  // ya lo hubiera pasado — el mismo defecto que el tablero (0336) ya había
  // cerrado, pero sin que este aviso lo heredara. Ahora usa la misma fórmula
  // que `fn_contratos_tablero`: el tope se mide desde `fecha_ingreso`, no
  // desde el inicio de este convenio puntual.
  if (persona && esConvenio && fechaFin) {
    const tope = topeConvenioDoceMeses(persona.fecha_ingreso);
    if (fechaFin > tope) {
      avisos.push(`La fecha de fin (${formatearFecha(fechaFin)}) supera el tope legal de doce meses continuos desde su ingreso (${formatearFecha(persona.fecha_ingreso)} → tope ${formatearFecha(tope)}), el mismo cálculo que usa el tablero. Solo es válido si el centro de formación sustenta por escrito una extensión mayor (Ley 28518, art. 30) — de lo contrario, arriesga desnaturalización.`);
    }
  }

  /**
   * El nombre del PDF de lo que sale del GENERADOR (recién generado o recién
   * corregido). Solo ahí la persona y el tipo del formulario son los del
   * documento; un contrato abierto desde el archivo trae los suyos
   * (`abrirGenerado`).
   */
  function tituloDelGenerador(tipoDocumento: string): string | null {
    return persona
      ? nombreDelPdfDeContrato({ persona: `${persona.nombres} ${persona.apellidos}`, tipo: tipoDocumento, fechaInicio })
      : null;
  }

  async function generarBorrador() {
    if (!datosParaGenerar || !persona) {
      avisar(
        "error",
        "Faltan datos para generar el contrato: revisa DNI, nombre legal (Ficha personal), sueldo vigente y las fechas.",
      );
      return;
    }
    if (bloqueos.length > 0) {
      avisar("error", bloqueos[0]);
      return;
    }
    setGenerando(true);
    const html = construirContrato(datosParaGenerar);
    const { data: id, error } = await supabase.rpc("fn_contrato_registrar", {
      p_persona_id: persona.id,
      p_tipo: datosParaGenerar.tipo,
      p_cargo: datosParaGenerar.cargo,
      p_sede_id: persona.sede_base_id,
      p_remuneracion_mensual: datosParaGenerar.remuneracionMensual,
      p_fecha_inicio: fechaInicio,
      // Un indefinido nunca lleva fecha de fin (0347) — fn_contrato_registrar
      // la rechaza si no es null para ese tipo.
      p_fecha_fin: esIndefinido ? null : fechaFin,
      // La jornada de un contrato de trabajo es siempre 48h (ver
      // contrato-texto.ts); no hay un número calculado del horario que
      // guardar acá. Solo el convenio preprofesional declara algo distinto de
      // su tope de modalidad (auditoría 2026-09-14, hallazgo #1) — y solo
      // cuando de verdad se pactó menos: `null` sigue significando "a su
      // jornada completa", igual que antes de este campo.
      // La jornada de 37 horas NO se escribe aquí: `horas_semanales` solo se llena en los convenios (0584) y
      // quien la leyera como «es un convenio» se confundiría. La variante vive en `p_datos_formulario`.
      p_horas_semanales: esConvenio ? horasConvenioNumero : null,
      p_documento_html: html,
      // La foto de lo tecleado, para poder reabrir este borrador y corregirlo
      // (0388) en vez de generar otro al lado.
      p_datos_formulario: camposActuales(),
    });
    setGenerando(false);
    if (error || !id) {
      avisar("error", mensajeDeError(error, "generar el contrato"));
      return;
    }
    // Identificar a la persona como practicante nace AQUÍ, al generar el
    // convenio — no al firmarlo. Solo aplica cuando la modalidad se eligió a
    // mano (la ficha todavía no dice tipo_vinculo=practicante): si ya lo dice,
    // `modalidadManualEditada` ni se muestra y esto no tiene nada que hacer.
    // Usa las mismas funciones guardián de Equipo (0324), así que el cambio
    // queda auditado en correcciones_auditoria igual que uno hecho a mano.
    let avisoModalidad = "";
    if (datosParaGenerar.tipo === "convenio_practicas" && aplicarModalidadFicha && modalidadManualEditada) {
      const { error: errorVinculo } = await supabase.rpc("fn_set_tipo_vinculo", {
        p_persona_id: persona.id,
        p_tipo: "practicante",
      });
      const { error: errorModalidad } = errorVinculo
        ? { error: errorVinculo }
        : await supabase.rpc("fn_set_practicante_modalidad", {
            p_persona_id: persona.id,
            p_modalidad: modalidadManualEditada,
          });
      avisoModalidad = errorVinculo || errorModalidad
        ? ` Ojo: no se pudo aplicar la modalidad a su ficha (${mensajeDeError(errorVinculo ?? errorModalidad, "actualizar Equipo")}) — hazlo a mano en Equipo.`
        : ` Se marcó a ${persona.nombres} ${persona.apellidos} como practicante ${modalidadManualEditada} en su ficha, así que Incidencias ya avisa contra su tope de horas.`;
    }
    // Se abre en el visor, que desde el 2026-09-08 es el único sitio donde se
    // ve un contrato. Sin firma del colaborador: acaba de nacer, nadie la ha
    // confirmado todavía.
    setFirmaPersonaAbierta(null);
    setFirmaEmpresaAbierta(null);
    const titulo = tituloDelGenerador(datosParaGenerar.tipo);
    setDocumentoAbierto({ html, titulo });
    setBorrador({ id: id as string, html, titulo });
    await cargar();
    avisar(
      "ok",
      `Borrador generado. Revísalo, imprímelo y fírmalo; después sube el escaneo desde el historial.${avisoModalidad}`,
    );
  }

  /**
   * Abre un borrador para corregirlo EN SU SITIO, sin generar otro.
   *
   * Solo un borrador. Un contrato con escaneo firmado NO se edita nunca: lo que
   * vale es el papel que las dos partes firmaron, y cambiarle el texto por
   * detrás dejaría al sistema diciendo una cosa y al archivador otra. Para
   * corregir algo firmado están las dos puertas de siempre — el adendum, que
   * modifica sin negar, y la anulación con motivo. `fn_contrato_editar` lo
   * rechaza igual aunque alguien llegue por otro camino.
   */
  async function empezarEdicion(c: ContratoFila) {
    const { data, error } = await supabase
      .from("contratos_generados")
      .select("datos_formulario")
      .eq("id", c.id)
      .maybeSingle();
    if (error || !data) {
      avisar("error", mensajeDeError(error, "abrir el borrador"));
      return;
    }
    const foto = (data as { datos_formulario: DatosFormulario | null }).datos_formulario;
    const p = personas.find((x) => x.id === c.persona_id);
    if (!p) {
      avisar("error", "Esa persona ya no está activa: su borrador no se puede editar.");
      return;
    }

    setDocumentoAbierto(null);
    setBorrador(null);
    setGeneradorAbierto(true);
    // `editando` se fija ANTES que `personaId`/`tipo` en el mismo lote, así que
    // los dos efectos de repoblado ya lo ven puesto y se apartan.
    setEditando(c);
    setEdicionSinFoto(foto === null);
    setPersonaId(c.persona_id);
    setTipo(c.tipo as "nuevo" | "renovacion" | "adendum" | "convenio_practicas" | "indefinido");
    setFechaInicio(c.fecha_inicio);
    setFechaFin(c.fecha_fin ?? "");
    aplicarCampos(
      foto ??
        camposIniciales(
          p,
          p.sede_base_id ? (sedeNombreMap.get(p.sede_base_id) ?? "") : "",
          p.sede_base_id ? (sedeCiudadMap.get(p.sede_base_id) ?? null) : null,
        ),
    );
    avisar("ok", "Borrador abierto para editar. Al guardar se reemplaza su texto — no se crea otro.");
  }

  /** Sale del modo edición y deja el formulario limpio, sin persona elegida. */
  function cancelarEdicion() {
    setEditando(null);
    setEdicionSinFoto(false);
    setPersonaId("");
    setBorrador(null);
    setDocumentoAbierto(null);
    setGeneradorAbierto(false);
  }

  async function guardarEdicion() {
    if (!editando || !datosParaGenerar || !persona) {
      avisar("error", "Faltan datos para guardar: revisa DNI, nombre legal, sueldo vigente y las fechas.");
      return;
    }
    if (bloqueos.length > 0) {
      avisar("error", bloqueos[0]);
      return;
    }
    setGuardandoEdicion(true);
    const html = construirContrato(datosParaGenerar);
    // `fn_contrato_editar` (0388) no recibe `p_horas_semanales` — cambiarle la
    // firma es una migración, fuera del alcance acordado para el hallazgo #1
    // (auditoría 2026-09-14). El texto que se reimprime SÍ queda correcto
    // (`html` ya usa las horas de `datosParaGenerar`) y `datos_formulario` SÍ
    // guarda el número tecleado para la próxima vez que se reabra o se reuse
    // — lo único que no se actualiza es la columna `contratos_generados.
    // horas_semanales`, que hoy no lee nadie más. Si el día de mañana algo
    // más empieza a leerla, esto necesita su propia migración.
    const { error } = await supabase.rpc("fn_contrato_editar", {
      p_id: editando.id,
      p_tipo: datosParaGenerar.tipo,
      p_cargo: datosParaGenerar.cargo,
      p_remuneracion_mensual: datosParaGenerar.remuneracionMensual,
      p_fecha_inicio: fechaInicio,
      p_fecha_fin: esIndefinido ? null : fechaFin,
      p_documento_html: html,
      p_datos_formulario: camposActuales(),
    });
    setGuardandoEdicion(false);
    if (error) {
      avisar("error", mensajeDeError(error, "guardar el borrador"));
      return;
    }
    setEditando(null);
    setEdicionSinFoto(false);
    setPersonaId("");
    // Igual que al generar: el aviso dice «vuelve a imprimirlo», así que el
    // documento corregido se abre en el visor en vez de mandar a buscarlo al
    // archivo. Sin firma del colaborador: si alguna vez la confirmó, ese
    // contrato ya no sería un borrador y no se estaría corrigiendo.
    setFirmaPersonaAbierta(null);
    setFirmaEmpresaAbierta(null);
    setDocumentoAbierto({ html, titulo: tituloDelGenerador(datosParaGenerar.tipo) });
    await cargar();
    avisar("ok", "Borrador corregido. Vuelve a imprimirlo antes de firmarlo — el anterior ya no vale.");
  }

  function imprimir() {
    window.print();
  }

  function abrirSubida(id: string) {
    setSubiendoPara(id);
    setArchivo(null);
    setFechaFirma(hoyLima());
    // Quien está de prueba y firma su contrato de trabajo PASA a Planilla: la casilla nace marcada
    // (es lo que casi siempre se quiere) y se puede desmarcar. Nace marcada y no vacía por la misma
    // razón que una fecha: un default que obliga a acordarse es donde se olvida.
    const c = contratos.find((x) => x.id === id);
    const enPrueba = c ? personas.find((p) => p.id === c.persona_id)?.tipo_vinculo === "prueba" : false;
    setPasarAPlanilla(enPrueba && c !== undefined && c.fecha_firma === null && TIPOS_QUE_PASAN_A_PLANILLA.has(c.tipo));
  }

  async function guardarFirma() {
    if (!subiendoPara) return;
    // Se lee ANTES de llamar al servidor: después de `cargar()` el contrato
    // ya viene con el escaneo puesto, y el mensaje de abajo necesita saber
    // cómo estaba ANTES de esta acción.
    const yaFirmado = contratos.find((c) => c.id === subiendoPara)?.fecha_firma != null;
    if (!archivo) {
      avisar("error", "Falta el escaneo firmado.");
      return;
    }
    if (archivo.size > MAX_BYTES) {
      avisar("error", `"${archivo.name}" pesa ${(archivo.size / 1048576).toFixed(1)} MB y el máximo es 50 MB.`);
      return;
    }
    if (!fechaFirma) {
      avisar("error", "Indica en qué fecha se firmó.");
      return;
    }
    // Nada comparaba `fechaFirma` contra la vigencia del propio documento
    // (hallazgo de la auditoría 2026-09-14): un tipeo de año quedaba
    // guardado tal cual, sin ninguna señal. Un mes de margen antes del
    // inicio cubre el caso normal —firmar unos días antes de empezar—; después
    // del fin, ninguno: firmar un documento después de su propio término no
    // tiene un caso legítimo que este sistema conozca.
    const contratoASubir = contratos.find((c) => c.id === subiendoPara);
    if (contratoASubir && fechaFirma < sumarDias(contratoASubir.fecha_inicio, -30)) {
      avisar(
        "error",
        `La fecha de firma (${formatearFecha(fechaFirma)}) es más de un mes anterior al inicio del documento (${formatearFecha(contratoASubir.fecha_inicio)}). Revisa que sea la fecha correcta.`,
      );
      return;
    }
    if (contratoASubir?.fecha_fin && fechaFirma > contratoASubir.fecha_fin) {
      avisar(
        "error",
        `La fecha de firma (${formatearFecha(fechaFirma)}) es posterior al término del documento (${formatearFecha(contratoASubir.fecha_fin)}). Revisa que sea la fecha correcta.`,
      );
      return;
    }

    setGuardandoFirma(true);
    const ext = archivo.name.split(".").pop()?.toLowerCase() ?? "bin";
    const ruta = `contratos/${subiendoPara}.${ext}`;
    setProgreso(0);
    const fallo = await subirArchivoConProgreso(supabase, "contratos", ruta, archivo, setProgreso);
    setProgreso(null);
    if (fallo) {
      setGuardandoFirma(false);
      avisar("error", `El archivo no subió (${fallo}). Vuelve a intentarlo.`);
      return;
    }
    const { error } = await supabase.rpc("fn_contrato_registrar", {
      p_id: subiendoPara,
      p_storage_path: ruta,
      p_fecha_firma: fechaFirma,
    });
    setGuardandoFirma(false);
    if (error) {
      avisar("error", mensajeDeError(error, "registrar la firma"));
      return;
    }
    // PASAR A PLANILLA. Son dos llamadas (registrar la firma y cambiar el vínculo): si la segunda
    // falla, el contrato ya está firmado y NO se deshace — se dice claro y la persona sigue en la
    // Bandeja como «toca decidir», así que no se pierde. No se tocó `fn_contrato_registrar` (13
    // argumentos, muy usada) para hacerlas atómicas; ver docs/estado.md.
    let pasoAPlanilla = false;
    if (pasarAPlanilla && contratoASubir) {
      const { error: ePasa } = await supabase.rpc("fn_set_tipo_vinculo", { p_persona_id: contratoASubir.persona_id, p_tipo: "planilla" });
      if (ePasa) {
        avisar(
          "error",
          `La firma quedó registrada, pero no se pudo pasar a ${contratoASubir.persona} de «Preselección» a «Planilla»: ${mensajeDeError(ePasa, "cambiar el vínculo")} Hazlo desde Equipo.`,
        );
      } else {
        pasoAPlanilla = true;
      }
    }
    setSubiendoPara(null);
    await cargar();
    avisar(
      "ok",
      pasoAPlanilla
        ? `Contrato firmado registrado. ${contratoASubir?.persona} pasó de «Preselección» a «Planilla»: desde ahora cobra la asignación familiar.`
        : yaFirmado
          ? "Escaneo de respaldo guardado. La fecha de firma sigue siendo la de la firma digital."
          : "Contrato firmado registrado. La fecha de vencimiento de la persona se actualizó.",
    );
  }

  async function anular() {
    if (!anulando) return;
    if (motivoAnular.trim().length < 3) {
      avisar("error", "Escribe por qué se anula.");
      return;
    }
    const { error } = await supabase.rpc("fn_contrato_anular", { p_id: anulando, p_motivo: motivoAnular.trim() });
    if (error) {
      avisar("error", mensajeDeError(error, "anular el contrato"));
      return;
    }
    // Si lo que se acaba de anular es justo lo que se estaba editando, el
    // formulario deja de tener sujeto: se sale de la edición en vez de guardar
    // cambios sobre un documento que ya no vale.
    if (editando?.id === anulando) cancelarEdicion();
    setAnulando(null);
    setMotivoAnular("");
    await cargar();
    avisar("ok", "Contrato anulado. Sigue guardado en el historial.");
  }

  /**
   * Abre el texto CONGELADO de un contrato ya generado, para volver a verlo o
   * reimprimirlo. Se lee de la base y no se regenera: reconstruirlo con los
   * datos de hoy daría otro documento —el sueldo o el cargo pueden haber
   * cambiado— y el que vale es el que se imprimió y se firmó.
   */
  async function abrirGenerado(c: ContratoFila) {
    const { data, error } = await supabase
      .from("contratos_generados")
      .select("documento_html, firma_persona, firma_empresa")
      .eq("id", c.id)
      .maybeSingle();
    if (error || !data) {
      avisar("error", mensajeDeError(error, "abrir el contrato"));
      return;
    }
    const fila = data as { documento_html: string; firma_persona: string | null; firma_empresa: string | null };
    // El nombre del PDF sale de la fila de ESTE contrato, nunca del generador:
    // abrir el de Pepe con Carla elegida allá lo guardaba como «Carla …».
    setDocumentoAbierto({
      html: fila.documento_html,
      titulo: nombreDelPdfDeContrato({ persona: c.persona, tipo: c.tipo, fechaInicio: c.fecha_inicio }),
    });
    setFirmaPersonaAbierta(fila.firma_persona);
    setFirmaEmpresaAbierta({ imagen: fila.firma_empresa });
  }

  /**
   * Anota que se entregó la copia. `fn_contrato_marcar_tramite` todavía
   * acepta 'mtpe' (columna que se deja sin borrar, 0470), pero la pantalla ya
   * no ofrece marcarlo: comunicar el contrato al MTPE dejó de ser trámite de
   * nadie desde el D. Leg. 1246.
   */
  async function marcarTramite(id: string, tramite: "copia") {
    const { error } = await supabase.rpc("fn_contrato_marcar_tramite", {
      p_id: id,
      p_tramite: tramite,
      p_fecha: hoyLima(),
    });
    if (error) {
      avisar("error", mensajeDeError(error, "anotar el trámite"));
      return;
    }
    await cargar();
    avisar(
      "ok",
      tramite === "copia"
        ? "Anotada la entrega de copia a la colaboradora."
        : "Anotada la comunicación a la Autoridad Administrativa de Trabajo.",
    );
  }

  async function verDocumento(path: string) {
    const fallo = await abrirArchivoFirmado(supabase, "contratos", path);
    if (fallo) avisar("error", fallo);
  }

  /**
   * El menú "•••" de una fila de la tabla compacta. Cada opción llama a una
   * función que YA EXISTÍA (abrirGenerado, empezarEdicion, verDocumento,
   * abrirSubida, setDetalleId, setAnulando) — este menú no agrega ninguna
   * acción nueva, solo las agrupa: antes eran enlaces de texto sueltos por
   * fila en la sección "Archivo", ver más abajo.
   *
   * "Descargar" no es una acción nueva tampoco: es `verDocumento`, la misma
   * que antes decía "Ver escaneo" — abre el PDF/imagen firmado que se subió,
   * y desde ahí el navegador lo guarda. No hay, hoy, una función de servidor
   * distinta para "descargar el borrador sin firmar": eso se resuelve
   * imprimiendo a PDF desde "Ver / imprimir", como ya era.
   */
  function accionesContrato(c: ContratoFila) {
    const anulado = Boolean(c.anulado_at);
    return (
      <Menu
        trigger={({ alternar }) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              alternar();
            }}
            aria-label={`Más acciones para ${c.persona}`}
            className="rounded-control px-2 py-1 text-taupe transition-colors duration-150 hover:bg-sand/60 hover:text-tinta"
          >
            •••
          </button>
        )}
      >
        <MenuItem onClick={() => abrirGenerado(c)}>Ver / imprimir</MenuItem>
        {!anulado && !c.fecha_firma && <MenuItem onClick={() => empezarEdicion(c)}>Editar</MenuItem>}
        {!anulado && c.storage_path && (
          <MenuItem onClick={() => verDocumento(c.storage_path!)}>Descargar</MenuItem>
        )}
        {!anulado && !c.storage_path && (
          <MenuItem onClick={() => abrirSubida(c.id)}>
            {c.fecha_firma ? "Adjuntar escaneo de respaldo" : "Subir documento firmado"}
          </MenuItem>
        )}
        <MenuItem onClick={() => setDetalleId(c.id)}>Ver historial</MenuItem>
        {!anulado && (
          <MenuItem variante="peligro" onClick={() => setAnulando(c.id)}>
            Anular
          </MenuItem>
        )}
      </Menu>
    );
  }

  /**
   * El botón visible de cada fila de la lista por urgencia: la acción que ESA banda pide, para no
   * esconderla en el menú «•••» (que sigue teniendo lo demás). Ninguna es acción nueva: «Renovar» abre
   * el mismo generador que «Generar», con la persona y el tipo ya puestos; «Subir firmado» y
   * «Copia entregada» son las funciones de siempre. Las filas «al día» no llevan botón: no hay nada
   * que hacer hoy. `principalDe` (arriba, pura) dice cuál toca; esta la ejecuta.
   */
  function ejecutarPrincipal(clave: ClavePrincipal, personaIdFila: string, c: ContratoFila, tipoFila: typeof tipo) {
    if (clave === "renovar") {
      setPersonaId(personaIdFila);
      setTipo(tipoFila === "nuevo" ? "renovacion" : tipoFila);
      irAlGenerador();
    } else if (clave === "subir") {
      abrirSubida(c.id);
    } else {
      void marcarTramite(c.id, "copia");
    }
  }

  /**
   * "+ Nuevo documento" y "Generar" (cuando alguien del tablero no tiene
   * contrato todavía) llevan los dos al mismo sitio: el generador, mostrado
   * como su propia pantalla — ver `generadorAbierto`.
   */
  function irAlGenerador() {
    setGeneradorAbierto(true);
  }

  function limpiarFiltros() {
    setBusca("");
    setFiltroSede("");
    setFiltroTipo("");
    setFiltroEstado("pendientes");
    setBandaElegida(null);
  }

  // Escape cierra el modal del documento, igual que en `components/ui/modal`.
  // Este no usa ese componente porque el suyo es de ancho fijo y no sabe nada
  // de impresión, y acá lo que se abre se manda a papel.
  useEffect(() => {
    if (!documentoAbierto) return;
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDocumentoAbierto(null);
    };
    document.addEventListener("keydown", alPulsar);
    return () => document.removeEventListener("keydown", alPulsar);
  }, [documentoAbierto]);

  // El PDF se nombra por el documento ABIERTO en el visor —el único que se
  // imprime—, no por la persona elegida en el generador. Sin visor abierto no
  // hay nada que imprimir y el título queda el del sitio.
  useTituloDocumento(documentoAbierto?.titulo ?? null);

  if (rol === null || cargando) {
    return (
      <main className="p-6">
        <Cargando />
      </main>
    );
  }
  if (!puede) {
    return (
      <main className="p-6">
        <p className="max-w-md rounded-lg bg-rojo/10 px-4 py-3 text-sm text-rojo">
          Solo administradores y líderes pueden generar contratos.
        </p>
      </main>
    );
  }

  // Solo quien necesita algo. Un tablero donde casi todas las filas dicen «al
  // día» enseña a ignorarlo — mismo criterio que el tablero de Documentación,
  // que oculta a quien no tiene nada pendiente.
  const pendientes = tablero.filter((f) => f.estado !== "ok");

  // El buscador. Con el campo vacío pasa todo, así que la pantalla sin filtrar
  // es exactamente la de antes.
  const filtro = sinTildes(busca.trim());
  const coincide = (texto: string | null | undefined) =>
    filtro === "" || sinTildes(texto ?? "").includes(filtro);
  const pendientesVisibles = pendientes.filter((f) => coincide(f.persona) || coincide(f.sede));

  // Cuántos son de los que no pueden esperar. Decide si el contador va en rojo:
  // el rojo de esta paleta es el acento sagrado, y gastarlo en «vence en tres
  // meses» lo vuelve invisible el día que diga «desnaturalizado».
  //
  // Se cuenta sobre LO VISIBLE, no sobre el total: el número que está al lado
  // es el de las filas que se ven, y pintarlo de rojo por una urgencia que el
  // filtro acaba de esconder señalaría a quien no es.
  const graves = pendientesVisibles.filter((f) => ESTADO_TABLERO[f.estado]?.grave).length;

  // ── LOS CUATRO CONTADORES ─────────────────────────────────────────────────
  // Se cuentan sobre el tablero ENTERO, no sobre lo filtrado: son el estado del
  // mes, no de la búsqueda. Cada uno es también un botón que filtra la tabla —
  // ver un número sin poder abrir lo que hay detrás obliga a adivinar el filtro.
  //
  // «Riesgo art. 77» va primero y es el único en rojo, porque es el único que
  // cuesta plata: quien siguió marcando después de su vencimiento queda con
  // vínculo indefinido POR LEY (art. 77 del TUO del D. Leg. 728), sin que nadie
  // lo decida. Los otros tres son trámites; este es una contingencia.
  const cuenta = (e: string) => tablero.filter((f) => f.estado === e).length;
  // Las etiquetas cambian de redacción (rediseño), NUNCA de clave ni de
  // cálculo: "Riesgo art. 77" pasa a "Riesgo de continuidad" con el ⓘ que la
  // explica (se pinta más abajo), y "Sin escaneado" pasa a "Pendientes de
  // firma" — NO a "pendiente de archivo firmado" como pedía el prompt
  // original: `sin_firmar` mide falta de FIRMA (ni escaneo ni firma digital
  // confirmada, ver el comentario de `ContratoFila.fecha_firma`), no falta de
  // escaneo — un contrato puede estar firmado por autoservicio digital sin
  // ningún PDF subido. Llamarlo "archivo firmado" habría sido más confuso que
  // el texto que reemplaza, no más claro.
  // «Para atender»: cuántos hay en cada banda de urgencia, sobre el tablero ENTERO (no sobre lo filtrado: es el
  // estado del mes, no de la búsqueda). Cada pastilla filtra la lista a esa banda.
  const nBanda = (b: Banda) => tablero.filter((f) => bandaDe(f) === b).length;
  const nParaAtender = tablero.filter((f) => pideAtencion(bandaDe(f))).length;
  const nArt77 = cuenta("desnaturalizado");
  // Para el selector del generador: cada persona con la situación de su contrato (la del tablero), para poder
  // buscar «a quién le falta» y no solo «cómo se llama».
  const opcionesPersona: OpcionPersona[] = personas.map((p) => {
    const f = tablero.find((x) => x.persona_id === p.id);
    const banda = f ? bandaDe(f) : null;
    return {
      id: p.id,
      nombre: `${p.apellidos}, ${p.nombres}`,
      sede: f?.sede ?? null,
      tipoTexto: f?.tipo ? (TIPO_CONTRATO[f.tipo] ?? f.tipo) : null,
      situacionTexto: !f
        ? "Sin registrar"
        : f.estado === "sin_contrato" && f.fecha_fin_contrato !== null
          ? "En papel"
          : (ETIQUETA_CORTA[f.estado] ?? f.estado),
      situacionVariante: f ? variantePorEstado(f.estado) : "informativo",
      situacion: !f || banda === "sin_contrato" ? "sin_contrato" : banda !== null && !pideAtencion(banda) ? "al_dia" : "atender",
    };
  });
  // La lista ya está mostrando solo a quienes pasaron el plazo: el ojo pasa a «quitar el filtro».
  const soloArt77 = bandaElegida === "paso" && filtroEstado === "pendientes";

  // Las sedes que de verdad aparecen, para el desplegable. Se leen del tablero
  // y no de una lista escrita a mano: la regla de la casa es que una lista de
  // algo que vive en una tabla no se escribe: se pregunta.
  const sedesEnTablero = [...new Set(tablero.map((f) => f.sede).filter((x): x is string => Boolean(x)))].sort();
  // Mismo criterio para el nuevo filtro de Tipo: se lee de lo que ya hay
  // (tablero + archivo), no de TIPO_CONTRATO completo — un tipo que nadie
  // usó todavía no debería aparecer como opción vacía en el desplegable.
  const tiposEnDatos = [
    ...new Set([...tablero.map((f) => f.tipo), ...contratos.map((c) => c.tipo)].filter((t): t is string => Boolean(t))),
  ].sort();

  // ── LAS FILAS DE LA TABLA ─────────────────────────────────────────────────
  // Parten del TABLERO, no del archivo de contratos: quien no tiene ninguno
  // generado es invisible en el archivo, y «¿a quién le falta?» es justo la
  // pregunta que se abre esta pantalla a responder.
  // Siempre la fila viva: si se anula o desaparece de la lista, el visor se
  // cierra solo en vez de quedarse enseñando algo que ya no existe.
  const detalle = detalleId ? (contratos.find((c) => c.id === detalleId) ?? null) : null;

  // "archivados" no filtra el tablero: cambia la fuente entera (ver más
  // abajo, filasArchivadas). El tablero en sí no tiene nada que mostrar ahí,
  // así que se trata como "sin filas" para no repetir el tablero completo
  // detrás de la lista de anulados.
  const filas = (filtroEstado === "archivados" ? [] : tablero)
    .filter((f) => (coincide(f.persona) || coincide(f.sede)))
    .filter((f) => filtroSede === "" || f.sede === filtroSede)
    .filter((f) => filtroTipo === "" || f.tipo === filtroTipo)
    .filter((f) => {
      if (filtroEstado === "todos") return true;
      // «Para atender» y «Al día» se reparten TODO el tablero por banda (ver contratos-bandas.ts): «en papel» es
      // historia, no urgencia, así que ya no infla lo que pide atención.
      if (filtroEstado === "pendientes") return pideAtencion(bandaDe(f));
      if (filtroEstado === "vigentes") return !pideAtencion(bandaDe(f));
      return f.estado === filtroEstado;
    })
    .filter((f) => bandaElegida === null || bandaDe(f) === bandaElegida)
    // Lo urgente arriba: primero lo grave, después por cuántos días quedan.
    .sort((a, b) => {
      const g = Number(ESTADO_TABLERO[b.estado]?.grave ?? false) - Number(ESTADO_TABLERO[a.estado]?.grave ?? false);
      if (g !== 0) return g;
      const da = a.dias_restantes ?? 99999;
      const db = b.dias_restantes ?? 99999;
      return da - db;
    });

  // LA PESTAÑA "ARCHIVADOS": los contratos anulados de gente activa — el
  // mismo conjunto que hoy vive plegado dentro de "Archivo" (más abajo), solo
  // que aquí se muestra como filas de la tabla compacta en vez de una lista
  // por persona. No es un estado nuevo: `anulado_at` ya existe y ya se usa.
  const filasArchivadas =
    filtroEstado === "archivados"
      ? contratos
          .filter((c) => c.anulado_at && personasActivasIds.has(c.persona_id))
          .filter((c) => coincide(c.persona) || coincide(c.sede))
          .filter((c) => filtroSede === "" || c.sede === filtroSede)
          .filter((c) => filtroTipo === "" || c.tipo === filtroTipo)
          .sort((a, b) => (b.anulado_at ?? "").localeCompare(a.anulado_at ?? ""))
      : [];

  /**
   * Las filas de LA TABLA COMPACTA, en un solo formato — vengan del tablero
   * (persona con o sin contrato) o del archivo de anulados (pestaña
   * "Archivados"). Una sola pasada calcula lo que necesitan las dos vistas
   * —tabla de escritorio y tarjetas de celular—, para que no puedan divergir.
   */
  const filasVista =
    filtroEstado === "archivados"
      ? filasArchivadas.map((c) => ({
          key: c.id,
          persona: c.persona,
          documento: TIPO_CONTRATO[c.tipo] ?? c.tipo,
          vigencia: `${formatearFecha(c.fecha_inicio)} – ${c.fecha_fin ? formatearFecha(c.fecha_fin) : "indeterminado"}`,
          sede: c.sede,
          estadoLabel: "Anulado",
          estadoVariante: "informativo" as const,
          banda: null as Banda | null,
          vence: "—",
          venceAlerta: false,
          fechaFin: null as string | null,
          titulo: c.anulado_motivo ? `Anulado: ${c.anulado_motivo}` : "Anulado",
          onClickRow: () => setDetalleId(c.id),
          acciones: accionesContrato(c),
        }))
      : filas.map((f) => {
          const personaFila = personas.find((p) => p.id === f.persona_id);
          const esPracticanteFila = personaFila?.tipo_vinculo === "practicante";
          const e =
            f.estado === "sin_contrato"
              ? estadoSinContrato(f, conPaseAbierto.has(f.persona_id))
              : (ESTADO_TABLERO[f.estado] ?? { texto: f.estado, grave: false });
          // Para una practicante, `fecha_fin_contrato`/`estado` los mueve el
          // tope legal de 12 meses (0336), no lo que dice su convenio: decirlo
          // con las palabras de un contrato vencido confundiría.
          const estadoLabel =
            esPracticanteFila && f.estado === "vencido"
              ? "Pasó 12 meses"
              : esPracticanteFila && f.estado === "por_vencer"
                ? "Cerca del tope"
                : esPracticanteFila && f.estado === "sin_vencimiento"
                  ? "Sin fecha fin"
                  : // BUG cerrado: `ETIQUETA_CORTA.sin_contrato` ("Sin
                      // registrar") tapaba la distinción que `estadoSinContrato`
                      // ya calculaba en `e.texto` — alguien con un contrato
                      // firmado EN PAPEL antes de que este generador existiera
                      // (`fecha_fin_contrato` puesto a mano, sin fila en
                      // `contratos_generados`) se veía IDÉNTICO a alguien sin
                      // ningún contrato. La fila no tiene nada que mostrar
                      // igual —no hay escaneo que ver: nunca se subió ninguno,
                      // por eso "Generar" sigue siendo la única acción—, pero
                      // el badge no puede mentir diciendo "Sin registrar" de
                      // dos personas en situaciones distintas.
                      // Y quien todavía cobra por honorarios con su pase programado (0639) no es ni lo uno
                      // ni lo otro: está por pasar a planilla, y lo que le falta es su contrato de trabajo.
                      f.estado === "sin_contrato" && conPaseAbierto.has(f.persona_id)
                      ? "Pasa a planilla"
                      : f.estado === "sin_contrato" && f.fecha_fin_contrato !== null
                      ? "En papel"
                      : (ETIQUETA_CORTA[f.estado] ?? e.texto);
          // Quien está de prueba no «está sin contrato»: está en su prueba. La fila lo dice con su
          // etiqueta («Prueba · 2 de 3») y su acción es la de la prueba, no «Generar».
          const pruebaFila = personaFila && f.estado === "sin_contrato" ? pruebas.find((x) => x.persona_id === f.persona_id) : undefined;
          const tipoFila = esPracticanteFila
            ? "convenio_practicas"
            : paseQueDecide(f.persona_id)
              ? "nuevo"
              : tipoQueCorresponde(personaFila?.fecha_ingreso, hoyLima());
          const contrato = f.contrato_id ? contratos.find((x) => x.id === f.contrato_id) : undefined;
          // La cuenta regresiva ("en 9 días" / "hace 6 días") ya no tiene su
          // propia columna —"Vigencia" ahora muestra la fecha exacta, no el
          // relativo—, pero sigue siendo la forma más rápida de sentir la
          // urgencia: se guarda en el `title` de la fila, un hover de
          // distancia en vez de una columna que en la tabla compacta no cabe.
          const v = venceTexto(f);
          // La fila entera abre el detalle; quien no tiene contrato todavía no
          // tiene detalle que abrir, así que se le prepara el formulario, que
          // es lo único que se puede hacer con ella.
          const onClickRow = () => {
            if (contrato) setDetalleId(contrato.id);
            else {
              setPersonaId(f.persona_id);
              setTipo(tipoFila);
              irAlGenerador();
            }
          };
          const etiquetaPrueba = pruebaFila ? etiquetaDePrueba(pruebaFila) : null;
          const marcado = f.no_continua === true && (f.dias_restantes ?? -1) >= 0;
          const seVa = bandaDe(f) === "se_va";
          // Solo en un contrato o convenio firmado que está por vencer: con un borrador sin firmar no se esconde nada.
          const puedeDecirNo =
            !renovaciones.fallo && f.estado === "por_vencer" && Boolean(personaFila?.fecha_fin_contrato);
          const botonContinuidad =
            marcado || puedeDecirNo ? (
              <Boton
                variante="sutil"
                tamano="sm"
                disabled={decidiendo}
                onClick={(ev) => {
                  ev.stopPropagation();
                  void decidirContinuidad(f.persona_id, marcado);
                }}
              >
                {/* «Deshacer» y no «Sí continúa»: al lado de la insignia «No continúa» se leían las dos cosas a la vez. */}
                {marcado ? "Deshacer" : "No continúa"}
              </Boton>
            ) : null;
          return {
            key: f.persona_id,
            persona: f.persona,
            documento: pruebaFila ? "Preselección de tres días" : f.tipo ? (TIPO_CONTRATO[f.tipo] ?? f.tipo) : "—",
            // De quien se va importa su último día, no hasta cuándo decía el papel: quien renuncia antes tiene un
            // contrato que termina después de irse, y la fila parecía decir que seguía.
            vigencia: seVa && f.fecha_fin_contrato
              ? `último día: ${formatearFecha(f.fecha_fin_contrato)}`
              : contrato
              ? `${formatearFecha(contrato.fecha_inicio)} – ${contrato.fecha_fin ? formatearFecha(contrato.fecha_fin) : "indeterminado"}`
              : f.fecha_fin_contrato
                ? `hasta ${formatearFecha(f.fecha_fin_contrato)}`
                : "—",
            sede: f.sede,
            estadoLabel: seVa ? "No continúa" : etiquetaPrueba ? etiquetaPrueba.texto : marcado ? `${estadoLabel} · no continúa` : estadoLabel,
            estadoVariante: seVa ? ("informativo" as const) : etiquetaPrueba ? etiquetaPrueba.variante : variantePorEstado(f.estado),
            banda: bandaDe(f) as Banda | null,
            // «hace 6 días» / «en 9 días»: la urgencia a simple vista, ahora a la vista en la fila y no en un title.
            vence: v.texto,
            venceAlerta: v.alerta,
            fechaFin: f.fecha_fin_contrato,
            titulo: pruebaFila ? textoDelDia(pruebaFila) : v.texto === "—" ? e.texto : `${e.texto} · vence ${v.texto}`,
            onClickRow,
            acciones: contrato ? (
              <span className="inline-flex items-center gap-1">
                {botonContinuidad}
                {!seVa && principalDe(f.estado) && (
                  <Boton
                    variante="sutil"
                    tamano="sm"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      ejecutarPrincipal(principalDe(f.estado)!.clave, f.persona_id, contrato, tipoFila);
                    }}
                  >
                    {principalDe(f.estado)!.texto}
                  </Boton>
                )}
                {accionesContrato(contrato)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                {botonContinuidad}
                {!seVa && (
                  <Boton
                    variante="sutil"
                    tamano="sm"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onClickRow();
                    }}
                  >
                    {pruebaFila ? (puedeHacerContrato(pruebaFila) ? "Hacer contrato" : "Ver preselección") : "Generar"}
                  </Boton>
                )}
              </span>
            ),
          };
        });

  // «No continúa» desde la propia fila. Es la misma decisión que «No renovar» de Renovaciones (0633), que
  // además sirve para practicantes. No registra ninguna baja: eso se hace en Equipo el último día.
  async function decidirContinuidad(personaId: string, continua: boolean) {
    setDecidiendo(true);
    // Deshacer NO es decidir «renovar»: eso prepararía un contrato (0638).
    const { error } = continua
      ? await supabase.rpc("fn_renovacion_deshacer", { p_persona: personaId })
      : await supabase.rpc("fn_renovacion_decidir", { p_persona: personaId, p_decision: "no_renovar", p_meses: 6 });
    if (error) avisar("error", mensajeDeError(error, "guardar la decisión"));
    else {
      avisar("ok", continua ? "Vuelve a «Para atender»." : "Sale de «Para atender». La ves en «Al día», en «No continúan», hasta su último día.");
      await renovaciones.recargar();
    }
    setDecidiendo(false);
  }

  // UN SOLO SITIO DONDE SE VE UN CONTRATO: el visor de "Ver / imprimir".
  //
  // Hasta el 2026-09-08 había dos. El documento también se pintaba EN LÍNEA al
  // final de la página —el borrador recién generado, y la vista previa mientras
  // se llenaba el formulario—, así que bajando por el archivo aparecía de
  // pronto un contrato entero entre la lista y el pie, sin que nadie lo hubiera
  // pedido. Decisión de Felipe: quitarlo.
  //
  // Con él se va la vista previa mientras se teclea, y no hace falta: un
  // borrador se corrige EN SU SITIO (0388) sin generar otro, así que el ciclo
  // «generar → leerlo → corregirlo» ya existía y no deja documentos de más. Y
  // la nota «[REVISAR antes de imprimir…]» de la causa objetiva la caza
  // `bloqueos`, que impide generar hasta quitarla — nunca dependió de que
  // alguien leyera la vista previa.
  //
  // A cambio, el documento se ABRE SOLO en el visor apenas se genera o se
  // corrige un borrador: si no, «Borrador generado, revísalo» dejaría sin nada
  // que revisar hasta ir a buscarlo al archivo.
  //
  // Y de paso desaparece un riesgo que tenía la vista en línea: `imprimir()`
  // manda a papel la página entera, así que con las dos superficies en el DOM
  // —alguien elegido en el formulario y un contrato del archivo abierto—
  // salían DOS contratos del mismo tirón, uno detrás del otro, para firmar.

  // LA FIRMA SE ESTAMPA AL MOSTRAR, NUNCA AL GUARDAR. Lo que la 0272 congela en
  // `documento_html` es el borrador SIN firmar; meterle la imagen convertiría un
  // borrador en algo que parece un documento ya firmado. Acá solo se reemplaza
  // el marcador para la vista y la impresión.
  //
  // Y nunca la de quien mira: la de un contrato del archivo es la que se congeló
  // al generarlo (0616, `firmaEmpresaAbierta`); la de un borrador recién nacido,
  // la del firmante configurado hoy (`fn_firma_empresa`, sin parámetros, así que
  // no hay forma —ni la debe haber— de estampar la de otra persona). Se estampa
  // a quien abre el panel con el rol que corresponde (Gerencia, DO, líder de
  // equipo). Un contrato viejo sin firma congelada sale con la raya en blanco:
  // no se le pone la de hoy (decisión de Felipe, 2026-11-10).
  // `puedeEstampar` sigue diciendo en el generador si un contrato NUEVO saldrá firmado.
  const puedeEstampar = puedeEstamparFirmaDeEmpresa(rol) && Boolean(firmaUrl);
  const firmaEmpresaVisor = puedeEstamparFirmaDeEmpresa(rol)
    ? (firmaEmpresaAbierta ? firmaEmpresaAbierta.imagen : firmaUrl)
    : null;
  // La del colaborador (0402) es distinta: no depende de quién mira el panel,
  // sino de si ESE contrato puntual ya tiene una firma confirmada congelada.
  // Por eso recibe la imagen como parámetro en vez de leerla de un estado
  // global como `firmaUrl` — cada contrato trae la suya, o ninguna.
  const estampar = (html: string, firmaPersona?: string | null) =>
    html
      .replaceAll(MARCADOR_FIRMA_EMPRESA, firmaEmpresaVisor ? `<img src="${firmaEmpresaVisor}" alt="Firma" />` : "&nbsp;")
      .replaceAll(MARCADOR_FIRMA_PERSONA, firmaPersona ? `<img src="${firmaPersona}" alt="Firma del colaborador" />` : "&nbsp;");
  // Un borrador recién generado o recién corregido llega acá con
  // `firmaPersonaAbierta` en null: todavía no tiene fila de la que leer una
  // confirmación del colaborador, así que solo se estampa la de la empresa.
  const htmlFinalModal = documentoAbierto ? estampar(documentoAbierto.html, firmaPersonaAbierta) : null;

  return (
    <main className="p-6">
          {/* EL GENERADOR ES SU PROPIA PANTALLA, no una sección de esta
              página. `fixed inset-0` la superpone entera y tapa el listado
              — lo primero y casi único que se ve mientras se crea o edita un
              documento es esta ventana, tal como pedía la spec original
              ("abrir una página dedicada... no un modal pequeño") y como lo
              confirmó Felipe al ver la Fase 2: "se tiene que ver
              principalmente la ventana del contrato". Sigue siendo la misma
              página de Next.js por dentro —no hay ruta `/admin/contratos/nuevo`
              todavía—, así que cerrarla es instantáneo y nunca pierde lo
              tecleado: solo dejar de verlo (`generadorAbierto`), no un
              `unmount`. */}
          {generadorAbierto && (
            // `top-16` en vez de `inset-0`: el header del panel es
            // `sticky top-0 z-30` de `h-16` (64px) — por debajo de esa altura
            // esta ventana queda tapada por él (z-30 > z-20) y lo de arriba
            // ("← Volver", el título) no se ve. Se deja el header visible a
            // propósito —sigue siendo el panel, no una app aparte— y esta
            // ventana ocupa todo lo de abajo.
            <div className="fixed inset-x-0 top-16 bottom-0 z-20 overflow-y-auto bg-crema">
              <div className="mx-auto max-w-4xl space-y-4 p-6">
                {/* VOLVER: cierra la ventana sin tocar nada de lo tecleado —
                    reabrir (Editar, o el mismo botón "+ Nuevo documento" si
                    hay una persona elegida) retoma exactamente donde quedó. */}
                <button
                  type="button"
                  onClick={() => setGeneradorAbierto(false)}
                  className="flex items-center gap-1.5 text-sm text-taupe transition-colors duration-150 hover:text-tinta"
                >
                  ← Volver a Contratos
                </button>

                <section id="generador" className="min-w-0 space-y-4">
                  {/* ENCABEZADO DEL PASO: para quién, qué documento, cuánto
                      falta. */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <div>
                        <p className="font-serif text-xl">
                          {editando
                            ? `Editando: ${TIPO_CONTRATO[editando.tipo] ?? editando.tipo}`
                            : persona
                              ? soloPrueba
                                ? "Preselección de tres días"
                                : (TIPO_CONTRATO[tipoEfectivo] ?? tipoEfectivo)
                              : "Nuevo documento"}
                        </p>
                        {persona && (
                          <p className="text-sm text-taupe">
                            {persona.nombres} {persona.apellidos}{soloPrueba ? "" : ` · Paso ${indicePaso + 1} de ${pasosGenerador.length}`}
                          </p>
                        )}
                      </div>
                      {persona && !soloPrueba && (
                        <span className="text-sm font-medium tabular-nums text-taupe">
                          {Math.round(((indicePaso + 1) / pasosGenerador.length) * 100)}%
                        </span>
                      )}
                    </div>
                    {persona && !soloPrueba && (
                      <div className="h-1.5 w-full overflow-hidden rounded-pildora bg-sand">
                        <div
                          className="h-full rounded-pildora bg-tinta transition-all duration-300"
                          style={{ width: `${((indicePaso + 1) / pasosGenerador.length) * 100}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Sin persona todavía no hay `<nav>` (más abajo): con un
                      solo hijo, un grid de dos columnas lo ubicaría solo en
                      la PRIMERA (13rem) por las reglas de auto-placement, y
                      la tarjeta del paso 1 saldría angosta. La plantilla de
                      columnas se activa recién cuando sí hay dos hijos. */}
                  <div className={`grid gap-4 ${persona ? "sm:grid-cols-[13rem_1fr]" : ""}`}>
              {/* LA LISTA DE PASOS. Salta libremente entre los ya visitados y
                  los que faltan — no hay nada que "desbloquear": el único
                  candado real sigue siendo `bloqueos`, que se ve completo en
                  Revisión y apaga el botón final, exactamente como antes. */}
              {persona && (
                <nav aria-label="Pasos del documento" className="hidden sm:block">
                  <ol className="space-y-1">
                    {pasosGenerador.map((p, i) => {
                      const activo = p.id === pasoActual;
                      return (
                        <li key={p.id}>
                          <button
                            type="button"
                            onClick={() => setPaso(p.id)}
                            aria-current={activo ? "step" : undefined}
                            className={`flex w-full items-center gap-2 rounded-control px-2 py-2 text-left text-sm transition-colors duration-150 ${
                              activo
                                ? "border border-rojo/40 bg-rojo/5 font-medium text-tinta"
                                : "border border-transparent text-taupe hover:bg-sand/40"
                            }`}
                          >
                            <span
                              className={`flex size-5 shrink-0 items-center justify-center rounded-pildora text-[11px] ${
                                activo ? "bg-tinta text-crema" : "bg-sand text-taupe"
                              }`}
                            >
                              {i + 1}
                            </span>
                            {p.etiqueta}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </nav>
              )}

              <div className={`min-w-0 space-y-3 ${interruptoresVidrio().panel ? "rounded-superficie" : "rounded-lg"} border border-sand bg-papel p-4`}>
                {/* PASO — PERSONA Y DOCUMENTO */}
                {pasoActual === "persona" && (
                  <>
                    <SelectorPersona
                      opciones={opcionesPersona}
                      value={personaId}
                      // Un borrador es de quien es. Cambiarle la persona no
                      // sería corregirlo, sería otro documento — y para eso
                      // está generar.
                      disabled={editando !== null}
                      onChange={setPersonaId}
                    />

                    {pruebaDePersona && !soloPrueba && (
                      <BannerAviso enLinea variante="advertencia" titulo={`${nombreDePrueba(pruebaDePersona)} ya completó su preselección.`}>
                        {textoDelDia(pruebaDePersona)}. Este contrato se firma en papel: al registrarlo firmado puedes pasarla de «Preselección» a
                        «Planilla», y desde ahí cobra la asignación familiar.
                      </BannerAviso>
                    )}
                    {soloPrueba && pruebaDePersona ? (
                      // Quien está en preselección NO se contrata todavía. El «documento» es la preselección:
                      // el DNI de ambos lados y el plazo. Nombres, apellidos y número ya vienen de
                      // Equipo (0513) y no se vuelven a pedir.
                      <div className="flex flex-col gap-3">
                        <Campo etiqueta="Tipo" className="disabled:bg-crema disabled:text-taupe" value="Preselección de tres días" disabled />
                        <div className="rounded-control border border-sand bg-hueso px-3 py-2 text-sm text-taupe">
                          <p className="font-medium text-tinta">Todavía no se le hace contrato.</p>
                          <p className="mt-1 text-xs">
                            Trabaja {pruebaDePersona.dias_plazo} días de preselección. Si pasa, recién ahí se le hace el contrato; si no, se
                            le da de baja y se le paga lo trabajado, igual que si se retira por su cuenta.
                            Sus datos —nombres, apellidos y {persona?.documento ? `documento ${persona.documento}` : "documento"}— vienen de Equipo.
                          </p>
                        </div>
                        <PanelPrueba fila={pruebaDePersona} supabase={supabase} rol={rol} alCambiar={() => void cargar()} />
                      </div>
                    ) : persona?.tipo_vinculo === "practicante" ? (
                      // Una practicante solo tiene un documento posible — no
                      // "nuevo ingreso" ni "renovación", que son conceptos de
                      // un contrato de trabajo (0333). Se fija sola y no se
                      // elige.
                      <Campo
                        etiqueta="Tipo"
                        className="disabled:bg-crema disabled:text-taupe"
                        value="Convenio de prácticas"
                        disabled
                      />
                    ) : (
                      <div>
                        <span className="text-sm text-taupe">Tipo de documento</span>
                        <div className="mt-1 grid gap-2 sm:grid-cols-2">
                          {ORDEN_TIPOS.map((clave) => {
                            const activo = tipoEfectivo === clave;
                            // Quien pasa de honorarios a planilla no tiene contrato de trabajo que renovar.
                            const sinRenovacion = clave === "renovacion" && persona !== null && paseQueDecide(persona.id) !== null;
                            return (
                              <button
                                key={clave}
                                type="button"
                                // Un borrador es de su tipo. Cambiarlo a media
                                // edición no sería corregirlo — mismo criterio
                                // que bloquea la Persona de al lado.
                                disabled={editando !== null || sinRenovacion}
                                onClick={() => setTipo(clave)}
                                className={`rounded-lg border p-3 text-left transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
                                  activo ? "border-rojo bg-rojo/5" : "border-sand hover:bg-hueso/60"
                                }`}
                              >
                                <span className="block text-sm font-medium text-tinta">{TIPO_CONTRATO[clave]}</span>
                                <span className="block text-xs text-taupe">
                                  {sinRenovacion ? "No aplica: pasa de honorarios a planilla y aún no tiene contrato de trabajo." : DESCRIPCION_TIPO[clave]}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* EDITANDO: lo que se ve tiene que decir que esto NO va a
                        crear nada. Sin esta banda el paso es idéntico al de
                        generar, y el botón final sería la única pista —
                        demasiado tarde. */}
                    {editando && (
                      <div className="rounded-lg border border-pizarra/50 bg-pizarra/10 px-3 py-2 text-sm">
                        <p className="font-medium">Editando un borrador, no generando otro.</p>
                        <p className="mt-1 text-xs text-taupe">
                          {describir(editando)} · generado el {formatearFecha(editando.generado_at.slice(0, 10))}. Al
                          guardar se reemplaza su texto; el archivo conserva el mismo documento.
                        </p>
                        {edicionSinFoto && (
                          <p className="mt-2 text-xs">
                            Se generó antes de que se guardara lo tecleado, así que los textos largos vuelven a
                            arrancar en su relleno. <strong>Revísalos antes de guardar.</strong>
                          </p>
                        )}
                        <Boton variante="enlace" className="mt-2 text-xs" onClick={cancelarEdicion}>
                          Cancelar edición
                        </Boton>
                      </div>
                    )}

                    {/* SE TRAJO DEL DOCUMENTO ANTERIOR (hallazgo de la
                        auditoría 2026-09-14): el Anexo I / plan formativo no
                        arrancó en blanco ni en el relleno — se trajo del
                        último documento vivo de esta persona. Aviso, no
                        silencio: es justo lo que evita que un dato viejo se
                        cuele como si ya estuviera revisado hoy. */}
                    {!editando && prellenoAnterior && (
                      <div className="rounded-lg border border-sand bg-hueso px-3 py-2 text-sm text-taupe">
                        Se trajeron algunos campos del{" "}
                        {(TIPO_CONTRATO[prellenoAnterior.tipo] ?? prellenoAnterior.tipo).toLowerCase()} anterior de{" "}
                        {persona?.nombres}, generado el {formatearFecha(prellenoAnterior.generado_at.slice(0, 10))}.{" "}
                        <strong className="text-tinta">Revísalos antes de generar.</strong>
                      </div>
                    )}

                    {/* LO QUE YA TIENE SIN FIRMAR, CON LAS DOS SALIDAS AL LADO.
                        Decirlo solo en Revisión obliga a llegar hasta el final
                        para enterarse. Acá se corrige o se anula desde donde
                        se descubrió, apenas se elige a la persona. */}
                    {persona && borradoresVivos.length > 0 && (
                      <div className="rounded-lg border border-taupe/40 bg-sand/40 px-3 py-2 text-sm">
                        <p className="font-medium">
                          {persona.nombres} ya tiene{" "}
                          {borradoresVivos.length === 1 ? "un documento" : `${borradoresVivos.length} documentos`} sin
                          firmar.
                        </p>
                        <ul className="mt-1 space-y-1">
                          {borradoresVivos.map((c) => (
                            <li key={c.id} className="flex flex-wrap items-baseline gap-x-3 text-xs">
                              <span className="min-w-0 flex-1">{describir(c)}</span>
                              <button
                                className="underline underline-offset-2 hover:text-tinta"
                                onClick={() => empezarEdicion(c)}
                              >
                                Editar
                              </button>
                              <button
                                className="underline underline-offset-2 hover:text-rojo"
                                onClick={() => setAnulando(c.id)}
                              >
                                Anular
                              </button>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-2 text-xs text-taupe">
                          Un documento sin firmar se corrige; no se genera otro al lado.
                        </p>
                      </div>
                    )}
                  </>
                )}

                {/* PASO — VIGENCIA (todos los tipos, adendum incluido: un
                    adendum también declara desde cuándo rige y dónde se
                    firma). */}
                {pasoActual === "vigencia" && persona && (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Campo
                        etiqueta="Fecha de inicio"
                        type="date"
                        value={fechaInicio}
                        onChange={(e) => {
                          // Si el plazo es de tantos meses, sigue siendo de tantos meses: el fin acompaña.
                          const nuevo = e.target.value;
                          const plazo = esAdendum ? null : plazoDe(fechaInicio, fechaFin);
                          setFechaInicio(nuevo);
                          if (plazo && nuevo) setFechaFin(finDePlazo(nuevo, plazo));
                        }}
                      />
                      {esIndefinido ? (
                        <Campo
                          etiqueta="Fecha de fin"
                          className="disabled:bg-crema disabled:text-taupe"
                          value="Sin fecha de fin — contrato indefinido"
                          disabled
                        />
                      ) : (
                        <Campo
                          etiqueta="Fecha de fin"
                          type="date"
                          value={fechaFin}
                          min={fechaInicio || undefined}
                          onChange={(e) => setFechaFin(e.target.value)}
                          // Un 31 de junio se ve en el campo pero llega vacío: hay que decirlo acá, no al final.
                          error={fechaFin ? undefined : "Esa fecha no existe o está incompleta. Toca un plazo o revisa el día."}
                        />
                      )}
                    </div>
                    {!esIndefinido && !esAdendum && (
                      <div className="flex flex-col gap-1">
                        <span className="text-sm text-taupe">Plazo</span>
                        <PlazoEnMeses
                          etiqueta="Plazo del contrato"
                          valor={plazoDe(fechaInicio, fechaFin)}
                          alElegir={(m) => setFechaFin(finDePlazo(fechaInicio || hoyLima(), m))}
                        />
                      </div>
                    )}
                    <Campo
                      etiqueta="Cargo"
                      list="cargos-existentes"
                      value={cargoEditado}
                      onChange={(e) => setCargoEditado(e.target.value)}
                    />
                    <datalist id="cargos-existentes">
                      {cargosExistentes.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                    {esOSeraDePlanilla(persona) && !esConvenio && !esAdendum && !jornada37Activa && (
                      <CampoSelect etiqueta="Rango de este contrato" value={rangoEditado} onChange={(e) => setRangoEditado(e.target.value)}>
                        <option value="">El de su ficha</option>
                        {RANGOS.map((r) => (
                          <option key={r.codigo} value={r.codigo}>
                            {r.label}
                          </option>
                        ))}
                      </CampoSelect>
                    )}
                    {/* LA VARIANTE «JORNADA DE 37 HORAS». Cambia las cláusulas QUINTA, SEXTA y SÉPTIMA por las once de
                        Felipe (ver `clausulasJornada37`) y fija el sueldo con el monto de acá, no con la escala. El
                        horario no se pide: se coordina cada semana, y el papel lo dice. */}
                    {aplicaJornada37 && (
                      <div className="flex flex-col gap-3 rounded-lg border border-sand p-3">
                        {avisoDeLaCasilla && (
                          <BannerAviso enLinea variante="advertencia">
                            {avisoDeLaCasilla}
                          </BannerAviso>
                        )}
                        <CampoCasilla
                          etiqueta={ETIQUETA_CASILLA_JORNADA_37}
                          checked={jornada37Activa}
                          onChange={(e) => setJornada37Activa(e.target.checked)}
                        />
                        {jornada37Activa && (
                          <>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <CampoSelect
                                etiqueta="Cómo se reparten las 37 horas"
                                value={distribucion37Editada}
                                onChange={(e) => setDistribucion37Editada(e.target.value as DistribucionJornada37 | "")}
                              >
                                <option value="">Elige…</option>
                                {DISTRIBUCIONES_JORNADA_37.map((o) => (
                                  <option key={o.valor} value={o.valor}>
                                    {o.etiqueta}
                                  </option>
                                ))}
                              </CampoSelect>
                              <Campo
                                etiqueta="Remuneración mensual bruta (S/)"
                                type="number"
                                inputMode="decimal"
                                min={0}
                                step="0.01"
                                placeholder="Se compara con la RMV vigente"
                                value={remuneracion37Editada}
                                onChange={(e) => setRemuneracion37Editada(e.target.value)}
                              />
                            </div>
                            <Campo
                              etiqueta="Rigen estas condiciones desde"
                              type="date"
                              value={rige37}
                              min={fechaInicio || undefined}
                              max={(!esIndefinido && fechaFin) || undefined}
                              onChange={(e) => setRige37Editada(e.target.value)}
                            />
                            <span className="-mt-2 block text-xs text-taupe">
                              Los días del contrato anteriores a esa fecha se pagan con las condiciones de antes. El horario de
                              cada semana no se escribe aquí: el contrato dice que lo comunica la empresa por escrito.
                            </span>
                            <BannerAviso enLinea variante="advertencia" titulo={AVISO_FICHA_37.titulo}>
                              {AVISO_FICHA_37.texto}
                            </BannerAviso>
                          </>
                        )}
                      </div>
                    )}
                    <Campo
                      etiqueta="Ciudad donde se firma"
                      list="ciudades-existentes"
                      placeholder={ciudadDeLaSede ?? "Arequipa, Lima o Trujillo"}
                      value={ciudadEditada}
                      onChange={(e) => setCiudadEditada(e.target.value)}
                    />
                    <datalist id="ciudades-existentes">
                      {ciudadesExistentes.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                    <span className="-mt-2 block text-xs text-taupe">
                      {ciudadDeLaSede
                        ? `Rellenada con ${ciudadDeLaSede}, la ciudad de la sede ${sedeNom} — cámbiala si corresponde otra.`
                        : "Central no tiene una ciudad propia: su gente puede estar en cualquiera, así que hay que elegirla."}
                    </span>
                  </>
                )}

                {/* PASO — QUÉ SE MODIFICA (solo adendum). Un adendum no repite
                    el contrato ni sus anexos, así que no pide nada más. */}
                {pasoActual === "contenido" && persona && (
                  <AreaTexto
                    etiqueta="Qué se modifica del contrato vigente — una modificación por línea"
                    rows={8}
                    placeholder="Ej.: Se modifica la Cláusula Sexta, fijando la remuneración mensual base en S/ …"
                    value={adendumEditado}
                    onChange={(e) => setAdendumEditado(e.target.value)}
                  />
                )}

                {/* PASO — DATOS ACADÉMICOS (solo convenio). El preprofesional
                    es TRIPARTITO (CAYLA + centro de formación + practicante,
                    art. 12 y ss. Ley 28518) — el profesional es bipartito y
                    solo referencia su título (0348). */}
                {pasoActual === "academico" && persona && esConvenio && (
                  <>
                    {persona.tipo_vinculo === "practicante" ? (
                      <Campo
                        etiqueta="Modalidad"
                        className="disabled:bg-crema disabled:text-taupe"
                        disabled
                        value={
                          persona.practicante_modalidad === "preprofesional"
                            ? "Preprofesional — 30h/semana (art. 44)"
                            : persona.practicante_modalidad === "profesional"
                              ? "Profesional — 48h/semana (art. 44)"
                              : "Sin asignar — ve a Equipo y elígela primero"
                        }
                      />
                    ) : (
                      <>
                        <CampoSelect
                          etiqueta="Modalidad"
                          value={modalidadManualEditada}
                          onChange={(e) =>
                            setModalidadManualEditada(e.target.value as "preprofesional" | "profesional" | "")
                          }
                        >
                          <option value="">— elegir —</option>
                          <option value="preprofesional">Preprofesional — 30h/semana (art. 44)</option>
                          <option value="profesional">Profesional — 48h/semana (art. 44)</option>
                        </CampoSelect>
                        <p className="text-xs text-taupe">
                          {persona.nombres} no está marcada como practicante en su ficha (Equipo) todavía.
                        </p>
                        {modalidadManualEditada && (
                          <label className="flex items-start gap-2 rounded-lg border border-sand bg-hueso p-2 text-xs">
                            <input
                              type="checkbox"
                              className="mt-0.5"
                              checked={aplicarModalidadFicha}
                              onChange={(e) => setAplicarModalidadFicha(e.target.checked)}
                            />
                            <span>
                              Al generar, marcar a {persona.nombres} como practicante {modalidadManualEditada} en su
                              ficha (Equipo) — activa el aviso de{" "}
                              {maximoSemanalPracticante("practicante", modalidadManualEditada)}h/semana en Incidencias
                              (art. 44, Ley 28518).
                            </span>
                          </label>
                        )}
                      </>
                    )}
                    {/* SOLO PREPROFESIONAL (auditoría 2026-09-14, hallazgo
                        #1): el profesional siempre se asume a su jornada
                        completa de 48h (contrato-texto.ts). Vacío = a las 30h
                        completas de su modalidad — el mismo comportamiento
                        que tenía el sistema antes de este campo. El artículo
                        45 de la Ley 28518 solo prorratea el piso de la RMV
                        contra estas horas cuando son MENOS que el tope de la
                        modalidad (30h), nunca contra 48h. */}
                    {modalidadEfectiva === "preprofesional" && (
                      <Campo
                        etiqueta="Horas semanales pactadas — vacío si son las 30 completas (art. 44)"
                        type="number"
                        min={1}
                        max={30}
                        step={1}
                        placeholder="30"
                        value={horasConvenioEditadas}
                        onChange={(e) => setHorasConvenioEditadas(e.target.value)}
                      />
                    )}
                    {modalidadEfectiva === "preprofesional" ? (
                      <>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Campo
                            etiqueta="Centro de formación — razón social"
                            placeholder="Ej.: Universidad Nacional de Trujillo"
                            value={centroFormacionNombreEditado}
                            onChange={(e) => setCentroFormacionNombreEditado(e.target.value)}
                          />
                          <Campo
                            etiqueta="Centro de formación — RUC"
                            value={centroFormacionRucEditado}
                            onChange={(e) => setCentroFormacionRucEditado(e.target.value)}
                          />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Campo
                            etiqueta="Centro de formación — domicilio"
                            value={centroFormacionDomicilioEditado}
                            onChange={(e) => setCentroFormacionDomicilioEditado(e.target.value)}
                          />
                          <Campo
                            etiqueta="Representante del centro — nombre"
                            value={centroFormacionRepresentanteNombreEditado}
                            onChange={(e) => setCentroFormacionRepresentanteNombreEditado(e.target.value)}
                          />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Campo
                            etiqueta="Representante del centro — cargo"
                            placeholder="Ej.: Director Académico"
                            value={centroFormacionRepresentanteCargoEditado}
                            onChange={(e) => setCentroFormacionRepresentanteCargoEditado(e.target.value)}
                          />
                          <Campo
                            etiqueta="Carrera / especialidad"
                            value={carreraEspecialidadEditada}
                            onChange={(e) => setCarreraEspecialidadEditada(e.target.value)}
                          />
                        </div>
                        <Campo
                          etiqueta="Ciclo académico"
                          className="sm:w-1/2"
                          value={cicloAcademicoEditado}
                          onChange={(e) => setCicloAcademicoEditado(e.target.value)}
                        />
                      </>
                    ) : (
                      <AreaTexto
                        etiqueta="Grado / título (referencial — no aplica al centro de formación, que no firma en el profesional)"
                        rows={2}
                        placeholder="Ej.: Bachiller en Ingeniería de Sistemas — UNT, egresado el 15/12/2025"
                        value={gradoTituloTextoEditado}
                        onChange={(e) => setGradoTituloTextoEditado(e.target.value)}
                      />
                    )}
                  </>
                )}

                {/* PASO — PLAN FORMATIVO Y ACTIVOS (solo convenio): Anexo I +
                    el mismo Anexo IV de activos que usa la rama no-convenio. */}
                {pasoActual === "plan" && persona && esConvenio && (
                  <>
                    <AreaTexto
                      etiqueta="Anexo I — área / proyecto de destino"
                      rows={2}
                      placeholder="Ej.: Proyecto ERP CAYLA — módulo de inventario"
                      value={areaProyectoEditado}
                      onChange={(e) => setAreaProyectoEditado(e.target.value)}
                    />
                    <AreaTexto
                      etiqueta="Anexo I — objetivo formativo general"
                      rows={2}
                      placeholder="Qué debe saber hacer al finalizar"
                      value={objetivoFormativoGeneralEditado}
                      onChange={(e) => setObjetivoFormativoGeneralEditado(e.target.value)}
                    />
                    <AreaTexto
                      etiqueta="Anexo I — actividades principales (una por línea; se numeran solas)"
                      rows={3}
                      placeholder="Ej.: Apoyo en el desarrollo de módulos del sistema interno de asistencia, bajo supervisión del área de Desarrollo."
                      value={planCapacitacionEditado}
                      onChange={(e) => setPlanCapacitacionEditado(e.target.value)}
                    />
                    <Campo
                      etiqueta="Anexo I — supervisor(a) asignado(a)"
                      className="sm:w-1/2"
                      value={supervisorAsignadoEditado}
                      onChange={(e) => setSupervisorAsignadoEditado(e.target.value)}
                    />
                    {renderActivos(persona.nombres)}
                  </>
                )}

                {/* PASO — CAUSA OBJETIVA (nuevo/renovación/indefinido, salvo
                    indefinido: 0347). */}
                {pasoActual === "causa" && persona && (
                  <AreaTexto
                    etiqueta="Causa objetiva (revisar antes de imprimir)"
                    rows={9}
                    value={causaEditada}
                    onChange={(e) => setCausaEditada(e.target.value)}
                  />
                )}

                {/* PASO — FUNCIONES Y ACTIVOS (nuevo/renovación/indefinido). */}
                {pasoActual === "funciones" && persona && (
                  <>
                    <AreaTexto
                      etiqueta="Funciones del cargo (Anexo I) — una por línea; se numeran solas"
                      rows={5}
                      value={funcionesEditadas}
                      onChange={(e) => setFuncionesEditadas(e.target.value)}
                    />
                    {renderActivos(persona.nombres)}
                  </>
                )}

                {/* PASO — REVISIÓN. Resumen de solo lectura, agrupado por
                    sección, cada una con su "Editar →" — y ahí mismo, al
                    final, el botón real de generar/guardar (los mismos de
                    siempre, misma condición `disabled`). */}
                {pasoActual === "revision" && persona && (
                  <>
                    <div className="space-y-3">
                      <div className="rounded-lg border border-sand p-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-serif text-base">Documento</h3>
                          <Boton variante="enlace" className="text-xs" onClick={() => setPaso("persona")}>
                            Editar →
                          </Boton>
                        </div>
                        <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <dt className="text-xs text-taupe">Persona</dt>
                            <dd>
                              {persona.nombres} {persona.apellidos}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-taupe">Tipo</dt>
                            <dd>{TIPO_CONTRATO[tipoEfectivo] ?? tipoEfectivo}</dd>
                          </div>
                        </dl>
                      </div>

                      <div className="rounded-lg border border-sand p-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-serif text-base">Vigencia</h3>
                          <Boton variante="enlace" className="text-xs" onClick={() => setPaso("vigencia")}>
                            Editar →
                          </Boton>
                        </div>
                        <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <dt className="text-xs text-taupe">Inicio</dt>
                            <dd>{fechaInicio ? formatearFecha(fechaInicio) : "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-taupe">Fin</dt>
                            <dd>{esIndefinido ? "indeterminado" : fechaFin ? formatearFecha(fechaFin) : "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-taupe">Cargo</dt>
                            <dd>{cargoEditado || "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-taupe">Ciudad</dt>
                            <dd>{ciudadFinal || "—"}</dd>
                          </div>
                        </dl>
                      </div>

                      {esAdendum && (
                        <div className="rounded-lg border border-sand p-3">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-serif text-base">Qué se modifica</h3>
                            <Boton variante="enlace" className="text-xs" onClick={() => setPaso("contenido")}>
                              Editar →
                            </Boton>
                          </div>
                          <p className="mt-2 whitespace-pre-line text-sm">{adendumEditado || "—"}</p>
                        </div>
                      )}

                      {esConvenio && (
                        <>
                          <div className="rounded-lg border border-sand p-3">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="font-serif text-base">Información académica</h3>
                              <Boton variante="enlace" className="text-xs" onClick={() => setPaso("academico")}>
                                Editar →
                              </Boton>
                            </div>
                            {modalidadEfectiva === "preprofesional" ? (
                              <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
                                <div>
                                  <dt className="text-xs text-taupe">Centro de formación</dt>
                                  <dd>{centroFormacionNombreEditado || "—"}</dd>
                                </div>
                                <div>
                                  <dt className="text-xs text-taupe">RUC</dt>
                                  <dd>{centroFormacionRucEditado || "—"}</dd>
                                </div>
                                <div>
                                  <dt className="text-xs text-taupe">Carrera</dt>
                                  <dd>{carreraEspecialidadEditada || "—"}</dd>
                                </div>
                                <div>
                                  <dt className="text-xs text-taupe">Ciclo</dt>
                                  <dd>{cicloAcademicoEditado || "—"}</dd>
                                </div>
                                <div>
                                  <dt className="text-xs text-taupe">Horas semanales pactadas</dt>
                                  <dd>{horasConvenioEditadas ? `${horasConvenioEditadas}h` : "30h (completas)"}</dd>
                                </div>
                              </dl>
                            ) : (
                              <p className="mt-2 text-sm">{gradoTituloTextoEditado || "—"}</p>
                            )}
                          </div>
                          <div className="rounded-lg border border-sand p-3">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="font-serif text-base">Plan formativo</h3>
                              <Boton variante="enlace" className="text-xs" onClick={() => setPaso("plan")}>
                                Editar →
                              </Boton>
                            </div>
                            <dl className="mt-2 space-y-2 text-sm">
                              <div>
                                <dt className="text-xs text-taupe">Área / proyecto</dt>
                                <dd>{areaProyectoEditado || "—"}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-taupe">Supervisor(a)</dt>
                                <dd>{supervisorAsignadoEditado || "—"}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-taupe">Activos</dt>
                                <dd>{sinActivosAdicionales ? "sin activos adicionales" : activosLibre || "—"}</dd>
                              </div>
                            </dl>
                          </div>
                        </>
                      )}

                      {!esAdendum && !esConvenio && (
                        <div className="rounded-lg border border-sand p-3">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-serif text-base">
                              {esIndefinido ? "Funciones y activos" : "Causa objetiva y funciones"}
                            </h3>
                            <Boton
                              variante="enlace"
                              className="text-xs"
                              onClick={() => setPaso(esIndefinido ? "funciones" : "causa")}
                            >
                              Editar →
                            </Boton>
                          </div>
                          <dl className="mt-2 space-y-2 text-sm">
                            {!esIndefinido && (
                              <div>
                                <dt className="text-xs text-taupe">Causa objetiva</dt>
                                <dd className="line-clamp-2">{causaEditada || "—"}</dd>
                              </div>
                            )}
                            <div>
                              <dt className="text-xs text-taupe">Funciones</dt>
                              <dd className="line-clamp-2">{funcionesEditadas || "—"}</dd>
                            </div>
                            <div>
                              <dt className="text-xs text-taupe">Activos</dt>
                              <dd>{sinActivosAdicionales ? "sin activos adicionales" : activosLibre || "—"}</dd>
                            </div>
                          </dl>
                        </div>
                      )}

                      {/* DATOS AUTOMÁTICOS: exactamente el mismo bloque de
                          antes, en modo lectura — ninguno se pide dentro del
                          documento porque ya son datos de otra pantalla
                          (spec §10). "Editar →" no existe acá a propósito: no
                          hay nada que editar EN ESTE formulario, cada uno se
                          corrige donde vive de verdad. */}
                      <div className="rounded-lg border border-sand p-3">
                        <h3 className="font-serif text-base">Datos automáticos del colaborador</h3>
                        <dl className="mt-2 grid grid-cols-2 gap-2 text-xs text-taupe">
                          <div>
                            <dt className="font-semibold">DNI</dt>
                            <dd>{persona.documento ?? "falta"}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold">Nombre legal</dt>
                            <dd>{datoPersonal?.nombre_dni ?? "falta en Ficha personal"}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold">Domicilio</dt>
                            <dd className={datoPersonal?.direccion ? "" : "text-rojo"}>
                              {datoPersonal?.direccion ?? "falta — cárgalo en Datos personales"}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold">Correo (Anexo III)</dt>
                            <dd className={persona.email ? "" : "text-rojo"}>
                              {persona.email ?? "falta — cárgalo en Equipo"}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold">
                              {jornada37Vigente ? "Remuneración de la jornada de 37 horas" : "Sueldo al inicio del documento"}
                            </dt>
                            <dd className="tabular-nums">
                              {jornada37Vigente
                                ? remuneracion37Numero !== null
                                  ? `S/ ${remuneracion37Numero.toFixed(2)} desde el ${rige37 ? formatearFecha(rige37) : "—"}`
                                  : "falta el monto"
                                : salarioVigente !== null
                                  ? `S/ ${salarioVigente.toFixed(2)}`
                                  : "sin asignación vigente"}
                              {!jornada37Vigente &&
                                sueldos?.cambios.map((c) => `, y S/ ${c.monto.toFixed(2)} desde el ${formatearFecha(c.desde)}`)}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold">Jornada del {esConvenio ? "convenio" : "contrato"}</dt>
                            <dd>
                              {esConvenio
                                ? (() => {
                                    const max = maximoSemanalPracticante("practicante", modalidadEfectiva);
                                    return max !== null
                                      ? `hasta ${max} horas semanales (art. 44)`
                                      : "falta elegir la modalidad";
                                  })()
                                : jornada37Vigente
                                  ? `${HORAS_SEMANALES_JORNADA_37} horas semanales — ${
                                      DISTRIBUCIONES_JORNADA_37.find((o) => o.valor === distribucion37Editada)?.etiqueta ??
                                      "falta elegir cómo se reparten"
                                    } (ver cláusula QUINTA)`
                                  : "48 horas semanales (el máximo legal — ver cláusula QUINTA)"}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold">Movilidad</dt>
                            <dd className="tabular-nums">
                              {jornada37Vigente
                                ? "no cobra — la renuncia consta en la cláusula SEXTA (6.2)"
                                : movilidadEnResumen({
                                    esConvenio,
                                    cobraMovilidad: persona.cobra_movilidad,
                                    tarifaDiaria: movilidadTarifa,
                                  })}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold">RIT vigente</dt>
                            <dd>{ritVersion ? `v${ritVersion} · ${ritFecha}` : "no publicado en el sistema"}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold">Firma de la empresa</dt>
                            <dd className={puedeEstampar ? "" : "text-rojo"}>
                              {!firmante.nombre
                                ? "sin firmante configurado — cárgalo en Documentación"
                                : puedeEstampar
                                  ? `se estampa la de ${firmante.nombre}`
                                  : firmaUrl
                                    ? "tu rol no estampa la firma de la empresa — saldrá la raya en blanco"
                                    : `${firmante.nombre} todavía no tiene su firma guardada en «Mi firma» — saldrá la raya en blanco`}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>

                    {bloqueos.length > 0 && (
                      <ul className="list-disc space-y-1 rounded-lg bg-rojo/10 px-4 py-3 pl-8 text-sm text-rojo">
                        {bloqueos.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    )}

                    {/* Avisos: no impiden generar, pero tienen que verse ANTES
                        de firmar. En arena y no en rojo — el rojo es el
                        acento sagrado y ya lo gastan los bloqueos de arriba. */}
                    {avisos.length > 0 && (
                      <ul className="list-disc space-y-1 rounded-lg border border-taupe/40 bg-sand/40 px-4 py-3 pl-8 text-sm text-taupe">
                        {avisos.map((a) => (
                          <li key={a}>{a}</li>
                        ))}
                      </ul>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {editando ? (
                        <Boton
                          variante="primario"
                          disabled={!datosParaGenerar || bloqueos.length > 0 || guardandoEdicion}
                          cargando={guardandoEdicion}
                          onClick={guardarEdicion}
                        >
                          Guardar cambios
                        </Boton>
                      ) : (
                        <Boton
                          variante="primario"
                          disabled={!datosParaGenerar || bloqueos.length > 0 || generando}
                          cargando={generando}
                          onClick={generarBorrador}
                        >
                          Generar borrador
                        </Boton>
                      )}
                      {editando && (
                        <Boton variante="enlace" className="text-sm" onClick={cancelarEdicion}>
                          Cancelar
                        </Boton>
                      )}
                      {/* Reabre en el visor el borrador recién generado, por si
                          se cerró. Ya no imprime directo: lo que sale por la
                          impresora es lo que el visor tenga abierto. */}
                      {borrador && (
                        <Boton
                          variante="secundario"
                          onClick={() => {
                            setFirmaPersonaAbierta(null);
                            setFirmaEmpresaAbierta(null);
                            setDocumentoAbierto({ html: borrador.html, titulo: borrador.titulo });
                          }}
                        >
                          Ver / imprimir
                        </Boton>
                      )}
                    </div>
                  </>
                )}

                {/* BARRA INFERIOR: Anterior / Continuar. Ahora que el
                    generador es su propia pantalla con scroll propio, esto sí
                    se pega de verdad al pie del viewport (spec §22) — queda
                    accesible aunque el paso sea largo. */}
                {persona && (
                  <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-3 border-t border-sand bg-papel px-4 py-3">
                    {indicePaso > 0 ? (
                      <Boton variante="secundario" onClick={() => setPaso(pasosGenerador[indicePaso - 1].id)}>
                        ← Anterior
                      </Boton>
                    ) : (
                      <span />
                    )}
                    {pasoActual !== "revision" && indicePaso < pasosGenerador.length - 1 && (
                      <Boton variante="primario" onClick={() => setPaso(pasosGenerador[indicePaso + 1].id)}>
                        Continuar →
                      </Boton>
                    )}
                  </div>
                )}
              </div>
            </div>
                </section>
              </div>
            </div>
          )}

      <div className="space-y-6 print:hidden">
        <CabeceraPagina
          sobretitulo={sobretituloDeHoy("Personas")}
          titulo="Contratos"
          descripcion="Quién necesita un contrato, una renovación o una firma, de lo más urgente a lo que está al día."
          ayuda={
            <AyudaPantalla
              titulo="Cómo funciona Contratos"
              intro="Cada persona está en la banda que le toca según su contrato; la lista va de lo más urgente a lo que está al día. Abrir una fila muestra su documento."
              secciones={[
                { titulo: "Ya pasó el plazo", texto: "El contrato terminó y la persona sigue marcando asistencia. Pasada la fecha con la persona todavía trabajando, el art. 77 del D. Leg. 728 lo vuelve indefinido por ley, sin que nadie lo decida. Es lo único en rojo." },
                { titulo: "Vence pronto", texto: "Termina en los próximos 60 días (la misma ventana que usa Equipo). Si varios vencen el mismo día, la pantalla lo dice: son decisiones, redacciones y firmas en la misma semana." },
                { titulo: "Falta firma o copia", texto: "El contrato existe pero no está firmado (ni escaneado ni confirmado por la persona), o falta entregarle su copia." },
                { titulo: "Sin contrato registrado", texto: "No hay ni documento ni fecha de fin anotada: no se sabe de ningún contrato." },
                { titulo: "Al día", texto: "Vigentes, sin vencimiento, y los firmados en papel antes de que existiera el generador (marcados «En papel»): son historia, no urgencia." },
                { titulo: "Recibo por honorarios", texto: "Quien cobra por recibo por honorarios no tiene contrato de trabajo: firma un contrato de locación de servicios. Va en su propia pestaña porque nada de lo de arriba (art. 77, copia, generador) le aplica." },
                { titulo: "Quién entra", texto: "Desarrollo Organizacional y dirección; firma por CAYLA quien está configurado como firmante. Una líder de equipo no tiene esta pantalla." },
              ]}
            />
          }
          accion={<Boton variante="primario" onClick={irAlGenerador}>+ Nuevo documento</Boton>}
        />

        {/* Antes el generador vivía en medio de esta columna, entre el
            listado y el archivo — con la Fase 2 pasó a ser su propia
            pantalla (`generadorAbierto`, declarada como hijo directo de
            `<main>`, ANTES de este `<div>`): así un `margin` de `space-y-*`
            en un ancestro no le desplaza el `inset-0` — un `position:fixed`
            con `inset:0` y `margin` distinto de auto SÍ se deja empujar por
            ese margin, es una de las pocas propiedades que actúa igual en
            fixed que en flujo normal. Quedan en una sola columna el listado
            y el historial, que es el orden de siempre. */}
        <div className="space-y-6">
          <div className="min-w-0 space-y-6">
            {/* El buscador vive DENTRO de la barra de filtros compacta, más
                abajo (rediseño) — filtra las mismas dos fuentes que antes
                (tablero y archivo), sin tildes. */}
            {/* Un fallo de lectura NO se ve como «nada pendiente»: el plazo del art. 77 corre igual aunque esta lista
                no haya podido mirar. */}
            {falloTablero && (
              <BannerAviso role="alert" variante="alerta" titulo="No se pudieron consultar los contratos">
                <p className="mb-2">
                  Esto no significa que no haya nada pendiente: significa que no se pudo mirar. El plazo del{" "}
                  <strong>artículo 77</strong> corre igual aunque esta lista no haya podido revisarlo.
                </p>
                <Boton variante="secundario" tamano="sm" onClick={() => void cargar()}>Reintentar</Boton>
              </BannerAviso>
            )}
            {falloHistorial && !falloTablero && (
              <BannerAviso enLinea role="alert">
                No se pudo traer el historial de documentos: la lista de personas sí cargó, pero «Archivados» y las acciones de cada fila pueden estar incompletas.{" "}
                <Boton variante="enlace" onClick={() => void cargar()}>Reintentar</Boton>
              </BannerAviso>
            )}

            {/* EL ART. 77 va primero y con título cuando existe: es lo único que cuesta plata (la persona que sigue
                marcando después de su vencimiento queda con vínculo indefinido POR LEY). */}
            {nArt77 > 0 && (
              <BannerAviso enLinea variante="alerta">
                <div className="flex items-center justify-between gap-3">
                  <p>
                    <b className="font-medium text-rojo-profundo">
                      {nArt77} {nArt77 === 1 ? "persona siguió" : "personas siguieron"} marcando después de vencer su contrato
                    </b>
                  </p>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {/* Ojo = «mostrarme quiénes»; ojo tachado = «ya lo estoy viendo, quitar el filtro». */}
                    <BotonIcono
                      etiqueta={soloArt77 ? "Quitar el filtro" : "Ver quiénes"}
                      icono={soloArt77 ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                      onClick={() => {
                        if (soloArt77) { setBandaElegida(null); return; }
                        setFiltroEstado("pendientes");
                        setBandaElegida("paso");
                      }}
                    />
                    <BotonIcono
                      etiqueta={art77Abierto ? "Ocultar por qué importa" : "Por qué importa"}
                      icono={art77Abierto ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
                      aria-expanded={art77Abierto}
                      onClick={() => setArt77Abierto(!art77Abierto)}
                    />
                  </div>
                </div>
                {art77Abierto && <p className="mt-2">{EXPLICACION_ART_77}</p>}
              </BannerAviso>
            )}

            {!falloTablero && (tablero.length > 0 || honorarios.filas.length > 0) && (
              <>
                <Pestanas
                  etiqueta="Secciones de Contratos"
                  pestanas={[
                    { clave: "pendientes", texto: "Para atender", aviso: nParaAtender },
                    { clave: "vigentes", texto: "Al día" },
                    { clave: "todos", texto: "Todos" },
                    { clave: "archivados", texto: "Archivados" },
                    { clave: "honorarios", texto: "Recibo por honorarios", aviso: cuantasParaAtender(honorarios.filas, personasConPaseEnMarcha(pases.filas)) },
                    { clave: "renovaciones", texto: "Renovaciones", aviso: porAtenderRenovaciones(renovaciones.filas) },
                  ]}
                  activa={filtroEstado === "sin_firmar" ? "pendientes" : filtroEstado}
                  alElegir={(clave) => { setFiltroEstado(clave); setBandaElegida(null); }}
                />

                {(filtroEstado === "pendientes" || filtroEstado === "todos") && (
                  <ParaAtender
                    items={[
                      { clave: "paso", texto: `${nBanda("paso")} ya pasó el plazo`, n: nBanda("paso"), tono: "rojo" },
                      { clave: "pronto", texto: `${nBanda("pronto")} vence${nBanda("pronto") === 1 ? "" : "n"} pronto`, n: nBanda("pronto"), tono: "ambar" },
                      { clave: "firma", texto: `${nBanda("firma")} falta${nBanda("firma") === 1 ? "" : "n"} firma o copia`, n: nBanda("firma"), tono: "pizarra" },
                      { clave: "sin_contrato", texto: `${nBanda("sin_contrato")} sin contrato`, n: nBanda("sin_contrato"), tono: "neutro" },
                    ]}
                    activa={bandaElegida}
                    alTocar={(clave) => setBandaElegida(bandaElegida === clave ? null : (clave as Banda))}
                  />
                )}

                {/* Filtros compactos, sin rótulos y con campos «sm». La sede y el tipo se leen de lo que ya hay en
                    pantalla, no de una lista escrita a mano. La pestaña de honorarios no los usa: su lista es otra. */}
                {filtroEstado !== "honorarios" && filtroEstado !== "renovaciones" && (
                  <TarjetaInfo className="flex flex-wrap items-center gap-2 p-3 sm:p-3">
                    <div className="min-w-48 flex-1">
                      <Campo tamano="sm" aria-label="Buscar por nombre o sede" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar persona" />
                    </div>
                    <div className="w-full sm:w-44">
                      <CampoSelect tamano="sm" value={filtroSede} onChange={(e) => setFiltroSede(e.target.value)} aria-label="Filtrar por sede">
                        <option value="">Todas las sedes</option>
                        {sedesEnTablero.map((sd) => (<option key={sd} value={sd}>{sd}</option>))}
                      </CampoSelect>
                    </div>
                    <div className="w-full sm:w-48">
                      <CampoSelect tamano="sm" value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)} aria-label="Filtrar por tipo">
                        <option value="">Todos los tipos</option>
                        {tiposEnDatos.map((t) => (<option key={t} value={t}>{TIPO_CONTRATO[t] ?? t}</option>))}
                      </CampoSelect>
                    </div>
                    {(busca || filtroSede || filtroTipo || bandaElegida !== null || filtroEstado === "sin_firmar") && (
                      <Boton variante="enlace" className="text-xs text-taupe" onClick={limpiarFiltros}>Limpiar</Boton>
                    )}
                  </TarjetaInfo>
                )}

                {filtroEstado === "renovaciones" ? (
                  <RenovacionesDO
                    supabase={supabase}
                    datos={renovaciones}
                    sinFunciones={sinTexto}
                    alVer={(id) => {
                      const c = contratos.find((x) => x.id === id);
                      if (c) void abrirGenerado(c);
                    }}
                    alCarta={abrirCartaNoRenovacion}
                    alCambiar={async () => {
                      await prepararRenovaciones(await renovaciones.recargar());
                    }}
                  />
                ) : filtroEstado === "honorarios" ? (
                  <ContratosHonorarios
                    supabase={supabase} tablero={honorarios} pases={pases}
                    firmante={{ ...firmante, tieneFirma: firmaUrl !== null }}
                    personaInicial={honorariosAbrir} alSoltarInicial={() => setHonorariosAbrir(null)}
                    contratoDeTrabajo={{
                      de: (pase: FilaPase) => contratoDelPase(pase, contratosVivosDe(pase.persona_id)),
                      // El generador de siempre, con la persona puesta; el tipo y la fecha de inicio los pone su pase.
                      alGenerar: (personaId: string) => { setPersonaId(personaId); setTipo("nuevo"); irAlGenerador(); },
                    }}
                  />
                ) : filasVista.length === 0 ? (
                  <EstadoVacio accion={(busca || filtroSede || filtroTipo || bandaElegida !== null)
                    ? <Boton variante="secundario" tamano="sm" onClick={limpiarFiltros}>Limpiar filtros</Boton>
                    : undefined}>
                    {filtroEstado === "archivados"
                      ? "No hay documentos archivados todavía."
                      : filtroEstado === "pendientes" && !(busca || filtroSede || filtroTipo || bandaElegida !== null)
                        ? "Todo al día: no hay contratos que atender."
                        : "No encontramos contratos con estos filtros."}
                  </EstadoVacio>
                ) : filtroEstado === "archivados" ? (
                  <TarjetaInfo className="overflow-hidden p-0 sm:p-0">
                    <ul className="divide-y divide-sand">{filasVista.map((v) => <FilaContrato key={v.key} v={v} />)}</ul>
                  </TarjetaInfo>
                ) : (
                  <div className="grid grid-cols-1 gap-5">
                    {/* `grid-cols-1`, no `grid` a secas: sin columna explícita, la pista crece hasta la línea más larga
                        de una fila, y la página entera se movía de lado a 375 y a 768 px. Con el mínimo en 0, la fila
                        se ajusta a la pantalla. Ver en `FilaContrato` lo que eso le pide a la fila. */}
                    {ORDEN_BANDAS.filter((b) => filasVista.some((v) => v.banda === b)).map((b) => {
                      const dentro = filasVista.filter((v) => v.banda === b);
                      const racimo = b === "pronto" ? racimoDeVencimientos(dentro.map((v) => v.fechaFin)) : null;
                      return (
                        <section key={b} aria-label={TEXTO_BANDA[b].titulo}>
                          <h2 className="mb-1 flex flex-wrap items-baseline gap-2 font-serif text-lg">
                            {TEXTO_BANDA[b].titulo}
                            <span className="font-sans text-xs font-normal text-taupe">{dentro.length} {dentro.length === 1 ? "persona" : "personas"}</span>
                          </h2>
                          <p className="mb-2 text-xs text-taupe">{TEXTO_BANDA[b].ayuda}</p>
                          {racimo && (
                            <BannerAviso enLinea className="mb-2">
                              <strong>{racimo.cuantos} contratos vencen el mismo día</strong> ({formatearFecha(racimo.fecha)}): son {racimo.cuantos} decisiones,
                              redacciones y firmas en la misma semana.
                            </BannerAviso>
                          )}
                          <TarjetaInfo className="overflow-hidden p-0 sm:p-0">
                            <ul className="divide-y divide-sand">{dentro.map((v) => <FilaContrato key={v.key} v={v} />)}</ul>
                          </TarjetaInfo>
                        </section>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* LOS DOS PANELES DE ACCIÓN SON MODALES desde que la pantalla se
            partió en dos columnas. Como sección al pie de una de ellas, quien
            pulsaba «Subir contrato firmado» en una fila cualquiera del archivo
            no veía aparecer nada: el panel se abría fuera de la pantalla. */}
        <Modal
          abierto={subiendoPara !== null}
          onCerrar={() => setSubiendoPara(null)}
          bloqueado={guardandoFirma}
          titulo={
            contratos.find((c) => c.id === subiendoPara)?.fecha_firma
              ? "Adjuntar escaneo de respaldo"
              : "Subir contrato firmado"
          }
          ancho="lg"
        >
          {/* CAMBIO (0430): este contrato puede llegar aquí ya firmado por
              autoservicio digital. La fecha que se pida abajo no va a mover
              nada en ese caso —el servidor protege la fecha legal de firma,
              nunca la pisa un escaneo que llega después—, así que se avisa
              en vez de dejar que quien sube el archivo crea que está fijando
              la fecha de firma. */}
          {contratos.find((c) => c.id === subiendoPara)?.fecha_firma ? (
            <p className="mb-4 text-sm text-taupe">
              Este contrato ya está firmado —por autoservicio digital, el{" "}
              {formatearFecha(contratos.find((c) => c.id === subiendoPara)!.fecha_firma!)}—. Esto solo guarda un
              escaneo de respaldo; la fecha de firma no cambia.
            </p>
          ) : (
            <p className="mb-4 text-sm text-taupe">
              El PDF o la foto del contrato ya firmado por las dos partes. Hasta 50 MB.
            </p>
          )}
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              Archivo escaneado
              {/* El estilo `file:` es el de la casa —lo usan Documentación,
                  Educación, Normas, Feriados y Disciplina—. Sin él, el input
                  sale con el control crudo del navegador: no parece pulsable
                  y no se parece a nada más del panel. */}
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                className="rounded-control border border-sand bg-hueso px-3 py-2 text-sm file:mr-3 file:cursor-pointer file:rounded file:border-0 file:bg-sand file:px-3 file:py-1 file:text-sm hover:file:bg-taupe hover:file:text-crema"
              />
            </label>
            <Campo etiqueta="Fecha de firma" type="date" value={fechaFirma} max={hoyLima()} onChange={(e) => setFechaFirma(e.target.value)} />
          </div>
          {(() => {
            const c = contratos.find((x) => x.id === subiendoPara);
            const p = c ? personas.find((x) => x.id === c.persona_id) : undefined;
            if (!c || p?.tipo_vinculo !== "prueba" || c.fecha_firma !== null || !TIPOS_QUE_PASAN_A_PLANILLA.has(c.tipo)) return null;
            return (
              <label className="mb-4 flex items-start gap-2 rounded-control bg-hueso px-3 py-2 text-sm">
                <input
                  type="checkbox" checked={pasarAPlanilla} disabled={guardandoFirma}
                  onChange={(e) => setPasarAPlanilla(e.target.checked)} className="mt-0.5"
                />
                <span>
                  <span className="font-medium">Pasar a {p.nombres} de «Preselección» a «Planilla»</span>
                  <span className="block text-xs text-taupe">
                    Con el contrato firmado deja de estar en preselección: desde ese periodo cobra la asignación familiar, si tiene hijos.
                    Desmárcalo solo si todavía no corresponde.
                  </span>
                </span>
              </label>
            );
          })()}
          {progreso !== null && <p className="mb-2 text-xs tabular-nums">{progreso}%</p>}
          <div className="flex justify-end gap-2">
            <Boton onClick={() => setSubiendoPara(null)}>Cancelar</Boton>
            <Boton variante="primario" onClick={guardarFirma} disabled={guardandoFirma} cargando={guardandoFirma}>
              Guardar
            </Boton>
          </div>
        </Modal>

        <Modal abierto={anulando !== null} onCerrar={() => setAnulando(null)} titulo="Anular contrato" ancho="sm">
          <AreaTexto
            className="mb-1 w-full"
            placeholder="Motivo (mínimo 3 caracteres)"
            value={motivoAnular}
            onChange={(e) => setMotivoAnular(e.target.value)}
            maxLength={250}
          />
          <p className="mb-4 text-right text-xs text-taupe">{motivoAnular.length}/250</p>
          <div className="flex justify-end gap-2">
            <Boton onClick={() => setAnulando(null)}>Cancelar</Boton>
            <Boton variante="peligro" onClick={anular}>Confirmar anulación</Boton>
          </div>
        </Modal>
      </div>

      {/* "Ver / imprimir" un contrato del historial, en un modal flotante y no
          pegado al final de la página: uno del historial puede tener ocho
          páginas, y antes había que bajar hasta el fondo —con el tablero y la
          lista todavía arriba— para verlo. Los botones van ARRIBA del
          documento y no abajo, por lo mismo: buscarlos al final de ocho
          páginas obliga a recorrerlas enteras.

          Al IMPRIMIR el modal deja de serlo: las clases `print:` lo devuelven
          al flujo de la página y le quitan el alto máximo y el scroll propio.
          Sin eso saldría del papel una sola hoja recortada a 90vh, que es
          exactamente lo que no puede pasar con un documento que se firma.

          El scrim es `bg-black/40` y no `bg-tinta/NN` —ver CLAUDE.md: `tinta`
          se aclara en modo oscuro, así que aclararía el fondo en vez de
          oscurecerlo—, y el z-index es el mismo `z-40` del modal compartido. */}
      {/* EL VISOR DE UN CONTRATO. Los datos que lo definen y, debajo, su
          historia — que no hay que inventar: cada evento YA se guarda. El
          escaneo, la copia, el MTPE, la anulación con su motivo, y desde la
          0388 también quién corrigió el borrador antes de firmarlo.

          Se cierra antes de imprimir para no dejar dos modales apilados: el
          documento se abre en el suyo, que ya existe. */}
      {detalle && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/40 p-4 print:hidden"
          onClick={() => setDetalleId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Contrato de ${detalle.persona}`}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-y-auto rounded-flotante border border-sand bg-papel p-5"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const c = detalle;
              const vive = !c.anulado_at;
              // Mismo criterio de color que la tabla compacta de la lista
              // (variantePorEstado): "pendiente de firma" es neutral (cálido,
              // discreto — no es un problema todavía), "anulado" es
              // informativo. El mismo estado tiene que verse igual acá y allá.
              const insignia: { texto: string; variante: "neutral" | "informativo" | "alerta" | "advertencia" | "positivo" } = c.anulado_at
                ? { texto: "Anulado", variante: "informativo" }
                // CAMBIO (0430): "firmado" es `fecha_firma`, no `storage_path`.
                : !c.fecha_firma
                  ? { texto: "Pendiente de firma", variante: "neutral" }
                  : c.fecha_fin && c.fecha_fin < hoyLima()
                    ? { texto: "Vencido", variante: "alerta" }
                    : !c.copia_entregada_at
                      ? { texto: "Trámite pendiente", variante: "advertencia" }
                      : { texto: "Vigente", variante: "positivo" };
              // La historia, de lo más reciente a lo más antiguo. Solo eventos
              // que de verdad ocurrieron: una línea de tiempo con huecos
              // rellenados a ojo deja de servir para sustentar nada.
              const hitos: { fecha: string; texto: string; alerta?: boolean }[] = [];
              hitos.push({
                fecha: c.generado_at.slice(0, 10),
                texto: `Contrato generado${c.generado_por ? ` · ${c.generado_por}` : ""}`,
              });
              if (c.editado_at) {
                hitos.push({
                  fecha: c.editado_at.slice(0, 10),
                  texto: `Borrador corregido antes de firmarse${c.editado_por ? ` · ${c.editado_por}` : ""}`,
                });
              }
              // CAMBIO (0430): "Escaneado subido" solo si de verdad hay un
              // escaneo — un contrato puede firmarse sin ninguno.
              if (c.fecha_firma) {
                hitos.push({
                  fecha: c.fecha_firma,
                  texto: c.storage_path ? "Escaneado subido, contrato activado" : "Contrato firmado digitalmente",
                });
              }
              // Distinta de la de arriba cuando SÍ hay escaneo: es la
              // confirmación digital de la colaboradora, no el trámite del
              // escaneado físico. Cuando NO hay escaneo, la de arriba ya lo
              // dice — se omite acá para no repetir la misma fecha dos veces.
              if (c.firma_persona_confirmada_at && c.storage_path) {
                hitos.push({
                  fecha: c.firma_persona_confirmada_at.slice(0, 10),
                  texto: "Colaboradora confirmó su firma digital en el contrato",
                });
              }
              if (c.copia_entregada_at) hitos.push({ fecha: c.copia_entregada_at, texto: "Copia entregada a la colaboradora" });
              if (c.comunicado_mtpe_at) hitos.push({ fecha: c.comunicado_mtpe_at, texto: "Comunicado a la Autoridad de Trabajo" });
              if (c.fecha_fin && c.fecha_fin < hoyLima() && !c.anulado_at) {
                hitos.push({ fecha: c.fecha_fin, texto: "Vencimiento detectado · sistema", alerta: true });
              }
              if (c.anulado_at) {
                hitos.push({ fecha: c.anulado_at.slice(0, 10), texto: `Anulado: ${c.anulado_motivo}`, alerta: true });
              }
              hitos.sort((x, y) => (x.fecha < y.fecha ? 1 : x.fecha > y.fecha ? -1 : 0));

              return (
                <>
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-serif text-xl">{c.persona}</h2>
                      <p className="text-sm text-taupe">
                        {TIPO_CONTRATO[c.tipo] ?? c.tipo}
                        {c.sede && ` · ${c.sede}`} ·{" "}
                        {c.fecha_fin
                          ? `${formatearFecha(c.fecha_inicio)} – ${formatearFecha(c.fecha_fin)}`
                          : `desde ${formatearFecha(c.fecha_inicio)}, sin fecha de término`}
                      </p>
                    </div>
                    <Insignia variante={insignia.variante} className="shrink-0">
                      {insignia.texto}
                    </Insignia>
                  </div>

                  <div className="mb-4 grid gap-4 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)]">
                    <div className="rounded-2xl bg-hueso p-4 text-center">
                      {/* CAMBIO (0430): el título dice si está FIRMADO
                          (fecha_firma) — "Sin escaneado" ya no significa "sin
                          firmar", puede estar firmado por autoservicio
                          digital y no tener ningún escaneo. */}
                      <p className="font-serif text-base">
                        {c.fecha_firma ? "Firmado" : "Sin firmar"}
                      </p>
                      <p className="mb-3 text-xs text-taupe">
                        {c.fecha_firma
                          ? formatearFecha(c.fecha_firma) + (c.storage_path ? "" : " · sin escaneo")
                          : "todavía sin firmar"}
                      </p>
                      {c.storage_path && (
                        <Boton variante="secundario" tamano="sm" className="mb-1.5 w-full bg-papel" onClick={() => verDocumento(c.storage_path!)}>
                          Ver escaneo
                        </Boton>
                      )}
                      <Boton
                        variante="secundario"
                        tamano="sm"
                        className="w-full bg-papel"
                        onClick={() => {
                          setDetalleId(null);
                          void abrirGenerado(c);
                        }}
                      >
                        Ver / imprimir
                      </Boton>
                    </div>

                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1 self-start text-sm">
                      <dt className="text-taupe">Cargo</dt>
                      <dd className="text-right">{c.cargo}</dd>
                      <dt className="text-taupe">Remuneración</dt>
                      <dd className="text-right tabular-nums">S/ {Number(c.remuneracion_mensual).toFixed(2)}</dd>
                      <dt className="text-taupe">Copia entregada</dt>
                      <dd className={`text-right ${c.copia_entregada_at ? "text-verde" : "text-taupe"}`}>
                        {c.copia_entregada_at ? formatearFecha(c.copia_entregada_at) : "falta"}
                      </dd>
                      {/* Ningún tipo se registra ante la Autoridad de Trabajo
                          (0470, D. Leg. 1246): ese trámite no le corresponde
                          a nadie desde 2016. Solo se muestra si ya quedó una
                          fecha anotada de antes — no como algo pendiente. */}
                      {c.comunicado_mtpe_at && (
                        <>
                          <dt className="text-taupe">MTPE</dt>
                          <dd className="text-right text-taupe">{formatearFecha(c.comunicado_mtpe_at)}</dd>
                        </>
                      )}
                      <dt className="text-taupe">Generado por</dt>
                      <dd className="text-right">{c.generado_por ?? "—"}</dd>
                    </dl>
                  </div>

                  <div className="mb-4 border-t border-sand pt-3">
                    <p className="mb-2 font-serif text-base">Su historia</p>
                    <ul className="space-y-1">
                      {hitos.map((h, i) => (
                        <li key={`${h.fecha}-${i}`} className="flex gap-3 text-sm">
                          <span className="w-[5.5rem] shrink-0 tabular-nums text-xs text-taupe">{fechaCorta(h.fecha)}</span>
                          <span className={h.alerta ? "text-rojo" : ""}>{h.texto}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* EL HISTORIAL DE LA PERSONA, aquí y no en una sección aparte: «Ver historial» en el menú de una
                      fila es una pregunta sobre ESA persona, así que lo anterior —renovaciones, convenios, anulados— se
                      lista debajo y se abre con un toque. Antes vivía en un bloque plegado con todas las personas juntas. */}
                  {(() => {
                    const delaPersona = contratos
                      .filter((x) => x.persona_id === c.persona_id)
                      .sort((x, y) => y.generado_at.localeCompare(x.generado_at));
                    if (delaPersona.length < 2) return null;
                    return (
                      <div className="mb-4 border-t border-sand pt-3">
                        <p className="mb-2 font-serif text-base">Todos sus documentos · {delaPersona.length}</p>
                        <ul className="divide-y divide-sand/60">
                          {delaPersona.map((x) => {
                            const actual = x.id === c.id;
                            return (
                              <li key={x.id}>
                                <button
                                  type="button"
                                  disabled={actual}
                                  onClick={() => setDetalleId(x.id)}
                                  className="flex w-full flex-wrap items-baseline justify-between gap-x-3 py-1.5 text-left text-sm enabled:hover:bg-crema/60 disabled:cursor-default"
                                >
                                  <span className={actual ? "font-medium" : ""}>
                                    {TIPO_CONTRATO[x.tipo] ?? x.tipo} ·{" "}
                                    {formatearFecha(x.fecha_inicio)} – {x.fecha_fin ? formatearFecha(x.fecha_fin) : "indeterminado"}
                                  </span>
                                  <span className="text-xs text-taupe">
                                    {actual
                                      ? "este"
                                      : x.anulado_at
                                        ? "anulado"
                                        : x.fecha_firma
                                          ? "firmado"
                                          : "sin firmar"}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    );
                  })()}

                  <div className="flex flex-wrap items-center gap-2 border-t border-sand pt-3">
                    {/* CAMBIO (0430): "editable" es "sin firmar" (fecha_firma),
                        no "sin escaneo". */}
                    {vive && !c.fecha_firma && (
                      <Boton
                        variante="primario"
                        onClick={() => {
                          setDetalleId(null);
                          void empezarEdicion(c);
                        }}
                      >
                        Editar
                      </Boton>
                    )}
                    {vive && !c.storage_path && (
                      <Boton
                        variante="secundario"
                        onClick={() => {
                          setDetalleId(null);
                          abrirSubida(c.id);
                        }}
                      >
                        {c.fecha_firma ? "Adjuntar escaneo de respaldo" : "Subir firmado"}
                      </Boton>
                    )}
                    {vive && c.fecha_firma && !c.copia_entregada_at && (
                      <Boton variante="secundario" onClick={() => void marcarTramite(c.id, "copia")}>
                        Marcar copia entregada
                      </Boton>
                    )}
                    <Boton variante="enlace" className="ml-auto text-sm" onClick={() => setDetalleId(null)}>
                      Cerrar
                    </Boton>
                    {/* Se queda nativo, igual que su gemelo del archivo: el
                        hover taupe → rojo no coincide con el de <Boton
                        variante="enlace"> y forzarlo deja el color final
                        librado al orden de generación de Tailwind. */}
                    {vive && (
                      <button
                        className="ml-4 text-sm text-taupe underline underline-offset-2 hover:text-rojo"
                        onClick={() => {
                          setDetalleId(null);
                          setAnulando(c.id);
                        }}
                      >
                        Anular
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {htmlFinalModal && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4 print:static print:block print:bg-transparent print:p-0"
          onClick={() => setDocumentoAbierto(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Contrato generado"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-flotante border border-sand bg-crema print:bg-transparent print:max-h-none print:w-auto print:max-w-none print:overflow-visible print:rounded-none print:border-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-sand bg-sand/30 px-4 py-2 print:hidden">
              <Boton variante="primario" onClick={imprimir}>
                Imprimir / Guardar como PDF
              </Boton>
              <Boton variante="enlace" onClick={() => setDocumentoAbierto(null)}>
                Cerrar
              </Boton>
            </div>
            <div
              className="hoja overflow-y-auto p-8 text-sm leading-relaxed print:overflow-visible print:p-0"
              dangerouslySetInnerHTML={{ __html: htmlFinalModal }}
            />
          </div>
        </div>
      )}
    </main>
  );
}
