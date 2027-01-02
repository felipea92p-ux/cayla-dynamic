"use client";

// ============================================================================
// SemanaBase — el horario base de una sede, con la misma tabla que Semana (ADR 0010, parte 3 de la semana editable)
// ============================================================================
// PROMETE: lo que le toca a cada persona una semana normal, sin fechas: de lunes a domingo, todas las semanas.
// ASUME:   que qué rige en cada fecha lo contesta horario-base.ts, y que la tabla solo dibuja (tabla-semana.tsx).
// NO HACE: mirar turnos puestos, feriados ni ausencias. Eso es de una semana en particular, y se ve en Semana. Por eso las columnas dicen
//          «Lun» y no «Lun 28»: es la diferencia entre las dos secciones, y tiene que verse.
// ============================================================================

import { etiquetaDeSede, hoyLima, leCorrespondeHorario, MAXIMO_LEGAL_SEMANAL, maximoSemanalPracticante, esRolEncargada, puedeVerTodasLasSedes, sumarDias } from "@cayla-dynamic/shared";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createAdminSupabaseClient, type Json } from "@cayla-dynamic/database";
import { CabeceraHorarios } from "@/components/horarios/cabecera-horarios";
import { FiltroDeTurnos } from "@/components/horarios/filtro-de-turnos";
import { PendientesDeLaSemana } from "@/components/horarios/pendientes-de-la-semana";
import { ParaAtender } from "@/components/ui/para-atender";
import { pendientesDeLaBase, type TemaDeLaBase } from "@/lib/admin/pendientes-de-la-base";
import { SelectorDeSede } from "@/components/horarios/selector-de-sede";
import { cumpleJornada } from "@/lib/admin/borrador-semana";
import { aDecimal } from "@/lib/admin/almacen";
import { cuantasHacen, haceTurno } from "@/lib/admin/filtro-de-turno";
import { avisosDeLosCambios, claveDe, filasDeCambios, porGuardar, turnosMasUsados, type Aviso, type Pedido } from "@/lib/admin/edicion-semana";
import { baseEl, diaTipo, fechasQueCambian, queCambia, SEMANA_TIPO, turnoDe, type Dia, type PorDia } from "@/lib/admin/horario-base";
import { DIAS_SEMANA } from "@/lib/admin/horario-en-fechas";
import { horasEntre, horarioVigente, type HorarioTramo } from "@/lib/admin/jornada-esperada";
import { diaCorto, fijoDesde, fueraDeSusFechas, type Ventanas } from "@/lib/admin/ventanas-horario";
import { baseEsAlmacen, type PeriodoBase } from "@/lib/puestos-resueltos";
import type { TipoDeTurno } from "@/lib/turno-color";
import { diaMes, lista } from "@/lib/disponibilidad";
import { minutosSiAlmuerza } from "@/lib/admin/almuerzo-planificado";
import { choqueAlRepetirse, DIAS_DE_LIMITES, limitesPorDia, type LimitesPorDia } from "@/lib/admin/limites-en-turnos";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { aHHMM } from "@/lib/admin/sugerencia-entrada";
import type { Turno } from "@/lib/admin/sugerencia-turnos";
import { almuerzaConEseTurno } from "@/lib/admin/turno-habitual";
import { useAlcanceDeCambios } from "@/lib/admin/use-alcance-de-cambios";
import { useCambiosDeSemana, useNoPerderCambios } from "@/lib/admin/use-cambios-de-semana";
import { horasTexto } from "@/components/horarios/semana-persona";
import { BloquesDeLaSemana, SieteDias } from "@/components/horarios/vista-telefono";
import { useToast } from "@/components/toast";
import { Boton } from "@/components/ui/boton";
import { Campo, CampoSelect } from "@/components/ui/campo";
import { Conmutador } from "@/components/ui/conmutador";
import { cx } from "@/components/ui/cx";
import { Drawer } from "@/components/ui/drawer";
import { horaCorta } from "@/lib/admin/vista-horarios";
import { CambiosSinGuardar } from "../cambios-sin-guardar";
import { EditorSemana } from "../editor-semana";
import { HojaDePersona } from "./hoja-de-persona";
import { enOrden, type CasillaSemana, type DiaDeLaTabla, type FilaSemana } from "../tabla-semana";

