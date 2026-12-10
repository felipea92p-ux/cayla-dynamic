// ============================================================================
// espera-reenvio.test.ts — Cuándo se puede volver a mandar el acceso (0632)
// ============================================================================
// La base frena un segundo correo de acceso al mismo buzón antes de 10 minutos;
// la pantalla lo anuncia con el botón apagado y «Reenviar en 7 min». Si las dos
// mitades dejan de decir lo mismo, el botón promete un envío que la base
// rechaza, o se queda apagado cuando ya se podía. Por eso la última prueba lee
// el número de la migración y lo compara con el del código.
// ============================================================================
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  MINUTOS_ENTRE_CORREOS_DE_ACCESO,
  armarHistorial,
  minutosDeEspera,
  proximoEnvioAt,
  type FilaEnvio,
} from "@/lib/admin/espera-reenvio";

const P = "00000000-0000-0000-0000-000000000001";
const T0 = Date.parse("2026-12-10T19:00:00.000Z"); // 14:00 en Lima
const min = (n: number) => new Date(T0 + n * 60_000).toISOString();

function fila(parcial: Partial<FilaEnvio>): FilaEnvio {
  return { persona_id: P, correo: "ana@lab.pe", origen: "manual", estado: "enviada", detalle: null, creada_at: min(0), ...parcial };
}

describe("armarHistorial: cuántas veces salió y cuándo fue el último", () => {
  it("cuenta los reenvíos al mismo correo y guarda el último", () => {
    const h = armarHistorial([fila({ creada_at: min(0) }), fila({ creada_at: min(30) }), fila({ creada_at: min(15) })])[P];
    expect(h.manuales["ana@lab.pe"]).toEqual({ veces: 3, ultimaAt: min(30) });
  });

  it("un envío fallido no cuenta como reenvío ni como «el anterior»: no llegó ningún correo", () => {
    const h = armarHistorial([fila({ creada_at: min(0) }), fila({ creada_at: min(20), estado: "fallida", detalle: "tope" })])[P];
    expect(h.manuales["ana@lab.pe"]).toEqual({ veces: 1, ultimaAt: min(0) });
    expect(h.ultimoPorCorreo["ana@lab.pe"]).toBe(min(0));
  });

  it("la automática cuenta como el correo anterior —la base la cuenta—, pero no como reenvío", () => {
    const h = armarHistorial([fila({ origen: "automatica", creada_at: min(5) })])[P];
    expect(h.manuales).toEqual({});
    expect(h.automatica).toEqual({ correo: "ana@lab.pe", at: min(5) });
    expect(h.ultimoPorCorreo["ana@lab.pe"]).toBe(min(5));
  });

  it("cada correo lleva su cuenta: el corregido empieza de cero", () => {
    const h = armarHistorial([fila({ correo: "jenifer@lab.pe" }), fila({ correo: "jennifer@lab.pe", creada_at: min(1) })])[P];
    expect(h.manuales["jenifer@lab.pe"].veces).toBe(1);
    expect(h.manuales["jennifer@lab.pe"].veces).toBe(1);
  });

  it("la automática que funciona después de una fallida borra el fallo, igual que antes", () => {
    const h = armarHistorial([
      fila({ origen: "automatica", estado: "fallida", detalle: "tope de correos", creada_at: min(0) }),
      fila({ origen: "automatica", creada_at: min(60) }),
    ])[P];
    expect(h.automaticaFallo).toBeNull();
    expect(h.automatica?.at).toBe(min(60));
  });
});

describe("la espera entre dos correos", () => {
  it("sin ningún envío, se puede ya", () => {
    expect(proximoEnvioAt(null, T0)).toBeNull();
    expect(minutosDeEspera(null, T0)).toBe(0);
  });

  it("recién mandado, faltan los diez minutos enteros", () => {
    const proximo = proximoEnvioAt(min(0), T0);
    expect(proximo).toBe(min(MINUTOS_ENTRE_CORREOS_DE_ACCESO));
    expect(minutosDeEspera(proximo, T0)).toBe(MINUTOS_ENTRE_CORREOS_DE_ACCESO);
  });

  it("con segundos de sobra dice «en 1 min», nunca «en 0 min»", () => {
    const proximo = proximoEnvioAt(min(0), T0)!;
    expect(minutosDeEspera(proximo, T0 + (MINUTOS_ENTRE_CORREOS_DE_ACCESO - 1) * 60_000 + 59_000)).toBe(1);
  });

  it("justo a los diez minutos ya se puede, igual que en la base (`creada_at > now() - 10 min`)", () => {
    expect(proximoEnvioAt(min(0), T0 + MINUTOS_ENTRE_CORREOS_DE_ACCESO * 60_000)).toBeNull();
    expect(minutosDeEspera(min(MINUTOS_ENTRE_CORREOS_DE_ACCESO), T0 + MINUTOS_ENTRE_CORREOS_DE_ACCESO * 60_000)).toBe(0);
  });

  it("una fecha ilegible no apaga el botón para siempre", () => {
    expect(proximoEnvioAt("no es fecha", T0)).toBeNull();
    expect(minutosDeEspera("no es fecha", T0)).toBe(0);
  });
});

describe("la pantalla y la base esperan lo mismo", () => {
  it("el `v_espera` de la última migración que define el freno es MINUTOS_ENTRE_CORREOS_DE_ACCESO", () => {
    const dir = path.resolve(import.meta.dirname, "../supabase/migrations");
    const definen = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .filter((f) => /function\s+(public\.)?fn_invitaciones_cuenta_espera_manual\s*\(/i.test(readFileSync(path.join(dir, f), "utf8")));
    expect(definen.length).toBeGreaterThan(0);
    const sql = readFileSync(path.join(dir, definen[definen.length - 1]), "utf8");
    const m = sql.match(/v_espera\s+constant\s+interval\s*:=\s*interval\s+'(\d+)\s+minutes'/i);
    expect(m, "no encontré `v_espera constant interval := interval 'N minutes'` en la migración").not.toBeNull();
    expect(Number(m![1])).toBe(MINUTOS_ENTRE_CORREOS_DE_ACCESO);
  });
});
