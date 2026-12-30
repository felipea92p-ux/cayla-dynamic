-- ============================================================================
-- Días que la 0658 no toca: entradas repetidas y sellos de más por una salida de madrugada
-- ============================================================================
-- SOLO LEE. Se puede correr antes y después de pegar la 0658; dice cuál de las dos veces es en la primera fila.
--
-- QUÉ LISTA
--   1 · «entrada repetida»      jornadas con más de una entrada activa: se están contando desde la primera. DO decide cuál es la buena.
--   2 · «sello de madrugada»    días por revisar solo porque alguien salió pasada la medianoche. No hay nada que corregir en ellos.
--   3 · «rota y sin señalar»    jornadas que cerraron de madrugada, les falta una marca y nadie lo vio. Solo sale DESPUÉS de la 0658.
-- La 2 y la 3 necesitan la regla nueva: antes de pegarla, la 2 trae los candidatos y la 3 sale vacía.
--
-- Trae nombres: es para mirarlo en el SQL Editor, no para pegarlo en un documento.
-- ============================================================================
with regla as (
  select exists (select 1 from migraciones_aplicadas where numero = 658) as nueva
),
vivas as (
  select m.*, fn_fecha_de_jornada(m.timestamp_marca, m.fecha_jornada) as jornada,
         to_char(m.timestamp_marca at time zone 'America/Lima', 'HH24:MI') as hora
    from marcajes m where m.anulada_at is null
),
repetidas as (
  select v.persona_id, v.jornada, string_agg(v.hora || ' (' || v.origen || ')', ', ' order by v.timestamp_marca) as detalle
    from vivas v where v.tipo = 'entrada' group by 1, 2 having count(*) > 1
),
-- El día de reloj en que cayó una salida de madrugada, y la jornada que esa salida cerró.
madrugada as (
  select distinct v.persona_id, v.jornada as cierra, (v.timestamp_marca at time zone 'America/Lima')::date as cae
    from vivas v where v.fecha_jornada is not null
),
sellos as (
  select d.persona_id, d.dia as jornada, 'salió pasada la medianoche; marcas por revisar: ' || count(*) as detalle
    from (select persona_id, cierra as dia from madrugada union select persona_id, cae from madrugada) d
    join vivas v on v.persona_id = d.persona_id and v.jornada = d.dia
                and v.estado_revision = 'pendiente_revision' and v.origen <> 'auto_cierre'
   cross join regla r
   where not r.nueva or not fn_dia_incoherente(d.persona_id, d.dia)
   group by 1, 2
),
sin_senalar as (
  select g.persona_id, g.cierra as jornada, 'cerró de madrugada y le falta una marca' as detalle
    from madrugada g cross join regla r
   where r.nueva and fn_dia_incoherente(g.persona_id, g.cierra)
     and not exists (select 1 from vivas v where v.persona_id = g.persona_id and v.jornada = g.cierra and v.estado_revision = 'pendiente_revision')
),
todo as (
  select 1 as orden, 'entrada repetida' as que, * from repetidas
  union all select 2, 'sello de madrugada', * from sellos
  union all select 3, 'rota y sin señalar', * from sin_senalar
)
select 0 as orden, case when nueva then 'la 0658 YA está pegada' else 'la 0658 todavía NO está pegada' end as que,
       null::text as persona, null::text as sede, null::date as dia, null::text as detalle,
       null::numeric as horas, null::int as minutos_tarde, null::boolean as periodo_pagado
  from regla
union all
select t.orden, t.que, p.nombres || ' ' || p.apellidos, s.codigo, t.jornada, t.detalle, j.horas_trabajadas, j.minutos_tarde,
       fn_fecha_en_periodo_pagado(t.jornada, t.persona_id)
  from todo t
  join personas p on p.id = t.persona_id
  join sedes s on s.id = p.sede_base_id
  left join jornadas j on j.persona_id = t.persona_id and j.fecha = t.jornada
 order by 1, 5 desc, 3;
