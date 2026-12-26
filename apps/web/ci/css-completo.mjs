#!/usr/bin/env node
/**
 * ¿La hoja de estilos que se va a publicar tiene TODOS los colores de `app/globals.css`? Corre después de `next build`; si falta
 * alguno, la compilación falla y Vercel deja en el aire la versión anterior.
 *
 * Por qué existe: el 2026-12-26 se publicó Horarios con las pantallas nuevas y la hoja de colores de antes. Vercel trajo de su
 * memoria la versión vieja de `globals.css`, la compilación salió «bien», `ui-tests` estaba en verde, y los turnos salieron sin
 * color en las cuatro sedes. Nadie lo vio hasta que Felipe mandó la captura.
 *
 * Mira los colores que el tema oscuro redefine: esos van siempre a la hoja final. Los de `@theme` a secas no sirven, porque
 * Tailwind quita los que ninguna clase usa.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Los colores del tema oscuro que no están definidos en la hoja publicada. */
export function coloresQueFaltan(globals, publicado) {
  const oscuro = /\n:root\[data-tema="oscuro"\] \{([\s\S]*?)\n\}/.exec(globals)?.[1] ?? "";
  const nombres = [...new Set([...oscuro.matchAll(/(--color-[\w-]+):/g)].map((m) => m[1]))];
  // Sin nombres, la comprobación no está mirando nada: eso también es un fallo, no un «todo bien».
  if (nombres.length === 0) throw new Error("css-completo: no encontré los colores del tema oscuro en globals.css.");
  return nombres.filter((n) => !publicado.includes(`${n}:`));
}

function hojas(carpeta) {
  return readdirSync(carpeta, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && f.name.endsWith(".css"))
    .map((f) => readFileSync(path.join(f.parentPath, f.name), "utf8"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const web = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
  const faltan = coloresQueFaltan(readFileSync(path.join(web, "app/globals.css"), "utf8"), hojas(path.join(web, ".next/static")).join("\n"));
  if (faltan.length > 0) {
    console.error(`\n✗ La hoja de estilos salió incompleta. Faltan: ${faltan.join(", ")}.\n  Casi siempre es memoria de compilación vieja: vuelve a publicar sin caché.\n`);
    process.exit(1);
  }
  console.log("✓ La hoja de estilos tiene todos los colores.");
}
