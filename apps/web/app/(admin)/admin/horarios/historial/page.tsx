"use client";

// «Historial», de Horarios (hasta el 2026-12-26, «Cambios de horario») — la línea de tiempo de todo lo que movió el horario de
// una persona o de todo el equipo: horario base, turno de un día, piso o
// almacén, jornada y disponibilidad (lib/historial-horario.ts).
//
// QUÉ ASUME · la RLS de `correcciones_auditoria` (la líder, su sede; DO, todo) y
//             la de `disponibilidades` (0584). La pantalla no filtra permisos:
//             pregunta, y la base devuelve lo que a cada quien le toca ver.
// SOLO LEE  · no cambia nada. Se cambia en las otras tres secciones.

import { useEffect, useMemo, useState } from "react";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { hoyLima, puedeVerDisponibilidadEquipo, puedeVerTodasLasSedes, rangoDelDiaLima, sumarDias } from "@cayla-dynamic/shared";
import { usePersonaActual } from "@/lib/admin/use-rol";
import { Cargando } from "@/components/cargando";
import { CabeceraHorarios } from "@/components/horarios/cabecera-horarios";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { CampoSelect } from "@/components/ui/campo";
import { Filtro } from "@/components/ui/filtro";
import { TIPOS, type TipoCambio } from "@/lib/historial-horario";
import { ListaHistorial, useHistorialHorario } from "@/components/historial-horario/historial-horario";

interface Persona { id: string; nombres: string; apellidos: string }

const PERIODOS = [
  { dias: 30, label: "Últimos 30 días" },
  { dias: 90, label: "Últimos 3 meses" },
  { dias: 365, label: "Último año" },
];

