"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Check, Store, Warehouse } from "lucide-react";
import { etiquetaDePrueba, type TipoMarca } from "@cayla-dynamic/shared";
import { createTerminalSupabaseClient } from "@cayla-dynamic/database";
import { Cargando } from "@/components/cargando";
import type { RosterEntry } from "@/lib/terminal/offline-db";
import type { ClavePresencia, PresenciaCasilla } from "@/lib/terminal/presencia";
import { inicialesDe, urlPublicaFotoPerfil } from "@/lib/foto-perfil";
import {
  ConEtiqueta,
  ESTILO_PRESENCIA,
  REPOSO_PRESENCIA,
  etiquetaDePresencia,
  type EstiloPresencia,
} from "./presencia-visual";

// Estilos compartidos de la superficie clara del terminal (crema, líneas finas Sand).
//
// El radio usa los tokens con nombre de globals.css (2026-09-06): `rounded-control`
// es el mismo 8px que ya tenían 480 usos de `rounded-lg` en el resto de la casa —
// estas casillas y botones vivían en `rounded-xl` (12px), la única de las tres
// escalas del terminal que no tenía nombre. Sustitución mecánica, sin sorpresas:
// 4px menos de esquina, nada que cambie el layout.
//
// El borde y el relleno de TILE sí cambian de verdad, medidos con la fórmula de
// contraste WCAG: `border-sand` sobre `crema` daba 1.16:1 y `bg-sand/35` 1.05:1
// — muy por debajo del 3:1 que pide WCAG 1.4.11 para el límite de un control. A
// un metro de una Mac mini, eso es una nube de nombres sin nada que diga "esto
// es un botón". `border-borde-control` (globals.css, 2026-09-06: alias de taupe,
// 5.21:1 sobre crema, ya definido justo para este caso — "Campo, CampoSelect y
// Boton puedan pedir border-borde-control") reemplaza a `border-sand` acá,
// primer uso real del token. Con `bg-papel` (superficie elevada) en vez del
// mismo sand diluido, la casilla se despega del fondo aun sin tocarla. El
// hover/active mueve el BORDE a rojo, no solo la opacidad del relleno: una
// opacidad no se nota a un metro, un color sí. `cursor-pointer` explícito en
// los tres porque Tailwind v4 dejó de ponerlo solo en los `<button>` — la casa
// entera lo necesita (ver `globals.css`), pero eso no toca este archivo; acá
// se repone donde se puede.
//
// Las clases `terminal-…` son el gancho del vidrio (estilos/vidrio/terminal.css): sin su interruptor no tienen
// ninguna regla, y con él cada pieza toma su material de Retail. Nombran QUÉ es la pieza (gota, ahumado, casilla,
// hoja), no cómo se ve hoy.
const TILE =
  "terminal-gota cursor-pointer rounded-control border border-borde-control bg-papel transition-colors hover:border-rojo hover:bg-sand active:scale-95";
// La tarjeta que SÍ dice en qué punto del día está la persona: un solo botón, igual
// que la de siempre —tocar en cualquier parte marca, el ícono de la foto incluido—.
// El color lo pone `REPOSO_PRESENCIA` o, si el estado está iluminado desde la
// píldora, el del estado. Al presionar, el borde se va a rojo y la caja se encoge,
// igual que en TILE: es el feedback que se ve a un metro de la pantalla.
const CAJA_PRESENCIA =
  "terminal-casilla cursor-pointer rounded-control border-[1.5px] transition-all hover:border-rojo active:scale-95";
const BTN_PRIMARIO =
  "terminal-ahumado cursor-pointer rounded-control bg-rojo px-5 py-3 font-medium text-crema transition-colors hover:bg-rojo-profundo active:scale-95";
const BTN_SECUNDARIO =
  "terminal-gota cursor-pointer rounded-control border border-sand px-5 py-3 text-tinta transition-colors hover:bg-sand/50";
// Salidas de emergencia (Cancelar, "otra salida"): en un kiosco NINGÚN objetivo
// debería bajar de 44-48px, ni siquiera el que se toca poco — sobre todo el que
// se toca con prisa y arrepentimiento, cuando alguien tocó "Me voy" por error y
// busca cómo volver. El peso visual se mantiene bajo con el color (taupe,
// subrayado), nunca reduciendo la caja que hay que acertar con el dedo.
const BTN_ENLACE =
  "cursor-pointer min-h-12 rounded-control px-5 py-3 text-sm text-taupe underline transition-colors hover:text-tinta active:scale-95";

