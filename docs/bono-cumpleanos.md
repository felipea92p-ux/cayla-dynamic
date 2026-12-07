# Bono de cumpleaños: por qué no aparecía en diciembre, y el historial por periodo de pago

> Especificación escrita el 2026-12-07. Las decisiones de la sección 2 se tomaron
> ese día en la sesión, pregunta por pregunta. Lo que aquí dice «decidido» no se
> reabre sin volver a preguntar.

---

## 1. Qué pasó

**Ningún PR quitó el bono.** El último cambio de lógica es la 0521 (13-oct). Lo
que se fusionó después y toca esos archivos es solo forma: piezas del diseño
unificado (17-oct), carga de «Lo mío» en una ronda (24-oct), firma en modo oscuro
(5-nov), animaciones quietas (7-nov), firma de CAYLA del día (10-nov).

**La causa es una cadena de dos piezas viejas que nadie juntó:**

1. **0162 (5-ago).** El tablero de Documentación (`fn_documentos_tablero`) dejó de
   listar a quien **termina contrato este mes o antes**
   (`fecha_fin_contrato > fin_de_mes`). Se pensó para la declaración de ruta: no
   perseguirle el papel a quien se va. El bono vivía en la misma fila y heredó el
   filtro sin que nadie lo decidiera.
2. **0478 (16-sep).** `fn_mi_bono_cumpleanos` —lo que ve la integrante en Info—
   dejó de calcular por su cuenta y pasó a leer **su fila del tablero**. Si la fila
   no está, contesta `no_aplica`.

**Resultado, para quien cumple en el mes en que vence su contrato (o con un
contrato ya vencido en el sistema y no renovado):**

| Dónde | Qué ve |
|---|---|
| Info | «¡Feliz cumpleaños!» (el saludo solo mira el mes de nacimiento), **sin** botón de firmar |
| `/mio/cumpleanos` | Firmar falla: «Este año no te corresponde el bono de cumpleaños» |
| Documentación › Cargos de cumpleaños | No aparece: «0 cargos de cumpleaños» |
| Boleta | Nada: el bono solo entra a la boleta al firmar (0479) |

En tienda el plazo fijo es la norma (lo dice la propia 0162), y los contratos que
vencen el 31/12 caen todos en diciembre: por eso se notó ahora. Venía pasando
desde el 16-sep con quien tenía contrato al 30/09, 31/10 o 30/11 y cumplía ese mes.

**Reproducido** en una base desechable con las 599 migraciones de `main`, cinco
integrantes en planilla que cumplen el 7/12:

| Caso | Regla del bono (0520) | Info | ¿Puede firmar? | ¿DO la ve? |
|---|---|---|---|---|
| Contrato indefinido | le toca | `este_mes` | sí | sí |
| Contrato al 31/12 | le toca | `no_aplica` | **no** | **no** |
| Contrato a marzo | le toca | `este_mes` | sí | sí |
| Contrato vencido el 30/11 (activa) | le toca | `no_aplica` | **no** | **no** |
| Contrato de 7 días (7/12–13/12) | le toca | `no_aplica` | **no** | **no** |

El último caso enseña algo sobre la prueba 413: comprueba que con **seis** días
Info dice `no_aplica`, y pasa… por dos razones a la vez (la regla y el filtro). Con
**siete** días nunca comprobó lo que ve Info; si lo hubiera hecho, habría fallado.

Dos efectos más del mismo filtro: quien firma por CAYLA (`firmante_empresa`)
tampoco recibía el bono, y nadie lo había decidido.

---

## 2. Reglas decididas (2026-12-07)