export interface SedeDeLaBase { id: string; codigo: string; nombre: string; tipo: string | null; ciudad: string | null }
export interface PersonaDeLaBase {
  id: string; nombres: string; apellidos: string; rol: string; sede_base_id: string; es_encargada_piso: boolean;
  tipo_vinculo: string; practicante_modalidad: string | null; personal_direccion: boolean;
}

export const DIAS_SIN_FECHA: DiaDeLaTabla[] = DIAS_SEMANA.map((d, i) => ({ iso: SEMANA_TIPO[i], abr: d.corto, num: "", hoy: false }));
export const corto = (p: Pick<PersonaDeLaBase, "nombres" | "apellidos">) => `${p.nombres.split(" ")[0]}${p.apellidos ? ` ${p.apellidos[0]}.` : ""}`;

/** Una fila de la tabla, con sus siete días en horas decimales: lo que miran el filtro y el dibujo del teléfono. */
type FilaDeLaBase = FilaSemana & {
  semana: ({ entrada: number; salida: number } | null)[];
  /** «lun libre, sáb 10:00–20:00»: en el teléfono no cabe lo de antes tachado en cada día. */
  cambia: string;
};

/** Los mismos largos que pide la base (0657) y la ventana de cada persona. */
const MOTIVO_MIN = 3, MOTIVO_MAX = 250;

/** Los contratos que terminan dentro de este plazo se dicen en la fila: es la ventana de Contratos. */
const AVISAR_ANTES = 60;

