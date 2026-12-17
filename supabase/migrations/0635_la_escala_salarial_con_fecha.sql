-- ============================================================================
-- 0635 — La escala salarial con fecha, para que un contrato diga el monto que rige
-- ============================================================================
--
-- QUÉ PROMETE
--   Una tabla con los montos de la escala y DESDE CUÁNDO rige cada uno. El
--   generador de contratos la lee: un contrato que inicia en 2027, redactado en
--   2026, propone el monto 2027; uno que cruza de año dice los dos.
--
--   Carga los pasos decididos por Felipe el 2026-12-17, desde el 2027-01-01:
--   colibrí 1,300 · cayla 1,315 · support 1,330; practicantes que cobran 1,230
--   o más, 1,300. Aurora, oráculo, archicayla y honorarios no cambian.
--
-- QUÉ NO HACE, A PROPÓSITO
--   No cambia ningún sueldo, ni la base declarada, ni la Política salarial, ni
--   la planilla: eso es la 0634, desde enero. No toca la RMV ni la asignación
--   familiar. Por eso se puede pegar hoy.
--
-- QUÉ ASUME
--   Que la 0634 usa los mismos montos. Si la escala vuelve a cambiar, va en otra
--   migración: filas nuevas con su fecha, sin borrar las anteriores.
--
-- POR QUÉ UNA TABLA Y NO `categorias_laborales`
--   Esa no tiene fecha: cambiarla hoy publicaría 2027 en 2026. Y un tramo de
--   sueldo programado en `asignaciones_salario` movería ya la base declarada,
--   que tampoco tiene fecha.
--
-- CÓMO SE REVIERTE
--   drop table escala_salarial_fechada;  (solo pierde los pasos; no toca sueldos)
--
-- Idempotente.
-- ============================================================================

begin;

create table if not exists escala_salarial_fechada (
  rango         text not null check (rango in ('colibri','cayla','support','aurora','oraculo','archicaylo','practicante')),
  vigente_desde date not null,
  monto         numeric(10,2) not null check (monto > 0),
  -- Solo sube a quien ya cobra al menos esto; null = a todo el rango.
  desde_sueldo  numeric(10,2),
  sustento      text not null check (btrim(sustento) <> ''),
  created_at    timestamptz not null default now(),
  primary key (rango, vigente_desde)
);

comment on table escala_salarial_fechada is
  'Pasos de la escala salarial con su fecha de inicio. La lee el generador de contratos; no paga nada por sí sola.';

alter table escala_salarial_fechada enable row level security;

drop policy if exists escala_fechada_lectura on escala_salarial_fechada;
create policy escala_fechada_lectura on escala_salarial_fechada
  for select to authenticated using (fn_es_admin_o_lider() is true);

revoke all on escala_salarial_fechada from anon, authenticated;
grant select on escala_salarial_fechada to authenticated;

insert into escala_salarial_fechada (rango, vigente_desde, monto, desde_sueldo, sustento) values
  ('colibri',     date '2027-01-01', 1300, null, 'Escala 2027, decidida el 2026-12-17'),
  ('cayla',       date '2027-01-01', 1315, null, 'Escala 2027, decidida el 2026-12-17'),
  ('support',     date '2027-01-01', 1330, null, 'Escala 2027, decidida el 2026-12-17'),
  ('practicante', date '2027-01-01', 1300, 1230, 'Escala 2027: subvención de quien cobra 1,230 o más')
on conflict (rango, vigente_desde) do nothing;

insert into migraciones_aplicadas (numero, nombre)
values (635, 'la_escala_salarial_con_fecha')
on conflict (numero) do update set nombre = excluded.nombre, aplicada_at = now();

commit;
