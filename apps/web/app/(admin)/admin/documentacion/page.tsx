"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { useRolActual } from "@/lib/admin/use-rol";
import { useTituloDocumento } from "@/lib/admin/use-titulo-documento";
import { useFiltroGuardado } from "@/lib/admin/use-filtro-guardado";
import { Cargando } from "@/components/cargando";
import { Marca } from "@/components/marca";
import { PapelBono, TextoBono } from "@/components/papel-bono";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { AREAS_FALLBACK, cargoParaUnPapel, parseAreas, type Area } from "@/lib/areas";
import { useToast } from "@/components/toast";
import { Boton } from "@/components/ui/boton";
import { Campo, CampoSelect } from "@/components/ui/campo";
import { BuscadorPersona } from "@/components/ui/buscador-persona";
import { useSedesPorId } from "@/lib/admin/use-sedes";
import { Tabla, TablaEncabezado, Th, Fila } from "@/components/ui/tabla";
import { CabeceraPagina } from "@/components/ui/cabecera-pagina";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Insignia } from "@/components/ui/insignia";
import { Menu, MenuItem } from "@/components/ui/menu";
import { Modal } from "@/components/ui/modal";
import { Drawer } from "@/components/ui/drawer";
import { ImprimibleAparte, useImprimirAparte } from "@/components/ui/imprimible-aparte";
import { AyudaPantalla } from "@/components/ui/ayuda-pantalla";
import { ParaAtender } from "@/components/ui/para-atender";
import { Pestanas } from "@/components/ui/pestanas";
import { sobretituloDeHoy } from "@/lib/admin/sobretitulo";
import { subirArchivoConProgreso } from "@/lib/subir-archivo";
import { abrirArchivoFirmado } from "@/lib/abrir-archivo-firmado";
import { EMPRESA, hoyLima, rangoDelMesLima, puedeEstamparFirmaDeEmpresa, puedeGestionarCatalogos } from "@cayla-dynamic/shared";

// Documentación de CAYLA: eliges el documento y la persona, y sale listo para
// imprimir y firmar con sus datos ya puestos.
//
// POR QUÉ EXISTE. Todo el trabajo del 2026-07-28/29 sobre la estructura
// remunerativa depende de papeles firmados que hasta ahora no existían. Un
// concepto no remunerativo sin su documento de respaldo no es un concepto: es un
// monto que alguien decidió. Y el caso que más se cita en contra —Exp. 1038-2019—
// declaró remuneración una movilidad justamente por «ausencia de criterios
// objetivos», no por el monto.
//
// El sustento no puede vivir en la cabeza de Felipe ni en un Word suelto. Vive
// aquí, sale con los datos de la persona y con fecha, y se archiva firmado.
// La razón social y el RUC ya no se escriben acá: viven en `EMPRESA`
// (packages/shared/src/empresa.ts) desde el 2026-08-19, porque eran el mismo
// dato copiado a mano en ocho documentos distintos.
//
// El firmante NO se fue con ellos, y la distinción es la que importa: la
// identidad de la empresa es igual en cualquier papel, mientras que quién lo
// suscribe depende del documento. Estos dos valores solo son el arranque de un
// estado editable —el nombre y el cargo reales salen de la ficha de quien firma
// (0147)— y compartirlos habría convertido «por si la 0147 no está pegada» en
// «el firmante de CAYLA», que es otra cosa.
const FIRMANTE_POR_DEFECTO = {
  nombre: "Alvarez Pereyra Felipe Miguel",
  cargo: "Gerencia General",
};

// La tarifa se LEE del sistema y no se escribe aquí: si alguien la cambia y el
// documento dijera otra cosa, el papel contradiría a la boleta — que es
// exactamente lo que no queremos.
//
// Desde la 0118 vive en `parametros_laborales`, VERSIONADA por vigencia, y no en
// `configuracion`. El cambio importa para este documento más que para cualquier
// otra pantalla: acá se lee la tarifa VIGENTE HOY, que es la que hay que firmar.
// Si mañana sube el pasaje y se abre una fila nueva, este documento saldrá con la
// tarifa nueva y el anterior seguirá describiendo correctamente el periodo que
// cubrió — que es justamente por lo que se versionó.
//
// ⇩ 2026-08-05 · AQUÍ HABÍA UN `TARIFA_POR_DEFECTO = 10` Y ESE ERA EL BUG.
//
// La declaración de Taller LIM salía impresa con S/ 10.00 mientras la planilla
// le pagaba S/ 12.00, que es lo que la 0142 fijó para Lima. Dos causas encadenadas:
//
//   1. La pantalla leía SIEMPRE la fila general (`sede_codigo` nulo) y nunca la
//      de la sede de la persona. La general vale 0.00 desde la 0118 —nace
//      apagada a propósito—, así que la lectura fallaba el «> 0»…
//   2. …y caía a este 10 escrito a mano, que se veía perfectamente creíble.
//
// Un valor por defecto convirtió «no tengo el dato» en «el dato es 10». Por eso
// ya no hay ninguno: sin fila aplicable, la tarifa es `null` y el documento lo
// dice en vez de imprimir una cifra. Es la misma regla que el resto del repo
// —nada de listas ni montos escritos a mano cuando el dato vive en una tabla—,
// y acá pesa más que en ninguna pantalla, porque este papel se firma.

type TipoDoc = "ruta" | "politica" | "bono";

const DOCS: { id: TipoDoc; titulo: string; para: string; necesitaPersona: boolean }[] = [
  {
    id: "ruta",
    titulo: "Declaración de ruta y gasto de transporte",
    para: "La firma cada integrante. Es el criterio objetivo que sostiene el monto de movilidad.",
    necesitaPersona: true,
  },
  {
    id: "politica",
    titulo: "Política de movilidad supeditada a asistencia",
    para: "La emite CAYLA, una sola vez. Va fechada el día en que empezó a pagarse movilidad: rige desde ahí en adelante.",
    necesitaPersona: false,
  },
  {
    id: "bono",
    titulo: "Asignación por cumpleaños — constancia de entrega",
    para: "La firma quien la recibe, en el mes de su onomástico. Es lo que acredita la causa del pago.",
    necesitaPersona: true,
  },
];

// EL MONTO DEL BONO NO ESTÁ ESCRITO ACÁ, Y ESE ES EL PUNTO.
//
// Se decidió con Felipe el 2026-07-31 tras comparar cinco alternativas: igual
// para todos y sin condición de antigüedad, porque escalarlo por rango o atarlo
// al tiempo de servicio lo devuelve a ser remuneración.
//
// Desde la 0165 la verdad vive en `parametros_laborales` (clave
// `bono_onomastico`), versionada por `vigente_desde` — la misma fila dice cuánto
// vale y desde cuándo rige la política.
//
// ⇩ 2026-08-06 · ACÁ HUBO UN `BONO_POR_DEFECTO = 180` Y SE BORRÓ.
//
// Era un respaldo por si la 0165 no estaba pegada, y hoy acertaba: el bono es
// 180 para todo el mundo, así que el número de respaldo era el correcto. La
// razón de sacarlo es la de mañana, no la de hoy.
//
// El día que el monto cambie —se cierra la fila de 180 y se abre la de 200— basta
// que la nueva quede mal fechada, o que se cierre una sin abrir la otra, para que
// la consulta vuelva vacía y la constancia se imprima con 180. Alguien firmaría
// «recibí S/ 180.00» habiendo cobrado otra cosa, en un papel que se ve
// perfectamente normal. Es exactamente lo que pasó con la movilidad: el código
// decía 10, la base no contestaba, y Taller LIM firmaba S/ 10.00 mientras cobraba
// S/ 12.00.
//
// Un valor de respaldo convierte «no tengo el dato» en «el dato es 180». En un
// documento que se firma, eso no es tolerancia a fallos: es una afirmación falsa
// con rúbrica. Sin fila aplicable, `bonoMonto` es null y la constancia NO SE
// IMPRIME — dice qué falta, igual que la declaración de ruta.

interface Persona {
  id: string;
  nombres: string;
  apellidos: string;
  documento: string | null;
  /** El cargo de la ficha (0182). La declaración de ruta lo imprime con `cargoParaUnPapel`, no `funcion`, que es el código del área. */
  cargo: string | null;
  funcion: string;
  sede_base_id: string;
  fecha_ingreso: string;
  // DERIVADA de tipo_vinculo (0085), no se escribe: es false para 'rxh' y
  // 'no_trabajador'. Decide quién viene desmarcado — ver `cargar()`.
  en_planilla: boolean;
  tipo_vinculo: string;
}

// Cómo se llama en pantalla cada vínculo, para que quien mira la lista entienda
// POR QUÉ alguien viene desmarcado en vez de tener que acordarse.
const ETIQUETA_VINCULO: Record<string, string> = {
  rxh: "recibo por honorarios",
  no_trabajador: "no trabajador",
  practicante: "practicante — modalidad formativa",
};

// Una tarifa de movilidad vigente. `sede_codigo` en null es la general — la que
// aplica a una sede que no tiene fila propia. Los campos son opcionales porque
// si la 0130 no está pegada la consulta devuelve filas sin `sede_codigo` y el
// documento tiene que seguir saliendo igual que antes.
// El documento lo lee gente de fuera de CAYLA — un inspector, un abogado. «AQP»
// no le dice nada; «Arequipa» sí.
const SEDE_CIUDAD: Record<string, string> = {
  AQP: "Arequipa",
  TRU: "Trujillo",
  LIM: "Lima",
  CCO: "Central",
};

interface TarifaSede {
  valor: number;
  sustento: string | null;
  sede_codigo?: string | null;
}