| # | Pregunta | Decisión |
|---|---|---|
| 1 | Las de diciembre, bloqueadas hoy | Se arregla en la base antes del corte del 29/12 (regla 3; diciembre cierra el 31), y cuanto antes: cada día que pasa es uno menos para firmar |
| 2 | ¿Le toca a quien termina contrato en su mes? | **Sí**, como dice la 0520: fuera solo preselección y contratos de menos de 7 días. Confirmado otra vez el mismo día, con estas palabras: «Si su contrato acaba este mes pero su cumpleaños es este mes entonces le corresponde» (los bordes, debajo de esta tabla) |
| 3 | ¿Hasta cuándo se puede pedir? | **Desde el día 1 de su mes hasta 2 días antes del cierre de la planilla de su mes** (en diciembre de 2026, del 1 al 29: ese periodo cierra el 31, medido en producción). Precisado el mismo día, con estas palabras: «Tienen todo el tiempo desde el primer día del mes hasta 2 días antes de la fecha de término del pago/ciclo». Reemplaza a «solo en su mes, del día 1 al último». Cómo se calcula: debajo de esta tabla |
| 4 | ¿Firma o automático? | **Con firma**, y el sistema avisa |
| 5 | ¿Desde cuándo rige el plazo de la regla 3? | **Desde que se pegue el arreglo** |
| 6 | Vistas del historial | **Solo por periodo de pago** |
| 7 | «Le tocaba» en un mes pasado | **Congelado**, no recalculado |
| 8 | Detalle por persona | **Completo**, con la deuda |
| 9 | ¿A qué periodo pertenece cada mes? | **La planilla de su mes**: los cumpleaños de diciembre van en la planilla que cierra en diciembre (en 2026, el 31/12) |
| 10 | ¿Cuándo se congela? | **Al cerrar el mes** |
| 11 | Julio a noviembre de 2026 | **Se reconstruyen**, con la marca «reconstruido» |
| 12 | Quien el error bloqueó en sep–nov | **No se regulariza** |
| 13 | Avisos (además de Info y su Bandeja) | **Correo el día 1 de su mes** y **aviso a DO 7 días antes del corte** (en diciembre de 2026, el 22) |
| 14 | Quién ve el historial | Los mismos que Documentación (administración y DO) |
| 15 | Acciones | Imprimir/guardar PDF, filtrar por sede, ver la constancia firmada |
| 16 | Pestaña | **Una sola**: «Cargos de cumpleaños» abre en la planilla en curso y viaja a las anteriores |
| 17 | Quien firma por CAYLA | **Sí le toca** |
| 18 | Diciembre 2026 | Un correo único al pegar el arreglo, a quien cumple en diciembre y no firmó, **con la lista confirmada antes de enviar** |

**Los bordes de la regla 2.** La fecha de fin de contrato **no entra** en la
regla del bono. Lo que decide es si estuvo activa algún día de su mes de
cumpleaños. Así, el caso que hoy la deja sin bono deja de existir, en vez de
volverse una excepción más:

| Caso | ¿Le toca? | Por qué |
|---|---|---|
| Contrato hasta el 31/12, cumple el 20/12 | **Sí** | Está activa en su mes |
| Contrato hasta el 10/12, cumple el 20/12 | **Sí**, y firma del 1 al 10 | Se firma dentro del plazo (regla 3) mientras sigue activa; el correo del día 1 (regla 13) es lo que se lo avisa a tiempo. Si cesa sin firmar, el historial la muestra «No lo pidió» (el congelado incluye a quien cesó dentro del mes, ver 3.2) |
| En el sistema su contrato venció el 30/11, pero sigue trabajando | **Sí** | La fecha vieja no la saca. Si siguió trabajando pasado el plazo, su contrato ya es indeterminado por el art. 77 a) de la LPCL: el dato desactualizado es el sistema, no ella |
| Contrato hasta el 30/11, cesó ese día, cumple el 5/12 | **No** | No estuvo activa ningún día de su mes |
| Contrato de 7 días dentro de su mes | **Sí** | La 0520 pone el mínimo en 7 días |
| Cumple el 30/12 | **Sí**, pero firma hasta el 29 | El plazo cierra antes de su cumpleaños: cuenta el mes, no el día. Info se lo dice desde el día 1 |

**Por medir en la entrega 1:** qué pasa con quien firma y cesa antes del cierre
(firma el 5/12, cesa el 10/12). El bono entra como movimiento del periodo que
cierra el 31/12, y ninguna de las funciones de liquidación (0475, 0542, 0565,
0598) lee `movimientos_planilla`. Hay que comprobar, con un caso en la base
desechable, que la boleta final de quien cesó lo recoge una vez, ni cero ni dos.

