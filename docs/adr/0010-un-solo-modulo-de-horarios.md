# ADR 0010 — Un solo módulo de Horarios

**Fecha:** 2026-12-26. **Estado:** construido, visto por Felipe en capturas; sin publicar.
**Decide:** Felipe aprobó las dos maquetas (escritorio y teléfono) el 2026-12-26, después de comparar con el horario de diciembre de
Tienda TRU que armó aparte. Pidió juntar las pantallas «sin pestañas sobre pestañas», más visual y sin texto que explique de más, y un
diseño propio para el teléfono.

## El problema

Había cuatro pantallas para una sola pregunta —quién trabaja y cuándo—: Turnos, Horarios, Disponibilidad y Cambios de horario. Quien
armaba la semana saltaba entre ellas, y dentro de Turnos había además dos vistas (Integrada y Semana) que hacían falta a la vez: se
cambia un turno mirando una y se comprueba si alcanza mirando la otra.

El mapa por hora pintaba «más gente = más oscuro», así que la hora con menos gente de la semana era la casilla más pálida. Y contaba en
piso a quien estaba almorzando: en el horario de diciembre, 47 de las 68 casillas de 12 a 16 h decían más gente de la que había.

## Lo decidido

1. **Una pantalla, cuatro secciones en una sola fila:** Semana, Horario base, Disponibilidad, Historial. (Desde el 2026-12-29 son tres pestañas: punto 19.) Cada una tiene su dirección
   (`lib/admin/secciones-horarios.ts`); las viejas redirigen y conservan sus parámetros. No hay un segundo nivel de pestañas.
2. **Semana se mira por hora o por persona, una a la vez.** Abre por hora, que es donde se ve lo que hay que arreglar, y un interruptor
   (`<Conmutador>`) pasa a la fila de cada persona. Juntas en la misma página cargaban la pantalla (Felipe, 2026-12-26, al ver las
   capturas). Un día abierto ocupa el lugar del mapa, y una persona, el de todo.
3. **El color dice el estado, no la cantidad.** Rojo lleno: falta gente y todavía se puede arreglar. Rojo pálido: faltó y ya pasó.
   Papel: justo. Celeste: de más. Una esquina negra: sin líder.
4. **Tres colores para el tipo de turno** (`lib/turno-color.ts`): mañana, día largo, tarde. Los mismos en todas partes. Nunca van solos:
   cada bloque lleva su hora escrita o, en el teléfono, su altura en el día.
5. **La hora de almuerzo se planifica** (`almuerzos_planificados`, 0647) y el mapa la descuenta. No toca horas, turnos ni pago.
6. **El teléfono es otro diseño, no el mismo encogido:** un día a la vez, con la gente dibujada sobre el eje del gráfico.
7. **Una sola cuenta.** El mapa, el panel, el día, la tabla y el teléfono leen las celdas de `celdaConNombres`. Lo que pide atención sale
   de `lib/admin/vista-horarios.ts`. Ninguna pieza cuenta por su lado.

8. **El texto mínimo.** La pantalla dice lo que hace falta para actuar; la explicación va detrás de un «ⓘ» (`<Pista>`). Lo que avisa de
   una consecuencia —un pago que cambia, un expediente firmado, horas de más— se queda a la vista: escondido no lo lee nadie.

9. **Si almuerza se decide con un interruptor en el editor del turno** (2026-12-28, 0649, pedido de Felipe). Mover la HORA del almuerzo sigue
   siendo solo un plan. Decidir SI almuerza cambia las horas que le tocan ese día, y por eso pide lo mismo que cambiar un turno.
10. **La leyenda de los turnos es también el filtro** (2026-12-28). Mañana, Día largo y Tarde esconden a quien no hace ese turno en lo que se
    está mirando: la semana, un día abierto o el horario base. No tocan la cobertura, que siempre cuenta a todo el equipo, y no se guardan
    entre visitas: quien abre la semana y no ve a la mitad del equipo cree que falta gente.

