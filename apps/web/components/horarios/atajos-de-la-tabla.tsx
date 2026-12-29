"use client";

// Los atajos de la semana por persona, a un toque y en la esquina de la tabla (2026-12-29, pedido de Felipe).
//
// Estaban solo dentro de la ayuda «?», y arrastrar o pegar no se adivinan mirando. El botón parpadea al entrar hasta que la persona lo abre
// una vez en ese aparato; después se queda quieto para siempre.
//
// PARPADEA AUNQUE LAS ANIMACIONES ESTÉN APAGADAS, y es la única señal que no es de espera: el panel arranca quieto, así que sin `data-senal` no lo
// vería nadie, que es justo lo que se pidió evitar. A cambio dura poco (cuatro veces, menos de cinco segundos), deja un punto fijo en su lugar, y
// calla del todo si el aparato pide menos movimiento. Lo vigila tests/vidrio-movimiento.test.ts.
//
// En una pantalla táctil no sale: ahí se toca y no hay teclas.

import { Keyboard } from "lucide-react";
import { cx } from "@/components/ui/cx";
import { Pista } from "@/components/ui/pista";
import { useFiltroGuardado } from "@/lib/admin/use-filtro-guardado";
import { useEsMac } from "@/lib/use-es-mac";

export function atajosDeLaTabla(mac: boolean): { teclas: string[]; hace: string }[] {
  const mando = mac ? "⌘" : "Ctrl";
  return [
    { teclas: ["Arrastrar"], hace: "elige varias casillas" },
    { teclas: [`${mando} clic`], hace: "suma casillas sueltas" },
    { teclas: ["Escribir"], hace: "pone la hora: 14-20:45" },
    { teclas: ["Cuadrito rojo"], hace: "arrástralo y repite lo elegido" },
    { teclas: [`${mando} C`, `${mando} V`], hace: "copia y pega, también con Excel" },
    { teclas: [`${mando} Z`], hace: "deshace" },
    { teclas: [mac ? "⌫" : "Supr"], hace: "da descanso" },
    { teclas: ["Doble clic"], hace: "abre el día: almuerzo, almacén, dejarlo fijo" },
  ];
}

export function AtajosDeLaTabla() {
  const [vistos, setVistos] = useFiltroGuardado("horarios.atajos-vistos", false);
  const mac = useEsMac();
  return (
    <span className="pointer-coarse:hidden">
      <Pista
        sobre="Atajos de la tabla" ancho={400} className={cx("relative !w-auto gap-1.5 px-2.5", !vistos && "!text-tinta")} alAbrir={() => setVistos(true)}
        boton={(
          <>
            {!vistos && <span data-senal aria-hidden className="se-hace-ver absolute inset-0 rounded-pildora" />}
            <Keyboard aria-hidden className="relative size-[18px]" strokeWidth={1.7} />
            <span className="relative text-xs font-medium">Atajos</span>
            {!vistos && <span aria-hidden className="absolute right-0.5 top-0.5 size-2 rounded-full bg-rojo" />}
          </>
        )}
      >
        <span role="list" className="grid gap-2.5 py-1">
          {atajosDeLaTabla(mac ?? false).map((a) => (
            <span role="listitem" key={a.hace} className="grid grid-cols-[8.5rem_1fr] items-baseline gap-3">
              <span className="flex gap-1.5">{a.teclas.map((t) => <kbd key={t} className="whitespace-nowrap rounded-md border border-crema/45 px-1.5 py-0.5 font-sans text-xs font-semibold">{t}</kbd>)}</span>
              <span>{a.hace}</span>
            </span>
          ))}
        </span>
      </Pista>
    </span>
  );
}
