"use client";

import { useState, type ReactNode } from "react";
import { Undo2 } from "lucide-react";
import { hoyLima, sumarDias } from "@cayla-dynamic/shared";
import { Boton } from "@/components/ui/boton";
import { Campo } from "@/components/ui/campo";
import { AreaTexto } from "@/components/ui/area-texto";
import { Filtro } from "@/components/ui/filtro";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { cx } from "@/components/ui/cx";
import {
  ATAJOS, MOTIVOS_A_ELEGIR, NOMBRE_DIA, ORDEN_DIAS, aBloques, aplicarAtajo, avisoDeHoras, copiarDia, dentroDeVigencia, desdeSugerido, diaMes, hayRestriccion,
  horasDisponibles, primeroDelMesSiguiente, rangoVisible, resumenEnPalabras, semanaVacia, validar,
  type Bloque, type EstadoBloque, type Excepcion, type Motivo, type SemanaTipo, type Ventana,
} from "@/lib/disponibilidad";
import { BarraDelDia, ESTADO_UI, type Quien } from "./barra-del-dia";
import { CalendarioFechas } from "./calendario-fechas";

/**
 * El formulario de disponibilidad: lo usa la colaboradora en «Lo mío, Mi
 * disponibilidad» y su líder o DO en Horarios cuando la registran por ella.
 * Las reglas viven en lib/disponibilidad.ts (con sus pruebas); acá solo se
 * dibujan. Lo que valida la pantalla lo vuelve a validar la base (0584).
 *
 * Todo empieza en «Puedo» y se toca solo lo que no (2026-12-27). Antes cada día
 * tenía cuatro botones y «Por horas» abría sus propios desplegables: marcar una
 * semana costaba decenas de toques. Se fue también la primera pregunta,
 * «Cualquier día y hora» o «Quiero marcar»: no marcar nada ya lo dice.
 *
 * Las fechas no arrancan vacías (CLAUDE.md, «un campo de fecha cuyo vacío
 * BLOQUEA el envío no puede arrancar en ""»).
 */

export interface EnvioDisponibilidad {
  tipo: "total" | "parcial";
  motivo: Motivo | null;
  desde: string;
  hasta: string | null;
  bloques: Bloque[];
  nota: string | null;
}

const PINCELES: readonly EstadoBloque[] = ["no_puede", "prefiere_no", "prefiere_trabajar"];
const SIGNIFICA: Record<EstadoBloque, Record<Quien, string>> = {
  no_puede: { tu: "No te ponen en ese horario.", ella: "No se la pone en ese horario." },
  prefiere_no: { tu: "Se intenta evitar, pero si falta gente te puede tocar.", ella: "Se intenta evitar, pero si falta gente le puede tocar." },
  prefiere_trabajar: { tu: "Se tiene en cuenta al armar los turnos, sin ser una promesa.", ella: "Se tiene en cuenta al armar los turnos, sin ser una promesa." },
};
const EJEMPLO: Record<Motivo, string> = {
  estudios: "Por ejemplo: clases en las tardes hasta que termine el ciclo",
  hijos: "Por ejemplo: en las tardes cuido a mi familia",
  salud: "Por ejemplo: terapia los martes. No hace falta dar detalles médicos",
  otro_trabajo: "Por ejemplo: trabajo en otro lugar los lunes en la mañana",
  otro: "Escribe el motivo",
  preferencia: "",
};

function Paso({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="flex flex-col gap-3">
      <h3 className="flex items-center gap-2 text-base font-medium">
        <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-tinta text-xs tabular-nums text-crema">{n}</span>{titulo}
      </h3>
      {children}
    </section>
  );
}

