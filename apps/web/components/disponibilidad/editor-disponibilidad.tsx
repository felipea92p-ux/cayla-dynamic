"use client";

import { useRef, useState, type ReactNode } from "react";
import { Undo2 } from "lucide-react";
import { hoyLima, sumarDias } from "@cayla-dynamic/shared";
import { Boton } from "@/components/ui/boton";
import { BotonIcono } from "@/components/ui/boton-icono";
import { Campo, CampoSelect } from "@/components/ui/campo";
import { AreaTexto } from "@/components/ui/area-texto";
import { BannerAviso } from "@/components/ui/banner-aviso";
import { Pestanas } from "@/components/ui/pestanas";
import { Pista } from "@/components/ui/pista";
import { cx } from "@/components/ui/cx";
import {
  ATAJOS, LIMITES, NOMBRE_DIA, ORDEN_DIAS, PLURAL_DIA, aBloques, aplicarAtajo, avisoDeHoras, avisosAlAprobar, avisosDelFijo, conFecha, copiarDia, dentroDeVigencia,
  diaDeFecha, diaEnPalabras, diaMes, enMeses, fechasDe, finMaximo, horasDisponibles, limiteDe, laQueRige, lista, loDeDespues, loQueVale, pisaElRelevo,
  primeroDelMesSiguiente, rangoVisible, resumenEnPalabras, semanaVacia, soltarRelevo, validar, vigenciaCorta, vigenciaInicial,
  type Bloque, type DisponibilidadInicial, type Excepcion, type Franja, type MotivoLimite, type SemanaTipo, type Ventana,
} from "@/lib/disponibilidad";
import { BarraDelDia, ComoSeMarca, type Quien } from "./barra-del-dia";
import { CalendarioFechas } from "./calendario-fechas";
import { ResumenCorto } from "./resumen-corto";

/**
 * El formulario de disponibilidad: lo usa la colaboradora en «Lo mío, Mi
 * disponibilidad» y su líder o DO en Horarios cuando la registran por ella.
 * Las reglas viven en lib/disponibilidad.ts (con sus pruebas); acá solo se
 * dibujan. Lo que valida la pantalla lo vuelve a validar la base (0584).
 *
 * Se toca solo lo que NO se puede (2026-12-29, 0656). Hasta ese día había tres
 * marcas —«No puedo», «Prefiero no» y «Prefiero trabajar»— y un motivo «Otro»: se
 * llenaba con lo que a cada quien le convenía y nadie sabía qué respetar. Ahora es
 * un límite, con uno de cuatro motivos, lo que hay que mostrar y hasta cuándo.
 *
 * Tres partes (2026-12-28): la semana, las fechas distintas y enviar. En el teléfono se ve una a la vez, porque apiladas medían casi tres
 * pantallas; con ancho de sobra van las tres juntas. Lo decide el ancho del formulario y no el de la ventana: también vive en un modal.
 * Las explicaciones van detrás de una «ⓘ». Lo que cambia una decisión —lo que falta, lo que deja de valer, si alcanzan las horas— se ve siempre.
 *
 * Las fechas no arrancan vacías (CLAUDE.md, «un campo de fecha cuyo vacío
 * BLOQUEA el envío no puede arrancar en ""»).
 */

export interface EnvioDisponibilidad {
  tipo: "total" | "parcial";
  motivo: MotivoLimite | null;
  desde: string;
  hasta: string | null;
  bloques: Bloque[];
  nota: string | null;
}

const EJEMPLO: Record<MotivoLimite, string> = {
  estudios: "Por ejemplo: clases en las tardes hasta que termine el ciclo",
  hijos: "Por ejemplo: en las tardes cuido a mi familia",
  salud: "Por ejemplo: terapia los martes. No hace falta dar detalles médicos",
  otro_trabajo: "Por ejemplo: trabajo en otro lugar los lunes en la mañana",
};

