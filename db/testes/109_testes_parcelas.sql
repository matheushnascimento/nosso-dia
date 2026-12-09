-- Testes do M4 · #63 parcelas e pagamentos (rodada C).
\ir _ajudantes.sql
select id as ev from eventos where nome_exibicao = 'Ana & Bruno' \gset
select id as carla_ev from eventos where nome_exibicao = 'Carla & Davi' \gset
\set ana   '00000000-0000-0000-0000-00000000000a'
\set carla '00000000-0000-0000-0000-00000000000c'

select pg_temp.como(:'ana', 'ana@x.com') \g /dev/null
set role authenticated;
insert into fornecedores (evento_id, categoria, nome, status, valor_contratado_centavos)
  values (:'ev', 'buffet', 'Buffet Parcelas', 'contratado', 1000000) returning id as fa \gset
insert into parcelas (evento_id, fornecedor_id, numero, valor_centavos, vencimento) values
  (:'ev', :'fa', 0, 300000, '2027-01-10'),
  (:'ev', :'fa', 1, 350000, '2027-02-10'),
  (:'ev', :'fa', 2, 350000, '2027-03-10');
update parcelas set paga_em = '2027-01-09', paga_por = :'ana' where fornecedor_id = :'fa' and numero = 0;
select pg_temp.ok('Ana cria as parcelas do fornecedor e marca a entrada como paga',
  pg_temp.linhas('select * from parcelas') = 3
  and (select paga_por = :'ana' from parcelas where fornecedor_id = :'fa' and numero = 0));
select pg_temp.ok('número repetido, valor zero ou negativo recusados',
  pg_temp.erro(format($$insert into parcelas (evento_id, fornecedor_id, numero, valor_centavos, vencimento) values (%L, %L, 1, 10, '2027-01-01')$$, :'ev', :'fa')) = 'parcelas_fornecedor_id_numero_key'
  and pg_temp.erro(format($$insert into parcelas (evento_id, fornecedor_id, numero, valor_centavos, vencimento) values (%L, %L, 9, 0, '2027-01-01')$$, :'ev', :'fa')) = 'parcelas_valor_centavos_check'
  and pg_temp.erro(format($$insert into parcelas (evento_id, fornecedor_id, numero, valor_centavos, vencimento) values (%L, %L, 9, -5, '2027-01-01')$$, :'ev', :'fa')) = 'parcelas_valor_centavos_check');
update parcelas set paga_em = null where fornecedor_id = :'fa' and numero = 0;
select pg_temp.ok('desmarcar o pagamento limpa quem pagou',
  (select paga_por is null from parcelas where fornecedor_id = :'fa' and numero = 0));
reset role;

select pg_temp.como(:'carla', 'carla@x.com') \g /dev/null
set role authenticated;
select pg_temp.ok('Carla não vê as parcelas da Ana', pg_temp.linhas('select * from parcelas') = 0);
update parcelas set paga_em = '2027-01-01';
delete from parcelas;
insert into fornecedores (evento_id, categoria, nome) values (:'carla_ev', 'buffet', 'Buffet Carla') returning id as fc \gset
select pg_temp.ok('Carla não cria parcela no fornecedor da Ana, nem no próprio casamento apontando para o fornecedor da Ana',
  pg_temp.erro(format($$insert into parcelas (evento_id, fornecedor_id, numero, valor_centavos, vencimento) values (%L, %L, 5, 10, '2027-01-01')$$, :'ev', :'fa')) in ('42501', 'P0001')
  and pg_temp.erro(format($$insert into parcelas (evento_id, fornecedor_id, numero, valor_centavos, vencimento) values (%L, %L, 5, 10, '2027-01-01')$$, :'carla_ev', :'fa')) = 'P0001');
insert into parcelas (evento_id, fornecedor_id, numero, valor_centavos, vencimento) values (:'carla_ev', :'fc', 1, 100, '2027-01-01') returning id as pc \gset
select pg_temp.ok('a parcela não muda de fornecedor',
  pg_temp.erro(format($$update parcelas set fornecedor_id = %L where id = %L$$, :'fa', :'pc')) in ('42501', 'P0001'));
reset role;
select pg_temp.ok('...conferindo como superusuário: as da Ana intactas',
  (select count(*) = 3 and bool_and(paga_em is null) from parcelas where fornecedor_id = :'fa'));
set role anon;
select pg_temp.ok('anônimo não acessa', pg_temp.erro('select * from parcelas') = '42501');
reset role;
delete from fornecedores where id = :'fa';
select pg_temp.ok('excluir o fornecedor leva as parcelas junto', not exists (select 1 from parcelas where fornecedor_id = :'fa'));