11. **El contrato delimita el horario** (2026-12-28, 0653, pedido de Felipe). Desde y hasta cuándo trabaja cada quien sale de Contratos —el
    pase a planilla, la fecha de fin, la decisión de renovar y el contrato que sigue— por una sola función, `fn_horarios_ventanas`. Quien
    todavía no entra o ya terminó no sale en esa semana, no cuenta en el mapa y no recibe turno al copiar ni al sugerir. DO decide «hasta
    cuándo se queda» desde aquí, pero es la misma decisión de Contratos, no una fecha aparte. La líder ve las fechas y no el motivo.
12. **La parte de arriba tiene tres filas y cada una contesta una pregunta** (2026-12-29, Felipe eligió mirando siete diseños). Qué pantalla
    es; de qué sede y de qué semana; qué falta y cómo se mira. Los avisos van en un botón con su cuenta y el más urgente escrito al lado
    (`<PendientesDeLaSemana>`): eran hasta ocho pastillas con la misma forma que los filtros. El que se elige queda a la vista con una equis.
    La sede lleva un emblema que sale de su tipo y su ciudad (`lib/emblema-de-sede.ts`), con los colores que Retail ya usa. Solo en la
    computadora: el teléfono es otro diseño (punto 6). El selector es una pieza nueva: si pasa a otra pantalla, primero se propone en Retail.
13. **La semana por persona se edita como una hoja de cálculo** (2026-12-29, pedido de Felipe). Se eligen casillas arrastrando, se escribe la
    hora y se guarda todo junto, para esa semana. Sale de comparar cómo lo hacen seis sistemas de turnos: UKG escribe en la casilla, Workday
    junta los cambios y guarda una vez. Es la parte 1 de cuatro; las que siguen son dejar algo fijo a varias personas, Horario base con la
    misma tabla, y ordenar los turnos que ya no coinciden con su base.
    - **Un clic elige; la ventana del día se abre con doble clic o «Abrir el día».** Hoy y los días que pasaron la abren con un clic, porque no
      se cambian de a varios (`fn_publicar_semana` solo acepta días que no llegaron).
    - **El bloque une lo que se ve, no lo que se guarda.** Cada día sigue siendo una fila: la tardanza y el pago se miden por día.
    - **Lo pendiente se cuenta antes de guardar**, en la tabla, las horas y el mapa, con las mismas funciones de siempre.
    - **Los avisos no apagan «Guardar»**, uno por tema. La excepción es la que ya existía: preselección en feriado se confirma.
    - **Los atajos están en la esquina de la tabla y parpadean hasta que se abren una vez** (pedido de Felipe). Parpadean aunque las animaciones
      estén apagadas: es la única señal que no es de espera (`data-senal`), y dura menos de cinco segundos cada vez que se entra.
    - **Un arrastre no le pone turno a un feriado que no lo tenía** (0650): con turno puesto, si no viene cuenta como falta. Elegido solo, sí.
14. **Honorarios y preselección se suman con un botón, apagado al entrar** (2026-12-29, pedido de Felipe). Normalmente quien cobra por honorarios
    no sale y quien está en preselección no cuenta. «Sumar…» las muestra con su turno y su ícono, y el mapa las cuenta: responde «¿alcanza con
    ellas?». No se guarda entre visitas, porque encendido el mapa dice que alcanza con gente que no cuenta. La propuesta y el borrador no lo
    miran nunca (`fueraDelPlan`, `turnoDelPlanMin`): si los días por honorarios entraran ahí, publicar les borraría el turno.
    Sí se editan en la tabla como cualquiera, y lo que se guarda es su turno real. Con cambios sin guardar no se deja de sumar: se esconderían.
15. **El almuerzo es el sello del terminal, y sale aunque no tenga hora** (2026-12-29, pedido de Felipe). Era una taza que solo aparecía con la
    hora puesta, y casi nadie la pone: no se veía ninguna. Va el círculo ámbar completo (`SelloDeAlmuerzo`, copia de `InsigniaDeEstado`), asomado
    por la esquina derecha del turno, y con hora su tramo se pinta del mismo ámbar. El tenedor suelto, del color de la letra, se probó y se
    descartó: no resaltaba. También se descartaron seis dibujos distintos: Felipe pidió «solo un ícono sobresaliente como en el terminal».
    En un bloque de varios días va uno por día: uno solo al final, sobre el domingo, parecía decir que ese era el único con almuerzo.
