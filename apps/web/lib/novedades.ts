import { hoyLima, puedeVerNovedad, type AudienciaNovedad } from "@cayla-dynamic/shared";

// ============================================================================
// Novedades del sistema — lo que mejoró en Dynamic, dicho para quien lo usa.
// ============================================================================
//
// QUÉ PROMETE
//   Que cada mejora que alguien del equipo nota al usar el sistema quede
//   escrita aquí, en palabras de quien usa la pantalla, y aparezca en
//   /admin/anuncios. Es una lista escrita a mano: nadie la genera sola.
//
// QUÉ ASUME
//   Que quien fusiona un cambio visible agrega su entrada EN EL MISMO PULL
//   REQUEST. Nada lo obliga —ver «SE ROMPE SI»—; la regla está en CLAUDE.md.
//
// POR QUÉ ESTÁ EN EL CÓDIGO Y NO EN LA TABLA `anuncios`
//   · Sale en el mismo despliegue que la mejora que cuenta, ni antes ni
//     después. Una fila en `anuncios` la pega Felipe a mano, y la migración
//     se pega ANTES de fusionar: el aviso «ya puedes hacer X» estaría en
//     pantalla mientras X todavía no existe.
//   · No cuesta un SQL a producción por cada texto.
//   · `anuncios.publicado_por` exige una persona real: las novedades no las
//     firma nadie de DO, y meterlas ahí mezclaría la voz de la empresa con la
//     del sistema. Por eso van en una sección aparte y con su propia etiqueta.
//
// POR QUÉ NO SE GENERAN DESDE LOS COMMITS
//   Se midió el 2026-09-19: de los 169 commits sin fusiones desde el 15 de
//   septiembre, 42 son «La consulta de qué falta pegar se pone al día sola» y
//   otros 13 son renumeraciones y rescates de migraciones — sin contar pruebas,
//   lint ni documentos. Es bastidores. Lo que el equipo llegó a notar son unas
//   pocas mejoras, y decidir cuáles es criterio de una persona, no de un script.
//
// QUÉ VA Y QUÉ NO VA
//   Va: lo que alguien nota —una pantalla que dice algo nuevo, un error que
//   dejó de pasar, un botón que antes no había—. Se cuenta qué cambió y por
//   qué le sirve a quien lo lee, nunca cómo se hizo.
//   No va: refactores, pruebas, migraciones internas, renumeraciones.
//
//   NUNCA una regla de pago, un descuento, una tardanza o algo disciplinario
//   como forma de avisar. «Leído» en Anuncios es un marcador liviano, sin
//   acuse (ver el encabezado de la 0351): no prueba que nadie se enteró, y
//   la ley exige poder probarlo. Lo que cambie cuánto se le paga a alguien
//   viaja por la Política salarial, que está versionada y se acusa; aquí, como
//   mucho, se avisa que hay algo nuevo que leer allá.
//
//   Sin nombres, sin montos, sin documentos. La audiencia es relevancia, no
//   confidencialidad: este archivo baja al navegador de todo el mundo.
//
// CÓMO SE AGREGA
//   Una entrada nueva ARRIBA de la lista, en el mismo PR que el cambio.
//   `id` = `AAAA-MM-DD-lo-que-cambio`, único y para siempre. `fecha` = el día
//   en que se fusiona (main se publica sola, así que es el día en que llega a
//   producción); si el PR se fusiona otro día, se corrige antes de fusionar.
//   Una entrada publicada no se edita ni se borra: si algo salió mal contado,
//   se agrega otra que lo corrija —el mismo criterio de `anuncios`, que se
//   anulan y no se editan.
//
// «NUEVA» Y «ENTENDIDA»
//   Una novedad está PENDIENTE para una persona si es de los últimos
//   `DIAS_COMO_NUEVA` días Y ella no la marcó como entendida. La marca vive en
//   `novedades_vistas` (0480), por persona y en la base, no en el navegador: en
//   un equipo compartido un «visto» del navegador le ocultaría a la segunda
//   persona lo que nunca vio (la objeción que descartó `localStorage` en la
//   Bandeja, ver `bandeja-mia.ts`).
//   La ventana de días sigue a propósito: sin ella, el día que esto sale cada
//   persona tendría toda la lista pendiente, y quien vuelve de vacaciones
//   encontraría un mes de avisos viejos empujando lo importante.
//
//   Hasta el 2026-09-19 «Nueva» era solo por fecha y no se guardaba nada. Cambió
//   cuando se pidió mostrarlas en «Lo mío», la primera pantalla de cada
//   persona: una tarjeta que ahí no se puede descartar se aprende a ignorar.
//
//   Si la base no responde, o la 0480 aún no está pegada: «Lo mío» calla las
//   novedades —mostrar algo que no se puede descartar es peor que no mostrarlo—
//   y Anuncios las muestra por fecha, sin botón. Ninguna se pierde: siempre
//   quedan en Anuncios.
//
// EL PRIMER PÁRRAFO TIENE QUE VALER SOLO
//   «Lo mío» muestra únicamente el primer párrafo de `queMejoro` (lo demás
//   queda en Anuncios). Si lo que hace útil a la novedad está en el segundo,
//   en «Lo mío» no se ve.
//
// SE ROMPE SI
//   Se fusiona un cambio visible sin su entrada: la sección envejece y, sin
//   decirlo, le cuenta al equipo que nada mejora. Si alguien escribe aquí una
//   regla de pago pensando que «ya se avisó». Y si el formato del id cambia en
//   un solo lado —esta lista o el `check` de `novedades_vistas`—: una novedad
//   legítima dejaría de poder marcarse; `tests/novedades.test.ts` compara las dos.
// ============================================================================

export interface Novedad {
  /**
   * `AAAA-MM-DD-lo-que-cambio`: solo minúsculas, cifras y guiones, hasta 100
   * caracteres (`FORMATO_ID_NOVEDAD`). Único y estable: nunca se reutiliza ni se cambia.
   */
  id: string;
  /** Día de Lima (`2026-09-18`) en que llegó a producción. */
  fecha: string;
  titulo: string;
  /** Qué mejoró, en lenguaje de quien usa la pantalla. Párrafos separados por línea en blanco. */
  queMejoro: string;
  audiencia: AudienciaNovedad;
}

/** Cuántos días una novedad se muestra como «Nueva» desde su fecha. */
export const DIAS_COMO_NUEVA = 14;

/**
 * La forma de un `id`. Es el MISMO patrón del `check` de `novedades_vistas`
 * (0480): la base no conoce la lista, solo rechaza lo que no tiene forma de id.
 */
export const FORMATO_ID_NOVEDAD = /^[0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z0-9]+(-[a-z0-9]+)*$/;
export const LARGO_MAXIMO_ID_NOVEDAD = 100;

