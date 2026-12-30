"use client";

// Los módulos que revisa la Bandeja: cuánto tiene cada uno y, al tocarlo, solo lo suyo (decidido con Felipe el 2026-12-30, sobre tres dibujos).
//
// Dos formas de lo mismo, según el ancho que le quede a la pantalla (no el de la ventana: el menú abierto ocupa 272 px):
//   · Una columna a la izquierda de la lista, por área, como las carpetas de un correo. Se queda a la vista al bajar.
//   · Donde no entran las dos (teléfono, tableta), una fila que se desliza, con lo que está al día al final.
// Se dibujan las dos y el CSS deja una: la otra no existe para el teclado ni para el lector de pantalla (`display: none`).

import { Check, type LucideIcon } from "lucide-react";
import { cx } from "@/components/ui/cx";
import { Filtro } from "@/components/ui/filtro";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { areasDeLaBandeja, primeroLoPendiente, type CuentaDeModulo } from "@/lib/admin/bandeja-areas";
import type { ModuloBandeja } from "@/lib/admin/bandeja-fuentes";
import { ETIQUETA_MODULO } from "@/lib/admin/bandeja-fuentes";
import { interruptoresVidrio } from "@/lib/vidrio";

interface DeUnModulo { etiqueta: string; Icon: LucideIcon; cuenta: CuentaDeModulo; activo: boolean; onClick: () => void }

const tituloDe = ({ etiqueta, cuenta, activo }: DeUnModulo) =>
  cuenta.estado === "al_dia" ? `${etiqueta}: nada pendiente` : activo ? "Ver todo" : `Ver solo ${etiqueta}`;

/** Lo que hay que saber además del número. «Sin urgencia» no se escribe: es lo normal, y repetido trece veces tapaba lo que sí urge. */
function Aviso({ cuenta: { estado, vencidos, hoy }, activo }: { cuenta: CuentaDeModulo; activo: boolean }) {
  // Elegido, el fondo es oscuro: la letra se hereda del botón.
  const tono = (clase: string) => cx("whitespace-nowrap text-xs", !activo && clase);
  if (estado === "fallo") return <span className={tono("font-medium text-rojo-profundo")}>No se pudo cargar</span>;
  if (estado === "vencido") return <span className={tono("font-medium text-rojo-profundo")}>{vencidos} vencido{vencidos === 1 ? "" : "s"}</span>;
  if (estado === "hoy") return <span className={tono("font-medium text-ambar")}>{hoy} para hoy</span>;
  if (estado === "al_dia") return <span className={cx(tono("text-verde"), "inline-flex items-center gap-1")}><Check className="size-3.5" aria-hidden />Al día</span>;
  return null;
}

/** Un renglón de la placa: el número siempre en la misma columna, para compararlos de un vistazo. */
function Renglon(m: DeUnModulo) {
  const { etiqueta, Icon, cuenta, activo, onClick } = m;
  const apagado = cuenta.estado === "al_dia" && !activo;
  return (
    <Filtro forma="renglon" activo={activo} title={tituloDe(m)} onClick={onClick}>
      <Icon className={cx("size-4 shrink-0", !activo && "text-taupe")} aria-hidden />
      {/* «No se pudo cargar» no entra al lado del nombre: baja a su propia línea. */}
      <span className={cx("flex min-w-0 flex-1 items-center gap-x-2", cuenta.estado === "fallo" ? "flex-col items-start" : "justify-between")}>
        <span className={cx("whitespace-nowrap", apagado && "font-normal text-taupe")}>{etiqueta}</span>
        <Aviso cuenta={cuenta} activo={activo} />
      </span>
      {(cuenta.estado !== "al_dia" && cuenta.estado !== "fallo") && (
        <span className="min-w-6 text-right text-base font-semibold tabular-nums">{cuenta.n}</span>
      )}
    </Filtro>
  );
}

function EnLaFila(m: DeUnModulo) {
  const { etiqueta, Icon, cuenta, activo, onClick } = m;
  return (
    <Filtro activo={activo} title={tituloDe(m)} onClick={onClick}
      className={cx("flex items-center gap-2 pointer-coarse:min-h-11", cuenta.estado === "al_dia" && !activo && "border-dashed")}>
      <Icon className={cx("size-4 shrink-0", !activo && "text-taupe")} aria-hidden />
      <span>{etiqueta}</span>
      {cuenta.estado !== "al_dia" && cuenta.estado !== "fallo" && <span className="text-base tabular-nums">{cuenta.n}</span>}
      <Aviso cuenta={cuenta} activo={activo} />
    </Filtro>
  );
}

export function ModulosDeLaBandeja({
  modulos, iconos, cuentaDe, todo, iconoTodo, elegido, onElegir,
}: {
  /** Los que esta persona puede ver, también los que están en cero. */
  modulos: readonly ModuloBandeja[];
  iconos: Record<ModuloBandeja, LucideIcon>;
  cuentaDe: (m: ModuloBandeja) => CuentaDeModulo;
  todo: CuentaDeModulo;
  iconoTodo: LucideIcon;
  /** `null` = todo. */
  elegido: ModuloBandeja | null;
  onElegir: (m: ModuloBandeja | null) => void;
}) {
  const deTodo: DeUnModulo = { etiqueta: "Todo", Icon: iconoTodo, cuenta: todo, activo: elegido === null, onClick: () => onElegir(null) };
  const de = (m: ModuloBandeja): DeUnModulo => ({
    etiqueta: ETIQUETA_MODULO[m], Icon: iconos[m], cuenta: cuentaDe(m), activo: elegido === m, onClick: () => onElegir(elegido === m ? null : m),
  });
  const areas = areasDeLaBandeja(modulos);
  const enFila = primeroLoPendiente(areas.flatMap((a) => a.modulos), (m) => cuentaDe(m).estado);

  return (
    <>
      <div role="group" aria-label="Qué módulo ver"
        className={cx("flex gap-2 overflow-x-auto pb-2 pt-1 @[55rem]/bandeja:hidden", interruptoresVidrio().panel && "vidrio-riel")}>
        <EnLaFila {...deTodo} />
        {enFila.map((m) => <EnLaFila key={m} {...de(m)} />)}
      </div>

      {/* El alto máximo es por las pantallas bajas: pegada arriba, lo que no cabe no se podría alcanzar. */}
      <TarjetaInfo como="section" aria-label="Qué módulo ver"
        className="sticky top-20 hidden max-h-[calc(100dvh-6rem)] overflow-y-auto px-2 py-2 sm:px-2 sm:py-2 @[55rem]/bandeja:block">
        <Renglon {...deTodo} />
        {areas.map((a) => (
          <div key={a.area} role="group" aria-label={a.area} className="mt-3">
            <p className="px-2.5 pb-1 text-xs text-taupe" aria-hidden>{a.area}</p>
            {a.modulos.map((m) => <Renglon key={m} {...de(m)} />)}
          </div>
        ))}
      </TarjetaInfo>
    </>
  );
}
