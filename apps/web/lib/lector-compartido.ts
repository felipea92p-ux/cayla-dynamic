// Una lectura cara que varias piezas de la misma pestaña necesitan a la vez se hace UNA vez.
//
// QUÉ PROMETE
//   `pedir(frescaDesde)` devuelve una lectura que SALIÓ hacia la base en `frescaDesde` o después. Si ya hay una así
//   guardada, la entrega sin ir a la base; si hay una en vuelo que sirve, se suma a ella; si la que está en vuelo
//   salió antes de lo pedido, todas las que lleguen mientras tanto comparten UNA sola lectura que sale al terminar
//   esa. Nunca hay dos lecturas en vuelo: las lecturas se publican en el orden en que salieron, así que la última
//   publicada es siempre la más nueva.
//
// QUÉ ASUME
//   Que `leer` devuelve el estado de la base en algún instante entre que sale y que vuelve. Por eso la edad de una
//   lectura se cuenta desde que SALIÓ (`pedidaEn`): es lo único que se puede afirmar sin mirar la base. Quien acaba
//   de guardar algo pide con `frescaDesde = ahora` y recibe una lectura que salió después de su guardado.
//
// POR QUÉ EXISTE (2026-11-17)
//   El menú del panel, la pantalla Bandeja, el indicador del Dashboard y Equipo pedían cada uno las mismas ~28
//   consultas de la Bandeja. Medido en producción (pg_stat_statements, 12 al 17 de noviembre): esas consultas eran
//   el 72 % del tiempo de base de Dynamic, y la pantalla Bandeja esperaba de 0,9 a 4,5 s a la más lenta aunque el
//   menú acababa de leer lo mismo. Ver `lib/admin/bandeja-compartida.ts`.
//
// LEER SOLO UNA PARTE (2026-12-22)
//   `refrescar(partes)` vuelve a leer solo esas partes y las publica SOBRE la última lectura completa: lo demás se
//   queda como estaba. Es para cuando se sabe qué pudo cambiar —la base avisó «asistencia»— y releer las ~40
//   consultas para mover 10 no tiene sentido. Medido en producción (2026-12-22): cada marcación de asistencia rehacía
//   la Bandeja entera en cada pestaña abierta del panel.
//   Una lectura por partes NO rejuvenece la lectura: su `pedidaEn` sigue siendo el de la última completa, que es la
//   edad de su parte más vieja. Por eso `pedir(frescaDesde)` nunca se da por servido con una parcial: quien acaba de
//   guardar algo que ningún aviso trae recibe una lectura COMPLETA que salió después de su guardado.
//   Sigue habiendo una sola lectura en vuelo, completa o parcial. Las partes pedidas mientras tanto se juntan en la
//   lectura siguiente; si mientras tanto alguien pide una completa, la siguiente es completa y las cubre.
//
// SE ROMPE SI
//   Alguien comparte un lector entre dos personas (la segunda vería lo de la primera hasta la lectura siguiente).
//   El lector no sabe de quién es lo que guarda: la llave la pone quien lo crea.
//   O si `leerPartes` devuelve algo que no sea «lo anterior con esas partes releídas»: el lector publica lo que le
//   den, no sabe qué es una parte.
//
// Sin React, sin Supabase y sin reloj propio: se prueba en `tests/lector-compartido.test.ts`.

/** Lo leído y cuándo salió la lectura hacia la base. */
export interface Lectura<T> {
  valor: T;
  /**
   * El instante en que la lectura SALIÓ. Lo que trae es de ese instante o posterior. Tras un `refrescar`, es el de
   * la última lectura completa: las partes releídas son más nuevas, ninguna es más vieja.
   */
  pedidaEn: number;
}

export interface LectorCompartido<T, P = never> {
  /**
   * Una lectura COMPLETA que salió en `frescaDesde` o después. Sin argumento: «acabo de cambiar algo, quiero verlo».
   * Con `ahora - N`: «me sirve una de hasta N ms».
   */
  pedir(frescaDesde?: number): Promise<Lectura<T>>;
  /**
   * Vuelve a leer solo esas partes, con una lectura que sale de aquí en adelante, y las publica sobre la última
   * completa. Si todavía no hay ninguna completa —o el lector no sabe leer por partes—, lee todo.
   */
  refrescar(partes: Iterable<P>): Promise<Lectura<T>>;
  /** La última lectura publicada, o `null` si todavía no llegó ninguna. No va a la base. */
  ultima(): Lectura<T> | null;
  /** Avisa de cada lectura nueva. Devuelve cómo dejar de escuchar. */
  escuchar(alLlegar: (lectura: Lectura<T>) => void): () => void;
}