// La más reciente primero. Ver «CÓMO SE AGREGA» arriba.
export const NOVEDADES: readonly Novedad[] = [
  {
    id: "2027-01-01-horario-del-equipo",
    fecha: "2027-01-01",
    titulo: "Ya puedes ver tus próximas semanas y el horario de todo tu equipo",
    queMejoro:
      "En «Mis turnos» ves esta semana y las cuatro que vienen. Con «Todo el equipo» miras el horario de tu sede como lo armó tu líder de equipo: quién " +
      "viene cada día, a qué hora y quién descansa.\n\n" +
      "Si alguien tiene un turno del mismo largo a otra hora, toca «Pedir cambio». Primero acepta tu compañera y después lo aprueba tu líder de equipo; " +
      "mientras tanto, tu turno sigue igual. Se pide para las próximas tres semanas.",
    audiencia: "todos",
  },
  {
    id: "2027-01-01-cierre-con-adelantos",
    fecha: "2027-01-01",
    titulo: "Al cerrar, el monto que falta registrar ya cuenta bien los adelantos",
    queMejoro:
      "Cuando alguien ya cobró su liquidación y además tenía adelantos, Planilla pedía registrar menos de lo que de verdad se le había pagado.\n\n" +
      "Ahora el aviso, y «Ya le pagué aparte», muestran el monto completo, y el periodo no se cierra hasta que esté registrado.",
    audiencia: "do",
  },
  {
    id: "2026-12-30-bandeja-por-area",
    fecha: "2026-12-30",
    titulo: "Los módulos de la Bandeja van en una columna",
    queMejoro:
      "En la «Bandeja», los módulos están a la izquierda, por área y en el mismo orden del menú, y no se mueven cuando bajas por la lista. De un vistazo " +
      "ves cuánto tiene cada uno, qué está vencido y qué está al día.\n\n" +
      "Toca uno para ver solo lo suyo, y «Todo» para volver. En el teléfono siguen en una fila que se desliza, con lo pendiente primero.",
    audiencia: "panel",
  },
  {
    id: "2026-12-30-bandeja-dice-que-cambia",
    fecha: "2026-12-30",
    titulo: "La Bandeja te dice qué cambia en cada pedido de datos",
    queMejoro:
      "Cuando alguien pide cambiar algo de su ficha, en la «Bandeja» ves cada dato con su nombre, el valor nuevo y debajo cuál tenía antes. Lo que queda " +
      "igual dice «No cambia».\n\n" +
      "También ordenamos las fichas y los detalles de las demás pantallas: cada dato va con su nombre aparte, y lo que no está registrado lo dice.",
    audiencia: "panel",
  },
  {
    id: "2026-12-30-mis-datos-por-temas",
    fecha: "2026-12-30",
    titulo: "«Mis datos» ahora está ordenado por temas",
    queMejoro:
      "En «Info», «Mis datos» tiene una tarjeta por tema: contacto, contacto de emergencia, cuenta de banco, familia y estudios, identidad y trabajo. En " +
      "cada una ves si la puedes cambiar tú o si la corrige Desarrollo Organizacional, y qué te falta completar.\n\n" +
      "Para cambiar algo, toca «Editar» en ese tema: se abre listo para escribir y se envía por separado. Mientras lo revisan, el dato dice «En revisión».",
    audiencia: "todos",
  },
  {
    id: "2026-12-29-correcciones-dice-que-le-falta-a-cada-dia",
    fecha: "2026-12-29",
    titulo: "Correcciones te dice qué le falta a cada día",
    queMejoro:
      "En «Correcciones», a la izquierda, cada pendiente ya dice su problema: «Falta la entrada», «Entrada repetida», «Salida por confirmar». Al abrirlo ves " +
      "el día en una línea, con la marca que falta en su sitio y el botón para arreglarlo.\n\n" +
      "Para cambiar una hora, tócala. Antes de guardar ves cómo estaba y cómo queda, y después puedes pasar directo al siguiente pendiente. El historial " +
      "de cada persona se abre a un costado, y en el teléfono todo entra en la pantalla.",
    audiencia: "panel",
  },
  {
    id: "2026-12-29-esta-semana-y-siempre-en-una-sola-pantalla",
    fecha: "2026-12-29",
    titulo: "Horario base ahora está dentro de Semana, y se llama «Siempre»",
    queMejoro:
      "En «Horarios» ya no hay una pestaña «Horario base». Al lado de las pestañas eliges «Esta semana» o «Siempre». «Siempre» es lo que se repite todas " +
      "las semanas: lleva un marco rojo para que no se confunda.\n\n" +
      "En «Esta semana», por persona, una esquina oscura marca los días que no siguen lo de siempre. Elige uno y abajo dice cuál es su horario de siempre. " +
      "En el teléfono, toca a la persona y lo lees en su semana.",
    audiencia: "panel",
  },
  {
    id: "2026-12-29-horario-base-se-cambia-arrastrando",
    fecha: "2026-12-29",
    titulo: "El horario base se cambia arrastrando y se ve cómo va a quedar",
    queMejoro:
      "«Horario base» ahora usa la misma tabla que «Semana». Es lo que se repite todas las semanas: si alguien cambia un solo día, va en «Semana»; si " +
      "cambia para siempre, va aquí.\n\n" +
      "Arrastra sobre los días que cambian, escribe la hora y elige desde cuándo queda fijo, para una persona o para varias a la vez. En «Cómo queda» " +
      "eliges una fecha y ves el horario de ese día, con lo que cambia punteado.\n\n" +
      "En el teléfono, toca a la persona, sus días y la hora. Sus horarios anteriores y su puesto están al tocar su nombre.",
    audiencia: "panel",
  },
  {
    id: "2026-12-29-lo-que-armas-en-la-semana-se-deja-fijo",
    fecha: "2026-12-29",
    titulo: "Lo que armas en la semana se puede dejar fijo, a varias a la vez",
    queMejoro:
      "En «Horarios», por persona, cambia las casillas que quieras y, antes de guardar, elige hasta cuándo vale. «Solo esta semana» viene elegido. " +
      "«Fijo desde» lo deja como su horario base. «Entre fechas» es por un tiempo, y después vuelve su horario de siempre.\n\n" +
      "Antes de guardar lees qué le queda a cada una y qué más cambia en las semanas que no estás viendo. Se guarda a todas o a ninguna.\n\n" +
      "Si a un turno le sobra o le falta el almuerzo, el aviso trae un botón para corregirlo a todas de una vez. Ya no hay que abrir día por día.",
    audiencia: "panel",
  },
  {
    id: "2026-12-29-mi-disponibilidad-es-solo-para-limites",
    fecha: "2026-12-29",
    titulo: "Mi disponibilidad ahora es solo para lo que no puedes",
    queMejoro:
      "Si puedes trabajar siempre, ya no tienes que llenar nada. En «Lo mío», «Mi disponibilidad» queda para los días u horas que no puedes por " +
      "estudios, salud, carga familiar u otro trabajo.\n\n" +
      "Marcas lo que no puedes, eliges el motivo y hasta cuándo dura, seis meses como máximo. Si sigues igual, lo renuevas. Ten a la mano tu constancia, " +
      "como tu horario de clases: se muestra, no se sube.\n\n" +
      "Lo que prefieres se conversa con tu líder de equipo. Si lo que mandaste antes era una preferencia, ahí mismo verás que se cerró.",
    audiencia: "todos",
  },
  {
    id: "2026-12-29-horarios-avisa-un-turno-encima-de-un-limite",
    fecha: "2026-12-29",
    titulo: "Horarios avisa si un turno cae encima de un límite",
    queMejoro:
      "Al poner un turno en horas que alguien no puede, con su límite ya aprobado, la pantalla lo dice antes de guardar. En «Para atender» están los que ya " +
      "quedaron así esa semana. Avisa; decides tú.\n\n" +
      "En «Disponibilidad», quien no tiene límites sale en blanco. Al aprobar uno, dices si viste la constancia o si no hace falta.",
    audiencia: "panel",
  },
  {
    id: "2026-12-29-horario-base-dice-que-cambia",
    fecha: "2026-12-29",
    titulo: "Horario base te dice qué cambia y qué revisar",
    queMejoro:
      "En «Horarios», «Horario base», un horario programado ahora dice qué cambia: por ejemplo, «lun libre, sáb 10:00–20:00». Antes solo mostraba las " +
      "horas, y si cambiaba el día libre parecía igual.\n\n" +
      "Al guardar, te avisa si quedaron turnos ya puestos con la hora de antes, también cuando asignas a varias personas a la vez. Y antes de guardar te " +
      "dice si la semana pasa de 48 horas, si no queda un día libre o si el horario empieza después del último día de la persona.",
    audiencia: "panel",
  },
  {
    id: "2026-12-29-horarios-marca-hoy-y-resalta-a-una-persona",
    fecha: "2026-12-29",
    titulo: "Horarios marca el día de hoy y resalta las horas de cada quien",
    queMejoro:
      "En «Horarios», en «Por persona», el día de hoy lleva la palabra «Hoy» encima de su fecha.\n\n" +
      "Pasa el ratón por un nombre de la izquierda: sus horas crecen y las demás filas se apagan, para leer su semana sin perder la línea.",
    audiencia: "panel",
  },
  {
    id: "2026-12-29-el-historial-de-horarios-muestra-todo",
    fecha: "2026-12-29",
    titulo: "El Historial de Horarios muestra todos los cambios",
    queMejoro:
      "En «Horarios», el Historial dice cuántos cambios hay en el período y, si son muchos, trae los anteriores con «Ver más». Antes mostraba los " +
      "300 más recientes y no avisaba que había otros.\n\n" +
      "Quien ve varias sedes empieza viendo todas, con la sede debajo de cada nombre. Y cuando alguien pasa a descanso, ahora se lee de qué día es.",
    audiencia: "panel",
  },
  {
    id: "2026-12-29-horarios-dice-con-palabras-si-falta-gente",
    fecha: "2026-12-29",
    titulo: "Horarios dice con palabras si falta gente",
    queMejoro:
      "En «Horarios», cada casilla dice cuántas personas hay en piso y, debajo, «falta 1», «justo» o «1 de más». Antes decía «5 −1» y parecía una resta.\n\n" +
      "Toca una casilla y a la derecha lees la cuenta completa: «5 en piso, se necesitan 6». También dice quién es líder y quiénes descansan ese día.",
    audiencia: "panel",
  },
  {
    id: "2026-12-29-horarios-con-honorarios-y-preseleccion",
    fecha: "2026-12-29",
    titulo: "Horarios: mira si alcanza sumando a honorarios y preselección",
    queMejoro:
      "En «Horarios», junto a los filtros, toca «Sumar…»: aparecen con su turno y el mapa las cuenta. El recibo marca a quien cobra por honorarios, y " +
      "el reloj de arena, a quien está en preselección. Tócalo otra vez y vuelve a contar solo al equipo.\n\n" +
      "Además, los turnos que llevan almuerzo muestran en su esquina el círculo con el tenedor, el mismo del terminal. Si ya le pusiste hora, la ves debajo.",
    audiencia: "panel",
  },
  {
    id: "2026-12-29-la-semana-se-edita-como-en-excel",
    fecha: "2026-12-29",
    titulo: "La semana se arma arrastrando, como en Excel",
    queMejoro:
      "En «Horarios», elige «Por persona» y arrastra sobre las casillas que quieras cambiar. Escribe la hora, por ejemplo 14-20:45, o toca uno " +
      "de los turnos que más usa tu sede. Se cambian todas a la vez, ves de inmediato cuántas horas hace cada quien y cuánta gente falta, y nada se " +
      "guarda hasta que tocas «Guardar».\n\n" +
      "Los días seguidos con el mismo horario ahora se ven como un solo bloque. También puedes copiar y pegar, incluso desde Excel, y deshacer. " +
      "En la esquina de la tabla, «Atajos» los dice todos.\n\n" +
      "Un clic ahora elige la casilla. Para abrir la ventana del día, donde están el almuerzo, el almacén y dejarlo fijo, haz doble clic o toca «Abrir " +
      "el día». Hoy y los días que ya pasaron se siguen abriendo con un clic.",
    audiencia: "panel",
  },
  {
    id: "2026-12-29-la-parte-de-arriba-de-horarios-mas-ordenada",
    fecha: "2026-12-29",
    titulo: "Horarios: lo que falta atender está en un solo botón",
    queMejoro:
      "En la computadora, los avisos de «Horarios» ya no van sueltos debajo de las pestañas. El botón «Para atender» dice cuántos hay, y al lado " +
      "se lee el más urgente. Tócalo para ver la lista. Al elegir un aviso, su nombre queda a la vista; con la equis dejas de verlo.\n\n" +
      "«Por hora» y «Por persona» están ahora junto a los filtros de turno. Quien ve varias sedes las reconoce por su ícono y su color.",
    audiencia: "panel",
  },
  {
    id: "2026-12-28-horarios-sabe-hasta-cuando-trabaja-cada-quien",
    fecha: "2026-12-28",
    titulo: "Horarios ya sabe desde y hasta cuándo trabaja cada persona",
    queMejoro:
      "En Horarios, quien entra a planilla aparece desde su primer día, y quien termina su contrato sale después de su último día. " +
      "Debajo de cada nombre dice hasta cuándo se queda.\n\n" +
      "En «Para atender» verás cuántas personas entran y salen esa semana, y de cuántas a cuántas pasa tu sede. El mapa ya cuenta solo " +
      "a quienes van a estar.\n\n" +
      "«Copiar la anterior» y «Sugerir la semana» también lo respetan: no le ponen turno a nadie en un día en que no está.",
    audiencia: "panel",
  },
  {
    id: "2026-12-28-cada-rol-enciende-y-apaga-sus-modulos",
    fecha: "2026-12-28",
    titulo: "Ahora decides qué puede abrir cada rol",
    queMejoro:
      "En Configuración hay una pantalla nueva, «Roles». Eliges un rol y enciendes o apagas cada módulo con un interruptor; al lado ves " +
      "cómo le quedaría el menú. Lo que apagas también queda cerrado por dentro, no solo escondido.\n\n" +
      "Puedes crear roles a medida, elegir a qué pantalla entran y dárselos a alguien. Cada quien cambia solo los roles por debajo del suyo, y en " +
      "«Actividad» queda quién cambió qué.\n\n" +
      "Todos los roles empiezan con todo encendido: hasta que muevas algo, nadie nota un cambio.",
    audiencia: "do",
  },
  {
    id: "2026-12-28-filtrar-los-horarios-por-turno",
    fecha: "2026-12-28",
    titulo: "En Horarios ya puedes ver solo a quienes hacen la mañana o la tarde",
    queMejoro:
      "En «Horarios», elige «Por persona» y toca «Mañana», «Día largo» o «Tarde»: quedan solo las personas que hacen ese turno en la semana, y cada " +
      "botón dice cuántas son. Tócalo otra vez para verlas a todas.\n\n" +
      "También sirve con un día abierto, para ver quiénes hacen la tarde ese día, y en «Horario base». Los números de cuánta gente hay en piso no " +
      "cambian al filtrar: siguen contando a todo el equipo.",
    audiencia: "panel",
  },
  {
    id: "2026-12-28-poner-turno-en-un-dia-libre",
    fecha: "2026-12-28",
    titulo: "Poner turno en un día libre ya no se traba",
    queMejoro:
      "Al tocar el día libre de alguien en «Horarios», las horas salen puestas con las que hace el resto de su semana. Cambia lo que sea " +
      "distinto y guarda. Antes salían vacías, y en Safari parecían llenas: escribías la hora, se veía «03:30 p. m.» y no dejaba guardar.\n\n" +
      "Si a una hora le falta una parte, ahora lo dice debajo de ese campo. «Almuerza en su turno» se enciende o se apaga según cuánto dura " +
      "el turno; si no es así ese día, cámbialo tú.",
    audiencia: "panel",
  },
  {
    id: "2026-12-28-cambiar-un-horario-de-una-fecha-a-otra",
    fecha: "2026-12-28",
    titulo: "Un horario nuevo ahora cambia todos los días que siguen, y puede tener fecha de fin",
    queMejoro:
      "En Horarios, al elegir «De aquí en adelante», si las semanas siguientes ya tenían su turno puesto se quedaban con la hora de antes. " +
      "Ahora también cambian.\n\n" +
      "Y hay una opción nueva, «Entre fechas»: eliges desde qué día y hasta qué día, y al terminar vuelve a su horario base. En las dos puedes " +
      "marcar varios días de la semana a la vez.\n\n" +
      "Antes de guardar, la ventana te dice qué días cambian y cuáles se quedan como están. Eliges primero y guardas después, con «Guardar». " +
      "«Hacer permanente» te lo muestra igual.",
    audiencia: "panel",
  },
  {
    id: "2026-12-28-un-turno-puede-no-llevar-almuerzo",
    fecha: "2026-12-28",
    titulo: "Ya puedes decir si una persona almuerza o no en su turno",
    queMejoro:
      "Al editar un turno en «Horarios» hay un interruptor nuevo: «Almuerza en su turno». Apágalo cuando la persona sale antes y almuerza " +
      "después: el turno queda corrido, sin descontarle el almuerzo, y el mapa la cuenta en piso todo el rato.\n\n" +
      "Vale para «Solo este día» y para «De aquí en adelante». También sirve al revés: enciéndelo el día que se queda más tiempo y sí almuerza. " +
      "La persona lo ve en «Mis turnos».",
    audiencia: "panel",
  },
  {
    id: "2026-12-28-tu-disponibilidad-se-marca-tocando",
    fecha: "2026-12-28",
    titulo: "Tu disponibilidad ahora se marca tocando",
    queMejoro:
      "En «Lo mío», entra a «Mi disponibilidad» y toca «Cambiar». Lo verde es «Puedo»: toca la mañana o la tarde que no " +
      "puedes, o desliza el dedo para marcar horas exactas. Si nunca mandaste una, tu semana aparece de frente.\n\n" +
      "Aparte hay un calendario para las fechas distintas, como un examen o un viaje. El motivo se elige de una lista y puedes contarlo con tus palabras. " +
      "No tienes que adjuntar nada al enviarla.\n\n" +
      "Como siempre, la aprueba tu líder de equipo o DO. Hasta entonces tus turnos siguen igual.\n\n" +
      "Y el recuadro «Necesita que hagas algo» ahora se llama «Por hacer»: toca una fila y te lleva ahí.",
    audiencia: "todos",
  },
  {
    id: "2026-12-26-un-solo-lugar-para-los-horarios",
    fecha: "2026-12-26",
    titulo: "Turnos, horarios y disponibilidad ahora están en un solo lugar",
    queMejoro:
      "En «Horarios» están las cuatro cosas que antes eran pantallas aparte: Semana, Horario base, Disponibilidad e Historial.\n\n" +
      "Semana abre con un mapa: en rojo, las horas en que falta gente. Con «Por persona» ves los turnos de cada quien, con su color: mañana, " +
      "día largo o tarde. Toca una hora, un día o un nombre para ver más.\n\n" +
      "Al editar un turno puedes poner a qué hora almuerza esa persona, y el mapa ya no la cuenta en piso en ese rato. En el teléfono " +
      "la pantalla se diseñó de nuevo: un día a la vez.",
    audiencia: "panel",
  },
  {
    id: "2026-12-22-el-terminal-te-deja-seguir-marcando",
    fecha: "2026-12-22",
    titulo: "Si el sistema cerró tu día antes de tiempo, puedes seguir marcando",
    queMejoro:
      "A veces el sistema cierra solo un día porque tu horario cargado terminaba antes. Si seguías trabajando, el terminal te preguntaba " +
      "«¿Volviste a entrar?», como si te hubieras ido.\n\n" +
      "Ahora, ese mismo día, te muestra las opciones de siempre: marcas tu refrigerio, otra salida o tu salida final, y tu marca reemplaza a la del sistema.",
    audiencia: "todos",
  },
  {
    id: "2026-12-21-el-saludo-de-cumpleanos-dice-hasta-cuando",
    fecha: "2026-12-21",
    titulo: "El saludo de cumpleaños dice hasta qué día firmar",
    queMejoro:
      "En tu mes de cumpleaños, el saludo de Info dice ahora, debajo del botón, hasta qué día puedes firmar tu bono. " +
      "Antes decía «Tienes todo el mes», y no era cierto: el plazo cierra antes de fin de mes.\n\n" +
      "Es la misma fecha que ves en tu Resumen y en «Tu bono de cumpleaños». Cómo se calcula está en la Política salarial.",
    audiencia: "todos",
  },
  {
    id: "2026-12-19-todos-tus-documentos-en-contrato",
    fecha: "2026-12-19",
    titulo: "Todos tus documentos, en «Contrato»",
    queMejoro:
      "Si tienes más de un documento, por ejemplo tu contrato y un adendum, en «Lo mío», «Contrato», ahora los ves todos. " +
      "Cada uno dice si ya lo firmaste, y con «Ver» lo abres para leerlo o firmarlo.",
    audiencia: "todos",
  },
  {
    id: "2026-12-19-el-contrato-de-trabajo-mas-claro",
    fecha: "2026-12-19",
    titulo: "El contrato de trabajo se lee más claro",
    queMejoro:
      "Los contratos que se generen desde hoy traen la autorización para fotos y videos de la marca, y dicen lo mismo que el " +
      "Reglamento sobre cámaras, turnos, capacitación y faltas. El Anexo IV separa los bienes que comparte todo el equipo de " +
      "los que se entregan a cada persona.\n\n" +
      "Los contratos ya firmados no cambian. Un borrador toma el texto nuevo al abrirlo con «Editar» y guardarlo.",
    audiencia: "do",
  },
  {
    id: "2026-12-19-contratos-ordena-quien-sigue-y-quien-no",
    fecha: "2026-12-19",
    titulo: "Contratos separa a quien sigue de quien no continúa",
    queMejoro:
      "En Contratos, la pestaña «Al día» ahora tiene dos listas: quien está al día y quien no continúa, con su último día. " +
      "Si cambia la decisión, el botón de esa fila ahora dice «Deshacer».\n\n" +
      "«Renovaciones» solo pregunta por quien falta decidir. Quien ya tiene su contrato nuevo, o no continúa, queda abajo en una lista corta. " +
      "Y «Recibo por honorarios» ya no cuenta como pendiente a quien tiene su pase a planilla programado.",
    audiencia: "do",
  },
  {
    id: "2026-12-18-contrato-de-37-horas",
    fecha: "2026-12-18",
    titulo: "Contratos: jornada de 37 horas",
    queMejoro:
      "En Contratos, en el paso de vigencia, hay una casilla «Jornada de 37 horas, con remuneración fija y sin movilidad ni educación». " +
      "Al marcarla eliges el reparto de las horas, el monto mensual y desde qué fecha rige. " +
      "El horario de cada semana no va en el contrato: lo comunica la empresa por escrito. " +
      "El formulario trae un aviso con lo que hay que revisar en la ficha de la persona antes y después de la firma.",
    audiencia: "do",
  },
  {
    id: "2026-12-18-el-dashboard-solo-avisa-lo-que-falta-decidir",
    fecha: "2026-12-18",
    titulo: "El dashboard solo avisa los contratos sin decidir",
    queMejoro:
      "En el Dashboard, «Contratos a plazo fijo» ya no muestra en la lista a quien marcaste «No continúa» ni a quien " +
      "ya tiene su contrato nuevo preparado. Los cuenta en una línea: «Ya decidido: tantos renuevan · tantos no continúan».\n\n" +
      "Quien renueva sigue contado como firma pendiente hasta que firme. Si una fecha pasa y la persona sigue activa, vuelve a aparecer.",
    audiencia: "do",
  },
  {
    id: "2026-12-17-de-honorarios-a-planilla-con-fecha",
    fecha: "2026-12-17",
    titulo: "De honorarios a planilla, con fecha y en un solo paso",
    queMejoro:
      "En Contratos › Recibo por honorarios, abre a la persona y toca «Pasa a planilla». Eliges desde qué día. " +
      "Cuando ese día llega y lo anterior ya está pagado, el sistema termina su contrato de locación y cambia su " +
      "vínculo solo. Su fecha de ingreso no cambia.\n\n" +
      "Desde que programas el pase puedes generar su contrato de trabajo, para que lo firme antes.\n\n" +
      "En Equipo ya no se cambia de honorarios a planilla, ni a preselección: la ficha te lleva a este paso.",
    audiencia: "do",
  },
  {
    id: "2026-12-17-quien-no-continua-sale-de-para-atender",
    fecha: "2026-12-17",
    titulo: "Quien no continúa deja de pedir renovación",
    queMejoro:
      "En Contratos, toca «No continúa» en la fila de quien se va al terminar su contrato o convenio. Sale de " +
      "«Para atender» y queda en «Al día» hasta su último día. Si cambia la decisión, «Sí continúa» la devuelve.\n\n" +
      "El botón sale en los firmados que vencen en 60 días. Si hay un borrador sin firmar, anúlalo primero.\n\n" +
      "La baja se sigue registrando en Equipo. Si la fecha pasa y sigue activa, vuelve a aparecer.",
    audiencia: "do",
  },
  {
    id: "2026-12-17-el-certificado-de-trabajo-cuenta-el-ultimo-dia",
    fecha: "2026-12-17",
    titulo: "El certificado y la constancia de cese cuentan el último día",
    queMejoro:
      "En Liquidaciones, el tiempo de servicios de los dos papeles incluye el último día trabajado: " +
      "del 1 de julio al 31 de diciembre son 6 meses.\n\n" +
      "Si la ficha no tiene cargo, el certificado lo avisa y no se imprime hasta que lo escribas en Equipo.",
    audiencia: "do",
  },
  {
    id: "2026-12-17-plazo-del-contrato-en-meses",
    fecha: "2026-12-17",
    titulo: "El plazo del contrato se elige en meses",
    queMejoro:
      "En Contratos ya no hace falta escribir la fecha de fin: toca 3, 4, 5, 6 o 12 meses y se calcula sola, " +
      "también en Renovaciones. Un contrato nuevo o una renovación abre con 6 meses.\n\n" +
      "Y si escribes una fecha que no existe, como un 31 de junio, el campo lo dice en el momento.",
    audiencia: "do",
  },
  {
    id: "2026-12-17-el-contrato-ya-no-detalla-los-beneficios-extra",
    fecha: "2026-12-17",
    titulo: "El contrato ya no detalla los beneficios extra",
    queMejoro:
      "Los contratos de trabajo nuevos ya no nombran movilidad, asignación por educación ni bono de cumpleaños. " +
      "Llevan una sola frase que dice que todo beneficio adicional lo decide la empresa.",
    audiencia: "do",
  },
  {
    id: "2026-12-17-elegir-el-rango-en-el-contrato",
    fecha: "2026-12-17",
    titulo: "Puedes elegir el rango en el contrato",
    queMejoro:
      "Si una integrante pasa a otro rango cuando empieza su contrato, elígelo en Contratos, en el paso de vigencia. " +
      "El sueldo propuesto sigue ese rango y su ficha no cambia.",
    audiencia: "do",
  },
  {
    id: "2026-12-17-el-contrato-propone-el-sueldo-de-su-fecha-de-inicio",
    fecha: "2026-12-17",
    titulo: "El contrato propone el sueldo de su fecha de inicio",
    queMejoro:
      "En Contratos, el sueldo que se propone es el que rige cuando el contrato empieza, aunque lo redactes antes. " +
      "Si durante el plazo cambia la escala, el documento dice los dos montos y desde cuándo rige cada uno.",
    audiencia: "do",
  },
  {
    id: "2026-12-16-las-renovaciones-de-contrato-se-preparan-solas",
    fecha: "2026-12-16",
    titulo: "Las renovaciones de contrato se preparan solas",
    queMejoro:
      "Cada líder de equipo ve en la Bandeja a quién de su sede le vence el contrato en los próximos 60 días y propone " +
      "renovar o no. Desarrollo Organizacional decide en Contratos → Renovaciones.\n\n" +
      "Desde 30 días antes, al abrir Contratos, el borrador de cada renovación decidida aparece armado. Nadie lo ve ni " +
      "lo firma hasta que DO lo libera.",
    audiencia: "panel",
  },
  {
    id: "2026-12-10-si-tu-sesion-se-cierra-dynamic-te-lo-dice",
    fecha: "2026-12-10",
    titulo: "Si tu sesión se cierra, Dynamic te lo dice",
    queMejoro:
      "Si tu sesión se cierra con una pantalla abierta (por ejemplo, porque cerraste sesión en otra pestaña), ahora " +
      "aparece un aviso arriba con un botón para volver a entrar. Antes la pantalla seguía igual y, al guardar, " +
      "decía «No tienes permiso para hacer esto» aunque sí lo tuvieras.\n\n" +
      "Si tenías algo escrito sin guardar, entra en otra pestaña y vuelve: lo guardas desde la misma pantalla.",
    audiencia: "todos",
  },
  {
    id: "2026-12-10-el-acceso-se-puede-reenviar-mas-de-una-vez",
    fecha: "2026-12-10",
    titulo: "El acceso a la cuenta se puede reenviar más de una vez",
    queMejoro:
      "En Cuentas, «Volver a invitar» ya no se bloquea después del primer reenvío: puedes mandarle el correo de acceso " +
      "a alguien las veces que haga falta, con 10 minutos entre uno y otro. Mientras tanto el botón dice cuánto falta.\n\n" +
      "Cada correo nuevo anula el enlace del anterior, así que pídele a la persona que abra el último. Al lado de su " +
      "nombre ves cuántas veces se le reenvió y a qué hora fue el último.",
    audiencia: "do",
  },
  {
    id: "2026-12-07-el-bono-de-cumpleanos-se-vuelve-a-poder-pedir",
    fecha: "2026-12-07",
    titulo: "El bono de cumpleaños se vuelve a poder pedir",
    queMejoro:
      "Si cumples años este mes y tu contrato termina este mismo mes, ya puedes pedir tu bono de cumpleaños desde " +
      "Lo mío. Antes solo aparecía un mensaje y no había cómo firmarlo.\n\n" +
      "Tu Resumen ahora dice hasta qué día puedes pedirlo. El plazo está explicado en la versión nueva de la " +
      "Política salarial: léela y deja tu constancia.",
    audiencia: "todos",
  },
  {
    id: "2026-12-07-turnos-cuenta-el-refrigerio-de-cada-dia",
    fecha: "2026-12-07",
    titulo: "Turnos descuenta el refrigerio de cada día",
    queMejoro:
      "Las horas de la semana en Turnos ahora descuentan el refrigerio que cada persona tiene ese día en su horario. " +
      "Antes, si alguien tenía días con refrigerio y días sin él, Turnos no se lo descontaba ningún día, y avisaba " +
      "«pasa de 48 h» a quien no pasaba.\n\n" +
      "Es la misma cuenta que ya hacían «Mis turnos» y Horarios. Si a alguien le cambió el número, es este arreglo: " +
      "sus turnos no cambiaron.",
    audiencia: "panel",
  },
  {
    id: "2026-12-02-el-terminal-se-recupera-si-se-borran-los-datos",
    fecha: "2026-12-02",
    titulo: "El terminal se recupera solo si se borran los datos del navegador",
    queMejoro:
      "Si en la Mac de la sede se borran los datos del navegador con el terminal abierto, el terminal ya no se queda " +
      "en «No se pudo cargar el equipo»: vuelve a guardar su copia por su cuenta y muestra la lista apenas llega.\n\n" +
      "Y si una marca no queda registrada ni guardada en esa Mac, la pantalla ya no dice que «quedó guardada»: dice " +
      "que no quedó y muestra la hora. Si alguien te avisa una marca así, regístrala desde el panel, en Correcciones.",
    audiencia: "panel",
  },
  {
    id: "2026-11-30-planilla-no-cierra-con-un-dia-sin-salida",
    fecha: "2026-11-30",
    titulo: "La planilla no se cierra con un día sin salida",
    queMejoro:
      "Al marcar un grupo de Planilla como pagado, el sistema ahora se detiene si alguien de ese grupo tiene, dentro " +
      "del periodo, un día con entrada y sin salida. Te dice quién y qué día. Antes ese día se pagaba en cero sin " +
      "avisar.\n\n" +
      "Vale también para el último día del periodo. Si la persona sigue en su turno, espera a que marque su salida. " +
      "Si se le olvidó, el sistema la pone unas horas después de su hora de salida y queda para confirmar en " +
      "Correcciones. Si ya se fue, registra su salida en Correcciones. Después vuelve a cerrar.",
    audiencia: "do",
  },
  {
    id: "2026-11-28-educacion-sin-quienes-ya-no-estan",
    fecha: "2026-11-28",
    titulo: "Educación ya no muestra a quienes se fueron",
    queMejoro:
      "Al abrir Educación ya no aparecen los estudios de quienes ya no están en CAYLA: la lista queda solo con el " +
      "equipo de hoy. Si alguien que se fue dejó una constancia esperando revisión, esa sí sigue apareciendo.\n\n" +
      "Para verlos de nuevo, elige la pestaña «Todos» o marca «Incluir a quienes ya no están en CAYLA» en Filtros. " +
      "La descarga del cuadro y del ZIP los sigue incluyendo, como antes.",
    audiencia: "do",
  },
  {
    id: "2026-11-27-asistencia-sin-datos-amontonados",
    fecha: "2026-11-27",
    titulo: "Asistencia se lee más clara",
    queMejoro:
      "En las pantallas de Asistencia los datos ya no van amontonados en una línea con puntitos entre ellos: cada uno va " +
      "dicho como frase, igual que en el sistema de las tiendas: «en TRU, el lun 3 nov», «llegó 08:50 (plan " +
      "08:30)», «Patrón de tardanzas: 3 en 30 días corridos».\n\n" +
      "Vale para Incidencias, Correcciones, Turnos, Disponibilidad, Cambios de horario, Horarios, Desempeño y Ausencias. " +
      "Arriba del título de cada pantalla, la sección y el día ahora van aparte. Y las sedes se llaman igual que en el " +
      "sistema de las tiendas, sin el punto: «Tienda Arequipa», «Taller Lima».",
    audiencia: "panel",
  },
  {
    id: "2026-11-27-el-fondo-se-vuelve-liso",
    fecha: "2026-11-27",
    titulo: "Un fondo más limpio",
    queMejoro:
      "Detrás de las pantallas ya no hay manchas de color: el fondo es un tono parejo que baja suave de arriba abajo, el " +
      "mismo que tiene el sistema de las tiendas. Se ve igual en el panel, en «Lo mío» y en el terminal de marcaje.",
    audiencia: "todos",
  },
  {
    id: "2026-11-26-el-organigrama-une-por-igual",
    fecha: "2026-11-26",
    titulo: "En el organigrama, cada quien con su línea",
    queMejoro:
      "Cuando dos equipos están lado a lado, vuelve a salir una línea para cada persona, con el tronco compartido, y " +
      "quien encabeza queda a la altura del medio de su equipo.",
    audiencia: "do",
  },
  {
    id: "2026-11-26-el-organigrama-estrena-fichas",
    fecha: "2026-11-26",
    titulo: "El organigrama se ve más limpio",
    queMejoro:
      "Cada persona es una ficha del mismo tamaño, con su foto redonda a la izquierda, recortada hacia el rostro. Quien " +
      "lleva color tiene la ficha teñida suave.\n\n" +
      "Las líneas ahora van de una persona a un equipo y se dibujan una sola vez, así que el dibujo se lee de un vistazo.",
    audiencia: "do",
  },
  {
    id: "2026-11-25-el-organigrama-une-mejor-los-equipos",
    fecha: "2026-11-25",
    titulo: "El organigrama une equipos con líneas más claras",
    queMejoro:
      "Las líneas que unen equipos distintos ahora van por los espacios libres, entran por el centro de cada tarjeta y " +
      "pasan por detrás de los títulos. En una pantalla angosta el dibujo se desliza de lado en vez de apretarse.\n\n" +
      "En «Ordenar» hay un campo nuevo, «Distintivo», para marcar una especialidad que comparten personas de equipos " +
      "distintos, y la opción «Tarjeta pequeña y sin negrita».",
    audiencia: "do",
  },
  {
    id: "2026-11-25-el-organigrama-entra-a-dynamic",
    fecha: "2026-11-25",
    titulo: "El organigrama ya se arma en Dynamic",
    queMejoro:
      "En «Personas › Organigrama» se ve quién es quién y en qué equipo está. Los nombres y las fotos salen de cada " +
      "ficha, y quien pasa a inactivo deja de aparecer solo.\n\n" +
      "Nace como borrador: hasta que toques «Publicar al equipo» lo ve solo Desarrollo Organizacional. Con «Ordenar» " +
      "cambias equipo, función, color y líneas; eso no modifica el cargo de la ficha.",
    audiencia: "do",
  },
  {
    id: "2026-11-25-la-boleta-muestra-la-cts-depositada",
    fecha: "2026-11-25",
    titulo: "Tu boleta muestra la CTS que ya se depositó",
    queMejoro:
      "Cuando se te deposita la CTS en tu cuenta del banco —o se te paga aparte la gratificación—, tu boleta de ese " +
      "mes ahora lo dice en un bloque propio, debajo del total: qué semestre se pagó, cuándo y cuánto. No se suma a " +
      "lo que recibes en el mes, porque ya te llegó por otro lado.\n\n" +
      "Y la gratificación y la CTS ya no aparecen con otros nombres en ningún lado: se llaman como dice la ley.",
    audiencia: "todos",
  },
  {
    id: "2026-11-24-el-convenio-dice-la-movilidad-de-la-practicante",
    fecha: "2026-11-24",
    titulo: "El convenio de prácticas ya no dice que la movilidad «no aplica»",
    queMejoro:
      "Al revisar un convenio de prácticas antes de generarlo, la línea de Movilidad decía «no aplica», aunque la " +
      "planilla sí le paga movilidad a la practicante que la tiene marcada en su ficha. Ahora dice la tarifa de su " +
      "sede, por día asistido y como beneficio voluntario, que es como se paga.\n\n" +
      "No cambia nada de lo que se paga ni del texto del convenio: solo el resumen dejó de decir lo contrario.",
    audiencia: "do",
  },
  {
    id: "2026-11-24-las-listas-del-contrato-llevan-un-solo-numero",
    fecha: "2026-11-24",
    titulo: "Las listas de un contrato llevan un solo número",
    queMejoro:
      "Si escribes las funciones, las actividades de un convenio o lo que comprende un servicio con su número " +
      "adelante («1.», «2)», «a)» o un guion), el contrato ya no las numera dos veces: queda «1. Reclutamiento» y no " +
      "«1. 1. Reclutamiento».\n\n" +
      "Un número que es parte de lo que se dice, como «30 minutos» o «1.5 horas», se queda como está. Los " +
      "contratos ya generados no cambian: lo firmado es lo firmado.",
    audiencia: "do",
  },
  {
    id: "2026-11-21-horas-salida-junto-a-la-entrada",
    fecha: "2026-11-21",
    titulo: "En Horas, la salida va junto a la entrada",
    queMejoro:
      "Al abrir los días de una persona en Horas, la tabla ahora dice Fecha, Entrada, Salida y Horas primero, y " +
      "el almuerzo después. En el celular se ve la jornada completa sin tener que deslizar la tabla de lado.\n\n" +
      "Además, la fila de títulos se queda arriba mientras bajas por los días: ya no hay que volver a subir para " +
      "saber qué columna es cuál.",
    audiencia: "panel",
  },
  {
    id: "2026-11-17-la-bandeja-abre-al-instante",
    fecha: "2026-11-17",
    titulo: "La Bandeja abre al instante",
    queMejoro:
      "Al entrar a la Bandeja desde otra pantalla del panel, la lista ya no espera: sale con lo que el menú había " +
      "leído para su número y se confirma con la base enseguida, sin que tengas que hacer nada.\n\n" +
      "Además, el número del menú y la lista ahora salen de la misma lectura. Si algo se resuelve o llega algo " +
      "nuevo mientras tienes la Bandeja abierta, la lista se pone al día sola junto con el número.",
    audiencia: "panel",
  },
  {
    id: "2026-11-17-marcar-en-el-terminal-toma-menos-tiempo",
    fecha: "2026-11-17",
    titulo: "Marcar en el terminal toma menos tiempo",
    queMejoro:
      "En el terminal de la sede, después de elegir qué marcar (el refrigerio, una salida, un regreso), la pantalla " +
      "ya no se queda quieta casi seis segundos. La cuenta para cancelar dura 2 segundos y, apenas la marca queda " +
      "registrada, vuelve la lista de nombres para quien viene detrás.\n\n" +
      "El «Listo» ahora aparece arriba, con tu nombre, sin tapar la lista. Si una marca no se pudo registrar, el " +
      "aviso rojo sigue ocupando toda la pantalla, igual que antes: ese no cambió.",
    audiencia: "todos",
  },
  {
    id: "2026-11-17-contrato-pdf-con-su-nombre",
    fecha: "2026-11-17",
    titulo: "El PDF de un contrato se guarda con el nombre de su persona",
    queMejoro:
      "En Contratos, al abrir un contrato del archivo y guardarlo como PDF, el archivo salía con el nombre de quien " +
      "estuviera elegida en el generador, no con el de la persona del contrato. Ahora lleva su nombre, el tipo de " +
      "documento y desde cuándo rige.\n\n" +
      "Si guardaste contratos antes de este cambio, revisa el nombre de esos archivos: pueden tener el de otra persona.",
    audiencia: "do",
  },
  {
    id: "2026-11-14-provisiones-sueldo-del-cierre",
    fecha: "2026-11-14",
    titulo: "Provisiones calcula la CTS y la gratificación solo con el sueldo del cierre",
    queMejoro:
      "En Pago › Provisiones, la CTS y la gratificación se calculan con el sueldo vigente al cierre del semestre, " +
      "aplicado a todo el semestre, que es lo que manda la ley. Antes se hacían dos cuentas y se mostraba la mayor.\n\n" +
      "A quien le cambió el sueldo dentro del semestre le puede cambiar el monto. El panel de cada persona lo dice.",
    audiencia: "do",
  },
  {
    id: "2026-11-14-contrato-de-locacion-ya-se-firma",
    fecha: "2026-11-14",
    titulo: "El contrato de quien cobra por honorarios ya se puede firmar",
    queMejoro:
      "El texto del contrato de locación de servicios quedó aprobado: lo que generes desde hoy en Contratos › Recibo " +
      "por honorarios ya no dice «BORRADOR», y la persona lo firma en Lo mío › Contrato.\n\n" +
      "Los que se generaron antes siguen diciendo «BORRADOR — No firmar» y no se pueden firmar: anúlalos y genéralos " +
      "de nuevo. Al abrir uno, la pantalla te lo avisa.",
    audiencia: "do",
  },
  {
    id: "2026-11-14-provisiones-decision-de-lo-que-quedo",
    fecha: "2026-11-14",
    titulo: "Lo que quedó de una fecha de pago anterior ya se puede decidir en Provisiones",
    queMejoro:
      "En Pago › Provisiones, cuando una fecha de CTS o gratificación ya pasó y todavía figura con saldo, la dirección " +
      "puede registrar cuánto se reconoce para esa fecha y por qué, desde el panel de cada persona. Queda escrito con " +
      "autor y fecha.\n\n" +
      "En la pestaña «Depósito», lo decidido aparece como «Regularización» y entra al total que sale del banco. Lo que " +
      "nadie decidió sigue aparte, como «por decidir».",
    audiencia: "do",
  },
  {
    id: "2026-11-13-correcciones-hora-incompleta",
    fecha: "2026-11-13",
    titulo: "Correcciones avisa en español cuando la hora no está completa",
    queMejoro:
      "En Asistencia › Correcciones, al agregar o corregir un marcaje con la hora a medio escribir, salía un error " +
      "en inglés («invalid input syntax…») y no se guardaba nada. Ahora la pantalla lee la hora tal como está en el " +
      "campo al apretar el botón y, si le falta la hora, los minutos o el a. m./p. m., lo dice antes de enviar.",
    audiencia: "panel",
  },
  {
    id: "2026-11-13-provisiones-tarjetas-sin-restar-pagos-de-mas",
    fecha: "2026-11-13",
    titulo: "Las tarjetas de Provisiones ya no restan lo pagado de más",
    queMejoro:
      "En Pago › Provisiones, cada tarjeta (Gratificación, CTS, Vacaciones) suma lo que falta pagar a cada persona. " +
      "Antes, si a alguien se le había pagado de más, ese monto se restaba de lo que se les debía a las demás, y la " +
      "tarjeta mostraba menos de lo que tenía que salir del banco.\n\n" +
      "Lo pagado de más se ve ahora debajo de la tarjeta, aparte. La tabla no cambia.",
    audiencia: "do",
  },
  {
    id: "2026-11-13-provisiones-lista-del-deposito",
    fecha: "2026-11-13",
    titulo: "Provisiones tiene la lista de lo que se deposita en la próxima fecha",
    queMejoro:
      "En Pago › Provisiones, la pestaña «Depósito» dice cuánto va a la cuenta de cada persona en el próximo pago " +
      "de CTS o gratificación, y cuánto sale del banco en total. Se descarga en Excel.\n\n" +
      "Lo que quedó de la fecha anterior va en su propia columna y no entra al total: se deposita solo lo que el " +
      "contador confirme. Y si el 15 cae domingo, dice el lunes.",
    audiencia: "do",
  },
  {
    id: "2026-11-10-contrato-de-locacion-se-genera-y-se-firma",
    fecha: "2026-11-10",
    titulo: "El contrato de quien cobra por honorarios se genera y se firma en Dynamic",
    queMejoro:
      "En Contratos › Recibo por honorarios, el panel de cada persona tiene «Generar contrato»: arma el contrato de " +
      "locación de servicios con el servicio, lo que comprende, el plazo y los honorarios, y propone su RUC desde el " +
      "DNI. La persona lo lee y lo firma en Lo mío › Contrato, como el contrato de trabajo.\n\n" +
      "No lleva cargo, horario ni sueldo: es un contrato civil. Registrar el escaneo de uno firmado en papel sigue " +
      "estando, al lado.",
    audiencia: "do",
  },
  {
    id: "2026-11-10-tendencias-graficos-nuevos",
    fecha: "2026-11-10",
    titulo: "Tendencias tiene cinco gráficos nuevos",
    queMejoro:
      "En Dashboard › Tendencias, «Asistencia sobre lo esperado» y «Costo de planilla» van ahora chicos y en una sola " +
      "fila, con su cifra arriba: con pocos meses medidos, un gráfico grande no decía más.\n\n" +
      "Y se suman cinco. «Días perdidos, por motivo»: todo lo que se perdió de los días que tocaba trabajar, y por qué " +
      "(la asistencia solo mira las faltas sin motivo). «Gente en piso frente a la venta»: hora por hora, en cada " +
      "tienda. «Antigüedad del equipo»: cuánta gente es nueva y cuánta lleva años. Y, para DO, «Acuses pendientes» y " +
      "«En qué se va la planilla», que dice de qué está hecho el costo del último periodo pagado y qué cambió frente " +
      "al anterior.",
    audiencia: "panel",
  },
  {
    id: "2026-11-10-turnos-no-juzga-la-hora-a-medias",
    fecha: "2026-11-10",
    titulo: "Turnos deja de decir «faltó gente» en la hora en que la tienda abre o cierra",
    queMejoro:
      "La repetición del día comparaba cada hora con la gente que pedía la venta, también la hora en que la tienda " +
      "abre o cierra a medias. En esa hora siempre parecía faltar gente, porque la tienda solo estaba abierta un rato. " +
      "Ahora esas horas se muestran sin juzgar, y la pantalla lo dice.",
    audiencia: "panel",
  },
  {
    id: "2026-11-09-contratos-de-recibo-por-honorarios",
    fecha: "2026-11-09",
    titulo: "Contratos tiene una pestaña para quien cobra por recibo por honorarios",
    queMejoro:
      "Quien cobra por recibo por honorarios firma un contrato de locación de servicios, no uno de trabajo, y Contratos " +
      "no lo mostraba. La pestaña nueva «Recibo por honorarios» dice quién no tiene su contrato registrado, a quién se " +
      "le vence en los próximos 60 días y quién está al día.\n\n" +
      "Desde el panel de cada persona se sube el contrato firmado, se abre, se anula si se registró mal o se termina " +
      "antes de tiempo. Si alguien pasa a planilla o cesa con su locación todavía abierta, aparece primero en la " +
      "pestaña hasta que se termine: con las dos cosas a la vez tendría un vínculo civil y otro laboral.\n\n" +
      "Y cada persona por honorarios ve el suyo en Lo mío › Contrato, y lo abre desde ahí.",
    audiencia: "do",
  },
  {
    id: "2026-11-09-apariencia-sale-del-menu",
    fecha: "2026-11-09",
    titulo: "«Apariencia» sale del menú: claro u oscuro lo elige cada aparato",
    queMejoro:
      "Con el diseño nuevo, el panel y los terminales de marcaje eligen claro u oscuro con su propio botón ☀/🌙: en el " +
      "panel, en la cabecera; en cada Mac mini, arriba a la derecha. Por eso la pantalla «Apariencia» de Configuración " +
      "ya no cambiaba nada aunque dijera que sí, y sale del menú.\n\n" +
      "Si alguna vez se apaga el diseño nuevo, vuelve sola al menú y vuelve a mandar.",
    audiencia: "do",
  },
  {
    id: "2026-11-09-jornada-dice-el-nombre-de-cada-sede",
    fecha: "2026-11-09",
    titulo: "La Jornada del Dashboard dice el nombre de cada sede",
    queMejoro:
      "En la pestaña «Jornada» del Dashboard, cada grupo y cada filtro decían solo el código de la sede —«LIM», " +
      "«TRU»—. Ahora dicen «Taller · Lima», «Tienda · Trujillo», como en «Hoy» y en «Tendencias», con el código " +
      "al lado en chico. Así el Taller de Lima no se confunde con la Tienda de Lima.",
    audiencia: "panel",
  },
  {
    id: "2026-11-09-mis-dias-con-los-colores-de-tu-lider",
    fecha: "2026-11-09",
    titulo: "Mis días usa los mismos colores que ve tu líder, y tu firma escrita se ve en modo oscuro",
    queMejoro:
      "En Lo mío › Mis días, cada cuadrito se pinta ahora con los mismos colores que ve tu líder de equipo en el panel, " +
      "y la explicación de abajo los muestra igual. Los días «con motivo» y los que no tienen marca se distinguen mejor, " +
      "y en modo oscuro un día en que llegaste muy tarde ya no se ve más suave que uno en que llegaste un poco tarde: " +
      "lleva un borde rojo, como en el panel.\n\n" +
      "Y al escribir tu firma (Cambiar firma › Escribir), en modo oscuro tu nombre salía casi blanco sobre blanco y no " +
      "se veía. Ya se ve.",
    audiencia: "todos",
  },
  {
    id: "2026-11-09-la-bandeja-ya-no-pide-cargo-de-lo-recibido-por-info",
    fecha: "2026-11-09",
    titulo: "La Bandeja ya no pide el cargo de un documento que la persona recibió por su Info",
    queMejoro:
      "Cuando un documento de Disciplina se entrega por la Info de la persona y ella confirma que lo recibió, esa " +
      "confirmación es la constancia: no hay papel que subir. Disciplina ya lo pasaba al historial, pero la Bandeja lo " +
      "seguía mostrando como «entregada, sin cargo firmado» y pedía «Subir cargo». Ya no aparece ahí.\n\n" +
      "Lo que se entrega en papel sigue pidiendo su cargo firmado, igual que antes.",
    audiencia: "panel",
  },
  {
    id: "2026-11-09-guia-de-como-funciona-la-disciplina",
    fecha: "2026-11-09",
    titulo: "Una guía nueva en Disciplina: cómo funciona, paso a paso",
    queMejoro:
      "En Info › Disciplina hay un enlace nuevo, «Cómo funciona la disciplina». Explica con ejemplos qué pasa con las " +
      "tardanzas, las inasistencias y las faltas de conducta, qué es una amonestación o una suspensión, cómo se cuenta tu " +
      "plazo para dar tu versión, y todas tus garantías. También se abre desde la pantalla de unos cargos.\n\n" +
      "Es un resumen del Reglamento Interno de Trabajo y dice arriba qué versión resume. Si algo no coincide, vale el " +
      "Reglamento, que sigue en Publicaciones › Normas.",
    audiencia: "todos",
  },
  {
    id: "2026-11-09-lo-mio-en-el-telefono-se-lee-mejor",
    fecha: "2026-11-09",
    titulo: "En el teléfono, el menú vuelve a mostrar sus nombres y las listas van de a 5",
    queMejoro:
      "En el iPhone, con las animaciones apagadas, el menú se abría con los íconos y sin los nombres de cada " +
      "sección. Ya se ven otra vez, en claro y en oscuro.\n\n" +
      "En Lo mío, «Día por día» (Mis días), «Cambios a tu horario» (Mis turnos) y «Tus últimos periodos» (Historial) " +
      "muestran 5 por página, con «Anterior» y «Siguiente» al pie, para no tener que bajar tanto. Tus últimos periodos " +
      "empiezan por el más reciente y llegan hasta un año atrás. Y en Mi disponibilidad, la explicación de cada opción " +
      "lleva el mismo ícono y va en el mismo orden que los botones de cada día.",
    audiencia: "todos",
  },
  {
    id: "2026-11-08-el-panel-avisa-si-entras-con-la-cuenta-del-terminal",
    fecha: "2026-11-08",
    titulo: "El panel avisa si entras con la cuenta del terminal",
    queMejoro:
      "Si alguien entra al panel con el usuario del terminal de marcaje de la sede, ahora el sistema lo dice y pide " +
      "entrar con el usuario propio. Antes dejaba entrar y las pantallas se veían vacías —el menú casi sin opciones, " +
      "Correcciones sin nadie del equipo y «Nada pendiente»—, aunque sí hubiera marcas por atender. El terminal sigue " +
      "funcionando igual: no se desvincula.\n\n" +
      "Lo mismo con un usuario que no está unido a ninguna ficha del equipo: el sistema lo dice en vez de mostrar " +
      "pantallas vacías. Y si el menú no alcanzaba a cargar tus opciones al abrir el panel, ahora lo vuelve a intentar solo.",
    audiencia: "panel",
  },
  {
    id: "2026-11-07-la-salida-real-reemplaza-a-la-del-sistema",
    fecha: "2026-11-07",
    titulo: "En Correcciones, la salida real reemplaza a la que puso el sistema",
    queMejoro:
      "Cuando alguien no marcó su salida y el sistema puso una, ahora basta con agregar la salida real en Correcciones: " +
      "la del sistema se anula sola y queda en el historial quién lo hizo. Antes quedaban las dos y el día se medía con la " +
      "más tardía.\n\n" +
      "Si esa salida del sistema ya se había confirmado como buena, la pantalla lo avisa y pide corregir su hora o " +
      "anularla primero. Y si un día de antes quedó con dos salidas finales, Correcciones lo muestra con un aviso propio " +
      "que dice cuál se está tomando, para que elijas cuál anular.",
    audiencia: "panel",
  },
  {
    id: "2026-11-07-turnos-semana-en-lugar-de-dia",
    fecha: "2026-11-07",
    titulo: "En Turnos, «Día» ahora es «Semana», y el día se abre dentro",
    queMejoro:
      "En Turnos, la pestaña «Día» pasa a ser «Semana»: una fila por persona con su turno de cada día, como un rol de " +
      "turnos, y arriba cómo va cada día contra la meta. Para ver un día en detalle, toca su nombre arriba de la tabla: " +
      "se abre debajo con todo lo que mostraba Día, como la línea de cada persona, lo marcado en el terminal y, si el día " +
      "ya pasó, su repetición.\n\n" +
      "Las líderes de equipo entran en Semana; DO y administración, en la Integrada, que no cambia. Después, cada quien " +
      "vuelve a la vista que eligió la última vez. Si hay un borrador de la semana guardado, también se ve en Semana, y al " +
      "cambiar un turno de alguien que está en ese borrador, el sistema avisa que publicarlo lo reemplaza.",
    audiencia: "panel",
  },
  {
    id: "2026-11-07-animaciones-con-su-boton",
    fecha: "2026-11-07",
    titulo: "Las animaciones arrancan quietas, y se encienden con un botón",
    queMejoro:
      "Dynamic arranca sin animaciones: las hojas y las listas aparecen de una vez, sin deslizarse. Así va más ligero en una " +
      "computadora o un teléfono sencillo.\n\n" +
      "Si las quieres, toca el destello de arriba, junto a la luna: queda guardado en tu aparato. Lo que avisa «se está guardando» " +
      "se sigue moviendo igual, para que sepas que el sistema está trabajando.",
    audiencia: "todos",
  },
  {
    id: "2026-11-07-ausencias-por-sede",
    fecha: "2026-11-07",
    titulo: "Ausencias se puede filtrar por sede",
    queMejoro:
      "Junto al buscador de Ausencias hay un desplegable de sede. Al elegir una, la lista, el calendario y la línea " +
      "«Para atender» muestran solo a las personas de esa sede: si arriba dice «1 pendiente de aprobar», es de la sede " +
      "que estás mirando.\n\n" +
      "Las líderes de equipo no lo ven porque ya ven solo su propia sede. Al volver a la pantalla arranca otra vez en " +
      "«Todas las sedes», y «Limpiar» también lo devuelve ahí.",
    audiencia: "do",
  },
  {
    id: "2026-11-07-tu-cargo-no-un-codigo",
    fecha: "2026-11-07",
    titulo: "La declaración de ruta dice tu cargo, no un código",
    queMejoro:
      "Tu declaración de ruta y gasto de transporte decía «que desempeño el cargo de calidad_servicio»: un código interno " +
      "del sistema, no tu cargo. Ahora dice tu cargo, el mismo de tu contrato, y si tu ficha todavía no lo tiene escrito, " +
      "el nombre de tu área. Las que ya firmaste también se ven así.\n\n" +
      "En «Mis datos», «Función» pasa a llamarse «Área» y muestra su nombre. En el panel, la ficha de cada persona muestra " +
      "su cargo y su área por separado.",
    audiencia: "todos",
  },
  {
    id: "2026-11-07-pantallas-al-instante",
    fecha: "2026-11-07",
    titulo: "El Dashboard, Turnos, Horarios y el terminal se actualizan solos, al instante",
    queMejoro:
      "Cuando alguien marca en el terminal, cambia un turno o un horario, o se agrega a una persona, el Dashboard, Turnos, " +
      "Horarios y la lista del terminal se ponen al día solos en menos de un segundo, sin recargar la página. Antes " +
      "tardaban hasta un minuto, y Horarios no se ponía al día hasta recargarla.\n\n" +
      "Si la conexión se corta, el Dashboard lo dice: donde decía «en vivo» dice «se pone al día cada 5 min» hasta que " +
      "vuelve, y lo que pasó mientras tanto aparece solo. Si estás escribiendo en un campo, la pantalla espera a que " +
      "termines. Y los números de Incidencias y Bandeja del menú suben en cuanto alguien pide revisar un día suyo.",
    audiencia: "panel",
  },
  {
    id: "2026-11-07-tres-botones-preguntan-antes",
    fecha: "2026-11-07",
    titulo: "Anular un comunicado, resetear una contraseña y desactivar un área ahora preguntan antes",
    queMejoro:
      "Esos tres botones actuaban al primer clic. Un clic en la fila de al lado bastaba para anular un comunicado " +
      "que ya no se puede volver a publicar, o para dejar a alguien sin poder entrar con su contraseña. Ahora " +
      "preguntan antes, igual que «Desactivar» una sede.\n\n" +
      "Al resetear una contraseña, el aviso recuerda copiar la temporal antes de salir de Cuentas: no se vuelve a mostrar.",
    audiencia: "do",
  },
  {
    id: "2026-11-07-hoja-de-sede-abre-tu-sede",
    fecha: "2026-11-07",
    titulo: "La Hoja de sede abre la de tu sede",
    queMejoro:
      "Si eres líder de equipo, al abrir la Hoja de sede desde el menú aparecía otra sede, la primera de la lista. " +
      "Te salía vacía, como si no hubiera nada pendiente. Ahora se abre la tuya, con tu equipo, y ya no está el " +
      "selector de sedes, porque las demás te salían vacías.\n\n" +
      "Para DO y la dirección no cambia nada: siguen eligiendo la sede.",
    audiencia: "panel",
  },
  {
    id: "2026-11-07-planilla-el-nombre-no-se-pierde-al-deslizar",
    fecha: "2026-11-07",
    titulo: "En Planilla, el nombre ya no se pierde al deslizar la tabla",
    queMejoro:
      "En computadora la tabla de Planilla no cabe entera y hay que deslizarla de lado. Al llegar a «Total» y " +
      "«Pagado», el nombre de la persona salía de la vista, y al marcar un pago no se veía a quién se lo estabas " +
      "marcando. Ahora el nombre queda fijo a la izquierda y «Total» y «Pagado» a la derecha: solo se deslizan las " +
      "columnas del medio.\n\n" +
      "Al pie de la tabla, el monto de «Sale de la cuenta de CAYLA» ahora queda debajo de «Total», donde corresponde. " +
      "En el celular no cambia nada.",
    audiencia: "do",
  },
  {
    id: "2026-11-06-tu-seguro-llega-a-tu-bandeja",
    fecha: "2026-11-06",
    titulo: "Cuando tu póliza esté lista, te avisamos en tu Bandeja",
    queMejoro:
      "Si te registran una póliza o suben su PDF, ahora te llega un aviso a la Bandeja de tu Info y «Mi seguro» muestra " +
      "un número hasta que lo abras. Antes solo lo veías si entrabas a mirar.",
    audiencia: "todos",
  },
  {
    id: "2026-11-06-seguros-pide-atencion",
    fecha: "2026-11-06",
    titulo: "Seguros abre con lo que pide atención",
    queMejoro:
      "La pantalla de Seguros ya no esconde a las personas detrás de cada sede: arriba está lo que hay que resolver, y una " +
      "póliza colectiva sale una sola vez. También se ve la Vida Ley de cada persona.\n\n" +
      "Una póliza por terminar y sin renovación llega a la Bandeja y por correo, a los 45 y a los 15 días.",
    audiencia: "do",
  },
  {
    id: "2026-11-06-entendido-todas-las-novedades",
    fecha: "2026-11-06",
    titulo: "Ya puedes marcar todas las novedades como entendidas de una vez",
    queMejoro:
      "Cuando hay más de tres novedades pendientes en «Lo mío», aparece el botón «Entendido todas», con el número " +
      "que va a marcar. Antes había que marcarlas una por una, y con varias juntas la tarjeta ocupaba media pantalla.\n\n" +
      "Marca también las que no se ven en la tarjeta. Todas siguen en Anuncios para leerlas completas.",
    audiencia: "todos",
  },
  {
    id: "2026-11-06-los-papeles-del-panel-salen-sobre-blanco",
    fecha: "2026-11-06",
    titulo: "Los papeles del panel ya salen sobre blanco",
    queMejoro:
      "Al imprimir o guardar como PDF desde el panel, la hoja salía con fondo crema: el certificado de trabajo, la " +
      "constancia de cese, la liquidación, los contratos, la boleta y los demás papeles. Ahora salen sobre blanco, " +
      "y gastan menos tinta.\n\n" +
      "El texto y el número de páginas siguen igual. En la pantalla no cambia nada.",
    audiencia: "panel",
  },
  {
    id: "2026-11-06-la-liquidacion-se-lee-completa-en-el-celular",
    fecha: "2026-11-06",
    titulo: "La liquidación ya se lee completa en el celular",
    queMejoro:
      "En el celular, al revisar una liquidación, los montos y el total quedaban fuera de la pantalla, y nada avisaba " +
      "que había que deslizar de lado. Ahora cada persona es una tarjeta y el detalle se ve completo, con el total " +
      "cerca del botón para marcarla como pagada.\n\n" +
      "La nota y la apreciación también se ven enteras. En computadora no cambia nada, y los papeles salen igual.",
    audiencia: "do",
  },
  {
    id: "2026-11-06-la-boleta-ya-no-se-corta-en-el-celular",
    fecha: "2026-11-06",
    titulo: "La boleta ya se lee completa en el celular",
    queMejoro:
      "En el celular, la parte de arriba de la boleta se salía del papel: el nombre del documento, el mes y las " +
      "fechas quedaban cortados por la derecha. Ahora bajan a su propia línea y se leen completos.\n\n" +
      "Lo mismo con las firmas de la liquidación y del certificado de trabajo, que en el celular van una debajo de " +
      "la otra. Lo que se imprime y los PDF salen igual que siempre.",
    audiencia: "todos",
  },
  {
    id: "2026-11-05-politica-salarial-en-el-celular",
    fecha: "2026-11-05",
    titulo: "La Política salarial ya se lee bien en el celular",
    queMejoro:
      "En el celular, el documento se veía como una tira angosta y el campo para dejar constancia se salía de la " +
      "pantalla. Ahora el texto usa todo el ancho y el campo se ve completo.\n\n" +
      "Al comparar dos categorías, cada caja dice de cuál es. Y al saltar a una sección, su título ya no queda tapado " +
      "por la barra de arriba.",
    audiencia: "todos",
  },
  {
    id: "2026-11-05-la-hoja-de-constancias-dice-la-fecha-correcta",
    fecha: "2026-11-05",
    titulo: "La hoja de constancias de la Política salarial ya dice la fecha correcta",
    queMejoro:
      "La hoja decía «Al…» con la fecha de un día antes de cuando se abría o se imprimía. Ahora dice la de hoy.\n\n" +
      "Las hojas de esa pantalla que ya imprimiste siguen con la fecha de un día antes. Si alguna se entregó como " +
      "prueba, conviene imprimirla de nuevo.",
    audiencia: "do",
  },
  {
    id: "2026-11-05-las-firmas-se-ven-en-modo-oscuro",
    fecha: "2026-11-05",
    titulo: "Las firmas ya se ven en modo oscuro",
    queMejoro:
      "En modo oscuro, la firma de contratos, memos, constancias y demás documentos casi no se veía: tinta oscura sobre fondo oscuro. " +
      "Ahora va sobre un recuadro claro, como ya pasaba en la boleta.\n\n" +
      "En modo claro y en lo que se imprime, todo sigue igual.",
    audiencia: "todos",
  },
  {
    id: "2026-11-05-la-baja-cierra-el-acceso",
    fecha: "2026-11-05",
    titulo: "Dar de baja a alguien ahora también cierra su acceso",
    queMejoro:
      "Al dar de baja a una persona en Equipo —o al cerrar su preselección—, su usuario deja de poder entrar al sistema y " +
      "se le cierran las sesiones abiertas, sin tener que cambiarle la clave. Antes seguía pudiendo entrar.\n\n" +
      "Quienes ya estaban de baja quedaron igual. Si reactivas a alguien, vuelve a entrar con su misma clave.\n\n" +
      "Como ya no ven «Lo mío», sus boletas y documentos se los entrega Desarrollo Organizacional.",
    audiencia: "do",
  },
  {
    id: "2026-11-04-ingreso-con-fecha-futura",
    fecha: "2026-11-04",
    titulo: "Ya puedes registrar que alguien ingresa en una fecha futura",
    queMejoro:
      "En Equipo, al editar a una persona, la «Fecha de ingreso» ahora acepta una fecha posterior a hoy —por ejemplo, " +
      "alguien que empieza mañana—. Antes decía «no puede ser futura» y no dejaba guardarla.\n\n" +
      "Mientras esa fecha no llega, la persona no aparece en el terminal de marcaje y no puede registrar marcas. Desde " +
      "su día de ingreso todo sigue como siempre. Si ya tiene horas marcadas antes de la fecha que pones, el sistema no " +
      "te deja moverla a una fecha futura.",
    audiencia: "do",
  },
  {
    id: "2026-11-04-aviso-de-constancias-sin-estorbar",
    fecha: "2026-11-04",
    titulo: "El aviso de constancias pendientes ya no se te cruza al ir a leerlas",
    queMejoro:
      "Antes, al pulsar «Leer y dejar constancia» el aviso volvía a aparecer encima del documento que querías leer, " +
      "y cuando había varias constancias pendientes se salía de la pantalla sin poder bajar. Ahora el aviso cabe en la " +
      "pantalla y tiene su propio scroll, y no te sigue a la pantalla donde dejas la constancia.\n\n" +
      "Si pulsas «Ahora no», no vuelve a salir en esa visita; al recargar la página sí, hasta que dejes la constancia.",
    audiencia: "todos",
  },
  {
    id: "2026-11-03-borrador-de-la-semana",
    fecha: "2026-11-03",
    titulo: "En Turnos, la semana se puede guardar como borrador antes de publicarla",
    queMejoro:
      "Después de «Sugerir la semana», «Guardar como borrador» la deja guardada sin publicar: el equipo sigue viendo sus " +
      "turnos de siempre. El borrador compara, persona por persona, lo que hoy tiene con lo que se propone: horas, días " +
      "que cambian y si cumple su jornada, y avisa si alguien pasa de 48 h o tiene un día de menos de 4 h.\n\n" +
      "Para quien factura por recibo por honorarios no se arma horario: en el borrador se anota cuándo se la necesita, y " +
      "esa nota no se publica. En Horas, mirando una semana ya terminada, se ve si lo marcado llegó a la jornada de cada persona.",
    audiencia: "panel",
  },
  {
    id: "2026-11-03-cambiar-con-una-companera",
    fecha: "2026-11-03",
    titulo: "Ya puedes cambiarte el turno de un día con una compañera",
    queMejoro:
      "En «Lo mío · Mis turnos» está el botón «Cambiar con una compañera». Eliges el día y con quién: aparecen las " +
      "compañeras de tu tienda que ese día trabajan otro horario del mismo largo. Ella lo acepta o no desde sus turnos " +
      "o su Bandeja, y después lo aprueba tu líder de equipo.\n\n" +
      "Recién cuando lo aprueba se cambian los dos turnos. Mientras tanto, cada una sigue con el suyo. Las dos trabajan " +
      "las mismas horas, así que no cambia tu pago.",
    audiencia: "todos",
  },
  {
    id: "2026-11-03-prefiero-trabajar",
    fecha: "2026-11-03",
    titulo: "En Mi disponibilidad ahora puedes marcar las horas que prefieres trabajar",
    queMejoro:
      "En «Por horas», además de «No puedo» y «Prefiero no», cada horario puede ser «Prefiero trabajar». Tu líder " +
      "de equipo lo tiene en cuenta cuando arma los turnos y, si se puede, te pone en esas horas. No es una " +
      "promesa: si la tienda necesita otra cosa, el turno puede ser distinto.\n\n" +
      "Si solo marcas lo que prefieres trabajar, ya no te pide decir por qué: el motivo solo se pide cuando marcas " +
      "algo que no puedes o que prefieres no hacer.",
    audiencia: "todos",
  },
  {
    id: "2026-11-03-metas-de-cobertura-por-rangos",
    fecha: "2026-11-03",
    titulo: "La meta de cobertura va por rangos de hora y por temporada",
    queMejoro:
      "En Turnos, «Metas de cobertura»: cuánta gente y cuántos líderes hacen falta en piso, por rangos de hora que tú " +
      "eliges, y ya no solo mañana y tarde. Hay una meta predeterminada por día de la semana y excepciones para una " +
      "campaña, un mes o un feriado, que rigen el tiempo que elijas.\n\n" +
      "En las tiendas se ve al lado lo que pide la venta, hora por hora, para comparar o usarlo de un clic. Manda la " +
      "meta; donde un rango no tiene número, manda la venta. Las cambian admin y DO.",
    audiencia: "panel",
  },
  {
    id: "2026-11-03-disponibilidad-mas-clara",
    fecha: "2026-11-03",
    titulo: "Mi disponibilidad se marca con un toque por día",
    queMejoro:
      "Cada día tiene cuatro botones a la vista: «Puedo», «Prefiero no», «No puedo» y «Por horas». Ya no hay " +
      "desplegables uno dentro de otro. Al elegir «Por horas», cada horario dice si es «No puedo» o «Prefiero no», " +
      "y puedes copiar lo marcado en un día a todos los demás.\n\n" +
      "Arriba se explica qué significa cada opción: «No puedo» es firme, y «Prefiero no» se intenta respetar, pero " +
      "si falta gente te puede tocar.",
    audiencia: "todos",
  },
  {
    id: "2026-11-03-lider-registra-disponibilidad",
    fecha: "2026-11-03",
    titulo: "La líder de equipo ya puede registrar la disponibilidad de su equipo",
    queMejoro:
      "En «Disponibilidad del equipo», la líder de equipo puede registrar la disponibilidad de una integrante de su " +
      "tienda por ella, por ejemplo si se lo dijo en persona o si todavía no tiene cuenta. Queda aprobada en el acto.\n\n" +
      "Al registrarla hay que elegir por qué la registras tú y no ella. En «Cambios de horario» se ve quién la registró " +
      "y por qué. La disponibilidad de una líder de equipo la sigue registrando Desarrollo Organizacional.",
    audiencia: "panel",
  },
  {
    id: "2026-11-03-almacen-puesto-base",
    fecha: "2026-11-03",
    titulo: "El almacén puede ser el puesto de siempre",
    queMejoro:
      "En las tiendas, al elegir si alguien trabaja en piso o en almacén, ahora se dice hasta cuándo: «Solo este día» " +
      "(todo el turno o unas horas) o «Siempre, desde este día», que lo deja como su puesto base todos los días que " +
      "trabaje.\n\n" +
      "El puesto base también se ve y se cambia en Horarios. Lo de un día suelto manda sobre la base, y la cobertura, " +
      "el terminal y «Mis turnos» ya lo cuentan. Horarios dice además «horario por definir» a quien todavía no tiene uno.",
    audiencia: "panel",
  },
  {
    id: "2026-11-03-este-dia-no-me-calza",
    fecha: "2026-11-03",
    titulo: "Si un día de tu turno no te calza, ya puedes decirlo",
    queMejoro:
      "En «Lo mío · Mis turnos», debajo de tu semana, está el botón «Este día no me calza». Eliges el día, por qué " +
      "(estudios, tus hijos, salud, otro trabajo u otro motivo) y qué te calza: en la tarde, en la mañana o ese día no " +
      "puedes. Le llega a tu líder de equipo; si en 48 horas no te responde, lo ve Desarrollo Organizacional.\n\n" +
      "Mientras tanto tu turno sigue igual. La respuesta te llega a tu Bandeja. Las líderes de equipo los responden en " +
      "«Disponibilidad del equipo».",
    audiencia: "todos",
  },
  {
    id: "2026-11-03-terminal-piso-o-almacen",
    fecha: "2026-11-03",
    titulo: "En el terminal de tienda se ve quién está en piso y quién en almacén",
    queMejoro:
      "En los terminales de tienda, quien está trabajando lleva un ícono más en su foto, en la esquina izquierda: una " +
      "tienda si está en piso, un almacén si está en el almacén. Al pasar el mouse dice cuál es.\n\n" +
      "Además, las casillas de la lista miden lo mismo en todas las sedes, y la última fila queda centrada.",
    audiencia: "todos",
  },
  {
    id: "2026-11-03-turnos-sugerir-la-semana",
    fecha: "2026-11-03",
    titulo: "Turnos propone la semana y se publica de una vez",
    queMejoro:
      "En Turnos, vista Integrada, en una semana que todavía no empieza hay un botón nuevo: «Sugerir la semana». Arma una " +
      "propuesta con la hora de entrada y de salida de cada persona y su día libre, para cubrir la venta de cada hora.\n\n" +
      "La propuesta respeta la disponibilidad aprobada, las ausencias y los horarios fijos, y cada persona suma las horas " +
      "de su jornada. Se ve en la misma grilla, con lo que conviene mirar, y no se guarda hasta «Publicar la semana». La " +
      "líder de equipo también puede publicarse su propio turno, siempre que sume su jornada.",
    audiencia: "panel",
  },
  {
    id: "2026-11-03-turnos-repeticion-del-dia",
    fecha: "2026-11-03",
    titulo: "Turnos repite un día que ya pasó, contra la venta de cada hora",
    queMejoro:
      "En Turnos, vista Día, al elegir un día que ya cerró aparece su repetición. Mueve la hora o dale «Reproducir» y se " +
      "ve quién estaba en piso, en almacén, en refrigerio, por llegar o ya se había ido, con lo que se marcó de verdad en " +
      "el terminal.\n\n" +
      "En las tiendas se ve además cuántas compras hubo en cada hora y cuánta gente pedía la venta. Esa cuenta usa el " +
      "ritmo y el mínimo de cada tienda, que DO cambia en Parámetros.",
    audiencia: "panel",
  },
  {
    id: "2026-11-03-cambios-de-horario",
    fecha: "2026-11-03",
    titulo: "Todo lo que cambió en un horario, en una sola lista",
    queMejoro:
      "En Asistencia hay una pantalla nueva, «Cambios de horario»: de una persona o de todo el equipo, cada cambio a su " +
      "horario base, a un turno de un día, a piso o almacén, a su jornada o a su disponibilidad, con quién lo hizo, " +
      "cuándo y de qué a qué. Se filtra por tipo de cambio y por período.\n\n" +
      "Cada colaboradora ve los suyos en «Lo mío · Mis turnos», debajo de su semana, en «Cambios a tu horario».",
    audiencia: "panel",
  },
  {
    id: "2026-11-03-mi-disponibilidad",
    fecha: "2026-11-03",
    titulo: "Ya puedes decir qué días u horas no puedes trabajar",
    queMejoro:
      "En «Lo mío» hay una sección nueva, «Mi disponibilidad»: marcas los días u horas que no puedes (o que prefieres " +
      "no) trabajar, por qué y desde cuándo, y se la mandas a tu líder de equipo. Hasta que la aprueba, tus turnos " +
      "siguen como están.\n\n" +
      "Cada día eliges «Puedo todo el día», «No puedo», «Prefiero no» o «Solo algunas horas», y hay atajos como «Solo " +
      "mañanas» o «No domingos». También puedes marcar un día puntual, como un examen. Abajo te dice en palabras lo " +
      "que elegiste. Tu motivo lo ven solo tu líder de equipo y Desarrollo Organizacional.",
    audiencia: "todos",
  },
  {
    id: "2026-11-03-disponibilidad-del-equipo",
    fecha: "2026-11-03",
    titulo: "Disponibilidad del equipo, para aprobar lo que manda cada una",
    queMejoro:
      "En Asistencia hay una pantalla nueva, «Disponibilidad»: ves qué días u horas puede trabajar cada persona de tu " +
      "sede y apruebas o conversas lo que te mandan. Al aprobar puedes marcar «horario fijo» para quien no rota. Lo " +
      "aprobado es lo que va a usar la sugerencia de turnos.\n\n" +
      "Desarrollo Organizacional, además, fija ahí la jornada de cada persona (las horas por semana de su contrato) y " +
      "puede registrar una disponibilidad por ella. Si lo que alguien marcó no alcanza para su jornada, la pantalla lo avisa.",
    audiencia: "panel",
  },
  {
    id: "2026-11-03-el-terminal-se-pone-al-dia-solo",
    fecha: "2026-11-03",
    titulo: "El terminal se pone al día solo, y el almacén queda para las tiendas",
    queMejoro:
      "Cuando hay una versión nueva de Dynamic, el terminal de tu sede la carga solo. Lo hace cuando nadie lo está " +
      "usando: en la lista de nombres y después de un minuto sin que lo toquen. Las marcas guardadas sin enviar no se " +
      "pierden.\n\n" +
      "«Voy a almacén» aparece solo en los terminales de tienda y solo para el equipo de tienda. En Central y en el " +
      "Taller ya no se muestra.",
    audiencia: "todos",
  },
  {
    id: "2026-11-02-turnos-dia-con-lo-marcado-en-el-terminal",
    fecha: "2026-11-02",
    titulo: "Turnos, vista Día, muestra quién está de verdad en almacén",
    queMejoro:
      "En Turnos, vista Día, debajo de la barra de cada persona aparece una línea azul con lo que marcó en el terminal " +
      "con «Voy a almacén». El almacén planificado sigue arriba, con «alm.».\n\n" +
      "Hoy, la fila de cobertura cuenta lo que pasó hasta la hora actual (la línea roja) y el plan de ahí en adelante: si " +
      "alguien vuelve antes de tiempo, cuenta en piso desde que marcó «Vuelvo a tienda». La Integrada sigue mostrando " +
      "solo el plan, para planificar la semana.",
    audiencia: "panel",
  },
  {
    id: "2026-11-02-el-terminal-dice-si-hoy-te-toca-almacen",
    fecha: "2026-11-02",
    titulo: "Al marcar tu entrada, el terminal te dice si hoy te toca almacén",
    queMejoro:
      "Si tu líder de equipo te planificó almacén para hoy en Turnos, al marcar tu entrada el terminal te lo dice: «Hoy " +
      "te toca almacén de 10:30 a 12:30». No tienes que tocar nada más: a esa hora ya figuras en almacén, y al terminar " +
      "vuelves a figurar en tienda.\n\n" +
      "Si al final no fuiste, o volviste antes, marca «Vuelvo a tienda»: cuenta lo que pasó de verdad. Lo planificado " +
      "no cambia ni tus horas ni tu pago.",
    audiencia: "todos",
  },
  {
    id: "2026-11-02-mis-turnos-muestra-tu-semana",
    fecha: "2026-11-02",
    titulo: "Mis turnos muestra tu semana completa",
    queMejoro:
      "En «Lo mío · Mis turnos» ahora ves los siete días de la semana: horario, horas, refrigerio y descanso de cada día, " +
      "y el total de horas comparado con tu horario de siempre. Puedes mirar la semana anterior, esta y la próxima.\n\n" +
      "Si una semana tiene más o menos horas que tu horario, te lo dice con palabras. Cuando tu líder de equipo planifique " +
      "en qué días vas a almacén, cada día dirá también si te toca piso o almacén. En el Resumen, la tarjeta «Hoy» te " +
      "dice tu horario del día y las horas de la semana.",
    audiencia: "todos",
  },
  {
    id: "2026-11-02-piso-o-almacen",
    fecha: "2026-11-02",
    titulo: "Turnos dice quién trabaja en piso y quién en almacén",
    queMejoro:
      "En Turnos, vista Día, ahora se puede marcar con anticipación que alguien trabaja en almacén: todo el turno o unas " +
      "horas. Al tocar su barra se elige piso, todo el turno, el tramo sugerido (las horas en que el piso aguanta sin ella) " +
      "o un horario a mano.\n\n" +
      "Quien está en almacén se ve en azul y no cuenta en piso, en Día y en la Integrada. No cambia su turno, sus horas ni " +
      "su pago. Se planifica de hoy en adelante.",
    audiencia: "panel",
  },
  {
    id: "2026-11-02-voy-a-almacen-en-el-terminal",
    fecha: "2026-11-02",
    titulo: "En el terminal ya se puede marcar «Voy a almacén»",
    queMejoro:
      "Si vas a quedarte un rato en el almacén, toca tu nombre en el terminal y elige «Voy a almacén», debajo de " +
      "refrigerio y salida. Te pregunta por cuánto tiempo: 30 min, 1 hora, 2 horas o hasta que vuelvas. Al regresar, " +
      "tocas tu nombre y «Vuelvo a tienda». Si solo vas a traer algo, no hace falta marcar.\n\n" +
      "No es un marcaje: no cambia tus horas ni tu pago. Sirve para que tu líder de equipo sepa quién está en piso. Si " +
      "pasa la hora que elegiste y no marcaste la vuelta, el sistema te da de vuelta en tienda a esa hora.",
    audiencia: "todos",
  },
  {
    id: "2026-11-02-turnos-con-nombres",
    fecha: "2026-11-02",
    titulo: "Turnos abre con los nombres de quién está cada hora",
    queMejoro:
      "Turnos y cobertura abre en la Integrada nueva: la semana hora por hora y, en cada hora, quiénes están. Arriba de cada " +
      "casilla dice cuántas hay en piso en el peor momento de esa hora contra la meta, con la palabra: falta, sobra o " +
      "completo. Quien entra o sale dentro de la hora lleva la hora exacta al lado, y las líderes de equipo van primero.\n\n" +
      "Al pie, un resumen plegable con las horas en tienda, las personas y el promedio en piso de cada día. Tocar una hora abre la vista Día con la línea de cada persona; tocar un nombre abre su turno para cambiarlo. Quedan dos " +
      "pestañas, Integrada y Día: «Semana» se retiró porque la Integrada ya muestra lo mismo con los nombres.",
    audiencia: "panel",
  },
  {
    id: "2026-11-02-turnos-y-cobertura-al-dia-sin-recargar",
    fecha: "2026-11-02",
    titulo: "Turnos y cobertura se pone al día sin recargar",
    queMejoro:
      "Cuando cambia el horario de alguien, la cobertura de Turnos se actualiza sola, sin apretar F5. Vale para lo que se " +
      "decide en «Para decidir» (hacer permanente un turno, volver al horario base, quitar espejos viejos), para lo que se " +
      "guarda en Horarios con Turnos abierto en otra pestaña, y para lo que cambia otra persona desde su sede.\n\n" +
      "Lo de esta pantalla y lo de otra pestaña se ve al instante; lo que cambia otra persona aparece en menos de un minuto, " +
      "o apenas vuelves a mirar la pestaña. La grilla no se borra mientras tanto: los números cambian en su lugar.",
    audiencia: "panel",
  },
  {
    id: "2026-10-31-la-invitacion-a-la-cuenta-sale-sola",
    fecha: "2026-10-31",
    titulo: "La invitación para crear la cuenta sale sola, una vez",
    queMejoro:
      "Ya no hace falta entrar a Cuentas y apretar «Invitar»: en cuanto la ficha de una integrante tiene correo, le llega " +
      "sola la invitación para que elija su clave. Sale al guardar el correo en Datos personales o en Equipo, y si no, la " +
      "próxima vez que alguien abra Cuentas.\n\n" +
      "Sale una sola vez. Si no le llegó, en Cuentas está el botón para mandarla a mano, que también se usa una sola vez por " +
      "correo; si el correo estaba mal escrito, al corregirlo se puede mandar una vez más al correo nuevo. La pantalla dice " +
      "qué día salió cada una.",
    audiencia: "do",
  },
  {
    id: "2026-10-31-horarios-sedes-con-nombre",
    fecha: "2026-10-31",
    titulo: "Horarios base dice el nombre de cada sede",
    queMejoro:
      "En Horarios base, las sedes aparecían con su código: «003» y «OTRU» no le decían a nadie qué sede eran. " +
      "Ahora cada bloque lleva el mismo nombre que en Incidencias y el Dashboard —«Tienda · Lima», «Oficina TRU», «Taller · Lima»— con el código al lado, y el filtro de sedes también.\n\n" +
      "Además, las columnas de la tabla quedan en el mismo sitio en todas las sedes, así que se lee de arriba abajo sin que «Horario» cambie de lugar en cada bloque.",
    audiencia: "panel",
  },
  {
    id: "2026-10-30-firmar-un-memo-pide-los-tres-pasos-del-descargo",
    fecha: "2026-10-30",
    titulo: "En Disciplina, firmar un memo pasa por tres pasos antes de la firma",
    queMejoro:
      "Un memo que antes se firmaba de un clic ahora recorre tres pasos, que la pantalla va marcando: comunicarle los cargos, " +
      "esperar a que venza su plazo para responder, y escribir la valoración de lo que respondió —también cuando no responde " +
      "nada, porque hay que dejar constancia de eso—. No es un error de la pantalla: es cómo tiene que hacerse, y el sistema " +
      "ahora no deja saltarse un paso.\n\n" +
      "Y al registrar una negativa a firmar, si el documento es una carta de imputación o de despido, sale un aviso: ahí el acta " +
      "interna no reemplaza la notificación por notario. Se puede registrar igual, y el documento queda diciéndolo.\n\n" +
      "El procedimiento no cambió: es el del Reglamento Interno de Trabajo, que está en Normas. Lo que cambió es que el sistema " +
      "ya lo acompaña paso a paso en vez de confiar en que alguien lo recuerde.",
    audiencia: "panel",
  },
  {
    id: "2026-10-29-liquidaciones-dice-lo-que-se-debe-de-periodos-anteriores",
    fecha: "2026-10-29",
    titulo: "En Liquidaciones, se ve también lo que se le debe de periodos anteriores, desglosado",
    queMejoro:
      "Si alguien cesa justo al empezar un periodo nuevo, su liquidación solo cuenta ese periodo, y el sueldo del anterior —que sigue " +
      "sin pagarse— no aparecía. Ahora, al abrir su liquidación, un recuadro lista cada periodo anterior que se le debe y al final dice " +
      "cuánto es en total. Ese dinero no se suma a la liquidación: sigue saliendo por la planilla de cada periodo.",
    audiencia: "do",
  },
  {
    id: "2026-10-28-planilla-deja-de-pedir-revision-a-quien-ya-ceso",
    fecha: "2026-10-28",
    titulo: "En Planilla, quien ya cesó deja de salir «por revisar» por datos que ya no importan",
    queMejoro:
      "En cualquiera de las cuatro pestañas de Planilla —incluida Preselección—, una persona que ya cesó dentro del periodo " +
      "dejó de acumular avisos de «por revisar» por cosas como régimen de pensión sin cargar o salario sin asignar: si ya no " +
      "está, no hay a quién corregirle ese dato. Sigue viéndose de cuándo cesó, y lo que de verdad frena el pago —un día sin " +
      "confirmar, una liquidación sin descontar— no cambia.",
    audiencia: "do",
  },
  {
    id: "2026-10-27-la-preseleccion-vuelve-como-vinculo-en-equipo",
    fecha: "2026-10-27",
    titulo: "«Preselección» vuelve como vínculo en Equipo: es lo que antes se llamaba «Prueba»",
    queMejoro:
      "Al dar de alta a alguien en Equipo vuelve a poder elegirse «Preselección» —los primeros días, antes de hacerle el " +
      "contrato—, y con ese nombre aparece en todo el sistema: en Planilla, Bandeja, Contratos, Turnos, Horas y el terminal de " +
      "marcaje, con su etiqueta «Preselección · 2 de 3». Donde antes decía «prueba» para esta gente, ahora dice «preselección».\n\n" +
      "Lo que se había avisado el 26 de octubre sobre el alta (fecha de ingreso y periodo de prueba), la fecha de corte de la " +
      "etiqueta y el aviso de feriado por antigüedad se deja como estaba antes: el aviso de feriado vuelve a mirar a quien está " +
      "en preselección. En Seguros, quien está en preselección aparece como «Sin seguro que aplique», igual que los honorarios: " +
      "ni póliza ni nada pendiente. El periodo de prueba que va escrito dentro de un contrato de trabajo no cambia de nombre.",
    audiencia: "panel",
  },
  {
    id: "2026-10-26-el-periodo-de-prueba-se-elige-al-dar-de-alta-y-la-etiqueta-tiene-fecha-de-corte",
    fecha: "2026-10-26",
    titulo: "El periodo de prueba se elige al dar de alta, y la etiqueta tiene fecha de corte",
    queMejoro:
      "Al dar de alta a alguien en Equipo ahora se elige su fecha de ingreso (arranca en hoy) y, debajo, su periodo de prueba: " +
      "tres meses como manda la ley, uno menor pactado por escrito, o ninguno. También se cambia al editar a la persona. Si se " +
      "pacta uno menor o ninguno, se pide el motivo y queda en el historial, y la cláusula del contrato dice el plazo que se " +
      "pactó en vez de «tres meses» a secas.\n\n" +
      "La etiqueta «En periodo de prueba» ya no se le pone a todos los que llevan menos de tres meses: solo a quienes ingresaron " +
      "desde una fecha de corte, que por defecto es el día en que se activó. En Parámetros puedes llevar esa fecha atrás para " +
      "que también la lleve quien ya trabaja y tiene menos de tres meses; antes de confirmar te dice a quién se la pone. Es solo " +
      "un rótulo: no cambia ningún pago ni ningún derecho.",
    audiencia: "do",
  },
  {
    id: "2026-10-26-de-prueba-ya-no-es-un-vinculo-es-el-periodo-de-prueba-del-contrato",
    fecha: "2026-10-26",
    titulo: "«De prueba» ya no es un vínculo: es el periodo de prueba del contrato",
    queMejoro:
      "En Equipo, quien empieza a trabajar entra por Planilla, registrada desde el primer día, y sus tres meses de prueba " +
      "corren desde su ingreso. Su fecha queda a la vista en la lista («En periodo de prueba · hasta…») y en su ficha. Ya no " +
      "existen los «días de prueba antes del contrato»: no hay un paso en que se trabaje sin contrato y recién después se haga.\n\n" +
      "En Parámetros, el periodo de prueba se muestra como lo que es —lo fija la ley— y ya no se puede cambiar. En su lugar hay " +
      "un número que sí es de DO: desde cuántos días de ingreso Turnos avisa cuando alguien queda trabajando un feriado (hoy, " +
      "menos de 15 días). El aviso mira cuánto lleva la persona desde su ingreso, recomienda descanso y deja confirmar si debe " +
      "venir. Solo avisa; no cambia ningún pago.",
    audiencia: "do",
  },
  {
    id: "2026-10-26-un-aviso-baja-desde-arriba-cuando-hay-una-version-nueva",
    fecha: "2026-10-26",
    titulo: "Un aviso baja desde arriba cuando Dynamic tiene una versión nueva",
    queMejoro:
      "Si dejas el panel o «Lo mío» abierto y se publica una mejora, ahora baja desde el borde de arriba una barra que dice «Hay " +
      "una versión nueva de Dynamic». Antes seguías con la pantalla vieja hasta que recargabas por tu cuenta, sin saber que había " +
      "algo distinto.\n\n" +
      "La barra no recarga nada sola, para que no pierdas lo que estás escribiendo: tú eliges «Actualizar ahora» o la X de «Más " +
      "tarde». Si la descartas, no vuelve a salir hasta que se publique otra versión.",
    audiencia: "todos",
  },
  {
    id: "2026-10-26-parametros-los-numeros-del-sistema-se-cambian-desde-una-pantalla",
    fecha: "2026-10-26",
    titulo: "Parámetros: los números del sistema se cambian desde una pantalla, con su historial",
    queMejoro:
      "Hay una pantalla nueva, «Parámetros», en Configuración. Ahí se ven y se cambian, sin pedirle código a nadie, los días de " +
      "prueba antes del contrato, las horas de espera del auto-cierre de una jornada y desde cuántos días de descanso médico se " +
      "avisa a DO. Cada cambio pide un motivo y queda escrito con quién lo hizo, cuándo y de qué valor a cuál.\n\n" +
      "Antes de confirmar, el sistema dice a quién le cambia algo: por ejemplo, qué personas de prueba pasarían a estar «en curso» " +
      "o dejarían de estar «vencidas». Y si un cambio fue un error, en el historial hay un «Volver a este valor». Lo que fija el " +
      "reglamento o la ley se muestra aparte y no se cambia desde ahí.",
    audiencia: "do",
  },
  {
    id: "2026-10-26-normas-cuenta-a-los-practicantes-en-sus-constancias",
    fecha: "2026-10-26",
    titulo: "Normas ya cuenta a los practicantes en la hoja de Constancias",
    queMejoro:
      "En Normas → Constancias ahora aparecen también los practicantes activos, tengan o no acceso: quien ya entró, quien fue " +
      "invitado y todavía no abrió el correo, y quien no tiene cuenta —a esa persona se le registra el cargo en papel, como a " +
      "cualquiera—. El «N de M» de cada documento y el número rojo de Constancias también los suman.\n\n" +
      "Por eso ese número sube: es gente que antes no se contaba, no un retroceso. La hoja imprimible de constancias los incluye " +
      "y su encabezado ya lo dice. La hoja de la Política salarial no cambia: sigue sin practicantes.",
    audiencia: "do",
  },
  {
    id: "2026-10-26-cuentas-busca-por-nombre-o-correo-y-filtra-por-sede",
    fecha: "2026-10-26",
    titulo: "Cuentas: busca por nombre o correo y filtra por sede",
    queMejoro:
      "En «Cuentas del equipo» ya puedes escribir un nombre o un correo —sin tildes y en cualquier orden— y quedarte con una sola " +
      "sede con un clic, en vez de recorrer la lista entera para llegar a una cuenta.\n\n" +
      "Si el filtro no deja ver a nadie, la pantalla lo dice («Nadie coincide…») y trae el botón para quitarlo: no quiere decir que " +
      "falte una cuenta. El filtro no se acuerda de la vez anterior: cada vez que entras vuelves a ver todas.",
    audiencia: "do",
  },
  {
    id: "2026-10-26-turnos-integrada-y-revision-de-dias-pasados",
    fecha: "2026-10-26",
    titulo: "Turnos: la Integrada respeta la salida de cada día y los días pasados muestran su marcaje",
    queMejoro:
      "En la vista Integrada, las horas después de la última salida de un día —como el domingo desde las 18:15— salían como falta y con el borde de «sin líder», con la tienda ya cerrada. " +
      "Ahora cada día se mide solo entre su primera entrada y su última salida, como las tarjetas «Mañana y tarde», y el borde ámbar sale solo donde hay operativas sin ningún líder.\n\n" +
      "En «turnos no coinciden con el horario base», las filas de días que ya pasaron muestran a qué hora marcó la persona. " +
      "«Usar el horario base» en uno de esos días ahora te pide confirmar y te dice qué va a pasar: ese día se vuelve a medir contra la hora del horario base, y si el turno era lo que se le había indicado conviene dejarlo como está. " +
      "«Quitar los espejos viejos» en bloque solo toca días de hoy en adelante. Y la etiqueta «excepción a propósito» pasa a llamarse «cambio puntual».",
    audiencia: "panel",
  },
  {
    id: "2026-10-25-bandeja-cuenta-lo-que-le-toca-a-una-persona-y-explica-los-correos",
    fecha: "2026-10-25",
    titulo: "La Bandeja cuenta lo que le toca a una persona y explica los correos que no salieron",
    queMejoro:
      "El número del menú y el del Dashboard ahora son el mismo, y ya no se infla: cada fila de la Bandeja cuenta una vez, y los " +
      "correos de aviso que no salieron cuentan una sola vez —no uno por cada correo—, igual que las constancias de Normas. Por eso " +
      "el número bajó mucho: no es que haya menos por hacer, es que antes se contaba de más.\n\n" +
      "La tarjeta «Sistema» quedó en una línea y, al abrir «Ver por qué y qué hacer», dice en una frase por motivo qué pasó con esos " +
      "correos. Con «Revisar y resolver estos avisos» ves primero cuántos se volverían a enviar y cuántos se darían por cerrados, y " +
      "recién al confirmar se hace. Cerrar un aviso no borra lo que avisaba: el contrato, las vacaciones o el día sin cerrar siguen " +
      "en su pantalla.",
    audiencia: "do",
  },
  {
    id: "2026-10-25-educacion-pago-unico-habla-de-fecha-no-de-calendario",
    fecha: "2026-10-25",
    titulo: "Educación: un pago único habla de «fecha del pago», no de calendario",
    queMejoro:
      "Si un estudio es de pago único, ya no te pide un «calendario de pagos»: pide «la fecha del pago». Y cuando su constancia ya " +
      "está aprobada queda al día sin pedir nada más, y sale de la Bandeja y del número rojo del menú de Educación.\n\n" +
      "Si un estudio ya tiene constancia aprobada pero nunca se le marcó «Pago único», el cajón ahora lo dice: elige «Pago único» y " +
      "guarda, la fecha es opcional. En «Lo mío», quien tiene un pago único ve que su pago ya está registrado, en vez de que le pidan " +
      "la fecha de un próximo pago que no existe.",
    audiencia: "panel",
  },
  {
    id: "2026-10-25-campos-y-botones-mas-marcados-y-ventanas-que-no-sueltan-el-teclado",
    fecha: "2026-10-25",
    titulo: "Campos y botones con el borde más marcado, y ventanas que no sueltan el teclado",
    queMejoro:
      "Los campos donde escribes —y los botones de acción secundaria, como «Cancelar»— ahora tienen un borde más marcado, para que se " +
      "reconozca de un vistazo dónde escribir o tocar, en modo claro y en oscuro. Los mensajes de error bajo un campo también se leen " +
      "mejor en modo oscuro.\n\n" +
      "En las ventanas que se abren encima de la pantalla —confirmar una anulación, por ejemplo—, Tab y Mayús+Tab ya no se escapan " +
      "hacia la pantalla de atrás: se quedan dentro de la ventana, y al cerrarla el cursor vuelve al botón que la abrió.",
    audiencia: "todos",
  },
  {
    id: "2026-10-24-cuentas-lista-a-las-integrantes-y-constancias-muestra-todas",
    fecha: "2026-10-24",
    titulo: "Cuentas lista a las integrantes con acceso, y Constancias muestra todas las que existen",
    queMejoro:
      "En Cuentas, la pestaña «Cuentas del equipo» ahora incluye también a las integrantes que ya tienen su acceso, no solo a las " +
      "líderes y administradoras. Desde ahí puedes resetearles la contraseña o corregirles el correo, que antes no tenía dónde hacerse.\n\n" +
      "En la hoja de constancias de la política salarial, debajo de los pendientes aparece «También dejaron constancia»: quienes dejaron " +
      "su constancia pero no cuentan en el total de la hoja —practicantes y recibos por honorarios—. Se ve solo en pantalla; el papel " +
      "impreso sigue con la población comprendida de siempre.",
    audiencia: "panel",
  },
  {
    id: "2026-10-24-barra-superior-con-saludo-y-menu-que-nombra-al-instante",
    fecha: "2026-10-24",
    titulo: "Barra superior con saludo, menú que nombra al instante y «Dar de baja»",
    queMejoro:
      "La barra de arriba se ordenó: el buscador quedó a la izquierda, en el centro te saluda según la hora —«Buenos días», " +
      "«Buenas tardes» o «Buenas noches»— con la hora de Lima debajo, y a la derecha están los atajos, el modo claro u oscuro y, " +
      "al final, «Cerrar sesión». El buscador funciona igual que siempre.\n\n" +
      "En el menú lateral de iconos, el nombre de cada pantalla aparece al instante al pasar el mouse o al llegar con Tab, sin la " +
      "espera de antes.\n\n" +
      "Y en Equipo, el botón «Registrar salida» ahora se llama «Dar de baja». Hace lo mismo: anota el último día trabajado y el " +
      "motivo, y la persona deja de aparecer en el terminal sin borrarse su historial.",
    audiencia: "panel",
  },
  {
    id: "2026-10-22-ya-puedes-ver-tu-seguro-de-vida-ley-en-mi-seguro",
    fecha: "2026-10-22",
    titulo: "Ya puedes ver tu Seguro de Vida Ley en «Mi seguro»",
    queMejoro:
      "Cuando Desarrollo Organizacional registra tu póliza de Vida Ley, aparece en «Mi seguro» con su propia tarjeta, aparte de tu " +
      "seguro principal (EsSalud o FOLA): su número, la aseguradora, hasta cuándo es vigente y el PDF de tu certificado, que puedes " +
      "abrir o descargar. Si aún no la ves, es porque todavía no está registrada.\n\n" +
      "Debajo, «Cómo usar tu póliza Vida Ley» cuenta qué es, qué dice la póliza, cuánto dura y dónde está tu certificado. Es un " +
      "resumen: lo que vale es el PDF. Si el papel no trae alguna fecha, la pantalla lo dice en vez de inventarla. Si algo no " +
      "cuadra, avisa a Desarrollo Organizacional.",
    audiencia: "todos",
  },
  {
    id: "2026-10-22-planilla-pide-confirmar-pagar-antes-del-cierre",
    fecha: "2026-10-22",
    titulo: "Planilla: pagar un grupo antes de que termine el periodo ahora pide confirmar",
    queMejoro:
      "En «Revisar cierre», si el periodo todavía no terminó, aparece un aviso rojo que dice cuántos días faltan y qué pasa si se confirma: " +
      "desde ese instante las marcas nuevas de ese grupo entran selladas y sus horas no se recalculan. Para seguir hay que escribir una palabra. " +
      "Con el periodo ya terminado, el cierre se ve y se confirma igual que siempre.\n\n" +
      "No se bloquea: pagar antes puede ser una excepción a propósito, como una liquidación o un practicante que se va. " +
      "El aviso está para que no pase con un solo clic.",
    audiencia: "panel",
  },
  {
    id: "2026-10-21-oficina-mide-su-meta-en-integrantes",
    fecha: "2026-10-21",
    titulo: "Una oficina mide su meta en integrantes en la sede",
    queMejoro:
      "En el Dashboard, una sede de tipo central (como una oficina) ya no se mide contra «personal operativo»: su meta es cuántos integrantes hay en la sede, y se pinta en verde cuando están. " +
      "Antes salía «meta por revisar» todos los días, porque en una oficina nadie es de un área operativa.\n\n" +
      "En una tienda o un taller no cambia nada: ahí la meta sigue contando al personal operativo. " +
      "Quien está de prueba tampoco suma en una oficina. Las pantallas de Turnos y Reporte de sede cuentan igual.",
    audiencia: "panel",
  },
  {
    id: "2026-10-21-liquidaciones-registra-que-paso-con-una-diferencia",
    fecha: "2026-10-21",
    titulo: "Liquidaciones: ya se puede registrar qué pasó con una diferencia",
    queMejoro:
      "Dentro de una liquidación ya pagada, cuando el cálculo de hoy no coincide con lo que se pagó, hay un botón nuevo: " +
      "«Registrar qué pasó con la diferencia». Se elige qué pasó, en qué se apoya y se cuenta por qué; queda guardado con quién " +
      "lo registró y cuándo, y el aviso rojo se calma. Si después el cálculo cambia otra vez, el aviso vuelve solo, y el registro " +
      "se puede corregir o retirar.\n\n" +
      "Y en la lista de pagadas ya no aparece «Cálculo cambió» en cada fila: ese aviso no se podía cerrar nunca y acababa " +
      "siendo ruido. Sigue dentro de cada liquidación, que es donde se decide. Si una diferencia sí se le debe a la persona, " +
      "no se cierra con esto: se paga y se usa «Volver a marcarla como pagada».",
    audiencia: "do",
  },
  {
    id: "2026-10-20-costos-con-graficos-y-mas-ancho",
    fecha: "2026-10-20",
    titulo: "Costos del equipo ocupa toda la pantalla y trae gráficos",
    queMejoro:
      "Las tablas de Costos ya no se quedan en una columna angosta: usan el ancho disponible y, a la derecha, hay tres gráficos " +
      "—el costo real de cada periodo (lo que se transfirió y las provisiones), dónde va el costo entre tiendas, taller y central, " +
      "y el costo por hora de cada sede—. En una pantalla estrecha los gráficos bajan debajo de las tablas.",
    audiencia: "panel",
  },
  {
    id: "2026-10-20-almuerzos-en-dashboard-y-desempeno",
    fecha: "2026-10-20",
    titulo: "Ahora se ve cuánto y cuándo almuerza cada quien",
    queMejoro:
      "El Dashboard tiene una pestaña nueva, «Jornada», junto a «Hoy» y «Tendencias»: muestra por sede el día de cada persona, " +
      "con la hora de entrada, cuándo salió a almorzar, cuánto fue y si sigue almorzando. Se ve como línea del día o como tabla, " +
      "y arriba avisa quién está almorzando ahora. CCO y Desarrollo Organizacional van aparte, por área.\n\n" +
      "En Desempeño, al abrir a una persona, la tabla de días tiene la columna «Almuerzo» y las barras de «Horas por día» llevan " +
      "una franja de rayitas a la altura en que salió a almorzar. Hasta hoy eso solo se veía abriendo Correcciones.",
    audiencia: "panel",
  },
  {
    id: "2026-10-20-cobertura-suma-por-area-y-la-prueba-no",
    fecha: "2026-10-20",
    titulo: "La cobertura suma por área; quien está de prueba, todavía no",
    queMejoro:
      "Para la cobertura de una sede cuenta quien trabaja en un área operativa, sea practicante o tenga el cargo que tenga. " +
      "Quien está haciendo su prueba no suma hasta que deje de estarlo, y en Equipo lleva la etiqueta «de prueba · no suma cobertura». " +
      "Ya no aparece esa etiqueta en el resto de las personas.\n\n" +
      "Qué áreas cuentan se marca en Áreas: si el equipo de una oficina no suma, revisa que su área esté marcada como operativa.",
    audiencia: "panel",
  },
  {
    id: "2026-10-20-correcciones-historial-completo-y-dia-a-dia",
    fecha: "2026-10-20",
    titulo: "Correcciones: el historial muestra también las tardanzas levantadas",
    queMejoro:
      "Cuando levantabas una tardanza desde Correcciones, la hora quedaba tachada en el día pero no aparecía en el " +
      "«Historial de correcciones», y al quitar el levantamiento no quedaba ningún rastro. Ahora las dos cosas se " +
      "anotan: qué día, con qué motivo y quién lo hizo.\n\n" +
      "Junto al calendario hay además dos flechas para pasar al día anterior o al siguiente; el calendario queda para " +
      "saltar de mes.",
    audiencia: "panel",
  },
  {
    id: "2026-10-19-documentacion-y-ausencias-mas-claras",
    fecha: "2026-10-19",
    titulo: "Documentación y Ausencias se ven más claras, y Ausencias tiene calendario",
    queMejoro:
      "En Documentación, lo que falta ahora está arriba en «Para atender» —la política de movilidad, quién no ha " +
      "firmado, quién se negó y los cargos de cumpleaños— y cada documento tiene su pestaña. Subir un papel abre un " +
      "cajón al costado en vez de empujar la página.\n\n" +
      "En Ausencias, los avisos de vacaciones por vencer, cupo de EsSalud y patrón de ausencias pasan a pastillas que " +
      "filtran la lista, y cada fila muestra solo la acción que le toca (aprobar, ver o adjuntar el documento); lo demás " +
      "está en «•••». Además hay una vista nueva, «Calendario»: un renglón por persona y una casilla por día del mes, con " +
      "lo pendiente de aprobar rayado. Tocas una barra y vas a la lista de esa persona.",
    audiencia: "panel",
  },
  {
    id: "2026-10-19-cada-seccion-de-lo-mio-tiene-una-guia-corta",
    fecha: "2026-10-19",
    titulo: "Cada sección de «Lo mío» tiene una guía corta, y la puedes volver a ver",
    queMejoro:
      "Al abrir por primera vez una sección de «Lo mío» —Resumen, Mis días, Boletas, Mi seguro y las demás— aparece " +
      "una guía de dos o tres pasos. Un aro rojo señala lo importante y el resto de la pantalla casi no se oscurece, " +
      "así que se sigue leyendo lo que hay detrás. La puedes seguir, omitir con «Omitir» o cerrar con la X: no vuelve " +
      "sola a salir.\n\n" +
      "Si la quieres de nuevo, el enlace «Ver guía de esta pantalla» está debajo de tu nombre, arriba de la pantalla, en " +
      "cada sección que tiene guía. La de Resumen pasó de siete pasos a tres.",
    audiencia: "todos",
  },
  {
    id: "2026-10-19-turnos-por-tramos-y-correcciones-con-semana",
    fecha: "2026-10-19",
    titulo: "Turnos habla de «mañana y tarde», y Correcciones muestra la semana",
    queMejoro:
      "En Turnos, cada día se lee como se pone la meta: «Mañana 2 de 3 · falta 1», «Tarde completo», con quién está en cada " +
      "tramo, y ahí mismo cambias la meta. Arriba, «Para decidir» junta los turnos que no coinciden con el horario base y a " +
      "quién se acerca a las 48 horas. La hora por hora queda detrás de «Ver hora por hora».\n\n" +
      "En Correcciones, arriba de cada persona está su semana con una frase corta por día («8 h 03», «25 min tarde», «Sin " +
      "jornada»): tocas un día y lo abres sin usar el calendario. Con pantalla ancha, el historial queda a la derecha.\n\n" +
      "Una tardanza que ya se levantó por fuerza mayor sale tachada también en el Dashboard y deja de contar como tardanza " +
      "ahí. Y Datos personales, Feriados, Costos, Sedes, Áreas, Anuncios, Cuentas, Hoja de sede, Exportar, Disciplina y Casos " +
      "estrenan la misma cabecera de siempre, con su ⓘ de ayuda.",
    audiencia: "panel",
  },
  {
    id: "2026-10-19-quien-esta-de-prueba-cuenta-en-la-cobertura",
    fecha: "2026-10-19",
    titulo: "Quien está de prueba ya cuenta en la cobertura de su sede",
    queMejoro:
      "En el Dashboard, en Turnos y en el Reporte de sede, quien está haciendo sus días de prueba ahora cuenta como " +
      "personal operativo en piso, igual que un practicante. Antes podía salir «Trabajando ahora · 3» y a la vez " +
      "«2 / 4 operativas»: la persona de prueba estaba trabajando pero no sumaba a la meta.",
    audiencia: "panel",
  },
  {
    id: "2026-10-19-en-el-terminal-quien-esta-de-prueba-se-distingue-y-la-lista-se-actualiza-sola",
    fecha: "2026-10-19",
    titulo: "En el terminal, quien está de prueba se distingue y la lista se actualiza sola",
    queMejoro:
      "En el terminal de marcaje, quien está de prueba ahora tiene la tarjeta con borde punteado, una cinta «En prueba» " +
      "arriba y su avance, «Prueba · 2 de 3», en una píldora. Es siempre del mismo color: el avance lo dice el texto, y " +
      "ya no se confunde con los colores de «en pausa» ni de «refrigerio».\n\n" +
      "Además, el terminal revisa la lista cada minuto: quien se suma al equipo, o pasa de prueba a planilla, aparece en " +
      "la pantalla de la sede sin que nadie la recargue.",
    audiencia: "todos",
  },
  {
    id: "2026-10-19-planilla-y-las-pantallas-de-dinero-con-una-sola-cabecera",
    fecha: "2026-10-19",
    titulo: "Planilla y las pantallas de dinero comparten cabecera, ayuda «ⓘ» y «Para atender»",
    queMejoro:
      "En Planilla, arriba del detalle hay una franja «Para cerrar»: dice qué frena el pago y cuál es el paso que toca " +
      "—resolver lo que frena, cerrar un grupo o ir a Boletas—, con un solo botón principal. Cada grupo sigue " +
      "pagándose por su cuenta y su estado se ve en una fila de pastillas. Las boletas siguen a la vista junto al selector " +
      "de periodo.\n\n" +
      "Boletas, Liquidaciones, Provisiones, Costos, Bandeja, Objetivos y Normas se ordenan igual que Educación: el " +
      "título con su «ⓘ» (ahí quedó la explicación larga, que antes ocupaba la pantalla), los avisos como pastillas " +
      "que filtran, y los filtros en una sola fila. En Liquidaciones, Objetivos y Normas lo que espera una acción " +
      "—vencidas, observaciones, constancias pendientes— aparece arriba y al tocarlo lleva a la lista.\n\n" +
      "No cambió ningún cálculo ni ninguna regla: es la misma información, con menos texto encima.",
    audiencia: "panel",
  },
  {
    id: "2026-10-19-la-prueba-de-tres-dias-se-ve-y-se-decide",
    fecha: "2026-10-19",
    titulo: "La prueba de tres días: se ve en todo el sistema y se decide desde la Bandeja",
    queMejoro:
      "Quien está de prueba ahora lleva una etiqueta, «Prueba · 2 de 3», junto a su nombre: en el terminal de marcaje, " +
      "en Equipo, en Horas, en Horarios y en Planilla. Los días son los que ya trabajó, no los del calendario. No se le " +
      "hace contrato todavía: en Contratos, «Nuevo documento» muestra su prueba, donde se suben las dos caras de su DNI, " +
      "y el contrato se hace cuando completa sus tres días.\n\n" +
      "En la Bandeja hay un módulo nuevo, «Pruebas», para Desarrollo Organizacional y para las líderes de equipo, que " +
      "ven a su gente. Cada prueba dice cuántos días lleva y qué toca: si ya completó el plazo, decidir; si lo pasó y nadie " +
      "decidió, aparece en rojo. Ahí mismo se marca «No fue apto» o «Se retiró», y cada botón explica qué pasa antes de " +
      "confirmar. En Equipo, si das de baja a alguien que está de prueba (menú ⋯ de su fila, opción «Dar de baja»; antes se llamaba «Registrar salida»), se abre ese mismo panel.\n\n" +
      "Cuando el contrato queda firmado, «Subir contrato firmado» ofrece pasar a la persona de «Prueba» a «Planilla» en el " +
      "mismo paso. Desarrollo Organizacional ve además lo que se cerró en las últimas 48 horas, y quién lo decidió.",
    audiencia: "panel",
  },
  {
    id: "2026-10-19-asistencia-equipo-contratos-y-dashboard-mas-claros",
    fecha: "2026-10-19",
    titulo: "Asistencia, Equipo, Contratos y el Dashboard se ven más claros",
    queMejoro:
      "Las pantallas de Asistencia, Equipo, Contratos y el Dashboard se rehicieron para que lo que hay que atender se vea " +
      "primero y lo demás no estorbe. Varias arrancan con una franja «Para atender»: tocas una pastilla y la lista se " +
      "reduce a eso; si ya no hace falta, vuelves a tocarla. La explicación larga de cada pantalla ahora está detrás del " +
      "ⓘ junto al título.\n\n" +
      "El Dashboard tiene una pestaña nueva, «Tendencias», con gráficos de asistencia y puntualidad por sede a lo largo " +
      "de las semanas. Equipo se ordena por sede y avisa quién no tiene salario o a quién le termina pronto el contrato. " +
      "En Contratos la lista va de lo más urgente a lo que está al día, cada fila trae el botón que le toca (Renovar, " +
      "Subir firmado, Copia entregada), el historial de cada persona se abre desde «Ver historial» y, al crear un " +
      "documento, buscas a la persona por nombre o la filtras por sede y por situación del contrato.",
    audiencia: "panel",
  },
  {
    id: "2026-10-19-mi-seguro-cada-colaborador-ve-el-suyo",
    fecha: "2026-10-19",
    titulo: "Ya puedes ver tu seguro en «Lo mío»",
    queMejoro:
      "En «Lo mío» hay una sección nueva, «Mi seguro», en el grupo Documentos. Dice en qué seguro estás. Si el " +
      "tuyo lleva póliza, ves su número y hasta cuándo es vigente, y puedes abrir o descargar el PDF de tu póliza y de " +
      "tu convenio de pago. Si lo gestiona la empresa con la planilla, como EsSalud, ahí lo dice y no hay póliza que ver.\n\n" +
      "Si estás en FOLA, también te cuenta cómo usar el seguro —qué hacer en una emergencia y el plazo para avisar, " +
      "la atención en la red de Pacífico, la carta de garantía si te van a hospitalizar, el médico a domicilio y el " +
      "reembolso— y lo que no cubre. Es un resumen: lo que vale es tu póliza en PDF. Si no ves tu póliza o la fecha " +
      "no cuadra, avisa a Desarrollo Organizacional.",
    audiencia: "todos",
  },
  {
    id: "2026-10-17-educacion-el-panel-de-un-estudio-dice-que-toca-hacer",
    fecha: "2026-10-17",
    titulo: "El panel de un estudio en Educación dice qué toca hacer",
    queMejoro:
      "Al abrir un estudio en Educación, lo primero que ves es su situación en una frase: si falta definir cuándo " +
      "toca su próximo pago, si hay una constancia por revisar o si está al día. Debajo, la última constancia " +
      "aprobada, con el mes de la cuadrícula al que pertenece y hace cuánto fue.\n\n" +
      "La constancia por revisar sube al inicio, la última aprobada se abre sola para ver el papel sin un clic de más, " +
      "y cada constancia aprobada dice «cuenta para» qué mes. Así se entiende por qué un check puede no verse en la " +
      "cuadrícula: un pago con fecha de hace más de seis meses queda fuera de los meses que se ven al abrir, y el " +
      "panel lo avisa.",
    audiencia: "do",
  },
  {
    id: "2026-10-17-seguros-en-que-seguro-esta-cada-colaborador",
    fecha: "2026-10-17",
    titulo: "Seguros: ya se ve en qué seguro está cada colaborador y a quién le falta su póliza",
    queMejoro:
      "Hay una pantalla nueva, «Seguros», en el grupo Personas. Muestra en qué seguro está cada colaborador, hasta " +
      "cuándo está cubierto y qué papeleo falta (prima, firma y factura), y guarda los PDF de la póliza. Si a alguien " +
      "le falta la póliza que su seguro pide, aparece primero y en rojo, y la Bandeja también lo avisa.\n\n" +
      "Cada colaborador sigue el seguro que le toca por su vínculo, y Desarrollo Organizacional puede cambiárselo a " +
      "una persona; cuando alguien cambia de seguro quedan pendientes la baja del anterior y el alta del nuevo. Si hay " +
      "un seguro que el sistema no conoce, se agrega desde «Tipos de seguro». Es solo para Desarrollo Organizacional y " +
      "solo avisa: no cambia lo que cobra nadie. El plan y el beneficio máximo quedan «sin confirmar» hasta que el " +
      "corredor los confirme. Más adelante cada colaborador con póliza podrá ver la suya en «Lo mío».\n\n" +
      "Para no teclear lo mismo dos veces: «Leer PDF de póliza» lee el número, la vigencia y la prima de uno o varios " +
      "PDF y los propone para que los revises antes de registrar; una póliza de vida o de EPS se registra a todas las " +
      "personas de una vez, con un solo PDF; y «Lista de asegurados» arma quiénes están en un seguro, con lo que piden " +
      "el contador y la aseguradora y señalando a quien le falta un dato.",
    audiencia: "do",
  },
  {
    id: "2026-10-17-la-firma-de-la-empresa-sale-sola-en-los-papeles",
    fecha: "2026-10-17",
    titulo: "La firma de la empresa sale sola en los papeles, la abra quien la abra",
    queMejoro:
      "Los contratos, las hojas de Documentación (declaración de ruta, política de movilidad y cargo del bono), " +
      "el certificado de trabajo y la constancia de cese de Liquidaciones, y la Política salarial llevan ahora la " +
      "firma guardada de quien firma por CAYLA, sin que esa persona tenga que abrirlos. Antes, si el papel lo abría " +
      "otra cuenta, la línea de firma salía en blanco.\n\n" +
      "Si quien firma por CAYLA todavía no guardó su firma en «Mi firma», el papel sale con la línea en blanco para " +
      "firmar a mano, y la pantalla lo avisa antes de imprimir.",
    audiencia: "panel",
  },
  {
    id: "2026-10-17-tu-boleta-firmada-se-descarga-con-tu-firma",
    fecha: "2026-10-17",
    titulo: "Tu boleta firmada se ve y se descarga con tu firma",
    queMejoro:
      "En «Boletas», una boleta que ya firmaste se abre como una sola hoja: tus datos, la fecha de pago, la boleta " +
      "y, debajo, tu firma con la fecha y la hora. «Descargar PDF» la guarda así, en un solo archivo: si tu " +
      "teléfono o computadora te pregunta, elige «Guardar como PDF».\n\n" +
      "Antes de firmarla, la boleta se sigue viendo y guardando tal como la entregó el contador.",
    audiencia: "todos",
  },
  {
    id: "2026-10-17-la-boleta-firmada-se-descarga-con-su-firma",
    fecha: "2026-10-17",
    titulo: "«Ver boleta firmada» ahora es una sola hoja que se descarga en PDF",
    queMejoro:
      "En Planilla → Boletas, «Ver boleta firmada» muestra la constancia de recepción: nombre y documento de la " +
      "persona, sede, periodo, fecha de pago, fecha y hora de la firma, la boleta y, debajo, la firma. «Descargar " +
      "PDF» la guarda en un solo archivo, lista para el contador o para el archivo.\n\n" +
      "Además, la foto de una boleta ya no se ve cortada: entra entera en la pantalla y se amplía con un toque. Y " +
      "una boleta firmada ya no tiene «Ver» a secas: se mira siempre con su firma.",
    audiencia: "do",
  },
  {
    id: "2026-10-17-educacion-meses-anteriores-y-siguientes",
    fecha: "2026-10-17",
    titulo: "En Educación ahora se avanza y se retrocede por los meses",
    queMejoro:
      "La cuadrícula de constancias tiene «← Meses anteriores» y «Meses siguientes →», de seis en seis: puedes " +
      "ir al pasado y volver sin recargar la pantalla, y llegar a los meses que cubre un pago adelantado más allá " +
      "de lo que se ve al abrir.\n\n" +
      "La pantalla trae solo los meses que estás mirando y pide los demás cuando te mueves, así abre más rápido " +
      "aunque haya mucha gente. Mientras un mes llega, sus casillas esperan; si no se pudo traer, se ven con «?» " +
      "y arriba aparece «Reintentar».",
    audiencia: "do",
  },
  {
    id: "2026-10-17-la-politica-de-movilidad-se-firma-desde-el-sistema",
    fecha: "2026-10-17",
    titulo: "La política de movilidad ya se firma desde Documentación, sin escanear",
    queMejoro:
      "Al abrir «Firmar la política» en Documentación, la política se puede firmar con la firma que el sistema ya " +
      "tiene guardada de quien firma por CAYLA: la misma que sale en los contratos. No hay que imprimirla, firmarla " +
      "a mano ni escanearla. Se guarda tal como sale impresa ese día, con la firma y la fecha, y «Ver documento» la " +
      "muestra igual aunque después cambien las tarifas.\n\n" +
      "Subir el papel firmado a mano sigue siendo posible, en la misma pantalla. Vale la más reciente de las dos.",
    audiencia: "do",
  },
  {
    id: "2026-10-17-tu-boleta-de-pago-se-firma-desde-dynamic",
    fecha: "2026-10-17",
    titulo: "Tu boleta de pago ahora se firma desde Dynamic",
    queMejoro:
      "Cuando Desarrollo Organizacional publica tu boleta, la abres en «Boletas» y la firmas ahí mismo con la firma " +
      "que ya tienes guardada en tu perfil. Si todavía no tienes una, la creas en ese momento, una sola vez. " +
      "Ya no hace falta firmar un papel.\n\n" +
      "«Firmar» se enciende cuando abres la boleta, y te pide una segunda confirmación antes de quedar firmada. " +
      "Tu firma queda copiada en esa boleta con la fecha y la hora: si más adelante cambias tu firma, las boletas " +
      "que ya firmaste no cambian. Si no puedes firmar desde el sistema, avisa a Desarrollo Organizacional.",
    audiencia: "todos",
  },
  {
    id: "2026-10-17-do-anula-una-boleta-y-la-restablece-en-48-horas",
    fecha: "2026-10-17",
    titulo: "Anular una boleta de pago ahora se puede deshacer durante 48 horas",
    queMejoro:
      "Al anular una boleta ya publicada, la pantalla te muestra a quién y qué estás anulando: el nombre, la sede, " +
      "el periodo, las fechas, la boleta y su constancia de firma. Eliges un motivo de la lista (o escribes otro, de " +
      "al menos 5 letras) y marcas que es la persona correcta.\n\n" +
      "Si te equivocaste, «Restablecer» la devuelve exactamente como estaba, con su firma, durante 48 horas. Pasado " +
      "ese plazo hay que subir una boleta nueva. En «Ver boleta firmada» ves la boleta con la firma de la persona, " +
      "quién y cuándo firmó. La persona ve «En revisión» mientras tanto.",
    audiencia: "do",
  },
  {
    id: "2026-10-17-educacion-pagar-varios-meses-de-una-vez",
    fecha: "2026-10-17",
    titulo: "Si pagaste varios meses de tus estudios de una vez, súbelo una sola vez",
    queMejoro:
      "Al subir tu constancia en Educación ahora puedes elegir «Varios meses de una vez»: pones desde qué mes " +
      "hasta qué mes pagaste y el total (o lo de cada mes), y el sistema reparte los meses. Si un mes no es así, " +
      "lo corriges y escribes por qué. Desarrollo Organizacional la revisa una sola vez y no tendrás que enviar " +
      "constancia de esos meses.\n\n" +
      "También tienes «Tu historial», con todo lo que enviaste y lo que se aprobó o se rechazó, y por qué.",
    audiencia: "todos",
  },
  {
    id: "2026-10-17-educacion-en-pestanas-con-iconos-por-mes",
    fecha: "2026-10-17",
    titulo: "Educación se ordena en pestañas y cada mes se lee con un ícono",
    queMejoro:
      "Educación tiene cuatro pestañas: Constancias, Aprobadas del ciclo, Historial y Cómo funciona. En la " +
      "cuadrícula cada mes es un ícono —aprobada, por revisar, rechazada o falta— con una raya que dice si ese " +
      "mes se pagó el apoyo; al pasar el mouse sale el detalle con la miniatura del comprobante, y el mes en curso " +
      "va sombreado.\n\n" +
      "Se abre en «Solicitaron» (quienes pidieron apoyo); «Todos» suma a quienes no pidieron. Un pago de varios " +
      "meses se ve como una franja y se aprueba una sola vez. El Historial junta todo lo que pasó, por sede, " +
      "persona y fechas, con CSV.",
    audiencia: "do",
  },
  {
    id: "2026-10-17-educacion-aprobadas-del-ciclo-y-rechazar-una-aprobada",
    fecha: "2026-10-17",
    titulo: "En Educación se puede corregir una constancia aprobada por error",
    queMejoro:
      "Antes, una constancia aprobada no se podía corregir. Ahora Educación tiene la sección «Aprobadas en el ciclo de " +
      "pago»: elige un ciclo (del 29 al 28), mira a quién se aprobó y quién lo hizo, con la constancia a la vista, y " +
      "usa «Rechazar…» con el motivo de siempre o «Otro motivo» (mínimo 3 letras, sin máximo). La integrante lo lee " +
      "en su Bandeja y envía otra.\n\n" +
      "El rechazo queda en el historial del estudio, con quién la aprobó, quién la rechazó después y por qué. Antes de " +
      "confirmar, la pantalla avisa si era la única constancia aprobada de ese estudio —entonces el apoyo deja de " +
      "pagarse hasta que se apruebe otra— y no deja rechazarla si el periodo ya se pagó con ella.",
    audiencia: "do",
  },
  {
    id: "2026-10-16-boletas-en-el-menu",
    fecha: "2026-10-16",
    titulo: "Las boletas oficiales ya tienen su propio lugar en el menú",
    queMejoro:
      "En el menú de la izquierda, dentro de «Pago», hay un renglón nuevo: «Boletas», justo debajo de Planilla. " +
      "Lleva directo a la pantalla donde se suben, se revisan y se publican las boletas que entrega el contador, y " +
      "abre en el último periodo pagado. También la encuentras escribiendo «boletas» en el buscador (⌘K).\n\n" +
      "El botón «Boletas del periodo» dentro de Planilla sigue donde estaba y lleva al mismo sitio, ya con el " +
      "periodo que tengas elegido.",
    audiencia: "do",
  },
  {
    id: "2026-10-16-el-bono-de-cumpleanos-en-practicas-va-en-la-boleta",
    fecha: "2026-10-16",
    titulo: "Si estás en prácticas, tu bono de cumpleaños va en tu boleta",
    queMejoro:
      "Tu bono de cumpleaños ahora entra a tu boleta del periodo y se paga al cierre, igual que al resto del " +
      "equipo. Es una corrección: una novedad anterior decía que a quien está en prácticas se lo transfería " +
      "Desarrollo Organizacional y que no iba en una boleta, y ya no es así.\n\n" +
      "Si ya habías pedido tu bono, no tienes que hacer nada.",
    audiencia: "todos",
  },
  {
    id: "2026-10-16-educacion-constancias-por-mes-y-por-sede",
    fecha: "2026-10-16",
    titulo: "En Educación ya se ven las constancias de cada mes, por sede, sin descargar nada",
    queMejoro:
      "La lista de Educación ahora es una cuadrícula: una fila por persona e institución, una columna por mes y, en " +
      "cada casilla, la miniatura de la constancia recibida. Un toque la abre grande —foto o PDF con todas sus hojas— " +
      "con sus datos al lado y los botones Aprobar y Rechazar, sin otra pestaña ni descargar nada. También se puede " +
      "usar desde el celular.\n\n" +
      "La sede va arriba, con el número de estudios de cada una, y las cinco tarjetas de arriba cuentan solo lo que " +
      "estás viendo: si eliges una sede o un mes, las tarjetas y la lista dicen lo mismo. Con las flechas ← → pasas de " +
      "una constancia a otra y con Esc cierras el visor. Con «Todas», cada sede tiene su " +
      "bloque con su resumen. Un guion en un mes es un mes sin constancia, no una falta: lo vencido lo sigue diciendo la " +
      "etiqueta de estado. Si una persona registró el mismo estudio dos veces, sale en una sola línea con sus meses " +
      "seguidos.\n\n" +
      "«Más filtros» suma quién estudia, el tipo de constancia, quién la revisó y un rango de fechas, y lo que eliges " +
      "queda en la dirección: puedes guardarla o pasarla para ver lo mismo. «Descargar» baja el cuadro de lo que ves " +
      "(CSV) y, si eliges un mes, un ZIP con las constancias de esa sede y ese mes.",
    audiencia: "do",
  },
  {
    id: "2026-10-16-educacion-por-grupos-y-cuadro-de-constancias",
    fecha: "2026-10-16",
    titulo: "Educación se puede ver por grupos, con quién no ha pedido nada y un cuadro de constancias",
    queMejoro:
      "En Educación hay pestañas debajo de las tarjetas: Al día, Por revisar, Por completar, Vencidas o rechazadas y " +
      "Sin solicitar. Se agrupa por el estado de la constancia, no por si el apoyo se paga, y «Sin solicitar» lista a " +
      "las personas activas que no tienen ningún apoyo ni una solicitud por revisar, con un botón para registrarles " +
      "uno.\n\n" +
      "Arriba hay dos paneles que se abren: «Cómo funciona», con la regla, el techo por rango y los plazos de la " +
      "constancia, y «Dónde están las constancias», que explica dónde se guardan, qué queda registrado y permite " +
      "descargar un cuadro (CSV) con una fila por constancia y archivo, para una auditoría. La tarjeta «Rechazadas» " +
      "ahora se llama «Constancias rechazadas» y dice «esperando a la integrante» en vez de «atender», porque a Desarrollo " +
      "Organizacional no le toca nada hasta que llegue la corregida; el historial aclara que cuenta solicitudes, no constancias.",
    audiencia: "do",
  },
  {
    id: "2026-10-16-adjuntar-comprobante-a-solicitud-de-apoyo-educativo",
    fecha: "2026-10-16",
    titulo: "Ya puedes adjuntar el comprobante a tu solicitud de apoyo educativo después de enviarla",
    queMejoro:
      "Si enviaste tu solicitud de apoyo educativo sin el comprobante, ya no tienes que retirarla y pedirla de nuevo: " +
      "en Lo mío, Educación, tu solicitud pendiente tiene un botón «Adjuntar comprobante». Desarrollo Organizacional " +
      "lo ve al revisarla, y sin él no puede aprobar.\n\n" +
      "Si te equivocaste de archivo, el mismo botón dice «Cambiar comprobante» y lo reemplaza mientras la solicitud " +
      "siga pendiente. Una vez revisada o retirada, el comprobante ya no se cambia.",
    audiencia: "todos",
  },
  {
    id: "2026-10-13-asistencia-diseno-unificado",
    fecha: "2026-10-13",
    titulo: "Asistencia de hoy se ve más ordenada: números, avisos y sedes con una sola forma",
    queMejoro:
      "Los cuatro números de arriba —trabajando ahora, tardanzas, sin marcar y sedes bajo la meta— ahora son " +
      "casillas, y el estado de cada una lo dice un punto de color junto a su nombre, no el color del número. Lo que " +
      "cuenta cada casilla no cambió: solo la forma de leerla. Si una casilla está en cero, ya no se puede abrir, " +
      "porque no tiene detalle que mostrar.\n\n" +
      "Lo mismo pasa dentro de cada sede: los recuadros «Trabajando ahora» y «En pausa» ya no se pintan de verde y " +
      "de ámbar, llevan un punto; los avisos tienen un tamaño para los de una línea y otro para los que explican; y " +
      "si un filtro no encuentra a nadie, aparece un botón para quitar los filtros. En el celular los cuatro " +
      "números van en dos filas de dos y ocupan algo más de pantalla que antes. Las tablas del panel perdieron las " +
      "franjas alternas: la fila se resalta al pasar el cursor.",
    audiencia: "panel",
  },
  {
    id: "2026-10-13-agregar-marcaje-propone-lo-que-falta",
    fecha: "2026-10-13",
    titulo: "En Correcciones, «Agregar un marcaje faltante» ya propone lo que falta",
    queMejoro:
      "Al abrir el día de alguien, el formulario ya no arranca siempre en «Entrada · 08:00». Propone el marcaje que " +
      "le falta a ese día —por ejemplo «Salida final» si ya tiene su entrada— y la hora que le tocaba según su " +
      "horario. Mientras no la cambies, la etiqueta dice «Hora · según su horario».\n\n" +
      "Revisa la hora antes de agregar: es la de su horario, no necesariamente la real. Si es hoy y todavía no llega " +
      "su hora de salida, no se propone la salida, porque puede que siga trabajando. El tipo y la hora se cambian " +
      "con un clic, como siempre.",
    audiencia: "panel",
  },
  {
    id: "2026-10-13-cumpleanos-en-info",
    fecha: "2026-10-13",
    titulo: "En tu mes de cumpleaños, Info te saluda y te deja firmar tu bono ahí mismo",
    queMejoro:
      "Desde el primer día del mes de tu cumpleaños, Info abre con un saludo del equipo —dieciséis mensajes " +
      "distintos que van cambiando— y, si te corresponde el bono de cumpleaños, con el botón para firmar tu " +
      "constancia sin buscarla en ningún menú. Antes la tarjeta del bono quedaba abajo del Resumen, y a quien " +
      "el sistema no le ofrecía el bono no le decía nada en su mes.\n\n" +
      "Y el bono ya es también para quien está en prácticas: hasta hoy el sistema se lo negaba aunque " +
      "Desarrollo Organizacional lo viera como pendiente. Quedan fuera el periodo de prueba y los contratos " +
      "de menos de una semana. A quien está en prácticas se lo transfiere Desarrollo Organizacional: no va en " +
      "una boleta.",
    audiencia: "todos",
  },
  {
    id: "2026-10-13-planilla-muestra-movilidad-y-educacion-en-su-columna",
    fecha: "2026-10-13",
    titulo: "En Planilla, la movilidad y la educación ya tienen su propia columna",
    queMejoro:
      "En la tabla de cada grupo —también la de Practicantes— ahora hay una columna «Movilidad» y otra «Educación», " +
      "con su suma al pie. Antes esos dos conceptos estaban dentro del total y solo se veían al abrir a la persona, " +
      "en «Cómo se arma su total».\n\n" +
      "Si alguien tiene la asignación por educación registrada pero le falta cargar el comprobante, la celda lo dice " +
      "(«sin comprobante») en vez de quedar en blanco. Pasa el cursor sobre un monto de movilidad para ver la tarifa por día.",
    audiencia: "do",
  },
  {
    id: "2026-10-13-ver-el-cargo-de-cumpleanos-firmado-desde-el-sistema",
    fecha: "2026-10-13",
    titulo: "En Documentación ya se puede abrir el cargo de cumpleaños firmado desde el sistema",
    queMejoro:
      "En «Cargos de cumpleaños», quien firmó su constancia desde «Lo mío» ahora tiene el botón «Ver». Antes su fila " +
      "decía «Firmado» y no había dónde abrir lo firmado: «Ver» solo existía para un papel escaneado.\n\n" +
      "Se abre la constancia con su firma y la fecha en que se firmó, y se puede imprimir o guardar como PDF. " +
      "«Subir otro» sigue en el menú ⋯ de la fila.",
    audiencia: "do",
  },
  {
    id: "2026-10-06-asistencia-de-hoy-se-ve-completa-en-el-telefono",
    fecha: "2026-10-06",
    titulo: "«Asistencia de hoy» ya se ve completa en el teléfono",
    queMejoro:
      "En el teléfono, lo primero que ves ahora es lo que importa: si hay algo urgente y los cuatro números del día " +
      "(trabajando, tardanzas, sin marcar y sedes bajo la meta), todo en la primera pantalla. Antes había que bajar " +
      "más de una pantalla de filtros y botones para llegar al primer dato.\n\n" +
      "El buscador queda arriba, y Sede, Estado y «Solo alertas» están en el botón «Filtros», que te dice cuántos tienes " +
      "activos. «Personalizar» y «Ver en Google Sheets» pasaron al menú ⋯. Cada sede muestra su estado completo con una " +
      "franja de color. Toca una cifra para ver quién es y qué cuenta exactamente. En la computadora todo sigue igual.",
    audiencia: "panel",
  },
  {
    id: "2026-10-06-el-terminal-avisa-cuando-pierde-su-vinculo",
    fecha: "2026-10-06",
    titulo: "El terminal avisa cuando la Mac de la sede pierde su vínculo",
    queMejoro:
      "Si la Mac de una sede se queda sin su vínculo con el sistema, ahora aparece una franja roja fija: «Esta Mac " +
      "perdió su vínculo: las marcas se guardan pero NO se envían». Antes nadie se enteraba, y las marcas terminaban " +
      "apartadas en Correcciones después de seis intentos.\n\n" +
      "Mientras esté así, las marcas se quedan guardadas en la Mac y salen solas al volver a vincularla; ya no se " +
      "apartan. Si ves la franja, avisa a tu líder de equipo: quien tiene las credenciales del terminal usa " +
      "«Volver a vincular» en la misma franja.",
    audiencia: "panel",
  },
  {
    id: "2026-10-06-lo-mio-tiene-una-seccion-disciplina",
    fecha: "2026-10-06",
    titulo: "«Lo mío» tiene una sección nueva: Disciplina",
    queMejoro:
      "En Seguimiento hay una sección nueva, «Disciplina», justo antes de «Historial». Ahí ves tus documentos, " +
      "de a 10 por página, y cómo vas este mes. Los memos que antes estaban en «Historial» ahora están en «Disciplina».\n\n" +
      "Si te entregaron un documento en papel, ahí puedes abrirlo y dejar constancia de que lo leíste. Leerlo no es " +
      "aceptarlo. Si no tienes nada pendiente, la sección te lo dice con un mensaje.\n\n" +
      "En el menú, un número junto a «Disciplina» te avisa cuando hay algo por leer o por recibir.",
    audiencia: "todos",
  },
  {
    id: "2026-10-06-registrar-una-falta-desde-disciplina",
    fecha: "2026-10-06",
    titulo: "Desde Disciplina se puede registrar una falta de conducta",
    queMejoro:
      "En Disciplina hay un botón nuevo, «Registrar una falta», y el mismo botón en la ficha de cada persona. Se elige " +
      "la falta por su nombre corto, con el texto del Reglamento a la vista; se cuenta qué pasó, cuándo y cuándo se " +
      "supo; y queda un borrador que sigue el trámite de siempre: comunicar, firmar y entregar.\n\n" +
      "La líder de equipo la registra para integrantes de su sede; a otra líder la registra Desarrollo Organizacional. " +
      "Desarrollo Organizacional recibe un aviso en su Bandeja, puede tomar el caso y devolverlo con un motivo que lee " +
      "la líder, y ve si la persona ya leyó lo que se le entregó en papel.",
    audiencia: "panel",
  },
  {
    id: "2026-10-06-lo-mio-volver-retrocede",
    fecha: "2026-10-06",
    titulo: "En «Lo mío», «← Volver» y «Cancelar» te devuelven a donde estabas",
    queMejoro:
      "Los botones «← Volver a Info», «← Tus reportes» y «Cancelar» ahora hacen lo mismo que «atrás»: te " +
      "devuelven a donde estabas, en vez de abrir una página más. Si desde Mis días abriste tu boleta y tocas " +
      "«← Volver a Info», regresas a Mis días, no al Resumen; y si tocas «Cancelar» al escribir un reporte y " +
      "luego usas «atrás», ya no vuelves al formulario que acabas de cerrar.\n\n" +
      "Si abriste la pantalla directamente, sin pasar por «Lo mío», el botón te lleva a «Lo mío» como antes.",
    audiencia: "todos",
  },
  {
    id: "2026-10-06-el-alta-pide-el-documento",
    fecha: "2026-10-06",
    titulo: "Dar de alta a alguien ahora pide su documento",
    queMejoro:
      "En Equipo, «Agregar» pide el tipo de documento (DNI, carné de extranjería o pasaporte / PTP) y su número. " +
      "Si ese documento ya lo tiene alguien registrado, el sistema no deja crearla otra vez y dice quién es, con " +
      "«Ver en la lista»; si ya salió, se la reactiva desde su menú. Es lo que evita registrar dos veces a la misma " +
      "persona.\n\n" +
      "Las estaciones de retail se dan de alta marcando «Es una estación de retail»: no llevan documento. Y en Datos " +
      "personales, el documento se corrige eligiendo también su tipo.",
    audiencia: "panel",
  },
  {
    id: "2026-10-06-cargar-mi-documento-desde-lo-mio",
    fecha: "2026-10-06",
    titulo: "Si tu documento no está cargado, ahora lo cargas desde «Lo mío»",
    queMejoro:
      "En «Lo mío › Mis datos › Editar», si tu documento de identidad todavía no figura, puedes elegir el tipo y " +
      "escribir el número. Lo revisa Desarrollo Organizacional antes de guardarse, porque es el número que va en tu " +
      "contrato. Si ya está cargado, se ve como siempre y solo DO lo puede corregir.",
    audiencia: "todos",
  },
  {
    id: "2026-10-06-el-historial-se-pliega-y-se-pagina",
    fecha: "2026-10-06",
    titulo: "El historial de «Lo mío» se pliega, se lee mejor y ya no se corta en 20",
    queMejoro:
      "En «Lo mío › Historial», «Cambios a tu registro» ahora aparece cerrado y dice cuántos cambios hay. Tócalo " +
      "para abrirlo: se ven de 10 en 10, con «Anterior» y «Siguiente». Antes solo salían los 20 más recientes y " +
      "el resto no se podía ver.\n\n" +
      "Un cambio de horario ya no sale como un montón de llaves y comillas: dice, por ejemplo, de lunes a viernes " +
      "de 8:30 a 2:00 y pasa a otro horario, desde qué día y con qué motivo. Además, el contrato, la boleta, " +
      "Movilidad y «Contar algo» ya caben en la pantalla del celular, sin cortarse por el lado.",
    audiencia: "todos",
  },
  {
    id: "2026-10-06-lo-mio-atras-vuelve-a-la-seccion",
    fecha: "2026-10-06",
    titulo: "En «Lo mío», «atrás» te devuelve a la sección en la que estabas",
    queMejoro:
      "Si abres un reporte y usas «atrás» —el botón del navegador o el gesto del teléfono—, vuelves a la lista " +
      "de tus reportes, ya no al Resumen. Lo mismo entre secciones: si pasaste de Mis días a Boletas, «atrás» " +
      "te devuelve a Mis días.\n\n" +
      "Recargar la página te sigue llevando al Resumen, como hasta ahora.",
    audiencia: "todos",
  },
  {
    id: "2026-10-06-datos-personales-ordena-los-pendientes",
    fecha: "2026-10-06",
    titulo: "En Datos personales, los pendientes se pliegan y se recorren en orden",
    queMejoro:
      "La tarjeta de Pendientes ahora se pliega a una sola línea con los nombres: toca uno y se abre su ficha, lista " +
      "para completar. La lista entera, con lo que le falta a cada persona, aparece en el espacio de la ficha cuando " +
      "no tienes a nadie abierto.\n\n" +
      "Al abrir una ficha pendiente, arriba dice en cuál vas («2 de 4») y tiene «Siguiente →» para pasar a la próxima. " +
      "En la lista del equipo, «Por completar» muestra solo a quienes les falta algo. Y los filtros de sede ya no " +
      "muestran sedes donde no hay nadie.",
    audiencia: "panel",
  },
  {
    id: "2026-10-06-el-menu-de-lo-mio-se-ordena-por-temas",
    fecha: "2026-10-06",
    titulo: "El menú de «Lo mío» se ordena por temas y tiene buscador",
    queMejoro:
      "En «Lo mío», las secciones del menú ya no van en una sola lista: están agrupadas en Asistencia, Pago, " +
      "Documentos y Seguimiento. Puedes cerrar los grupos que no usas tocando su título, y el menú se acuerda en " +
      "ese dispositivo. En la computadora, ⌘K (Ctrl+K en Windows) abre un buscador: escribe «sueldo», " +
      "«vacaciones» o «memo» y te lleva a la sección.\n\n" +
      "En el teléfono, el botón «Menú» pasó al café de la paleta, el nombre de la sección queda al centro de la " +
      "barra y el cambio de tema está dentro del menú, junto a la ✕. Si la lista no entra en la pantalla, abajo " +
      "aparece «Más abajo» para que sepas que hay más secciones. «Tus datos» ahora se llama «Mis datos».",
    audiencia: "todos",
  },
  {
    id: "2026-10-06-el-apoyo-educativo-terminado-se-renueva",
    fecha: "2026-10-06",
    titulo: "Si tu apoyo educativo terminó y sigues estudiando, ahora lo renuevas desde tu portal",
    queMejoro:
      "En «Lo mío › Educación», cuando tu apoyo educativo ya terminó, aparece «Sigo estudiando: renovar mi apoyo», " +
      "con tu institución y tus datos ya llenos. Antes esa pantalla mostraba tu solicitud como aprobada y no " +
      "ofrecía ningún botón, así que no había cómo seguir subiendo tus constancias.\n\n" +
      "Si te rechazaron la constancia de un pago que hiciste mientras el apoyo estaba vigente, ahora puedes " +
      "corregirla aunque el apoyo ya haya terminado. Y al pedir el apoyo, la fecha de fin pregunta por el fin de tu " +
      "ciclo o curso, no por el de este mes: se pide una sola vez y después cada mes subes tu constancia.",
    audiencia: "todos",
  },
  {
    id: "2026-10-06-lo-mio-vuelve-a-abrir-en-resumen",
    fecha: "2026-10-06",
    titulo: "Al recargar «Lo mío», vuelves a tu Resumen",
    queMejoro:
      "Si llegabas a «Lo mío» desde un aviso de la Bandeja o desde «← Tus reportes» y luego recargabas la " +
      "página, se volvía a abrir esa misma sección —Reportes, Boletas o Turnos— en vez del Resumen. Ahora el " +
      "aviso te lleva a su sección una sola vez, y al recargar siempre empiezas por el Resumen, donde están tus " +
      "vacaciones, tu periodo de pago y las novedades.",
    audiencia: "todos",
  },
  {
    id: "2026-10-05-el-terminal-ilumina-en-vez-de-ocultar",
    fecha: "2026-10-05",
    titulo: "En el terminal, los estados se iluminan en vez de ocultar a los demás",
    queMejoro:
      "En la pantalla de marcar, los botones grandes de estados que había sobre las casillas pasaron a ser una " +
      "sola píldora fina bajo el selector de sede. Si tocas un estado, se iluminan las personas que están en él " +
      "y las demás se atenúan, pero ninguna desaparece: todas siguen viendo su nombre para marcar.\n\n" +
      "Los estados que nadie tiene ya no se dibujan, así que en una sede chica la píldora es muy corta. Las " +
      "casillas son todas iguales y el estado se ve en el ícono de color de la esquina de la foto; al pasar el " +
      "mouse por ese ícono o por la píldora aparece lo que significa. Tocar el ícono marca, igual que tocar " +
      "cualquier parte de la casilla.",
    audiencia: "todos",
  },
  {
    id: "2026-10-05-el-terminal-muestra-en-que-punto-esta-cada-integrante",
    fecha: "2026-10-05",
    titulo: "El terminal muestra en qué punto del día está cada integrante",
    queMejoro:
      "En la pantalla de marcar, cada casilla ahora dice si la persona está laborando, en refrigerio, en pausa " +
      "(por un trámite, una cita médica u otro motivo), con el turno terminado o sin haber entrado todavía. Se ve " +
      "en el ícono sobre su foto, en el color de la casilla y en la línea con la hora bajo su nombre.\n\n" +
      "Bajo el reloj hay una leyenda que cuenta cuántas personas hay en cada estado. Si tocas uno, la pantalla " +
      "muestra solo a esas personas; vuelve sola a los 20 segundos, o al tocar «Ver todos» o cualquier nombre. " +
      "Marcar funciona igual que siempre.\n\n" +
      "Quien salió y volvió sigue mostrando a qué hora entró, y aparte de cuándo a cuándo estuvo fuera. Si la " +
      "Mac no pudo confirmar el estado del día, las casillas se ven como antes, en vez de mostrar algo dudoso.",
    audiencia: "todos",
  },
  {
    id: "2026-10-04-constancias-con-nombre-completo",
    fecha: "2026-10-04",
    titulo: "Las constancias de Normas y de Política salarial traen el nombre completo del DNI",
    queMejoro:
      "En las hojas de «Constancia de entrega y difusión» —la de cada documento de Normas y la de la Política " +
      "salarial— ahora figura, bajo cada nombre de la lista, el nombre completo tal como consta en el DNI. La " +
      "lista sigue ordenada por apellido, como una nómina.\n\n" +
      "Si a alguien todavía no se le cargó su nombre completo en Datos personales, la pantalla avisa cuántas " +
      "personas faltan antes de imprimir. Si no se pudo leer ese dato, «Imprimir» queda apagado hasta recargar " +
      "la página.",
    audiencia: "do",
  },
  {
    id: "2026-10-04-equipo-avisa-si-ya-esta-registrada",
    fecha: "2026-10-04",
    titulo: "Al agregar a alguien, Equipo avisa si ya está registrada",
    queMejoro:
      "Antes de dar de alta a una persona, Equipo revisa si ya hay alguien con un nombre parecido —aunque esté " +
      "escrito más corto, sin tildes o con los apellidos cruzados— y lo muestra con su sede y su fecha de ingreso. " +
      "Si es la misma, se abre desde la lista; si es otra, se confirma con un clic. Incluye a quien ya salió: " +
      "esa persona se reactiva, no se registra de nuevo.\n\n" +
      "El formulario de alta también cambió: ya no pide Cargo ni Tipo de vínculo, porque nunca se guardaban al " +
      "agregar y la fila nueva salía «Sin cargo». Esos datos se completan después, con «Editar».",
    audiencia: "do",
  },
  {
    id: "2026-10-04-nombre-completo-en-los-papeles",
    fecha: "2026-10-04",
    titulo: "Tu boleta y tus papeles de salida llevan tu nombre completo, como en el DNI",
    queMejoro:
      "La boleta de pago, el certificado de trabajo y la constancia de cese ahora salen con tu nombre completo " +
      "tal como está en tu DNI, y ya no con el nombre corto con el que apareces en el terminal. En el terminal " +
      "sigues viéndote con el nombre corto, para encontrarte rápido.\n\n" +
      "Si el nombre de tu DNI todavía no está cargado en Datos personales, el papel sale con el nombre corto: " +
      "Desarrollo Organizacional lo ve en «Pendientes». En Equipo, los campos de nombre pasan a llamarse " +
      "«Nombre corto» y «Apellido corto», para que no se confundan con el nombre legal.",
    audiencia: "todos",
  },
  {
    id: "2026-10-02-horarios-sin-refrigerio",
    fecha: "2026-10-02",
    titulo: "En Horarios, un horario puede quedar sin refrigerio",
    queMejoro:
      "Quien entra solo en la tarde y ya llega almorzando no tenía cómo quedar bien: el refrigerio solo ofrecía " +
      "60 o 75 minutos y le restaba una hora que nunca toma. Ahora la lista trae «Ninguno» (en el horario por día " +
      "se ve como 0), y el total de la semana cuenta esas horas.\n\n" +
      "Cuando alguien entra pasadas las 13:00 y todavía tiene refrigerio puesto, el editor lo avisa y ofrece " +
      "«Poner sin refrigerio» con un clic. Es solo una sugerencia: no cambia nada hasta que la aceptas.",
    audiencia: "panel",
  },
  {
    id: "2026-10-01-dashboard-nombre-abre-el-dia",
    fecha: "2026-10-01",
    titulo: "En el Dashboard, el nombre de cada persona abre su día",
    queMejoro:
      "En «Sedes», al hacer clic en el nombre de alguien —en «Trabajando ahora», en «En pausa» o en el detalle " +
      "del equipo— se abre Correcciones con esa persona y el día de hoy ya elegidos: ves todas sus marcas, a qué " +
      "hora le tocaba entrar y lo que ya se corrigió.\n\n" +
      "Antes solo se podía llegar ahí desde una tardanza o un estado; para ver el día de quien estaba trabajando " +
      "sin novedad había que ir a Correcciones y buscarla en la lista.",
    audiencia: "panel",
  },
  {
    id: "2026-10-01-archivo-de-la-empresa",
    fecha: "2026-10-01",
    titulo: "Los papeles de la empresa ya tienen su lugar: Empresa → Archivo",
    queMejoro:
      "Hay un renglón nuevo al fondo del menú, «Empresa → Archivo», para los papeles que CAYLA presenta o recibe " +
      "de una autoridad: la inscripción de un banco de datos personales, la constancia de REMYPE, la licencia de " +
      "funcionamiento de cada sede. Se suben en PDF o en foto y se abren con un clic, para tenerlos a la mano el " +
      "día de una inspección.\n\n" +
      "Cada papel dice quién lo emite, de qué sede es, quién lo subió y cuándo. Si le pones fecha de vencimiento, " +
      "la pantalla avisa dos meses antes. Nada se borra: corregir un dato deja la versión anterior en el historial, " +
      "y retirar un papel pide escribir el motivo. Solo lo ve Desarrollo Organizacional.",
    audiencia: "do",
  },
  {
    id: "2026-10-01-nueva-version-de-la-politica-salarial",
    fecha: "2026-10-01",
    titulo: "Hay una versión nueva de la Política salarial para leer y confirmar",
    queMejoro:
      "Desarrollo Organizacional publica hoy una versión nueva de la Política salarial. Al abrir Dynamic verás el aviso «Te falta dejar una " +
      "constancia»: entra con «Leer y dejar constancia», lee el documento y, al final, escribe tu nombre y pulsa " +
      "«Dejar constancia». Se lee en un minuto.\n\n" +
      "Dejar constancia no significa estar de acuerdo con lo que dice: significa que la recibiste y la leíste. " +
      "Si algo no te queda claro, o tienes una discrepancia, puedes plantearla a Desarrollo Organizacional o a la " +
      "Gerencia y recibirás respuesta por escrito. Si cierras el aviso sin firmar, vuelve a salir hasta que dejes " +
      "tu constancia.",
    audiencia: "todos",
  },
  {
    id: "2026-09-30-correcciones-sin-quienes-ya-cesaron",
    fecha: "2026-09-30",
    titulo: "Correcciones ya no lista a quienes dejaron de trabajar",
    queMejoro:
      "La lista de colaboradores de Correcciones mostraba también a quienes ya cesaron, con un «(cesó)» al lado, " +
      "y había que pasar por encima de ellos para llegar a quien sí trabaja. Ahora la lista trae solo a quienes " +
      "siguen activos.\n\n" +
      "Si un día por revisar de alguien que cesó sigue pendiente, sigue apareciendo en los avisos de arriba de " +
      "la pantalla, y desde ahí se abre igual que antes.",
    audiencia: "panel",
  },
  {
    id: "2026-09-30-certificado-de-trabajo-con-recibi",
    fecha: "2026-09-30",
    titulo: "El certificado de trabajo ya trae su línea de «Recibí conforme»",
    queMejoro:
      "Hasta ahora, el certificado de trabajo que se imprime desde Liquidaciones salía solo con la firma de CAYLA: " +
      "no había dónde dejar constancia de que la persona lo recibió, ni de qué día. Como el sistema no archiva " +
      "el papel que se imprime, esa firma era la única forma de probar la entrega dentro de las 48 horas del cese.\n\n" +
      "Ahora, a la izquierda de la firma de CAYLA, hay una línea de «Recibí conforme» con el nombre y el DNI de la " +
      "persona, y un espacio para que escriba a mano la fecha en que lo recibe. Imprime dos copias y guarda en el " +
      "legajo la que firme quien cesó.",
    audiencia: "do",
  },
  {
    id: "2026-09-28-casos-en-el-dashboard",
    fecha: "2026-09-28",
    titulo: "El Dashboard ya cuenta cuántos Casos hay, de qué son y en qué sede",
    queMejoro:
      "Hasta ahora, para saber cuántos reportes había en Casos —y de qué se trataban— había que abrir la Bandeja " +
      "y contarlos a mano. En «Resumen del día», junto a «Pendientes de acción» y «Personal», hay un indicador " +
      "nuevo: «+ Casos». Al agregarlo, se ve cuántos casos hay en los últimos 6 meses, cuántos siguen abiertos, " +
      "cuántos tienen un plazo vencido, y cuántos se eligió reportar sobre cada tema y en cada sede.\n\n" +
      "Son solo números: nadie ve desde aquí quién escribió cada reporte, así que sigue siendo tan confidencial " +
      "como siempre. Se ve lo mismo que ya se puede ver en Casos, uno por uno, solo que sumado.",
    audiencia: "panel",
  },
  {
    id: "2026-09-28-declaracion-de-ruta-se-renueva",
    fecha: "2026-09-28",
    titulo: "Tu declaración de ruta ahora se renueva",
    queMejoro:
      "Si firmaste tu declaración de ruta desde Info en estas últimas semanas, lo hiciste con la versión corta, " +
      "que no preguntaba el costo del pasaje ni el uso de taxi. Ahora vas a ver un aviso para volver a firmarla " +
      "con los cinco puntos: se hace desde Info, en un minuto.\n\n" +
      "Además, desde ahora cada declaración se renueva una vez al año, en la fecha en que la firmaste. " +
      "Mientras no la renueves, tu movilidad se sigue pagando igual.",
    audiencia: "todos",
  },
  {
    id: "2026-09-28-declaracion-de-ruta-pasaje-y-taxi",
    fecha: "2026-09-28",
    titulo: "Tu declaración de ruta vuelve a preguntar el pasaje y el taxi",
    queMejoro:
      "La declaración de ruta que firmas desde Info tenía menos puntos que el papel de siempre: decía dónde vives " +
      "y cuántos medios de transporte usas, pero no cuánto cuesta cada pasaje ni si a veces tienes que tomar taxi. " +
      "Ahora tiene los cinco puntos del papel: escribes el costo de tu pasaje, el gasto diario se calcula " +
      "solo, y si según tu turno a veces usas taxi, anotas cuánto cuesta y cuántas veces por semana.\n\n" +
      "El taxi es opcional: si no lo usas, déjalo en blanco. Si ya firmaste tu declaración, no tienes que volver a " +
      "hacerlo: sigue vigente tal como la firmaste.",
    audiencia: "todos",
  },
  {
    id: "2026-09-28-estaciones-de-retail-dejan-de-aparecer",
    fecha: "2026-09-28",
    titulo: "Las estaciones de caja y almacén de Retail ya no aparecen como si fueran personas",
    queMejoro:
      "Las cuentas que Retail usa en cada tienda —«ESTACIÓN — Caja Lima», «ESTACIÓN — Almacén Trujillo» y " +
      "las demás— salían en Datos personales como fichas sin completar, en Equipo, en el terminal de marcaje " +
      "de su sede y en las listas de Contratos y Documentación. Ya no: Dynamic las reconoce como cuentas de " +
      "servicio y las deja fuera de todo.\n\n" +
      "Siguen funcionando igual en Retail. Si necesitas revisarlas, están al final de Equipo, en un bloque " +
      "plegado «Cuentas de servicio». Y si alguna vez una ficha se marca así por error, desde su ficha se " +
      "desmarca con el menú «•••».",
    audiencia: "panel",
  },
  {
    id: "2026-09-28-reportes-en-info",
    fecha: "2026-09-28",
    titulo: "Nuevo en Info: «Reportes», para contar algo o proponer una mejora",
    queMejoro:
      "En Info hay una sección nueva, «Reportes». Ahí puedes contar algo que pasó con el equipo, con la empresa o con una clienta, proponer una idea de mejora o hacerle una consulta a tu líder, y ver en qué va y qué te respondieron. " +
      "Lo lee solo quien lo gestiona, y antes de enviarlo la pantalla te dice quiénes lo van a leer.\n\n" +
      "Si es algo de tipo sexual, o si hay un riesgo para alguien ahora, márcalo arriba del formulario: va por un camino aparte y con plazos propios, y tu líder no lo ve. " +
      "La persona reportada nunca sabe quién reportó, y cada reporte tiene una fecha límite de respuesta escrita, que ves apenas lo envías.",
    audiencia: "todos",
  },
  {
    id: "2026-09-27-constancia-practicante-descanso-y-subvencion",
    fecha: "2026-09-27",
    titulo: "Tu constancia de subvención ya muestra tu descanso y tu subvención semestral",
    queMejoro:
      "Tu constancia de subvención ya mostraba lo que ganas por tus horas y tu movilidad, pero le faltaban " +
      "los otros dos beneficios que la Ley 28518 (art. 42) también te da: el descanso de 15 días al cumplir " +
      "12 meses continuos de convenio, y una media subvención adicional por cada 6 meses continuos.\n\n" +
      "Ahora, si ya tienes algo acumulado de cualquiera de los dos, lo ves en tu constancia, junto al aporte " +
      "de EsSalud. Sigue siendo algo que pides a Desarrollo Organizacional cuando corresponda — esto solo " +
      "hace que puedas verlo antes de pedirlo.",
    audiencia: "todos",
  },
  {
    id: "2026-09-27-boleta-feriados-especifica-fecha",
    fecha: "2026-09-27",
    titulo: "Tu boleta ahora dice qué feriado se pagó, no solo el monto",
    queMejoro:
      "La línea «Feriados» de tu boleta mostraba solo el monto, sin decir de qué feriado salía ni con qué horas se calculó. " +
      "Ahora, debajo del monto, aparece la fecha de cada feriado pagado con las horas trabajadas y las horas proporcionales que lo componen.\n\n" +
      "El total no cambia: es la misma cifra de siempre, ahora explicada para que puedas comprobarla sin preguntar.",
    audiencia: "todos",
  },
  {
    id: "2026-09-27-desempeno-no-acusa-a-quien-esta-trabajando",
    fecha: "2026-09-27",
    titulo: "Desempeño ya no marca «por revisar» a quien está en su turno",
    queMejoro:
      "Mirado a mediodía, Desempeño contaba como «marcaje sin cerrar» a todas las personas que estaban trabajando, y además les cargaba las horas de hoy como si ya las debieran. " +
      "Ahora el día de hoy se pinta con un contorno verde («hoy, en su jornada») y entra en las cuentas recién cuando se marca la salida.\n\n" +
      "Las horas se comparan solo con los días que tenían horario o turno cargado; lo trabajado antes de tener horario se dice aparte, en vez de inflar el total. " +
      "El recuadro «Turnos sin cargar» pasa a llamarse «Medidas sin turno», ya no incluye lo que ya se justificó y deja de ir en rojo: habla de lo que falta cargar en Turnos, no de las personas. " +
      "Y el recuadro «Personas» y la nota del pie cuentan con los mismos filtros de sede y área que la tabla.",
    audiencia: "panel",
  },
  {
    id: "2026-09-20-dashboard-feriado-sin-turnos-pregunta",
    fecha: "2026-09-20",
    titulo: "Un feriado sin turnos ya no sale en rojo: el Dashboard pregunta si la sede abre",
    queMejoro:
      "En un feriado en que nadie de la sede ha marcado y nadie armó turnos, el Dashboard decía en rojo «Sin marcajes» y «Cobertura insuficiente», y cada persona salía como «Sin marcar · le tocaba 08:00». Pero un feriado puede abrir o no, y el sistema no lo sabe: era una alarma falsa cuando la sede cerraba. " +
      "Ahora sale en ámbar «Feriado · ¿abre hoy?», y cada persona dice «Feriado · le tocaba 08:00», sin enlace para corregir.\n\n" +
      "Si la sede abre, arma sus turnos de ese día en Turnos: con un turno armado el aviso vuelve a ser el de siempre. Y apenas alguien marca la entrada, el Dashboard entiende que la sede abrió y mide su meta como cualquier otro día. " +
      "La Hoja de sede impresa también deja de imprimir «faltan 1» en rojo un feriado sin turnos: dice «Feriado» y que no se sabe si la sede abre.",
    audiencia: "panel",
  },
  {
    id: "2026-09-20-hoja-de-sede-periodo-cerrado-sin-hoy",
    fecha: "2026-09-20",
    titulo: "La Hoja de sede de un periodo cerrado ya no trae un «Hoy» que no le corresponde",
    queMejoro:
      "Al armar la hoja de un periodo que ya terminó —por ejemplo el del 29 al 28 que se archiva—, el recuadro «Hoy» decía «Nadie está trabajando en este momento» y pintaba en rojo la cobertura, con un «faltan» aunque nadie faltara. " +
      "Eran ceros inventados: la hoja solo trae los días del periodo elegido y hoy no estaba entre ellos, y ese rojo quedaba escrito en un papel que se firma y se archiva.\n\n" +
      "Ahora, si el periodo termina antes de hoy, la hoja no dibuja el recuadro «Hoy» y describe solo el periodo; en pantalla una línea lo explica. " +
      "Para ver quién está en piso ahora, deja «Hasta» en hoy o abre el Dashboard.",
    audiencia: "panel",
  },
  {
    id: "2026-09-20-dashboard-sede-sin-turnos-hoy",
    fecha: "2026-09-20",
    titulo: "Un día en que la sede no tiene turnos ya no se lee como una falla",
    queMejoro:
      "Un domingo, las sedes sin turnos aparecían como «Sin meta configurada» —como si faltara configurar algo— y Central salía en rojo con «Cobertura insuficiente» aunque a nadie le tocaba trabajar. " +
      "Ahora el Dashboard pinta en gris «Sin turnos» a la sede sin turnos y con meta 0, la deja al final de la lista y ya no muestra recuadros de ceros. «Sin meta configurada» pasa a «Sin meta hoy».\n\n" +
      "Si una sede tiene meta para hoy y sus horarios y turnos dicen que nadie trabaja, sale en ámbar como «Meta sin turnos», porque los dos datos se contradicen. " +
      "Si no abre ese día de la semana, pon en 0 su meta en Turnos (vale para todos los domingos, por ejemplo); si abre, arma sus turnos. " +
      "Ya no cuenta como «bajo la meta»: a nadie le tocaba venir.\n\n" +
      "Lo mismo vale en otras pantallas: Incidencias ya no avisa «Déficit de líderes» un día en que a nadie de la sede le tocaba trabajar, la Hoja de sede impresa ya no dice «faltan 1» en rojo por eso, y Turnos dice «Sin turnos» en vez de «sin operativas programadas» cuando la meta de ese día es 0. " +
      "Además, «Sedes bajo la meta» dice cuántas sedes se están midiendo hoy («de 2 que se miden hoy»).",
    audiencia: "panel",
  },
  {
    id: "2026-09-19-incidencias-dice-lo-que-no-pudo-mirar",
    fecha: "2026-09-19",
    titulo: "Incidencias avisa cuando no pudo mirar algo, en vez de decir «todo revisado»",
    queMejoro:
      "Antes, si a Incidencias le fallaba una lectura —por ejemplo la de las faltas—, la pantalla podía decir «Todo revisado» sin haber mirado eso. " +
      "Ahora dice qué no pudo comprobar y te pide reintentar antes de dar el periodo por revisado.\n\n" +
      "También cambió: «Marcar como revisadas» en lote ahora te muestra la lista de casos y pide confirmación; en el celular puedes elegir los casos uno por uno; " +
      "el «Déficit de líderes» de Central deja de aparecer cuando hay un administrador a cargo; la sede se lee «Taller · Lima» o «Tienda · Lima», no solo «LIM»; " +
      "y las horas del rastro de un caso salen en hora de Lima.",
    audiencia: "panel",
  },
  {
    id: "2026-09-19-boletas-de-pago-en-tu-cuenta",
    fecha: "2026-09-19",
    titulo: "Ahora puedes ver y guardar tus boletas de pago en Dynamic",
    queMejoro:
      "Desarrollo Organizacional sube la boleta de pago que entrega el contador, y tú la ves y la guardas en «Boletas», dentro de Lo mío. " +
      "Cuando hay una nueva, te aparece el aviso en tu Bandeja y un número junto a «Boletas».\n\n" +
      "Al abrirla puedes pulsar «Confirmar que la recibí»: así queda anotado que la tienes. " +
      "Si algo de tu boleta no cuadra, avisa a Desarrollo Organizacional.",
    audiencia: "todos",
  },
  {
    id: "2026-09-19-correcciones-historial-y-celular",
    fecha: "2026-09-19",
    titulo: "Correcciones: el historial cuenta lo que pasó, y se usa desde el celular",
    queMejoro:
      "El historial de cada persona ahora muestra primero sus correcciones de marcajes, con nombres claros: un cambio de tipo de marca o la confirmación de una salida del auto-cierre ya no aparecen como «otro sistema». Los cambios de horario, contrato o educación siguen ahí, a un toque en «Todo».\n\n" +
      "Cuando una marca que el terminal no pudo registrar se resuelve, el historial dice cómo terminó: se registró con su hora original, o se declaró improcedente.\n\n" +
      "Si algo no se pudo consultar al abrir la pantalla, ahora se avisa con un botón para reintentar, en vez de mostrar listas vacías que se leen como «no hay nada pendiente». Y en el celular la lista de personas y el día abierto ya no se pelean el espacio: se ve una cosa a la vez.",
    audiencia: "panel",
  },
  {
    id: "2026-09-19-anuncios-cuenta-que-mejora",
    fecha: "2026-09-19",
    titulo: "Anuncios ahora también cuenta qué mejora en el sistema",
    queMejoro:
      "Cada vez que Dynamic cambia en algo que se nota al usarlo, lo explicamos en las novedades del sistema, en palabras simples: qué cambió y por qué te sirve.\n\n" +
      "Las encuentras siempre en Anuncios, aparte de los comunicados de Desarrollo Organizacional para que no se confundan. Lo que cambió en los últimos días ya está listado.",
    audiencia: "todos",
  },
  {
    id: "2026-09-18-lider-de-equipo",
    fecha: "2026-09-18",
    titulo: "«Líder de equipo» reemplaza a «encargada» en las pantallas",
    queMejoro:
      "Quien lidera el equipo de una sede tenía dos nombres según la pantalla: en unas decía «líder de equipo» y en otras «encargada». " +
      "Ahora todas dicen «líder de equipo» (o «líder», en los contadores cortos).\n\n" +
      "No cambia el trabajo ni los permisos de nadie, solo la palabra.",
    audiencia: "todos",
  },
  {
    id: "2026-09-18-dashboard-pausa-aparte",
    fecha: "2026-09-18",
    titulo: "El Dashboard separa a quien está en pausa de quien está trabajando",
    queMejoro:
      "Antes, quien salía a refrigerio o a hacer un trámite seguía contando como «trabajando ahora», y el Dashboard podía decir «14 trabajando» con nueve de ellas fuera del piso. " +
      "Ahora «trabajando» cuenta solo a quien está en el piso, y quienes están en pausa aparecen en su propio recuadro.\n\n" +
      "Cada persona en pausa muestra desde qué hora salió y cuánto lleva fuera, y quien lleva más tiempo va primero: así un refrigerio de 40 minutos ya no se ve igual que una salida que nadie cerró hace tres horas. " +
      "La Hoja de sede dice lo mismo, con la hora de salida.",
    audiencia: "panel",
  },
  {
    id: "2026-09-18-dashboard-sede-cerrada",
    fecha: "2026-09-18",
    titulo: "El Dashboard ya no pide meta a una sede que cerró",
    queMejoro:
      "Terminado el horario de una tienda, con todo su equipo ya retirado, el Dashboard seguía marcándola en rojo con «Faltan 8». " +
      "Ahora esa sede pasa a gris y dice «Fuera de horario». Si ya era hora de abrir y nadie llegó, sigue en rojo, como debe ser.\n\n" +
      "Y cuando una meta no se puede cumplir porque es mayor que el equipo de esa sede, la tarjeta lo dice y sugiere corregir la meta en Turnos, en vez de mostrar un faltante que nadie puede resolver.",
    audiencia: "panel",
  },
  {
    id: "2026-09-18-turnos-cobertura",
    fecha: "2026-09-18",
    titulo: "Turnos: la cobertura dice lo que realmente mide",
    queMejoro:
      "Un día con gente programada solo en áreas que no son operativas —una oficina, por ejemplo— decía «sin turnos», aunque los turnos sí estaban dibujados. " +
      "Ahora dice «sin operativas programadas», que es lo que la cobertura cuenta, y los nombres de cada fila ya no se cortan con puntos suspensivos.",
    audiencia: "panel",
  },
];