export function SemanaBase({ rol, sedes, personas, tramos, ventanas, jornadas, bases, enPreseleccion, celular, sede, version, alElegirSede, alAbrir, alGuardar, ayuda, children }: {
  rol: string | null;
  sedes: readonly SedeDeLaBase[];
  /** Las que quien mira puede cambiar. */
  personas: readonly PersonaDeLaBase[];
  /** Los horarios de cada una que rigen hoy o empiezan después. */
  tramos: ReadonlyMap<string, HorarioTramo[]>;
  ventanas: Ventanas;
  /** La jornada que fijó DO (0584). */
  jornadas: ReadonlyMap<string, number>;
  /** Periodos en que su puesto base es el almacén (0588). */
  bases: ReadonlyMap<string, PeriodoBase[]> | null;
  enPreseleccion: (personaId: string) => boolean;
  celular: boolean;
  sede: string;
  /** Sube cada vez que se vuelve a leer la base: lo que se lee antes de guardar tiene que ser de lo último. */
  version: number;
  alElegirSede: (id: string) => void;
  /** Su ventana: el horario completo, los anteriores, su puesto y los días ya trabajados. */
  alAbrir: (personaId: string) => void;
  /** Ya se guardó: vuelve a leer la base. */
  alGuardar: () => Promise<void>;
  ayuda: ReactNode;
  /** Lo que va entre los filtros y la tabla. */
  children?: ReactNode;
}) {
  const hoy = hoyLima();
  /** Desde qué fecha se mira: hoy, o el día en que cambia el horario de alguien. */
  const [mirada, setMirada] = useState(hoy);
  const [tipo, setTipo] = useState<TipoDeTurno | null>(null);
  /** En el teléfono, de quién es la hoja abierta. */
  const [enHoja, setEnHoja] = useState<string | null>(null);
  const quienAbrio = useRef<HTMLElement | null>(null);
  /** El aviso elegido: la tabla deja solo a quienes les pasa. */
  const [atender, setAtender] = useState<string | null>(null);

  const suyas = personas.filter((p) => p.sede_base_id === sede);
  const suBase = (p: PersonaDeLaBase, fecha: string) => baseEl(tramos.get(p.id) ?? [], fecha);
  // Quien cobra por honorarios y dirección no llevan horario. Si igual tienen uno cargado, está rigiendo: se ve en la tabla.
  const conHorario = suyas.filter((p) => leCorrespondeHorario(p.tipo_vinculo, p.personal_direccion) || tramos.has(p.id));
  const sinHorarioFijo = suyas.filter((p) => !conHorario.includes(p));
  const fechas = fechasQueCambian(new Map(conHorario.map((p) => [p.id, tramos.get(p.id) ?? []])), hoy);
  // Si la fecha que se miraba ya no cambia nada —otra persona la quitó, o se eligió otra sede—, se vuelve a hoy.
  const mira = fechas.some((f) => f.desde === mirada) ? mirada : hoy;
  const enFuturo = mira > hoy;

  // ── Lo que está por guardar ──
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const { avisar } = useToast();
  const { cambios, cambiar, almorzar, deshacer, seDeshace, descartar, olvidar } = useCambiosDeSemana();
  const [guardando, setGuardando] = useState(false);
  const [urgente, setUrgente] = useState<string | null>(null);
  /** Opcional (decisión de Felipe, 2026-12-29): si va, queda delante de lo que cambió, en Historial (0657). */
  const [motivo, setMotivo] = useState("");
  const laDe = (id: string) => conHorario.find((p) => p.id === id);
  const nombre = (id: string) => { const p = laDe(id); return p ? corto(p) : ""; };
  const tiene = (id: string, dia: string): Turno | null => { const p = laDe(id); return turnoDe((p && suBase(p, mira))?.[diaTipo(dia)]); };
  const sinGuardar = porGuardar(cambios, tiene).filter((c) => laDe(c.personaId));
  const pendientes = new Map(sinGuardar.map((c) => [claveDe(c.personaId, c.fecha), c]));
  const manana = sumarDias(hoy, 1);
  // Un cambio fijo empieza mañana o después (0655), en la fecha que se está mirando, y nunca antes de que la persona entre.
  const nace = [manana, mira, ...sinGuardar.map((c) => ventanas.get(c.personaId)?.desde ?? "")].reduce((a, b) => (b > a ? b : a));
  const elPlan = useAlcanceDeCambios(sinGuardar, nombre, version, { desde: nace });
  // La base manda a «Siempre» a quien se queda sin ningún día: aquí ya se está en él.
  const alcance = { ...elPlan, malo: elPlan.malo?.replace("Cambia su horario completo en «Siempre».", "Déjale al menos uno.") ?? null };
  // Lo que alguien no puede, ya aprobado (0656), desde el día en que empezaría. null = no se pudo leer, y se dice.
  const [limites, setLimites] = useState<{ de: string; por: LimitesPorDia | null } | null>(null);
  const limitesDe = sinGuardar.length > 0 ? `${sede}|${alcance.desde}` : null;
  useEffect(() => {
    if (!limitesDe) return;
    const [enSede, desde] = limitesDe.split("|");
    let vivo = true;
    void supabase.rpc("fn_disponibilidad_vigente", { p_desde: desde, p_hasta: sumarDias(desde, DIAS_DE_LIMITES), p_sede_id: enSede })
      .then(({ data, error }) => { if (vivo) setLimites({ de: limitesDe, por: error ? null : limitesPorDia(data ?? []) }); });
    return () => { vivo = false; };
  }, [supabase, limitesDe]);
  const susLimites = limites?.de === limitesDe ? limites?.por : undefined;
  const pideGuardar = () => setUrgente("Guarda o descarta estos cambios antes de seguir.");
  useNoPerderCambios(sinGuardar.length > 0, pideGuardar);
  const siNadaPendiente = (hacer: () => void) => { if (sinGuardar.length > 0) return pideGuardar(); olvidar(); setUrgente(null); hacer(); };
  /** La semana de alguien con lo que está sin guardar puesto. El almuerzo de un día sigue siendo el que tenía, salvo que se decida otro. */
  const queda = (p: PersonaDeLaBase, fecha = mira): PorDia => {
    const semana: PorDia = { ...suBase(p, fecha) };
    for (const c of sinGuardar) {
      if (c.personaId !== p.id) continue;
      const d = diaTipo(c.fecha), r = c.refrigerio ?? semana[d]?.r ?? 0;
      if (c.turno) semana[d] = { e: aHHMM(c.turno.entrada), s: aHHMM(c.turno.salida), r }; else delete semana[d];
    }
    return semana;
  };

  const fila = (p: PersonaDeLaBase): FilaDeLaBase => {
    const base = suBase(p, mira), rige = horarioVigente(tramos.get(p.id) ?? [], mira);
    const previa = enFuturo ? suBase(p, sumarDias(mira, -1)) : base;
    const v = ventanas.get(p.id);
    const almacen = bases !== null && baseEsAlmacen(bases.get(p.id) ?? [], mira) ? "todo el turno" : null;
    const semana = queda(p);
    const casillas = SEMANA_TIPO.map((iso): CasillaSemana => {
      const dia = diaTipo(iso), d: Dia | undefined = semana[dia];
      // Lo que se está cambiando se compara con lo de hoy; lo demás, con lo que regía antes de la fecha que se mira.
      const antes = pendientes.has(claveDe(p.id, iso)) ? loDeAntes(base?.[dia], d) : loDeAntes(previa?.[dia], d);
      return d ? { tipo: "turno", entrada: d.e, salida: d.s, almacen, almuerza: d.r > 0, antes } : { tipo: base ? "descanso" : "sin_turno", antes };
    });
    const fuera = fueraDeSusFechas(v, mira), porEntrar = fuera === "antes";
    const falta = !base && !porEntrar;
    // Empieza cuando su contrato ya terminó: no va a servir si no se decide que sigue.
    const tarde = rige !== null && v?.hasta != null && rige.vigente_desde > v.hasta;
    return {
      id: p.id, nombre: `${p.nombres} ${p.apellidos}`.trim(), corto: corto(p), lider: esRolEncargada(p.rol) || p.es_encargada_piso,
      aparte: enPreseleccion(p.id) ? "preselección" : undefined, casillas, horas: horasDe(p, semana, jornadas),
      fechas: tarde ? "" : porEntrar ? `entra el ${diaCorto(v!.desde!, hoy)}` : v?.hasta && v.hasta <= sumarDias(hoy, AVISAR_ANTES) ? `hasta el ${diaCorto(v.hasta, hoy)}`
        : rige ? fijoDesde(rige.vigente_desde, hoy) : "",
      pendiente: tarde ? `Termina el ${diaCorto(v!.hasta!, hoy)}` : falta ? "Falta su horario" : undefined,
      cambia: base && casillas.some((c) => c.antes !== undefined) ? queCambia(previa, base) : "",
      semana: SEMANA_TIPO.map((iso) => { const d: Dia | undefined = semana[diaTipo(iso)]; return d ? { entrada: aDecimal(d.e), salida: aDecimal(d.s) } : null; }),
    };
  };
  const filas = conHorario.map(fila);
  // ── Lo que hay que atender, de todas las sedes que puede ver ──
  const avisos = pendientesDeLaBase(personas.map((p) => ({ id: p.id, corto: corto(p), sede: p.sede_base_id, temas: loQueLePasa(p) })), sede,
    (id) => { const s = sedes.find((x) => x.id === id); return s ? etiquetaDeSede(s).titulo : ""; });
  function loQueLePasa(p: PersonaDeLaBase): TemaDeLaBase[] {
    const suyos = tramos.get(p.id) ?? [], hoyRige = suBase(p, hoy), v = ventanas.get(p.id), fuera = fueraDeSusFechas(v, hoy);
    if (fuera === "despues") return [];
    // A quien todavía no entra le basta con el horario que ya le cargaron para cuando entre.
    const sin = !hoyRige && leCorrespondeHorario(p.tipo_vinculo, p.personal_direccion) && (fuera === null || suyos.length === 0);
    const max = maximoSemanalPracticante(p.tipo_vinculo, p.practicante_modalidad) ?? MAXIMO_LEGAL_SEMANAL;
    return [
      ...(sin ? ["sin" as const] : []),
      ...(v?.hasta && suyos.some((t) => t.vigente_desde > v.hasta!) ? ["despues" as const] : []),
      ...(hoyRige && !p.personal_direccion && horasDe(p, hoyRige, jornadas).horas > max + 1e-9 ? ["maximo" as const] : []),
      ...(hoyRige && Object.keys(hoyRige).length === 7 ? ["libre" as const] : []),
    ];
  }
  // Si ya se resolvió, el filtro se quita solo: si no, quedaría una tabla vacía sin decir por qué.
  const atendiendo = avisos.find((x) => x.clave === atender && x.sede === sede);
  const tocarAviso = (clave: string) => siNadaPendiente(() => {
    const x = avisos.find((y) => y.clave === clave);
    if (!x || clave === atendiendo?.clave) return setAtender(null);
    setAtender(clave);
    setTipo(null);
    if (x.sede !== sede) alElegirSede(x.sede);
    // El que empieza después de su contrato se ve en la fecha en que empieza; lo demás es de hoy.
    const suyos = x.tema === "despues" ? (tramos.get(x.ids[0]) ?? []).filter((t) => t.vigente_desde > (ventanas.get(x.ids[0])?.hasta ?? "")) : [];
    setMirada(suyos[0]?.vigente_desde ?? hoy);
  });

  // A quien se está cambiando no se la esconde, aunque su turno nuevo ya no sea del tipo elegido.
  const aLaVista = filas.filter((f) => ((!atendiendo || atendiendo.ids.includes(f.id)) && haceTurno(f.semana, tipo)) || sinGuardar.some((c) => c.personaId === f.id));

  // Quien cobra por honorarios no tiene jornada que cumplir: la base tampoco le deja un horario fijo (0655).
  const seEdita = (id: string) => { const v = laDe(id)?.tipo_vinculo; return v !== undefined && v !== "rxh" && v !== "no_trabajador"; };
  function cambiarVarios(pedidos: Pedido[]): string {
    if (guardando) return "Espera a que termine de guardar.";
    setUrgente(null);
    return cambiar(pedidos, tiene) === 0 ? "Ya estaba así." : "";
  }

  /** ¿Con un turno así almuerza? Se compara con sus otros días; a quien no tiene ninguno, con los de su sede. */
  const almuerzaCon = (id: string, t: Turno) => {
    const dias = (p: PersonaDeLaBase) => Object.entries(suBase(p, mira) ?? {}).map(([d, v]: [string, Dia]) => ({ fecha: d, entrada: v.e, salida: v.s, refrigerioMin: v.r }));
    const suyos = laDe(id) ? dias(laDe(id)!) : [];
    return almuerzaConEseTurno(aHHMM(t.entrada), aHHMM(t.salida), suyos.length > 0 ? suyos : conHorario.flatMap(dias));
  };

  async function guardar() {
    const quienes = new Set(sinGuardar.map((c) => c.personaId)).size, { desde } = alcance;
    if (motivo.trim() && motivo.trim().length < MOTIVO_MIN) { setUrgente("El motivo es muy corto: escríbelo completo o déjalo vacío."); return; }
    setGuardando(true);
    setUrgente(null);
    const { error } = await supabase.rpc("fn_horario_base_guardar", { p_cambios: filasDeCambios(sinGuardar) as unknown as Json, p_desde: desde, p_motivo: motivo.trim() || null, p_descansos: alcance.descansos });
    if (error) { setGuardando(false); setUrgente(`No se guardó nada. ${mensajeDeError(error, "guardar el horario base")}`); return; }
    // Primero se lee lo guardado y después se suelta lo pendiente: al revés, la tabla mostraría un instante lo de antes.
    await alGuardar();
    olvidar();
    setMotivo("");
    setEnHoja(null);
    setMirada(desde);
    setGuardando(false);
    avisar("ok", `Listo: ${quienes === 1 ? "una persona queda" : `${quienes} personas quedan`} con su horario nuevo desde el ${diaMes(desde)}.`);
  }

  /** Lo que solo se mira en un horario que se repite; lo demás lo dicen los avisos de Semana. */
  function avisosDeLaBase(): Aviso[] {
    const gente = conHorario.filter((p) => sinGuardar.some((c) => c.personaId === p.id));
    // Con el horario que va a regir ese día, que puede no ser el que se está mirando.
    const quedara = (p: PersonaDeLaBase) => queda(p, alcance.desde);
    const quienes = (cual: (p: PersonaDeLaBase) => string | false) => gente.flatMap((p) => { const x = cual(p); return x === false ? [] : [x ? `${corto(p)} (${x})` : corto(p)]; });
    const despues = quienes((p) => { const v = ventanas.get(p.id); return fueraDeSusFechas(v, alcance.desde) === "despues" && diaCorto(v!.hasta!, hoy); });
    const maximo = quienes((p) => { const max = maximoSemanalPracticante(p.tipo_vinculo, p.practicante_modalidad), h = horasDe(p, quedara(p), jornadas).horas; return max !== null && max < MAXIMO_LEGAL_SEMANAL && h > max + 1e-9 && `${horasTexto(h)} de ${max}`; });
    const sinLibre = quienes((p) => Object.keys(quedara(p)).length === 7 && "");
    return [
      ...(despues.length ? [{ texto: `Empieza después de su último día, y solo servirá si ${despues.length === 1 ? "sigue" : "siguen"}: ${lista(despues)}.` }] : []),
      ...(maximo.length ? [{ texto: `${maximo.length === 1 ? "Pasa" : "Pasan"} del máximo legal de su práctica: ${lista(maximo)}.` }] : []),
      ...(sinLibre.length ? [{ texto: `${lista(sinLibre)}: ${sinLibre.length === 1 ? "se queda" : "se quedan"} sin ningún día libre en la semana.` }] : []),
      ...avisosDeLosCambios({
        cambios: sinGuardar, fechas: SEMANA_TIPO, tiene, alrededor: (id, dia) => { const p = laDe(id); return turnoDe((p && suBase(p, alcance.desde))?.[diaTipo(dia)]); },
        horas: (id) => { const p = laDe(id); return p && !p.personal_direccion ? horasDe(p, quedara(p), jornadas).horas : 0; },
        refrigerio: (id, dia) => { const p = laDe(id); return (p && quedara(p)[diaTipo(dia)]?.r) ?? 0; },
        almuerza: almuerzaCon, faltaSiNoViene: () => false, enBorrador: () => false, nombre,
        limite: (id, dia, turno) => (susLimites ? choqueAlRepetirse(susLimites, id, alcance.desde, Number(diaTipo(dia)), turno) : null),
        dia: (f) => DIAS_SIN_FECHA[SEMANA_TIPO.indexOf(f)].abr.toLowerCase(),
      }),
      ...(susLimites === null ? [{ texto: "No se pudo leer si alguien tiene límites de horario: míralo en Disponibilidad." }] : []),
    ];
  }
  function porGuardarse(): ReactNode {
    if (sinGuardar.length === 0) return seDeshace ? <p role="status" className="text-sm text-taupe">Nada por guardar. <Boton variante="enlace" onClick={deshacer}>Deshacer</Boton></p> : null;
    return (
      <CambiosSinGuardar
        cuantos={sinGuardar.length} personas={new Set(sinGuardar.map((c) => c.personaId)).size} avisos={avisosDeLaBase()} urgente={urgente} porConfirmar={[]}
        alCorregirAlmuerzo={({ almuerza, casillas }) => almorzar(casillas.map((c) => ({ ...c, minutos: almuerza ? minutosSiAlmuerza(c.fecha, horarioVigente(tramos.get(c.personaId) ?? [], mira)) : 0 })))}
        alcance={alcance} manana={manana} textoGuardar={`Dejar fijo desde el ${diaMes(alcance.desde)}`}
        controles={
          <div className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-taupe">
            <label className="flex items-center gap-2">Fijo desde
              <span className="w-38"><Campo tamano="sm" type="date" min={manana} value={alcance.desde} disabled={guardando} onChange={(e) => { if (e.target.value) alcance.elegir({ desde: e.target.value }); }} /></span>
            </label>
            <label className="flex min-w-60 flex-1 items-center gap-2">Motivo
              <span className="min-w-0 flex-1"><Campo tamano="sm" value={motivo} maxLength={MOTIVO_MAX} disabled={guardando} placeholder="Opcional: quién lo pidió y para qué" onChange={(e) => { setMotivo(e.target.value); setUrgente(null); }} /></span>
            </label>
          </div>
        }
        guardando={guardando} alGuardar={() => void guardar()} alDeshacer={deshacer} alDescartar={() => { setUrgente(null); descartar(); }}
      />
    );
  }

  // Su ventana guarda por su lado: abierta con algo pendiente, una de las dos cosas pisaría a la otra.
  const abrir = (id: string) => siNadaPendiente(() => alAbrir(id));
  const usados = turnosMasUsados(conHorario.flatMap((p) => Object.values(queda(p)).map(turnoDe)));
  const suFila = filas.find((f) => f.id === enHoja);

  return (
    <>
      <CabeceraHorarios
        seccion="base"
        alCambiarDeTiempo={siNadaPendiente}
        descripcion="Lo que le toca a cada persona todas las semanas. Los cambios de un día van en «Esta semana»."
        ayuda={ayuda}
        controles={
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 max-sm:w-full">
            {fechas.length > 0 && <ComoQueda fechas={fechas} hoy={hoy} mira={mira} celular={celular} alMirar={(f) => siNadaPendiente(() => setMirada(f))} />}
            {puedeVerTodasLasSedes(rol) && <SelectorDeSede sedes={sedes} elegida={sede} alElegir={(id) => siNadaPendiente(() => alElegirSede(id))} />}
          </div>
        }
      />
      <EnSiempre>
        {avisos.length > 0 && (
          <div className="mb-3">
            {celular ? <ParaAtender items={avisos} activa={atendiendo?.clave ?? null} alTocar={tocarAviso} /> : <PendientesDeLaSemana items={avisos} activa={atendiendo?.clave ?? null} alTocar={tocarAviso} />}
          </div>
        )}
        <FiltroDeTurnos elegido={tipo} cuantas={cuantasHacen(filas.map((f) => f.semana))} alElegir={setTipo} className="mb-4" />
        {children}
        {enFuturo && (
          <p className="mb-3 text-sm">
            <strong className="font-medium">Así queda desde el {fechaLarga(mira)}. {cambian(fechas.find((f) => f.desde === mira)!.quienes, conHorario)}</strong>{" "}
            <span className="text-taupe">{celular ? "Bajo cada nombre dice qué cambia." : "Lo punteado es lo que cambia ese día."}</span>
          </p>
        )}
        {conHorario.length === 0 ? <p className="text-sm text-taupe">Aquí nadie lleva horario base.</p>
          : aLaVista.length === 0 ? <p className="text-sm text-taupe">Nadie hace ese turno en esta sede.</p>
          : celular ? <ListaTelefono filas={aLaVista} tipo={tipo} alAbrir={(id, boton) => { quienAbrio.current = boton; setEnHoja(id); }} /> : (
            <EditorSemana
              key={`${sede}|${mira}`} dias={DIAS_SIN_FECHA} filas={aLaVista} tipo={tipo} alTocarPersona={abrir} alAbrir={abrir} seEdita={seEdita}
              usados={usados}
              queda={(id, dia) => { const c = pendientes.get(claveDe(id, dia)); return c ? c.turno : tiene(id, dia); }}
              alCambiar={cambiarVarios} alDeshacer={() => { if (!guardando) deshacer(); }} pie={porGuardarse()}
              textos={{ tabla: "Horario base, por persona", abrir: "Abrir su horario" }}
            />
          )}
        {celular && (
          <Drawer abierto={suFila !== undefined} volverElFocoA={quienAbrio} bloqueado={guardando} titulo={suFila && `${suFila.corto}, ${horasTexto(suFila.horas.horas)}`} onCerrar={() => siNadaPendiente(() => setEnHoja(null))}>
            {suFila && (
              <HojaDePersona
                key={`${suFila.id}|${mira}`} semana={suFila.semana} usados={usados} seEdita={seEdita(suFila.id)}
                alPoner={(dias, turno) => cambiarVarios(dias.map((fecha) => ({ personaId: suFila.id, fecha, turno })))}
                alAbrir={() => siNadaPendiente(() => { setEnHoja(null); alAbrir(suFila.id); })} pie={porGuardarse()}
              />
            )}
          </Drawer>
        )}
        {sinHorarioFijo.length > 0 && (
          <p className="mt-4 text-[13px] text-taupe">
            Sin horario fijo: {lista(sinHorarioFijo.map((p) => `${corto(p)} (${p.personal_direccion ? "dirección" : "por honorarios"})`))}.
          </p>
        )}
      </EnSiempre>
    </>
  );
}

