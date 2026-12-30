-- ============================================================================
-- Levantar los sellos que dejaron las salidas de madrugada (DESPUÉS de la 0658)
-- ============================================================================
-- QUÉ HACE   · a los días que están «por revisar» SOLO porque alguien salió pasada la medianoche, y que con la regla de la 0658 cuadran,
--              les quita el sello. Son los «sello de madrugada» de entradas_repetidas_y_sellos_de_madrugada.sql.
-- QUÉ NO TOCA · días rotos de verdad, salidas del auto-cierre sin confirmar, ni jornadas de un periodo ya pagado para esa persona.
-- OJO         · tocar una marca recalcula su jornada con el horario que rige HOY para ese día. Si alguien cambió ese horario después,
--              podrían moverse la tardanza o las horas. Por eso, si UNA sola jornada cambia, se detiene y no guarda nada: dice cuáles.
-- SE PUEDE REPETIR: la segunda vez no encuentra nada.
-- ============================================================================
do $$
declare
  r record; v_dias int := 0; v_cambian text;
begin
  if not exists (select 1 from migraciones_aplicadas where numero = 658) then
    raise exception 'PARA. Primero va la 0658: sin ella estos días siguen saliendo rotos. No se cambió nada.';
  end if;

  create temporary table sellos_de_madrugada on commit drop as
  select d.persona_id, d.dia, j.horas_trabajadas, j.minutos_tarde, j.minutos_salida_temprana, j.horas_extra_detectadas, j.estado
    from (select m.persona_id, m.fecha_jornada as dia from marcajes m where m.anulada_at is null and m.fecha_jornada is not null
          union
          select m.persona_id, (m.timestamp_marca at time zone 'America/Lima')::date from marcajes m where m.anulada_at is null and m.fecha_jornada is not null) d
    left join jornadas j on j.persona_id = d.persona_id and j.fecha = d.dia
   where exists (select 1 from marcajes m where m.persona_id = d.persona_id and m.anulada_at is null
                    and fn_fecha_de_jornada(m.timestamp_marca, m.fecha_jornada) = d.dia
                    and m.estado_revision = 'pendiente_revision' and m.origen <> 'auto_cierre')
     and not fn_dia_incoherente(d.persona_id, d.dia)
     and not fn_fecha_en_periodo_pagado(d.dia, d.persona_id);

  for r in select persona_id, dia from sellos_de_madrugada order by dia, persona_id loop
    perform fn_resellar_dia(r.persona_id, r.dia);
    v_dias := v_dias + 1;
  end loop;

  select string_agg(p.nombres || ' ' || p.apellidos || ' el ' || to_char(s.dia, 'DD/MM/YYYY'), '; ' order by s.dia) into v_cambian
    from sellos_de_madrugada s
    join personas p on p.id = s.persona_id
    left join jornadas j on j.persona_id = s.persona_id and j.fecha = s.dia
   where (j.horas_trabajadas, j.minutos_tarde, j.minutos_salida_temprana, j.horas_extra_detectadas, j.estado)
         is distinct from (s.horas_trabajadas, s.minutos_tarde, s.minutos_salida_temprana, s.horas_extra_detectadas, s.estado);
  if v_cambian is not null then
    raise exception 'PARA. Levantar el sello cambiaría las horas o la tardanza de: %. No se cambió nada: esos días se revisan uno por uno en Correcciones.', v_cambian;
  end if;

  raise notice 'Listo: % día(s) dejaron de estar por revisar. Ninguna hora ni tardanza cambió.', v_dias;
end
$$;