/**
 * Las novedades que le corresponden a este rol, la más reciente primero.
 * Con el mismo día, se respeta el orden en que están escritas en la lista.
 */
export function novedadesPara(
  rol: string | null | undefined,
  lista: readonly Novedad[] = NOVEDADES,
): Novedad[] {
  return lista
    .filter((n) => puedeVerNovedad(rol, n.audiencia))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

function diasDesde(fecha: string, hoy: string): number {
  const [a, m, d] = fecha.split("-").map(Number);
  const [ha, hm, hd] = hoy.split("-").map(Number);
  return Math.round((Date.UTC(ha, hm - 1, hd) - Date.UTC(a, m - 1, d)) / 86_400_000);
}

/** ¿Se muestra como «Nueva»? Los últimos `DIAS_COMO_NUEVA` días, sin contar el futuro. */
export function esNovedadNueva(n: Novedad, hoy: string = hoyLima()): boolean {
  const dias = diasDesde(n.fecha, hoy);
  return dias >= 0 && dias <= DIAS_COMO_NUEVA;
}

/**
 * ¿Le falta entender esta novedad a la persona? Es la ÚNICA respuesta a esa
 * pregunta: «Lo mío» y Anuncios la usan las dos, para que marcarla en una la
 * apague en la otra.
 *
 * `vistas === null` es «no sé qué entendió» (cargando, o no se pudo leer):
 * decide solo la fecha. Es el modo degradado de Anuncios; «Lo mío» ni llega a
 * preguntar en ese caso, porque calla.
 */
export function esNovedadPendiente(
  n: Novedad,
  vistas: ReadonlySet<string> | null,
  hoy: string = hoyLima(),
): boolean {
  return esNovedadNueva(n, hoy) && (vistas === null || !vistas.has(n.id));
}

/**
 * Las que a esta persona todavía le faltan: de su rol, de los últimos
 * `DIAS_COMO_NUEVA` días y sin marcar como entendidas. Más reciente primero.
 */
export function novedadesPendientes(
  rol: string | null | undefined,
  vistas: ReadonlySet<string>,
  hoy: string = hoyLima(),
  lista: readonly Novedad[] = NOVEDADES,
): Novedad[] {
  return novedadesPara(rol, lista).filter((n) => esNovedadPendiente(n, vistas, hoy));
}

/** Lo único que «Lo mío» muestra de una novedad. Ver «EL PRIMER PÁRRAFO TIENE QUE VALER SOLO». */
export function primerParrafo(n: Novedad): string {
  return n.queMejoro.split("\n\n")[0].trim();
}

/** ¿Tiene más que contar después del primer párrafo? Entonces «Lo mío» invita a leerla completa. */
export function tieneMasQueElPrimerParrafo(n: Novedad): boolean {
  return n.queMejoro.split("\n\n").filter((p) => p.trim() !== "").length > 1;
}

/**
 * `2026-09-18` → «18 set 2026». Se formatea en UTC sobre mediodía: con
 * `new Date("2026-09-18")` a secas el navegador de Lima la mostraría como el 17.
 */
export function fechaDeNovedad(fecha: string): string {
  return new Intl.DateTimeFormat("es-PE", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(new Date(`${fecha}T12:00:00Z`));
}
