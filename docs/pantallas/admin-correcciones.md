# Pantalla — Corregir marcajes (`/admin/correcciones`)

> Modo: completo, sin SQL de producción · Fecha: 2026-12-29 · Rol/sede: Admin, todas las sedes · Datos: inventados, servidos a la pantalla real en local (1440×900 y 375×812)
> SHA analizado: `4c82041e` — si esos archivos cambian después, este análisis está vencido
> Archivos: `correcciones/page.tsx` (1819 líneas, client) · `semana-persona.tsx` · `lib/admin/marcaje-faltante.ts` · `lib/admin/salida-del-sistema.ts` · `fn_dias_por_revisar` (0547) · `fn_agregar_marcaje` (0605) · `fn_corregir_marca` y `fn_anular_marcaje` (0437) · `fn_recalcular_jornada` (0446)
> Comparada con: un prototipo externo de «Corregir marcajes» con datos simulados, recorrido entero en Chrome
> Otra sesión tocándola: no

## 0 · Veredicto
Las reglas de Dynamic son mejores que las del prototipo; la forma de trabajar del prototipo es mejor que la de Dynamic. Se rehace la interfaz y se conservan las reglas.
**Cumple su finalidad:** 5/10 (tope por la tarea 1) · **Relevancia:** 8.2/10 — Núcleo

## 1 · Finalidad declarada
«Aquí se arregla lo que el terminal no pudo resolver solo. Nada se borra: toda corrección queda con quién, qué y cuándo.» Fuente: la ayuda de la pantalla. Docs y pantalla coinciden.

## 2 · Objeción
En un día que ya tiene sus marcas, el formulario «Agregar un marcaje faltante» propone **otra entrada, a la hora del horario**. `tipoQueFalta` devuelve `null` («no falta nada») y la pantalla lo reemplaza por `"entrada"`. `[código page.tsx:692]`

Visto: día con entrada 09:25, almuerzo y salida, 25 min tarde. La pantalla propone «Entrada, 09:00 (según su horario)». `[visto]` La base no rechaza una segunda entrada `[código 0605]` y el cálculo usa la primera del día `[código 0446]`. Si alguien acepta y escribe un motivo, la tardanza desaparece y se suman 25 min de trabajo. El día queda después como «desordenado», pero la jornada ya cambió. No se probó contra una base: sale de leer las dos funciones.

## 3 · Lo que está bien y no se toca
- Los pendientes no dependen de la semana que se mira: hasta 50 días, los más recientes primero. `[código page.tsx:116]`
- Las marcas que el terminal no pudo enviar tienen su lista y se reponen con su hora original. `[visto]`
- Anular no borra y se puede deshacer. Una marca solo cambia a un tipo de su misma familia. `[código page.tsx:127]`
- La salida puesta por el sistema: confirmarla, corregirla o reemplazarla (0605). `[visto]`
- Candados de periodo pagado y de expediente ya formal (0437). `[código]`
- Un fallo de carga se dice y no se confunde con «no hay nada». `[código page.tsx:332]`

## 4 · Las seis dimensiones
| Dimensión | Puntaje | Hallazgo principal | Evidencia |
|---|---|---|---|
| Estética | 5 | Todo abierto a la vez: 4 marcas son 3 listas, 4 campos de hora y 8 botones | `[visto]` |
| Lógica de negocio | 5 | Propone una segunda entrada en un día completo | `[visto]` `[código]` |
| Arquitectura | 6 | 1819 líneas en un archivo; reglas ya separadas en `lib/`, la vista no | `[código]` |
| Funciones | 7 | Hace más que el prototipo; no muestra cómo queda el día antes de guardar | `[visto]` |
| Utilidad | 4 | El mismo aviso genérico para una entrada olvidada y para dos marcas cruzadas | `[visto]` |
| Conexión | 8 | Llegan enlaces con persona y fecha; alimenta jornada, planilla y disciplina | `[código]` |

### Lo que se vio en el navegador
1. Mientras carga dice «Nada pendiente» en verde y «0 colaboradores. Nadie coincide con este filtro». Es falso hasta que llegan los datos.
2. Con el día de una persona abierto, la pastilla «1 marca sin registrar», que es de otra, sigue encendida.
3. La lista es alfabética: quien tiene algo pendiente queda mezclado y solo lleva un número.
4. En celular la tabla de marcajes no entra: la hora sale cortada y los botones quedan fuera. «Agregar» está a 1522 px, casi dos pantallas abajo.

## 5 · Relevancia
| Criterio | Peso | Puntaje | Por qué |
|---|---|---|---|
| Gestión | ×2 | 8 | Es la única puerta para arreglar un día |
| Dinero y obligación legal | ×1 | 9 | Horas pagadas, tardanzas y expedientes |
| Frecuencia | ×1 | 7 | Hay cierres automáticos por confirmar cada noche `[inferido]` |
| Qué se detiene | ×1 | 9 | Sin ella un olvido se paga como falta |

