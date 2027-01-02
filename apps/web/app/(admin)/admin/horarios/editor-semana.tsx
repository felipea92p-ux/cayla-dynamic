"use client";

// ============================================================================
// EditorSemana — la semana por persona se edita como una hoja de cálculo (ADR 0010, 2026-12-29)
// ============================================================================
// La tabla de turnos y, pegada abajo, la franja con lo que se puede hacer con lo elegido: escribir una hora, tocar uno de los
// turnos que ya se usan esa semana, dar descanso o abrir el día para lo demás (almuerzo, almacén, dejarlo fijo).
//
// Aquí vive lo elegido, y no en la página: arrastrar vuelve a dibujar la tabla y no toda la semana. Lo que se cambia sí vive en la
// página, porque el mapa y las horas se cuentan con eso puesto.
//
// La franja sale abajo y pegada: nada de lo que ya se ve se corre de sitio al elegir (lo que costó la primera prueba del ADR 0011).
// ============================================================================

import { X } from "lucide-react";
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent, type ReactNode } from "react";
import { AtajosDeLaTabla } from "@/components/horarios/atajos-de-la-tabla";
import { Boton } from "@/components/ui/boton";
import { BotonIcono } from "@/components/ui/boton-icono";
import { Campo } from "@/components/ui/campo";
import { cx } from "@/components/ui/cx";
import { aTexto, claveDe, deTexto, hojaDe, leerHoras, partesDe, pedidosDeEstirar, pedidosDePegar, type LoQueTiene, type Pedido } from "@/lib/admin/edicion-semana";
import type { Turno } from "@/lib/admin/sugerencia-turnos";
import { horaCorta } from "@/lib/admin/vista-horarios";
import { CLASE_DEL_TURNO, tipoDeTurno, type TipoDeTurno } from "@/lib/turno-color";
import { enOrden, TablaSemana, type DiaDeLaTabla, type FilaSemana } from "./tabla-semana";

/** La franja de abajo: la misma caja que «Cambios sin guardar» en Roles. */
export const FRANJA = "sticky bottom-4 z-20 mt-4 flex w-full flex-col gap-3 rounded-superficie border border-taupe/35 bg-papel px-4 py-3";

/** Lo que cambia de nombre cuando la tabla no es de una semana en particular (Horario base). */
const DE_LA_SEMANA = { tabla: "Turnos de la semana, por persona", abrir: "Abrir el día" };

