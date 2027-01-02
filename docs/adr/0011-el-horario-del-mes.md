# ADR 0011 — El horario del mes: cada quien dice cuándo puede, su líder lo arma

**Fecha:** 2026-12-27. **Estado:** la parte 1 está en el PR #797, con la 0648 ya pegada (2026-12-28). Las partes 2 a 6 están propuestas y ninguna empezó.
**Decide:** Felipe respondió quince preguntas el 2026-12-27. Lo que dice «Decidido» no se reabre.
**Cambió el 2026-12-29:** la disponibilidad es solo límites con sustento (0656). Reemplaza los puntos 2, 3 y 6 en lo que toca a
la disponibilidad, y la parte 2 de la tabla. Ver «Solo límites», abajo.

## El problema

El horario de diciembre de Tienda TRU se armó aparte, en una página, preguntando persona por persona. Dynamic ya tenía dónde decir la
disponibilidad (0584), pero marcar una semana costaba decenas de toques y casi nadie le respondía a quien la mandaba: el 27-dic había once
esperando en Tienda TRU, nueve de ellas de hacía tres semanas. Y ninguna sede tenía turnos cargados después del 31-dic.

## Decidido

1. **Vive en Dynamic**, no en una página aparte: el horario alimenta tardanzas, faltas y pago.
2. **Se marca tocando.** Todo empieza en «Puedo». Cada día es una barra: un toque marca la mañana o la tarde, deslizar marca horas exactas,
   y un calendario aparte recoge las fechas distintas.
3. **Cada mes, con fecha límite.** Hasta el 15 se marca «sigue igual» o se cambia; hasta el 22 se arma; hacia el 24 se publica el mes
   entero, siete días antes de que empiece.
4. **Nada se aprueba solo.** «Sigue igual» no vuelve a pedir aprobación porque una persona ya la aprobó. Todo cambio la necesita: la de una
   integrante, su líder; la de una líder, DO. A las 48 h sin respuesta la ve también DO, y mientras tanto rige la anterior.
5. **La disponibilidad ayuda a armar el horario; no lo decide.** Manda el bienestar de la tienda, y la pantalla lo dice.
6. **El motivo se elige y se cuenta; el papel se pide después**, si hace falta. «Carga familiar» es un motivo.
7. **Pocas horas libres avisa, no bloquea.**
8. **Dynamic propone el horario con los bloques de la sede; la líder lo ajusta y lo publica.** Reglas fijas: los bloques de mañana y tarde
   y el día largo con una hora de almuerzo; cuatro personas al abrir y una líder en cada turno; un descanso por semana, y nadie pasa de 48 h
   ni de su jornada pactada.
9. **El equipo ve el horario de todas y el motivo general.** Salud y familia salen como «motivo personal». El detalle y el papel los ven
   solo su líder y DO (Ley 29733: la salud es dato sensible).
10. **Las tres sedes desde el principio:** Trujillo, Arequipa y Lima.

## Solo límites (Felipe, 2026-12-29)

**Por qué.** Al usarla, algunas personas marcaban lo que les convenía y no lo que no podían. Medido ese día en producción, en conteos: de 11
personas con algo marcado, 5 eligieron «Otro» y ninguna de ellas bloqueaba más de un día; 6 marcaron horas que «prefieren trabajar». De 29
envíos, 4 tenían respuesta. Y poner un turno encima de un «No
puedo» aprobado no avisaba a nadie: pasó 20 veces en tres semanas, 11 de ellas por más de dos horas.

**Decidido.**

1. **Lo normal es no llenar nada.** Rige el horario de cada quien. Ya no se pide «sigue igual» cada mes: el punto 3 queda sin esa parte.
2. **Solo se registra lo que no se puede**, por estudios, salud, carga familiar u otro trabajo. «Otro», «Prefiero no» y «Prefiero trabajar» se
   van: una preferencia se conversa.
3. **Todo límite termina**, a los 6 meses como máximo, y se renueva. El número está en Parámetros.
4. **Quien aprueba dice si vio la constancia o si no hace falta.** Queda con su nombre y la fecha. El papel no se guarda: reemplaza al punto 6 y
   deja la parte 5 sin urgencia.
5. **Quien no tiene límites sale en blanco.** Antes salía verde entero aunque nunca hubiera contestado: 13 de las 28 personas activas.
6. **Un turno encima de un límite aprobado avisa y no se impide**, en el editor del día, al cambiar varias fechas y en la tabla de la semana.
   «Para atender» lista los que ya están puestos.
7. **Las que esperaban respuesta sin un motivo de esos se cierran** con una explicación. Las que ya estaban aprobadas no se tocan.

**Descartado.** Quitar la sección: los estudios y la salud volverían a pedirse por mensaje, y en esa pantalla viven además la jornada
pactada, las horas autorizadas y los pedidos de cambio. Y guardar los papeles: pide un almacén privado para datos de salud.

**Queda para después.** Preguntar los límites en la preselección, antes del contrato, que es donde más sirven.

## Las partes, en orden

| Parte | Qué entrega | SQL |
|---|---|---|
| 1 | El editor que se toca, en «Lo mío» y en el modal de la líder | 0648 |
| 2 | A las 48 h sin respuesta la ve DO. (Era también «sigue igual» y la fecha límite de cada mes: se quitó el 2026-12-29) | Sí |
| 3 | El armado por bloques, con las reglas de cada sede como parámetros | Sí |
| 4 | Publicar el mes. El horario del equipo con el motivo general se construyó aparte, sin esperar a esta parte (0662, 2027-01-01) | Sí |
| 5 | Pedir y guardar el papel de sustento, en un almacén privado | Sí |
| 6 | La líder escribe el porqué de lo que cambia, y ve qué le falta responder | Sí |