// Selector de sede discreto. El terminal abre en SU sede; esto deja cambiarla
// (para quien viaja entre tiendas). Si solo hay una sede visible, no se muestra.
export function SelectorSede({
  sedes,
  activa,
  onCambiar,
}: {
  sedes: Array<{ codigo: string; nombre: string }>;
  activa: string | null;
  onCambiar: (codigo: string) => void;
}) {
  if (sedes.length <= 1) return null;
  return (
    <div className="flex items-center gap-3">
      <span className="etiqueta text-taupe">Sede</span>
      <div className="terminal-pestanas flex gap-1 rounded-pildora border border-sand p-1">
        {sedes.map((s) => (
          <button
            key={s.codigo}
            type="button"
            aria-pressed={activa === s.codigo}
            onClick={() => onCambiar(s.codigo)}
            className={`cursor-pointer rounded-pildora px-4 py-1.5 text-sm transition-colors ${
              activa === s.codigo ? "bg-tinta text-crema" : "text-taupe hover:text-tinta"
            }`}
          >
            {s.nombre}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * En qué punto está la lista de personas de la sede.
 *
 * Existe porque una lista vacía significaba TRES cosas distintas y la pantalla
 * las contaba como una sola: «esta sede no tiene gente», «todavía estoy
 * cargando» y «no la pude cargar». Quien lo veía era una integrante a las ocho
 * de la mañana, justo después de un reinicio de la Mac mini o de un corte de
 * red, sin nadie de soporte al lado — y lo que leía era «Nadie en esta sede
 * todavía», o sea que se había borrado el equipo entero.
 */
export type EstadoRoster = "cargando" | "listo" | "error" | "falla";
// "error": no contestó ni el servidor ni la copia guardada (`fuente === "ninguna"`).
// "falla": algo LANZÓ en el arranque —no debería: lo que toca la red y la copia
// local ya no lanza—. Antes las dos decían «ni del servidor ni de su copia», y
// en Trujillo (2026-12-02) esa frase era falsa: el servidor sí había contestado.

export function NombreGrid({
  roster,
  estado,
  presencia,
  resaltado = null,
  onSeleccionar,
  onReintentar,
}: {
  roster: RosterEntry[];
  estado: EstadoRoster;
  /**
   * En qué punto del día está cada persona (ver `lib/terminal/presencia.ts`),
   * ya calculado. Opcional a propósito: sin él, la grilla es la de siempre —todas
   * las casillas iguales—. Quien llama lo omite mientras NO pudo confirmar el
   * estado de hoy contra el servidor: un mapa vacío significa «todavía no lo
   * sé», no «nadie ha entrado», y pintar a todo el equipo como «sin entrada»
   * sería acusar de más (el peor error de este sistema).
   */
  presencia?: Map<string, PresenciaCasilla>;
  /**
   * El estado iluminado desde la píldora de arriba: quienes lo tienen se destacan
   * y los demás se atenúan. Ilumina, no oculta —nadie pierde su nombre de la
   * pantalla—. Sin `presencia` no hace nada.
   */
  resaltado?: ClavePresencia | null;
  onSeleccionar: (persona: RosterEntry) => void;
  onReintentar: () => void;
}) {
  if (roster.length === 0) {
    // El colibrí que aletea es el estado de carga de toda la casa
    // (`components/cargando.tsx`) y no uno nuevo para el terminal: lo que
    // distingue «trabajando» de «colgado» es el movimiento, y esa pieza ya
    // existe. Un segundo spinner acá sería la copia que ese archivo cuenta
    // haber tardado meses en juntar.
    if (estado === "cargando") {
      // En `text-2xl` y no en el `text-sm` de siempre: esto se lee de pie, a un
      // metro de una Mac mini a pantalla completa, y era el único de los tres
      // estados que se había quedado en 14 px — justo el que se mira a las ocho
      // de la mañana. El tamaño es una prop del componente de la casa, no una
      // copia suya acá.
      return <Cargando texto="Cargando el equipo de la sede…" clase="font-serif text-2xl" />;
    }

    // El error no comparte texto con el vacío ni con la carga, y dice qué
    // hacer. Se llega acá con `fuente === "ninguna"` (lib/terminal/roster.ts),
    // o sea cuando NO contestó ni el servidor ni la copia local que el terminal
    // guarda para trabajar sin red: no es «hoy no vino nadie», es que esta Mac
    // no tiene la lista.
    if (estado === "error" || estado === "falla") {
      return (
        <div className="terminal-hoja flex max-w-xl flex-col items-center gap-5 text-center" data-tono="alerta">
          <span aria-hidden className="text-5xl">⚠️</span>
          <p className="font-serif text-3xl text-rojo" role="alert">
            No se pudo cargar el equipo de esta sede.
          </p>
          {/* Le dice qué hacer con su hora, no solo que hoy no puede marcar: lo
              que registra este sistema alimenta el pago, y quien lee esto está
              sola a las ocho de la mañana. Sin esa frase se va a trabajar sin
              marca de entrada y sin saber que su llegada hay que apuntarla.
              Y la máquina se llama «esta Mac» en las dos frases: cuatro líneas
              más arriba «equipo» son las personas de la sede. */}
          <p className="text-xl text-taupe">
            {estado === "falla"
              ? "Algo falló al abrir el terminal en esta Mac. Toca «Volver a intentar»: la página se vuelve a abrir."
              : "Esta Mac no pudo leer la lista, ni del servidor ni de su copia guardada. Si hay internet en la tienda, toca «Volver a intentar»."}{" "}
            Si sigue igual, hoy no se puede marcar en esta
            Mac: <strong className="text-tinta">anota tu hora de llegada y dísela a tu líder de equipo</strong>,
            que la registra desde el panel. Tus horas no se pierden.
          </p>
          <button onClick={onReintentar} className={`${BTN_PRIMARIO} py-4 text-xl`}>
            Volver a intentar
          </button>
        </div>
      );
    }

    return <p className="font-serif text-2xl text-taupe">Nadie en esta sede todavía.</p>;
  }

  return (
    // `max-w-2xl` + tope en 3 columnas eran una grilla pensada para un
    // teléfono: en un monitor de sede de 1920px la lista ocupaba un tercio de
    // la pantalla y la fila 13 caía por debajo del borde sin que nada avisara
    // que había más gente. `lg:`/`xl:` dejan que el ancho del monitor sume
    // columnas en vez de apilar filas.
    //
    // Flex y no grid (Felipe, 2026-11-03): con 6 personas en 5 columnas la
    // sexta quedaba sola a la izquierda; un flex con `justify-center` centra la
    // última fila.
    //
    // Y ANCHO FIJO, no un porcentaje: la lista vive dentro de columnas que se
    // ajustan a su contenido (`items-center`), así que un «20 % del ancho» se
    // medía contra la propia lista y cada sede salía con casillas de otro
    // tamaño —angostas con 3 personas, anchas con 12—. 12rem (192 px) es lo
    // que medía una columna de cinco en `max-w-5xl`: cinco por fila caben
    // justas (5 × 192 + 4 × 12 = 1008 ≤ 1024) y la casilla es igual en todas.
    <div className="flex w-full max-w-5xl flex-wrap content-start justify-center gap-3 [&>*]:w-40 [&>*]:shrink-0 [&>*]:grow-0 sm:[&>*]:w-48">
      {roster.map((persona) => {
        const pres = presencia?.get(persona.id);

        // Sin estado confirmado: la casilla de siempre, un solo botón, sin nada
        // que decir de nadie.
        if (!pres) {
          return (
            <button
              key={persona.id}
              onClick={() => onSeleccionar(persona)}
              className={`${TILE} terminal-casilla ${claseDePrueba(persona)} flex flex-col items-center gap-2 px-4 py-5 font-serif text-xl`}
            >
              <CintaDePrueba persona={persona} />
              <AvatarPersona persona={persona} />
              <span>
                {persona.nombres} {persona.apellidos}
              </span>
              <EtiquetaDePrueba persona={persona} />
            </button>
          );
        }

        const estilo = ESTILO_PRESENCIA[pres.clave];
        const etiqueta = etiquetaDePresencia(pres.clave);
        const nombre = `${persona.nombres} ${persona.apellidos}`;
        const encendida = resaltado === pres.clave;
        const atenuada = resaltado !== null && !encendida;
        return (
          <button
            key={persona.id}
            type="button"
            onClick={() => onSeleccionar(persona)}
            // El estado ya no se dice con una palabra en la tarjeta —lo dicen el
            // ícono de la foto y, al pasar el mouse, su etiqueta—, así que quien
            // usa lector de pantalla lo escucha acá completo.
            aria-label={`${nombre}${textoDePrueba(persona) ? `, ${textoDePrueba(persona)}` : ""}: ${etiqueta}${pres.ubicacion ? (pres.ubicacion === "almacen" ? ", en almacén" : ", en piso") : ""}, ${pres.detalle}${pres.detalle2 ? `, ${pres.detalle2}` : ""}`}
            data-encendida={encendida || undefined}
            style={encendida ? ({ "--c": estilo.tono } as CSSProperties) : undefined}
            className={`${CAJA_PRESENCIA} ${claseDePrueba(persona)} ${encendida ? estilo.iluminada : REPOSO_PRESENCIA} ${
              atenuada ? "opacity-30" : ""
            } flex flex-col items-center gap-1 px-3 pb-4 pt-5 text-center font-serif text-xl`}
          >
            <CintaDePrueba persona={persona} />
            <AvatarPersona persona={persona} presencia={estilo} etiqueta={etiqueta} ubicacion={pres.ubicacion} />
            <span className={estilo.apagada ? "text-taupe" : undefined}>{nombre}</span>
            <EtiquetaDePrueba persona={persona} />
            <span className="font-sans text-sm text-taupe">{pres.detalle}</span>
            {pres.detalle2 && <span className="font-sans text-sm text-taupe">{pres.detalle2}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** «Preselección · 2 de 3», o null si la persona no está en preselección (0539). */
function textoDePrueba(persona: RosterEntry): string | null {
  if (typeof persona.pruebaDias !== "number" || typeof persona.pruebaPlazo !== "number") return null;
  return etiquetaDePrueba({ dias_trabajados: persona.pruebaDias, dias_plazo: persona.pruebaPlazo }).texto;
}

/** ¿Está en preselección? Las dos columnas vienen juntas o no vienen (0539). */
function enPrueba(persona: RosterEntry): boolean {
  return typeof persona.pruebaDias === "number" && typeof persona.pruebaPlazo === "number";
}

/**
 * Quien está en preselección se distingue por DOS señales que no dependen del color: el borde de su tarjeta es
 * punteado y lleva una cinta «En preselección» (`CintaDePrueba`). El color solo refuerza. Las tarjetas necesitan
 * `relative` para anclar la cinta.
 */
function claseDePrueba(persona: RosterEntry): string {
  return enPrueba(persona) ? "relative border-dashed" : "";
}

/**
 * La cinta sobre el borde de la tarjeta. Usa `tinta` sobre `crema`, que se invierten juntas en el modo
 * oscuro (15.4:1 en claro, 14.1:1 en oscuro). Es decorativa para el lector de pantalla: el aria-label de la
 * tarjeta ya dice «Preselección · 2 de 3».
 */
function CintaDePrueba({ persona }: { persona: RosterEntry }) {
  if (!enPrueba(persona)) return null;
  return (
    <span
      aria-hidden
      className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-pildora bg-tinta px-3 py-0.5 font-sans text-xs font-medium text-crema"
    >
      En preselección
    </span>
  );
}

/**
 * La píldora junto al nombre (0539): «Preselección · 2 de 3». Es SIEMPRE del mismo color (pizarra sólida, 6.0:1 en
 * claro y 7.8:1 en oscuro): el avance lo dice el texto, no el tono. Ningún estado de presencia se pinta como
 * una píldora llena, así que no se confunde con el azul de la pausa ni con el ámbar del refrigerio. Y no usa
 * rojo ni ámbar a propósito: la pantalla está a la vista de todo el equipo, y «ya se pasó el plazo» es una
 * decisión de Desarrollo Organizacional que se ve en el panel, no un color que se le pone a una persona
 * delante de sus compañeras. Solo INFORMA: marcar sigue siendo tocar la casilla, sin pedir nada más.
 */
function EtiquetaDePrueba({ persona }: { persona: RosterEntry }) {
  if (typeof persona.pruebaDias !== "number" || typeof persona.pruebaPlazo !== "number") return null;
  const e = etiquetaDePrueba({ dias_trabajados: persona.pruebaDias, dias_plazo: persona.pruebaPlazo });
  return (
    <span className="rounded-pildora bg-pizarra px-2 py-0.5 font-sans text-xs font-medium text-crema">
      {e.texto}
    </span>
  );
}

/**
 * La foto que cada quien sube desde «Lo mío» (0381), o sus iniciales mientras
 * no haya subido ninguna — nunca un hueco vacío ni un ícono de imagen rota.
 * Ayuda a no tocar a la persona equivocada por apuro, sobre todo con nombres
 * parecidos, pero NO es una prueba de identidad: el terminal sigue marcando
 * sin PIN, a propósito (decisión de Felipe, jul-2026).
 */
function AvatarPersona({
  persona,
  presencia,
  etiqueta,
  ubicacion,
}: {
  persona: RosterEntry;
  presencia?: EstiloPresencia | null;
  /** La palabra del estado: es lo que sale al pasar el mouse por el ícono. */
  etiqueta?: string;
  /** Solo en tiendas, para quien está trabajando: el ícono de piso o almacén. */
  ubicacion?: "piso" | "almacen";
}) {
  // El cliente es un singleton cacheado por storageKey (client.ts): pedirlo
  // acá no crea una conexión nueva por cada tile de la grilla.
  const supabase = useMemo(() => createTerminalSupabaseClient(), []);
  const url = urlPublicaFotoPerfil(supabase, persona.fotoUrl);
  // La promesa del comentario de arriba ("nunca un hueco vacío ni un ícono de
  // imagen rota") solo se cumplía cuando `fotoUrl` era null. Sin `onError`,
  // el día en que la foto no carga —sin internet, que es justo el escenario
  // para el que existe la copia offline del roster, o porque el objeto del
  // bucket se borró— el navegador pinta su ícono de imagen rota, y desaparece
  // la ayuda para no tocar el nombre equivocado exactamente cuando el
  // terminal está funcionando de memoria.
  const [fotoFallo, setFotoFallo] = useState(false);

  // Quien ya terminó o hoy no trabaja se ve apagado: ahí no hay nada que hacer.
  const apagada = presencia?.apagada ? "opacity-50" : "";

  const foto =
    url && !fotoFallo ? (
      // eslint-disable-next-line @next/next/no-img-element -- foto de un bucket externo, no un asset local
      <img
        src={url}
        alt=""
        className={`h-full w-full rounded-pildora object-cover ${apagada}`}
        onError={() => setFotoFallo(true)}
      />
    ) : (
      <span
        className={`terminal-iniciales flex h-full w-full items-center justify-center rounded-pildora bg-sand text-lg text-taupe ${apagada}`}
      >
        {inicialesDe(persona.nombres, persona.apellidos)}
      </span>
    );

  return (
    <span className={`relative block h-14 w-14 shrink-0 ${presencia ? "mb-2" : ""}`}>
      {foto}
      {/* El ícono solo INFORMA: dice el estado, y su palabra sale al pasar el mouse.
          No es un control —tocarlo marca, como tocar cualquier parte de la tarjeta—:
          el filtro vive únicamente en la píldora de arriba. */}
      {presencia && (
        <ConEtiqueta texto={etiqueta ?? ""} className="absolute -bottom-2 -right-2">
          <InsigniaDeEstado presencia={presencia} />
        </ConEtiqueta>
      )}
      {/* Piso o almacén, en la esquina opuesta al estado (Felipe, 2026-11-03).
          Neutro a propósito: el azul ya es «en pausa», y el almacén no es una
          pausa —sigue trabajando—. Lo distinguen el ícono y su palabra. */}
      {ubicacion && (
        <ConEtiqueta texto={ubicacion === "almacen" ? "En almacén" : "En piso"} className="absolute -bottom-2 -left-2">
          <span
            className={`grid h-7 w-7 place-items-center rounded-pildora border-2 border-[var(--anillo)] ${
              ubicacion === "almacen" ? "bg-tinta text-crema" : "bg-sand text-taupe"
            }`}
          >
            {ubicacion === "almacen" ? (
              <Warehouse size={15} strokeWidth={2.5} aria-hidden />
            ) : (
              <Store size={15} strokeWidth={2.5} aria-hidden />
            )}
          </span>
        </ConEtiqueta>
      )}
    </span>
  );
}

/**
 * El círculo del estado, en la esquina de la foto. Su borde es del color del
 * FONDO de la tarjeta (`--anillo`), así que parece recortado de la foto en vez de
 * pegado encima.
 */
function InsigniaDeEstado({ presencia }: { presencia: EstiloPresencia }) {
  const Icono = presencia.Icono;
  return (
    <span
      className={`grid h-7 w-7 place-items-center rounded-pildora border-2 border-[var(--anillo)] ${presencia.punto}`}
    >
      <Icono size={15} strokeWidth={2.5} aria-hidden />
    </span>
  );
}

type OpcionSalida = { tipo: TipoMarca; motivoRequerido: boolean; label: string };

// Menú de salida asertivo: una acción principal sugerida (grande), la otra opción
// principal como secundaria, y las salidas por motivo escondidas bajo "otra salida".
//
// `neutra` cubre el caso en que NI refrigerio NI salida final tienen sentido
// ahora mismo (ej. entró hace 1h) — ver sugerirSalidaPrincipal en shared. Ahí
// se invierte qué es prominente: "otra salida" (personal/trámite/médico/otro)
// sube arriba ya expandida, y principal/secundaria bajan a enlaces chicos.
// Nada se oculta en ningún caso, solo cambia qué se ve grande.
export function SelectorSalida({
  nombre,
  principal,
  secundaria,
  otras,
  neutra = false,
  aviso,
  almacen,
  onElegir,
  onCancelar,
}: {
  nombre: string;
  principal: OpcionSalida;
  secundaria: OpcionSalida | null;
  otras: OpcionSalida[];
  neutra?: boolean;
  /**
   * Para el único caso en que este menú no es una sugerencia sino un
   * respaldo: no se pudo confirmar el estado de la persona (ver
   * `estado-dia.ts` → `confirmarEstadoPuntual`) y se le pide elegir a mano en
   * vez de arriesgar una suposición. Sin esto, la pantalla es indistinguible
   * del menú de salida de siempre, y nada explica por qué de golpe aparece
   * "Entrada" junto a las salidas.
   */
  aviso?: string;
  /**
   * «Voy a almacén» / «Vuelvo a tienda» (0580). Ausente cuando no aplica —el
   * estado de la persona no se pudo confirmar—. NO es un marcaje: va debajo de
   * refrigerio y salida final, sin moverlos de su lugar, para que nadie tenga
   * que buscar de nuevo lo que toca todos los días.
   */
  almacen?: OpcionAlmacen;
  onElegir: (tipo: TipoMarca, motivoRequerido: boolean) => void;
  onCancelar: () => void;
}) {
  const [mostrarOtras, setMostrarOtras] = useState(false);
  const botonAlmacen = almacen ? <BotonAlmacen opcion={almacen} /> : null;
  const estadoAlmacen = almacen?.estado ? (
    <p className="flex items-center gap-2 text-base text-azul" role="status">
      <span aria-hidden>▣</span>
      {almacen.estado}
    </p>
  ) : null;

  if (neutra) {
    return (
      <div className="terminal-hoja flex flex-1 flex-col items-center justify-center gap-6 p-8">
        <p className="font-serif text-2xl">{nombre}</p>
        {estadoAlmacen}
        <div className="flex w-full max-w-sm flex-col gap-3">
          {botonAlmacen}
          {otras.map((op) => (
            <button
              key={op.tipo}
              onClick={() => onElegir(op.tipo, op.motivoRequerido)}
              className={`${TILE} px-5 py-4 text-lg text-left`}
            >
              {op.label}
            </button>
          ))}
          <div className="mt-2 flex justify-center gap-4">
            <button
              onClick={() => onElegir(principal.tipo, principal.motivoRequerido)}
              className="text-sm text-taupe underline"
            >
              {principal.label}
            </button>
            {secundaria && (
              <button
                onClick={() => onElegir(secundaria.tipo, secundaria.motivoRequerido)}
                className="text-sm text-taupe underline"
              >
                {secundaria.label}
              </button>
            )}
          </div>
        </div>
        <button onClick={onCancelar} className="text-sm text-taupe underline">
          Cancelar
        </button>
      </div>
    );
  }

  return (
    <div className="terminal-hoja flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <p className="font-serif text-2xl">{nombre}</p>
      {estadoAlmacen}
      {aviso && (
        <p className="terminal-aviso max-w-sm rounded-control bg-ambar/10 px-4 py-3 text-center text-sm text-tinta" role="alert">
          {aviso}
        </p>
      )}
      <div className="flex w-full max-w-sm flex-col gap-3">
        <button
          onClick={() => onElegir(principal.tipo, principal.motivoRequerido)}
          className={`${BTN_PRIMARIO} py-5 text-xl`}
        >
          {principal.label}
        </button>
        {secundaria && (
          <button
            onClick={() => onElegir(secundaria.tipo, secundaria.motivoRequerido)}
            className={`${TILE} px-5 py-4 text-lg`}
          >
            {secundaria.label}
          </button>
        )}
        {botonAlmacen}
        {mostrarOtras ? (
          <div className="mt-1 flex flex-col gap-2">
            {otras.map((op) => (
              <button
                key={op.tipo}
                onClick={() => onElegir(op.tipo, op.motivoRequerido)}
                className={`${TILE} px-5 py-3 text-left`}
              >
                {op.label}
              </button>
            ))}
          </div>
        ) : (
          <button onClick={() => setMostrarOtras(true)} className={`mt-1 ${BTN_ENLACE}`}>
            Otra salida (personal, médico, trámite…)
          </button>
        )}
      </div>
      <button onClick={onCancelar} className={BTN_ENLACE}>
        Cancelar
      </button>
    </div>
  );
}

export interface OpcionAlmacen {
  /** «En almacén desde 12:32 · vuelves 13:32», o null si está en tienda. */
  estado: string | null;
  enAlmacen: boolean;
  onVoyAlmacen: () => void;
  onVuelvoTienda: () => void;
}

// Una sola casilla que cambia según dónde está: «Voy a almacén» o «Vuelvo a
// tienda». El terminal nunca ofrece las dos a la vez — el doble marcado se
// previene por diseño, como en los marcajes. La franja azul a la izquierda es
// el color de «almacén» en Turnos; el ícono y la palabra lo dicen sin el color.
function BotonAlmacen({ opcion }: { opcion: OpcionAlmacen }) {
  return opcion.enAlmacen ? (
    <button
      onClick={opcion.onVuelvoTienda}
      className={`${TILE} border-l-4 border-l-azul px-5 py-4 text-left text-lg`}
    >
      <span aria-hidden className="mr-2">↩</span>Vuelvo a tienda
      <span className="block text-sm text-taupe">Sigues en tu turno</span>
    </button>
  ) : (
    <button
      onClick={opcion.onVoyAlmacen}
      className={`${TILE} border-l-4 border-l-azul px-5 py-4 text-left text-lg`}
    >
      <span aria-hidden className="mr-2">▣</span>Voy a almacén
      <span className="block text-sm text-taupe">Para quedarte un rato, no para traer algo</span>
    </button>
  );
}

/** «¿Por cuánto tiempo?» — tocar una opción ya registra; no hay otra confirmación. */
export function ElegirTiempoAlmacen({
  nombre,
  duraciones,
  onElegir,
  onCancelar,
}: {
  nombre: string;
  duraciones: ReadonlyArray<{ etiqueta: string; minutos: number | null }>;
  onElegir: (minutos: number | null) => void;
  onCancelar: () => void;
}) {
  return (
    <div className="terminal-hoja flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <p className="font-serif text-2xl">{nombre}, ¿por cuánto tiempo vas al almacén?</p>
      <div className="grid w-full max-w-md grid-cols-2 gap-3">
        {duraciones.map((d) => (
          <button
            key={d.etiqueta}
            onClick={() => onElegir(d.minutos)}
            className={`${TILE} px-5 py-5 text-lg ${d.minutos === null ? "col-span-2" : ""}`}
          >
            {d.etiqueta}
            {d.minutos === null && (
              <span className="block text-sm text-taupe">Marcas «Vuelvo a tienda» al regresar</span>
            )}
          </button>
        ))}
      </div>
      <p className="text-center text-base text-taupe">Si solo vas a traer algo, no hace falta marcar.</p>
      <button onClick={onCancelar} className={BTN_ENLACE}>
        Cancelar
      </button>
    </div>
  );
}

export function FormularioMotivoOtro({
  onConfirmar,
  onCancelar,
}: {
  onConfirmar: (motivo: string) => void;
  onCancelar: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  const valido = motivo.trim().length >= 3;

  return (
    <div className="terminal-hoja flex flex-1 flex-col items-center justify-center gap-4 p-8">
      <p className="font-serif text-xl">Cuéntanos brevemente el motivo</p>
      <textarea
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        rows={3}
        className="terminal-pozo w-full max-w-sm rounded-control border border-sand bg-crema p-3 text-tinta outline-none placeholder:text-taupe/60 focus:border-taupe"
        placeholder="Ej: trámite bancario personal"
      />
      {/* La regla para habilitar "Continuar" (3 letras, línea de abajo) no se
          anunciaba en ningún lado: el botón apagado no decía qué faltaba, y
          quien escribía "ok" se quedaba mirando algo que parecía roto. */}
      <p className="-mt-2 w-full max-w-sm text-left text-sm text-taupe">
        Escribe al menos 3 letras para continuar.
      </p>
      <div className="flex gap-3">
        <button onClick={onCancelar} className={BTN_SECUNDARIO}>
          Cancelar
        </button>
        <button
          disabled={!valido}
          onClick={() => onConfirmar(motivo.trim())}
          className={`${BTN_PRIMARIO} disabled:opacity-50`}
        >
          Continuar
        </button>
      </div>
    </div>
  );
}

export function ConfirmacionToast({
  texto,
  segundosTotal,
  onConfirmar,
  onCancelar,
}: {
  texto: string;
  segundosTotal: number;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const [segundosRestantes, setSegundosRestantes] = useState(segundosTotal);
  // Arranca en el 100% del ancho y, un instante después de montar, pasa al
  // 0% con una transición CSS de `segundosTotal` segundos — el navegador
  // interpola el ancho solo, sin depender de que el re-render de cada
  // segundo caiga justo a tiempo. El paso por `requestAnimationFrame` es
  // necesario: si el 0% se pidiera en el MISMO render que el 100% inicial,
  // el navegador nunca llega a pintar el punto de partida y no hay nada que
  // animar.
  const [vaciando, setVaciando] = useState(false);
  // Desde que la marca sale —se acabó la cuenta o se tocó «Confirmar ahora»—
  // hasta que la base contesta. Dura lo que tarde la red: casi nada con buena
  // conexión, hasta el tope de 8 s (`enviar-marcaje.ts`) con una mala.
  //
  // En ese rato la pantalla seguía diciendo «Confirmando en 0s…» con «Cancelar»
  // encendido, y cancelar ya no cancelaba nada: la marca estaba guardada y
  // saliendo, la pantalla volvía a la lista como si no, y segundos después
  // aparecía un «Listo» que nadie esperaba. Una marca que la persona cree
  // haber cancelado y que igual cuenta para su pago es justo lo que este
  // terminal no puede hacer. Ahora dice lo que pasa y no ofrece lo que no puede
  // cumplir.
  const [enviando, setEnviando] = useState(false);
  const yaConfirmoRef = useRef(false);
  const confirmarUnaVez = () => {
    if (yaConfirmoRef.current) return;
    yaConfirmoRef.current = true;
    setEnviando(true);
    onConfirmar();
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => setVaciando(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (segundosRestantes <= 0) {
      confirmarUnaVez();
      return;
    }
    const t = setTimeout(() => setSegundosRestantes((s) => s - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segundosRestantes]);

  return (
    <div className="terminal-hoja flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <p className="font-serif text-3xl">{texto}</p>
      {/*
       * El reloj se DIBUJA, no se lee: antes lo único que avisaba de la
       * cuenta atrás era este mismo texto en 16px, taupe, bajo una pregunta
       * de 30px — quien duda pierde la duda contra el reloj sin darse cuenta
       * de que hay un reloj corriendo. La barra se vacía a la misma
       * velocidad con la que baja `segundosRestantes` (comparten
       * `segundosTotal`), así que la lectura visual y la numérica cuentan la
       * misma historia.
       */}
      <div className="w-full max-w-xs">
        <div className="terminal-pozo h-2 overflow-hidden rounded-pildora bg-sand" aria-hidden>
          <div
            className="h-full rounded-pildora bg-rojo"
            style={{
              width: vaciando || enviando ? "0%" : "100%",
              transition: vaciando && !enviando ? `width ${segundosTotal}s linear` : "none",
            }}
          />
        </div>
        <p className="mt-2 text-sm text-taupe" aria-live="polite">
          {enviando ? "Enviando…" : `Confirmando en ${segundosRestantes}s…`}
        </p>
      </div>
      {/* Cancelar con el mismo ancho, relleno y peso de letra que Confirmar:
          este es el único momento en que cancelar es gratis, y hasta acá
          las dos cajas medían lo mismo (`px-5 py-3` en las dos) pero
          "Confirmar ahora" ganaba con un rojo sólido contra un simple
          contorno — la única diferencia que debería quedar es esa, de
          color, no de tamaño. */}
      <div className="flex w-full max-w-xs gap-3">
        <button
          onClick={onCancelar}
          disabled={enviando}
          className={`${BTN_SECUNDARIO} flex-1 py-4 text-lg font-medium disabled:cursor-default disabled:opacity-50`}
        >
          Cancelar
        </button>
        <button
          onClick={confirmarUnaVez}
          disabled={enviando}
          className={`${BTN_PRIMARIO} flex-1 py-4 text-lg disabled:cursor-default disabled:opacity-50`}
        >
          Confirmar ahora
        </button>
      </div>
    </div>
  );
}

/**
 * La buena noticia, sobre la cabecera y sin detener a nadie (lib/terminal/ritmo.ts).
 *
 * Hasta el 2026-11-17 el «Listo» ocupaba la pantalla entera 2,5 s después de
 * cada marca: quien marcó ya se había dado la vuelta y quien venía detrás no
 * podía tocar su nombre. Ahora la lista vuelve en cuanto la base contesta y
 * esto queda arriba unos segundos.
 *
 * Tres cosas que no son adorno:
 *   · No ocupa lugar en la página (`fixed`): si empujara la grilla, las
 *     casillas se moverían bajo el dedo de la persona siguiente justo al
 *     aparecer y al irse, y un toque caería en el nombre de al lado.
 *   · Va sobre la cabecera, en su centro vacío, y no sobre la grilla: no tapa
 *     ningún nombre. Y no recibe toques (`pointer-events-none`): si en una
 *     pantalla angosta llega a tapar algo, el toque pasa a lo de abajo.
 *   · Nombra siempre a la persona: puede seguir a la vista mientras la
 *     siguiente ya está marcando, y no debe leerse como suyo.
 *
 * La mala noticia NO pasa por aquí: sigue siendo `PantallaMensaje`, entera.
 */
export function AvisoListo({ texto, detalle = null }: { texto: string; detalle?: string | null }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-40 flex justify-center px-4">
      <div
        role="status"
        aria-live="polite"
        className="terminal-listo flex max-w-3xl flex-col items-center gap-0.5 rounded-superficie border border-verde bg-papel px-5 py-2.5 text-center"
      >
        <p className="flex items-center gap-3 font-serif text-2xl text-tinta">
          <span
            aria-hidden
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-verde text-crema"
          >
            <Check size={18} strokeWidth={2.5} aria-hidden />
          </span>
          {texto}
        </p>
        {detalle && (
          <p className="flex items-center gap-2 text-lg text-azul">
            <span aria-hidden>▣</span>
            {detalle}
          </p>
        )}
      </div>
    </div>
  );
}

// Día ya cerrado (marcó salida final). En vez de un callejón sin salida, muestra su
// historial del día y ofrece reabrir si de verdad volvió a entrar.
export function PantallaCerrado({
  nombre,
  historial,
  onVolviAEntrar,
  onCancelar,
}: {
  nombre: string;
  historial: Array<{ label: string; hora: string }>;
  onVolviAEntrar: () => void;
  onCancelar: () => void;
}) {
  return (
    <div className="terminal-hoja flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <p className="font-serif text-2xl">{nombre}</p>
      {/* Tarjeta, no botón: usa `rounded-superficie` (el token de "tarjetas y
          el contenedor de Tabla"), no `rounded-control` como TILE/BTN_* de
          arriba. */}
      <div className="terminal-placa w-full max-w-sm rounded-superficie border border-sand bg-sand/25 px-5 py-4 text-left">
        <div className="etiqueta mb-2 text-taupe">Tu día de hoy</div>
        <ul className="flex flex-col gap-1.5 text-sm">
          {historial.map((h, i) => (
            <li key={i} className="flex justify-between gap-4">
              <span className="text-tinta">{h.label}</span>
              <span className="text-taupe">{h.hora}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-lg">Ya cerraste tu día. ¿Volviste a entrar?</p>
      <div className="flex w-full max-w-sm flex-col gap-3">
        <button onClick={onVolviAEntrar} className={`${BTN_PRIMARIO} py-5 text-xl`}>
          Sí, volví a entrar
        </button>
        <button onClick={onCancelar} className={BTN_SECUNDARIO}>
          No, ya me voy
        </button>
      </div>
    </div>
  );
}

// Solo aparece cuando el propio terminal ve que hoy no hay ninguna salida a
// refrigerio marcada y la persona está cerrando su día (ver 0353) — nunca en
// cada salida.
export function ConfirmarRefrigerio({
  nombre,
  onElegir,
  onCancelar,
}: {
  nombre: string;
  onElegir: (trabajoCorrido: boolean) => void;
  onCancelar: () => void;
}) {
  return (
    <div className="terminal-hoja flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <p className="font-serif text-2xl">{nombre}</p>
      <p className="max-w-sm text-lg">
        Hoy no marcaste una salida a refrigerio. ¿Trabajaste corrido, sin parar a almorzar?
      </p>
      <div className="flex w-full max-w-sm flex-col gap-3">
        <button onClick={() => onElegir(true)} className={`${BTN_PRIMARIO} py-5 text-xl`}>
          Sí, trabajé corrido
        </button>
        <button onClick={() => onElegir(false)} className={`${TILE} px-5 py-4 text-lg`}>
          No, sí almorcé — se me olvidó marcar
        </button>
      </div>
      <button onClick={onCancelar} className={BTN_ENLACE}>
        Cancelar
      </button>
    </div>
  );
}

const MOTIVOS_REENTRADA = ["Seguiré laborando", "Solicitud del equipo", "Mi turno aún no termina"];

export function MotivoReentrada({
  onElegir,
  onCancelar,
}: {
  onElegir: (motivo: string) => void;
  onCancelar: () => void;
}) {
  return (
    <div className="terminal-hoja flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <p className="font-serif text-2xl">¿Por qué volviste a entrar?</p>
      <div className="flex w-full max-w-sm flex-col gap-3">
        {MOTIVOS_REENTRADA.map((m) => (
          <button key={m} onClick={() => onElegir(m)} className={`${TILE} px-5 py-4 text-lg`}>
            {m}
          </button>
        ))}
      </div>
      <button onClick={onCancelar} className={BTN_ENLACE}>
        Cancelar
      </button>
    </div>
  );
}

/**
 * El cartel a pantalla completa. Desde el 2026-11-17 solo lo usa la MALA
 * noticia —un rechazo, una Mac sin vínculo—: la buena es `AvisoListo`, que no
 * detiene la fila (lib/terminal/ritmo.ts). El tono «ok» se conserva porque es
 * el aspecto al que vuelve esto si un día la buena noticia tiene que volver a
 * ocupar la pantalla.
 *
 * `tono` existe porque hasta el 2026-08-10 un rechazo del servidor se pintaba
 * EXACTAMENTE igual que un «Listo»: mismo tamaño, mismo color, mismos dos
 * segundos y medio. Cambiar solo el texto habría dejado el arreglo a medias —
 * en una pantalla que se limpia sola, lo que distingue una buena noticia de una
 * mala es sobre todo el color, y quien marca lo mira de reojo mientras guarda
 * el celular.
 */
export function PantallaMensaje({
  mensaje,
  tono = "ok",
  detalle = null,
}: {
  mensaje: string;
  tono?: "ok" | "alerta";
  /** Segunda línea, más discreta: hoy, «Hoy te toca almacén de … a …» al entrar (0579). */
  detalle?: string | null;
}) {
  const alerta = tono === "alerta";
  return (
    <div
      className={`terminal-hoja flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center ${alerta ? "bg-rojo/[0.06]" : ""}`}
      data-tono={alerta ? "alerta" : undefined}
    >
      {alerta && <span aria-hidden className="text-5xl">⚠️</span>}
      <p className={`font-serif text-3xl ${alerta ? "font-medium text-rojo" : ""}`} role={alerta ? "alert" : undefined}>
        {mensaje}
      </p>
      {detalle && (
        <p className="flex items-center gap-2 text-xl text-azul" role="status">
          <span aria-hidden>▣</span>
          {detalle}
        </p>
      )}
    </div>
  );
}
