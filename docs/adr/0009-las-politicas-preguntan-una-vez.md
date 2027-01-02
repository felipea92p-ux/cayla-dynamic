# ADR 0009 — Las políticas preguntan «quién eres» una vez por consulta

**Fecha:** 2026-12-22. **Estado:** la 0645 y la 0646 están en producción desde el 2026-12-23.
**Decide:** Felipe pidió corregir todo lo que encontró el análisis de rendimiento de la base (el informe vive en el repo de Retail:
`docs/investigacion/2026-12-22-rendimiento-de-la-base-retail-y-dynamic.md`, hallazgo H1).

## El problema

Casi todas las políticas de `public` preguntan quién es la cuenta con una función: `fn_persona_actual_id()`, `fn_rol_actual()`,
`fn_sede_actual_persona()`, `fn_es_admin_o_lider()`, `fn_sede_actual_terminal()`. Escritas así, Postgres las llama **por cada fila que
mira**. Son `security definer`, así que no las puede pegar dentro de la consulta, y en Postgres 17 una función `language sql` se vuelve
a planificar en cada llamada.

Medido en producción el 2026-12-22:

| Consulta | Antes | Con la política escrita con `(select …)` |
|---|---|---|
| `select count(*) from jornadas`, como integrante | 528 ms y 43.229 bloques | 5,6 ms y 750 bloques, las mismas 270 filas |
| `marcajes`, la única tabla ya corregida a mano el 2026-10-30 | — | 10,6 ms |

Eran 172 políticas de 104 tablas: 237 llamadas de identidad sin envolver y, entre ellas, 5 políticas del terminal que preguntaban
persona por persona si marca en su sede. El aviso de Supabase que detecta esto (`auth_rls_initplan`) solo mira `auth.uid()`: a las funciones propias no las ve.

## Lo que se decidió

- **Toda política pregunta la identidad con `(select fn())`.** Postgres evalúa esa subconsulta una vez por consulta y reutiliza el valor.
  Es lo mismo que antes solo porque esas funciones son STABLE y no reciben nada de la fila.
- **Las políticas del terminal comparan contra una lista armada una vez:** `persona_id = any((select fn_roster_terminal_actual())::uuid[])`
  en vez de `fn_persona_en_roster_terminal(persona_id)`. La función ya estaba en producción desde octubre (se pegó a mano con las cuatro
  políticas de `marcajes`); la 0645 la deja versionada con el mismo cuerpo.
- **La 0645 lee cada política viva y la envuelve; no trae las 172 copiadas.** Lo que no es una de esas llamadas queda letra por letra.
  Se puede pegar dos veces. Si al terminar queda alguna sin envolver, no aplica nada.
- **Un vigía en el CI** (prueba 529): una política nueva que pregunte la identidad fila por fila pone las pruebas en rojo y el mensaje
  dice cuál es. La misma prueba compara lo que ve cada cuenta con las políticas envueltas y sin envolver.
- **La 0646, aparte, es higiene:** quita tres índices que repetían al índice único de su tabla y le fija el `search_path` a
  `fn_set_rol`. No acelera nada medible. La prueba 530 vigila que no vuelvan.

## Lo que se descartó, y lo que cuesta

- **Copiar las 172 políticas en la migración.** Más fácil de leer, pero una política que otra sesión cambiara entre el análisis y la
  pegada volvería en silencio a su versión vieja. Lo que cuesta la elección: para ver el antes y el después de una política hay que
  preguntárselo a la base (`pg_policies`), no al archivo.
- **Convertir también las políticas que preguntan por la fila con otras funciones** (`fn_reporte_puede_ver(id)`,
  `fn_reporte_puede_gestionar(reporte_id)`, `fn_reporte_es_autor(reporte_id)`, `fn_prueba_puede_actuar(persona_id)`,
  `fn_anuncio_le_llega(audiencia, …)`). Dependen de la fila de verdad y sus tablas tienen decenas de filas. Si alguna crece, se hace
  como la del terminal: una función que devuelve la lista y la política compara contra ella.
- **Purgar el registro de corridas de `pg_cron`.** Son 2,5 MB desde julio; no pesa en ninguna consulta.
- **Quitar los índices sin uso.** Están en tablas de pocas filas, donde Postgres prefiere recorrer la tabla; van a servir cuando crezcan.

## Se rompe si

- Alguien vuelve VOLATILE una de las funciones de identidad o le agrega un argumento: envolverla dejaría de ser lo mismo. La 0645 lo
  comprueba al pegar y la prueba 529 lo vigila después.
- Se escribe una política nueva con `fn_persona_actual_id()` a secas. No rompe nada: vuelve a ser lenta. La prueba 529 la frena.
- Se pega la 0645 con mucho movimiento: pide los candados de las 104 tablas sin esperar y, si no los consigue en 10 s, no aplica nada
  y lo dice. Se vuelve a pegar más tarde.

## Cómo se revierte

Con el bloque comentado al final de la 0645: vuelve a dejar cada llamada sin envolver. La prueba 529 lo corre dentro de su transacción
para comparar las dos formas, así que está probado. La 0646 se revierte con las cuatro líneas de su cabecera.

## Cómo se verificó

En una copia local con las 613 migraciones del repo (hasta la 0644) y los datos inventados de `scripts/local/` (24 personas, unas
5.700 marcas y 1.400 jornadas):

- Foto de lo que ve cada cuenta en cada tabla con políticas (14 cuentas por 126 tablas, 1.764 combinaciones: cuántas filas y cuáles),
  antes y después de la 0645: idéntica. Con una política rota a propósito, la foto cambia.
- Pegada dos veces: la segunda no cambia nada.
- Revertida con su bloque: las políticas quedan letra por letra como salen de las migraciones.
- La prueba 529, 22 de 22. La 530, 9 de 9 después de la 0646 y 2 de 9 antes (es su control).
- Con la máquina cargada: contar `marcajes` como terminal bajó de 66 mil bloques a 807; contar `jornadas` como integrante, de 10
  mil a 758.
- En producción, en seco y solo leyendo catálogos: envolvería 172 políticas de 104 tablas, no dejaría ninguna sin envolver y no
  tocaría las de `marcajes`. Las políticas de producción son, letra por letra, las del repo, salvo dos cosas: las cuatro de
  `marcajes` (ya envueltas en octubre) y una política de más, `desembolsos_lectura` en `desembolsos_beneficios`, igual a
  `desembolsos_lectura_admin` y que el repo no tiene. La 0645 envuelve las dos.

**En producción, el 2026-12-23** (la 0645 a las 14:24 y la 0646 a las 14:40, con las tiendas abiertas):

- Cuántas filas ve cada una de las 47 cuentas (43 personas y 4 terminales) en las 105 tablas, justo antes y justo después: 4.935 cifras,
  ninguna distinta. El recorrido entero pasó de 56,8 s a 4,1 s.
- La pegada llevó un seguro que no está en el archivo: antes de confirmar, desenvuelve las 200 políticas y compara su texto con el de
  antes. Con una huella equivocada a propósito, en local, no aplicó nada.
- Contar `jornadas` como integrante: de 528 ms y 43.229 bloques a 4,9 ms y 338.
- `alter policy` toma solo el candado de su tabla también en producción (probado antes con una tabla vacía, en una transacción que se
  deshizo). En local, desde el primer candado hasta confirmar pasó una décima de segundo.
