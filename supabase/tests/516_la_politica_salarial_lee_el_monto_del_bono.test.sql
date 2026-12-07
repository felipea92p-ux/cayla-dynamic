-- ⛔ NO PEGAR ESTE ARCHIVO EN EL SQL EDITOR DE SUPABASE. No es una migración.
-- Es una PRUEBA: usa pgTAP, que solo existe en el Postgres local. Se corre:
--   npx supabase test db
-- Lo que sí se pega vive en supabase/migrations/.
-- ============================================================================
-- 516_la_politica_salarial_lee_el_monto_del_bono — 0631
-- ============================================================================
-- La política salarial escribía «S/ 180» a mano. Desde la 0631 el monto llega
-- en `fn_cuadro_categorias()`, de la misma función que lo paga. Lo que vigila:
-- que el cuadro diga el monto vigente, que cambie cuando cambia el parámetro, y
-- que sin monto vigente calle (null) en vez de inventar uno. El texto que arma
-- la política con ese número lo vigila tests/politica-salarial.test.ts.
-- ============================================================================
begin;
select plan(5);

insert into sedes (id, codigo, nombre, activa)
values ('00000000-0000-0000-0000-000000516000', 'ZZ516', 'Sede de laboratorio', true)
on conflict (id) do nothing;

set session_replication_role = replica;
insert into personas (id, nombres, apellidos, sede_base_id, rol, pin_hash, tipo_vinculo, auth_user_id, fecha_ingreso)
values ('00000000-0000-0000-0000-000000516001', 'Prueba', 'Integrante',
        '00000000-0000-0000-0000-000000516000', 'integrante', 'x', 'planilla',
        '00000000-0000-0000-0000-000000516101', '2020-01-01');
set session_replication_role = origin;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000516101', true);

-- Un monto que no es 180 a propósito: si alguien lo vuelve a escribir a mano
-- en algún lado, no coincide por casualidad.
delete from parametros_laborales where clave = 'bono_onomastico';
insert into parametros_laborales (clave, valor, vigente_desde, vigente_hasta)
values ('bono_onomastico', 215.00, '2026-07-29', null);

select ok(fn_cuadro_categorias() ? 'bono_cumpleanos',
  'CUADRO · trae el monto del bono');
select is((fn_cuadro_categorias() ->> 'bono_cumpleanos')::numeric, 215.00,
  'CUADRO · y es el que rige hoy');
select is((fn_cuadro_categorias() ->> 'bono_cumpleanos')::numeric, fn_bono_monto_vigente(),
  'CUADRO · el mismo que se paga al firmar: una sola fuente');

update parametros_laborales set valor = 0 where clave = 'bono_onomastico';
select is(fn_bono_monto_vigente() is null or fn_bono_monto_vigente() <= 0, true,
  'CONTROL · con el bono en cero no hay monto que pagar');

delete from parametros_laborales where clave = 'bono_onomastico';
select is(fn_cuadro_categorias() ->> 'bono_cumpleanos', null,
  'SIN MONTO · el cuadro calla, y la política deja de prometer el bono');

select * from finish();
rollback;