/** El turno de la mañana termina 14:15 y el de la tarde empieza 14:00: un «No puedo» que se pasa por minutos prohíbe los dos. */
const RELEVO: Record<Franja, Record<Quien, string>> = {
  manana: {
    tu: "El turno de la mañana termina un poco después de las 14:00: así tampoco te pondrían en la mañana. ¿Puedes hasta las 14:30?",
    ella: "El turno de la mañana termina un poco después de las 14:00: así tampoco se la pondría en la mañana. ¿Puede hasta las 14:30?",
  },
  tarde: {
    tu: "El turno de la tarde empieza un poco antes de las 14:30: así tampoco te pondrían en la tarde. ¿Puedes desde las 14:00?",
    ella: "El turno de la tarde empieza un poco antes de las 14:30: así tampoco se la pondría en la tarde. ¿Puede desde las 14:00?",
  },
};

type Parte = "semana" | "fechas" | "enviar";
/** La semana a la izquierda y lo demás a la derecha: las dos filas usan las mismas columnas y por eso los bordes coinciden. */
const COLUMNAS = "@2xl:grid-cols-[minmax(0,1fr)_20rem]";

export function EditorDisponibilidad({
  inicial, aprobadas = [], ventana, jornada, meses, quien = "tu", fijo = null, antesDeEnviar, trasElMotivo, textoBoton, enviando, onEnviar, onCambiarOtra,
}: {
  /** Con lo que abre: lo último que dijo. */
  inicial?: DisponibilidadInicial;
  /** Todo lo que ya tiene aprobado: sirve para decir qué vale antes de que empiece esto y qué deja de valer cuando empiece. */
  aprobadas?: readonly DisponibilidadInicial[];
  ventana: Ventana[];
  jornada: number | null;
  /** Cuántos meses dura un límite como máximo (`fn_limite_meses_maximo`). */
  meses: number;
  quien?: Quien;
  /** La casilla «Horario fijo» de quien registra por ella. */
  fijo?: boolean | null;
  /** Lo que se le pregunta a quien registra por ella: va junto al botón, no antes de lo que se vino a marcar. */
  antesDeEnviar?: ReactNode;
  /** Lo que se le pregunta a quien registra un límite por ella, según el motivo: si vio la constancia. */
  trasElMotivo?: (motivo: MotivoLimite | null) => ReactNode;
  textoBoton: string;
  enviando: boolean;
  onEnviar: (e: EnvioDisponibilidad) => void;
  /** Abrir en su lugar otra de las aprobadas. */
  onCambiarOtra?: (id: string) => void;
}) {
  const hoy = hoyLima();
  const tu = quien === "tu";
  const [semana, setSemana] = useState<SemanaTipo>(inicial?.semana ?? semanaVacia());
  // Las fechas que ya pasaron no se vuelven a enviar.
  const [excepciones, setExcepciones] = useState<Excepcion[]>(() => (inicial?.excepciones ?? []).filter((x) => x.fecha >= hoy));
  const [antes, setAntes] = useState<{ semana: SemanaTipo; excepciones: Excepcion[] }[]>([]);
  const [motivo, setMotivo] = useState<MotivoLimite | null>(inicial?.motivo ?? null);
  // Lo guardado vuelve con sus fechas; si ya empezó, se propone desde cuándo cambia.
  const [vigencia] = useState(() => vigenciaInicial(inicial, hoy));
  const [desde, setDesde] = useState(vigencia.desde);
  const proximo = primeroDelMesSiguiente(hoy);
  const [otraFecha, setOtraFecha] = useState(desde !== hoy && desde !== proximo);
  /** null = no la han tocado: se propone lo más que puede durar, y se corre con el inicio. */
  const [hastaElegida, setHastaElegida] = useState(vigencia.hasta);
  const [nota, setNota] = useState(inicial?.nota ?? "");
  const [intentos, setIntentos] = useState(0);
  /** Lo último que cambió, para quien usa lector de pantalla: una sola frase corta por toque. */
  const [dicho, setDicho] = useState("");
  /** Cuál de las tres partes se ve en el teléfono. */
  const [parte, setParte] = useState<Parte>("semana");
  const raiz = useRef<HTMLDivElement>(null);
  const ver = (p: Parte) => (parte === p ? "flex" : "hidden @2xl:flex");
  const seguir = (p: Parte) => {
    setParte(p);
    // El botón que se tocó desaparece: el teclado y la voz van a lo nuevo, y la pantalla a su comienzo.
    raiz.current?.focus({ preventScroll: true });
    raiz.current?.scrollIntoView({ block: "start" });
  };

  const cambiar = (s: SemanaTipo, xs: Excepcion[], decir: string) => {
    setDicho(decir);
    if (JSON.stringify([s, xs]) === JSON.stringify([semana, excepciones])) return;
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
    setDicho("Se deshizo lo último.");
  };
  /**
   * Cambia desde cuándo rige. Si ahora empieza antes, se traen las fechas que ya tenía aprobadas en esos días: la que las guarda se corta al
   * aprobar esta, y un examen ya aprobado se perdía por adelantar el inicio.
   */
  const empezarEl = (f: string) => {
    if (f < desde) {
      const traer = aprobadas.flatMap((a) => a.excepciones.filter((x) => x.fecha >= f && x.fecha < desde && laQueRige(aprobadas, x.fecha) === a));
      const con = (xs: Excepcion[]) => fechasDe(traer).filter((x) => !xs.some((y) => y.fecha === x)).reduce((zs, x) => conFecha(zs, x, diaDeFecha(traer, x)), xs);
      setExcepciones(con);
      setAntes((a) => a.map((h) => ({ ...h, excepciones: con(h.excepciones) })));
    }
    setDesde(f);
  };

  const rango = rangoVisible(ventana);
  const tope = finMaximo(desde, meses);
  const fin = hastaElegida ?? tope;
  const parcial = aBloques(semana, dentroDeVigencia(excepciones, desde, fin)).length > 0;
  // Sin nada marcado se quitan los límites que tenga, y eso no vence.
  const hasta = parcial ? fin : null;
  const fechas = dentroDeVigencia(excepciones, desde, hasta);
  const bloques = aBloques(semana, fechas);
  // Con nada marcado solo tiene sentido enviar si quita algo —un límite, el horario fijo— o si quien registra marca horario fijo.
  const cambiaAlgo = parcial || fijo === true || aprobadas.some((a) => a.fijo || aBloques(a.semana, a.excepciones).length > 0);
  const libres = horasDisponibles(semana, ventana);
  const aviso = avisoDeHoras(libres, jornada, quien);
  const h = (x: number) => `${Number.isInteger(x) ? x : x.toFixed(1).replace(".", ",")}\u00a0h`;
  const sinFinDeSemana = [6, 0].every((d) => semana[d].modo === "no_puede");
  // El relevo se pregunta también en las fechas: ahí nadie lo decía, y la mitad de al lado se veía verde sin poder tocarle.
  const relevos = (["manana", "tarde"] as Franja[]).map((f) => ({
    f,
    dias: ORDEN_DIAS.filter((d) => pisaElRelevo(semana[d], rango) === f),
    fechas: fechasDe(fechas).filter((x) => pisaElRelevo(diaDeFecha(fechas, x), rango, loQueVale({ semana, excepciones: fechas }, x)) === f),
  }));
  const relevo = (f: Franja, titulo: string, soltar: () => void) => (
    <BannerAviso key={f} variante="advertencia" enLinea>
      <div className="flex flex-col items-start gap-2">
        <span><b className="font-medium">{titulo}.</b> {RELEVO[f][quien]}</span>
        <Boton tamano="sm" className="min-h-11 @2xl:min-h-9" onClick={soltar}>{f === "manana" ? "Sí, hasta las 14:30" : "Sí, desde las 14:00"}</Boton>
      </div>
    </BannerAviso>
  );
  const nueva = { semana, excepciones: fechas, desde, hasta };
  // De la que está cambiando, lo que deja de valer se dice solo si la deja vacía: lo demás lo acaba de quitar ella misma.
  const quita = [...avisosAlAprobar(aprobadas, nueva, hoy, quien, parcial ? inicial?.id : undefined), ...avisosDelFijo(aprobadas, nueva, hoy, fijo)];
  const despues = loDeDespues(aprobadas, nueva, quien);
  const mandado = !parcial && inicial && !aprobadas.some((a) => a.id === inicial.id)
    && aBloques(inicial.semana, inicial.excepciones.filter((x) => x.fecha >= hoy)).length > 0 ? inicial : null;
  const sinCambios = antes.length === 0 && nota === (inicial?.nota ?? "") && motivo === (inicial?.motivo ?? null) && desde === vigencia.desde && hastaElegida === vigencia.hasta;
  const faltaMotivo = parcial && !motivo;
  const bloqueo = validar(semana, fechas)
    ?? (cambiaAlgo ? null : tu ? "Marca qué días u horas no puedes. Si puedes siempre, no hace falta enviar nada." : "Marca qué días u horas no puede. Si puede siempre, no hace falta registrar nada.")
    ?? (faltaMotivo ? (tu ? "Falta elegir por qué no puedes." : "Falta elegir por qué no puede.") : null)
    ?? (hasta !== null && hasta < desde ? "La fecha de fin es anterior a la de inicio." : null)
    ?? (hasta !== null && hasta > tope ? `Un límite dura ${enMeses(meses)} como máximo: hasta el ${diaMes(tope)}. Después se renueva.` : null);

  const enviar = () => {
    if (bloqueo) {
      setIntentos((n) => n + 1);
      if (faltaMotivo) {
        const campo = raiz.current?.querySelector<HTMLElement>('[data-campo="motivo"]');
        campo?.focus({ preventScroll: true });
        campo?.scrollIntoView({ block: "center" });
      }
      return;
    }
    onEnviar({ tipo: parcial ? "parcial" : "total", motivo: parcial ? motivo : null, desde, hasta, bloques, nota: nota.trim() || null });
  };

  // Siempre en su sitio, apagado si no hay qué deshacer: apareciendo y desapareciendo movería lo de al lado.
  const botonDeshacer = <BotonIcono etiqueta="Deshacer" icono={<Undo2 aria-hidden />} tamano="lg" disabled={antes.length === 0} className="disabled:opacity-30" onClick={deshacer} />;
  const siguiente = (p: Parte) => <Boton variante="primario" className="min-h-11 w-full @2xl:hidden" onClick={() => seguir(p)}>Siguiente</Boton>;
  const preguntas = (cuales: "dias" | "fechas") => relevos.filter((r) => r[cuales].length > 0).length;

  return (
    <div ref={raiz} tabIndex={-1} className="@container scroll-mt-20 outline-none">
      <p role="status" className="sr-only">{dicho}</p>
      <div className="mb-3 @2xl:hidden">
        <Pestanas etiqueta="Partes de la disponibilidad" enBarra activa={parte} alElegir={setParte} className="[&>button]:min-h-11 [&>button]:flex-1 [&>button]:justify-center @max-[17rem]:[&>button]:px-2! @max-[17rem]:[&>button]:tracking-normal!"
          pestanas={[
            { clave: "semana", texto: "Semana", aviso: preguntas("dias") },
            { clave: "fechas", texto: "Fechas", aviso: preguntas("fechas") },
            { clave: "enviar", texto: tu ? "Enviar" : "Registrar" },
          ]} />
      </div>

      <div className={cx("grid gap-x-8", COLUMNAS)}>
        <section aria-label={tu ? "Tu semana normal" : "Su semana normal"} className={cx(ver("semana"), "min-w-0 flex-col gap-3")}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="hidden text-base font-medium @2xl:block">{tu ? "Tu semana normal" : "Su semana normal"}</h3>
              <p className="flex items-center text-sm text-taupe">Toca o desliza lo que no {tu ? "puedes" : "puede"}<ComoSeMarca quien={quien} /></p>
            </div>
            {botonDeshacer}
          </div>

          <div>
            <div aria-hidden className="grid grid-cols-[2.75rem_1fr_2.75rem] gap-1 pb-1">
              <span className="relative col-start-2 h-4 text-xs tabular-nums text-taupe">
                {[8, 11, 14, 17, 20].filter((x) => x * 60 < rango.cierra).map((x) => (
                  <span key={x} className={cx("absolute", x * 60 > rango.abre && "-translate-x-1/2", x === 11 && "hidden @[17rem]:block")}
                    style={{ left: `${((x * 60 - rango.abre) / (rango.cierra - rango.abre)) * 100}%` }}>{x}:00</span>
                ))}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              {ORDEN_DIAS.map((d) => (
                <BarraDelDia key={d} nombre={NOMBRE_DIA[d]} corto={NOMBRE_DIA[d].slice(0, 3)} dia={semana[d]} rango={rango} quien={quien}
                  alCambiar={(dia) => cambiar({ ...semana, [d]: dia }, excepciones, `${NOMBRE_DIA[d]}: ${diaEnPalabras(dia, quien)}`)}
                  alCopiar={() => cambiar(copiarDia(semana, d), excepciones, `Todos los días: ${diaEnPalabras(semana[d], quien)}`)} />
              ))}
            </div>
          </div>

          <div role="group" aria-label="Atajos" className="grid grid-cols-2 gap-1.5 @[17rem]:grid-cols-4 @2xl:flex">
            {ATAJOS.map((a) => {
              const nombre = (!tu && a.deElla) || a.label;
              return <Boton key={a.valor} tamano="sm" className="min-h-11 px-1 leading-tight @2xl:min-h-9 @2xl:px-3" onClick={() => cambiar(aplicarAtajo(semana, a.valor), excepciones, `${nombre}.`)}>{nombre}</Boton>;
            })}
          </div>

          {relevos.map(({ f, dias }) => dias.length > 0 && relevo(f, `Los ${lista(dias.map((d) => PLURAL_DIA[d]))}`,
            () => cambiar({ ...semana, ...Object.fromEntries(dias.map((d) => [d, soltarRelevo(semana[d])])) }, excepciones, "Cambiado.")))}
          {aviso ? <BannerAviso variante="advertencia" enLinea>{aviso}</BannerAviso> : libres !== null && (
            <p className="text-sm text-taupe">
              {tu ? "Puedes" : "Puede"} {h(libres)} a la semana{jornada !== null && ` (${tu ? "tu" : "su"} jornada: ${h(jornada)})`}.
            </p>
          )}
          {tu && sinFinDeSemana && (
            <BannerAviso variante="informativo" enLinea>El fin de semana es cuando más se necesita al equipo. Si alguno sí puedes, escríbelo en «Tu mensaje».</BannerAviso>
          )}
          {siguiente("fechas")}
        </section>

        <section aria-label="Fechas distintas" className={cx(ver("fechas"), "min-w-0 flex-col gap-3")}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="hidden text-base font-medium @2xl:block">Fechas distintas</h3>
              <p className="text-sm text-taupe">¿Un examen, una cita? Toca la fecha.</p>
            </div>
            <span className="@2xl:hidden">{botonDeshacer}</span>
          </div>
          <CalendarioFechas semana={semana} excepciones={excepciones} aprobadas={aprobadas} hoy={hoy} desde={desde} hasta={hasta} rango={rango} quien={quien}
            alEmpezar={(f) => { setOtraFecha(f !== hoy && f !== proximo); empezarEl(f); }}
            // Con cambios hechos no se ofrece: abrir la otra los perdería.
            alCambiarOtra={sinCambios ? onCambiarOtra : undefined} cambiando={inicial?.id}
            alCambiar={(xs, f) => cambiar(semana, xs, `${diaMes(f)}: ${diaEnPalabras(loQueVale({ semana, excepciones: xs }, f), quien)}`)} />
          {relevos.map(({ f, fechas: fs }) => fs.length > 0 && relevo(f, `El ${lista(fs.map(diaMes))}`,
            () => cambiar(semana, fs.reduce((xs, x) => conFecha(xs, x, soltarRelevo(diaDeFecha(xs, x))), excepciones), "Cambiado.")))}
          {siguiente("enviar")}
        </section>
      </div>

      <section aria-label={tu ? "Enviar" : "Registrar"} className={cx(ver("enviar"), "flex-col @2xl:mt-5 @2xl:border-t @2xl:border-sand @2xl:pt-4")}>
        <div className={cx("grid gap-x-8 gap-y-4", COLUMNAS)}>
          <div className="flex min-w-0 flex-col gap-4">
            {parcial && (
              <div className="flex flex-col gap-1.5">
                <h3 className="flex items-center text-base font-medium">
                  {tu ? "¿Por qué no puedes?" : "¿Por qué no puede?"}
                  <Pista sobre="el motivo">
                    {tu ? "Lo ven solo tu líder de equipo y DO. La constancia se muestra; no se sube ni se guarda." : "Lo ven solo su líder de equipo y DO."} Una preferencia no es un límite: se conversa.
                  </Pista>
                </h3>
                <CampoSelect aria-label={tu ? "Por qué no puedes" : "Por qué no puede"} data-campo="motivo" error={intentos > 0 && !motivo ? "Falta elegirlo" : undefined}
                  value={motivo ?? ""} onChange={(e) => setMotivo((e.target.value || null) as MotivoLimite | null)}>
                  <option value="">Elige un motivo</option>
                  {LIMITES.map((m) => <option key={m.valor} value={m.valor}>{m.label}</option>)}
                </CampoSelect>
                {tu && motivo && <p className="text-sm">{limiteDe(motivo)?.pide}</p>}
                {trasElMotivo && <div className="mt-2 text-sm">{trasElMotivo(motivo)}</div>}
              </div>
            )}
            {antesDeEnviar}
            <AreaTexto etiqueta={`${tu ? "Tu mensaje" : "Mensaje"} (opcional)`} data-campo="mensaje"
              value={nota} maxLength={300} rows={2} placeholder={parcial && motivo && tu ? EJEMPLO[motivo] : undefined} onChange={(e) => setNota(e.target.value)} />
            {tu && (
              <p className="text-sm text-taupe">
                Marca solo lo que de verdad no puedes. Decide tu líder de equipo o DO.
                <Pista sobre="cómo se decide">
                  Con datos reales el horario sale justo para todas. Un límite aprobado ayuda a armarlo; la decisión final es de tu líder de equipo o DO, cuidando
                  a todo el equipo. Revisa siempre tus turnos.
                </Pista>
              </p>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              <CampoSelect etiqueta="Empieza" value={otraFecha ? "otra" : desde === hoy ? "hoy" : "proximo"}
                onChange={(e) => {
                  const v = e.target.value;
                  setOtraFecha(v === "otra");
                  if (v !== "otra") empezarEl(v === "hoy" ? hoy : proximo);
                }}>
                <option value="proximo">El {diaMes(proximo)}</option>
                <option value="hoy">Hoy</option>
                <option value="otra">Otra fecha</option>
              </CampoSelect>
              {/* Nace con lo más que puede durar, y se corre con el inicio: vacía, no dejaría enviar (CLAUDE.md). */}
              {parcial && (
                <Campo etiqueta="Termina" type="date" className="min-w-0" value={fin} min={desde} max={tope} onChange={(e) => e.target.value && setHastaElegida(e.target.value)} />
              )}
              {otraFecha && <Campo etiqueta="Desde" type="date" className="min-w-0" value={desde} min={hoy} onChange={(e) => e.target.value && empezarEl(e.target.value)} />}
              {parcial && <p className="col-span-2 text-sm text-taupe">Hasta {enMeses(meses)}. Si {tu ? "sigues" : "sigue"} igual, se renueva.</p>}
            </div>
            <div className="rounded-control bg-hueso p-3 text-sm">
              <p className="mb-1 flex flex-wrap justify-between gap-x-3 text-taupe"><span>{tu ? "Vas a enviar" : "Queda registrado"}</span><span>{vigenciaCorta(desde, hasta)}</span></p>
              <ResumenCorto semana={semana} excepciones={fechas} quien={quien} />
              {despues && <p className="mt-1 text-taupe">{despues}</p>}
            </div>
            {(quita.length > 0 || mandado) && (
              <BannerAviso variante="advertencia" enLinea>
                {mandado && <p>{tu ? "Vas a quitar lo que mandaste" : "Se quita lo que mandó"}: «{resumenEnPalabras(mandado.semana, mandado.excepciones, quien).join(" ")}»</p>}
                {quita.map((q) => <p key={q}>{q}</p>)}
              </BannerAviso>
            )}
            {/* El botón no se apaga: al tocarlo lleva a lo que falta. Apagado no dice por qué, y con teclado ni se llega a él. */}
            <Boton variante="primario" className="min-h-11 w-full" cargando={enviando} aria-describedby={bloqueo ? "disponibilidad-falta" : undefined} onClick={enviar}>{textoBoton}</Boton>
            {/* Va después del botón y se dibuja aunque esté vacío: con el botón de último, la ventana de la líder lo deja flotando (`buscarPie`) y
                tapaba la fecha «Hasta», el resumen y lo que deja de valer, que es justo lo que se lee antes de aprobar. */}
            <p key={intentos} id="disponibilidad-falta" role={intentos ? "alert" : undefined} className={cx("text-sm empty:hidden", intentos ? "text-rojo-profundo" : "text-taupe")}>{bloqueo}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