export function EditorDisponibilidad({
  inicial, ventana, jornada, quien = "tu", textoBoton, enviando, onEnviar,
}: {
  inicial?: { tipo: "total" | "parcial"; semana: SemanaTipo; excepciones: Excepcion[]; motivo: Motivo | null };
  ventana: Ventana[];
  jornada: number | null;
  quien?: Quien;
  textoBoton: string;
  enviando: boolean;
  onEnviar: (e: EnvioDisponibilidad) => void;
}) {
  const hoy = hoyLima();
  const tu = quien === "tu";
  const [pincel, setPincel] = useState<EstadoBloque>("no_puede");
  const [semana, setSemana] = useState<SemanaTipo>(inicial?.semana ?? semanaVacia());
  // Las fechas que ya pasaron no se vuelven a enviar.
  const [excepciones, setExcepciones] = useState<Excepcion[]>(() => (inicial?.excepciones ?? []).filter((x) => x.fecha >= hoy));
  const [antes, setAntes] = useState<{ semana: SemanaTipo; excepciones: Excepcion[] }[]>([]);
  // «preferencia» no se elige: la pone esta pantalla cuando no hay nada que justificar (0591).
  const [motivo, setMotivo] = useState<Motivo | null>(inicial?.motivo === "preferencia" ? null : inicial?.motivo ?? null);
  const [desde, setDesde] = useState(() => desdeSugerido(hoy));
  const [otraFecha, setOtraFecha] = useState(false);
  const [conFin, setConFin] = useState(false);
  const [hastaFecha, setHastaFecha] = useState(sumarDias(hoy, 90));
  const [nota, setNota] = useState("");

  const cambiar = (s: SemanaTipo, xs: Excepcion[]) => {
    setAntes((a) => [...a.slice(-19), { semana, excepciones }]);
    setSemana(s);
    setExcepciones(xs);
  };
  const deshacer = () => {
    const ult = antes[antes.length - 1];
    if (!ult) return;
    setSemana(ult.semana);
    setExcepciones(ult.excepciones);
    setAntes((a) => a.slice(0, -1));
  };

  const rango = rangoVisible(ventana);
  const hasta = conFin ? hastaFecha : null;
  const fechas = dentroDeVigencia(excepciones, desde, hasta);
  const bloques = aBloques(semana, fechas);
  const parcial = bloques.length > 0;
  const conRestriccion = hayRestriccion(bloques);
  const libres = horasDisponibles(semana, ventana);
  const total = horasDisponibles(semanaVacia(), ventana);
  const aviso = avisoDeHoras(libres, jornada, quien);
  const h = (x: number) => `${Number.isInteger(x) ? x : x.toFixed(1).replace(".", ",")} h`;
  const sinFinDeSemana = [6, 0].every((d) => semana[d].modo === "no_puede");
  const proximo = primeroDelMesSiguiente(hoy);
  const bloqueo = validar(semana, fechas)
    ?? (conRestriccion && !motivo ? (tu ? "Falta el paso 3: elige por qué no puedes." : "Falta el paso 3: elige el motivo.") : null)
    ?? (conRestriccion && motivo === "otro" && !nota.trim() ? "Elegiste «Otro»: escribe el motivo en el recuadro." : null)
    ?? (hasta !== null && hasta < desde ? "La fecha de fin es anterior a la de inicio." : null);

  const enviar = () => {
    if (bloqueo) return;
    onEnviar({
      tipo: parcial ? "parcial" : "total", motivo: !parcial ? null : conRestriccion ? motivo : "preferencia",
      desde, hasta, bloques, nota: nota.trim() || null,
    });
  };

  return (
    <div className="flex flex-col gap-7">
      <Paso n={1} titulo={tu ? "Tu semana normal" : "Su semana normal"}>
        <p className="text-sm text-taupe">
          {tu ? "Lo verde es «Puedo». Toca la mañana o la tarde que no puedes, o el día para marcarlo entero." : "Lo verde es «Puede». Toca la mañana o la tarde que no puede, o el día para marcarlo entero."}{" "}
          Desliza de lado para marcar horas exactas.
        </p>
        <div>
          <div role="group" aria-label="Qué estás marcando" className="flex flex-wrap gap-2">
            {PINCELES.map((p) => {
              const Icono = ESTADO_UI[p].icono;
              return (
                <Filtro key={p} activo={pincel === p} className="inline-flex min-h-11 items-center gap-1.5" onClick={() => setPincel(p)}>
                  <Icono aria-hidden className="h-3.5 w-3.5" />{ESTADO_UI[p][quien]}
                </Filtro>
              );
            })}
          </div>
          {/* Alto fijo en el teléfono: si pasa de una línea a dos, la semana se corre bajo el dedo. */}
          <p className="mt-1.5 min-h-10 text-sm text-taupe sm:min-h-0" aria-live="polite">{SIGNIFICA[pincel][quien]}</p>
        </div>

        <div>
          <div aria-hidden className="grid grid-cols-[2.75rem_1fr_2.75rem] gap-1 pb-1">
            <span className="relative col-start-2 h-4 text-xs tabular-nums text-taupe">
              {[8, 11, 14, 17, 20].filter((x) => x * 60 < rango.cierra).map((x) => (
                <span key={x} className={cx("absolute", x * 60 > rango.abre && "-translate-x-1/2")}
                  style={{ left: `${((x * 60 - rango.abre) / (rango.cierra - rango.abre)) * 100}%` }}>{x}:00</span>
              ))}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            {ORDEN_DIAS.map((d) => (
              <BarraDelDia key={d} nombre={NOMBRE_DIA[d]} corto={NOMBRE_DIA[d].slice(0, 3)} dia={semana[d]} rango={rango} pincel={pincel} quien={quien}
                alCambiar={(dia) => cambiar({ ...semana, [d]: dia }, excepciones)} alCopiar={() => cambiar(copiarDia(semana, d), excepciones)} />
            ))}
          </div>
        </div>

        <div role="group" aria-label="Atajos" className="flex flex-wrap items-center gap-2">
          {ATAJOS.map((a) => (
            <Boton key={a.valor} tamano="sm" className="min-h-9" onClick={() => cambiar(aplicarAtajo(semana, a.valor), excepciones)}>{a.label}</Boton>
          ))}
          {antes.length > 0 && (
            <Boton variante="enlace" className="ml-1 min-h-9 text-sm" onClick={deshacer}><Undo2 aria-hidden className="mr-1 inline h-3.5 w-3.5" />Deshacer</Boton>
          )}
        </div>

        {total !== null && libres !== null && (
          <div>
            <div aria-hidden className="h-2 overflow-hidden rounded-full bg-sand/60">
              <div className="h-full rounded-full bg-verde" style={{ width: `${total ? (libres / total) * 100 : 0}%` }} />
            </div>
            {!aviso && <p className="mt-1 text-sm text-taupe">
              {tu ? "Te quedan" : "Le quedan"} {h(libres)} libres de las {h(total)} que se trabajan en la semana.{jornada !== null && ` ${tu ? "Tu" : "Su"} jornada es de ${h(jornada)}.`}
            </p>}
          </div>
        )}
        {aviso && <BannerAviso variante="advertencia" role="status">{aviso}</BannerAviso>}
        {tu && sinFinDeSemana && (
          <BannerAviso variante="informativo" role="status">
            Sábado y domingo son los días en que el equipo más se necesita. Si algún fin de semana sí puedes, dilo en tu mensaje.
          </BannerAviso>
        )}
      </Paso>

      <Paso n={2} titulo="Fechas distintas (si hay)">
        <p className="text-sm text-taupe">Un examen, una cita, un viaje. Toca la fecha y márcala igual que arriba.</p>
        <CalendarioFechas semana={semana} excepciones={excepciones} desde={desde} hasta={hasta} rango={rango} pincel={pincel} quien={quien}
          alCambiar={(xs) => cambiar(semana, xs)} />
      </Paso>

      <Paso n={3} titulo={conRestriccion ? (tu ? "¿Por qué no puedes?" : "¿Por qué no puede?") : (tu ? "Tu mensaje" : "Mensaje")}>
        {conRestriccion && (
          <>
            <div role="group" aria-label="Motivo" data-campo="motivo" className="flex flex-wrap gap-2">
              {MOTIVOS_A_ELEGIR.map((m) => (
                <Filtro key={m.valor} activo={motivo === m.valor} className="min-h-11 px-4" onClick={() => setMotivo(m.valor)}>{m.label}</Filtro>
              ))}
            </div>
            <p className="text-sm text-taupe">
              {tu ? "Lo ven solo tu líder de equipo y DO. No tienes que adjuntar nada ahora: si hace falta un papel, te lo piden después."
                : "Lo ven solo su líder de equipo y DO."}
            </p>
          </>
        )}
        <AreaTexto etiqueta={conRestriccion && motivo === "otro" ? "Escribe el motivo" : `${tu ? "Cuéntalo con tus palabras" : "Detalle"} (opcional)`}
          value={nota} maxLength={300} rows={2} placeholder={conRestriccion && motivo && tu ? EJEMPLO[motivo] : undefined} onChange={(e) => setNota(e.target.value)} />
      </Paso>

      <Paso n={4} titulo="Desde cuándo">
        <div role="group" aria-label="Desde cuándo" className="flex flex-wrap gap-2">
          <Filtro activo={!otraFecha && desde === proximo} className="min-h-11" onClick={() => { setOtraFecha(false); setDesde(proximo); }}>Desde el {diaMes(proximo)}</Filtro>
          <Filtro activo={!otraFecha && desde === hoy} className="min-h-11" onClick={() => { setOtraFecha(false); setDesde(hoy); }}>Desde hoy</Filtro>
          <Filtro activo={otraFecha} className="min-h-11" onClick={() => setOtraFecha(true)}>Otra fecha</Filtro>
        </div>
        {otraFecha && <Campo etiqueta="Desde" type="date" value={desde} min={hoy} onChange={(e) => e.target.value && setDesde(e.target.value)} />}
        <div role="group" aria-label="Hasta cuándo" className="flex flex-wrap gap-2">
          <Filtro activo={!conFin} className="min-h-11" onClick={() => setConFin(false)}>Sin fecha de fin</Filtro>
          <Filtro activo={conFin} className="min-h-11" onClick={() => setConFin(true)}>Termina en una fecha</Filtro>
        </div>
        {conFin && <Campo etiqueta="Hasta" type="date" value={hastaFecha} min={desde} onChange={(e) => e.target.value && setHastaFecha(e.target.value)} />}
      </Paso>

      <div className="flex flex-col gap-3">
        <div className="rounded-control bg-hueso p-3 text-sm" aria-live="polite">
          <p className="font-medium">{tu ? "Lo que vas a enviar" : "Lo que queda registrado"}</p>
          {resumenEnPalabras(semana, fechas, quien).map((l) => <p key={l}>{l}</p>)}
          <p className="text-taupe">Desde el {diaMes(desde)}{hasta ? ` hasta el ${diaMes(hasta)}` : ""}.</p>
        </div>
        {tu && (
          <p className="text-sm text-taupe">
            Marca con honestidad: solo lo que de verdad no puedes. Con datos reales el horario sale justo para todas, y cuando a la tienda le va bien, a ti
            también. Tu disponibilidad ayuda a armar el horario; la decisión final es de tu líder de equipo o DO, cuidando a todo el equipo.
          </p>
        )}
        {bloqueo && <p className="text-sm text-rojo-profundo" role="alert">{bloqueo}</p>}
        <Boton variante="primario" className="min-h-11 self-start" cargando={enviando} disabled={!!bloqueo} onClick={enviar}>{textoBoton}</Boton>
      </div>
    </div>
  );
}
