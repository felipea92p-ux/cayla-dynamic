// Cambios de horario es la sección «Historial» de Horarios (ADR 0010).
//
// Esta ruta se conserva para que los enlaces guardados sigan funcionando, con lo que traigan detrás del «?»
// (Incidencias y Correcciones mandaban a un día con «?fecha=»).
import { redirect } from "next/navigation";
import { conParametros, type Parametros } from "@/lib/admin/secciones-horarios";

export default async function CambiosDeHorarioRedirect({ searchParams }: { searchParams: Promise<Parametros> }) {
  redirect(conParametros("/admin/horarios/historial", await searchParams));
}
