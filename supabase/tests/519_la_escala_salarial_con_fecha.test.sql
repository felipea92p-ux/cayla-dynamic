-- La escala con fecha (0635): qué pasos tiene, quién la lee y que nadie la escribe desde la app.
begin;
select plan(5);

select results_eq(
  $$ select rango, monto from escala_salarial_fechada where vigente_desde = '2027-01-01' order by rango $$,
  $$ values ('cayla', 1315.00), ('colibri', 1300.00), ('practicante', 1300.00), ('support', 1330.00) $$,
  'los cuatro pasos de 2027');

select is(
  (select desde_sueldo from escala_salarial_fechada where rango = 'practicante'),
  1230.00, 'al practicante solo si cobra 1230 o más');

select ok(has_table_privilege('authenticated', 'escala_salarial_fechada', 'select'), 'authenticated lee (la política filtra)');
select ok(not has_table_privilege('authenticated', 'escala_salarial_fechada', 'insert, update, delete'), 'nadie la escribe desde la app');
select ok(not has_table_privilege('anon', 'escala_salarial_fechada', 'select'), 'anon no la ve');

select * from finish();
rollback;
