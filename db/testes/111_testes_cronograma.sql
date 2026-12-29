-- Testes do M4 · #66 cronograma do dia D (rodada C).
\ir _ajudantes.sql
select id as ev from eventos where nome_exibicao = 'Ana & Bruno' \gset
select id as carla_ev from eventos where nome_exibicao = 'Carla & Davi' \gset
\set ana   '00000000-0000-0000-0000-00000000000a'
\set bruno '00000000-0000-0000-0000-00000000000b'
\set carla '00000000-0000-0000-0000-00000000000c'

select pg_temp.como(:'ana', 'ana@x.com') \g /dev/null
set role authenticated;
insert into fornecedores (evento_id, categoria, nome) values (:'ev', 'foto_video', 'Foto Cronograma') returning id as fa \gset
insert into cronograma_itens (evento_id, horario, titulo, local, fornecedor_id, modelo) values
  (:'ev', '16:00', 'Início da cerimônia', 'Capela', null, 'cerimonia_inicio'),
  (:'ev', '15:00', 'Foto e vídeo chegam', 'Capela', :'fa', 'foto_chegada'),
  (:'ev', '01:00', 'Fim da festa', null, null, null);
select pg_temp.ok('Ana monta o cronograma, com item ligado a um fornecedor',
  pg_temp.linhas('select * from cronograma_itens') = 3);
select pg_temp.ok('título vazio, horário vazio e item do modelo repetido recusados',
  pg_temp.erro(format($$insert into cronograma_itens (evento_id, horario, titulo) values (%L, '10:00', '  ')$$, :'ev')) = 'cronograma_itens_titulo_check'
  and pg_temp.erro(format($$insert into cronograma_itens (evento_id, horario, titulo) values (%L, null, 'x')$$, :'ev')) = '23502'
  and pg_temp.erro(format($$insert into cronograma_itens (evento_id, horario, titulo, modelo) values (%L, '10:00', 'x', 'foto_chegada')$$, :'ev')) = 'cronograma_itens_evento_id_modelo_key');
reset role;

select pg_temp.como(:'bruno', 'bruno@x.com') \g /dev/null
set role authenticated;
update cronograma_itens set responsavel = 'Madrinha Júlia' where titulo = 'Fim da festa';
select pg_temp.ok('Bruno (parceiro) vê e edita o mesmo cronograma',
  pg_temp.linhas('select * from cronograma_itens') = 3
  and (select responsavel = 'Madrinha Júlia' from cronograma_itens where titulo = 'Fim da festa'));
reset role;

select pg_temp.como(:'carla', 'carla@x.com') \g /dev/null
set role authenticated;
select pg_temp.ok('Carla não vê o cronograma da Ana', pg_temp.linhas('select * from cronograma_itens') = 0);
update cronograma_itens set titulo = 'invadido';
delete from cronograma_itens;
select pg_temp.ok('Carla não cria item no casamento da Ana, nem no próprio apontando para o fornecedor da Ana',
  pg_temp.erro(format($$insert into cronograma_itens (evento_id, horario, titulo) values (%L, '10:00', 'x')$$, :'ev')) = '42501'
  and pg_temp.erro(format($$insert into cronograma_itens (evento_id, horario, titulo, fornecedor_id) values (%L, '10:00', 'x', %L)$$, :'carla_ev', :'fa')) = 'P0001');
insert into cronograma_itens (evento_id, horario, titulo) values (:'carla_ev', '10:00', 'Da Carla') returning id as ic \gset
select pg_temp.ok('o item não muda de casamento',
  pg_temp.erro(format($$update cronograma_itens set evento_id = %L where id = %L$$, :'ev', :'ic')) in ('42501', 'P0001'));
reset role;
select pg_temp.ok('...conferindo como superusuário: os da Ana intactos',
  (select count(*) = 3 and bool_and(titulo <> 'invadido') from cronograma_itens where evento_id = :'ev'));
set role anon;
select pg_temp.ok('anônimo não acessa', pg_temp.erro('select * from cronograma_itens') = '42501');
reset role;
delete from fornecedores where id = :'fa';
select pg_temp.ok('excluir o fornecedor mantém o item, sem o fornecedor',
  (select fornecedor_id is null from cronograma_itens where modelo = 'foto_chegada' and evento_id = :'ev'));
