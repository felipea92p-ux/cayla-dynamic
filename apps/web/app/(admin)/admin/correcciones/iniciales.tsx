import { cx } from "@/components/ui/cx";

/** El círculo con las iniciales de quien se corrige: chico en las listas, grande en la cabecera de su día. */
export function Iniciales({ nombre, grande = false }: { nombre: string; grande?: boolean }) {
  const partes = nombre.trim().split(/\s+/);
  const letras = `${partes[0]?.[0] ?? ""}${partes.length > 1 ? partes[partes.length > 2 ? partes.length - 2 : 1][0] : ""}`.toLocaleUpperCase("es");
  return (
    <span aria-hidden className={cx("flex shrink-0 items-center justify-center rounded-full bg-rojo/10 font-serif text-rojo-profundo", grande ? "size-12 text-lg" : "size-8 text-sm")}>
      {letras}
    </span>
  );
}