**Cómo se calcula el corte de la regla 3.**

> **DECIDÍ:** el corte es `fecha_fin − 2` del periodo de `periodos_planilla` que
> **cierra en su mes**. La base ya garantiza que hay uno solo por mes de cierre
> (`fn_crear_periodo`, 0183). Se lee de la tabla, no se asume el 28: los
> periodos duran entre 20 y 46 días y DO los crea a mano. «Fecha de término del
> pago/ciclo» se lee como el **cierre del periodo**, no como el día en que se
> paga. Los «2 días» van en `fn_bono_cumpleanos_plazo` como constante con nombre y
> no en el catálogo de parámetros: cambiarlos mueve quién cobra S/ 180, eso es
> clase *plata*, y esa clase todavía no se puede editar (0552).
>
> **DESCARTÉ:** «hasta el 26» escrito fijo. Sirve mientras el cierre sea el 28,
> y ya no lo es: **el periodo de diciembre de 2026 cierra el 31** (29/11 – 31/12,
> medido en producción el 2026-12-07), así que su corte es el 29. Con un 26 fijo,
> Info les habría quitado tres días a las cuatro integrantes de diciembre.
>
> La política salarial dice el mismo plazo con las mismas palabras («hasta dos
> días antes del cierre de la planilla de ese mes») y **no escribe un día fijo**:
> remite a Lo mío, que muestra el día exacto. `tests/politica-salarial.test.ts`
> falla si vuelve a prometer un número. Si los 2 días cambian en la función,
> cambian en la política en el mismo PR.
>
> **SE ROMPE SI:** DO elimina el periodo de su mes y lo vuelve a crear con otro
> cierre (`fn_eliminar_periodo`) mientras el plazo está corriendo: la fecha que
> Info ya le mostró se mueve, y hoy nada avisa de eso.

Dos casos en los que no hay corte que leer, y los dos se resuelven hacia el lado
de la integrante, nunca dejándola sin plazo: si el periodo de su mes todavía no
existe, o si su cierre cae el 1 o el 2 del mes (el corte quedaría antes del día
1), el plazo llega hasta el último día del mes. Lo que se firme ahí entra a la
boleta del último periodo que ya empezó; si no hay ninguno, queda «pedido» y DO
lo transfiere (0478/0479: no se inventa una fecha de pago).

Con este corte **desaparece un caso especial**: antes, quien firmaba después del
cierre de su mes cobraba en la planilla siguiente. Ahora todo bono firmado entra a la
planilla de su mes, que es donde lo pone el historial (regla 9).

---

## 3. Diseño

### 3.1 Una sola función contesta «qué pasa con el bono de esta persona»

> **DECIDÍ:** una función nueva, `fn_bono_cumpleanos_de(p_persona uuid, p_anio int)`,
> que devuelve el estado del bono de una persona en un año, **sin pasar por el
> tablero de rutas**. La leen `fn_mi_bono_cumpleanos`, `fn_confirmar_mi_bono_cumpleanos`,
> las columnas `bono_*` de `fn_documentos_tablero` y el historial. El filtro de la
> 0162 se queda donde nació: en la ruta.
>
> **DESCARTÉ:** quitar el filtro de fin de contrato del `where` del tablero. La
> pestaña de rutas volvería a pedirle la declaración a quien se va este mes, que es
> lo que Felipe decidió evitar el 5-ago. Y seguiría habiendo dos documentos con
> reglas distintas dentro de una sola fila: el defecto de fondo.
>
> **SE ROMPE SI:** alguien vuelve a hacer que una pantalla del bono lea
> `fn_documentos_tablero` en vez de esta función. Lo vigila la prueba nueva (abajo).

Se planeó en dos commits —primero la función sin cambiar reglas, después las
reglas 2, 3 y 17 (Kent Beck: primero se cambia el terreno)— y se hizo en **una
sola migración, la 0630**. El motivo es cómo llega el SQL a producción: a mano,
pegada por pegada. Una 0630 «solo terreno» no le sirve a nadie en producción y
duplica las pegadas y los frenos md5 con la planilla de diciembre encima. Dentro
del archivo siguen separados: el plazo (A) y la función única (B) primero; las
puertas que la leen (C–F) después. El corte del plazo vive aparte, en
`fn_bono_cumpleanos_plazo`, porque no depende de la persona.