## Lo que cuidó la parte 1

- **La tarde se bloquea desde las 14:30.** La mañana termina 14:15 y la tarde empieza 14:00: se pisan. «Solo mañanas» bloqueaba desde las
  14:00 y le quitaba a esa persona también el turno de la mañana.
- **La media hora de 14:00 a 14:30 se cierra solo si los dos lados dicen lo mismo.** La primera versión la cerraba cuando había algo en la
  otra mitad: con «No puedo» en la tarde y «Prefiero no» en la mañana, según el orden de los toques, prohibía los dos turnos. Lo guardado
  con el corte viejo no se cambia en silencio: la pantalla pregunta «¿Puedes quedarte hasta las 14:30?».
- **A una semana o menos de fin de mes propone regir desde el 1 del siguiente.** Al aprobar una disponibilidad, la anterior se corta ese
  día: proponer «hoy» un 27 cambiaría los últimos días de un mes ya armado. Quien toca una fecha de lo que queda del mes lee por qué no
  entra todavía y ahí mismo puede hacer que empiece ese día, o abrir la aprobada que lo cubre.
- **A fin de mes hay varias aprobadas: la que rige y las que están por empezar.** Las dos pantallas las muestran con su fecha, y se elige
  cuál cambiar. Aprobar una reemplaza solo las que se cruzan con ella (0648): antes, un cambio para los últimos días del mes borraba el mes
  siguiente ya aprobado.
- **Quien aprueba lee todo lo que aprueba**, también las fechas sueltas y lo que deja de valer. El dibujo solo muestra la semana.
- **Lo que tiene fecha de fin no devuelve lo de antes, y se dice antes de enviar y antes de aprobar.** Al terminar, la persona figura que
  puede todo, aunque su «No puedo» de siempre no tuviera fin: la que se corta no revive (0584, 0648). Las dos pantallas lo dicen con la
  misma frase, y también si con eso se pierde el horario fijo.
- **La pantalla de la líder se pone al día sola, pero una tarjeta no cambia mientras la leen.** Si la persona manda otra, la tarjeta lo dice
  y ofrece leerla; las de otras personas llegan al final. Si se reemplazara sola, el toque en «Aprobar» aprobaría algo que nadie leyó.
- **Una vencida no se aprueba.** No cambia ningún turno y cortaba la que sí rige. Se le pide a la persona que mande la de ahora.
- **Reabrir trae todo lo guardado**, también en el modal de la líder. Registrar reemplaza la disponibilidad entera: abrir en blanco la
  borraba sin avisar.
- **Los días van en filas y las horas de lado.** Al revés, pintar horas es el mismo gesto que bajar por la página en el teléfono.
- **Nada se corre al marcar.** En la primera prueba apareció un renglón bajo la barra y el toque siguiente cayó en otro día.
- **Una fecha solo agrega límites.** La base une lo semanal con lo de la fecha; no hay cómo guardar «este martes sí puedo». La pantalla lo
  dice en vez de dejar marcar algo sin efecto. Si hace falta, es un cambio de la parte 2.

## Lo que hereda la parte 3

Un turno puesto a mano sobre un «No puedo» aprobado avisa desde el 2026-12-29 (`lib/admin/limites-en-turnos.ts`), pero no se impide. Por eso
la pantalla le sigue diciendo a la integrante «revisa siempre tus turnos» y no le promete que nunca la pondrán ahí.

## El horario del equipo (0662, 2027-01-01)

- **Se ve de esta semana a las cuatro siguientes.** Las pasadas no: sería un archivo de la asistencia de las demás.
- **Quien va por honorarios sale como cualquiera**, sin decir el vínculo. Dejarla fuera haría que la tabla no cuadre con quien está en la tienda.
- **A quien se le acaba el contrato no se le borra la fila.** Su líder sí ve esa fecha en Horarios; el equipo no tiene por qué enterarse así.
- **Cambiar sigue siendo pedir:** acepta la compañera y aprueba la líder (punto 4). Desde la 0662 sirve también en los días de horario base.
- **Un feriado sin turno puesto no se cambia:** escribir el turno lo volvería obligatorio.

## Descartado

- **Una página aparte (artefacto).** Habría dos horarios: el que se mira y el que paga.
- **Aprobar solo a las 48 h.** Felipe: «no se debe aprobar en automático, todo depende de la aprobación del líder o DO».
- **Mostrar el motivo completo a todo el equipo.** Publicaría datos de salud y de familia.
- **Exigir el papel al enviar.** Frena a quien ya sabe su horario y todavía no tiene la constancia.

## Se rompe si

- Las líderes no responden: la mejor pantalla solo junta una cola más ordenada. Por eso la parte 2 va antes que el armado.
- Una sede cambia sus bloques: el corte 14:00/14:30 es el de Trujillo. La parte 3 lo pasa a parámetros por sede.
- Lima se arma como turno obligatorio con personas por honorarios: un horario impuesto es indicio de relación laboral. Antes de la parte 3
  en Lima hay que consultarlo con el laboralista.
