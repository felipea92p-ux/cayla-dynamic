# Pantalla — Horario base (`/admin/horarios/base`)

> Modo: completo, sin SQL de producción · Fecha: 2026-12-29 · Rol/sede: Admin, todas las sedes · Datos: captura de Felipe (producción) y base local con datos inventados
> SHA analizado: `b2c77948` — si esos archivos cambian después, este análisis está vencido
> Archivos: `horarios/base/page.tsx` (1401 líneas, client) · `components/horarios/fila-base.tsx` · `fn_set_horario_semanal` (0444) · `fn_corregir_horario_retroactivo` (0447) · `horarios_asignados`
> Otra sesión tocándola: no en este momento. La parte 3 de la semana editable (`estado.md`, 2026-12-29) la va a tocar.

## 0 · Veredicto
Se queda y se actualiza. El dato es la base de tardanzas, faltas y planilla; lo que quedó atrás es la forma de editarlo.
**Cumple su finalidad:** 5/10 (tope por los defectos 1 y 2) · **Relevancia:** 8.2/10 — Núcleo

## 1 · Finalidad declarada
«Lo que le toca a cada persona una semana normal. Un turno puesto en Semana manda sobre él, solo ese día.» Fuente: la ayuda de la pantalla y ADR 0010. Docs y pantalla coinciden.

## 2 · Objeción
Asignar en bloque es el camino más rápido y el menos vigilado: arranca en 54 h por semana y no avisa de los turnos que quedan diciendo otra cosa. De esas horas salen tardanzas.

## 3 · Lo que está bien y no se toca
- Un cambio conserva lo anterior y no pisa el pasado (0444). `[código 0444]`
- «Corregir días ya trabajados» muestra qué cambia antes de guardar y se bloquea si hay un expediente firmado (0447). `[código page.tsx:1290-1395]`
- Mismos colores y filtro de turnos que Semana. `[visto]`
- Dirección y honorarios no cuentan como «sin horario». `[código page.tsx:591]`

## 4 · Las seis dimensiones
| Dimensión | Puntaje | Hallazgo principal | Evidencia |
|---|---|---|---|
| Estética | 7 | En Central, 4 de 4 filas no tienen nada que mostrar y ocupan la mitad de la primera pantalla | `[visto]` |
| Lógica de negocio | 5 | En bloque: 54 h por defecto, sobre el máximo legal de 48, sin aviso | `[visto en local]` |
| Arquitectura | 6 | En bloque guarda persona por persona desde el navegador: si una falla, las demás ya cambiaron, y no dice por qué falló | `[código page.tsx:755-775]` |
| Funciones | 6 | «Programado» no dice qué cambia | `[visto]` |
| Utilidad | 5 | Cada día parece editable y abre la semana entera; en Semana el mismo gesto elige una casilla | `[código fila-base.tsx:64-68]` |
| Conexión | 8 | 22 funciones de la base la leen | `[local]` |

### Qué se detiene si se quita (medido en local, con marcha atrás)
Borrando todos los horarios base: las faltas detectadas desde el 1 de noviembre pasan de 75 a 6, y las 14 jornadas del periodo abierto que no tenían turno quedan sin medir. Son datos inventados: sirve la dirección, no el número.

### Lo que se probó en el navegador
1. Tocar el martes de una integrante abre los siete días.
2. A una integrante se le cambió solo el día libre desde el 5 de enero. La fila dice «Programado desde 05 ene. 2027: 10:00–20:00», igual que hoy. En la captura pasa lo mismo: `[integrante]` tiene 14:00–21:00 y su programado dice 14:00–21:00.
3. Se programó un horario desde el 12 de enero a alguien que trabaja hasta el 8: guardó sin avisar. En la captura, `[integrante]` trabaja hasta el 31 de diciembre y tiene uno programado desde el 5 de enero.
4. En bloque, sin tocar las horas, quedaron dos personas con 54 h. Cada una tenía 20 turnos puestos con otra hora y el aviso solo dijo «Horario asignado a 2 personas».

## 5 · Relevancia
| Criterio | Peso | Puntaje | Por qué |
|---|---|---|---|
| Gestión | ×2 | 9 | Rige todo día sin turno puesto |
| Dinero y obligación legal | ×1 | 9 | Tardanzas, faltas, jornada pactada, feriados y provisiones |
| Frecuencia | ×1 | 5 | Se toca al entrar alguien o cambiar de temporada |
| Qué se detiene | ×1 | 9 | Sin él no se mide el día |

Relevancia = (18 + 9 + 5 + 9) / 5 = **8.2**.