**Estados que devuelve**, los mismos que ya conoce la pantalla más uno:

| Estado | Cuándo |
|---|---|
| `este_mes` | Está entre el día 1 de su mes y el corte, le toca y no firmó: **puede firmar** |
| `no_pidio` | **Nuevo.** Pasó el corte y no firmó. Final: ya no puede (regla 3). Reemplaza a `vencido` |
| `pedido` · `en_boleta` · `entregado` | Igual que hoy (0478/0479) |
| `proximo` · `sin_fecha` · `no_aplica` | Igual que hoy |

`vencido` desaparece. Info deja de decir «Aún estás a tiempo» y dice «Tienes hasta
el 29 de diciembre» (el corte real de ese mes) mientras está dentro del plazo.

**Prueba nueva**, que tiene que fallar contra el código de hoy: los cinco casos de
la tabla de la sección 1, más quien firma por CAYLA, más «ingresó el 10 y cumple el
20 del mismo mes» (le toca, regla de la 0165 sin cambios), más el corte: firma el
día del corte y sí entra, el día siguiente ya no; sin periodo creado, el plazo
llega a fin de mes; con un periodo que cierra el 31, el corte es el 29 (el caso de diciembre de 2026); «cumple el 30» firma antes de su cumpleaños.

### 3.2 El historial se congela al cerrar cada mes

Una tabla nueva, `bonos_cumpleanos_mes`: una fila por persona y año, para quien
**tenía derecho o pudo tenerlo** ese mes (activa durante el mes, o cesada dentro de él).

| Columna | Qué guarda |
|---|---|
| `persona_id`, `anio`, `mes` | De quién y qué mes. **Única** (`persona_id`, `anio`): un cumpleaños por año |
| `le_correspondia` | Lo que dijo la regla al cerrar el mes |
| `motivo` | Por qué no le tocaba (preselección, ingresó después, RxH…). Obligatorio si `le_correspondia` es falso, nulo si es verdadero (constraint) |
| `sede_codigo`, `tipo_vinculo` | Cómo estaba ese mes: el filtro por sede no cambia si después la trasladan |
| `documento_id`, `firmado_el` | Si firmó en su mes. Los dos nulos o los dos llenos (constraint) |
| `origen` | `congelado` o `reconstruido` |
| `congelado_at` | Cuándo se escribió |

- **Qué se congela y qué no.** Se congela **quién tenía derecho y si firmó**. El
  **pago** no: se lee en vivo de la constancia y de la planilla, porque la
  planilla que cierra el 31/12 se paga después del 1 de enero, que es
  cuando se congela diciembre, y la transferencia de una practicante (0520)
  puede llegar más tarde todavía.
- **Quién escribe.** Solo una función, llamada por `pg_cron` el día 1 a las 00:10
  (Lima) para el mes que terminó. `on conflict do nothing`: una fila congelada no
  se cambia nunca, y un trigger rechaza `update` y `delete`. Si el cron no corre
  un mes, la pantalla muestra ese mes en vivo con la marca «sin congelar», y la
  próxima corrida lo congela.
- **Julio a noviembre de 2026** se escriben una sola vez, en la misma migración,
  con `origen = 'reconstruido'`: regla de hoy, periodos de preselección de la
  tabla `pruebas`, fecha de ingreso y de cese. La pantalla lo dice en esos meses.
- **Tiempo real.** Es una tabla nueva de `public`: se vigila con el tema de
  Documentación (prueba 491).
- **Números.** ~30 personas: ~30 filas al año. El volumen no decide nada; lo que
  decide es que el registro no se pueda mover.

### 3.3 La pantalla: Documentación › Cargos de cumpleaños

Una sola pestaña. Arriba, un selector:

> **Planilla de** [ diciembre 2026 · 29/11 – 31/12 ▾ ]

