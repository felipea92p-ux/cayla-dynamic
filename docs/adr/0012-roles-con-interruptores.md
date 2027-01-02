# ADR 0012 — Roles con interruptores: el nivel es el techo, el interruptor recorta

**Fecha:** 2026-12-28. **Estado:** construido y visto por Felipe en capturas; la 0651 y la 0652 están pegadas en producción desde ese día; falta fusionar el PR.
**Decide:** Felipe pidió ese día «las mismas funciones que existen en retail, que son lo de los roles y poder elegir en base a un switch qué
pueden y no hacer cada rol». Las decisiones de abajo son de arquitectura y él puede cambiarlas.

## El problema

Dynamic tenía cuatro roles fijos en el código: Integrante, Líder de equipo, Líder DO y Admin. Quitarle un módulo a las líderes, o darle a
alguien de fuera solo el pago, exigía programar. Medido ese día en producción: 312 funciones y 133 políticas de `public` preguntan por el rol.

## Lo decidido

1. **Nivel e interruptores.** El nivel es el rol de siempre (`personas.rol`): dice hasta dónde llega una cuenta y es lo que la base ya protege.
   Los interruptores encienden o apagan módulos **dentro** de ese nivel y nunca dan más. Un error al configurar quita de más; no regala un sueldo.
2. **Un módulo es una entrada del menú**, como en Retail (su ADR-0306). Quien lo ve hace lo que hay adentro, según su nivel.
3. **Cuatro roles del sistema y los que se creen a medida**, de nivel Líder de equipo o DO. Un rol a medida nace con todo apagado.
4. **Se guarda lo apagado, no lo encendido.** La tabla nace vacía: pegar las migraciones no le cambia nada a nadie.
5. **Admin no se recorta.** Es quien puede devolver lo que se quite. A quien no deba verlo todo se le da un rol a medida.
6. **Cada quien, por debajo de lo suyo:** Admin cambia todos los demás roles; Líder DO, los de nivel líder de equipo. Nadie se cambia el propio, y solo se
   da lo que uno tiene.
7. **Cuatro módulos no se apagan:** Política salarial, Normas y Anuncios (hay que poder probar que se informó) y Casos (quién lee un reporte lo
   decide su procedimiento, 0483).
8. **Lo apagado también se cierra en la base** (0652). `fn_rol_actual` es la única puerta: si la petición llama a algo de un módulo apagado,
   contesta «integrante». Por eso «Lo mío» sigue funcionando: ahí se usan las mismas funciones para lo propio.

## Lo que se descartó

- **Que un interruptor pueda dar más que el nivel** (Planilla a una líder de equipo). Habría que abrir cientos de funciones pensadas para DO; en
  pantalla sale con candado y «Solo DO», igual que «Solo líder por ahora» en Retail.
- **Esconder solo el menú.** La API seguiría abierta.
- **`db_pre_request` de PostgREST.** Era lo más corto, pero Retail vive en el mismo proyecto de Supabase: habría corrido en cada petición de los dos.
- **Reescribir las funciones una por una** con una guarda de módulo. Más de 400 recursos, varios de plata, para llegar al mismo sitio.
- **Una columna en `personas`.** Candado exclusivo sobre la tabla más usada, y otro trigger guardián.

## Se rompe si

- Se agrega una función y no se anota en `modulos_panel_recursos`: queda abierta con su módulo apagado. Lo frena la prueba 536.
- Una pantalla empieza a usar una función que en la lista es solo de otro módulo: a quien tenga uno encendido y otro apagado, le falla. Lo frena
  `tests/modulos-recursos.test.ts`.
- Una función lee `personas.rol` por su cuenta en vez de preguntar a `fn_rol_actual`: se salta el recorte. Lo frena la 536.

## Lo que no cierra

Leer una tabla a través de otra (`/personas?select=…,contratos(…)`) y abrir archivos (PDF, fotos) siguen al nivel, no al interruptor. Escribir y
todo lo que sale por función, sí se cierra. Quien nunca deba llegar a algo va en un nivel que no llega.
