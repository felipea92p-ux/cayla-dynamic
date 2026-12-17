# Renovación de contratos que se prepara sola — diseño y plan

Estado: **propuesta, sin aprobar**. No hay código ni migración todavía.

## Para qué

Que quien responde por los contratos no tenga que acordarse de quienes ya consideró aptas: el borrador de
renovación aparece solo antes del vencimiento, y esa persona solo lo revisa y lo libera.

## Decidido por el usuario (2026-12-16)

- Los borradores **se generan solos antes de vencer**.
- **El líder de equipo propone; el responsable de contratos confirma.**
- Plazo **6 meses, editable** por persona.
- Causa objetiva: **un texto por sede**.

## Lo que hay hoy

- El contrato se arma en el navegador (`apps/web/lib/admin/contrato-texto.ts`) y se guarda con `fn_contrato_registrar`.
- La pantalla de Contratos ya agrupa lo que vence en 60 días (`contratos-bandas.ts`).
- Existe la firma digital (0430).
- **Ojo:** la persona puede leer sus contratos (política de la 0272) y firmarlos desde «Lo mío»; firmar fecha el
  contrato. Un borrador automático sin estado nuevo quedaría firmable **antes de que alguien lo revise**.

## Cómo funciona

| Cuándo | Quién | Qué pasa |
|---|---|---|
| 60 días antes | Líder de equipo | Ve a quién de su sede le vence y marca «propongo renovar» o «no propongo», con motivo. No ve sueldos ni el contrato. |
| Al proponer | Responsable de contratos | Confirma renovar (plazo 6 meses, editable) o no renovar. |
| 30 días antes | Sistema | Prepara el borrador de cada renovación confirmada. |
| Después | Responsable | Revisa y **libera**. Recién entonces la persona lo ve y puede firmarlo. |
| Si no renueva | Sistema | Prepara la carta de no renovación (Reglamento 8.6). |

El sistema avisa; no decide ni firma.

### Cuándo NO prepara el borrador (y dice qué falta)

- El contrato ya venció (art. 77: hay que revisarlo a mano).
- El contrato anterior no está firmado.
- La renovación pasaría el máximo de 3 años de la modalidad, o de 5 en total.
- Falta DNI, nombre legal, domicilio o sueldo, o el sueldo está bajo la RMV.
- La sede no tiene causa objetiva, o lleva más de 6 meses sin confirmarse.

## Cómo se generan «solos»

| Opción | Cómo | A favor | En contra |
|---|---|---|---|
| **A. Al abrir Contratos o la Bandeja** (recomendada) | El panel prepara lo pendiente con la sesión del responsable | Sin claves nuevas ni sueldos expuestos; reusa el generador; queda a nombre de una persona | Si nadie entra, no se preparan (tampoco habría quién los revise) |
| B. Tarea diaria del servidor | El cron diario de `vercel.json` arma los borradores | Ocurre aunque nadie entre | Necesita un acceso de servidor que lea sueldos, y una función nueva sin usuario |

## Datos nuevos

- `renovaciones_decision`: persona, contrato que vence, propuesta del líder, decisión, plazo, quién y cuándo, motivo.
- `causas_objetivas_sede`: sede, texto, quién lo confirmó y cuándo.
- `contratos_generados`: fecha de liberación; sin ella no se lee ni se firma desde «Lo mío». Los contratos que ya
  existen quedan liberados.
- Escrituras solo por funciones con guardián, como pide CLAUDE.md. Cada tabla nueva decide su tiempo real.

## Fases

| # | Qué | Se prueba con |
|---|---|---|
| 1 | Modelo de contrato: cláusulas y funciones de `docs/contratos-atencion-cliente/` | Pruebas del molde |
| 2 | Migración: tablas, funciones, liberación | pgTAP: quién propone, quién confirma, borrador invisible para la persona |
| 3 | Panel: causa por sede, propuesta del líder, confirmación | Vista local |
| 4 | Preparación automática, bloqueos, liberar, carta de no renovación | Vitest de las reglas y vista local |
| 5 | Novedad para el equipo, PR | `db-tests` y `ui-tests` |

La migración se pega en producción antes de fusionar. Nada se publica sin verlo en local.

## Pendiente de confirmar antes de usarlo con contratos reales

- REMYPE vigente.
- Revisión del modelo por un laboralista.
- Causa objetiva real por sede. Si el puesto es permanente y no hay un hecho que la sostenga, renovar a plazo
  fijo arriesga que el contrato se considere indefinido.
