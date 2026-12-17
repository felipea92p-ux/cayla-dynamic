// El plazo en meses con un toque, para no tener que escribir la fecha de fin: escribiéndola a mano salió un
// 31 de junio, que no existe, y el contrato no se podía guardar. Lo usan el formulario de contratos y Renovaciones.
import { Filtro } from "@/components/ui/filtro";
import { PLAZOS_EN_MESES } from "@/lib/admin/renovaciones";

export function PlazoEnMeses({
  valor,
  alElegir,
  etiqueta,
}: {
  /** El plazo puesto, o `null` si las fechas no forman ninguno de los ofrecidos. */
  valor: number | null;
  alElegir: (meses: number) => void;
  /** Para el lector de pantalla: de quién o de qué es el plazo. */
  etiqueta: string;
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-1.5">
      {PLAZOS_EN_MESES.map((m) => (
        <Filtro key={m} activo={valor === m} onClick={() => alElegir(m)}>
          {m} meses
        </Filtro>
      ))}
    </div>
  );
}
