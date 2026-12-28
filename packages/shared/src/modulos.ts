import { ROLES, type Rol } from "./enums";
import { puedeActuarSobre, RANGO } from "./escalafon";

// ============================================================================
// modulos.ts — qué se enciende y se apaga en cada rol del panel
// ============================================================================
// PROMETE: el catálogo de módulos del panel, cómo se dice cada uno, y las reglas
//          de «Roles» que la pantalla necesita para no ofrecer lo que la base va
//          a rechazar.
// ASUME:   que un módulo es UNA ENTRADA DEL MENÚ (nav-items.ts). Un botón de
//          adentro no es otro módulo: quien ve el módulo hace lo que hay en él,
//          dentro de lo que su nivel ya le permitía.
// NO HACE: seguridad. La base decide: `modulos_panel` y `roles_acceso_apagados`
//          (0649), y `fn_rol_actual` cierra lo apagado (0650). Esto decide qué se
//          DIBUJA, igual que permisos.ts.
//
// NIVEL E INTERRUPTORES. El nivel es el rol de siempre (`personas.rol`) y es el
// techo; los interruptores solo recortan. Por eso cada módulo dice desde qué
// nivel existe, y uno que no llega se muestra con candado, no apagado: apagado
// diría «enciéndelo», y no se puede.
//
// SI AGREGAS UN MÓDULO: su fila aquí, su `insert` en `modulos_panel` y sus
// recursos en `modulos_panel_recursos` (misma migración), y `modulo` en su
// entrada del menú. `tests/modulos.test.ts` compara las cuatro listas.
// ============================================================================

export type GrupoModulo =
  | "General" | "Asistencia" | "Personas" | "Pago" | "Publicaciones" | "Reportes" | "Empresa" | "Configuración";

interface DefModulo {
  clave: string;
  grupo: GrupoModulo;
  nombre: string;
  /** Qué puede hacer quien lo tiene, en una línea y sin nombres de pantallas. */
  incluye: string;
  /** Desde qué nivel existe: el que ya pedían sus funciones en la base. */
  nivelMinimo: Rol;
  /** No se apaga, y por qué. Se lee en pantalla. */
  fijo?: string;
}

