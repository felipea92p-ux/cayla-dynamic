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
// LA EDAD ES POR PARTE (2026-12-22)
//   Una lectura grande está hecha de partes —en la Bandeja, una por consulta— y no todas envejecen igual: cuando la
//   base avisa «asistencia» pudieron cambiar los días por revisar, no las pólizas de seguro. Medido en producción ese
//   día: cada marcación rehacía la Bandeja entera, ~41 consultas, en cada pestaña abierta del panel.
//   Con `porPartes`, el lector anota cuándo salió la última lectura de CADA parte y lee solo lo que hace falta:
//     · `refrescar(partes)` vuelve a leer esas partes —con una lectura que sale de aquí en adelante— y deja las
//       demás como estaban.
//     · `pedir(frescaDesde)` vuelve a leer solo las partes más viejas que `frescaDesde`. Quien acaba de guardar
//       (`frescaDesde = ahora`) las relee todas, como siempre; quien se conforma con «hasta 5 min» no vuelve a pedir
//       lo que un aviso releyó hace uno.
//   `pedidaEn` de lo publicado es la edad de su parte MÁS VIEJA: lo que trae es de ese instante o posterior, y eso
//   sigue siendo cierto parte por parte. Sigue habiendo una sola lectura en vuelo; lo pedido mientras tanto sale
//   junto, en una lectura, cuando esa termina.
//
// SE ROMPE SI
//   Alguien comparte un lector entre dos personas (la segunda vería lo de la primera hasta la lectura siguiente).
//   El lector no sabe de quién es lo que guarda: la llave la pone quien lo crea.
//   O si `porPartes.leer` devuelve algo que no sea «lo anterior con esas partes releídas»: el lector publica lo que
//   le den y da esas partes por leídas; no sabe qué hay dentro.
//
// Sin React, sin Supabase y sin reloj propio: se prueba en `tests/lector-compartido.test.ts`.

/** Lo leído y cuándo salió la lectura hacia la base. */
export interface Lectura<T> {
  valor: T;
  /**
   * El instante en que la lectura SALIÓ. Lo que trae es de ese instante o posterior. En un lector por partes es el
   * de la parte que hace más que no se lee: las demás son más nuevas, ninguna es más vieja.
   */
  pedidaEn: number;
}

export interface LectorCompartido<T, P = never> {
  /**
   * Una lectura en la que todo salió en `frescaDesde` o después. Sin argumento: «acabo de cambiar algo, quiero
   * verlo». Con `ahora - N`: «me sirve una de hasta N ms». Un lector por partes vuelve a leer solo las que no lo
   * cumplen.
   */
  pedir(frescaDesde?: number): Promise<Lectura<T>>;
  /**
   * Vuelve a leer esas partes, con una lectura que sale de aquí en adelante, y deja las demás como estaban. Con
   * `frescaDesde`, además, todo lo que sea más viejo que eso. Si todavía no hay ninguna lectura —o el lector no
   * sabe leer por partes—, lee todo.
   */
  refrescar(partes: Iterable<P>, frescaDesde?: number): Promise<Lectura<T>>;
  /** La última lectura publicada, o `null` si todavía no llegó ninguna. No va a la base. */
  ultima(): Lectura<T> | null;
  /** Avisa de cada lectura nueva. Devuelve cómo dejar de escuchar. */
  escuchar(alLlegar: (lectura: Lectura<T>) => void): () => void;
}

/** Cómo leer una lectura por partes. */
export interface PorPartes<T, P> {
  /** Todas las partes de la lectura: lo que `leer` de arriba trae de una vez. */
  partes: readonly P[];
  /** Lo anterior con ESAS partes releídas. */
  leer: (partes: ReadonlySet<P>, anterior: T) => Promise<T>;
}

/** Lo que alguien pide: desde cuándo tiene que haber salido todo, y —si la pide más fresca— cada parte. */
interface Pedido<P> {
  desde: number;
  partes: Map<P, number>;
}

