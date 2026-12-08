-- Testes do M4 · #62 contratos: arquivos e checklist (rodada C).
\set ON_ERROR_STOP 1
\pset footer off
\pset tuples_only on
\pset format unaligned

create function pg_temp.como(p uuid, e text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p::text, false),
         set_config('request.jwt.claims', json_build_object('sub', p, 'email', e)::text, false); $$;
grant execute on function pg_temp.como(uuid, text) to authenticated;
create function pg_temp.ok(teste text, condicao boolean) returns text language sql as $$
  select case when condicao then 'ok    ' else 'FALHOU' end || ' · ' || teste; $$;
grant execute on function pg_temp.ok(text, boolean) to authenticated, anon;
create function pg_temp.erro(sql text) returns text language plpgsql as $$
declare c text; e text;
begin execute sql; return null;
exception when others then get stacked diagnostics c = constraint_name, e = returned_sqlstate;
  return coalesce(nullif(c, ''), e);
end $$;
grant execute on function pg_temp.erro(text) to authenticated, anon;
create function pg_temp.linhas(sql text) returns bigint language plpgsql as $$
declare n bigint; begin execute format('select count(*) from (%s) x', sql) into n; return n; end $$;
grant execute on function pg_temp.linhas(text) to authenticated;

select id as ev from eventos where nome_exibicao = 'Ana & Bruno' \gset
select id as carla_ev from eventos where nome_exibicao = 'Carla & Davi' \gset
\set ana   '00000000-0000-0000-0000-00000000000a'
\set carla '00000000-0000-0000-0000-00000000000c'

select pg_temp.como(:'ana', 'ana@x.com') \g /dev/null
set role authenticated;
insert into fornecedores (evento_id, categoria, nome) values (:'ev', 'buffet', 'Buffet Ana') returning id as fa \gset
insert into arquivos (evento_id, fornecedor_id, tipo, nome, caminho, tamanho, mime)
  values (:'ev', :'fa', 'contrato', 'contrato.pdf', format('eventos/%s/fornecedores/%s/contrato-x.pdf', :'ev', :'fa'), 1000, 'application/pdf')
  returning id as arq \gset
insert into contrato_revisao (fornecedor_id, evento_id, item) values (:'fa', :'ev', 'multa');
select pg_temp.ok('Ana registra o contrato do fornecedor e marca um item da revisão',
  pg_temp.linhas('select * from arquivos') = 1 and pg_temp.linhas('select * from contrato_revisao') = 1);
select pg_temp.ok('caminho fora da pasta do fornecedor, tipo, tamanho e formato recusados',
  pg_temp.erro(format($$insert into arquivos (evento_id, fornecedor_id, nome, caminho, tamanho, mime) values (%L, %L, 'x', 'eventos/outro/x.pdf', 10, 'application/pdf')$$, :'ev', :'fa')) = 'P0001'
  and pg_temp.erro(format($$insert into arquivos (evento_id, fornecedor_id, nome, caminho, tamanho, mime) values (%L, %L, 'x', %L, 30000000, 'application/pdf')$$, :'ev', :'fa', format('eventos/%s/fornecedores/%s/g.pdf', :'ev', :'fa'))) = 'arquivos_tamanho_check'
  and pg_temp.erro(format($$insert into arquivos (evento_id, fornecedor_id, nome, caminho, tamanho, mime) values (%L, %L, 'x', %L, 10, 'text/html')$$, :'ev', :'fa', format('eventos/%s/fornecedores/%s/p.html', :'ev', :'fa'))) = 'arquivos_mime_check');
select pg_temp.ok('o arquivo não muda de lugar',
  pg_temp.erro(format($$update arquivos set caminho = caminho || 'z' where id = %L$$, :'arq')) = 'P0001');
reset role;

select pg_temp.como(:'carla', 'carla@x.com') \g /dev/null
set role authenticated;
select pg_temp.ok('Carla não vê arquivos nem a revisão da Ana',
  pg_temp.linhas('select * from arquivos') = 0 and pg_temp.linhas('select * from contrato_revisao') = 0);
delete from arquivos;
delete from contrato_revisao;
insert into fornecedores (evento_id, categoria, nome) values (:'carla_ev', 'buffet', 'Buffet Carla') returning id as fc \gset
select pg_temp.ok('Carla não registra arquivo no fornecedor da Ana nem aponta para a pasta da Ana',
  pg_temp.erro(format($$insert into arquivos (evento_id, fornecedor_id, nome, caminho, tamanho, mime) values (%L, %L, 'x', %L, 10, 'application/pdf')$$, :'ev', :'fa', format('eventos/%s/fornecedores/%s/y.pdf', :'ev', :'fa'))) in ('42501', 'P0001')
  and pg_temp.erro(format($$insert into arquivos (evento_id, fornecedor_id, nome, caminho, tamanho, mime) values (%L, %L, 'x', %L, 10, 'application/pdf')$$, :'carla_ev', :'fc', format('eventos/%s/fornecedores/%s/y.pdf', :'ev', :'fa'))) = 'P0001');
reset role;
select pg_temp.ok('...conferindo como superusuário: o da Ana intacto',
  (select count(*) = 1 from arquivos where evento_id = :'ev') and (select count(*) = 1 from contrato_revisao where evento_id = :'ev'));
set role anon;
select pg_temp.ok('anônimo não acessa', pg_temp.erro('select * from arquivos') = '42501' and pg_temp.erro('select * from contrato_revisao') = '42501');
reset role;
delete from fornecedores where id = :'fa';
select pg_temp.ok('excluir o fornecedor leva os registros juntos',
  not exists (select 1 from arquivos where fornecedor_id = :'fa') and not exists (select 1 from contrato_revisao where fornecedor_id = :'fa'));