export const MODULOS = [
  { clave: "dashboard", grupo: "General", nombre: "Dashboard", nivelMinimo: "supervisor_sede",
    incluye: "Quién está en piso ahora, cómo va el día y los indicadores de la sede" },
  { clave: "bandeja", grupo: "General", nombre: "Bandeja", nivelMinimo: "supervisor_sede",
    incluye: "Todo lo que espera una respuesta. Muestra solo lo de los módulos que este rol ve" },

  { clave: "incidencias", grupo: "Asistencia", nombre: "Incidencias", nivelMinimo: "supervisor_sede",
    incluye: "Faltas, tardanzas y días incompletos: revisarlos, justificarlos y atender revisiones pedidas" },
  { clave: "correcciones", grupo: "Asistencia", nombre: "Correcciones", nivelMinimo: "supervisor_sede",
    incluye: "Agregar, corregir o anular marcas, y levantar una tardanza, siempre con su motivo" },
  { clave: "horarios", grupo: "Asistencia", nombre: "Horarios", nivelMinimo: "supervisor_sede",
    incluye: "Armar y publicar la semana, el horario base, la disponibilidad y los cambios de turno" },
  { clave: "desempeno", grupo: "Asistencia", nombre: "Desempeño", nivelMinimo: "supervisor_sede",
    incluye: "Horas, puntualidad y asistencia de cada integrante, una al lado de la otra" },
  { clave: "ausencias", grupo: "Asistencia", nombre: "Ausencias", nivelMinimo: "supervisor_sede",
    incluye: "Vacaciones, descansos médicos y permisos: registrarlos y responder lo que se pide" },

  { clave: "equipo", grupo: "Personas", nombre: "Equipo", nivelMinimo: "supervisor_sede",
    incluye: "La lista del equipo y la ficha de cada quien; con nivel de Desarrollo Organizacional, también altas y salidas" },
  { clave: "organigrama", grupo: "Personas", nombre: "Organigrama", nivelMinimo: "supervisor_sede",
    incluye: "Quién reporta a quién" },
  { clave: "datos_personales", grupo: "Personas", nombre: "Datos personales", nivelMinimo: "supervisor_sede",
    incluye: "Completar datos de contacto y responder los cambios que propone cada integrante" },
  { clave: "contratos", grupo: "Personas", nombre: "Contratos", nivelMinimo: "lider_do",
    incluye: "Generar, renovar y archivar contratos. Muestra documento, dirección y sueldo" },
  { clave: "documentacion", grupo: "Personas", nombre: "Documentación", nivelMinimo: "lider_do",
    incluye: "Pactos firmados, rutas de movilidad y bonos de cumpleaños" },
  { clave: "seguros", grupo: "Personas", nombre: "Seguros", nivelMinimo: "lider_do",
    incluye: "En qué seguro está cada quien, sus pólizas y la lista de asegurados" },
  { clave: "objetivos", grupo: "Personas", nombre: "Objetivos", nivelMinimo: "supervisor_sede",
    incluye: "Poner y calificar los objetivos del mes" },
  { clave: "casos", grupo: "Personas", nombre: "Casos", nivelMinimo: "supervisor_sede",
    incluye: "Los reportes confidenciales que le toca atender",
    fijo: "Quién lee cada reporte lo decide su procedimiento" },
  { clave: "disciplina", grupo: "Personas", nombre: "Disciplina", nivelMinimo: "supervisor_sede",
    incluye: "Registrar faltas, comunicar cargos y entregar documentos" },

  { clave: "planilla", grupo: "Pago", nombre: "Planilla", nivelMinimo: "lider_do",
    incluye: "Calcular, revisar y cerrar el pago del periodo. Muestra todos los sueldos" },
  { clave: "boletas", grupo: "Pago", nombre: "Boletas", nivelMinimo: "lider_do",
    incluye: "Subir y entregar las boletas del contador" },
  { clave: "provisiones", grupo: "Pago", nombre: "Provisiones", nivelMinimo: "lider_do",
    incluye: "Lo que se va juntando de gratificación, CTS y vacaciones" },
  { clave: "costos", grupo: "Pago", nombre: "Costos", nivelMinimo: "lider_do",
    incluye: "Cuánto cuesta el equipo por sede y por periodo" },
  { clave: "liquidaciones", grupo: "Pago", nombre: "Liquidaciones", nivelMinimo: "lider_do",
    incluye: "Calcular y pagar la liquidación de quien se va, con sus constancias" },
  { clave: "educacion", grupo: "Pago", nombre: "Educación", nivelMinimo: "lider_do",
    incluye: "Los apoyos de estudio: aprobarlos, revisar constancias y registrar pagos" },
  { clave: "feriados", grupo: "Pago", nombre: "Feriados", nivelMinimo: "lider_do",
    incluye: "Feriados trabajados y sus días de descanso compensatorio" },

  { clave: "politica_salarial", grupo: "Publicaciones", nombre: "Política salarial", nivelMinimo: "integrante",
    incluye: "Leer la política vigente y dejar constancia",
    fijo: "La ley obliga a informarla a todo el equipo" },
  { clave: "normas", grupo: "Publicaciones", nombre: "Normas", nivelMinimo: "integrante",
    incluye: "Leer el reglamento y las normas, y dejar constancia",
    fijo: "Hay que poder probar que todo el equipo las recibió" },
  { clave: "anuncios", grupo: "Publicaciones", nombre: "Anuncios", nivelMinimo: "integrante",
    incluye: "Leer lo que publica Desarrollo Organizacional",
    fijo: "Es para todo el equipo" },

  { clave: "hoja_sede", grupo: "Reportes", nombre: "Hoja de sede", nivelMinimo: "supervisor_sede",
    incluye: "El resumen imprimible de la semana de una sede" },
  { clave: "exportar", grupo: "Reportes", nombre: "Exportar CSV", nivelMinimo: "supervisor_sede",
    incluye: "Descargar jornadas, marcas y correcciones en un archivo" },

  { clave: "archivo", grupo: "Empresa", nombre: "Archivo", nivelMinimo: "lider_do",
    incluye: "Los papeles de CAYLA ante una autoridad: licencias, inscripciones y constancias" },

  { clave: "areas", grupo: "Configuración", nombre: "Áreas", nivelMinimo: "lider_do",
    incluye: "Crear y cambiar las áreas del equipo" },
  { clave: "sedes", grupo: "Configuración", nombre: "Sedes", nivelMinimo: "lider_do",
    incluye: "Abrir, cambiar o apagar una sede" },
  { clave: "cuentas", grupo: "Configuración", nombre: "Cuentas", nivelMinimo: "lider_do",
    incluye: "Invitar al equipo, reenviar accesos y resetear contraseñas" },
  { clave: "roles", grupo: "Configuración", nombre: "Roles", nivelMinimo: "lider_do",
    incluye: "Decidir qué ve cada rol y dárselo a alguien, siempre por debajo de su propio nivel" },
  { clave: "apariencia", grupo: "Configuración", nombre: "Apariencia", nivelMinimo: "lider_do",
    incluye: "El tema claro u oscuro que siguen los terminales" },
  { clave: "parametros", grupo: "Configuración", nombre: "Parámetros", nivelMinimo: "lider_do",
    incluye: "Los números con los que trabaja el sistema, con su historial" },
] as const satisfies readonly DefModulo[];