16. **El mapa se dice con palabras, no con signos** (2026-12-29, pedido en el chat: «me costó unos minutos entender para qué eran esos números de
    suma y resta»). Cada casilla lleva cuántas hay y, debajo, «falta 1», «justo» o «1 de más»; decía «5 −1» y se leía como una resta. El panel
    da la cuenta entera, «5 en piso, se necesitan 6»; decía «8 de 7». Las palabras salen de un solo sitio (`estadoEnPalabras` y
    `cuentaEnPalabras`, en `vista-horarios.ts`). La leyenda de colores sale solo con un día abierto, donde las casillas no tienen ancho para la
    palabra. Precisa el punto 8: el texto mínimo es el que hace falta para entender, y un número sin su unidad no alcanza.
17. **Lo que se arma en la semana se guarda para esos días, fijo o entre dos fechas, a varias personas a la vez** (2026-12-29, parte 2 de cuatro).
    - **Nace siempre en «Solo esta semana»**, también la siguiente tanda de cambios. Dejar algo fijo mueve las tardanzas de todos los días que
      siguen: se elige a propósito, y el botón cambia a «Dejar fijo».
    - **Antes de guardar se lee qué queda**, una línea por persona, y por tema lo que no se ve en esa semana. Lo contesta la base
      (`fn_cambios_de_semana_plan`), es lo que recorre la que guarda, y sin esa respuesta no se guarda.
    - **Lo elegido a mano cambia aunque hoy sea descanso o feriado.** En las otras semanas los descansos y feriados se quedan, y se dice cuáles.
    - **Todo o nada, y por las puertas de siempre** (0655): son funciones nuevas que llaman a las de la 0586, la 0649 y la 0650. No se reescribió
      ninguna de las que mueven tardanzas u horas.
    - **El almuerzo que no cuadra se corrige con un botón, no solo** (decisión de Felipe): cambia las horas que le tocan a alguien, y con eso el
      pago de quien tiene jornada pactada. Con otra hora se vuelve a preguntar, porque la respuesta era para ese turno.
    - **A quien cobra por honorarios no se le deja un horario fijo**, salvo con su pase a planilla programado: no tiene jornada que cumplir.
    - **La franja no puede sacar «Guardar» de la pantalla**: los avisos y lo que cambia se desplazan dentro de un tope. En 1280 × 720 lo sacaban.
      Y si al crecer tapa a quien se está cambiando, la página se corre lo justo; nunca mientras se arrastra ni al desplazarse a mano.
18. **Horario base usa la misma tabla que Semana, y se tiene que notar que no es lo mismo** (2026-12-29, parte 3 de cuatro). Felipe vio la
    maqueta, preguntó «¿de qué se diferencia de Semana?» y, con la versión más simple al lado, eligió la completa.
    - **Semana son fechas; Horario base se repite.** Aquí las columnas dicen «Lun» y no «Lun 28», no hay «Solo esta semana», y el botón dice
      desde cuándo: «Dejar fijo desde el 4 ene».
    - **Los días van sin fecha también al guardar** (0657). Con la fecha de un lunes que todavía no llega, la 0655 trataría ese lunes como elegido a
      mano: le pondría turno a un feriado y quitaría un descanso que alguien ya dio. La función lo comprueba.
    - **«Cómo queda»** muestra hoy y cada fecha en que cambia el horario de alguien. Reemplaza a «12 programados», que decía cuántos y no qué.
    - **El motivo es opcional** al cambiar arrastrando, y va delante de lo que cambió. En la ventana de cada persona sigue siendo obligatorio.
    - **Una sede a la vez, la misma que en Semana.** Lo que hay que atender en otra sede sale igual, con su nombre.
    - **Lo que no es de la tabla se quedó en la ventana de la persona:** empezar hoy mismo, copiar el de otra, los anteriores, el puesto base y
      corregir días ya trabajados. Asignar a varias desde una ventana se quitó: guardaba persona por persona, y si una fallaba las demás ya
      habían cambiado.
