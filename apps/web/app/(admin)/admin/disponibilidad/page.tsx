// Disponibilidad es una sección de Horarios (ADR 0010).
//
// Esta ruta se conserva para que los enlaces guardados sigan funcionando, con lo que traigan detrás del «?»
// (Incidencias y Correcciones mandaban a un día con «?fecha=»).
import { redirect } from "next/navigation";
import { conParametros, type Parametros } from "@/lib/admin/secciones-horarios";

export default async function DisponibilidadRedirect({ searchParams }: { searchParams: Promise<Parametros> }) {
  redirect(conParametros("/admin/horarios/disponibilidad", await searchParams));
}