Relevancia = (16 + 9 + 7 + 9) / 5 = **8.2**.

## 6 · Prototipo contra Dynamic, pieza por pieza
| Pieza del prototipo | Decisión | Por qué |
|---|---|---|
| Lista de pendientes con el problema escrito | **Tomar** | Dice a quién y qué antes de abrir |
| Aviso concreto con un solo botón que lo resuelve | **Tomar** | Reemplaza un párrafo igual para todos los casos |
| Marcas en lectura; se edita al tocar | **Tomar** | Baja el riesgo de cambiar una hora sin querer |
| Hueco visible donde falta la marca | **Tomar** | Se entiende sin leer |
| Antes y después, con las horas que quedarían | **Tomar, calculado en la base** | El prototipo calcula en el navegador; aquí eso sería una segunda versión del pago |
| «Siguiente pendiente» al guardar | **Tomar** | Evita volver a la lista |
| Historial en un panel lateral | **Tomar** | Libera la pantalla; ya existe `<Drawer>` |
| Motivos frecuentes | **Adaptar** | Ayudan a contar causas; «Otro» debe exigir detalle |
| Línea horizontal de 4 pasos | **Adaptar** | Dynamic tiene 12 tipos de marca: un día con trámite y médico no cabe en 4. Las que no entran bajan a otra fila |
| «Revisar» que abre una ventana con «Editar» y «Quitar» | **Adaptar** | Son dos ventanas para un duplicado; se resuelve en el aviso |
| Pendientes solo de la semana elegida | **No** | El de la semana anterior desaparece y nada lo avisa |
| «Sin marcajes» como pendiente con «Registrar entrada» | **No** | Puede ser una falta o un permiso; eso vive en Incidencias y Ausencias |
| Hora vacía al agregar | **No** | Se decidió lo contrario el 2026-10-13; se corrige solo el caso de la sección 2 |
| «Quitar» | **No** | Aquí nada se quita: se anula y queda el rastro |
| Tipografía, fondo gris y botones rojos | **No** | Retail manda en el diseño |

El prototipo no muestra marcas sin registrar, salida del sistema, periodo pagado, expediente formal, levantar tardanza ni persona sin horario. Copiarlo tal cual perdería esos seis casos.

## 7 · Las 12 tareas, por importancia
**Hecho en local el 2026-12-29, sin publicar:** 1, 3, 4, 5, 6, 7, 9, 10, 11 y 12. Los números de línea son los de antes. **Faltan la 2 y la 8**, que llevan SQL. Al hacerlas cambió una decisión: la línea horizontal sí se tomó, porque las marcas que no entran bajan a otra fila; en el teléfono va de arriba abajo. La pantalla ya no ofrece una segunda entrada, pero la base todavía la acepta por otro camino.

Ajustes pedidos el mismo día: la hora se escribe en 24 h sin depender del navegador (`components/ui/campo-hora.tsx`), los íconos son los del panel de marcaje, los botones dicen una palabra y la ventana muestra cómo queda el día en vez de «Antes / Después».

**Revisión antes del PR (2026-12-29).** Se recorrió contra una base desechable con todas las migraciones, como administración y como dos líderes, y la leyó un revisor sin contexto. Se corrigió en la pantalla:
- Una hora a medio escribir («14:3») se leía como 01:43 y se habría guardado.
- La salida pasada la medianoche es del día anterior: por calendario le «faltaba» un día y el siguiente salía desordenado.
- Una líder no lee las marcas hechas en otra sede: ya no se le ofrece registrar una que no ve, ni ve como pendiente su propio día.
- Dos salidas finales, un regreso repetido y dos salidas iguales tenían un nombre o un botón principal equivocado.
- Un día sin marcas ya no insinúa una falta: puede ser vacaciones, feriado o que todavía no le toca entrar.

**Medido en esa base:** a un día con 25 min de tardanza, agregarle una entrada a las 08:00 lo deja en 0 min y pasa de 8.58 a 9.00 h.

**Falta en la base (con SQL):** la 2; la 8; y que `fn_dia_incoherente` recorra las marcas por jornada y no por calendario. Hoy, quien sale a las 00:20 deja sellado el día siguiente desde el propio terminal, y con marcas sin revisar no se puede cerrar la planilla.

### #1 · [Corregir] No proponer una entrada cuando no falta ninguna
- **Dónde:** `page.tsx:692`. Sin sugerencia, el formulario queda cerrado detrás de «Agregar otra marca» y sin tipo elegido.
- **Cómo lo verificas tú:** abre un día completo; no aparece «Entrada, 09:00».
- **Esfuerzo:** S, sin SQL.