- Abre en la planilla del mes en curso. Lista desde julio de 2026.
- **Cada mes de cumpleaños pertenece a la planilla de su mes** (la que cierra en
  ese mes). Con el corte de la regla 3, todo bono firmado se paga en esa misma
  planilla.
- **Resumen** bajo el selector: Le tocaba 6 · Firmaron 4 · No firmaron 2 ·
  Pagado S/ 540 · Por pagar S/ 180.
- **Filas**: Persona · Sede · Día · Estado · Fecha de firma · Dónde se pagó · Monto · Ver constancia.

| Estado en pantalla | Cuándo |
|---|---|
| **Firmó y falta pagar** | Constancia firmada sin línea en boleta ni transferencia confirmada. Va **primero**: es plata que se debe |
| Puede firmar hasta el 29/12 | Dentro del plazo, no firmó |
| En boleta, por pagar | En la boleta de un periodo todavía sin pagar |
| Pagado en boleta | Periodo pagado. Dice cuál |
| Transferido el 15/12 | Camino de respaldo (0478) |
| Cargo en papel | Registrado por DO |
| No lo pidió | Su mes cerró sin firma |
| No le tocaba · motivo | Preselección, RxH, ingresó después… |

- **Filtrar por sede**, como el resto de Documentación.
- **Imprimir / guardar PDF** con `useTituloDocumento`: «Bonos de cumpleaños —
  planilla de diciembre 2026». La hoja lleva la marca «reconstruido» si toca.
- **Ver constancia** desde cualquier mes, no solo el año en curso.
- En el teléfono, fichas en vez de tabla (como el resto de la pantalla).
- El chip «Para atender» cuenta solo lo que DO puede mover hoy: quien firmó y
  falta pagar, y, en los 7 días antes del corte, quien todavía no firmó.

### 3.4 Avisos

| A quién | Cuándo | Por dónde |
|---|---|---|
| La integrante | Del día 1 al corte, o hasta firmar | Info y su Bandeja (ya existen; cambia el texto) |
| La integrante | Día 1 de su mes | Correo, por la cola de alertas (0362) |
| DO | 7 días antes del corte | Su Bandeja: «N personas no han firmado su bono (vence el 29)» |
| Las de diciembre 2026 | Una vez, al pegar el arreglo | Correo, **solo después de confirmar la lista** |

El correo no lleva montos ni pide datos: dice que puede firmar su bono en Lo mío y
hasta qué día. Si no hay correo en su ficha, no se envía nada y Info sigue igual.
**Si Resend no responde**, la cola reintenta (0362) y **no se pierde nada**: el
derecho no depende del correo; Info y el aviso a DO siguen.

### 3.5 Quien firma por CAYLA

Le toca (regla 17). **Queda abierto para la implementación**: su constancia hoy
saldría con su propia firma en los dos lados. Hay que decidir quién contrafirma la
suya antes de construir esa rama.

---

## 4. Entregas, en orden

| | Qué | Por qué en este orden |
|---|---|---|
| **1** · urgente | Función única + reglas 2, 3 y 17 + textos de Info + la pestaña lee la función nueva (mes en curso). Prueba nueva. **Y la política salarial en versión nueva**, en el mismo PR (ver abajo), con `fn_cuadro_categorias` devolviendo el monto del bono | **Antes del 29/12** sí o sí, que es el corte de diciembre; y cuanto antes: en producción hay **cuatro integrantes de planilla** que cumplen en diciembre y hoy no pueden firmar (anexo A, 2026-12-07), dos de ellas todavía sin firma configurada |
| **2** | Tabla congelada, `pg_cron`, reconstrucción jul–nov, selector por planilla, imprimir | Necesita la función de la entrega 1 |
| **3** | Correo del día 1, aviso a DO, correo único de diciembre | El de diciembre se manda apenas esté pegada la 1 |

