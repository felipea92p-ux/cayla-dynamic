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
import { Boton } from "@/components/ui/boton";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { CampoSelect } from "@/components/ui/campo";
import { Filtro } from "@/components/ui/filtro";
import { TIPOS, type TipoCambio } from "@/lib/historial-horario";
import { ListaHistorial, useHistorialHorario } from "@/components/historial-horario/historial-horario";

interface Persona { id: string; nombres: string; apellidos: string; sede_base_id: string | null }

const PERIODOS = [
  { dias: 30, label: "Últimos 30 días", frase: "en los últimos 30 días" },
  { dias: 90, label: "Últimos 3 meses", frase: "en los últimos 3 meses" },
  { dias: 365, label: "Último año", frase: "en el último año" },
];

/** El valor del selector cuando no se eligió una sede. */
const TODAS = "";

export default function CambiosDeHorario() {
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const yo = usePersonaActual();
  const [sedes, setSedes] = useState<{ id: string; nombre: string }[]>([]);
  const [sedeId, setSedeId] = useState<string | null>(null);
  const [equipo, setEquipo] = useState<{ sede: string; personas: Persona[] } | null>(null);
  const [deOtroLado, setDeOtroLado] = useState<Map<string, string>>(new Map());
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

  // Quien ve todas las sedes empieza en todas. Hasta el 2026-12-29 empezaba en la suya, y desde Central, donde nadie cambia
  // horarios, el Historial salía vacío el mismo día en que Tienda TRU tenía 257 cambios.
  const veTodas = puedeVerTodasLasSedes(yo?.rol);
  const sedeElegida = sedeId ?? (yo ? (veTodas ? TODAS : yo.sedeBaseId) : null);
  const desdeIso = rangoDelDiaLima(sumarDias(hoyLima(), -dias)).inicio;

  useEffect(() => {
    if (!veTodas) return;
    let vivo = true;
    void supabase.from("sedes").select("id, nombre").eq("activa", true).order("nombre")
      .then(({ data }) => { if (vivo) setSedes((data as { id: string; nombre: string }[]) ?? []); });
    return () => { vivo = false; };
  }, [supabase, veTodas]);

  useEffect(() => {
    if (sedeElegida === null) return;
    let vivo = true;
    let q = supabase.from("personas").select("id, nombres, apellidos, sede_base_id").eq("cuenta_de_servicio", false);
    if (sedeElegida !== TODAS) q = q.eq("sede_base_id", sedeElegida);
    void q.order("nombres").then(({ data }) => { if (vivo) setEquipo({ sede: sedeElegida, personas: (data as Persona[]) ?? [] }); });
    return () => { vivo = false; };
  }, [supabase, sedeElegida]);

  // Al cambiar de sede, el equipo de la anterior deja de valer hasta que llegue el nuevo.
  const personas = equipo && equipo.sede === sedeElegida ? equipo.personas : null;
  const enTodas = sedeElegida === TODAS;
  const ids = personaId !== "todas" ? [personaId] : enTodas ? "todas" as const : personas ? personas.map((p) => p.id) : null;
  const historial = useHistorialHorario(supabase, ids, desdeIso, "ella", tipo);

  const delEquipo = useMemo(() => new Map((personas ?? []).map((p) => [p.id, p])), [personas]);

  // Los nombres de quien hizo cada cambio: suele ser alguien de otra sede (DO).
  // Se piden aparte; si la RLS no deja leer a esa persona, se dice su papel.
  useEffect(() => {
    if (!personas) return;
    const faltan = [...new Set(historial.entradas.map((e) => e.quien).filter((q): q is string => !!q && !delEquipo.has(q)))];
    if (faltan.length === 0) return;
    let vivo = true;
    void supabase.from("personas").select("id, nombres, apellidos").in("id", faltan).then(({ data }) => {
      if (vivo) setDeOtroLado(new Map((data ?? []).map((p) => [p.id, `${p.nombres} ${p.apellidos}`])));
    });
    return () => { vivo = false; };
  }, [supabase, personas, delEquipo, historial.entradas]);

  if (!yo) return <Cargando />;
  if (!puedeVerDisponibilidadEquipo(yo.rol)) {
    return <BannerAviso variante="informativo">Esta pantalla es de la líder de equipo y de Desarrollo Organizacional.</BannerAviso>;
  }

  const nombreDe = (id: string) => {
    const p = delEquipo.get(id);
    return p ? `${p.nombres} ${p.apellidos}` : deOtroLado.get(id) ?? "Desarrollo Organizacional";
  };
  const nombreDeSede = (id: string | null | undefined) => sedes.find((s) => s.id === id)?.nombre ?? null;
  const opciones = (ps: Persona[]) => ps.map((p) => <option key={p.id} value={p.id}>{p.nombres} {p.apellidos}</option>);
  const enSedesCerradas = (personas ?? []).filter((p) => !nombreDeSede(p.sede_base_id));

  // El vacío dice de quién, de dónde y de cuándo habla: «No hubo cambios en este período», a secas, se leía como que no se registraban.
  const que = tipo === "todo" ? "cambios de horario" : `cambios de «${TIPOS.find((t) => t.valor === tipo)!.label}»`;
  const deQuien = personaId !== "todas" ? `de ${nombreDe(personaId)} ` : enTodas ? "en ninguna sede " : nombreDeSede(sedeElegida) ? `en ${nombreDeSede(sedeElegida)} ` : "";
  const cuando = PERIODOS.find((p) => p.dias === dias)!.frase;

  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 p-4 sm:p-6">
        <CabeceraHorarios
          seccion="historial"
          descripcion="Todo lo que cambió en el horario de una persona o del equipo: quién, cuándo, de qué a qué."
          controles={
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              {sedes.length > 1 && (
                <div className="w-full sm:w-44">
                  <CampoSelect tamano="sm" aria-label="Sede" value={sedeElegida ?? TODAS} onChange={(e) => { setPersonaId("todas"); setSedeId(e.target.value); }}>
                    <option value={TODAS}>Todas las sedes</option>
                    {sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                  </CampoSelect>
                </div>
              )}
              <div className="min-w-0 flex-1 sm:w-44 sm:flex-none">
                <CampoSelect tamano="sm" aria-label="Persona" value={personaId} onChange={(e) => setPersonaId(e.target.value)}>
                  <option value="todas">Todo el equipo</option>
                  {enTodas && sedes.length > 0 ? (
                    <>
                      {sedes.map((s) => {
                        const suyas = (personas ?? []).filter((p) => p.sede_base_id === s.id);
                        return suyas.length > 0 && <optgroup key={s.id} label={s.nombre}>{opciones(suyas)}</optgroup>;
                      })}
                      {enSedesCerradas.length > 0 && <optgroup label="Otra sede">{opciones(enSedesCerradas)}</optgroup>}
                    </>
                  ) : opciones(personas ?? [])}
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
          historial.entradas.length === 0
            ? (
              <EstadoVacio accion={veTodas && !enTodas && personaId === "todas" && <Boton onClick={() => setSedeId(TODAS)}>Ver todas las sedes</Boton>}>
                No hubo {que} {deQuien}{cuando}.
              </EstadoVacio>
            ) : (
              <>
                {historial.faltan > 0 && (
                  <p className="mb-4 text-sm text-taupe tabular-nums">
                    Ves los {historial.entradas.length} cambios más recientes de {historial.entradas.length + historial.faltan}.
                  </p>
                )}
                <ListaHistorial
                  entradas={historial.entradas} nombreDe={nombreDe} mostrarPersona={personaId === "todas"}
                  sedeDe={enTodas ? (id) => nombreDeSede(delEquipo.get(id)?.sede_base_id) : undefined}
                />
                {historial.faltan > 0 && (
                  <div className="mt-5 flex flex-col items-center gap-2 border-t border-sand pt-5 text-sm text-taupe">
                    {historial.errorAlSumar && <BannerAviso variante="alerta" role="alert">{historial.errorAlSumar}</BannerAviso>}
                    <Boton cargando={historial.sumando} onClick={historial.verMas}>Ver más</Boton>
                    <p aria-live="polite" className="tabular-nums">
                      {historial.faltan === 1 ? "Falta 1 cambio anterior." : `Faltan ${historial.faltan} cambios anteriores.`}
                    </p>
                  </div>
                )}
              </>
            )
        )}
      </main>
    </div>
  );
}
