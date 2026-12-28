"use client";

// Lo que se ve al abrir, con un enlace guardado o escribiendo la dirección, un módulo que su rol tiene apagado (0650).
// Dice qué pasó, quién lo cambia y a dónde ir: nunca una pantalla vacía ni un error.

import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { Boton } from "@/components/ui/boton";

export function ModuloApagado({ nombre, inicio }: { nombre: string; inicio: string }) {
  const router = useRouter();
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center p-6">
      <EstadoVacio icono={Lock} accion={<Boton onClick={() => router.push(inicio)}>Ir a mi inicio</Boton>}>
        Tu rol no tiene <strong className="font-medium text-tinta">{nombre}</strong>. Si lo necesitas, pídeselo a la dirección o a Desarrollo Organizacional.
      </EstadoVacio>
    </main>
  );
}