**La política salarial sale con la entrega 1, no antes.** La versión nueva
corrige el inciso del cumpleaños (d → g) y el artículo del feriado (8 → 9), y
agrega el plazo de la regla 3 con sus consecuencias (decidido el 2026-12-07:
«Sí, agrégalo»). Además deja de escribir «S/ 180» a mano: el monto llega de la
base por `fn_cuadro_categorias`, como las tarifas de movilidad, y su migración
se pega con las demás antes de fusionar. Si se fusionara sin pegarla, la
política dejaría de mencionar el bono en vez de inventar un monto, y la pantalla
la marcaría «Desactualizada»: ese aviso, ese día, quiere decir «falta pegar», no
«publica». Va en el mismo PR por una razón concreta: en cuanto el código
llega a `main`, la pantalla marca la versión publicada como «Desactualizada» y
muestra el texto nuevo. Si se fusionara antes, la política anunciaría un plazo
que la base todavía no aplica. El orden es: pegar la migración, fusionar,
y ese mismo día DO publica desde «Versiones y publicación». Ahí se le pide la
constancia otra vez a todo el equipo: una sola ronda para los tres cambios.

Cada migración se pega **antes** de fusionar su PR. Las tres funciones que se
reescriben mueven plata: su md5 se pide a producción **antes de escribir** y
**otra vez al entregar** (anexo B).

---

## 5. Antes de decir «listo»

- **Concurrencia.** Dos firmas a la vez: las frena el índice único
  `idx_documentos_bono_uno_por_anio` (0157). Dos corridas del cron: `on conflict do
  nothing` sobre (`persona_id`, `anio`). Firma mientras se paga el periodo: el
  `for share` de la 0479, sin cambios.
- **Caída externa.** Solo el correo depende de afuera (Resend); ver 3.4.
- **Persona sin contexto.** Una integrante de tienda que nunca abrió Lo mío recibe
  el correo el día 1, ve el saludo con el botón «Firmar mi bono» y la fecha límite,
  y firma con la firma que ya configuró. Si no la configuró, la pantalla la lleva a
  la pestaña Firma (ya existe).

---

## Anexo A · Diagnóstico en producción (solo lectura)

Dice, por cada persona activa que cumple este mes, cuál condición le quita el
botón. Probada en la base desechable con los cinco casos de la sección 1.

```sql
with hoy as (
  select fn_hoy_lima() as dia,
         extract(year  from fn_hoy_lima())::int as anio,
         extract(month from fn_hoy_lima())::int as mes,
         (date_trunc('month', fn_hoy_lima()) + interval '1 month - 1 day')::date as fin_de_mes
),
firmante as (
  select (c.valor->>'persona_id')::uuid as id from configuracion c where c.clave = 'firmante_empresa'
)
select
  p.nombres || ' ' || p.apellidos                                       as persona,
  coalesce(s.codigo, '?')                                               as sede,
  p.tipo_vinculo,
  p.fecha_ingreso,
  p.fecha_fin_contrato,
  extract(day from d.fecha_nacimiento)::int                             as dia_que_cumple,
  fn_persona_le_corresponde_bono(p.id)                                  as pasa_regla_del_bono,
  (p.fecha_fin_contrato is null or p.fecha_fin_contrato > h.fin_de_mes) as pasa_corte_fin_de_mes,
  exists (select 1 from firmas_escaneadas f where f.persona_id = p.id)  as tiene_firma_configurada,
  case
    when exists (select 1 from documentos_firmados df
                  where df.persona_id = p.id and df.tipo = 'bono' and df.anio = h.anio
                    and df.anulado_at is null and not df.es_negativa)
      then 'ya tiene su constancia de este año'
    when not fn_persona_le_corresponde_movilidad(p.id)
      then 'FUERA DEL TABLERO: filtro de movilidad (vínculo ' || p.tipo_vinculo || ')'
    when p.id = (select id from firmante)
      then 'FUERA DEL TABLERO: es quien firma por CAYLA'
    when not (p.fecha_fin_contrato is null or p.fecha_fin_contrato > h.fin_de_mes)
      then 'FUERA DEL TABLERO: su contrato vence el ' || to_char(p.fecha_fin_contrato, 'DD/MM/YYYY')
           || ' (este mes o antes) → Info dice «no aplica»'
    when fn_persona_le_corresponde_bono(p.id) is not true
      then 'no le toca por regla (vínculo ' || p.tipo_vinculo || ' o contrato de menos de 7 días)'
    when make_date(h.anio, h.mes, 1) < date_trunc('month', p.fecha_ingreso)::date
      then 'ingresó después de su mes de cumpleaños'
    when not exists (select 1 from firmas_escaneadas f where f.persona_id = p.id)
      then 've el botón, pero al firmar le pedirá configurar su firma'
    else 'DEBERÍA ver el botón «Firmar mi bono»'
  end                                                                   as diagnostico
from personas p
cross join hoy h
join datos_personales d
  on d.persona_id = p.id and d.fecha_nacimiento is not null
 and extract(month from d.fecha_nacimiento)::int = h.mes
left join sedes s on s.id = p.sede_base_id
where p.estado = 'activo' and not coalesce(p.cuenta_de_servicio, false)
order by dia_que_cumple, persona;
```

