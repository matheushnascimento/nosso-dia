-- Testes do M3 · #47 calculadora (rodada C).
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

-- ------------------------------------------------------------------ tarefa de bebidas
select pg_temp.ok('modelo "Estimar o consumo" aponta para a calculadora',
  exists (select 1 from tarefa_modelo_subitens s join tarefa_modelos m on m.id = s.modelo_id
           where m.codigo = 'beb_estimar' and s.link = '/convidados/calculadora')
  and (select descricao not ilike '%próxima versão%' from tarefa_modelos where codigo = 'beb_estimar'));
select pg_temp.ok('tarefas pendentes existentes ganham o item e o texto novo, sem virar "editadas"',
  not exists (select 1 from tarefas t join tarefa_modelos m on m.id = t.modelo_id
               where m.codigo = 'beb_estimar' and t.status = 'pendente'
                 and (t.editada or t.descricao ilike '%próxima versão%'
                      or not exists (select 1 from tarefa_subitens x where x.tarefa_id = t.id and x.texto = 'Abrir a calculadora'))));
select pg_temp.ok('casamento novo recebe o item da calculadora',
  (select count(*) from tarefa_modelo_subitens s join tarefa_modelos m on m.id = s.modelo_id where m.codigo = 'beb_estimar') = 4);

-- ------------------------------------------------------------------ parâmetros: RLS e checks
select pg_temp.como(:'ana', 'ana@x.com') \g /dev/null
set role authenticated;
insert into calculadora_parametros (evento_id, pessoas_por_mesa) values (:'ev', 8);
select pg_temp.ok('Ana grava os parâmetros; o resto fica no padrão',
  (select pessoas_por_mesa = 8 and pendentes_pct = 80 and perfil_bebida = 'moderado' from calculadora_parametros where evento_id = :'ev'));
select pg_temp.ok('limites: mesa de 2 a 20, porcentagem até 100, perfil da lista',
  pg_temp.erro(format($$update calculadora_parametros set pessoas_por_mesa = 1 where evento_id = %L$$, :'ev')) = 'calculadora_parametros_pessoas_por_mesa_check'
  and pg_temp.erro(format($$update calculadora_parametros set pendentes_pct = 101 where evento_id = %L$$, :'ev')) = 'calculadora_parametros_pendentes_pct_check'
  and pg_temp.erro(format($$update calculadora_parametros set perfil_bebida = 'open bar' where evento_id = %L$$, :'ev')) = 'calculadora_parametros_perfil_bebida_check');
reset role;

select pg_temp.como(:'carla', 'carla@x.com') \g /dev/null
set role authenticated;
select pg_temp.ok('Carla não lê os parâmetros da Ana', pg_temp.linhas('select * from calculadora_parametros') = 0);
update calculadora_parametros set pessoas_por_mesa = 20;
select pg_temp.ok('Carla não grava parâmetros no casamento da Ana',
  pg_temp.erro(format($$insert into calculadora_parametros (evento_id) values (%L)$$, :'ev')) in ('42501', 'calculadora_parametros_pkey'));
reset role;
select pg_temp.ok('...conferindo como superusuário: os da Ana intactos',
  (select pessoas_por_mesa = 8 from calculadora_parametros where evento_id = :'ev'));
set role anon;
select pg_temp.ok('anônimo não acessa os parâmetros', pg_temp.erro('select * from calculadora_parametros') = '42501');
reset role;
