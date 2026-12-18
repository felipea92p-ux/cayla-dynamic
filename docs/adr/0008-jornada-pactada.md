# ADR 0008 — La jornada pactada: un sueldo fijo por las horas que le tocaban

**Fecha:** 2026-12-18. **Estado:** construido en local, sin pegar ni subir. **Decide:** Felipe (37 h por S/ 1,300).

## El problema

Tres integrantes de Tienda TRU pasan en 2027 a menos horas. La planilla paga `salario × horas marcadas ÷ (6.5 × días del periodo)`: con
una jornada de 37 h ese divisor las dejaba cobrando menos de lo acordado aunque cumplieran todo. Felipe quería un sueldo de S/ 1,300 por
37 h, y que lo no trabajado sin justificar se descontara en proporción.

## Lo que se decidió

- **Una tabla con fecha** (`jornadas_pactadas`: horas por semana, «rige desde», motivo, quién) y **una sola puerta**
  (`fn_set_jornada_pactada`, con rastro en `correcciones_auditoria`). Un periodo lo rige el pacto vigente al día en que termina.
- **El divisor pasa a ser lo que Turnos programó en el periodo entero**, y cada día paga lo MENOR entre lo marcado y lo programado.
  Es el mismo mecanismo del practicante (0573–0577) con otro divisor y otro tope, así que no hay un segundo camino de cálculo.
- **Los recargos legales** (sobretiempo, descanso semanal, sobretasa del feriado) usan la hora de SU jornada y no la de 6.5 h.
- **El feriado** acredita lo que le tocaba ese día × su hora; si cae en un día que no le tocaba, no suma nada.
- **Sin pacto, o con pacto pero sin horario cargado, el cálculo es idéntico al anterior**, y la fila lo marca.

## Lo que se descartó, y lo que cuesta

| Alternativa | Por qué no |
|---|---|
| Marcarla `sueldo_fijo` | Un sueldo fijo no se descuenta ni cuenta faltas: justo lo contrario de lo pedido. |
| Dejar la planilla como está y registrar el resto como faltas | No son faltas si Turnos no las programó; ~S/ 3,000 al año por persona de exposición. |
| Descontar sobre un sueldo fijo | Rehacía la base de pensión y las provisiones. |
| Reutilizar la base del practicante | Daba entre 1,272 y 1,321 según el mes, no 1,300. |
| Una columna en `asignaciones_salario` | Mezcla cuánto se paga con cuántas horas se trabaja, y no deja fecha ni motivo propios. |
| `personas.jornada_semanal_horas` (0584) | No tiene fecha y se declaró «no es para planilla». |

## Se rompe si

- El horario cargado no suma lo pactado (hoy suman 39, 38.75 y 48 en vez de 37): el sueldo se divide entre el número equivocado. La
  planilla lo avisa (`jornada_pactada_no_cuadra`) pero no lo corrige.
- Cambia `esperadoDelDia` en TypeScript y no `fn_horas_programadas_dia` en SQL: los dos tienen que decir lo mismo (la 525 compara casos).
- Alguien trabaja un día que no estaba programado y espera que se le pague: solo recibe el recargo legal automático; las horas las agrega DO.

## Cómo se revierte

La 0642 declara en su encabezado el cuerpo anterior de las dos funciones (0627 y 0626); reaplicarlo las devuelve a su md5 original.
La 0641 no cambia ninguna función de planilla, así que puede quedarse sola.
