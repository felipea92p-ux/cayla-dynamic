import { Check, TriangleAlert } from "lucide-react";
import { TIPO_MARCA_LABELS, type TipoMarca } from "@cayla-dynamic/shared";
import { cx } from "@/components/ui/cx";
import type { asiQueda } from "@/lib/admin/asi-queda";
import { horaDeMarca } from "@/lib/admin/hora-de-marca";
import { laMarca } from "@/lib/admin/problema-del-dia";
import { IconoDeMarca } from "./icono-de-marca";

/** El día en chico, con el cambio ya puesto, y si así cuadra. Reemplaza al «Antes / Después»: se ve la marca entre sus vecinas. */
export function AsiQuedaElDia({ resultado, horaAnterior, falta }: {
  resultado: ReturnType<typeof asiQueda>;
  horaAnterior: string | null;
  /** La marca que seguiría faltando para cerrar el día: en orden no es lo mismo que completo. */
  falta: TipoMarca | null;
}) {
  const { pasos, problema, completo, quedan } = resultado;
  const pendiente = problema ? `Todavía no cuadra: ${problema.corto.toLocaleLowerCase("es")}`
    : quedan.length === 0 ? "El día queda sin marcas"
    : falta ? `Todavía falta ${laMarca(falta)}` : null;
  return (
    <div className="rounded-control border border-sand px-3 py-3">
      <p className="mb-3 text-xs text-taupe">Así queda el día</p>
      <ol className="flex flex-wrap justify-center gap-y-3">
        {pasos.map((p, i) => {
          const cambia = p.estado === "cambia";
          const fuera = p.estado === "se_anula";
          return (
            <li key={p.clave} title={TIPO_MARCA_LABELS[p.tipo]} className="relative flex w-[4.25rem] flex-col items-center gap-1 text-center">
              {i > 0 && <span aria-hidden className="absolute left-0 top-[13px] h-0.5 w-[calc(50%-20px)] bg-sand" />}
              {i < pasos.length - 1 && <span aria-hidden className="absolute right-0 top-[13px] h-0.5 w-[calc(50%-20px)] bg-sand" />}
              <IconoDeMarca chico tipo={p.tipo} senal={p.marca === null ? "falta" : fuera ? "anulada" : "normal"} />
              <span className="sr-only">{TIPO_MARCA_LABELS[p.tipo]}{fuera ? ", se anula" : cambia ? ", la que cambia" : ""}</span>
              <span className={cx("text-sm tabular-nums leading-tight", cambia ? "font-semibold text-tinta" : "text-taupe", fuera && "line-through")}>
                {p.marca ? horaDeMarca(p.marca.timestamp_marca) : "--:--"}
              </span>
              {cambia && horaAnterior && completo && <s className="text-xs leading-tight text-taupe">{horaAnterior}</s>}
            </li>
          );
        })}
      </ol>
      {completo && (
        <p aria-live="polite" className={cx("mt-3 flex items-center justify-center gap-1.5 text-xs font-medium", pendiente ? "text-ambar" : "text-verde")}>
          {pendiente ? <TriangleAlert size={13} strokeWidth={2} aria-hidden /> : <Check size={13} strokeWidth={2.5} aria-hidden />}
          {pendiente ?? "Las marcas quedan en orden"}
        </p>
      )}
    </div>
  );
}
