-- Testes do M3 · #51 serviços extras (rodada C).
\ir _ajudantes.sql
select id as ev from eventos where nome_exibicao = 'Ana & Bruno' \gset
\set ana   '00000000-0000-0000-0000-00000000000a'
\set carla '00000000-0000-0000-0000-00000000000c'

select pg_temp.ok('tarefas do destination levam aos totais, sem tarefas novas',
  (select count(*) = 2 from tarefa_modelo_subitens s join tarefa_modelos m on m.id = s.modelo_id
    where m.codigo in ('dst_hospedagem', 'dst_transporte') and s.link = '/convidados/calculadora')
  and (select count(*) = 4 from tarefa_modelos where ativo and pacote = 'destination'));

select pg_temp.como(:'ana', 'ana@x.com') \g /dev/null
set role authenticated;
insert into convites_familia (evento_id, nome) values (:'ev', 'Viajantes') returning id as cv \gset
insert into pessoas (evento_id, convite_id, nome) values (:'ev', :'cv', 'Rui') returning id as rui \gset
select pg_temp.ok('convidado novo não precisa de transporte nem hospedagem',
  (select not precisa_transporte and not precisa_hospedagem from pessoas where id = :'rui'));
update pessoas set precisa_transporte = true, precisa_hospedagem = true where id = :'rui';
select pg_temp.ok('Ana marca transporte e hospedagem',
  (select precisa_transporte and precisa_hospedagem from pessoas where id = :'rui'));
reset role;
select pg_temp.como(:'carla', 'carla@x.com') \g /dev/null
set role authenticated;
update pessoas set precisa_hospedagem = false;
reset role;
select pg_temp.ok('...Carla não muda a marcação da Ana', (select precisa_hospedagem from pessoas where id = :'rui'));