const cuenta = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function EditorSemana({ dias, filas, tipo, alTocarPersona, alAbrir, seEdita, usados, queda, alCambiar, alDeshacer, pie, textos = DE_LA_SEMANA }: {
  dias: DiaDeLaTabla[];
  filas: FilaSemana[];
  tipo: TipoDeTurno | null;
  alTocarPersona: (personaId: string) => void;
  /** La ventana de un día. */
  alAbrir: (personaId: string, iso: string) => void;
  seEdita: (personaId: string, iso: string) => boolean;
  /** Los turnos que más se repiten esta semana. */
  usados: Turno[];
  /** Lo que dice cada casilla, con lo que está sin guardar puesto. */
  queda: LoQueTiene;
  /** Cambia esos días, sin guardar. Devuelve lo que conviene decir y no se ve en la tabla, o "". */
  alCambiar: (pedidos: Pedido[]) => string;
  alDeshacer: () => void;
  /** Lo que está por guardar, si hay. */
  pie: ReactNode;
  textos?: typeof DE_LA_SEMANA;
}) {
  const [elegidas, setElegidas] = useState<ReadonlySet<string>>(new Set());
  const [texto, setTexto] = useState("");
  const [mal, setMal] = useState(false);
  const [dicho, setDicho] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const tabla = useRef<HTMLDivElement>(null);

  // Lo elegido que ya no está a la vista —se filtró, se cambió de semana, el día llegó— no cuenta: nadie cambia lo que no ve.
  const alaVista = new Set(filas.flatMap((f) => dias.flatMap((d, i) => (f.casillas[i].tipo !== "fuera" && seEdita(f.id, d.iso) ? [claveDe(f.id, d.iso)] : []))));
  const vigentes = new Set([...elegidas].filter((k) => alaVista.has(k)));
  const personas = new Set([...vigentes].map((k) => partesDe(k).personaId)).size;
  const elegir = (claves: ReadonlySet<string>) => { setElegidas(claves); setDicho(""); setMal(false); };
  const volverALaTabla = () => tabla.current?.querySelector<HTMLElement>('[data-casilla][tabindex="0"]')?.focus();

  const poner = (turno: Turno | null) => setDicho(alCambiar([...vigentes].map((k) => ({ ...partesDe(k), turno }))));
  function ponerLoEscrito() {
    const horas = leerHoras(texto);
    if (horas === undefined) { setMal(true); campo.current?.focus(); return; }
    poner(horas);
    setTexto("");
    volverALaTabla();
  }

  // ── Copiar y pegar ──
  const enTabla = { personas: enOrden(filas).map((f) => f.id), fechas: dias.map((d) => d.iso) };
  /** Lo último que se copió aquí: es lo que se pega si el navegador no entrega el portapapeles. */
  const copiado = useRef<string | null>(null);
  const espera = useRef(0);
  /** Cambia y deja elegido lo que cambió. Una casilla que no se cambia de a varias no entra, aunque caiga debajo de lo pegado. */
  function cambiarY(pedidos: Pedido[]) {
    const van = pedidos.filter((p) => alaVista.has(claveDe(p.personaId, p.fecha)));
    setElegidas(new Set(van.map((p) => claveDe(p.personaId, p.fecha))));
    setMal(false);
    setDicho(van.length === 0 ? "Ahí no se puede pegar." : alCambiar(van));
  }
  function pegar(t: string | null) {
    const hoja = t === null ? null : deTexto(t);
    if (hoja && vigentes.size > 0) return cambiarY(pedidosDePegar(enTabla, vigentes, hoja));
    setDicho(t === null ? "No se pudo leer lo copiado. Pégalo en el campo de la hora." : "Lo que copiaste no son solo horas. Cada casilla va así: 14:00-20:45, o «descanso».");
  }
  function alPegar(e: ClipboardEvent) {
    const t = e.clipboardData.getData("text/plain");
    // Una hora suelta pegada en el campo es texto como cualquiera; varias casillas van a la tabla.
    if (e.target === campo.current && !/[\t\n]/.test(t.trim())) return;
    e.preventDefault();
    window.clearTimeout(espera.current);
    pegar(t);
  }
  function alTeclear(e: KeyboardEvent) {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.target === campo.current) return;
    const tecla = e.key.toLowerCase();
    if (tecla === "z") { e.preventDefault(); setDicho(""); alDeshacer(); }
    else if (tecla === "c" && vigentes.size > 0) {
      e.preventDefault();
      copiado.current = aTexto(hojaDe(enTabla, vigentes, queda));
      navigator.clipboard?.writeText(copiado.current).catch(() => {}); // sin permiso, se sigue pudiendo pegar aquí
      setDicho(`${vigentes.size === 1 ? "Copiada" : "Copiadas"}. Se pega aquí o en Excel.`);
    } else if (tecla === "v" && vigentes.size > 0) {
      // Safari no siempre avisa que se pegó cuando el foco no está en un campo. Si el aviso no llega, se usa lo último copiado aquí.
      window.clearTimeout(espera.current);
      espera.current = window.setTimeout(() => pegar(copiado.current), 150);
    }
  }

  // Con cambios por guardar la franja crece, y puede tapar justo a quien se está cambiando: la página se corre lo que haga falta. Mientras se
  // arrastra, no: la casilla de abajo del dedo sería otra. Y al desplazarse a mano tampoco se pelea: solo mira cuando la franja cambia de alto.
  const franja = useRef<HTMLDivElement>(null);
  const apretado = useRef(false);
  const hayPie = Boolean(pie);
  useEffect(() => {
    const suya = franja.current;
    if (!suya || !hayPie) return;
    const mira = new ResizeObserver(() => {
      const ultima = [...(tabla.current?.querySelectorAll<HTMLElement>('[role="gridcell"][aria-selected="true"]') ?? [])].at(-1);
      if (!ultima || apretado.current) return;
      ultima.style.scrollMarginBottom = `${suya.offsetHeight + 32}px`;
      ultima.scrollIntoView({ block: "nearest" });
    });
    mira.observe(suya);
    return () => mira.disconnect();
  }, [hayPie]);
  useEffect(() => {
    const suelta = () => { apretado.current = false; };
    window.addEventListener("pointerup", suelta);
    window.addEventListener("pointercancel", suelta);
    return () => { window.removeEventListener("pointerup", suelta); window.removeEventListener("pointercancel", suelta); };
  }, []);

  const una = vigentes.size === 1 ? partesDe([...vigentes][0]) : null;
  const siempre = una && filas.find((f) => f.id === una.personaId)?.casillas[dias.findIndex((d) => d.iso === una.fecha)]?.siempre;
  return (
    <section ref={tabla} aria-label={textos.tabla} onKeyDown={alTeclear} onPaste={alPegar} onPointerDownCapture={(e) => { apretado.current = !franja.current?.contains(e.target as Node); }}>
      <TablaSemana
        dias={dias} filas={filas} tipo={tipo} alTocarPersona={alTocarPersona} alTocarCasilla={alAbrir} esquina={<AtajosDeLaTabla />}
        edicion={{
          elegidas: vigentes, alElegir: elegir, seEdita, alBorrar: () => { if (vigentes.size) poner(null); },
          alEstirar: (destino) => cambiarY(pedidosDeEstirar(enTabla, vigentes, destino, queda)),
          alEscribir: (tecla) => { if (!vigentes.size) return; setTexto(tecla); setMal(false); campo.current?.focus(); },
        }}
      />
      {(vigentes.size > 0 || pie) && (
        <div ref={franja} className={FRANJA}>
          {vigentes.size > 0 && (
            <div role="group" aria-label="Cambiar lo elegido" className="relative flex flex-wrap items-center gap-x-3 gap-y-2 pr-10">
              <p className="min-w-36 text-sm"><strong className="font-medium">{cuenta(vigentes.size, "casilla", "casillas")}</strong>, {cuenta(personas, "persona", "personas")}{siempre && <span className="block text-[13px] text-taupe">Siempre: {siempre}</span>}</p>
              <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); ponerLoEscrito(); }}>
                <div className="w-36">
                  <Campo ref={campo} tamano="sm" value={texto} aria-label="Horas para lo elegido" placeholder="14:00-20:45" autoComplete="off" aria-invalid={mal} aria-describedby="horarios-dicho"
                    onChange={(e) => { setTexto(e.target.value); setMal(false); }}
                    onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setTexto(""); setMal(false); volverALaTabla(); } }} />
                </div>
                <Boton type="submit" tamano="sm" disabled={!texto.trim()}>Poner</Boton>
              </form>
              <div className="flex flex-wrap items-center gap-1.5">
                {usados.map((t) => {
                  const e = t.entrada / 60, s = t.salida / 60;
                  return (
                    <Boton key={`${t.entrada}-${t.salida}`} tamano="sm" className="inline-flex items-center gap-1.5 tabular-nums" onClick={() => poner(t)}>
                      <span aria-hidden className={cx("h-3 w-3 rounded-[4px]", CLASE_DEL_TURNO[tipoDeTurno(e, s)])} />{horaCorta(e)}–{horaCorta(s)}
                    </Boton>
                  );
                })}
                <Boton tamano="sm" onClick={() => poner(null)}>Descanso</Boton>
              </div>
              {una && <Boton variante="enlace" className="text-xs" onClick={() => alAbrir(una.personaId, una.fecha)}>{textos.abrir}</Boton>}
              <span className="absolute -top-1 right-0"><BotonIcono etiqueta="Soltar lo elegido" icono={<X aria-hidden />} onClick={() => elegir(new Set())} /></span>
            </div>
          )}
          <p id="horarios-dicho" role="status" className={cx("text-[13px]", mal ? "text-rojo-profundo" : "text-taupe", !mal && !dicho && "sr-only")}>
            {mal ? "No se entiende esa hora. Escríbela así: 14:00-20:45, o «descanso»." : dicho}
          </p>
          {pie}
        </div>
      )}
    </section>
  );
}