export function crearLectorCompartido<T, P = never>(
  leer: () => Promise<T>,
  ahora: () => number = () => Date.now(),
  /** Lo anterior con esas partes releídas. Sin ella, `refrescar` lee todo. */
  leerPartes?: (partes: ReadonlySet<P>, anterior: T) => Promise<T>,
): LectorCompartido<T, P> {
  let ultima: Lectura<T> | null = null;
  let enVuelo: { pedidaEn: number; completa: boolean; promesa: Promise<Lectura<T>> } | null = null;
  // La lectura que saldrá cuando termine la que está en vuelo. Es una sola para todos los que la esperan: completa
  // si alguno la pidió completa; si no, las partes de todos juntas.
  let siguiente: { pedido: { completa: boolean; partes: Set<P> }; promesa: Promise<Lectura<T>> } | null = null;
  const escuchas = new Set<(lectura: Lectura<T>) => void>();

  /** `pedidaEn` es la edad que tendrá lo publicado: el instante de salida si es completa, el de la base si es parcial. */
  function volar(completa: boolean, salioEn: number, pedidaEn: number, lectura: () => Promise<T>): Promise<Lectura<T>> {
    // `new Promise` y no `lectura().then`: si revienta antes de devolver su promesa, cae aquí igual.
    const promesa = new Promise<T>((listo) => listo(lectura())).then(
      (valor) => {
        const publicada: Lectura<T> = { valor, pedidaEn };
        ultima = publicada;
        enVuelo = null;
        // Copia: quien escucha puede dejar de escuchar dentro de su propio aviso.
        for (const avisar of [...escuchas]) avisar(publicada);
        return publicada;
      },
      (error: unknown) => {
        enVuelo = null;
        throw error;
      },
    );
    // Quien pide sin esperar la respuesta (`void pedir()`) no deja un rechazo sin atender. La promesa que se
    // entrega sigue rechazando para quien sí la espera.
    promesa.catch(() => {});
    enVuelo = { pedidaEn: salioEn, completa, promesa };
    return promesa;
  }

  function lanzar(): Promise<Lectura<T>> {
    const salioEn = ahora();
    return volar(true, salioEn, salioEn, leer);
  }

  function lanzarPartes(partes: ReadonlySet<P>): Promise<Lectura<T>> {
    // Sin una completa sobre la cual publicar no hay «lo demás se queda como estaba»: se lee todo.
    const base = ultima;
    if (base === null || leerPartes === undefined) return lanzar();
    if (partes.size === 0) return Promise.resolve(base);
    // Nunca hay dos en vuelo, así que cuando esta vuelva `ultima` seguirá siendo `base`.
    return volar(false, ahora(), base.pedidaEn, () => leerPartes(partes, base.valor));
  }

  /** Lo pedido mientras hay una lectura en vuelo sale en UNA lectura cuando esa termine. */
  function encolar(completa: boolean, partes: Iterable<P>): Promise<Lectura<T>> {
    // Ya hay una siguiente esperando (o a punto de salir, en el instante entre que vuelve una y sale la otra): se
    // suma a ella. Lanzar otra aquí dejaría dos en vuelo.
    if (siguiente !== null) {
      if (completa) siguiente.pedido.completa = true;
      for (const parte of partes) siguiente.pedido.partes.add(parte);
      return siguiente.promesa;
    }
    if (enVuelo === null) return completa ? lanzar() : lanzarPartes(new Set(partes));
    const pedido = { completa, partes: new Set(partes) };
    const promesa = enVuelo.promesa.then(() => {}, () => {}).then(() => {
      siguiente = null;
      return pedido.completa ? lanzar() : lanzarPartes(pedido.partes);
    });
    promesa.catch(() => {});
    siguiente = { pedido, promesa };
    return promesa;
  }

  function pedir(frescaDesde: number = ahora()): Promise<Lectura<T>> {
    if (ultima !== null && ultima.pedidaEn >= frescaDesde) return Promise.resolve(ultima);
    // Una parcial en vuelo no sirve a quien pide todo, por reciente que sea.
    if (enVuelo !== null && enVuelo.completa && enVuelo.pedidaEn >= frescaDesde) return enVuelo.promesa;
    return encolar(true, []);
  }

  function refrescar(partes: Iterable<P>): Promise<Lectura<T>> {
    return encolar(false, partes);
  }

  return {
    pedir,
    refrescar,
    ultima: () => ultima,
    escuchar(alLlegar) {
      escuchas.add(alLlegar);
      return () => {
        escuchas.delete(alLlegar);
      };
    },
  };
}
