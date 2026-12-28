// Roles (/admin/roles): lo que trae la base, ya con forma, y cómo se dice. Sin React ni Supabase: se prueba con
// tests/roles-pantalla.test.ts. Quién puede qué está en packages/shared/src/modulos.ts.

import {
  moduloPorClave, RANGO, ROL_LABELS,
  type ClaveModulo, type CuentaConRol, type Rol, type RolAcceso,
} from "@cayla-dynamic/shared";
import type { Database } from "@cayla-dynamic/database";

type Funciones = Database["public"]["Functions"];
type FilaRol = Funciones["fn_roles_acceso_listar"]["Returns"][number];
type FilaCuenta = Funciones["fn_roles_acceso_cuentas"]["Returns"][number];
type FilaActividad = Funciones["fn_roles_acceso_actividad"]["Returns"][number];

/** El nivel en pantalla: «Integrante» no está en `ROL_LABELS` porque ahí solo van los que abren el panel. */
export function nombreDeNivel(nivel: string): string {
  return ROL_LABELS[nivel] ?? "Integrante";
}

/** Hasta dónde llega cada nivel a medida, para elegirlo. */
export const NIVEL_EN_PALABRAS: Partial<Record<Rol, { titulo: string; detalle: string }>> = {
  supervisor_sede: { titulo: "Líder de equipo", detalle: "Solo su sede. No ve sueldos ni contratos." },
  lider_do: { titulo: "Desarrollo Organizacional", detalle: "Las cuatro sedes, y puede tener módulos de pago." },
};

export function normalizarRoles(filas: readonly FilaRol[] | null): RolAcceso[] {
  return (filas ?? []).map((f) => ({
    id: f.id, nombre: f.nombre, descripcion: f.descripcion, nivel: f.nivel, esSistema: f.es_sistema, archivado: f.archivado,
    modulos: f.modulos, pantallaAlEntrar: f.pantalla_al_entrar, version: f.version,
  }));
}

export function normalizarCuentas(filas: readonly FilaCuenta[] | null): CuentaConRol[] {
  return (filas ?? []).map((f) => ({
    personaId: f.persona_id, nombre: f.nombre, sede: f.sede, nivel: f.nivel, rolId: f.rol_id, conCuenta: f.con_cuenta,
  }));
}

/** «1 persona», «13 personas». */
export function personas(n: number): string {
  return `${n} ${n === 1 ? "persona" : "personas"}`;
}
export function modulosEnPalabras(n: number): string {
  return `${n} ${n === 1 ? "módulo" : "módulos"}`;
}

export function inicialesDeNombre(nombre: string): string {
  const p = nombre.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[Math.min(p.length - 1, p.length > 3 ? 2 : 1)][0] : "")).toUpperCase();
}

/** El nombre de una copia que no choque: «Líder de equipo (copia)», «… (copia 2)». La base exige que no se repita. */
export function nombreDeCopia(nombre: string, existentes: readonly string[]): string {
  const usados = new Set(existentes.map((n) => n.trim().toLowerCase()));
  for (let i = 1; ; i++) {
    const cola = i === 1 ? " (copia)" : ` (copia ${i})`;
    const n = nombre.slice(0, 40 - cola.length).trimEnd() + cola;
    if (!usados.has(n.toLowerCase())) return n;
  }
}

/**
 * Qué le pasa a alguien que cambia de NIVEL al recibir un rol, además de los módulos. `null` si se queda en el suyo.
 * El nivel es más que el menú: quién cuenta como líder en la cobertura, quién firma y quién recibe avisos sale de ahí.
 */
export function consecuenciaDeNivel(nombre: string, antes: string, despues: string): string | null {
  if (antes === despues) return null;
  const quien = nombre.split(" ")[0];
  const cambio = `${quien} pasa de ${nombreDeNivel(antes)} a nivel ${nombreDeNivel(despues)}.`;
  if (RANGO[despues] === RANGO.integrante) return `${cambio} Deja de abrir el panel, de contar como líder en su sede y de recibir los avisos del equipo.`;
  if (RANGO[despues] === RANGO.admin) return `${cambio} Verá todo, incluidos los sueldos, y podrá cambiar los roles de cualquiera.`;
  if (RANGO[despues] > RANGO.supervisor_sede) return `${cambio} Verá las cuatro sedes, con lo que este rol tenga encendido.`;
  return `${cambio} Contará como líder de su sede en la cobertura, podrá firmar amonestaciones y recibirá los avisos de su equipo.`;
}

const nombres = (claves: unknown): string =>
  (Array.isArray(claves) ? claves : []).map((c) => moduloPorClave(String(c))?.nombre ?? String(c)).join(", ");

export interface Actividad { clave: string; cuando: string; quien: string; frase: string }

/** Una línea de la actividad, sin quién ni cuándo: «encendió Horarios y apagó Equipo en «Apoyo»». */
export function fraseDeActividad(f: Pick<FilaActividad, "accion" | "rol" | "persona" | "antes" | "despues" | "detalle">): string {
  const d = (f.detalle ?? {}) as Record<string, unknown>;
  switch (f.accion) {
    case "crear":
      return d.copia_de ? `creó «${f.rol}» como copia de «${String(d.copia_de)}»` : `creó «${f.rol}»`;
    case "modulos": {
      const partes = [
        d.prende ? `encendió ${nombres(d.prende)}` : "",
        d.apaga ? `apagó ${nombres(d.apaga)}` : "",
        d.entra_en ? (d.entra_en === "automatica" ? "dejó automática la pantalla al entrar" : `puso ${nombres([d.entra_en])} como pantalla al entrar`) : "",
      ].filter(Boolean);
      return `${partes.join(" y ")} en «${f.rol}»`;
    }
    case "renombrar":
      return d.antes === d.despues ? `cambió la descripción de «${f.rol}»` : `cambió el nombre de «${String(d.antes)}» a «${String(d.despues)}»`;
    case "archivar": return `archivó «${f.rol}»`;
    case "restaurar": return `restauró «${f.rol}»`;
    case "asignar": return `le dio a ${f.persona} el rol «${f.despues}». Tenía «${f.antes}»`;
    case "nivel": return `pasó a ${f.persona} de ${nombreDeNivel(f.antes)} a ${nombreDeNivel(f.despues)}`;
    default: return `cambió «${f.rol ?? f.persona ?? ""}»`;
  }
}

export function normalizarActividad(filas: readonly FilaActividad[] | null): Actividad[] {
  return (filas ?? []).map((f) => ({ clave: f.clave, cuando: f.hecho_at, quien: f.quien, frase: fraseDeActividad(f) }));
}

/** La pantalla al entrar elegida, si sigue encendida. Apagar ese módulo la devuelve sola a «automática», como en la base. */
export function pantallaVigente(elegida: string | null, modulos: readonly string[]): ClaveModulo | null {
  return elegida && modulos.includes(elegida) ? (elegida as ClaveModulo) : null;
}

/** «Alguien más cambió este rol»: la base lo marca con este `hint` (0649). */
export function esVersionCambiada(error: { hint?: string | null } | null): boolean {
  return error?.hint === "version_cambiada";
}