/**
 * El marco de «Siempre». La tabla es la misma que en «Esta semana» y lo que se cambia aquí se repite todas las semanas: confundirlas mueve
 * las tardanzas de todos los días que siguen. Por eso el marco, la franja y un botón que dice desde cuándo queda fijo.
 */
export function EnSiempre({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-superficie border-2 border-rojo p-3 sm:p-5">
      <p className="mb-4 rounded-control bg-rojo px-4 py-2 text-sm font-medium text-crema">Estás en «Siempre»: lo que cambies aquí se repite todas las semanas.</p>
      {children}
    </div>
  );
}

/** Más fechas que estas no entran en una fila de botones: se eligen de una lista. */
const FECHAS_A_LA_VISTA = 3;

function ComoQueda({ fechas, hoy, mira, celular, alMirar }: { fechas: readonly { desde: string; quienes: string[] }[]; hoy: string; mira: string; celular: boolean; alMirar: (fecha: string) => void }) {
  if (fechas.length > FECHAS_A_LA_VISTA) {
    return (
      <CampoSelect tamano="sm" aria-label="Cómo queda" value={mira} onChange={(e) => alMirar(e.target.value)}>
        <option value={hoy}>Cómo queda hoy</option>
        {fechas.map((f) => <option key={f.desde} value={f.desde}>Desde el {diaCorto(f.desde, hoy)} ({f.quienes.length})</option>)}
      </CampoSelect>
    );
  }
  return (
    <div className="flex items-center gap-2.5 max-sm:w-full">
      <span className="text-[13px] text-taupe max-sm:hidden">Cómo queda</span>
      <Conmutador etiqueta="Cómo queda desde qué fecha" valor={mira} alCambiar={alMirar} className="!auto-cols-auto max-sm:!auto-cols-fr max-sm:w-full max-sm:[&_button]:min-h-11 max-sm:[&_button]:px-1.5"
        opciones={[{ valor: hoy, texto: "Hoy" }, ...fechas.map((f) => ({
          valor: f.desde,
          texto: <>{celular ? "" : "Desde el "}{diaCorto(f.desde, hoy)} <span className="min-w-[18px] rounded-pildora bg-pizarra px-1.5 text-center text-[11px] font-semibold leading-[18px] tabular-nums text-crema">{f.quienes.length}</span></>,
        }))]} />
    </div>
  );
}