export function crearLectorCompartido<T, P = never>(
  leer: () => Promise<T>,
  ahora: () => number = () => Date.now(),
  porPartes?: PorPartes<T, P>,
): LectorCompartido<T, P> {
  let ultima: Lectura<T> | null = null;
  // Cuándo salió la última lectura de cada parte. Vacío hasta la primera lectura.
  const salioEn = new Map<P, number>();
  const todas = porPartes?.partes ?? [];
  const conocidas = new Set(todas);
  // `partes: null` es una lectura completa.
  let enVuelo: { salioEn: number; partes: ReadonlySet<P> | null; promesa: Promise<Lectura<T>> } | null = null;
  // La lectura que saldrá cuando termine la que está en vuelo. Es una sola para todos los que la esperan: lleva
  // lo más exigente de lo que pidió cada uno.
  let siguiente: { pedido: Pedido<P>; promesa: Promise<Lectura<T>> } | null = null;
  const escuchas = new Set<(lectura: Lectura<T>) => void>();

  const exigencia = (pedido: Pedido<P>, parte: P) => Math.max(pedido.desde, pedido.partes.get(parte) ?? -Infinity);
  /** Lo más fresco que pide, para un lector que solo sabe leer todo. */
  const exigenciaMayor = (pedido: Pedido<P>) => Math.max(pedido.desde, ...pedido.partes.values());

  /** Qué hay que leer para servir ese pedido con lo que ya se tiene: nada, todo, o solo unas partes. */
  function porLeer(pedido: Pedido<P>): "nada" | "todo" | ReadonlySet<P> {
    if (ultima === null) return "todo";
    if (porPartes === undefined) return ultima.pedidaEn >= exigenciaMayor(pedido) ? "nada" : "todo";
    // Una parte que el lector no conoce no se puede leer suelta: ante la duda, todo.
    for (const parte of pedido.partes.keys()) if (!conocidas.has(parte)) return "todo";
    const viejas = new Set<P>();
    for (const parte of todas) {
      if ((salioEn.get(parte) ?? -Infinity) < exigencia(pedido, parte)) viejas.add(parte);
    }
    return viejas.size === 0 ? "nada" : viejas.size === todas.length ? "todo" : viejas;
  }

  /** ¿La lectura que está en vuelo, cuando vuelva, dejará servido ese pedido? */
  function loCubreLaQueVuela(pedido: Pedido<P>): boolean {
    if (enVuelo === null) return false;
    const vuela = enVuelo;
    if (porPartes === undefined || ultima === null) return vuela.partes === null && vuela.salioEn >= exigenciaMayor(pedido);
    for (const parte of pedido.partes.keys()) if (!conocidas.has(parte)) return false;
    return todas.every((parte) => {
      const tendra = vuela.partes === null || vuela.partes.has(parte) ? vuela.salioEn : (salioEn.get(parte) ?? -Infinity);
      return tendra >= exigencia(pedido, parte);
    });
  }

  function lanzar(que: "todo" | ReadonlySet<P>): Promise<Lectura<T>> {
    const salio = ahora();
    const base = ultima;
    // Sin nada leído no hay «lo demás se queda como estaba»: se lee todo.
    const partes = que === "todo" || base === null || porPartes === undefined ? null : que;
    const lectura = partes === null || base === null || porPartes === undefined ? leer : () => porPartes.leer(partes, base.valor);
    // `new Promise` y no `lectura().then`: si revienta antes de devolver su promesa, cae aquí igual.
    const promesa = new Promise<T>((listo) => listo(lectura())).then(
      (valor) => {
        for (const parte of partes ?? todas) salioEn.set(parte, salio);
        // Nunca hay dos en vuelo, así que lo publicado es lo anterior con estas partes al día: su edad es la de
        // la parte más vieja.
        const publicada: Lectura<T> = {
          valor,
          pedidaEn: todas.length === 0 ? salio : Math.min(...todas.map((parte) => salioEn.get(parte) ?? salio)),
        };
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
    enVuelo = { salioEn: salio, partes, promesa };
    return promesa;
  }

  function solicitar(pedido: Pedido<P>): Promise<Lectura<T>> {
    const que = porLeer(pedido);
    if (que === "nada" && ultima !== null) return Promise.resolve(ultima);
    if (loCubreLaQueVuela(pedido) && enVuelo !== null) return enVuelo.promesa;
    // Ya hay una siguiente esperando (o a punto de salir, en el instante entre que vuelve una y sale la otra): se
    // suma a ella con lo suyo. Lanzar otra aquí dejaría dos en vuelo.
    if (siguiente !== null) {
      const enCola = siguiente.pedido;
      enCola.desde = Math.max(enCola.desde, pedido.desde);
      for (const [parte, desde] of pedido.partes) enCola.partes.set(parte, Math.max(desde, enCola.partes.get(parte) ?? -Infinity));
      return siguiente.promesa;
    }
    if (enVuelo === null) return lanzar(que === "nada" ? "todo" : que);
    // Lo pedido mientras hay una lectura en vuelo sale en UNA lectura cuando esa termine, y se decide ENTONCES qué
    // hace falta leer: la que vuelve pudo dejar al día una parte de lo pedido.
    const enCola: Pedido<P> = { desde: pedido.desde, partes: new Map(pedido.partes) };
    const promesa = enVuelo.promesa.then(() => {}, () => {}).then(() => {
      siguiente = null;
      const falta = porLeer(enCola);
      return falta === "nada" && ultima !== null ? ultima : lanzar(falta === "nada" ? "todo" : falta);
    });
    promesa.catch(() => {});
    siguiente = { pedido: enCola, promesa };
    return promesa;
  }

  return {
    pedir: (frescaDesde = ahora()) => solicitar({ desde: frescaDesde, partes: new Map() }),
    refrescar(partes, frescaDesde = -Infinity) {
      const desdeYa = ahora();
      return solicitar({ desde: frescaDesde, partes: new Map([...partes].map((parte) => [parte, desdeYa] as const)) });
    },
    ultima: () => ultima,
    escuchar(alLlegar) {
      escuchas.add(alLlegar);
      return () => {
        escuchas.delete(alLlegar);
      };
    },
  };
}