Y el periodo que decide el corte de este mes (regla 3). Tiene que salir uno solo,
que cierre este mes; si no sale ninguno, el plazo llega hasta fin de mes.

```sql
select fecha_ini, fecha_fin, fecha_fin - 2 as ultimo_dia_para_firmar, pagado_at
  from periodos_planilla
 where date_trunc('month', fecha_fin) = date_trunc('month', fn_hoy_lima());
```

## Anexo B · md5 de producción, antes de escribir

Valores de `main` medidos en la base desechable el 2026-12-07. Si producción da
otro en `tal_cual` **y** en `sin_comentarios` (y en sus variantes sin `\r`), hay
otra versión: se para.

| Función | largo | tal cual | sin comentarios |
|---|---|---|---|
| `fn_mi_bono_cumpleanos` | 4726 | `d35c7d7575e272a71bb9081270919465` | `2a750e275e2de147d3f85ea65041975b` |
| `fn_confirmar_mi_bono_cumpleanos` | 5236 | `b7a826e936a2f7a3772c16694656e9e6` | `e796c2b32398dae48a1a72f5f9a70707` |
| `fn_documentos_tablero` | 4451 | `0c5b9c5d916900cf4f5eb5490b984abf` | `5bf9991d7a2c6a467fb2411a2577c451` |
| `fn_persona_le_corresponde_bono` | 407 | `2c0cf31da12e15b5bfae298bba65f61a` | `168d708ce23e6ec2cd9dfd1db344cc5b` |
| `fn_documento_registrar` | 5567 | `2d78559aafd47e3ea31e3ae1f39f2f96` | `42330305619956a5101bccbc85dc9bef` |
| `fn_cuadro_categorias` (0145) | 3959 | `cf790aadc2695bdcf2ce6194646e7065` | `c0f547bcb551f2543f64305b9e30f816` |

`fn_cuadro_categorias` se suma el mismo día para que la política salarial lea el
monto del bono de la base (ver la sección 4). Su fila se calculó desde el archivo
de la 0145, no en la base desechable. El método se comprobó antes contra dos
funciones ya medidas ahí (`fn_bono_monto_vigente` y `fn_bonos_por_transferir`):
coinciden el largo y los dos md5.

```sql
select p.proname as funcion, length(p.prosrc) as largo,
       md5(p.prosrc) as tal_cual,
       md5(array_to_string(array(
             select regexp_replace(l, '[[:space:]]*--.*$', '')
               from unnest(string_to_array(p.prosrc, chr(10))) as l
              where btrim(l) not like '--%'), chr(10))) as sin_comentarios,
       md5(replace(p.prosrc, chr(13), '')) as tal_cual_sin_cr,
       md5(array_to_string(array(
             select regexp_replace(l, '[[:space:]]*--.*$', '')
               from unnest(string_to_array(replace(p.prosrc, chr(13), ''), chr(10))) as l
              where btrim(l) not like '--%'), chr(10))) as sin_comentarios_sin_cr
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('fn_mi_bono_cumpleanos', 'fn_confirmar_mi_bono_cumpleanos',
                     'fn_documentos_tablero', 'fn_persona_le_corresponde_bono',
                     'fn_documento_registrar', 'fn_cuadro_categorias')
 order by 1;
```
