"use client";

// El historial de correcciones de una persona, en el panel lateral. Se pide al abrirlo, no al elegir a la persona: la mayoría de
// las veces se corrige un día sin mirarlo, y eran dos consultas por cada nombre que se tocaba.
import { useCallback, useEffect, useState } from "react";
import {
  CAMPOS_DE_MARCAJE, TEMA_AUDITORIA_LABELS, TZ_LIMA, anioLima, esCampoDeMarcaje, fechaLima, temaDeCampo,
} from "@cayla-dynamic/shared";
import { createAdminSupabaseClient } from "@cayla-dynamic/database";
import { Cargando } from "@/components/cargando";
import { Boton } from "@/components/ui/boton";
import { Filtro } from "@/components/ui/filtro";
import { Insignia } from "@/components/ui/insignia";
import { describirCambio, type Auditoria } from "@/lib/admin/historial-correcciones";

const POR_VEZ = 30;

// Sello de auditoría: cuándo se hizo el cambio (fecha corta + hora Lima).
//
// Con la misma regla del año que `diaTextoLima`, y por el mismo motivo: la fila
// enfrenta dos fechas —el día del marcaje corregido y el día en que alguien lo
// corrigió— y dejar el año en una sola vuelve ambigua justamente a la que dice
// cuándo se tocó la planilla.
function selloLima(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const formato: Intl.DateTimeFormatOptions = { timeZone: TZ_LIMA, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true };
  if (Number(fechaLima(d).slice(0, 4)) !== anioLima()) formato.year = "numeric";
  return new Intl.DateTimeFormat("es-PE", formato).format(d);
}

export function HistorialDePersona({ personaId, nombrePorId }: { personaId: string; nombrePorId: ReadonlyMap<string, string> }) {
  // Por defecto, solo lo que esta pantalla corrige. El resto —horario, contrato, educación…— comparte tabla pero responde otras
  // preguntas: se cuenta aparte y se ve con «Todo». No se esconde: un cambio de horario explica por qué cambió la hora esperada.
  const [vista, setVista] = useState<"marcajes" | "todo">("marcajes");
  const [limite, setLimite] = useState(POR_VEZ);
  const [datos, setDatos] = useState<{ filas: Auditoria[]; otros: number } | null>(null);
  const [fallo, setFallo] = useState(false); // para no confundir «sin correcciones» con «no cargó»

  const cargar = useCallback(async () => {
    const supabase = createAdminSupabaseClient();
    // Columnas planas, sin embeds: el schema cache está trabado para varias relaciones.
    let consulta = supabase.from("correcciones_auditoria")
      .select("id, campo_modificado, valor_anterior, valor_nuevo, corregido_at, motivo, corregido_por")
      .eq("persona_id", personaId);
    if (vista === "marcajes") consulta = consulta.in("campo_modificado", [...CAMPOS_DE_MARCAJE]);
    const [{ data, error }, otros] = await Promise.all([
      consulta.order("corregido_at", { ascending: false }).limit(limite),
      supabase.from("correcciones_auditoria").select("id", { count: "exact", head: true })
        .eq("persona_id", personaId).not("campo_modificado", "in", `(${CAMPOS_DE_MARCAJE.join(",")})`),
    ]);
    setFallo(Boolean(error));
    setDatos({ filas: error ? [] : ((data as Auditoria[]) ?? []), otros: otros.error ? 0 : (otros.count ?? 0) });
  }, [personaId, vista, limite]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- abrir el panel, cambiar de vista o pedir más trae el historial; el estado se pone después del await.
    void cargar();
  }, [cargar]);

  if (!datos) return <Cargando compacto />;
  const { filas, otros } = datos;

  return (
    <>
      <div className="mb-3 flex gap-1.5" role="group" aria-label="Qué cambios ver">
        {([["marcajes", "Marcajes"], ["todo", "Todo"]] as const).map(([v, etiqueta]) => (
          <Filtro key={v} tamano="sm" className="min-h-11 md:min-h-0" activo={vista === v} onClick={() => { setVista(v); setLimite(POR_VEZ); }}>
            {etiqueta}
          </Filtro>
        ))}
      </div>
      {vista === "marcajes" && otros > 0 && !fallo && (
        <p className="mb-2 text-xs text-taupe">
          Hay {otros} {otros === 1 ? "cambio" : "cambios"} de otros temas, como horario o contrato.{" "}
          <Boton variante="enlace" className="text-xs font-medium" onClick={() => setVista("todo")}>Verlos</Boton>
        </p>
      )}
      {fallo ? (
        <p className="py-4 text-sm text-rojo-profundo">
          No se pudo cargar el historial. <Boton variante="enlace" className="font-medium" onClick={() => void cargar()}>Reintentar</Boton>
        </p>
      ) : filas.length === 0 ? (
        <p className="py-8 text-center text-sm text-taupe">
          {vista === "marcajes" ? "Todavía no se le corrigió ningún marcaje." : "Todavía no tiene cambios registrados."}
        </p>
      ) : (
        <ul className="divide-y divide-sand">
          {filas.map((fila) => {
            const { accion, cuando, detalle } = describirCambio(fila);
            return (
              <li key={fila.id} className="py-3.5 text-sm">
                {!esCampoDeMarcaje(fila.campo_modificado) && (
                  <Insignia variante="informativo" tamano="sm" className="mb-1">{TEMA_AUDITORIA_LABELS[temaDeCampo(fila.campo_modificado)]}</Insignia>
                )}
                {/* El día del MARCAJE que se tocó va arriba; cuándo se corrigió, abajo: son dos fechas distintas. */}
                <p className="font-medium text-tinta">{accion}{cuando && <span className="font-normal text-taupe"> del {cuando}</span>}</p>
                <p className="text-tinta">{detalle}</p>
                <p className="mt-1 text-taupe">“{fila.motivo}”</p>
                <p className="mt-1 text-xs text-taupe">
                  Corregido {selloLima(fila.corregido_at)} por {nombrePorId.get(fila.corregido_por) ?? "alguien fuera de tu lista"}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {/* Si llegaron tantas como se pidieron, probablemente hay más atrás: es una pista, no una certeza. */}
      {!fallo && filas.length >= limite && (
        <Boton variante="enlace" className="mt-3 min-h-11 w-full text-xs font-medium md:min-h-0" onClick={() => setLimite(limite + POR_VEZ)}>Cargar {POR_VEZ} más</Boton>
      )}
    </>
  );
}
