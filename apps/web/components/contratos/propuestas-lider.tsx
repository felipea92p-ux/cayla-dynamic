"use client";

// La líder de equipo propone renovar o no a quien le vence el contrato en 60 días. No ve sueldos ni el contrato:
// `fn_renovaciones_de_mi_sede` no los entrega. Sin nadie a quien proponer, no dibuja nada.
import { useCallback, useEffect, useMemo, useState } from "react";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { AreaTexto } from "@/components/ui/area-texto";
import { Boton } from "@/components/ui/boton";
import { TarjetaInfo } from "@/components/ui/tarjeta-info";
import { useToast } from "@/components/toast";
import { mensajeDeError } from "@/lib/admin/mensaje-error";
import { formatearFecha } from "@/lib/admin/contrato-texto";

type Fila = { persona_id: string; persona: string; cargo: string | null; vence: string; propuesta: boolean | null; propuesta_motivo: string | null };

export function PropuestasLider() {
  const supabase = useMemo(() => createAdminSupabaseClient(), []);
  const { avisar } = useToast();
  const [filas, setFilas] = useState<Fila[]>([]);
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    const { data } = await supabase.rpc("fn_renovaciones_de_mi_sede");
    setFilas((data as Fila[] | null) ?? []);
  }, [supabase]);

  useEffect(() => {
    void Promise.resolve().then(cargar);
  }, [cargar]);

  async function proponer(f: Fila, propone: boolean) {
    setOcupado(true);
    const { error } = await supabase.rpc("fn_renovacion_proponer", {
      p_persona: f.persona_id,
      p_propone: propone,
      p_motivo: motivos[f.persona_id] ?? f.propuesta_motivo ?? "",
    });
    if (error) avisar("error", mensajeDeError(error, "guardar tu propuesta"));
    else {
      avisar("ok", "Propuesta enviada. Desarrollo Organizacional decide.");
      await cargar();
    }
    setOcupado(false);
  }

  if (filas.length === 0) return null;

  return (
    <TarjetaInfo como="section" titulo="Contratos de tu equipo que vencen" className="mb-6">
      <ul className="space-y-3">
        {filas.map((f) => (
          <li key={f.persona_id} className="space-y-2 border-t border-sand pt-3 first:border-0 first:pt-0">
            <p className="text-sm">
              <span className="font-medium">{f.persona}</span> · vence el {formatearFecha(f.vence)}
              {f.propuesta !== null && <span className="text-taupe"> · propusiste {f.propuesta ? "renovar" : "no renovar"}</span>}
            </p>
            <AreaTexto
              rows={1}
              aria-label={`Motivo sobre ${f.persona}`}
              placeholder="Por qué, en una línea"
              value={motivos[f.persona_id] ?? f.propuesta_motivo ?? ""}
              onChange={(e) => setMotivos({ ...motivos, [f.persona_id]: e.target.value })}
            />
            <div className="flex gap-2">
              <Boton tamano="sm" disabled={ocupado} onClick={() => proponer(f, true)}>Propongo renovar</Boton>
              <Boton variante="secundario" tamano="sm" disabled={ocupado} onClick={() => proponer(f, false)}>No propongo</Boton>
            </div>
          </li>
        ))}
      </ul>
    </TarjetaInfo>
  );
}