export type ClaveModulo = (typeof MODULOS)[number]["clave"];
export type Modulo = DefModulo & { clave: ClaveModulo };

const POR_CLAVE = new Map<string, Modulo>(MODULOS.map((m) => [m.clave, m as Modulo]));

export function moduloPorClave(clave: string | null | undefined): Modulo | null {
  return POR_CLAVE.get(clave ?? "") ?? null;
}

/** Los módulos agrupados como en el menú, en su orden. */
export function modulosPorGrupo(): { grupo: GrupoModulo; modulos: Modulo[] }[] {
  const grupos: { grupo: GrupoModulo; modulos: Modulo[] }[] = [];
  for (const m of MODULOS) {
    const g = grupos.find((x) => x.grupo === m.grupo);
    if (g) g.modulos.push(m);
    else grupos.push({ grupo: m.grupo, modulos: [m] });
  }
  return grupos;
}

/** ¿Este módulo existe para este nivel? */
export function alcanzaElNivel(nivel: string | null | undefined, clave: ClaveModulo): boolean {
  const m = moduloPorClave(clave);
  return m !== null && (RANGO[nivel ?? ""] ?? -1) >= RANGO[m.nivelMinimo];
}

/**
 * Los módulos encendidos de quien mira. `null` = no se sabe: la base todavía no
 * tiene la 0649 o no contestó.
 */
export type ModulosEncendidos = readonly string[] | null | undefined;

/**
 * ¿Quien mira tiene este módulo?
 *
 * Sin respuesta de la base vale el nivel, que es como era antes de los roles a
 * medida: esconderle el menú entero a una líder porque se cortó el wifi un
 * segundo sería peor, y lo apagado sigue cerrado en la base igual.
 */
export function veModulo(encendidos: ModulosEncendidos, nivel: string | null | undefined, clave: ClaveModulo): boolean {
  if (!alcanzaElNivel(nivel, clave)) return false;
  return !encendidos || encendidos.includes(clave);
}

// ── Las reglas de «Roles» ────────────────────────────────────────────────────

/** Un rol como lo devuelve `fn_roles_acceso_listar`. */
export interface RolAcceso {
  id: string;
  nombre: string;
  descripcion: string | null;
  nivel: Rol;
  esSistema: boolean;
  archivado: boolean;
  modulos: readonly string[];
  pantallaAlEntrar: string | null;
  version: number;
}

/** Quién está mirando la pantalla. */
export interface QuienAdministraRoles {
  id: string;
  nivel: string;
  modulos: ModulosEncendidos;
}

/** Los niveles que un rol a medida puede tener, de menor a mayor. De integrante no hay nada que apagar; Dirección no se recorta. */
export const NIVELES_A_MEDIDA: readonly Rol[] = ROLES.filter((r) => RANGO[r] > RANGO.integrante && RANGO[r] < RANGO.admin);

/** ¿Este nivel lo ve todo, siempre? */
export function esNivelSinRecorte(nivel: string): boolean {
  return RANGO[nivel] === RANGO.admin;
}

/** ¿Este nivel abre algún módulo que se pueda apagar? */
export function esNivelRecortable(nivel: string): boolean {
  return (NIVELES_A_MEDIDA as readonly string[]).includes(nivel);
}

/** ¿En qué niveles puede crear un rol quien mira? Espeja `fn_rol_acceso_crear`. */
export function nivelesQuePuedeCrear(yo: Pick<QuienAdministraRoles, "nivel">): readonly Rol[] {
  return NIVELES_A_MEDIDA.filter((n) => puedeActuarSobre(yo.nivel, n));
}