function fechaLarga(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("es-PE", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

// Una línea para llenar a mano. Los documentos que se firman tienen que poder
// completarse con lapicero: la persona declara su ruta en el momento, delante de
// quien se lo entrega, y no antes en una pantalla.
function Linea({ ancho = "12rem" }: { ancho?: string }) {
  return <span className="inline-block border-b border-tinta align-bottom" style={{ width: ancho }} />;
}

// El bloque de firma de los tres documentos: el espacio de la rúbrica, la raya,
// el nombre y el cargo. Vive en un solo sitio a propósito — antes estaba escrito
// tres veces y solo una de las tres estampaba la firma escaneada, así que la
// política salía firmada y la declaración de ruta con la raya en blanco.
//
// El alto del espacio es FIJO y el mismo con imagen y sin ella. Sin eso, en un
// documento de dos columnas la que lleva firma empujaría su raya hacia abajo y
// el papel saldría con las dos firmas descuadradas.
function BloqueFirma({ imagen, nombre, pie }: {
  imagen?: string | null;
  nombre: string;
  pie: string;
}) {
  return (
    <div className="text-center">
      <div className="flex h-24 items-end justify-center">
        {imagen && (
          <img src={imagen} alt="" aria-hidden className="firma-tinta block h-24 w-auto max-w-full" />
        )}
      </div>
      <div className="mb-1 border-t border-tinta pt-2 text-xs">{nombre}</div>
      <p className="text-xs text-taupe">{pie}</p>
    </div>
  );
}

interface FilaTablero {
  persona_id: string;
  persona: string;
  sede: string;
  fecha_ingreso: string | null;
  ruta_id: string | null;
  ruta_firmada_el: string | null;
  ruta_monto: number | null;
  ruta_negativa: boolean;
  ruta_desfasada: boolean;
  /** No null = la firmó ella misma desde /mio/movilidad (0423); null = fue el
   *  escaneo de siempre, subido a mano. Las dos cuentan igual para `estado`. */
  ruta_firma_persona_confirmada_at: string | null;
  bono_id: string | null;
  bono_anio: number | null;
  bono_firmada_el: string | null;
  bono_mes: number | null;
  // Desde la 0630 lo calcula `fn_bono_cumpleanos_de`, la misma regla que Info y
  // la firma. Esta pantalla ya NO lo usa: la pestaña del bono lee
  // `fn_bonos_cumpleanos_del_anio` (ver `FilaBono`), porque el tablero calla a
  // quien tiene el contrato por vencer y ese silencio fue el defecto de diciembre.
  bono_estado: "ok" | "sin_fecha" | "no_aplica" | "este_mes" | "no_pidio" | "proximo" | null;
  estado: "sin_ruta" | "se_nego" | "ok";
  /** 0492 — firmada, pero toca renovarla: 'incompleta' (versión corta, sin
   *  pasaje) o 'vencida' (un año). La renueva la propia persona desde Info, y
   *  mientras tanto sigue sosteniendo el pago. Sin la 0492 pegada no llega. */
  ruta_por_renovar?: "incompleta" | "vencida" | null;
}

// Lo que se escribe bajo la insignia cuando una declaración firmada toca
// renovarla (0492). Un solo lugar para la tabla y para las tarjetas del móvil.
const POR_RENOVAR: Record<"incompleta" | "vencida", string> = {
  incompleta: "por renovar · versión corta",
  vencida: "por renovar · pasó un año",
};

/**
 * Una fila de la pestaña «Cargos de cumpleaños», tal como la da
 * `fn_bonos_cumpleanos_del_anio` (0630): todas las personas activas, sin el
 * filtro de fin de contrato del tablero. Le toca a quien está en su mes aunque
 * su contrato termine ese mes — y esas son justo las que el tablero no veía.
 */
interface FilaBono {
  persona_id: string;
  persona: string;
  sede: string;
  bono_mes: number | null;
  bono_estado: "no_aplica" | "sin_fecha" | "proximo" | "este_mes" | "no_pidio"
    | "pedido" | "en_boleta" | "entregado";
  /** Último día para firmarlo (dos días antes del cierre del periodo de su mes). */
  bono_plazo_hasta: string | null;
  bono_id: string | null;
  bono_firmada_el: string | null;
  bono_monto: number | null;
  bono_via: "boleta" | "transferencia" | "papel" | null;
  bono_periodo_fin: string | null;
  bono_entregado_el: string | null;
}

// Qué exige acción de Desarrollo Organizacional y qué no. Se escribe una vez
// acá y no repartido en cada `if` de la tabla: el día que se agregue un estado,
// se decide en un solo lugar de qué lado cae. Desde la 0630 solo `este_mes`
// pide algo: pasado el plazo es `no_pidio`, que ya no se puede firmar.
const BONO_PENDIENTE = new Set<FilaBono["bono_estado"]>(["este_mes"]);
// Hay constancia firmada este año, por cualquier vía.
const BONO_FIRMADO = new Set<FilaBono["bono_estado"]>(["pedido", "en_boleta", "entregado"]);

/** «29/12», para una insignia que no cabe en largo. */
function diaMesCorto(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

const MES_LARGO = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

// Lo que dice el panel de subida según el papel que se está archivando. Va en
// una tabla y no en tres `if` dentro del render porque son el mismo formulario
// diciendo tres cosas distintas: el día que se agregue un cuarto documento, se
// agrega una fila acá y el panel ya sabe atenderlo.
const ETIQUETA_SUBIDA: Record<TipoDoc, {
  titulo: string;
  deQue: string;
  archivo: string;
  fecha: string;
  ayuda: string;
  ejemploNota: string;
}> = {
  ruta: {
    titulo: "Subir la declaración firmada",
    deQue: "de la declaración",
    archivo: "Declaración firmada",
    fecha: "Fecha en que se firmó",
    ayuda: "El monto se guarda solo, con la tarifa vigente de su sede. No hace falta transcribir la ruta: el escaneo ya la dice.",
    ejemploNota: "ej. firmada en la tienda",
  },
  politica: {
    titulo: "Subir la política de movilidad firmada",
    deQue: "de la política",
    archivo: "Política firmada",
    fecha: "Fecha en que se firmó",
    ayuda: "Es un solo documento para toda la empresa, sin persona. Viene con la fecha en que empezó a pagarse movilidad, que es la que sale impresa en el papel: déjala así. Si la cambias por una posterior, el sistema lo va a seguir avisando — un documento fechado después de los pagos que justifica no los justifica.",
    ejemploNota: "ej. firmada junto con el reglamento interno",
  },
  bono: {
    titulo: "Subir el cargo de la asignación por cumpleaños",
    deQue: "del cargo",
    archivo: "Cargo firmado",
    fecha: "Fecha en que se entregó y firmó",
    ayuda: "El año del bono sale de esta fecha, no del día de hoy: un cargo de diciembre que se sube en enero sigue siendo el del año que pasó.",
    ejemploNota: "ej. entregado en efectivo con el sueldo",
  },
};

interface EstadoPolitica {
  id: string | null;
  cargada: boolean;
  fecha_firma: string | null;
  primer_pago: string | null;
  llego_tarde: boolean;
  storage_path: string | null;
}

/**
 * Una fila de `fn_documentos_listar` — el archivo tal como quedó guardado.
 *
 * Se declaran solo los campos que esta pantalla usa. La RPC devuelve más (monto
 * declarado, ruta, año, negativa); traerlos aquí sin usarlos invitaría a
 * pintarlos, y este historial se lee para responder una sola pregunta: qué papel
 * regía en cada momento y por qué dejó de regir.
 */
interface DocArchivado {
  id: string;
  persona_id: string | null;
  tipo: string;
  fecha_firma: string | null;
  ruta_declarada: string | null;
  storage_path: string | null;
  firma_persona: string | null;
  /** Lo que dice la constancia del bono (tipo=bono): el monto que firmó, no el
   *  vigente hoy. En la ruta es la tarifa de su sede. */
  monto_declarado: number | null;
  nota: string | null;
  registrado_por: string | null;
  /** La firma de CAYLA de ESTE documento, quién y con qué cargo (0616): la de su día, no la de hoy. */
  firma_empresa: string | null;
  firmante_empresa_nombre: string | null;
  firmante_empresa_cargo: string | null;
  anulado_at: string | null;
  anulado_motivo: string | null;
  /** Es la fila que hoy cuenta para su tipo y su persona — mismo desempate
   *  que ya usa el candado de la 0425 (fecha_firma desc, created_at desc, id
   *  desc), calculado una sola vez por `fn_documentos_listar`. */
  vigente: boolean;
  /** Solo tipo=ruta, y solo desde la 0429 — null en todo lo firmado antes:
   *  esa fecha vivía únicamente adentro de `ruta_declarada`. */
  ruta_distrito: string | null;
  ruta_provincia: string | null;
  ruta_medios_ida: number | null;
  ruta_medios_vuelta: number | null;
  /** Solo tipo=ruta, y solo desde la 0489 — null en lo firmado antes. El
   *  taxi también es null cuando declaró que no lo usa. */
  ruta_costo_pasaje: number | null;
  ruta_gasto_diario: number | null;
  ruta_costo_taxi: number | null;
  ruta_frecuencia_taxi: number | null;
}

const MAX_BYTES_DOC = 50 * 1024 * 1024;
const TIPOS_DOC = "image/jpeg,image/png,image/heic,image/webp,application/pdf";

export default function DocumentacionPage() {
  const sedePorId = useSedesPorId();
  const router = useRouter();
  const rol = useRolActual();
  const puede = puedeGestionarCatalogos(rol);
  const { avisar } = useToast();
  const supabase = useMemo(() => createAdminSupabaseClient(), []);

  const [tipo, setTipo] = useState<TipoDoc>("ruta");
  const [personas, setPersonas] = useState<Persona[]>([]);
  // Las áreas, para el papel de quien no tiene cargo escrito: se piden a la base, como en el memo, y si fallan queda el respaldo del seed.
  const [areas, setAreas] = useState<Area[]>(AREAS_FALLBACK);
  useEffect(() => {
    void supabase.rpc("fn_areas").then(({ data, error }) => setAreas(parseAreas(data, error)));
  }, [supabase]);
  const [sedes, setSedes] = useState<Map<string, string>>(new Map());
  // sede_base_id → CÓDIGO de la sede. Va aparte de `sedes`, que guarda el nombre
  // para imprimir («Taller LIM»), porque las tarifas se buscan por código («LIM»).
  // Tenerlas en un solo mapa fue justamente el bug: se comparaba `sede_codigo`
  // contra el nombre, no coincidía nunca y todo el mundo cobraba la tarifa
  // general. Dos preguntas distintas, dos mapas distintos.
  const [sedeCodigo, setSedeCodigo] = useState<Map<string, string>>(new Map());
  const [personaId, setPersonaId] = useState<string>("");
  // La tarifa GENERAL (la fila sin sede). `null` cuando no hay ninguna aplicable
  // — que es el estado real hoy, porque la general vale 0.00 desde la 0118.
  const [tarifa, setTarifa] = useState<number | null>(null);
  const [sustento, setSustento] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  // Quién NO recibe el documento. Se guarda la exclusión y no la inclusión a
  // propósito: el caso normal es que lo reciba todo el equipo, así que una
  // persona nueva entra sola en la lista sin que nadie tenga que acordarse.
  const [excluidos, setExcluidos] = useState<Set<string>>(new Set());
  // El nombre y el cargo que se imprimen. Salen de la ficha de esa persona
  // (0147) y no de un texto escrito acá: así el nombre impreso y la firma
  // estampada no pueden ser de dos personas distintas. Arrancan con la
  // constante de siempre por si la 0147 aún no está pegada en producción.
  const [firmanteNombre, setFirmanteNombre] = useState(FIRMANTE_POR_DEFECTO.nombre);
  const [firmanteCargo, setFirmanteCargo] = useState(FIRMANTE_POR_DEFECTO.cargo);
  const [tarifas, setTarifas] = useState<TarifaSede[]>([]);
  // El monto del bono, leído de `parametros_laborales` (0165). `null` mientras no
  // haya fila vigente — y `null` significa «no hay monto», nunca «pon el de
  // siempre». Mismo criterio que `tarifa` con la movilidad.
  const [bonoMonto, setBonoMonto] = useState<number | null>(null);
  // persona_id → fecha de término del contrato, para quien ya la tiene fijada.
  const [finContrato, setFinContrato] = useState<Map<string, string>>(new Map());

  // ── El tablero de firmas ────────────────────────────────────────────────
  const [tablero, setTablero] = useState<FilaTablero[]>([]);
  // La pestaña del bono (0630). `errorBonos` existe porque, a diferencia del
  // resto de la pantalla, una lista vacía aquí se lee «nadie tiene pendiente»:
  // si no se pudo leer, hay que decirlo.
  const [bonos, setBonos] = useState<FilaBono[]>([]);
  const [errorBonos, setErrorBonos] = useState(false);
  const [politica, setPolitica] = useState<EstadoPolitica | null>(null);
  /**
   * Todo lo archivado, tal como lo devuelve `fn_documentos_listar` — incluidas
   * las filas anuladas, que son el historial.
   *
   * Se guarda la lista entera y no solo los paths porque la política necesita
   * las dos cosas: abrir el archivo vigente Y enseñar qué versiones hubo antes,
   * quién las registró y por qué se reemplazaron. Ese relato es lo que sostiene
   * los pagos de movilidad ya hechos si alguien pregunta qué documento regía.
   */
  const [documentos, setDocumentos] = useState<DocArchivado[]>([]);
  /** Anulación en curso: qué fila y con qué motivo. Null = nadie está anulando.
   *  `etiqueta` nombra de QUIÉN es el documento en la pregunta de confirmación
   *  — la política no tiene una (es de la empresa, no de una persona), una
   *  ruta o un bono sí. */
  const [anulando, setAnulando] = useState<{ id: string; motivo: string; etiqueta?: string } | null>(null);
  // Qué se está subiendo. `que` decide todo lo demás: la política no lleva
  // persona, el bono no lleva monto y solo la ruta admite negativa. Antes esto
  // era un `{personaId, negativa}` y el tipo iba fijo en «ruta» dentro del
  // guardado — por eso solo se podía subir uno de los tres documentos.
  const [subiendo, setSubiendo] = useState<
    { que: TipoDoc; personaId: string | null; negativa: boolean } | null
  >(null);
  const [archivoDoc, setArchivoDoc] = useState<File | null>(null);
  // NACE CON LA FECHA DE HOY, no vacía. Ver la regla en CLAUDE.md: un campo de
  // fecha vacío que bloquea el envío depende de que el navegador entregue el
  // valor, y Safari no siempre lo hace — el 2026-08-26 un descanso médico real
  // no se pudo registrar por eso, con la fecha pintada en el campo y vacía por
  // dentro. Hoy es lo más probable para un papel que se acaba de firmar, se ve
  // en pantalla y se corrige en un clic.
  const [fechaFirma, setFechaFirma] = useState(hoyLima());
  const [notaDoc, setNotaDoc] = useState("");
  const [progresoDoc, setProgresoDoc] = useState<number | null>(null);
  const [guardandoDoc, setGuardandoDoc] = useState(false);

  // «Ver» de una firma digital: no hay archivo que abrir —el texto y la firma
  // viven en columnas, no en storage— así que se arma el mismo documento con
  // membrete que ya se ve al imprimir, pero con los datos reales en vez de
  // rayas en blanco. Pedido de Felipe: que se vea «tal cual el documento
  // firmado», igual que el visor de contratos.
  const [verFirma, setVerFirma] = useState<{
    persona: string; documento: string | null; cargo: string | null; sedeNombre: string;
    texto: string | null; firma: string | null; fecha: string | null; tarifa: number | null;
    // Las piezas por separado (0429) — cuando existen, se arma la MISMA lista
    // numerada que ya usa /mio/movilidad al firmar. En lo firmado antes de la
    // 0429 no existen, y ahí se cae al párrafo de `texto` tal cual: es el
    // texto real que esa persona firmó, y no hay forma honesta de partirlo en
    // columnas que no existían ese día.
    distrito: string | null; provincia: string | null; mediosIda: number | null; mediosVuelta: number | null;
    // Pasaje y taxi (0489), con el mismo criterio: null en lo firmado antes.
    costoPasaje: number | null; gastoDiario: number | null;
    costoTaxi: number | null; frecuenciaTaxi: number | null;
    // La firma de CAYLA de esta declaración (0616): la de su día, no la de hoy.
    firmaEmpresa: string | null; firmanteNombre: string | null; firmanteCargo: string | null;
  } | null>(null);
  // El nombre con que el navegador propone guardar el PDF, y la copia que se imprime aparte del modal.
  const { copia: copiaFirma, preparando: preparandoFirma, imprimir: imprimirFirma } = useImprimirAparte(
    verFirma ? `Declaración de ruta — ${verFirma.persona}` : null,
  );
  // La firma de la empresa para ese visor — ver el comentario junto a
  // `fn_firma_empresa` en `cargar()`.
  const [firmaEmpresaGlobal, setFirmaEmpresaGlobal] = useState<string | null>(null);
  // Cómo se firma la política (0531): con la firma que el sistema ya tiene de
  // quien firma por CAYLA, o subiendo el papel firmado a mano como siempre.
  // Arranca en «sistema» cuando esa firma existe — es lo que se pidió: no
  // tener que imprimir, firmar y escanear para algo que el sistema ya sabe.
  const [modoPolitica, setModoPolitica] = useState<"sistema" | "archivo">("archivo");
  // La política armada con la firma estampada, oculta, para congelarla tal
  // cual al firmar: lo que se guarda es exactamente lo que se ve impreso.
  const politicaParaFirmarRef = useRef<HTMLDivElement>(null);
  // «Ver» de una política firmada desde el sistema: no hay archivo en storage,
  // el documento congelado vive en `documento_html`.
  const [verPolitica, setVerPolitica] = useState<{ html: string; fecha: string | null } | null>(null);
  // «Ver» de un cargo de cumpleaños firmado desde el sistema (0477). Mismo
  // motivo que `verFirma`: no hay archivo en storage, la firma vive en una
  // columna. Antes de esto, esas filas decían «Firmado» y no había forma de
  // abrir lo firmado: el botón «Ver» solo existía para un escaneo.
  const [verBono, setVerBono] = useState<{
    persona: string; documento: string | null; monto: number | null;
    fecha: string | null; firma: string | null; practicante: boolean;
    // La firma de CAYLA de esta constancia (0616): la de su día, no la de hoy.
    firmaEmpresa: string | null; firmanteNombre: string | null; firmanteCargo: string | null;
  } | null>(null);
  // Las hojas que se imprimen de una vez. `null` = modo normal, una sola hoja:
  // la de la persona elegida arriba. Se llena, se imprime y se vacía; no es un
  // modo en el que la pantalla se quede.
  const [lote, setLote] = useState<Persona[] | null>(null);
  // persona_id → sede donde TRABAJA, que es a dónde hay que llevarle el papel.
  // Distinta de su sede base solo para quien tenga sede física declarada (0166):
  // Estefany figura en Central y trabaja dentro de la tienda de Arequipa, así que
  // su declaración va en el sobre de Arequipa y no en uno aparte.
  const [sedeDeReparto, setSedeDeReparto] = useState<Map<string, string>>(new Map());

  // ── Rediseño 2026-09-14: bandeja de gestión documental ─────────────────
  // Mismo patrón que ya usa Equipo (`equipo.sede`): un select persistido por
  // navegador, nunca por búsqueda de texto ni por estado (ver el comentario
  // del propio hook). El estado y la búsqueda arrancan siempre en "todos" —
  // quien entra a la pantalla ve el panorama completo antes de filtrar.
  const [filtroSede, setFiltroSede] = useFiltroGuardado("documentacion.sede", "todas");
  const [filtroEstado, setFiltroEstado] = useState<"todos" | "pendientes" | "firmados" | "negativas">("todos");
  const [busca, setBusca] = useState("");
  // ?persona=<id> — llega desde la Bandeja (una revisión de ruta pedida). Se
  // aplica UNA vez, escribiendo su nombre en el buscador: queda a la vista y
  // se borra con «Limpiar filtros», en vez de un filtro escondido. El ref evita
  // que cada recarga tras subir un papel vuelva a pisar lo que se escribió.
  const personaUrlAplicada = useRef(false);
  const [generarAbierto, setGenerarAbierto] = useState(false);
  // Qué documento se está mirando: una pestaña por familia (ruta, cargo de cumpleaños, política de la empresa).
  const [pestana, setPestana] = useState<"rutas" | "cumples" | "politica">("rutas");
  // A quién devolverle el foco al cerrar el cajón de subida: el botón que lo abrió.
  const volverFocoSubida = useRef<HTMLElement | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  // LA TARIFA QUE LE TOCA A UNA PERSONA. Primero la fila de SU sede; si su sede
  // no tiene fila propia, la general. Es el MISMO orden de preferencia que usan
  // `fn_planilla_calcular` (0142) y `fn_documentos_tablero` (0157), y por eso se
  // escribe una sola vez acá: el monto que se firma en el papel y el que se paga
  // en la boleta no pueden salir de dos lecturas distintas del mismo parámetro.
  //
  // Devuelve `null` cuando no hay ninguna fila aplicable, o cuando la que hay
  // vale cero — que es como nace la general en la 0118. `null` significa «esta
  // sede no tiene tarifa», y quien lo recibe tiene que DECIRLO, nunca rellenarlo
  // con un número: una declaración firmada con una cifra inventada no sostiene
  // la movilidad, la desmiente.
  function tarifaDeSede(sedeBaseId: string | null | undefined): number | null {
    const codigo = sedeBaseId ? sedeCodigo.get(sedeBaseId) : undefined;
    const suya = codigo ? tarifas.find((t) => t.sede_codigo === codigo) : undefined;
    const fila = suya ?? tarifas.find((t) => !t.sede_codigo);
    const valor = Number(fila?.valor);
    return Number.isFinite(valor) && valor > 0 ? valor : null;
  }

  // Imprimir el documento de una persona es poner la pantalla en él y llamar a
  // imprimir: la maquinaria que ya existía no se toca.
  // Imprimir de una vez las hojas que faltan. El flujo real nunca fue de a uno:
  // se saca el lote, se reparte por sede, y vuelve firmado en días distintos.
  // Un botón por fila obligaba a veinte pasadas por el diálogo de impresión, y
  // a la vigésima nadie recuerda cuáles ya sacó.
  function imprimirLote(que: TipoDoc, filas: { persona_id: string }[]) {
    const candidatas = filas
      .map((f) => personas.find((per) => per.id === f.persona_id))
      .filter((per): per is Persona => Boolean(per));

    // El bono necesita su monto, y sin él ninguna hoja acredita nada: eso frena
    // el lote entero porque le falta a todo el mundo a la vez.
    if (que === "bono" && bonoMonto === null) {
      avisar("error", "No hay monto de bono de onomástico vigente en el sistema, así que las constancias " +
        "saldrían sin la suma que acredita. Fíjalo en parámetros laborales (bono_onomastico).");
      return;
    }

    // La tarifa, en cambio, falta PERSONA POR PERSONA. Se sacan las que sí se
    // pueden y se dice quién quedó fuera: frenar las diecinueve buenas por una
    // sin tarifa es cambiar un problema de una persona por uno de veinte.
    const fuera = que === "ruta"
      ? candidatas.filter((per) => tarifaDeSede(per.sede_base_id) === null)
      : [];
    const quienes = candidatas.filter((per) => !fuera.includes(per));

    if (quienes.length === 0) {
      avisar("error", "Ninguna de estas personas tiene tarifa de movilidad vigente en su sede, así que no " +
        "hay ninguna declaración que imprimir.");
      return;
    }

    // Agrupadas por la sede a la que hay que llevarlas. Sin esto salen en el
    // orden del tablero —TRU, AQP y CCO mezcladas— y hay que separar dieciséis
    // hojas a mano mirando el encabezado de cada una. Una hoja en el sobre
    // equivocado es una persona que no firma, y no se descubre hasta que
    // alguien pregunta por ella.
    const ordenadas = [...quienes].sort((a, b) => {
      const sedeA = sedeCodigo.get(sedeDeReparto.get(a.id) ?? a.sede_base_id) ?? "";
      const sedeB = sedeCodigo.get(sedeDeReparto.get(b.id) ?? b.sede_base_id) ?? "";
      // Dentro de cada sede, por apellido: así el taco se recorre igual que la
      // lista de la pantalla y se puede ir tachando.
      return sedeA.localeCompare(sedeB) || a.apellidos.localeCompare(b.apellidos);
    });

    setTipo(que);
    setLote(ordenadas);
    // `window.print()` congela la pestaña con lo que haya pintado en ese
    // instante: sin ceder el turno al navegador para que renderice las hojas
    // nuevas, se imprimiría lo que había antes. No es un retardo de adorno.
    setTimeout(() => {
      window.print();
      // Se vacía SIEMPRE, aunque se cancele el diálogo. Un lote que se queda
      // puesto deja la pantalla con veinte documentos uno debajo de otro, y
      // quien lo vea va a pensar que algo se rompió.
      setLote(null);
    }, 80);

    // Cuántas van a cada sede, en el mismo orden en que salen impresas: así el
    // taco se corta contando, sin mirar hoja por hoja de quién es.
    const porSedeDelLote = new Map<string, number>();
    for (const per of ordenadas) {
      const cod = sedeCodigo.get(sedeDeReparto.get(per.id) ?? per.sede_base_id) ?? "?";
      porSedeDelLote.set(cod, (porSedeDelLote.get(cod) ?? 0) + 1);
    }
    const desglose = [...porSedeDelLote].map(([cod, n]) => `${cod} ${n}`).join(" · ");

    if (fuera.length === 0) {
      avisar("ok", `${ordenadas.length} ${ordenadas.length === 1 ? "hoja" : "hojas"} a la impresora, `
        + `agrupadas por sede: ${desglose}.`);
    } else {
      avisar("error", `Se imprimieron ${ordenadas.length} (${desglose}). Quedaron fuera ${fuera.length}: ` +
        fuera.map((per) => `${per.nombres} ${per.apellidos}`).join(", ") +
        " — su sede no tiene tarifa de movilidad vigente, así que su declaración saldría sin monto.");
    }
  }

  function imprimirFila(personaId: string, que: TipoDoc) {
    setLote(null);
    // Salvo cuando el papel saldría con el monto equivocado. La declaración de
    // ruta es lo que hace que la movilidad no sea remuneración; si la sede de
    // esta persona no tiene tarifa, no hay monto que declarar y el documento no
    // se imprime. Se frena ACÁ y no solo en el render porque desde el tablero se
    // imprime a ciegas: el botón dispara `window.print()` sin que nadie mire.
    const ficha = personas.find((p) => p.id === personaId);
    // La constancia del bono, por lo mismo: acredita la entrega de una suma, y
    // sin suma no acredita nada. Va antes que la de ruta porque no depende de la
    // ficha de la persona — falta el parámetro para todo el mundo a la vez.
    if (que === "bono" && bonoMonto === null) {
      avisar("error", "No hay monto de bono de onomástico vigente en el sistema, así que la constancia " +
        "saldría sin la suma que acredita. Fíjalo en parámetros laborales (bono_onomastico) " +
        "y vuelve a imprimir.");
      return;
    }
    if (que === "ruta" && ficha && tarifaDeSede(ficha.sede_base_id) === null) {
      avisar("error", `La sede ${sedes.get(ficha.sede_base_id) ?? "de esta persona"} no tiene tarifa de movilidad vigente, ` +
        "así que su declaración saldría sin monto. Créala en parámetros laborales y vuelve a imprimir.");
      return;
    }
    setTipo(que);
    setPersonaId(personaId);
    // El render tiene que haber corrido con la persona puesta antes de imprimir.
    setTimeout(() => window.print(), 60);
  }

  function abrirSubida(que: TipoDoc, personaId: string | null, negativa = false) {
    setSubiendo({ que, personaId, negativa });
    setArchivoDoc(null);
    setNotaDoc("");
    // La política llega con la fecha del papel que se imprimió, no con la de
    // hoy. Proponer hoy era empujar al error: el formulario ofrecía de entrada
    // el único valor que el propio sistema iba a marcar en rojo.
    setFechaFirma(que === "politica" ? fechaDeLaPolitica : hoyLima());
    setModoPolitica(firmaEmpresaGlobal ? "sistema" : "archivo");
    // El formulario es un cajón por la derecha: se ve sin importar qué tan abajo estaba el botón que lo abrió.
    volverFocoSubida.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

  /** id → dónde está su archivo. Derivado, para no guardar dos veces la verdad. */
  const rutasDeArchivo = useMemo(
    () => new Map(documentos.filter((d) => d.storage_path).map((d) => [d.id, d.storage_path as string])),
    [documentos],
  );

  /** persona_id → su ruta VIGENTE, cuando fue firma digital (0423) y no un
   *  escaneo. Eso es lo que le falta al «Ver» de esta tabla: para un escaneo
   *  ya existe (abre el archivo subido); para una firma digital no había
   *  archivo que abrir, así que no había «Ver» — el botón «Eliminar» de acá
   *  abajo usa el mismo mapa, pero sin filtrar por firma_persona. */
  const rutaVigentePorPersona = useMemo(
    () => new Map(
      documentos
        .filter((d) => d.tipo === "ruta" && d.vigente && d.persona_id)
        .map((d) => [d.persona_id as string, d]),
    ),
    [documentos],
  );

  /**
   * Las políticas ya reemplazadas, de la más reciente a la más antigua.
   *
   * Solo las anuladas: la vigente ya se muestra arriba, y repetirla aquí haría
   * dudar de cuál manda — que es exactamente el problema que esta pantalla tenía.
   */
  const politicasAnteriores = useMemo(
    () =>
      documentos
        .filter((d) => d.tipo === "politica" && d.anulado_at)
        .sort((a, b) => (b.anulado_at ?? "").localeCompare(a.anulado_at ?? "")),
    [documentos],
  );

  /** La fila de la política vigente. `fn_documentos_estado_politica` dice si
   *  hay una y su archivo, pero no si se firmó desde el sistema (0531): eso
   *  lo dice `firma_persona`, que ya viene en el historial. */
  const politicaVigente = useMemo(
    () => documentos.find((d) => d.id === politica?.id) ?? null,
    [documentos, politica],
  );

  /**
   * Anular un documento. NUNCA se borra — decisión de Felipe, 2026-08-11.
   *
   * Una política anulada sigue diciendo cuál regía cuando se pagó la movilidad de
   * cada mes, y ese rastro es lo que sostiene los pagos ya hechos si alguien los
   * discute. Es la misma regla por la que una persona nunca se borra y un marcaje
   * se anula en vez de desaparecer.
   */
  async function anularDocumento(id: string, motivo: string) {
    const { error } = await supabase.rpc("fn_documento_anular", { p_id: id, p_motivo: motivo });
    if (error) {
      avisar("error", mensajeDeError(error, "anular el documento"));
      return;
    }
    setAnulando(null);
    avisar("ok", "Documento anulado. Sigue guardado en el historial.");
    await cargar();
  }

  // Abrir en una pestaña lo que ya está archivado. Sin esto, quien sube un
  // escaneo no tiene forma de comprobar que subió el archivo correcto — y el
  // error de subir el papel equivocado es invisible hasta que lo pide un
  // inspector. La URL se firma al momento y dura un minuto: el bucket es
  // privado y así sigue siéndolo.
  async function verDocumento(path: string) {
    const fallo = await abrirArchivoFirmado(supabase, "documentos", path);
    if (fallo) avisar("error", fallo);
  }

  /** «Ver» para una firma digital: no hay archivo en storage que abrir —el
   *  texto y la imagen de la firma viven en columnas de documentos_firmados,
   *  no en un bucket—, así que se arma el mismo documento con membrete que ya
   *  usa `hoja()` para imprimir, con los datos reales de esta persona y de su
   *  declaración ya firmada. */
  function abrirVerFirma(f: FilaTablero) {
    const doc = rutaVigentePorPersona.get(f.persona_id);
    const quien = personas.find((p) => p.id === f.persona_id);
    setVerFirma({
      persona: f.persona,
      documento: quien?.documento ?? null,
      cargo: quien ? cargoParaUnPapel(quien, areas) : null,
      sedeNombre: quien ? (sedes.get(quien.sede_base_id) ?? f.sede) : f.sede,
      texto: doc?.ruta_declarada ?? null,
      firma: doc?.firma_persona ?? null,
      fecha: f.ruta_firmada_el,
      // El monto QUE FIRMÓ, no el vigente hoy — si quedó desfasada, el papel
      // tiene que seguir diciendo lo que de verdad se firmó ese día.
      tarifa: f.ruta_monto,
      distrito: doc?.ruta_distrito ?? null,
      provincia: doc?.ruta_provincia ?? null,
      mediosIda: doc?.ruta_medios_ida ?? null,
      mediosVuelta: doc?.ruta_medios_vuelta ?? null,
      costoPasaje: doc?.ruta_costo_pasaje ?? null,
      gastoDiario: doc?.ruta_gasto_diario ?? null,
      costoTaxi: doc?.ruta_costo_taxi ?? null,
      frecuenciaTaxi: doc?.ruta_frecuencia_taxi ?? null,
      firmaEmpresa: doc?.firma_empresa ?? null,
      firmanteNombre: doc?.firmante_empresa_nombre ?? null,
      firmanteCargo: doc?.firmante_empresa_cargo ?? null,
    });
  }

  /** «Ver» para un cargo de cumpleaños firmado desde el sistema. El monto y la
   *  fecha son LOS DE LA FILA que se firmó (`monto_declarado`, `fecha_firma`),
   *  nunca el vigente hoy: si el bono sube el año que viene, el papel de este
   *  año tiene que seguir diciendo lo que de verdad se firmó. */
  function abrirVerBono(f: Pick<FilaBono, "persona_id" | "persona" | "bono_firmada_el">, doc: DocArchivado) {
    const quien = personas.find((p) => p.id === f.persona_id);
    setVerBono({
      persona: quien ? `${quien.nombres} ${quien.apellidos}` : f.persona,
      documento: quien?.documento ?? null,
      monto: doc.monto_declarado,
      fecha: doc.fecha_firma ?? f.bono_firmada_el,
      firma: doc.firma_persona,
      practicante: quien?.tipo_vinculo === "practicante",
      firmaEmpresa: doc.firma_empresa,
      firmanteNombre: doc.firmante_empresa_nombre,
      firmanteCargo: doc.firmante_empresa_cargo,
    });
  }

  async function guardarDocumento() {
    if (!subiendo) return;
    if (subiendo.que === "politica" && modoPolitica === "sistema") {
      await firmarPoliticaDesdeSistema();
      return;
    }
    if (!archivoDoc) {
      avisar("error", subiendo.negativa
        ? "Falta el acta de la negativa. Sin el papel con el testigo, no queda constancia de que se ofreció."
        : `Falta el archivo ${ETIQUETA_SUBIDA[subiendo.que].deQue} firmado.`);
      return;
    }
    if (archivoDoc.size > MAX_BYTES_DOC) {
      avisar("error", `“${archivoDoc.name}” pesa ${(archivoDoc.size / 1048576).toFixed(1)} MB y el máximo es 50 MB.`);
      return;
    }
    if (!fechaFirma) {
      avisar("error", "Indica en qué fecha se firmó (o en qué fecha se dejó constancia de la negativa).");
      return;
    }

    setGuardandoDoc(true);
    // El monto viene puesto con la tarifa de SU sede: es lo que el documento
    // imprimió. En una negativa no viaja monto — no se firmó nada. El bono lleva
    // su monto fijo, y la política no lleva ninguno: no promete una cifra a
    // nadie en particular, describe la regla.
    const fila = tablero.find((f) => f.persona_id === subiendo.personaId);
    const persona = personas.find((p) => p.id === subiendo.personaId);
    // Antes acá se buscaba `t.sede_codigo === sedes.get(...)`, o sea el código
    // «LIM» contra el nombre «Taller LIM»: no coincidía nunca y el monto que se
    // archivaba era el general, no el de la sede. El mismo defecto que en el
    // documento impreso, y por eso ahora los dos llaman a la misma función.
    const tarifaSede = tarifaDeSede(persona?.sede_base_id);
    const monto = subiendo.negativa || subiendo.que === "politica"
      ? null
      : subiendo.que === "bono" ? bonoMonto : tarifaSede;

    // El año solo lo lleva el bono, y es el de la FIRMA, no el de hoy: si el
    // cargo de diciembre se sube el 3 de enero, sigue siendo el bono del año que
    // pasó. Guardarlo como el de hoy dejaría al año viejo pendiente para siempre
    // y al nuevo firmado sin haberse entregado.
    const anio = subiendo.que === "bono" ? Number(fechaFirma.slice(0, 4)) : null;

    const { data: id, error } = await supabase.rpc("fn_documento_registrar", {
      p_tipo: subiendo.que,
      p_fecha_firma: fechaFirma,
      p_persona_id: subiendo.personaId,
      p_monto_declarado: monto,
      p_anio: anio,
      p_es_negativa: subiendo.negativa,
      p_nota: notaDoc.trim() || null,
    });
    if (error || !id) {
      setGuardandoDoc(false);
      avisar("error", mensajeDeError(error, "guardar"));
      return;
    }

    const ext = archivoDoc.name.split(".").pop()?.toLowerCase() ?? "bin";
    const ruta = `documentos/${id}.${ext}`;
    setProgresoDoc(0);
    const fallo = await subirArchivoConProgreso(supabase, "documentos", ruta, archivoDoc, setProgresoDoc);
    setProgresoDoc(null);
    if (fallo) {
      setGuardandoDoc(false);
      avisar("error", `El registro se guardó pero el archivo no subió (${fallo}). Vuelve a intentarlo desde su fila.`);
      await cargar();
      return;
    }
    // La segunda mitad del guardado: enlazar al registro el archivo que ya
    // subió. Su `error` se comprueba por lo mismo que los dos de arriba —
    // antes NO se comprobaba, y esta pantalla llegaba a decir «archivada» con
    // el documento registrado y su papel sin enlazar.
    //
    // Falla de verdad y no en teoría: la función levanta «Ese documento no
    // existe o está anulado» si alguien lo anuló entre las dos llamadas, y
    // cualquier corte de red entre subir el archivo y enlazarlo cae acá.
    //
    // Y es la peor forma de fallar que hay en esta pantalla. Lo que se archiva
    // son papeles con valor legal —la política de movilidad, el cargo del bono,
    // la declaración de ruta—, y son justamente los que sostienen un pago. Un
    // registro que consta como archivado y no tiene papel detrás no se nota al
    // guardarlo: se nota el día que alguien pide el sustento y no está.
    const { error: eEnlace } = await supabase.rpc("fn_documento_registrar", {
      p_tipo: subiendo.que, p_fecha_firma: fechaFirma, p_persona_id: subiendo.personaId,
      p_storage_path: ruta, p_id: id,
    });
    if (eEnlace) {
      setGuardandoDoc(false);
      avisar("error", `El registro se guardó y el archivo subió, pero no se pudo enlazar (${mensajeDeError(eEnlace)}). El documento queda SIN su papel: vuelve a subirlo desde su fila.`);
      await cargar();
      return;
    }

    const quien = fila?.persona ?? "la persona";
    setGuardandoDoc(false);
    setSubiendo(null);
    await cargar();
    avisar("ok", subiendo.negativa
      ? `Negativa registrada para ${quien}. Queda constancia de que se ofreció; no habilita el pago de movilidad.`
      : subiendo.que === "politica"
        ? "Política de movilidad archivada. Ya sostiene a todo el equipo."
        : subiendo.que === "bono"
          ? `Cargo del bono de ${quien} archivado.`
          : `Declaración de ${quien} archivada.`);
  }

  /**
   * Firmar la política con la firma que el sistema ya tiene de quien firma
   * por CAYLA (0531), en vez de subir el papel.
   *
   * Lo que se manda es el documento tal como sale impreso, con la firma
   * estampada — no un resumen: queda congelado como queda un escaneo, y si
   * mañana cambian las tarifas o una cláusula, esta política sigue diciendo
   * lo que se firmó hoy. La base comprueba que la firma estampada sea
   * exactamente la guardada del firmante; la pantalla no puede elegir otra.
   */
  async function firmarPoliticaDesdeSistema() {
    if (!firmaEmpresaGlobal) {
      avisar("error", `${firmanteNombre} todavía no tiene su firma guardada en el sistema. Sube el papel firmado a mano.`);
      return;
    }
    if (!fechaFirma) {
      avisar("error", "Indica la fecha de la política.");
      return;
    }
    // Sin tarifa la hoja sale con el aviso rojo en vez del monto: firmarla así
    // congelaría para siempre una política que no dice cuánto se paga.
    if (!tarifas.some((t) => t.sede_codigo) && tarifa === null) {
      avisar("error", "No hay ninguna tarifa de movilidad vigente, así que la política no puede afirmar un monto. Créala en parámetros laborales antes de firmarla.");
      return;
    }
    const html = politicaParaFirmarRef.current?.innerHTML ?? "";
    if (!html) {
      avisar("error", "No se pudo armar el documento de la política. Recarga la página y vuelve a intentarlo.");
      return;
    }
    setGuardandoDoc(true);
    const { error } = await supabase.rpc("fn_politica_firmar_con_firma_empresa", {
      p_fecha_firma: fechaFirma,
      p_documento_html: html,
      p_nota: notaDoc.trim() || null,
    });
    setGuardandoDoc(false);
    if (error) {
      // La 0531 se pega a mano: hasta que llegue, el servidor no conoce la
      // función. No es un permiso ni un dato mal puesto, y decirlo así evita
      // que alguien lo reintente diez veces.
      const sinFuncion = error.code === "PGRST202" || error.code === "42883";
      avisar("error", sinFuncion
        ? "La firma desde el sistema todavía no está activada en el servidor. Mientras tanto, sube el papel firmado."
        : mensajeDeError(error, "guardar"));
      return;
    }
    setSubiendo(null);
    await cargar();
    avisar("ok", `Política de movilidad firmada con la firma de ${firmanteNombre}. Ya sostiene a todo el equipo.`);
  }

  /** «Ver» de una política firmada desde el sistema: el documento congelado
   *  se pide aparte, al abrirlo, porque lleva la firma dentro y no hace falta
   *  traerlo con todo el historial cada vez que carga la pantalla. */
  async function abrirVerPolitica(id: string, fecha: string | null) {
    const { data, error } = await supabase
      .from("documentos_firmados").select("documento_html").eq("id", id).maybeSingle();
    if (error || !data?.documento_html) {
      avisar("error", mensajeDeError(error, "cargar") || "No se encontró el documento firmado.");
      return;
    }
    setVerPolitica({ html: data.documento_html, fecha });
  }

  const cargar = useCallback(async () => {
    const { data: sesion } = await supabase.auth.getSession();
    if (!sesion.session) { router.replace("/admin/login"); return; }
    // TODAS las consultas de la pantalla salen juntas, en una sola ronda. Hasta el
    // 2026-10-24 eran diez esperas en fila (cada `await` aparte), y como ninguna
    // depende del resultado de otra, lo único que hacían era sumar viajes a
    // Supabase: con ~150 ms de ida y vuelta, la pantalla tardaba ~1.6 s en
    // salir de «Cargando…». Cada una sigue siendo tolerante por su cuenta —se
    // lee su `data` y si falló viene vacía—, igual que cuando iban de a una; los
    // comentarios de cada consulta explican por qué.
    const [
      { data: ps }, { data: ss }, { data: cfg },
      tab, pol,
      { data: archivos }, { data: bono }, { data: fin }, { data: fisicas },
      { data: yo }, { data: cfgFirmante }, { data: fe },
      bonosRes,
    ] = await Promise.all([
      supabase.from("personas")
        .select("id, nombres, apellidos, documento, cargo, funcion, sede_base_id, fecha_ingreso, en_planilla, tipo_vinculo")
        .eq("estado", "activo").eq("cuenta_de_servicio", false).order("apellidos"),
      supabase.from("sedes").select("id, nombre, codigo"),
      // La tarifa vigente hoy. Si la 0118 no está pegada esto devuelve vacío, y
      // entonces la pantalla lo dice en vez de inventar un monto.
      //
      // ⇩ `hoyLima()` Y NO `new Date()`. Acá decía
      // `new Date().toISOString().slice(0, 10)`, que es la fecha en UTC — cinco
      // horas por delante de Lima. O sea que desde las 7 de la tarde hora de Perú
      // esta consulta ya creía que era mañana, y una tarifa programada para
      // mañana se habría impreso esa misma noche: alguien firmando un monto que
      // ese día todavía no le correspondía.
      //
      // Es la regla que el CLAUDE.md se ganó juntando 32 copias del huso horario
      // repartidas por el código: el corte del día vive en `fecha-lima.ts` y en
      // ningún otro lado. Veinticinco líneas más abajo la consulta del bono ya lo
      // hacía bien — dos respuestas a «¿qué día es hoy?» en la misma función.
      supabase.from("parametros_laborales")
        .select("valor, vigente_desde, sustento, sede_codigo")
        .eq("clave", "movilidad_diaria")
        .lte("vigente_desde", hoyLima())
        .is("vigente_hasta", null)
        .order("vigente_desde", { ascending: false }),
      // El tablero y el estado de la política, en consultas aparte y tolerantes:
      // si la 0157 todavía no está pegada en producción, la pantalla sigue
      // imprimiendo — que es lo que hacía antes de que existiera el tablero.
      // Mismo criterio que la tarifa y el fin de contrato.
      supabase.rpc("fn_documentos_tablero"),
      supabase.rpc("fn_documentos_estado_politica"),
      // Dónde vive cada archivo ya subido (`fn_documentos_listar`): ver el
      // comentario de abajo, donde se guardan.
      supabase.rpc("fn_documentos_listar"),
      // El monto del bono: ver abajo.
      supabase
        .from("parametros_laborales")
        .select("valor")
        .eq("clave", "bono_onomastico")
        .lte("vigente_desde", hoyLima())
        .is("vigente_hasta", null)
        .order("vigente_desde", { ascending: false })
        .limit(1),
      // Quién tiene ya fecha de término de contrato: ver abajo.
      supabase
        .from("personas")
        .select("id, fecha_fin_contrato")
        .eq("estado", "activo").eq("cuenta_de_servicio", false)
        .not("fecha_fin_contrato", "is", null),
      // Dónde trabaja cada quien: ver abajo.
      supabase
        .from("personas")
        .select("id, sede_fisica_id")
        .eq("estado", "activo").eq("cuenta_de_servicio", false)
        .not("sede_fisica_id", "is", null),
      // Quién soy yo, quién firma por CAYLA y con qué firma: ver abajo.
      supabase.rpc("fn_persona_actual_id"),
      supabase.from("configuracion").select("valor").eq("clave", "firmante_empresa").maybeSingle(),
      supabase.rpc("fn_firma_empresa"),
      // El bono de cada persona activa, con la regla única (0630).
      supabase.rpc("fn_bonos_cumpleanos_del_anio"),
    ]);
    const lista = (ps as Persona[]) ?? [];
    setPersonas(lista);

    setTablero((tab.data as FilaTablero[]) ?? []);
    setBonos(((bonosRes.data ?? []) as FilaBono[]).map((f) => ({
      ...f, bono_monto: f.bono_monto === null ? null : Number(f.bono_monto),
    })));
    setErrorBonos(Boolean(bonosRes.error));
    if (!personaUrlAplicada.current) {
      personaUrlAplicada.current = true;
      const pid = new URLSearchParams(window.location.search).get("persona");
      const fila = pid ? ((tab.data as FilaTablero[]) ?? []).find((f) => f.persona_id === pid) : undefined;
      if (fila) { setBusca(fila.persona); setFiltroSede("todas"); }
    }
    setPolitica(((pol.data as EstadoPolitica[]) ?? [])[0] ?? null);

    // DÓNDE VIVE CADA ARCHIVO YA SUBIDO.
    //
    // `fn_documentos_tablero` devuelve `ruta_id` y `bono_id` pero NO el
    // storage_path, así que hasta hoy estas dos secciones no tenían forma de
    // abrir lo archivado: `verDocumento` existía y se llamaba desde un solo
    // sitio, el de la política —que sí recibe su path por RPC—. Quien subía un
    // escaneo de ruta o un cargo de cumpleaños no podía comprobar que había
    // subido el papel correcto, que es justo lo que esa función vino a evitar.
    //
    // Y no hace falta ni una migración ni leer la tabla: `fn_documentos_listar`
    // devuelve `id` y `storage_path` desde la 0157 y no la llamaba nadie.
    //
    // POR RPC Y NO CON .from("documentos_firmados"), que es lo primero que se me
    // ocurrió y está mal por partida doble: los tipos generados van 26 tablas por
    // detrás del esquema, y —lo que de verdad importa— el schema cache de
    // PostgREST se traba con las tablas nuevas. Es la misma razón por la que
    // turnos/page.tsx:558 dice «nunca .from("areas")». Habría compilado tras un
    // cast y fallado en producción.
    //
    // Tolerante como sus vecinas: si falla, la pantalla se queda sin el botón
    // «Ver» y todo lo demás sigue funcionando.
    // (La consulta sale en la ronda de arriba; acá solo se guarda lo que trajo.)
    // Se guardan TODAS, anuladas incluidas: las anuladas son el historial.
    setDocumentos((archivos as DocArchivado[]) ?? []);

    // El monto del bono, en consulta aparte por lo mismo que el tablero: si la
    // 0165 todavía no está pegada, que falle ESTA consulta y no las demás.
    //
    // Pero «tolerante» acá NO significa inventar el monto. Se GUARDA lo que hay,
    // incluido «no hay»: sin fila vigente queda en null y la constancia no se
    // imprime. La pantalla se degrada a «no puedo emitir este papel y te digo por
    // qué», nunca a «emito el papel con la cifra que me acuerdo».
    const montoBono = Number((bono as { valor: number }[] | null)?.[0]?.valor);
    setBonoMonto(Number.isFinite(montoBono) && montoBono > 0 ? montoBono : null);

    // Quién tiene ya fecha de término de contrato. Va en consulta APARTE y no
    // en el select de arriba a propósito: si la 0138 todavía no está pegada en
    // producción, pedir una columna inexistente haría fallar la consulta entera
    // y la pantalla se quedaría sin nadie. Así, si falla, simplemente no hay
    // nadie con fin de contrato y el documento sigue saliendo — mismo criterio
    // que la tarifa de movilidad de acá arriba.
    const porVencer = new Map(
      ((fin as { id: string; fecha_fin_contrato: string }[] | null) ?? [])
        .map((f) => [f.id, f.fecha_fin_contrato]),
    );
    setFinContrato(porVencer);

    // Dónde trabaja cada quien. Consulta APARTE y tolerante por lo mismo que la
    // de arriba: si la 0166 no está pegada, pedir `sede_fisica_id` en el select
    // principal haría fallar la consulta entera y la pantalla se quedaría sin
    // nadie. Así, si falla, simplemente todos se reparten por su sede base.
    setSedeDeReparto(new Map(
      ((fisicas as { id: string; sede_fisica_id: string }[] | null) ?? [])
        .map((f) => [f.id, f.sede_fisica_id]),
    ));
    const listaSedes = (ss as { id: string; nombre: string; codigo: string }[]) ?? [];
    // El NOMBRE para imprimir y el CÓDIGO para buscar su tarifa. Ver `tarifaDeSede`.
    setSedes(new Map(listaSedes.map((s) => [s.id, s.nombre || s.codigo])));
    setSedeCodigo(new Map(listaSedes.map((s) => [s.id, s.codigo])));

    // Quiénes salen desmarcados de entrada. Son dos motivos distintos:
    //
    //  · Quien imprime el documento es quien lo FIRMA, así que no puede además
    //    declarar haberlo recibido.
    //  · Quien no está en planilla —recibo por honorarios y accionistas— no
    //    recibe movilidad ni bono de cumpleaños, que es de lo único que tratan
    //    los tres documentos de esta pantalla. Un locador firmando el cargo de
    //    una política de movilidad es peor que un papel de más: es un indicio
    //    de subordinación en un vínculo que por definición no la tiene, y esa
    //    es exactamente la prueba que se usa para desnaturalizar un contrato
    //    civil. La 0085 ya dejó la respuesta lista en `en_planilla`, que es
    //    derivada de tipo_vinculo — así un quinto tipo de vínculo entra bien
    //    solo, sin tocar esta línea.
    //
    // DESMARCADOS, NO AUSENTES: la decisión de quién recibe sigue siendo humana
    // (esa fue la decisión del 2026-08-02, y el caso que la motivó —alguien que
    // se va a fin de mes— no está en ninguna columna). Lo que cambia es que el
    // sistema ya no propone lo incorrecto. Quien mira la lista puede volver a
    // marcarlos, y el papel impreso solo lleva a los que quedaron marcados.
    const fuera = new Set(lista.filter((p) => !p.en_planilla).map((p) => p.id));
    // Y quien TERMINA CONTRATO ESTE MES O ANTES: se va, así que no firma un
    // documento que regirá cuando ya no esté. Este era justamente el caso que el
    // comentario de más abajo daba por indeducible («alguien que se va a fin de
    // mes, y eso no está en ninguna columna») — desde la 0144 SÍ está en una
    // columna, así que ya no hace falta acordarse.
    //
    // EL CORTE ES «ESTE MES», el mismo que usa el tablero desde la 0162, y no
    // «tiene fecha de fin». Hasta el 2026-08-06 esta pantalla desmarcaba a
    // cualquiera con fecha, y eso hacía que el sistema se contradijera sobre la
    // misma persona el mismo día: a quien tiene contrato hasta diciembre el
    // tablero le pedía la firma y esta lista la sacaba del reparto. En una lista
    // de ~30 casillas, un desmarcado de más no se revisa — y esa persona cobra
    // movilidad cinco meses más, así que necesita el papel que la sostiene.
    const finDeMes = rangoDelMesLima().fin;
    for (const [id, fecha] of porVencer) if (fecha <= finDeMes) fuera.add(id);
    if (typeof yo === "string") fuera.add(yo);
    // Y quien firma por CAYLA, aunque el documento lo imprima otra cuenta: desde
    // que la firma de la empresa se estampa por defecto (no solo cuando el
    // firmante tiene la sesión abierta), «quien imprime» ya no es «quien firma».
    // Quien firma el documento no puede además declarar haberlo recibido.
    const vf = (cfgFirmante?.valor ?? null) as { persona_id?: string; cargo?: string } | null;
    const firmanteId = vf?.persona_id ?? null;
    if (firmanteId) fuera.add(firmanteId);
    setExcluidos(fuera);

    // QUIÉN FIRMA POR CAYLA. Sale de `configuracion` desde la 0147, guardado
    // como la PERSONA y no como su nombre. De ahí salen las dos cosas: el
    // nombre que se imprime bajo la raya y la respuesta a «¿soy yo?». Como las
    // dos vienen de la misma fila, no pueden contradecirse — antes eran un
    // texto fijo y una sesión abierta, y bastaba que otra admin imprimiera para
    // que saliera su rúbrica bajo el nombre de Felipe.
    //
    // Si la fila no está —la 0147 sin pegar todavía— se queda la constante de
    // siempre y la raya sale en blanco. El documento nunca deja de imprimirse
    // por no poder leer un parámetro; mismo criterio que la tarifa de movilidad.
    // (`vf` y `firmanteId` se leyeron más arriba, para dejar fuera de «quién lo
    // recibe» a quien firma.)
    // El trigger de la 0147 garantiza que esa persona está activa, así que tiene
    // que estar en `lista` — que son las activas.
    const fichaFirmante = firmanteId ? lista.find((p) => p.id === firmanteId) : undefined;
    if (fichaFirmante) setFirmanteNombre(`${fichaFirmante.apellidos} ${fichaFirmante.nombres}`);
    if (vf?.cargo) setFirmanteCargo(vf.cargo);

    // La firma de la empresa: la de quien firma por CAYLA, no la de quien
    // imprime. Sirve para las dos cosas: el «Ver» de una firma digital (el
    // documento ya está firmado y quien lo mira no es quien lo firmó) y la
    // línea de firma de las hojas que se imprimen aquí — antes esta última se
    // estampaba solo si el firmante tenía la sesión abierta, y con otra cuenta
    // salía la raya en blanco. Mismo criterio que /mio/contrato y /mio/movilidad.
    // Si todavía no tiene firma guardada, la hoja sale con la línea en blanco
    // para firmar a mano, como siempre.
    setFirmaEmpresaGlobal((fe as string | null) ?? null);

    // ⇩ Desde la 0130 la tarifa es POR SEDE, porque el pasaje no cuesta lo mismo
    // en las tres ciudades. La política tiene que decir las tres: un documento
    // que afirma un monto único mientras el sistema paga otro es peor que no
    // tener documento.
    const filas = (cfg as TarifaSede[] | null) ?? [];
    setTarifas(filas);
    const general = filas.find((f) => !f.sede_codigo) ?? filas[0];
    const monto = Number(general?.valor);
    // Se GUARDA lo que hay, incluido «no hay». Antes, cuando la general valía 0,
    // este `if` no entraba y quedaba en pie el 10 escrito a mano: el papel decía
    // una cifra que la base nunca había dicho.
    setTarifa(Number.isFinite(monto) && monto > 0 ? monto : null);
    // El sustento viaja pegado a la tarifa en la base (0118). Se muestra en el
    // documento en lugar de repetirlo en el código: así el papel dice
    // exactamente lo que la fila que se está aplicando dice.
    if (general?.sustento) setSustento(general.sustento);
    setCargando(false);
  }, [supabase, router, setFiltroSede]);

  useEffect(() => { void cargar(); }, [cargar]);

  const persona = personas.find((p) => p.id === personaId);
  const nombre = persona ? `${persona.nombres} ${persona.apellidos}` : "";

  // La rúbrica que de verdad se imprime: la de quien firma por CAYLA, por
  // defecto, para quien abre el panel con un rol que la estampa. Siempre sale
  // del mismo firmante que da el nombre bajo la raya, así que la firma de una
  // persona no cae bajo el nombre de otra. Si el firmante aún no la guardó el
  // documento sale con la raya en blanco, que es como salía antes — nunca se
  // rompe, solo deja de estamparse.
  const firmaEstampada = puedeEstamparFirmaDeEmpresa(rol) ? firmaEmpresaGlobal : null;
  const doc = DOCS.find((d) => d.id === tipo)!;

  useTituloDocumento(
    verBono
      ? `${verBono.persona} — Constancia del bono de cumpleaños`
      : verPolitica || tipo === "politica"
      ? "Política de movilidad supeditada a asistencia — CAYLA"
      : nombre
        ? `${nombre} — Declaración de ruta de transporte`
        : null,
  );

  if (rol === null || cargando) {
    return <main className="p-6"><Cargando /></main>;
  }
  if (!puede) {
    return (
      <main className="p-6">
        <p className="max-w-md rounded-control bg-rojo/10 px-4 py-3 text-sm text-rojo">
          Solo administradores y líderes pueden generar documentación.
        </p>
      </main>
    );
  }

  // Los días laborables TEÓRICOS de un mes son 26 o 27. Los ASISTIDOS no: se
  // midieron 78 meses-persona de 2026 el 2026-08-01 y el promedio real fue 23.6
  // — 22.2 en Arequipa, 23.9 en Trujillo, 24.6 en Lima. Ninguna sede llega a 26.
  //
  // Se usa 24 porque el documento tiene que decir una cifra que la gente vaya a
  // reconocer en su boleta. Prometer el equivalente de 26 días en un papel que
  // firman, cuando casi nadie los alcanza, es crear una expectativa que el
  // sistema no va a cumplir ningún mes.
  //
  // La constante existe para que el número y el texto no puedan desalinearse:
  // antes el cálculo usaba 26 y la frase decía «24 días», así que el documento
  // afirmaba que 10 × 24 = 260. Felipe lo detectó el 2026-08-02.
  const DIAS_REFERENCIA = 24;
  const mensual = tarifa === null ? null : tarifa * DIAS_REFERENCIA;

  // La tarifa de quien está seleccionado. Es la que se imprime en SU declaración
  // y la que se archiva cuando sube el escaneo — el mismo número por el mismo
  // camino, para que el papel y el registro no puedan discrepar.
  const tarifaPersona = persona ? tarifaDeSede(persona.sede_base_id) : null;

  // Las tarifas que tienen sede propia, ordenadas. Si está vacío es que la 0130
  // no está pegada y el documento cae al monto único de siempre.
  const porSede = tarifas
    .filter((t) => Boolean(t.sede_codigo))
    .sort((a, b) => (a.sede_codigo ?? "").localeCompare(b.sede_codigo ?? ""));

  // Quiénes reciben el documento y firman el cargo.
  const reciben = personas.filter((p) => !excluidos.has(p.id));

  // ── La fecha de la política, que NO es hoy ──────────────────────────────
  // Se imprimía con `hoyLima()`, y eso hacía que la pantalla se contradijera
  // sola: sacabas la política, salía «Emitida el 5 de agosto», la firmabas, la
  // subías, y el propio sistema la marcaba en rojo por ser posterior al primer
  // pago. Te daba a imprimir el documento que iba a rechazar.
  //
  // Y el papel nacía inválido para lo que tiene que cubrir: una política emitida
  // en agosto no justifica la movilidad que se viene pagando desde el 29 de
  // julio. La fecha correcta es la del día en que empezó a pagarse — desde ahí
  // rige, hacia adelante.
  //
  // Si ya hay una firmada, manda SU fecha: reimprimirla no puede cambiarle la
  // fecha al documento que ya está archivado. Y si no se sabe cuándo empezó a
  // pagarse (no hay tarifa vigente), cae a hoy, que es lo que hacía siempre.
  const fechaDeLaPolitica = politica?.fecha_firma ?? politica?.primer_pago ?? hoyLima();

  // A quién hay que perseguirle el cargo del bono. Se cuenta una sola vez y se
  // usa en el resumen y en el aviso: dos conteos del mismo hecho es la forma
  // más barata de que la pantalla se contradiga a sí misma.
  const bonoPendientes = bonos.filter((f) => BONO_PENDIENTE.has(f.bono_estado));
  // Quién sale en el apartado del bono: quien tiene algo pendiente, quien ya
  // firmó este año, y quien cumple ESTE mes y dejó pasar el plazo (los dos o
  // tres últimos días: así el «No lo pidió» se ve cuando todavía se puede
  // conversar). Los demás —cumple en octubre, entró después, sin fecha cargada,
  // no lo pidió en septiembre— no aparecen: son 'nada que hacer' y llenaban la
  // tabla de filas que solo enseñaban a ignorarla. El historial mes por mes es
  // la entrega 2 (docs/bono-cumpleanos.md).
  const mesDeHoy = Number(hoyLima().slice(5, 7));
  const bonoRelevantes = bonos.filter(
    (f) => BONO_PENDIENTE.has(f.bono_estado) || BONO_FIRMADO.has(f.bono_estado)
      || (f.bono_estado === "no_pidio" && f.bono_mes === mesDeHoy));
  const rutasPendientes = tablero.filter((f) => f.estado !== "ok");

  // Mismo criterio de arriba (sin firmar primero) MÁS una separación por
  // sede dentro de cada grupo — a pedido de Felipe, 2026-09-12, para que un
  // equipo de cuatro sedes no se lea como una sola lista revuelta. Dentro de
  // cada sede, por NOMBRE: `tablero` trae el orden por apellido de
  // `fn_documentos_tablero` (p.apellidos), pero Felipe pidió ese mismo día
  // ordenar por el nombre de pila — así que acá se rehace explícito contra
  // `personas`, que sí trae nombre y apellido por separado.
  const nombrePorPersonaId = new Map(personas.map((p) => [p.id, p.nombres]));
  const tableroPorSede = [...tablero].sort((a, b) => {
    const pa = a.ruta_id !== null ? 1 : 0;
    const pb = b.ruta_id !== null ? 1 : 0;
    if (pa !== pb) return pa - pb;
    if (a.sede !== b.sede) return a.sede.localeCompare(b.sede);
    return (nombrePorPersonaId.get(a.persona_id) ?? "")
      .localeCompare(nombrePorPersonaId.get(b.persona_id) ?? "");
  });

  // ── Indicadores + filtros de la bandeja ─────────────────────────────────
  // Los conteos son siempre del TOTAL (nunca del ya filtrado): un indicador
  // que cambia de número según su propio filtro activo se contradice a sí
  // mismo. Clic en un indicador activa su filtro; clic de nuevo lo apaga —
  // no hace falta un botón "Todos" aparte.
  const totalPendientes = tablero.filter((f) => f.estado === "sin_ruta").length;
  const totalFirmados = tablero.filter((f) => f.estado === "ok").length;
  const totalNegativas = tablero.filter((f) => f.estado === "se_nego").length;

  const sedesEnTablero = [...new Set(tablero.map((f) => f.sede))].sort((a, b) => a.localeCompare(b));

  function coincideBusqueda(nombrePersona: string) {
    const q = busca.trim().toLowerCase();
    return q === "" || nombrePersona.toLowerCase().includes(q);
  }

  const rutaFiltrada = tableroPorSede.filter((f) => {
    if (filtroSede !== "todas" && f.sede !== filtroSede) return false;
    if (!coincideBusqueda(f.persona)) return false;
    if (filtroEstado === "pendientes") return f.estado === "sin_ruta";
    if (filtroEstado === "firmados") return f.estado === "ok";
    if (filtroEstado === "negativas") return f.estado === "se_nego";
    return true;
  });

  const bonoFiltrado = bonoRelevantes.filter((f) => {
    if (filtroSede !== "todas" && f.sede !== filtroSede) return false;
    return coincideBusqueda(f.persona);
  });

  // Una sola pareja de componentes decide qué botón va de primario y cuáles
  // van al menú "···" — así la fila nunca vuelve a mostrar cuatro acciones
  // sueltas, ni acá ni el día que se agregue una quinta. Cada `onClick` se
  // escribe directo en su prop de JSX (no como dato armado antes, en un
  // objeto intermedio): moverlo a un objeto `{etiqueta, onClick}` calculado
  // antes del render rompía el análisis de "esto es un manejador de evento,
  // no una lectura durante el render" que exige `panelRef` en `abrirSubida`.
  function FilaAccionesRuta({ f }: { f: FilaTablero }) {
    const ver = f.ruta_id && rutasDeArchivo.has(f.ruta_id)
      ? () => void verDocumento(rutasDeArchivo.get(f.ruta_id!)!)
      : rutaVigentePorPersona.get(f.persona_id)?.firma_persona
        ? () => abrirVerFirma(f)
        : null;
    const subirEtiqueta = f.estado === "ok" ? "Subir otra" : "Subir firmada";
    return (
      <div className="flex items-center justify-end gap-1.5">
        <Boton variante={ver ? "secundario" : "primario"} tamano="sm"
          onClick={ver ?? (() => abrirSubida("ruta", f.persona_id))}>
          {ver ? "Ver" : subirEtiqueta}
        </Boton>
        <Menu alinear="derecha" trigger={({ abierto, alternar }) => (
          <Boton variante="sutil" tamano="sm" onClick={alternar}
            aria-haspopup="menu" aria-expanded={abierto} aria-label={`Más acciones para ${f.persona}`}>
            •••
          </Boton>
        )}>
          {ver && <MenuItem onClick={() => abrirSubida("ruta", f.persona_id)}>{subirEtiqueta}</MenuItem>}
          <MenuItem onClick={() => imprimirFila(f.persona_id, "ruta")}>Imprimir</MenuItem>
          {/* Discreta a propósito dentro del menú, no en la fila: registrar
              una negativa no debería ser tan fácil como registrar una firma. */}
          {f.estado === "sin_ruta" && (
            <MenuItem onClick={() => abrirSubida("ruta", f.persona_id, true)}>Registrar negativa</MenuItem>
          )}
          {f.ruta_id && (
            <MenuItem variante="peligro" onClick={() => setAnulando({ id: f.ruta_id!, motivo: "", etiqueta: f.persona })}>
              Anular
            </MenuItem>
          )}
        </Menu>
      </div>
    );
  }

  /**
   * El estado del bono en una palabra, igual en la tabla y en las fichas del
   * teléfono. «Firmó · falta transferir» va en ámbar porque es plata que se
   * debe y nadie la tiene en una boleta; «No lo pidió» en gris porque ya no
   * hay nada que hacer con el sistema (0630).
   */
  function InsigniaBono({ f }: { f: FilaBono }) {
    switch (f.bono_estado) {
      case "pedido":
        return <Insignia variante="advertencia">Firmó · falta transferir</Insignia>;
      case "en_boleta":
        return <Insignia variante="positivo">Firmado · en boleta</Insignia>;
      case "entregado":
        return <Insignia variante="positivo">{f.bono_via === "boleta" ? "Firmado · pagado" : "Firmado · entregado"}</Insignia>;
      case "este_mes":
        return (
          <Insignia variante="advertencia">
            {f.bono_plazo_hasta ? `Puede firmar hasta el ${diaMesCorto(f.bono_plazo_hasta)}` : "Cumple este mes"}
          </Insignia>
        );
      case "no_pidio":
        return <Insignia variante="neutral">No lo pidió · cumplió en {MES_LARGO[(f.bono_mes ?? 1) - 1]}</Insignia>;
      default:
        return null;
    }
  }

  function FilaAccionesBono({ f }: { f: FilaBono }) {
    // Firmado desde el sistema: sin archivo, pero con firma guardada.
    const firmadoDigital = f.bono_id
      ? documentos.find((d) => d.id === f.bono_id && d.firma_persona)
      : undefined;
    const ver = f.bono_id && rutasDeArchivo.has(f.bono_id)
      ? () => void verDocumento(rutasDeArchivo.get(f.bono_id!)!)
      : firmadoDigital
        ? () => abrirVerBono(f, firmadoDigital)
        : null;
    const subirEtiqueta = BONO_FIRMADO.has(f.bono_estado) ? "Subir otro" : "Subir cargo";
    return (
      <div className="flex items-center justify-end gap-1.5">
        <Boton variante={ver ? "secundario" : "primario"} tamano="sm"
          onClick={ver ?? (() => abrirSubida("bono", f.persona_id))}>
          {ver ? "Ver" : subirEtiqueta}
        </Boton>
        <Menu alinear="derecha" trigger={({ abierto, alternar }) => (
          <Boton variante="sutil" tamano="sm" onClick={alternar}
            aria-haspopup="menu" aria-expanded={abierto} aria-label={`Más acciones para ${f.persona}`}>
            •••
          </Boton>
        )}>
          {ver && <MenuItem onClick={() => abrirSubida("bono", f.persona_id)}>{subirEtiqueta}</MenuItem>}
          <MenuItem onClick={() => imprimirFila(f.persona_id, "bono")}>Imprimir</MenuItem>
          {/* Antes no existía ninguna forma de anular un cargo de cumpleaños
              ya archivado (hallazgo de la auditoría 2026-09-14) — ahora usa
              el mismo camino que ruta y política: nunca se borra, se anula
              con motivo. */}
          {f.bono_id && (
            <MenuItem variante="peligro" onClick={() => setAnulando({ id: f.bono_id!, motivo: "", etiqueta: f.persona })}>
              Anular
            </MenuItem>
          )}
        </Menu>
      </div>
    );
  }

  function BadgeEstadoRuta({ f }: { f: FilaTablero }) {
    if (f.estado === "sin_ruta") return <Insignia variante="alerta">Pendiente</Insignia>;
    if (f.estado === "se_nego") return <Insignia variante="alerta">Se negó</Insignia>;
    return <Insignia variante="positivo">Firmado</Insignia>;
  }

  function TipoDeFirmaRuta({ f }: { f: FilaTablero }) {
    if (f.estado !== "ok") return <span className="text-taupe">—</span>;
    if (f.ruta_firma_persona_confirmada_at) return <span>Firma digital</span>;
    return <span>Documento cargado</span>;
  }

  // ── La hoja de un documento ─────────────────────────────────────────────
  // Esto vivía escrito directamente en el `return`, atado a la ÚNICA persona
  // elegida en el desplegable. Por eso no se podía imprimir un lote: no había
  // forma de pedir la misma hoja para veinte personas sin duplicar 378 líneas.
  //
  // Es una función que devuelve JSX, no un componente. Un componente definido
  // dentro de otro se vuelve a montar en cada render —React lo trata como un
  // tipo nuevo cada vez— y aquí eso significaría que el documento parpadea
  // mientras se escribe en el formulario de arriba.
  //
  // Lo único que cambia entre una hoja y otra es la persona y su tarifa. Todo lo
  // demás —el firmante, el logo, la política, los textos legales— es igual para
  // las veinte, y por eso sigue saliendo del closure en vez de viajar como
  // parámetro: veinte props que nunca cambian solo esconden las dos que sí.
  //
  // `firmada` es la política que se congela al firmarla desde el sistema
  // (0531): la misma hoja, con la firma de la empresa estampada y la fecha
  // elegida, y sin el cargo de recepción —esa tabla es para que cada persona
  // firme a mano que la recibió, no parte de lo que firma CAYLA—.
  function hoja(quien: Persona | null | undefined, firmada?: { imagen: string; fecha: string }) {
    const tipoHoja: TipoDoc = firmada ? "politica" : tipo;
    const tarifaSuya = quien ? tarifaDeSede(quien.sede_base_id) : null;
    return (
      <div className="hoja rounded-control border border-sand p-8 text-sm leading-relaxed print:rounded-none print:border-0 print:p-0">
        <div className="mb-6 flex items-start justify-between border-b border-sand pb-4">
          <Marca tono="tinta" isotipo="rojo" />
          <div className="text-right text-xs text-taupe">
            <p>{EMPRESA.nombre}</p>
            <p>RUC {EMPRESA.ruc}</p>
          </div>
        </div>

        {/* SIN TARIFA NO HAY DECLARACIÓN. Este documento existe para dejar
            por escrito un monto pactado; si la sede de la persona no tiene
            tarifa vigente, no hay monto que pactar y lo único honesto es
            decirlo. Antes salía con un valor por defecto de S/ 10.00 y se
            firmaba así: un pacto individual por una cifra que la base nunca
            fijó es peor que no tener papel, porque deja constancia escrita
            de que el monto lo decidió alguien y no un criterio —que es
            exactamente lo que el Exp. 1038-2019 usó para reclasificar una
            movilidad entera. */}
        {tipoHoja === "ruta" && quien && tarifaSuya === null && (
          <div className="rounded-control border border-rojo bg-rojo/5 p-4 text-sm">
            <p className="mb-2">
              <strong className="text-rojo">
                La sede {sedes.get(quien.sede_base_id) ?? "de esta persona"} no tiene
                tarifa de movilidad vigente.
              </strong>
            </p>
            <p className="mb-2">
              Por eso no se puede emitir su declaración de ruta: el documento tiene que
              decir cuánto se le paga por día, y ese número sale de{" "}
              <code>parametros_laborales</code>, no de esta pantalla.
            </p>
            <p className="text-taupe">
              Crea la tarifa de esa sede —con su sustento, como las de Arequipa, Trujillo
              y Lima— y vuelve a entrar. Mientras no exista, la planilla tampoco le está
              pagando movilidad a esta persona.
            </p>
          </div>
        )}

        {tipoHoja === "ruta" && quien && tarifaSuya !== null && (
          <>
            <h2 className="mb-6 text-center font-serif text-xl">
              Declaración de ruta y gasto de transporte
            </h2>

            <p className="mb-4">
              Yo, <strong>{nombre}</strong>, con documento de identidad N.º{" "}
              {quien.documento ? <strong>{quien.documento}</strong> : <Linea ancho="8rem" />}, que
              desempeño el cargo de <strong>{cargoParaUnPapel(quien, areas) ?? "—"}</strong> en la sede{" "}
              <strong>{sedes.get(quien.sede_base_id) ?? "—"}</strong> de {EMPRESA.nombre},
              declaro lo siguiente respecto de mi traslado diario entre mi domicilio y mi
              centro de labores:
            </p>

            {/* Se llena a mano, delante de quien entrega el documento. Es el
                dato que convierte el monto en criterio objetivo, y tiene que
                salir de la persona, no de una pantalla. */}
            <ol className="mb-6 list-decimal space-y-3 pl-6">
              <li>
                Resido en el distrito de <Linea ancho="14rem" />, provincia de{" "}
                <Linea ancho="10rem" />.
              </li>
              <li>
                Para llegar a mi centro de labores utilizo <Linea ancho="3rem" /> medio(s) de
                transporte por tramo, y de regreso <Linea ancho="3rem" />.
              </li>
              <li>
                El costo de cada pasaje es de S/ <Linea ancho="4rem" />, de modo que mi gasto
                diario habitual de ida y vuelta asciende a S/ <Linea ancho="4rem" />.
              </li>
              <li>
                Según el horario de mi turno, en ocasiones debo utilizar taxi u otro medio
                particular, cuyo costo por viaje asciende aproximadamente a S/{" "}
                <Linea ancho="4rem" />. Esto ocurre alrededor de <Linea ancho="3rem" /> veces
                por semana.
              </li>
              <li>
                Declaro que la información consignada es veraz, y me comprometo a informar a{" "}
                {EMPRESA.nombre} si cambio de domicilio o de ruta habitual.
              </li>
            </ol>

            <p className="mb-6">
              Tomo conocimiento de que {EMPRESA.nombre} me otorga una asignación por movilidad de{" "}
              {/* LA TARIFA DE SU SEDE, no la general. Acá decía `tarifa` a
                  secas y por eso Taller LIM firmaba S/ 10.00 mientras la
                  planilla le pagaba los S/ 12.00 de la 0142. */}
              <strong>S/ {tarifaSuya.toFixed(2)} por día efectivamente asistido</strong>, destinada
              a cubrir dicho traslado; que se abona únicamente por los días en que asisto a
              laborar, no correspondiendo en caso de inasistencia, licencia o descanso; y que
              este concepto <strong>no tiene carácter remunerativo</strong>, conforme al
              artículo 19 inciso e) del Decreto Supremo N.º 001-97-TR.
            </p>

            <p className="mb-10 text-xs text-taupe">
              {/* La fecha va en blanco y NO con `hoyLima()`. Se imprimen veinte
                  declaraciones de una vez y se reparten a cuatro sedes: quien firma
                  el jueves en Arequipa lo hace sobre un papel impreso el lunes, y
                  con la fecha impresa ese documento afirmaría un día en el que nadie
                  firmó. La escribe de su puño quien firma, que es quien sabe cuándo. */}
              Suscrito en {sedes.get(quien.sede_base_id) ?? "—"}, el <Linea ancho="9rem" />.
            </p>

            <div className="grid grid-cols-2 gap-10 pt-6">
              {/* La declarante firma a mano, delante de quien le entrega el
                  papel: es su declaración, no puede venir prefirmada. */}
              <BloqueFirma
                nombre={nombre}
                pie={`DNI ${quien.documento ?? "—————"} · el/la declarante`}
              />
              <BloqueFirma
                imagen={firmaEstampada}
                nombre={firmanteNombre}
                pie={`${firmanteCargo} · ${EMPRESA.nombre}`}
              />
            </div>
          </>
        )}

        {/* SIN MONTO NO HAY CONSTANCIA. Este papel acredita una entrega de
            dinero y su causa; si el sistema no sabe cuánto se entrega, no hay
            nada que acreditar. Mismo criterio que la declaración de ruta, y
            por el mismo motivo: la constancia se firma, y una cifra puesta
            por el código en vez de por la base es una afirmación que nadie
            decidió. */}
        {tipoHoja === "bono" && bonoMonto === null && (
          <div className="rounded-control border border-rojo bg-rojo/5 p-4 text-sm">
            <p className="mb-2">
              <strong className="text-rojo">
                No hay monto de bono de onomástico vigente en el sistema.
              </strong>
            </p>
            <p className="mb-2">
              Por eso no se puede emitir la constancia: el documento acredita la entrega
              de una suma, y esa suma sale de <code>parametros_laborales</code> con la
              clave <code>bono_onomastico</code>, no de esta pantalla.
            </p>
            <p className="text-taupe">
              Si acabas de cambiar el monto, revisa que la fila nueva tenga su{" "}
              <code>vigente_desde</code> puesto y que no haya quedado cerrada con{" "}
              <code>vigente_hasta</code>. Mientras no exista una fila vigente, el sistema
              no sabe cuánto se entrega.
            </p>
          </div>
        )}

        {tipoHoja === "bono" && bonoMonto !== null && (
          <>
            <h2 className="mb-6 text-center font-serif text-xl">
              {quien?.tipo_vinculo === "practicante" ? "Entrega por cumpleaños" : "Asignación por cumpleaños"}
            </h2>

            {/* El cuerpo legal vive en `TextoBono`, compartido con la hoja que
                se firma desde el sistema (`PapelBono`): escaneo y firma digital
                tienen que acreditar exactamente la misma causa. La cláusula —y
                por qué NO dice «liberalidad» ni «extraordinaria»— se explica
                allí, junto con la versión para practicantes (0519). */}
            <TextoBono
              practicante={quien?.tipo_vinculo === "practicante"}
              nombre={quien ? `${quien.nombres} ${quien.apellidos}` : "—"}
              documento={quien?.documento ?? null}
              monto={`S/ ${bonoMonto.toFixed(2)}`}
            />

            <p className="mb-6 text-sm text-taupe">
              La presente constancia acredita la entrega y su causa. Se archiva firmada por{" "}
              {quien?.tipo_vinculo === "practicante" ? "quien la recibe" : "el trabajador"}.
            </p>

            {/* Este papel no llevaba NINGUNA fecha, y un cargo de entrega sin fecha
                acredita la mitad de lo que tiene que acreditar: prueba que se
                entregó, no cuándo. Y el «cuándo» es lo que decide a qué ejercicio
                pertenece el bono y si se entregó en el mes del onomástico, que es la
                causa que lo vuelve no remunerativo. Va en blanco por lo mismo que la
                declaración de ruta: la escribe quien recibe, el día que recibe. */}
            <p className="mb-6">
              Entregada y recibida el <Linea ancho="9rem" />.
            </p>

            <div className="mt-16 grid grid-cols-2 gap-12">
              {/* Quien recibe el bono firma al recibirlo: esa firma es la
                  prueba de la entrega, así que no puede ir impresa. */}
              <BloqueFirma
                nombre={quien ? `${quien.nombres} ${quien.apellidos}` : "\u00a0"}
                pie="Recibí conforme"
              />
              <BloqueFirma
                imagen={firmaEstampada}
                nombre={firmanteNombre}
                pie={`${firmanteCargo} · ${EMPRESA.nombre}`}
              />
            </div>
          </>
        )}

        {tipoHoja === "politica" && (
          <>
            <h2 className="mb-6 text-center font-serif text-xl">
              Política de movilidad supeditada a asistencia
            </h2>

            <p className="mb-4">
              {EMPRESA.nombre}, con RUC {EMPRESA.ruc}, establece la presente política, aplicable
              a todo su personal sujeto al régimen laboral de la actividad privada en sus sedes
              de Trujillo, Lima y Arequipa.
            </p>

            <p className="mb-2 font-medium">Primera — Objeto y monto</p>
            {porSede.length > 0 ? (
              <>
                <p className="mb-3">
                  CAYLA otorga a su personal una asignación por movilidad{" "}
                  <strong>por cada día efectivamente asistido</strong>, destinada
                  exclusivamente a cubrir el traslado desde su domicilio hasta su centro de
                  labores y su retorno. El monto se fija por sede, porque el costo del
                  pasaje difiere entre las ciudades donde CAYLA opera:
                </p>
                <table className="mb-4 w-full max-w-sm text-xs [font-variant-numeric:tabular-nums]">
                  <tbody>
                    {porSede.map((t) => (
                      <tr key={t.sede_codigo}>
                        <td className="border-b border-sand py-1.5">
                          {SEDE_CIUDAD[t.sede_codigo ?? ""] ?? t.sede_codigo}
                        </td>
                        <td className="border-b border-sand py-1.5 text-right font-medium">
                          S/ {Number(t.valor).toFixed(2)} por día
                        </td>
                        <td className="border-b border-sand py-1.5 text-right text-taupe">
                          S/ {(Number(t.valor) * DIAS_REFERENCIA).toFixed(2)} en{" "}
                          {DIAS_REFERENCIA} días
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : tarifa !== null ? (
              <p className="mb-4">
                CAYLA otorga a su personal una asignación por movilidad de{" "}
                <strong>S/ {tarifa.toFixed(2)} por día efectivamente asistido</strong> —
                equivalente a S/ {mensual!.toFixed(2)} en un mes de {DIAS_REFERENCIA} días
                asistidos — destinada exclusivamente a cubrir el traslado desde su domicilio
                hasta su centro de labores y su retorno.
              </p>
            ) : (
              /* Ni tarifas por sede ni tarifa general: no hay política que
                 emitir. Mismo criterio que la declaración de ruta — un
                 documento de empresa que afirma un monto inventado obliga a
                 las 22 personas a la vez. */
              <p className="mb-4 rounded-control border border-rojo bg-rojo/5 p-3 text-rojo print:hidden">
                No hay ninguna tarifa de movilidad vigente en el sistema, así que esta
                política no puede afirmar un monto. Créala en parámetros laborales antes de
                emitirla.
              </p>
            )}

            <p className="mb-2 font-medium">Segunda — Supeditación a la asistencia</p>
            <p className="mb-4">
              La asignación se devenga <strong>únicamente por los días en que el trabajador
              asiste efectivamente a laborar</strong>. No corresponde en caso de inasistencia,
              licencia, descanso médico, vacaciones ni descanso semanal. El cálculo se realiza
              de forma automática sobre los días con jornada registrada, sin intervención
              manual.
            </p>

            <p className="mb-2 font-medium">Tercera — Criterio del monto único</p>
            {/* Este es el párrafo que sostiene el monto, y el argumento es de
                Felipe, no mío: el costo real varía de forma impredecible. La
                norma admite expresamente el monto fijo pactado justamente por
                eso. Sin este párrafo, el monto es «arbitrio del empleador» —
                la frase exacta por la que el Exp. 1038-2019 reclasificó una
                movilidad íntegra. */}
            <p className="mb-4">
              El monto se establece de forma <strong>fija y uniforme</strong> porque el costo
              real del traslado varía de manera impredecible según la ruta, el horario del
              turno y el medio de transporte disponible: el personal utiliza en unos casos dos
              medios de transporte por tramo, y en otros taxi o servicio particular cuando el
              horario del turno lo exige. El artículo 19 inciso e) del Decreto Supremo N.º
              001-97-TR admite expresamente esta modalidad al señalar que{" "}
              <em>«se incluye en este concepto el monto fijo que el empleador otorgue por pacto
              individual o convención colectiva»</em>. El monto se sustenta en las
              declaraciones de ruta y gasto suscritas por el personal, que forman parte de
              esta política y se conservan en el legajo de cada trabajador.
            </p>

            <p className="mb-2 font-medium">Cuarta — Naturaleza no remunerativa</p>
            <p className="mb-4">
              Conforme al artículo 19 inciso e) del Decreto Supremo N.º 001-97-TR, la presente
              asignación <strong>no tiene carácter remunerativo</strong> y no se considera para
              el cálculo de la compensación por tiempo de servicios, gratificaciones legales,
              vacaciones ni aportaciones a la seguridad social. Se deja constancia de que sí se
              encuentra afecta a la retención del impuesto a la renta de quinta categoría
              cuando corresponda.
            </p>

            <p className="mb-2 font-medium">Quinta — No sustituye ningún concepto</p>
            {/* La cláusula más importante del documento. La reduccion de
                remuneracion para sustituirla por conceptos no remunerativos
                es lo que hace nula la maniobra (Art. 26.2 de la Constitución;
                Art. 10 de la Ley 28051 para el caso de alimentación). Dejarlo
                dicho por escrito, y que sea VERDAD, es lo que separa esta
                política de un reetiquetado. */}
            <p className="mb-4">
              Esta asignación se otorga <strong>en adición</strong> a la remuneración y a los
              demás conceptos que el trabajador percibe, y{" "}
              <strong>no sustituye, reduce ni reemplaza</strong> ninguno de ellos. Su
              otorgamiento no ha implicado la disminución de ningún concepto remunerativo
              previamente percibido.
            </p>

            <p className="mb-2 font-medium">Sexta — Revisión</p>
            <p className="mb-6">
              El monto se revisará cuando varíen las tarifas del transporte público en las
              ciudades donde CAYLA opera, o cuando cambien las condiciones de los turnos.
            </p>

            <p className="mb-10 text-xs text-taupe">
              Emitida el {fechaLarga(firmada?.fecha ?? fechaDeLaPolitica)}.
            </p>

            <div className="mb-10 w-1/2">
              <BloqueFirma
                imagen={firmada?.imagen ?? firmaEstampada}
                nombre={firmanteNombre}
                pie={`${firmanteCargo} · ${EMPRESA.nombre}`}
              />
            </div>

            {!firmada && <div className="break-inside-avoid border-t border-sand pt-4">
              <p className="mb-3 font-medium">Cargo de recepción</p>
              <p className="mb-4 text-xs text-taupe">
                Declaro haber recibido copia de la presente política y tomado conocimiento de
                su contenido.
              </p>
              <table className="w-full text-xs">
                <thead className="text-left text-taupe">
                  <tr>
                    <th className="border-b border-sand py-1 font-normal">Nombre</th>
                    <th className="border-b border-sand py-1 font-normal">DNI</th>
                    <th className="border-b border-sand py-1 font-normal">Fecha</th>
                    <th className="border-b border-sand py-1 font-normal">Firma</th>
                  </tr>
                </thead>
                {/* Sin recorte: van todos. Antes se cortaba en 12 y había que
                    imprimir dos veces; ahora la tabla se parte sola entre hojas
                    porque las filas llevan break-inside-avoid y el encabezado se
                    repite con thead. Un cargo incompleto no sirve de nada. */}
                <tbody>
                  {reciben.map((p) => (
                    <tr key={p.id} className="break-inside-avoid">
                      <td className="border-b border-sand py-3">{p.apellidos}, {p.nombres}</td>
                      <td className="border-b border-sand py-3">{p.documento ?? ""}</td>
                      <td className="border-b border-sand py-3" />
                      <td className="border-b border-sand py-3" />
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-taupe">
                {reciben.length} {reciben.length === 1 ? "persona" : "personas"}.
              </p>
            </div>}
          </>
        )}
      </div>
    );
  }

  /** La declaración de ruta firmada, tal cual quedó: la misma hoja en el modal y en la copia que se imprime. */
  function hojaDeFirma(v: NonNullable<typeof verFirma>) {
    return (
                    <div className="hoja rounded-lg border border-sand p-8 text-sm leading-relaxed print:rounded-none print:border-0 print:p-0">
                      <div className="mb-6 flex items-start justify-between border-b border-sand pb-4">
                        <Marca tono="tinta" isotipo="rojo" />
                        <div className="text-right text-xs text-taupe">
                          <p>{EMPRESA.nombre}</p>
                          <p>RUC {EMPRESA.ruc}</p>
                        </div>
                      </div>

                      <h2 className="mb-6 text-center font-serif text-xl">
                        Declaración de ruta y gasto de transporte
                      </h2>

                      <p className="mb-4">
                        Yo, <strong>{v.persona}</strong>, con documento de identidad N.º{" "}
                        <strong>{v.documento ?? "—"}</strong>, que desempeño el cargo de{" "}
                        <strong>{v.cargo ?? "—"}</strong> en la sede{" "}
                        <strong>{v.sedeNombre}</strong> de {EMPRESA.nombre}, declaro lo siguiente respecto de
                        mi traslado diario entre mi domicilio y mi centro de labores:
                      </p>

                      {v.distrito ? (
                        // Lista numerada (0429): las piezas se guardaron aparte
                        // al firmar, así que se arma la MISMA estructura que ya
                        // ve la persona al firmar en /mio/movilidad — nunca un
                        // segundo intento de decir lo mismo con otra forma.
                        <>
                          <ol className="mb-6 list-decimal space-y-2 pl-6">
                            <li>
                              Reside en el distrito de <strong>{v.distrito}</strong>, provincia de{" "}
                              <strong>{v.provincia}</strong>.
                            </li>
                            <li>
                              Para llegar a su centro de labores utiliza <strong>{v.mediosIda}</strong>{" "}
                              medio(s) de transporte por tramo, y de regreso{" "}
                              <strong>{v.mediosVuelta}</strong>.
                            </li>
                            {/* Pasaje y taxi (0489): solo si se declararon —
                                lo firmado antes no los tenía. */}
                            {v.costoPasaje !== null && (
                              <>
                                <li>
                                  El costo de cada pasaje es de S/{" "}
                                  <strong>{Number(v.costoPasaje).toFixed(2)}</strong>, de modo que su gasto
                                  diario habitual de ida y vuelta asciende a S/{" "}
                                  <strong>{Number(v.gastoDiario ?? 0).toFixed(2)}</strong>.
                                </li>
                                <li>
                                  {v.costoTaxi !== null ? (
                                    <>
                                      Según el horario de su turno, en ocasiones debe utilizar taxi u otro medio
                                      particular, cuyo costo por viaje asciende aproximadamente a S/{" "}
                                      <strong>{Number(v.costoTaxi).toFixed(2)}</strong>. Esto ocurre
                                      alrededor de <strong>{v.frecuenciaTaxi}</strong> veces por semana.
                                    </>
                                  ) : (
                                    <>No utiliza taxi ni otro medio particular para este traslado.</>
                                  )}
                                </li>
                              </>
                            )}
                            <li>
                              Declara que la información consignada es veraz, y se compromete a informar a{" "}
                              {EMPRESA.nombre} si cambia de domicilio o de ruta habitual.
                            </li>
                          </ol>
                          <p className="mb-6">
                            Toma conocimiento de que {EMPRESA.nombre} le otorga una asignación por movilidad de{" "}
                            <strong>
                              S/ {v.tarifa !== null ? v.tarifa.toFixed(2) : "—"} por día
                              efectivamente asistido
                            </strong>
                            , destinada a cubrir dicho traslado; que se abona únicamente por los días en que
                            asiste a laborar, no correspondiendo en caso de inasistencia, licencia o descanso; y
                            que este concepto <strong>no tiene carácter remunerativo</strong>, conforme al
                            artículo 19 inciso e) del Decreto Supremo N.º 001-97-TR.
                          </p>
                        </>
                      ) : v.texto ? (
                        // Firmada antes de la 0429: esas cuatro columnas no
                        // existían ese día, así que se muestra el texto real
                        // que se firmó, tal cual — no se inventa una lista con
                        // datos que no se guardaron por separado.
                        <p className="mb-6">{v.texto}</p>
                      ) : (
                        <p className="mb-6 text-taupe">No se guardó el texto de esta declaración.</p>
                      )}

                      <p className="mb-10 text-xs text-taupe">
                        Suscrito en {v.sedeNombre}
                        {v.fecha && <>, el {fechaLarga(v.fecha)}</>}.
                      </p>

                      <div className="grid grid-cols-2 gap-10 pt-6">
                        <BloqueFirma
                          imagen={v.firma}
                          nombre={v.persona}
                          pie={`DNI ${v.documento ?? "—————"} · el/la declarante`}
                        />
                        {/* La de CAYLA de cuando se firmó (0616); sin ella, la raya en blanco. */}
                        <BloqueFirma
                          imagen={v.firmaEmpresa}
                          nombre={v.firmanteNombre ?? firmanteNombre}
                          pie={`${v.firmanteCargo ?? firmanteCargo} · ${EMPRESA.nombre}`}
                        />
                      </div>
                      <p className="mt-6 text-center text-xs text-taupe">
                        Firma digital, confirmada desde el sistema{v.fecha && <> el {fechaLarga(v.fecha)}</>}.
                      </p>
                    </div>
    );
  }

  return (
    <>

      <main className="p-6 print:max-w-none print:p-0">
        {/* Controles — no se imprimen */}
        <div className="mb-6 print:hidden">
          <CabeceraPagina
            sobretitulo={sobretituloDeHoy("Personas")}
            titulo="Documentación"
            descripcion="Quién firmó qué y a quién le falta: movilidad, cargos de cumpleaños y la política de la empresa."
            ayuda={
              <AyudaPantalla
                titulo="Cómo funciona Documentación"
                intro="Hay tres documentos distintos, cada uno con su pestaña. Lo que pide atención hoy está arriba, en «Para atender»."
                secciones={[
                  { titulo: "Declaraciones de ruta", texto: "Cada persona declara su ruta y el monto de su movilidad. Sin esa declaración firmada, el monto deja de ser no remunerativo. Una negativa a firmar deja constancia, pero NO habilita el pago de movilidad." },
                  { titulo: "Cargos de cumpleaños", texto: "El bono de onomástico se pide una vez al año, desde el día 1 del mes del cumpleaños hasta dos días antes del cierre de la planilla de ese mes. Aquí aparece en ese mes; si pasa el plazo sin firmar, queda «No lo pidió»." },
                  { titulo: "Política de movilidad", texto: "Es un solo documento para toda la empresa y lo firma quien firma por CAYLA. Va fechado el día en que empezó a pagarse movilidad: una política firmada después de los primeros pagos queda por escrito como tardía." },
                  { titulo: "Anular no borra", texto: "Un documento anulado se queda en el historial con quién lo anuló, cuándo y por qué." },
                ]}
              />
            }
            accion={<Boton variante="primario" onClick={() => setGenerarAbierto(true)}>+ Generar documento</Boton>}
          />

          {/* PARA ATENDER: lo que pide una decisión, en una línea, y cada pastilla lleva a su pestaña. Reemplaza las cuatro
              cifras (que repetían lo que dice la tabla) y el aviso rojo de la política, que ocupaba media pantalla. */}
          {(tablero.length > 0 || politica) && (
            <ParaAtender
              items={[
                ...(politica && !politica.cargada ? [{ clave: "politica", texto: "Falta la política de movilidad", n: 1, tono: "rojo" as const }] : []),
                ...(politica && politica.cargada && politica.llego_tarde ? [{ clave: "politica", texto: "Política firmada después del primer pago", n: 1, tono: "ambar" as const }] : []),
                { clave: "pendientes", texto: `${totalPendientes} sin firmar`, n: totalPendientes, tono: "pizarra" as const },
                { clave: "negativas", texto: `${totalNegativas} ${totalNegativas === 1 ? "se negó" : "se negaron"} a firmar`, n: totalNegativas, tono: "rojo" as const },
                { clave: "cumples", texto: `${bonoPendientes.length} ${bonoPendientes.length === 1 ? "cargo" : "cargos"} de cumpleaños`, n: bonoPendientes.length, tono: "ambar" as const },
              ]}
              activa={pestana === "politica" ? "politica" : pestana === "cumples" ? "cumples" : filtroEstado === "pendientes" ? "pendientes" : filtroEstado === "negativas" ? "negativas" : null}
              alTocar={(clave) => {
                if (clave === "politica") { setPestana("politica"); return; }
                if (clave === "cumples") { setPestana("cumples"); return; }
                setPestana("rutas");
                setFiltroEstado((prev) => (prev === clave ? "todos" : (clave as "pendientes" | "negativas")));
              }}
            />
          )}

          <Pestanas
            etiqueta="Documentos"
            pestanas={[
              { clave: "rutas" as const, texto: "Declaraciones de ruta", aviso: totalPendientes + totalNegativas },
              { clave: "cumples" as const, texto: "Cargos de cumpleaños", aviso: bonoPendientes.length },
              { clave: "politica" as const, texto: "Política de movilidad", aviso: politica && (!politica.cargada || politica.llego_tarde) ? 1 : 0 },
            ]}
            activa={pestana}
            alElegir={setPestana}
          />

          {pestana === "politica" && (
            <>
          {/* ── La política de empresa ──────────────────────────────────────
              Va arriba y en rojo porque su ausencia afecta a las 22 personas a
              la vez, no a una. Y porque el error caro —firmarla DESPUÉS de haber
              empezado a pagar— es invisible a ojo y el sistema sí puede verlo:
              un documento fechado en septiembre no justifica los pagos de agosto,
              y encima lo deja por escrito. */}
          {politica && (!politica.cargada || politica.llego_tarde) && (
            <BannerAviso variante="alerta" titulo="Política de movilidad" className="mb-6">
              {!politica.cargada ? (
                <>
                  <strong className="text-rojo-profundo">Falta la política de movilidad de CAYLA.</strong>{" "}
                  Es un solo documento, lo firmas tú, y sostiene a todo el equipo.{" "}
                  {politica.primer_pago && (
                    // Decía «anterior al 29 de julio» y el cálculo acepta el 29:
                    // `fecha_firma > primer_pago`. El texto pedía una fecha que
                    // el sistema no exige, y encima la equivocada — la política
                    // rige DESDE el día en que empezó a pagarse la movilidad.
                    <>Va fechada el <strong>{fechaLarga(politica.primer_pago)}</strong>, que es
                    cuando empezó a pagarse movilidad: rige desde ese día en adelante. Sale
                    impresa con esa fecha.</>
                  )}
                </>
              ) : (
                <>
                  <strong className="text-rojo-profundo">La política está firmada después del primer pago.</strong>{" "}
                  Se firmó el {fechaLarga(politica.fecha_firma!)} y la movilidad se paga desde el{" "}
                  {fechaLarga(politica.primer_pago!)}. Un documento posterior a los pagos que
                  justifica no los justifica — y queda por escrito.
                </>
              )}
              {/* Sin este botón el aviso se podía leer pero no cerrar: decía qué
                  falta y no dejaba resolverlo en la misma pantalla. */}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Boton variante="enlace" onClick={() => { setTipo("politica"); setTimeout(() => window.print(), 60); }}>
                  Imprimir
                </Boton>
                <Boton variante="peligro" tamano="sm" onClick={() => abrirSubida("politica", null)}>
                  {firmaEmpresaGlobal
                    ? (politica.cargada ? "Firmar otra" : "Firmar la política")
                    : (politica.cargada ? "Subir otra" : "Subir la política firmada")}
                </Boton>
              </div>
            </BannerAviso>
          )}

          {/* Cuando está bien no grita, pero sigue estando a la mano: si no se
              puede abrir lo archivado, nadie descubre que subió el papel
              equivocado hasta que lo pide un inspector. */}
          {politica?.cargada && !politica.llego_tarde && (
            <TarjetaInfo
              titulo="Política de movilidad"
              className="mb-6"
              accion={
                <div className="flex items-center gap-1.5">
                  {politica.storage_path && (
                    <Boton variante="secundario" tamano="sm" onClick={() => void verDocumento(politica.storage_path!)}>Ver documento</Boton>
                  )}
                  {!politica.storage_path && politicaVigente?.firma_persona && (
                    <Boton variante="secundario" tamano="sm"
                      onClick={() => void abrirVerPolitica(politicaVigente.id, politicaVigente.fecha_firma)}>
                      Ver documento
                    </Boton>
                  )}
                  <Menu alinear="derecha" trigger={({ abierto, alternar }) => (
                    <Boton variante="sutil" tamano="sm" onClick={alternar}
                      aria-haspopup="menu" aria-expanded={abierto} aria-label="Más acciones para la política de movilidad">
                      •••
                    </Boton>
                  )}>
                    <MenuItem onClick={() => abrirSubida("politica", null)}>Reemplazar</MenuItem>
                    {/* Anular, no borrar. Solo hace falta cuando se quiere retirar la
                        política SIN subir otra —reemplazarla ya anula la anterior sola—,
                        y deja a CAYLA pagando movilidad sin papel que la sostenga: por
                        eso el aviso rojo de arriba vuelve a aparecer en cuanto se hace. */}
                    {politica.id && (
                      <MenuItem variante="peligro" onClick={() => setAnulando({ id: politica.id!, motivo: "" })}>
                        Anular
                      </MenuItem>
                    )}
                  </Menu>
                </div>
              }
            >
              <dl className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-taupe">Estado</dt>
                  <dd className="mt-0.5">
                    <Insignia variante="positivo">Firmada</Insignia>
                    {(politicaVigente?.firma_persona || politica.storage_path) && (
                      <span className="mt-1 block text-xs text-taupe">
                        {politicaVigente?.firma_persona ? "Con la firma del sistema" : "Papel escaneado"}
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-taupe">Vigente desde</dt>
                  <dd className="mt-0.5 text-tinta">{fechaLarga(politica.fecha_firma!)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-taupe">Versión</dt>
                  <dd className="mt-0.5 text-tinta">Actual</dd>
                </div>
              </dl>
            </TarjetaInfo>
          )}

          {/* ── El historial ─────────────────────────────────────────────────
              Existía desde la 0157 y no se veía: cada reemplazo dejaba su fila y
              nadie la leía nunca. Se enseña porque responde la única pregunta que
              importa el día que alguien discuta un pago de movilidad — qué papel
              regía entonces, quién lo registró y por qué dejó de regir. */}
          {politicasAnteriores.length > 0 && (
            <details className="mb-6 rounded-control border border-sand px-3 py-2 text-sm">
              <summary className="cursor-pointer text-xs text-taupe">
                Versiones anteriores de la política ({politicasAnteriores.length})
              </summary>
              <ul className="mt-2 space-y-2">
                {politicasAnteriores.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-sand pt-2 text-xs">
                    <span className="text-tinta">
                      Firmada el <strong>{d.fecha_firma ? fechaLarga(d.fecha_firma) : "—"}</strong>
                    </span>
                    {d.registrado_por && <span className="text-taupe">la registró {d.registrado_por}</span>}
                    <span className="text-taupe">· {d.anulado_motivo ?? "sin motivo anotado"}</span>
                    {d.storage_path && (
                      <Boton variante="enlace" onClick={() => void verDocumento(d.storage_path!)}>Ver</Boton>
                    )}
                    {!d.storage_path && d.firma_persona && (
                      <Boton variante="enlace" onClick={() => void abrirVerPolitica(d.id, d.fecha_firma)}>Ver</Boton>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}

            </>
          )}

          {/* El motivo es obligatorio y no es burocracia: sin él, el historial se
              convierte en una lista de papeles retirados sin decir por qué, que no
              sirve para lo único que tiene que servir.
              Modal de verdad (no un panel dentro de la página): a pedido de Felipe,
              para que anular pida una confirmación aparte y no un clic más en medio
              de una tabla larga. Mismo patrón que ya usa admin/contratos. */}
          <Modal
            abierto={anulando !== null}
            onCerrar={() => setAnulando(null)}
            titulo={anulando?.etiqueta ? `¿Seguro que quieres anular la firma de ${anulando.etiqueta}?` : "¿Seguro que quieres anular este documento?"}
            ancho="sm"
          >
            {anulando && (
              <>
                <p className="text-sm text-taupe">
                  No se borra: queda guardado en el historial con tu nombre, la hora y este motivo.
                </p>
                <div className="mt-3">
                  <Campo etiqueta="Motivo" value={anulando.motivo}
                    onChange={(e) => setAnulando({ ...anulando, motivo: e.target.value })}
                    placeholder="ej. se subió el escaneo equivocado" />
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <Boton variante="secundario" onClick={() => setAnulando(null)}>Cancelar</Boton>
                  <Boton variante="peligro"
                    onClick={() => void anularDocumento(anulando.id, anulando.motivo.trim())}
                    disabled={anulando.motivo.trim().length < 4}>
                    Sí, anular
                  </Boton>
                </div>
              </>
            )}
          </Modal>

          {/* «Ver» de una firma digital — el documento tal cual quedó
              firmado, con el mismo membrete que ya usa `hoja()` al imprimir
              y el mismo patrón de modal que ya usa admin/contratos (título +
              Imprimir, y el papel adentro). A diferencia de `hoja()`, acá NO
              hay rayas en blanco: todo son los datos reales de ESTA
              declaración ya firmada. */}
          <Modal
            abierto={verFirma !== null}
            onCerrar={() => setVerFirma(null)}
            titulo={verFirma ? `Declaración de ruta de ${verFirma.persona}` : undefined}
            ancho="xl"
          >
            {verFirma && (
              <>
                {hojaDeFirma(verFirma)}
                {/* Una copia suelta para el papel: el modal recortaría lo impreso a su propio alto. */}
                <ImprimibleAparte ref={copiaFirma}>{hojaDeFirma(verFirma)}</ImprimibleAparte>
                <div className="mt-4 flex justify-end gap-2">
                  <Boton variante="secundario" onClick={() => setVerFirma(null)}>Cerrar</Boton>
                  <Boton variante="primario" cargando={preparandoFirma} onClick={() => void imprimirFirma()}>Descargar PDF</Boton>
                </div>
              </>
            )}
          </Modal>

          {/* ── El panel de subida ──────────────────────────────────────────
              Uno solo para los tres documentos, y fuera del tablero. Estaba
              dentro, y por eso la política —que se sube desde el aviso de
              arriba— habría abierto un formulario invisible el día que el
              tablero venga vacío. Un formulario que existe pero no se ve es
              peor que uno que falta: quien lo usa cree que hizo clic mal. */}
          {subiendo && (
            <Drawer abierto onCerrar={() => setSubiendo(null)} bloqueado={guardandoDoc} volverElFocoA={volverFocoSubida}>
            <div>
              <h3 className="mb-1 font-serif text-lg">
                {subiendo.negativa
                  ? "Registrar una negativa a firmar"
                  : subiendo.que === "politica" && modoPolitica === "sistema"
                    ? "Firmar la política de movilidad"
                    : ETIQUETA_SUBIDA[subiendo.que].titulo}
                {/* La política no es de nadie: ponerle un nombre al lado la
                    haría parecer un documento personal, que es exactamente
                    la confusión que la 0157 diseñó para hacer imposible. */}
                {subiendo.personaId && (
                  <>{" — "}{tablero.find((f) => f.persona_id === subiendo.personaId)?.persona}</>
                )}
              </h3>
              <p className="mb-3 text-xs text-taupe">
                {subiendo.negativa
                  ? "Sube el acta con testigo. Queda constancia de que se ofreció firmar, pero NO habilita el pago de movilidad: sin pacto individual el monto deja de ser no remunerativo."
                  : ETIQUETA_SUBIDA[subiendo.que].ayuda}
              </p>

              {/* La política se puede firmar con la firma que el sistema ya
                  tiene de quien firma por CAYLA (0531) — la misma que ya sale
                  en contratos, rutas y bonos—, o subiendo el papel como siempre.
                  Las dos valen igual y manda la más reciente. */}
              {subiendo.que === "politica" && (
                <div className="mb-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {([
                      ["sistema", `Con la firma guardada de ${firmanteNombre}`],
                      ["archivo", "Subir el papel firmado a mano"],
                    ] as const).map(([modo, etiqueta]) => (
                      <label
                        key={modo}
                        className={`flex items-center gap-2 rounded-lg border p-3 text-sm transition-colors duration-150 ${
                          modo === "sistema" && !firmaEmpresaGlobal
                            ? "cursor-not-allowed border-sand opacity-60"
                            : modoPolitica === modo
                              ? "cursor-pointer border-tinta bg-hueso/60"
                              : "cursor-pointer border-sand hover:bg-hueso/60"
                        }`}
                      >
                        <input
                          type="radio"
                          name="modo-politica"
                          className="accent-tinta"
                          checked={modoPolitica === modo}
                          disabled={modo === "sistema" && !firmaEmpresaGlobal}
                          onChange={() => setModoPolitica(modo)}
                        />
                        {etiqueta}
                      </label>
                    ))}
                  </div>
                  {!firmaEmpresaGlobal && (
                    <p className="mt-2 text-xs text-taupe">
                      {firmanteNombre} todavía no tiene su firma guardada en el sistema. Puede
                      guardarla desde su ficha; mientras tanto, sube el papel firmado a mano.
                    </p>
                  )}
                </div>
              )}

              {subiendo.que === "politica" && modoPolitica === "sistema" && firmaEmpresaGlobal && (
                <div className="mb-3">
                  <p className="mb-2 text-xs text-taupe">
                    Así queda firmada. Se guarda la política tal como sale impresa hoy, con
                    esta firma y la fecha de abajo, y no cambia aunque después cambien las
                    tarifas.{" "}
                    <Boton variante="enlace" onClick={() => {
                      setTipo("politica");
                      setTimeout(() => previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
                    }}>
                      Leer la política completa
                    </Boton>
                  </p>
                  <div className="hoja w-full max-w-md rounded-control border border-sand p-4">
                    <BloqueFirma
                      imagen={firmaEmpresaGlobal}
                      nombre={firmanteNombre}
                      pie={`${firmanteCargo} · ${EMPRESA.nombre}`}
                    />
                  </div>
                  {/* Lo que se congela: la misma hoja que se imprime, con la
                      firma puesta. Oculta — ya se lee entera más abajo. */}
                  <div ref={politicaParaFirmarRef} hidden>
                    {hoja(null, { imagen: firmaEmpresaGlobal, fecha: fechaFirma })}
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                {!(subiendo.que === "politica" && modoPolitica === "sistema") && (
                  <Campo
                    etiqueta={subiendo.negativa ? "Acta de la negativa" : ETIQUETA_SUBIDA[subiendo.que].archivo}
                    type="file" accept={TIPOS_DOC}
                    onChange={(e) => setArchivoDoc(e.target.files?.[0] ?? null)}
                    className="file:mr-3 file:rounded file:border-0 file:bg-sand file:px-3 file:py-1 file:text-sm" />
                )}
                <Campo
                  etiqueta={subiendo.negativa
                    ? "Fecha de la negativa"
                    : subiendo.que === "politica" && modoPolitica === "sistema"
                      ? "Fecha de la política"
                      : ETIQUETA_SUBIDA[subiendo.que].fecha}
                  type="date" value={fechaFirma} max={hoyLima()}
                  onChange={(e) => setFechaFirma(e.target.value)} />
                <div className="sm:col-span-2">
                  <Campo
                    etiqueta="Nota (opcional)"
                    value={notaDoc} onChange={(e) => setNotaDoc(e.target.value)}
                    placeholder={subiendo.negativa
                      ? "ej. testigo: líder de equipo de TRU"
                      : ETIQUETA_SUBIDA[subiendo.que].ejemploNota} />
                </div>
              </div>

              {progresoDoc !== null && (
                <div className="mt-3">
                  <div className="h-2 w-full overflow-hidden rounded-pildora bg-sand">
                    <div className="h-full bg-tinta transition-[width] duration-200"
                      style={{ width: `${progresoDoc}%` }}
                      role="progressbar" aria-valuenow={progresoDoc} aria-valuemin={0} aria-valuemax={100}
                      aria-label="Subiendo el documento" />
                  </div>
                  <span className="text-xs text-taupe">Subiendo — {progresoDoc}%</span>
                </div>
              )}

              <div className="mt-3 flex items-center gap-3">
                <Boton variante="primario" cargando={guardandoDoc} onClick={() => void guardarDocumento()}>
                  {progresoDoc !== null
                    ? `Subiendo… ${progresoDoc}%`
                    : subiendo.que === "politica" && modoPolitica === "sistema" ? "Firmar y guardar" : "Guardar"}
                </Boton>
                <Boton variante="secundario" onClick={() => setSubiendo(null)}>
                  Cancelar
                </Boton>
              </div>
            </div>
            </Drawer>
          )}

          {/* ── Declaraciones de ruta — la sección central ───────────────── */}
          {pestana === "rutas" && tablero.length > 0 && (
            <div className="mb-8">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-serif text-lg">Declaraciones de ruta</h2>
                <span className="text-sm text-taupe">
                  <strong className="text-tinta">{totalFirmados}</strong> / {tablero.length} firmadas
                </span>
              </div>

              <div className="mb-3 flex flex-wrap items-end gap-3">
                <Campo etiqueta="Buscar colaborador…" value={busca} onChange={(e) => setBusca(e.target.value)} className="w-56" />
                <CampoSelect etiqueta="Sede" value={filtroSede} onChange={(e) => setFiltroSede(e.target.value)} className="w-40">
                  <option value="todas">Todas</option>
                  {sedesEnTablero.map((s) => <option key={s} value={s}>{s}</option>)}
                </CampoSelect>
                {/* Los «Firmados» ya no son una cifra arriba (no piden nada): se ven con este filtro. */}
                <CampoSelect etiqueta="Estado" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value as typeof filtroEstado)} className="w-44">
                  <option value="todos">Todos</option>
                  <option value="pendientes">Sin firmar</option>
                  <option value="firmados">Firmados</option>
                  <option value="negativas">Se negaron</option>
                </CampoSelect>
                {(filtroSede !== "todas" || busca.trim() !== "" || filtroEstado !== "todos") && (
                  <Boton variante="enlace" onClick={() => { setFiltroSede("todas"); setBusca(""); setFiltroEstado("todos"); }}>
                    Limpiar filtros
                  </Boton>
                )}
                {rutasPendientes.length > 0 && (
                  <Boton variante="secundario" tamano="sm" className="ml-auto" onClick={() => imprimirLote("ruta", rutasPendientes)}>
                    Imprimir pendientes · {rutasPendientes.length}
                  </Boton>
                )}
              </div>

              {rutaFiltrada.length === 0 ? (
                <p className="rounded-control border border-sand bg-sand/20 px-4 py-6 text-center text-sm text-taupe">
                  {tablero.length === 0
                    ? "No hay declaraciones de ruta que gestionar."
                    : filtroEstado === "pendientes"
                      ? "No hay documentos pendientes de firma."
                      : "Esta vista no tiene registros con los filtros seleccionados."}
                </p>
              ) : (
                <>
                  {/* Desktop/tablet: tabla compacta con encabezado fijo. */}
                  <div className="hidden sm:block">
                    <Tabla alturaMaxima="60vh">
                      <TablaEncabezado>
                        <Th>Persona</Th>
                        <Th>Sede</Th>
                        <Th>Estado</Th>
                        <Th>Fecha</Th>
                        <Th>Tipo de firma</Th>
                        <Th>{""}</Th>
                      </TablaEncabezado>
                      <tbody>
                        {rutaFiltrada.map((f) => (
                          <Fila key={f.persona_id}>
                            <td className="px-4 py-2">{f.persona}</td>
                            <td className="px-4 py-2 text-xs text-taupe">{f.sede}</td>
                            <td className="px-4 py-2">
                              <BadgeEstadoRuta f={f} />
                              {f.ruta_desfasada && (
                                <span className="mt-1 block text-xs text-rojo">
                                  tarifa desfasada
                                </span>
                              )}
                              {!f.ruta_desfasada && f.estado === "ok" && f.ruta_por_renovar && (
                                <span className="mt-1 block text-xs text-ambar">
                                  {POR_RENOVAR[f.ruta_por_renovar]}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2 text-taupe">
                              {f.estado === "ok" ? fechaLarga(f.ruta_firmada_el!) : "—"}
                            </td>
                            <td className="px-4 py-2 text-taupe"><TipoDeFirmaRuta f={f} /></td>
                            <td className="px-4 py-2"><FilaAccionesRuta f={f} /></td>
                          </Fila>
                        ))}
                      </tbody>
                    </Tabla>
                  </div>

                  {/* Mobile: una card por persona, nunca la tabla comprimida. */}
                  <div className="space-y-2 sm:hidden">
                    {rutaFiltrada.map((f) => (
                      <div key={f.persona_id} className="rounded-control border border-sand bg-papel p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-medium text-tinta">{f.persona}</div>
                            <div className="text-xs text-taupe">{f.sede}</div>
                          </div>
                          <BadgeEstadoRuta f={f} />
                        </div>
                        <div className="mt-1 text-xs text-taupe">
                          {f.estado === "ok" ? (
                            <>{fechaLarga(f.ruta_firmada_el!)} · <TipoDeFirmaRuta f={f} /></>
                          ) : "—"}
                          {f.ruta_desfasada && <span className="ml-1 text-rojo">· tarifa desfasada</span>}
                          {!f.ruta_desfasada && f.estado === "ok" && f.ruta_por_renovar && (
                            <span className="ml-1 text-ambar">· {POR_RENOVAR[f.ruta_por_renovar]}</span>
                          )}
                        </div>
                        <div className="mt-2 flex justify-end">
                          <FilaAccionesRuta f={f} />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ── Cargos de cumpleaños ─────────────────────────────────────────
              Solo lista a quien tiene algo que hacer. Las veinte filas
              completas con «cumple en octubre» repetido no informaban: el
              90% del año la respuesta es «nada que hacer», y una lista que
              casi siempre dice eso deja de leerse. */}
          {pestana === "cumples" && (
            <div className="mb-8">
              {errorBonos && (
                <BannerAviso variante="alerta" enLinea role="alert" className="mb-3">
                  No se pudo traer la lista del bono de cumpleaños, así que esta lista puede estar incompleta.
                  Recarga la página; si se repite, avisa a quien mantiene el sistema.
                </BannerAviso>
              )}
              {/* Venía dentro de la tarjeta «Pendientes especiales», que repetía esta misma lista: el aviso se queda, la tarjeta no. */}
              {bonoMonto === null && bonoPendientes.length > 0 && (
                <BannerAviso variante="alerta" enLinea className="mb-3">
                  Falta fijar el monto del bono en parámetros laborales (<code>bono_onomastico</code>): hasta entonces
                  ninguna constancia se puede emitir.
                </BannerAviso>
              )}
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-serif text-lg">Cargos de cumpleaños</h2>
                {bonoPendientes.length > 0 && (
                  <Boton variante="secundario" tamano="sm" onClick={() => imprimirLote("bono", bonoPendientes)}>
                    Imprimir pendientes · {bonoPendientes.length}
                  </Boton>
                )}
              </div>

              {bonoFiltrado.length === 0 ? (
                <p className="rounded-control border border-sand bg-sand/20 px-4 py-6 text-center text-sm text-taupe">
                  {bonoRelevantes.length === 0
                    ? "Nadie tiene el cargo pendiente. Aquí van apareciendo en el mes de su onomástico."
                    : "Esta sede no tiene registros con los filtros seleccionados."}
                </p>
              ) : (
                <div className="hidden sm:block">
                  <Tabla alturaMaxima="40vh">
                    <TablaEncabezado>
                      <Th>Persona</Th>
                      <Th>Sede</Th>
                      <Th>Estado</Th>
                      <Th>Fecha</Th>
                      <Th>{""}</Th>
                    </TablaEncabezado>
                    <tbody>
                      {bonoFiltrado.map((f) => (
                        <Fila key={f.persona_id}>
                          <td className="px-4 py-2">{f.persona}</td>
                          <td className="px-4 py-2 text-xs text-taupe">{f.sede}</td>
                          <td className="px-4 py-2">
                            <InsigniaBono f={f} />
                          </td>
                          <td className="px-4 py-2 text-taupe">
                            {BONO_FIRMADO.has(f.bono_estado) && f.bono_firmada_el ? fechaLarga(f.bono_firmada_el) : "—"}
                          </td>
                          <td className="px-4 py-2"><FilaAccionesBono f={f} /></td>
                        </Fila>
                      ))}
                    </tbody>
                  </Tabla>
                </div>
              )}

              {bonoFiltrado.length > 0 && (
                <div className="space-y-2 sm:hidden">
                  {bonoFiltrado.map((f) => (
                    <div key={f.persona_id} className="rounded-control border border-sand bg-papel p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-medium text-tinta">{f.persona}</div>
                          <div className="text-xs text-taupe">{f.sede}</div>
                        </div>
                        <InsigniaBono f={f} />
                      </div>
                      <div className="mt-2 flex justify-end">
                        <FilaAccionesBono f={f} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── + Generar documento ──────────────────────────────────────────
              El flujo real es de dos pasos (documento, persona) y no de
              cuatro: el modal es una sola pantalla, no un wizard. Sale de la
              bandeja para no competir con los pendientes — generar uno nuevo
              es una tarea aparte y deliberada. */}
          <Modal abierto={generarAbierto} onCerrar={() => setGenerarAbierto(false)} titulo="Generar documento" ancho="lg">
            {/* Una columna: el buscador de persona lleva fichas de sede y no cabe en media. */}
            <div className="grid gap-3">
              <CampoSelect
                etiqueta="Documento"
                value={tipo}
                onChange={(e) => setTipo(e.target.value as TipoDoc)}
              >
                {DOCS.map((d) => <option key={d.id} value={d.id}>{d.titulo}</option>)}
              </CampoSelect>

              {doc.necesitaPersona && (
                <>
                  {/* Solo en_planilla: "ruta" y "bono" son papeles que declaran una
                      asignación por asistencia y una política de movilidad — que
                      un locador los firme es, en palabras del propio comentario
                      de esta pantalla, un indicio de subordinación en un vínculo
                      que por definición no la tiene, y esa es la prueba que se
                      usa para desnaturalizar un contrato civil. El tablero de
                      arriba ya excluye a quien no está en planilla; este
                      desplegable se había quedado sin ese mismo filtro.

                      CAMBIO 0424: para "ruta" también entra quien es practicante —
                      mismo criterio que ya usan el tablero y `fn_documento_registrar`
                      (`fn_persona_le_corresponde_movilidad`).
                      CAMBIO 0519: y para "bono" también — decidido por Felipe el
                      2026-10-13, con el texto propio de practicantes (`TextoBono`).
                      Sigue la regla de `fn_persona_le_corresponde_bono`. */}
                  <BuscadorPersona
                    opciones={personas
                      .filter((p) => p.en_planilla || ((tipo === "ruta" || tipo === "bono") && p.tipo_vinculo === "practicante"))
                      .map((p) => ({ id: p.id, nombre: `${p.apellidos}, ${p.nombres}`, sede: sedePorId.get(p.sede_base_id) ?? null }))}
                    value={personaId}
                    onChange={setPersonaId}
                  />
                </>
              )}
            </div>

            {/* Quién firma el cargo. Se muestra solo en la política, que es el
                documento que recibe todo el equipo a la vez.

                POR QUÉ SIGUE HABIENDO LISTA. El 2026-08-02 se decidió no filtrar
                automáticamente porque los dos casos a excluir —un locador, y
                alguien que se va a fin de mes— no se podían deducir del sistema.
                Hoy sí se pueden: `en_planilla` (0085) cubre al locador y
                `fecha_fin_contrato` (0144) cubre a quien se va. Así que el sistema
                ya PROPONE bien y vienen desmarcados. La lista se queda porque la
                decisión final sigue siendo humana y porque un desmarcado que no se
                puede volver a marcar es una decisión escondida, no una ayuda. */}
            {!doc.necesitaPersona && personas.length > 0 && (
              <details className="mt-3 rounded-control border border-sand p-3">
                <summary className="cursor-pointer text-sm">
                  Quiénes reciben el documento —{" "}
                  <strong>{reciben.length} de {personas.length}</strong>
                </summary>
                <p className="mt-2 text-xs text-taupe">
                  Vienen desmarcados quien firma —no declara haber recibido lo que emite—,
                  quien no está en planilla —un locador no cobra movilidad ni bono de
                  cumpleaños; a un practicante, que sí, hay que marcarlo a mano— y quien
                  termina contrato este mes. A quien termina más adelante SÍ se le
                  entrega: hasta ese día cobra movilidad, así que hasta ese día necesita el
                  papel. Revisa la lista igual: la decisión final es tuya.
                </p>
                <div className="mt-3 grid gap-1 sm:grid-cols-2">
                  {personas.map((p) => (
                    <label key={p.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={!excluidos.has(p.id)}
                        onChange={() =>
                          setExcluidos((prev) => {
                            const s = new Set(prev);
                            if (s.has(p.id)) s.delete(p.id);
                            else s.add(p.id);
                            return s;
                          })
                        }
                        className="size-4 accent-tinta"
                      />
                      <span>
                        {p.apellidos}, {p.nombres}
                        {ETIQUETA_VINCULO[p.tipo_vinculo] && (
                          <em className="ml-1 not-italic text-taupe">
                            — {ETIQUETA_VINCULO[p.tipo_vinculo]}
                          </em>
                        )}
                        {finContrato.has(p.id) && (
                          <em className="ml-1 not-italic text-taupe">
                            — su contrato termina el{" "}
                            {finContrato.get(p.id)!.split("-").reverse().join("/")}
                          </em>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              </details>
            )}

            <p className="mt-3 rounded-control bg-sand/40 px-4 py-3 text-sm text-taupe">{doc.para}</p>

            {/* QUÉ VA A SALIR EN LA LÍNEA DE FIRMA, antes de gastar papel.
                Sin este aviso el estampado falla en silencio: quien imprime ve la
                raya en blanco y no tiene forma de saber si es porque el firmante
                no guardó su firma, porque su rol no la estampa, o porque la
                pantalla está rota. Las tres se ven idénticas en el papel. */}
            {!cargando && (
              <p className="mt-3 text-xs text-taupe">
                {firmaEstampada
                  ? `La firma guardada de ${firmanteNombre} saldrá impresa en la línea de ${firmanteCargo}.`
                  : firmaEmpresaGlobal
                    ? "Tu rol no estampa la firma de la empresa: el documento sale con la raya en blanco."
                    : `${firmanteNombre} todavía no tiene su firma guardada en «Mi firma»: el documento sale con la línea en blanco para firmar a mano.`}
              </p>
            )}

            <div className="mt-4 flex items-center gap-3">
              <Boton
                variante="primario"
                disabled={doc.necesitaPersona && !persona}
                onClick={() => {
                  setGenerarAbierto(false);
                  setTimeout(() => previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
                }}
              >
                Revisar y continuar
              </Boton>
              <Boton variante="enlace" onClick={() => setGenerarAbierto(false)}>Cancelar</Boton>
            </div>
          </Modal>

          {/* ── Vista previa del documento elegido ───────────────────────────
              Se queda siempre visible (no solo dentro del modal) porque es el
              mismo nodo del DOM que `window.print()` va a imprimir — moverlo
              adentro y afuera del modal según esté abierto arriesgaría
              imprimir a medio render. */}
          {(doc.necesitaPersona ? Boolean(persona) : true) && (
            <div ref={previewRef} className="mb-4 rounded-control border border-sand bg-papel p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm">
                  <span className="text-taupe">Vista previa · </span>
                  <span className="font-medium text-tinta">{doc.titulo}</span>
                  {persona && <span className="text-taupe"> — {nombre}</span>}
                </div>
                <Boton variante="primario" onClick={() => window.print()} disabled={doc.necesitaPersona && !persona}>
                  Imprimir / Guardar como PDF
                </Boton>
              </div>
              <p className="text-xs text-taupe">
                Al imprimir, desmarca «Encabezados y pies de página».
              </p>
            </div>
          )}
        </div>

        {/* ── El documento ──
            Una hoja, o el lote entero. En modo lote cada hoja arranca en su
            propia página: sin eso, la declaración de la segunda persona
            empezaría a media hoja de la primera y ninguna de las dos serviría
            para firmar. */}
        {/* Con el visor del bono abierto, esta hoja no se monta: tapada por el
            visor en pantalla no se nota, pero al imprimir saldría la hoja del
            generador en vez de —o junto a— la constancia que se está viendo. */}
        {!verBono && !verPolitica && (lote
          ? lote.map((quien) => (
              <div key={quien.id} className="hoja-suelta">{hoja(quien)}</div>
            ))
          : (!doc.necesitaPersona || persona) && hoja(persona))}

        {/* «Ver» de un cargo de cumpleaños firmado desde el sistema. Vive FUERA
            del bloque de controles de arriba a propósito: ese bloque es
            `print:hidden`, y un `display: none` en un ancestro apaga a todos sus
            hijos sin importar lo que diga el hijo — igual que el visor de
            contratos, que es hijo directo de <main> por esto mismo. */}
        {verBono && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4 print:static print:block print:bg-transparent print:p-0"
            onClick={() => setVerBono(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Constancia del bono de cumpleaños de ${verBono.persona}`}
              className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-flotante border border-sand bg-crema print:bg-transparent print:max-h-none print:w-auto print:max-w-none print:overflow-visible print:rounded-none print:border-0"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 border-b border-sand bg-sand/30 px-4 py-2 print:hidden">
                <Boton variante="primario" onClick={() => window.print()}>
                  Imprimir / Guardar como PDF
                </Boton>
                <Boton variante="enlace" onClick={() => setVerBono(null)}>Cerrar</Boton>
              </div>
              <div className="overflow-y-auto p-5 print:overflow-visible print:p-0">
                <PapelBono
                  practicante={verBono.practicante}
                  monto={verBono.monto}
                  fecha={verBono.fecha}
                  nombreOficial={verBono.persona}
                  documento={verBono.documento}
                  firmaPersona={verBono.firma}
                  firmaEmpresa={verBono.firmaEmpresa}
                  firmanteNombre={verBono.firmanteNombre ?? firmanteNombre}
                  firmanteCargo={verBono.firmanteCargo ?? firmanteCargo}
                />
              </div>
            </div>
          </div>
        )}

        {/* «Ver» de una política firmada desde el sistema (0531). Se pinta el
            documento CONGELADO al firmar, no se vuelve a armar: con las tarifas
            o el texto de hoy diría algo que no se firmó. Mismo lugar y misma
            forma que el visor del bono, por la misma razón de impresión. */}
        {verPolitica && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4 print:static print:block print:bg-transparent print:p-0"
            onClick={() => setVerPolitica(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Política de movilidad firmada"
              className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-flotante border border-sand bg-crema print:bg-transparent print:max-h-none print:w-auto print:max-w-none print:overflow-visible print:rounded-none print:border-0"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 border-b border-sand bg-sand/30 px-4 py-2 print:hidden">
                <Boton variante="primario" onClick={() => window.print()}>
                  Imprimir / Guardar como PDF
                </Boton>
                <Boton variante="enlace" onClick={() => setVerPolitica(null)}>Cerrar</Boton>
                {verPolitica.fecha && (
                  <span className="ml-auto text-xs text-taupe">Firmada con fecha {fechaLarga(verPolitica.fecha)}</span>
                )}
              </div>
              {/* El HTML lo armó esta misma pantalla con React al firmar, y la
                  0531 rechaza en la base cualquier <script> o atributo on…=:
                  mismo criterio que el visor de contratos. */}
              <div
                className="overflow-y-auto p-5 print:overflow-visible print:p-0"
                dangerouslySetInnerHTML={{ __html: verPolitica.html }}
              />
            </div>
          </div>
        )}
      </main>
    </>
  );
}