19. **Horario base deja de ser una pestaña: es «Siempre», dentro de Semana** (2026-12-29, Felipe eligió entre cuatro ideas que probó en una
    demo). Con la misma tabla (punto 18) las dos parecían copias, y al compararlas preguntó «¿por qué los horarios no coinciden?».
    - **Un interruptor, «Esta semana | Siempre».** Cada lado sigue cargando lo suyo y con su dirección: `/admin/horarios/base` abre igual, porque
      la Bandeja, Desempeño y Planilla mandan ahí. Con cambios sin guardar no se pasa, y al volver se está en la misma semana.
    - **«Siempre» no se puede confundir:** marco y franja rojos, columnas sin fecha y un botón que dice desde cuándo queda fijo.
    - **«Esta semana» dice qué días no siguen lo de siempre:** una esquina del color de la letra, y al elegir ese día, cuál era. No es roja: en una
      campaña más de la mitad de los días son distintos a propósito, y en esta tabla el rojo ya dice «elegido». Un feriado no se marca.
      En el teléfono la esquina va en el bloque de cada día, y cuál era el horario de siempre se lee al tocar a la persona, donde hay lugar.
    - **Bajo cada nombre, «fijo desde 28 dic»**, y no «desde»: en la otra vista esa línea habla de su contrato.
    - Lo que solo se hace en la ventana de cada persona (puesto base, corregir días ya trabajados) no se movió.

## Lo que se descartó

- **Comparar lo fijo con lo que se trabaja y proponer «dejar fijo» lo que ya es costumbre** (2026-12-29). Se midió antes de construirla, en
  producción y solo con conteos: cero costumbres en las cuatro sedes, mirando 4, 6 u 8 semanas. En Tienda TRU más de la mitad de los días eran
  distintos a lo fijo, pero sin repetirse. Si se retoma, cuentan solo las semanas desde que rige el horario actual: sin esa regla proponía volver
  a horarios que ya se habían reemplazado. También quedaron fuera los relevos (quien entra recibe el horario de quien termina) y las plantillas.
- **«5 de 6» en cada casilla.** Se entiende cuando falta gente y deja de entenderse cuando sobra: «8 de 7».
- **«Faltó 1» en las horas que ya pasaron.** En un sistema de asistencia, «faltó» es que alguien no vino.

- **Celdas combinadas de verdad**, como en Excel: un turno de lunes a jueves en una sola fila. Cambiar el miércoles obligaría a separarlas, y
  todo lo que lee turnos lo hace por día.
- **Un aviso por persona.** Cambiar a tres daba nueve renglones.

- **Una fecha «se queda hasta» propia de Horarios.** Habría dos verdades: la persona terminaría un día para el horario y otro para su contrato
  y su pago.
- **Borrar los turnos puestos después del último día.** Se quedan sin mostrarse: si se renueva, vuelven a verse.
- **Pestañas dentro de Turnos.** Es lo que ya había, y Felipe pidió que no.
- **Las tarjetas Mañana, Tarde y Líderes del día.** Contaban por su lado: decían «completo» en un día en que el mapa marcaba «Falta 1» y
  «Sin líder». Se quitaron con su cálculo (`cobertura-tramos.ts`).
- **Suponer el almuerzo** (por ejemplo, la mitad del turno). Un número inventado en el mapa es peor que uno que se sabe incompleto.
- **Una tabla con desplazamiento lateral en el teléfono.** Con siete columnas en 390 px no se lee ni la hora de entrada.

## Se rompe si

- DO no registra en Contratos quién sigue: a 60 días o menos sin decidir, la persona sale del horario al terminar su contrato.
- Cambia lo que contesta `fn_horario_en_fechas_plan` y no `fn_cambios_de_semana_plan`: lo vigila la prueba 539.
- La selección deja elegir una casilla que la base rechaza (el turno propio de una líder, alguien de administración, un día que ya llegó): el
  guardado es todo o nada, y una sola hace fallar a las demás. Lo decide `seEdita`, en la página.
- Horario base manda a guardar la fecha de un día que todavía no llega: lo rechaza la 0657, y lo vigila la prueba 541.
- Alguien vuelve a contar gente en una de las piezas: dos partes de la misma pantalla se contradicen.
- Un color de turno se usa para un estado, o al revés.
- Se agrega un color nuevo al tema oscuro y no al de impresión: lo caza `tests/vidrio-papel.test.ts`.

## Pendiente

Los cinco colores nuevos (`turno-manana`, `turno-largo`, `turno-tarde`, `sobre-tarde`, `de-mas`) hay que proponerlos en Retail, que manda
en el diseño.