/** Por qué quien mira no puede cambiar este rol, o `null` si puede. Espeja `fn_rol_acceso_exigir_tocar`. */
export function motivoParaNoTocar(rol: Pick<RolAcceso, "nivel" | "archivado">, yo: Pick<QuienAdministraRoles, "nivel">): string | null {
  if (esNivelSinRecorte(rol.nivel)) return "Ve todo, también cada módulo nuevo. No se recorta: es quien puede devolver lo que se quite";
  if (!esNivelRecortable(rol.nivel)) return "No abre módulos del panel: solo «Lo mío» y las publicaciones";
  if (!puedeActuarSobre(yo.nivel, rol.nivel)) return "Solo cambias roles por debajo del tuyo";
  if (rol.archivado) return "Está archivado. Restáuralo para cambiarlo";
  return null;
}

/** Cómo se muestra un módulo dentro de un rol: se puede mover, o lleva candado con su motivo. */
export type ControlModulo = { tipo: "interruptor" } | { tipo: "candado"; motivo: string; corto: string };

export function controlDe(rol: Pick<RolAcceso, "nivel" | "archivado">, m: Modulo, yo: QuienAdministraRoles, encendido: boolean): ControlModulo {
  if (m.fijo) return { tipo: "candado", motivo: m.fijo, corto: "Siempre" };
  if (!alcanzaElNivel(rol.nivel, m.clave)) return { tipo: "candado", motivo: "Es de nivel Desarrollo Organizacional: un rol de líder de equipo no llega", corto: "Solo DO" };
  const motivo = motivoParaNoTocar(rol, yo);
  if (motivo) return { tipo: "candado", motivo, corto: "" };
  // «Solo das lo que tienes». Apagar, siempre se puede.
  if (!encendido && !veModulo(yo.modulos, yo.nivel, m.clave)) return { tipo: "candado", motivo: "Solo puedes dar lo que tú ves", corto: "No lo tienes" };
  return { tipo: "interruptor" };
}

/** Los módulos que este rol podría tener: los de su nivel que no son fijos. */
export function modulosQueSeMueven(nivel: string): Modulo[] {
  return MODULOS.filter((m) => !("fijo" in m && m.fijo) && alcanzaElNivel(nivel, m.clave));
}

/** Qué se enciende y qué se apaga al guardar, en el orden del menú. */
export function cambiosDeModulos(antes: readonly string[], despues: readonly string[]): { prende: ClaveModulo[]; apaga: ClaveModulo[] } {
  const claves = MODULOS.map((m) => m.clave);
  return {
    prende: claves.filter((c) => despues.includes(c) && !antes.includes(c)),
    apaga: claves.filter((c) => antes.includes(c) && !despues.includes(c)),
  };
}

/** Una persona como la devuelve `fn_roles_acceso_cuentas`. */
export interface CuentaConRol {
  personaId: string;
  nombre: string;
  sede: string | null;
  nivel: Rol;
  rolId: string;
  conCuenta: boolean;
}

/** Por qué no se le puede dar este rol a esta persona, o `null`. Espeja `fn_rol_acceso_asignar`. */
export function motivoParaNoAsignar(rol: Pick<RolAcceso, "id" | "nivel" | "archivado" | "modulos">, cuenta: CuentaConRol, yo: QuienAdministraRoles): string | null {
  if (rol.archivado) return "Ese rol está archivado";
  if (cuenta.rolId === rol.id) return "Ya lo tiene";
  if (cuenta.personaId === yo.id) return "Nadie se cambia su propio rol";
  if (!puedeActuarSobre(yo.nivel, cuenta.nivel)) return "Está en tu nivel o por encima";
  if (!puedeActuarSobre(yo.nivel, rol.nivel)) return "Ese rol es de tu nivel o superior";
  const faltan = esNivelSinRecorte(yo.nivel) ? [] : rol.modulos.filter((c) => !veModulo(yo.modulos, yo.nivel, c as ClaveModulo));
  if (faltan.length > 0) return "Ese rol ve más que tú";
  return null;
}

/** ¿Quien mira puede dar este rol a alguien? */
export function puedeDarRol(rol: Pick<RolAcceso, "nivel" | "archivado" | "modulos">, yo: QuienAdministraRoles): boolean {
  if (rol.archivado || !puedeActuarSobre(yo.nivel, rol.nivel)) return false;
  return esNivelSinRecorte(yo.nivel) || rol.modulos.every((c) => veModulo(yo.modulos, yo.nivel, c as ClaveModulo));
}