## 6 · Conexión con el sistema
- **Aguas arriba:** Contratos (`fn_horarios_ventanas`), Equipo (vínculo, jornada, puesto base).
- **Aguas abajo:** jornadas, faltas, planilla, provisiones, cierre automático, Lo mío, Dashboard, Reporte de sede, Bandeja (sin horario).
- **Módulos vecinos:** Semana también escribe el horario base («De aquí en adelante», «Hacer permanente»), sin pedir motivo: lo redacta la base (0650). Aquí el motivo es obligatorio.
- **Si Supabase no responde:** avisa y conserva lo último que mostró.

## 7 · Las 12 tareas, por importancia
1. **Corregir · En bloque, avisar de los turnos que quedan distintos.** `page.tsx:755` no llama a `turnosDesactualizadosPor` (681), y el cambio de una persona sí. Verificas: asignas a dos con turnos puestos y el aviso los cuenta. S.
2. **Corregir · En bloque, no arrancar en 08:00–18:00 de lunes a sábado.** `page.tsx:176` y `667`. Arrancar vacío o con el horario que más se repite en la sede, y avisar sobre 48 h y si no queda día libre. S.
3. **Corregir · Avisar si el horario empieza después de su último día.** `page.tsx:1049` y los dos cajones; el dato ya está en `ventanas`. S.
4. **Mejorar · «Programado» dice qué cambia.** `page.tsx:1050`. Solo los días distintos: «desde el 5 ene: libre lunes en vez de sábado». S.
5. **Reconstruir · La misma tabla de Semana** (parte 3 ya decidida, ADR 0010 punto 13). Arrastrar, escribir la hora, copiar entre personas, un solo «Rige desde» y un motivo. L.
   DECIDÍ: reusar la tabla. DESCARTÉ: una tabla propia, porque serían dos ediciones que se separan. SE ROMPE SI: alguien confunde esta semana con todas; el botón tiene que decir «Guardar desde el 5 de enero».
6. **Reconstruir · Guardar a varias personas todo o nada.** Función nueva, compartida con la parte 2 («dejarlo fijo a varias personas»). M, con migración. Antes de la 5. Toca tardanzas: md5 de producción antes de escribir y antes de entregar, prueba con `begin … rollback`, y se pega antes de fusionar.
7. **Mejorar · Ver el horario base en otra fecha** («Hoy» o «5 de enero»). Con 12 programados, hoy no se puede ver la semana de enero completa. M.
8. **Mejorar · Juntar a quienes no llevan horario** en una línea al final de su sede. S.
9. **Mejorar · «Para atender» solo con lo que se atiende:** sin horario, programado después de su contrato, más de 48 h, sin día libre, no suma su jornada pactada. «12 programados» es información, no un pendiente. M.
10. **Replantear · Un motivo, una regla.** Mismo cambio, dos exigencias (aquí obligatorio, en Semana automático). Decide Felipe. S.
11. **Conectar · «Ver si alcanza»:** lleva al mapa de Semana de una semana sin turnos, que ya cuenta con el horario base. No contar gente aquí (ADR 0010, «Se rompe si»). S.
12. **Futuro · Plantillas por sede** («Mañana», «Tarde», «Día largo»). Es la parte 3 del ADR 0011; no construirla dos veces. `futuro`

## 8 · Estrategia alternativa
| | Ganas | Pagas |
|---|---|---|
| **A. Actualizarla con la tabla de Semana** (recomendada) | Una sola forma de editar; corrige lo de hoy | Una migración y una reconstrucción |
| **B. Meterla dentro de Semana** | Una sección menos | Un cambio de una semana se confunde con uno para siempre; se pierde ver todas las sedes juntas |
| **C. Reemplazarla por plantillas** | Alta más rápida | En tienda cada quien rota distinto dentro de la semana; la excepción sería la regla |

## 9 · Fuera de esta pantalla
El 2026-12-27 ninguna sede tenía turnos después del 31 de diciembre (`estado.md`). Si sigue así, desde el 1 de enero esta sección decide a qué hora le toca a todo el equipo. No se volvió a medir.

## 10 · Líneas propuestas para hallazgos-abiertos.md
- [ ] `[pantalla:admin-horarios-base]` #1 En bloque no avisa de los turnos que quedan distintos — S
- [ ] `[pantalla:admin-horarios-base]` #2 En bloque arranca en 54 h por semana — S
- [ ] `[pantalla:admin-horarios-base]` #3 Se programa un horario después del último día sin avisar — S
- [ ] `[pantalla:admin-horarios-base]` #4 «Programado» no dice qué cambia — S

## Historial
| Fecha | Modo | Cumplimiento | Relevancia | Tareas cerradas |
|---|---|---|---|---|
| 2026-12-29 | completo, sin SQL | 5 | 8.2 | — |
