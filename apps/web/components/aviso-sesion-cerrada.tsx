"use client";

import { useEffect, useState } from "react";
import { LogIn, RefreshCw } from "lucide-react";
import { CLAVE_SESION_PANEL, createAdminSupabaseClient } from "@cayla-dynamic/database";
import { Boton } from "@/components/ui/boton";
import {
  olvidarSalidaAProposito,
  salidaAProposito,
  siguienteEstado,
  type EstadoSesion,
} from "@/lib/sesion-cerrada";

// La barra que baja desde arriba cuando la sesión del panel se va con la
// pantalla abierta. Por qué existe y qué decide: `lib/sesion-cerrada.ts`.
//
// La monta `GuardaDeAcceso`, así que sale en el panel y en «Lo mío», nunca en
// el login ni en el terminal (que tiene su propia sesión, `cayla-auth-terminal`).
//
// TRES OÍDOS, PORQUE NINGUNO ALCANZA SOLO
//   · `onAuthStateChange`: la salida o la renovación fallida en esta pestaña, y
//     las de otras pestañas por el BroadcastChannel de supabase-js.
//   · El evento `storage`: el mismo aviso entre pestañas, por si el navegador no
//     tiene BroadcastChannel. Llega solo a las OTRAS pestañas, que es lo que se busca.
//   · Volver a la pestaña: una computadora que durmió horas no oyó nada.
//
// MISMA FORMA QUE `AvisoVersionNueva` (arriba, z-[65]); esta va en z-[66]
// porque es más urgente: con la sesión cerrada, ni actualizar sirve de nada.
// Queda por encima de los cajones (z-40) y de los avisos que salen abajo (z-[60]).
export function AvisoSesionCerrada() {
  const [estado, setEstado] = useState<EstadoSesion>({ tipo: "sin_saber" });

  useEffect(() => {
    let vivo = true;
    const supabase = createAdminSupabaseClient();

    const aplicar = (uid: string | null) => {
      if (!vivo) return;
      if (uid) olvidarSalidaAProposito();
      const aProposito = salidaAProposito();
      setEstado((antes) => siguienteEstado(antes, uid, aProposito));
    };
    // No se llama a nada de supabase dentro de este callback: supabase-js lo
    // pide así, porque el callback corre con su candado tomado.
    const { data } = supabase.auth.onAuthStateChange((_evento, sesion) => aplicar(sesion?.user.id ?? null));

    const revisar = () => {
      void supabase.auth.getSession().then(({ data: d }) => aplicar(d.session?.user.id ?? null));
    };
    const alVolver = () => {
      if (document.visibilityState === "visible") revisar();
    };
    const alCambiarElAlmacen = (e: StorageEvent) => {
      // `key === null` es un `localStorage.clear()` hecho en otra pestaña.
      if (e.key === null || e.key === CLAVE_SESION_PANEL) revisar();
    };

    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("storage", alCambiarElAlmacen);
    return () => {
      vivo = false;
      data.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("storage", alCambiarElAlmacen);
    };
  }, []);

  if (estado.tipo === "cerrada") {
    return (
      <Barra icono={<LogIn size={16} strokeWidth={1.8} aria-hidden className="shrink-0 text-rojo" />}>
        <p className="min-w-0 flex-1 basis-60">
          <b className="font-medium">Tu sesión se cerró.</b>{" "}
          <span className="text-taupe">
            Hasta que vuelvas a entrar no se guarda nada. Si tienes algo escrito aquí, entra en otra pestaña y vuelve
            para guardarlo.
          </span>
        </p>
        <div className="flex shrink-0 items-center gap-3">
          {/* Aquí mismo se pierde lo que no se guardó: por eso es la secundaria. */}
          <Boton variante="enlace" className="text-sm" onClick={() => window.location.assign("/admin/login")}>
            Entrar aquí
          </Boton>
          <Boton variante="primario" tamano="sm" onClick={() => window.open("/admin/login", "_blank", "noopener")}>
            Entrar en otra pestaña
          </Boton>
        </div>
      </Barra>
    );
  }

  if (estado.tipo === "otra_cuenta") {
    return (
      <Barra icono={<RefreshCw size={16} strokeWidth={1.8} aria-hidden className="shrink-0 text-ambar" />}>
        <p className="min-w-0 flex-1 basis-60">
          <b className="font-medium">Entraste con otra cuenta.</b>{" "}
          <span className="text-taupe">
            Esta pestaña todavía muestra lo de la cuenta anterior y lo que guardes quedaría a nombre de la nueva.
            Recárgala antes de seguir.
          </span>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <Boton variante="primario" tamano="sm" onClick={() => window.location.reload()}>
            Recargar
          </Boton>
        </div>
      </Barra>
    );
  }

  return null;
}

function Barra({ icono, children }: { icono: React.ReactNode; children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="aviso-baja fixed inset-x-0 top-0 z-[66] border-b border-borde-control bg-papel shadow-xl print:hidden"
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm sm:px-6">
        {icono}
        {children}
      </div>
    </div>
  );
}