/** «lunes 4 de enero». */
const fechaLarga = (iso: string) => new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`)).replace(",", "");

/** «Cambian Ana, Elena y Nadia.» Con muchas, cuántas. */
function cambian(ids: readonly string[], personas: readonly PersonaDeLaBase[]): string {
  const nombres = personas.filter((p) => ids.includes(p.id)).map((p) => p.nombres.split(" ")[0]);
  return nombres.length > 5 ? `Cambian ${nombres.length} personas.` : `${nombres.length === 1 ? "Cambia" : "Cambian"} ${lista(nombres)}.`;
}

const enTexto = (d: Dia | undefined) => (d ? `${horaCorta(aDecimal(d.e))}–${horaCorta(aDecimal(d.s))}` : "libre");
/** Lo que ese día decía, si ahora dice otra cosa. Con las mismas horas, lo que cambió es el almuerzo. */
function loDeAntes(antes: Dia | undefined, ahora: Dia | undefined): string | undefined {
  if (enTexto(antes) !== enTexto(ahora)) return enTexto(antes);
  return antes && ahora && antes.r !== ahora.r ? (antes.r > 0 ? `${antes.r} min de almuerzo` : "sin almuerzo") : undefined;
}

/** El teléfono: siete horas escritas no caben en 390 px, así que cada día es un bloque de pie, arriba mañana y abajo tarde. */
function ListaTelefono({ filas, tipo, alAbrir }: { filas: readonly FilaDeLaBase[]; tipo: TipoDeTurno | null; alAbrir: (id: string, boton: HTMLElement) => void }) {
  return (
    <>
      {/* Pegadas arriba al bajar: sin su letra, un bloque no dice qué día es. */}
      <div className="sticky top-16 z-[2] -mx-1 rounded-control bg-crema px-1 py-1.5"><SieteDias dias={DIAS_SIN_FECHA} /></div>
      <ul>
        {enOrden(filas).map((f) => (
          <li key={f.id} className="border-t border-sand">
            <button type="button" onClick={(e) => alAbrir(f.id, e.currentTarget)} title={`Cambiar el horario de ${f.nombre}`} className="block w-full space-y-2 py-3 text-left">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0"><span className="block truncate text-[15px] font-medium">{f.corto}</span>{(f.aparte || f.fechas) && <span className="block text-xs text-taupe">{[f.aparte, f.fechas].filter(Boolean).join(", ")}</span>}</span>
                <span className={cx("shrink-0 text-sm font-semibold tabular-nums", f.horas.pasa48 && "text-rojo-profundo")}>{horasTexto(f.horas.horas)}</span>
              </span>
              <BloquesDeLaSemana turnos={f.semana} almuerza={f.casillas.map((c) => c.tipo === "turno" && Boolean(c.almuerza))} tipo={tipo} />
              {f.cambia && <span className="block text-xs text-pizarra">{f.cambia}</span>}
              {f.pendiente && <span className="block text-xs font-medium text-ambar">{f.pendiente}</span>}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Las horas de su semana contra lo que le toca: el máximo de su modalidad si es practicante; si no, la jornada que fijó DO. */
export function horasDe(p: PersonaDeLaBase, semana: PorDia, jornadas: ReadonlyMap<string, number>) {
  const porDia = Object.entries(semana).map(([d, v]: [string, Dia]) => ({ fecha: d, horas: horasEntre(v.e, v.s, v.r) }));
  const total = porDia.reduce((n, d) => n + d.horas, 0);
  const cumple = cumpleJornada(total, maximoSemanalPracticante(p.tipo_vinculo, p.practicante_modalidad) ?? jornadas.get(p.id) ?? null, porDia);
  // A dirección la ley la excluye de la jornada máxima (D.S. 007-2002-TR, art. 5).
  return p.personal_direccion ? { ...cumple, pasa48: false } : cumple;
}
