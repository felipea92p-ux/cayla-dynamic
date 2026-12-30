"use client";

// Por qué se corrige. Se elige lo que casi siempre pasó y, si hace falta, se agrega un detalle; o se escribe directo. Lo que se guarda
// es un solo texto («Olvidó marcar: lo confirmó su líder»), que es lo que la base pide.
import { AreaTexto } from "@/components/ui/area-texto";
import { Filtro } from "@/components/ui/filtro";

export interface Motivo { opcion: string | null; detalle: string }
export const SIN_MOTIVO: Motivo = { opcion: null, detalle: "" };

export const textoDelMotivo = ({ opcion, detalle }: Motivo): string => [opcion, detalle.trim()].filter(Boolean).join(": ");
/** La base exige al menos tres letras. */
export const motivoListo = (m: Motivo): boolean => textoDelMotivo(m).length >= 3;

/** `alCambiar` recibe solo lo que cambió: quien lo usa lo suma a lo que ya había, así elegir y escribir seguido no se pisan. */
export function CampoMotivo({ opciones, valor, alCambiar, error }: {
  opciones: readonly string[]; valor: Motivo; alCambiar: (cambio: Partial<Motivo>) => void; error?: string | null;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-sm text-taupe">¿Qué pasó?</legend>
      {opciones.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {opciones.map((o) => (
            <Filtro
              key={o} activo={valor.opcion === o} className="min-h-10 flex-1 justify-center max-md:min-h-11!"
              onClick={() => alCambiar({ opcion: valor.opcion === o ? null : o })}
            >
              {o}
            </Filtro>
          ))}
        </div>
      )}
      <AreaTexto
        aria-label="Detalle del motivo" rows={1} value={valor.detalle} error={error ?? undefined}
        onChange={(e) => alCambiar({ detalle: e.target.value })}
        placeholder={valor.opcion ? "Detalle (opcional)" : opciones.length > 0 ? "O escríbelo aquí" : "Escríbelo aquí"}
      />
    </fieldset>
  );
}
