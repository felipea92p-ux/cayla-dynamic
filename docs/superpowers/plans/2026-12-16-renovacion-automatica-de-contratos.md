# Renovación de contratos que se prepara sola — plan de implementación

**Goal:** que el borrador de renovación de quien ya fue confirmada apta aparezca solo, y nadie lo pueda firmar
antes de que se revise.

**Architecture:** la base guarda la propuesta del líder, la decisión y la causa por sede, y dice a quién se le puede
preparar el borrador. El panel de Contratos, al abrirse, arma el texto con `construirContrato` y lo registra sin
liberar. Liberar lo hace visible y firmable.

**Tech:** Next.js, Supabase (Postgres, RLS), vitest, pgTAP.

**Spec:** `docs/superpowers/specs/2026-12-16-renovacion-automatica-de-contratos-design.md`

**Ejecución:** en esta sesión, tarea por tarea. Solo local; push y PR solo cuando el usuario lo vea y lo pida.

## Restricciones

- Propuesta desde 60 días antes; preparación desde 30. Plazo 6 meses, editable.
- Migración `0633`, prueba pgTAP `518` (volver a preguntar con `siguiente-numero.sh` antes del push).
- Escritura solo por funciones `SECURITY DEFINER` con `is not true`; sin `insert`/`update` directo.
- Roles solo desde `permisos.ts`; fechas solo desde `fecha-lima.ts`; colores y piezas de `components/ui`.
- Las cláusulas nuevas aplican solo al perfil «atención a la clienta»; el resto de cargos sale como hoy.
- Sin datos personales en git.

## Riesgos a vigilar (cada uno con su prueba)

1. Persona ve o firma un borrador sin liberar → pgTAP (tarea 2).
2. Abrir Contratos dos veces genera dos borradores → pgTAP: la segunda preparación no inserta.
3. Líder propone por alguien de otra sede, o ve sueldos → pgTAP.
4. Contrato anterior anulado, vencido o sin firma → no se prepara (vitest y pgTAP).
5. Cambia el fin del contrato después de decidir → la decisión vieja no vale (se ata al contrato que vence).

---

### Tarea 1: perfil «atención a la clienta» en el modelo

**Files:** Create `apps/web/lib/admin/contrato-atencion.ts`; Modify `apps/web/lib/admin/contrato-texto.ts`,
`apps/web/app/(admin)/admin/contratos/page.tsx`; Test `tests/contrato-atencion.test.ts`.

**Produces:**
- `esAtencionClienta(cargo: string): boolean`
- `FUNCIONES_ATENCION: string` (Anexo I, mismo formato que `funcionesTexto`)
- `DatosContrato.perfil?: "atencion_cliente" | null`
- `DatosContrato.contratoAnterior?: { fecha: string; vence: string } | null`

- [ ] Prueba: con el perfil salen «VIGÉSIMA PRIMERA», «15 kilogramos», «no efectuará descuentos»; sin él, no.
- [ ] Prueba: renovación con `contratoAnterior` dice «renueva por seis (6) meses»; indefinido del perfil usa la
      indemnización de pequeña empresa (20 remuneraciones diarias, máximo 120).
- [ ] Implementar y rellenar funciones por defecto en la pantalla cuando el cargo es de atención.
- [ ] `npx pnpm test` y commit.

### Tarea 2: migración 0633

**Files:** Create `supabase/migrations/0633_renovacion_de_contratos_que_se_prepara_sola.sql`,
`supabase/tests/518_la_renovacion_se_prepara_sola_y_no_se_firma_sin_liberar.test.sql`.

**Produces:**
- Tablas `renovaciones_decision` (persona_id, vence, propuesta, propuesta_motivo, propuesta_por, decision, meses,
  decision_por; única por persona y fecha de vencimiento) y `causas_objetivas_sede` (sede_id, texto,
  confirmada_por, confirmada_at).
- `contratos_generados.liberado_at timestamptz default now()` y `liberado_por`.
- `fn_renovacion_proponer(p_persona uuid, p_propone boolean, p_motivo text)` — líder de su sede o DO.
- `fn_renovaciones_de_mi_sede()` — nombre, cargo, vence, propuesta. Sin sueldos.
- `fn_renovacion_decidir(p_persona uuid, p_decision text, p_meses int)` — `'renovar'|'no_renovar'`, solo DO.
- `fn_causa_sede_guardar(p_sede uuid, p_texto text)` — solo DO.
- `fn_renovaciones_tablero()` — solo DO; una fila por vencimiento en 60 días, con `bloqueo text` (null = lista).
- `fn_renovacion_registrar_borrador(p_persona uuid, p_html text, p_datos jsonb, p_cargo text, p_remuneracion numeric,
  p_inicio date, p_fin date) returns uuid` — null si ya hay borrador; inserta con `liberado_at` null.
- `fn_contrato_liberar(p_id uuid)` — solo DO.
- Política `contratos_lectura`: lo propio solo si `liberado_at is not null`; `fn_confirmar_mi_firma_contrato` lo exige.

- [ ] `donde-vive.sh` de cada función; escribir la prueba con los riesgos 1, 2, 3 y 5; verla fallar.
- [ ] Escribir la migración (dos tablas existentes no se alteran a la vez: solo `contratos_generados`).
- [ ] `migration up --local`, `supabase test db`, registrar tiempo real (prueba 491), commit.

### Tarea 3: reglas puras de bloqueo

**Files:** Create `apps/web/lib/admin/renovaciones.ts`; Test `tests/renovaciones.test.ts`.

**Produces:** `textoBloqueo(codigo: string | null): string`, `tocaPreparar(f: FilaRenovacion, hoy: string): boolean`,
`fechasDeRenovacion(vence: string, meses: number): { inicio: string; fin: string }`.

- [ ] Pruebas: vence 2026-12-31 y 6 meses → inicio 2027-01-01, fin 2027-06-30; a 31 días no toca, a 30 sí.
- [ ] Implementar, probar, commit.

### Tarea 4: panel

**Files:** Create `apps/web/components/contratos/renovaciones-do.tsx`, `propuestas-lider.tsx`, `causas-sede.tsx`;
Modify la página de Contratos y la superficie donde el líder ve a su equipo.

**Consumes:** todo lo de las tareas 1 a 3.

- [ ] DO: lista a 60 días con propuesta, decidir, plazo, bloqueo, «Liberar».
- [ ] Líder: proponer o no, con motivo.
- [ ] Causa por sede con fecha de confirmación (vence a los 6 meses).
- [ ] Preparación al abrir Contratos, una vez por carga, avisando cuántos se prepararon.
- [ ] Carta de no renovación imprimible con `useTituloDocumento`.
- [ ] `typecheck`, `test`, commit.

### Tarea 5: verificación y muestra

- [ ] Datos de prueba en `scripts/seed-dev.mjs`; recorrido en local (DO y líder), capturas.
- [ ] Novedad en `apps/web/lib/novedades.ts`; regenerar `que_falta_pegar.sql`.
- [ ] Mostrar al usuario. PR solo con su OK; la migración se pega antes de fusionar.