### #2 · [Corregir] La base rechaza una segunda entrada activa el mismo día
- **Dónde:** `fn_agregar_marcaje`. Con md5 de producción, auditoría en `BEGIN … ROLLBACK` y pegada antes de fusionar.
- **Cómo lo verificas tú:** al agregarla sale un mensaje y la jornada no cambia.
- **Esfuerzo:** M. Decidir antes si reponer una marca apartada pasa por la misma regla.

### #3 · [Corregir] No decir «Nada pendiente» mientras carga
- **Dónde:** `page.tsx:992` y `:1054`.
- **Cómo lo verificas tú:** con la red lenta, dice «Cargando».
- **Esfuerzo:** S.

### #4 · [Reconstruir] Una sola lista de pendientes, con el problema escrito
- **Dónde:** reemplaza las pastillas, el panel de la derecha y el número en la lista. Pestañas «Pendientes» y «Equipo» con `<Pestanas>`. Orden: marcas sin registrar, días desordenados, salidas por confirmar.
- **Cómo lo verificas tú:** se ve «Falta la entrada» sin abrir a nadie.
- **Esfuerzo:** M · **DECIDÍ:** el nombre sale de una función pura con pruebas, sobre las marcas de esos días (máximo 50). **DESCARTÉ:** agregarlo a `fn_dias_por_revisar`, porque exige una migración para un texto. **SE ROMPE SI:** aparece una secuencia que la función no conoce; ahí dice «Marcas desordenadas».

### #5 · [Reconstruir] El aviso dice qué pasa y trae el botón que lo resuelve
- **Dónde:** `page.tsx:1206-1234`.
- **Cómo lo verificas tú:** un duplicado ofrece «Anular la de 09:01»; una entrada olvidada, «Registrar entrada».
- **Esfuerzo:** M · depende de la #4.

### #6 · [Reconstruir] Las marcas del día en lectura, en lista vertical
- **Dónde:** `page.tsx:1405-1517`. Hora, origen, estado y «Editar» por marca; las anuladas, tachadas.
- **Cómo lo verificas tú:** en 375 px entra completa, sin correr de lado.
- **Esfuerzo:** M.

### #7 · [Fusionar] Una sola ventana para agregar, corregir y anular
- **Dónde:** `page.tsx:1520-1572` y `:1691-1754`. Con antes y después.
- **Cómo lo verificas tú:** se corrige una hora sin pasar por la tabla y luego por otra ventana.
- **Esfuerzo:** M · depende de la #6.

### #8 · [Mejorar] Ver las horas y la tardanza que quedarían, antes de guardar
- **Dónde:** función nueva que ejecuta la corrección real, lee la jornada y la deshace. Nunca un cálculo en el navegador.
- **Cómo lo verificas tú:** lo que promete la ventana coincide con lo que queda al guardar.
- **Esfuerzo:** L, con SQL · **DESCARTÉ:** calcularlo en la pantalla: sería otra copia de `fn_recalcular_jornada`. **SE ROMPE SI:** la función deja rastro al deshacer; la prueba cuenta filas antes y después.

### #9 · [Mejorar] «Siguiente pendiente» después de guardar
- **Cómo lo verificas tú:** se resuelven tres días seguidos sin volver a la lista. **Esfuerzo:** S · depende de la #4.

### #10 · [Mejorar] El historial pasa a un panel lateral
- **Dónde:** `page.tsx:1575-1653`, con `<Drawer>` y «Ver ese día» en cada fila. **Esfuerzo:** S.

### #11 · [Mejorar] Las cuatro tarjetas pasan a una línea
- **Dónde:** `page.tsx:1262-1360`. Horas, tardanza con «Levantar» y horario. **Esfuerzo:** S.

### #12 · [Mejorar · bajo valor] Motivos frecuentes con un toque
- Llenan el texto y se pueden editar; «Otro» exige detalle. Sin SQL. **Esfuerzo:** S.

## 10 · Fuera de esta pantalla
No se midió en producción si ya hay días con dos entradas activas. Si los hay, alguna tardanza u hora pagada puede haber cambiado por la tarea 1.

## 11 · Líneas propuestas para hallazgos-abiertos.md
- [ ] `[pantalla:admin-correcciones]` #1 Correcciones propone una segunda entrada en un día completo — S
- [ ] `[pantalla:admin-correcciones]` #2 `fn_agregar_marcaje` acepta una segunda entrada activa — M
- [ ] `[pantalla:admin-correcciones]` `fn_dia_incoherente` marca roto el día siguiente a una salida de madrugada — M
- [ ] `[pantalla:admin-correcciones]` #3 «Nada pendiente» mientras carga — S

## Historial
| Fecha | Modo | Cumple | Relevancia | Nota |
|---|---|---|---|---|
| 2026-12-29 | completo, sin SQL | 5 | 8.2 | Primer análisis, contra un prototipo externo. Los puntajes son de la pantalla de antes |