export default function CambiosDeHorario() {
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const yo = usePersonaActual();
  const [sedes, setSedes] = useState<{ id: string; nombre: string }[]>([]);
  const [sedeId, setSedeId] = useState<string | null>(null);
  const [personas, setPersonas] = useState<Persona[] | null>(null);
  const [nombres, setNombres] = useState<Map<string, string>>(new Map());
  const [personaId, setPersonaId] = useState<string>("todas");
  const [tipo, setTipo] = useState<TipoCambio | "todo">("todo");
  const [dias, setDias] = useState(30);

  // Se llega con ?persona= desde su semana: se abre en ella y en su sede.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("persona");
    if (!id) return;
    let vivo = true;
    void supabase.from("personas").select("id, sede_base_id").eq("id", id).maybeSingle().then(({ data }) => {
      if (!vivo || !data) return;
      setSedeId(data.sede_base_id);
      setPersonaId(data.id);
    });
    return () => { vivo = false; };
  }, [supabase]);

  const sedeElegida = sedeId ?? yo?.sedeBaseId ?? null;
  const desdeIso = rangoDelDiaLima(sumarDias(hoyLima(), -dias)).inicio;

  useEffect(() => {
    if (!yo || !puedeVerTodasLasSedes(yo.rol)) return;
    let vivo = true;
    void supabase.from("sedes").select("id, nombre").eq("activa", true).order("nombre")
      .then(({ data }) => { if (vivo) setSedes((data as { id: string; nombre: string }[]) ?? []); });
    return () => { vivo = false; };
  }, [supabase, yo]);

  useEffect(() => {
    if (!sedeElegida) return;
    let vivo = true;
    void supabase.from("personas").select("id, nombres, apellidos")
      .eq("sede_base_id", sedeElegida).eq("cuenta_de_servicio", false).order("nombres")
      .then(({ data }) => {
        if (!vivo) return;
        const ps = (data as Persona[]) ?? [];
        setPersonas(ps);
      });
    return () => { vivo = false; };
  }, [supabase, sedeElegida]);

  const ids = personas ? (personaId === "todas" ? personas.map((p) => p.id) : [personaId]) : null;
  const historial = useHistorialHorario(supabase, ids, desdeIso, "ella");

  // Los nombres de quien hizo cada cambio: suele ser alguien de otra sede (DO).
  // Se piden aparte; si la RLS no deja leer a esa persona, se dice su papel.
  useEffect(() => {
    const conocidos = new Map((personas ?? []).map((p) => [p.id, `${p.nombres} ${p.apellidos}`]));
    const faltan = [...new Set(historial.entradas.map((e) => e.quien).filter((q): q is string => !!q && !conocidos.has(q)))];
    let vivo = true;
    void (faltan.length
      ? supabase.from("personas").select("id, nombres, apellidos").in("id", faltan)
      : Promise.resolve({ data: [] as Persona[] })
    ).then(({ data }) => {
      if (!vivo) return;
      for (const p of (data as Persona[]) ?? []) conocidos.set(p.id, `${p.nombres} ${p.apellidos}`);
      setNombres(conocidos);
    });
    return () => { vivo = false; };
  }, [supabase, personas, historial.entradas]);

  if (!yo) return <Cargando />;
  if (!puedeVerDisponibilidadEquipo(yo.rol)) {
    return <BannerAviso variante="informativo">Esta pantalla es de la líder de equipo y de Desarrollo Organizacional.</BannerAviso>;
  }

  const visibles = tipo === "todo" ? historial.entradas : historial.entradas.filter((e) => e.tipo === tipo);
  const nombreDe = (id: string) => nombres.get(id) ?? "Desarrollo Organizacional";

  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 p-4 sm:p-6">
        <CabeceraHorarios
          seccion="historial"
          descripcion="Todo lo que cambió en el horario de una persona o del equipo: quién, cuándo, de qué a qué."
          controles={
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              {sedes.length > 1 && (
                <div className="w-full sm:w-40">
                  <CampoSelect tamano="sm" aria-label="Sede" value={sedeElegida ?? ""} onChange={(e) => { setPersonaId("todas"); setSedeId(e.target.value); }}>
                    {sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                  </CampoSelect>
                </div>
              )}
              <div className="min-w-0 flex-1 sm:w-44 sm:flex-none">
                <CampoSelect tamano="sm" aria-label="Persona" value={personaId} onChange={(e) => setPersonaId(e.target.value)}>
                  <option value="todas">Todo el equipo</option>
                  {(personas ?? []).map((p) => <option key={p.id} value={p.id}>{p.nombres} {p.apellidos}</option>)}
                </CampoSelect>
              </div>
              <div className="min-w-0 flex-1 sm:w-40 sm:flex-none">
                <CampoSelect tamano="sm" aria-label="Período" value={dias} onChange={(e) => setDias(Number(e.target.value))}>
                  {PERIODOS.map((p) => <option key={p.dias} value={p.dias}>{p.label}</option>)}
                </CampoSelect>
              </div>
            </div>
          }
        />

        <div role="group" aria-label="Qué cambios ver" className="mb-5 flex flex-wrap gap-2">
          <Filtro tamano="sm" activo={tipo === "todo"} onClick={() => setTipo("todo")}>Todo</Filtro>
          {TIPOS.map((t) => (
            <Filtro key={t.valor} tamano="sm" activo={tipo === t.valor} onClick={() => setTipo(t.valor)}>{t.label}</Filtro>
          ))}
        </div>

        {historial.error && <BannerAviso variante="alerta" role="alert">{historial.error}</BannerAviso>}
        {(!personas || (historial.cargando && personas.length > 0)) && !historial.error && <Cargando />}
        {personas && personas.length === 0 && <EstadoVacio>No hay personas en esta sede.</EstadoVacio>}
        {personas && personas.length > 0 && !historial.cargando && !historial.error && (
          visibles.length === 0
            ? <EstadoVacio>No hubo cambios de horario en este período.</EstadoVacio>
            : <ListaHistorial entradas={visibles} nombreDe={nombreDe} mostrarPersona={personaId === "todas"} />
        )}
      </main>
    </div>
  );
}
