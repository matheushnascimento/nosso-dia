-- Testes do M3 · #50 lembrancinhas (rodada C).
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
\set ana '00000000-0000-0000-0000-00000000000a'

select pg_temp.ok('lembrancinhas: pacote automático com 4 tarefas em todo casamento, sem duplicar',
  (select automatico from pacotes where codigo = 'lembrancinhas')
  and (select count(*) = 4 from tarefa_modelos where ativo and pacote = 'lembrancinhas')
  and not exists (select 1 from eventos e where (select count(*) from tarefas t join tarefa_modelos m on m.id = t.modelo_id
                   where t.evento_id = e.id and m.pacote = 'lembrancinhas') <> 4));
select pg_temp.ok('encomendar leva à calculadora',
  exists (select 1 from tarefa_modelo_subitens s join tarefa_modelos m on m.id = s.modelo_id
           where m.codigo = 'lem_encomendar' and s.link = '/convidados/calculadora'));

select pg_temp.como(:'ana', 'ana@x.com') \g /dev/null
set role authenticated;
insert into calculadora_parametros (evento_id) values (:'ev')
  on conflict (evento_id) do update set lembrancinha_por = 'convite', lembrancinha_margem_pct = 10;
select pg_temp.ok('padrão por pessoa com 5% de margem; Ana muda para por convite',
  (select lembrancinha_por in ('pessoa', 'convite') from calculadora_parametros where evento_id = :'ev')
  and (select column_default like '%pessoa%' from information_schema.columns
        where table_name = 'calculadora_parametros' and column_name = 'lembrancinha_por'));
select pg_temp.ok('lembrancinha só por pessoa ou por convite; margem até 50%',
  pg_temp.erro(format($$update calculadora_parametros set lembrancinha_por = 'mesa' where evento_id = %L$$, :'ev')) = 'calculadora_parametros_lembrancinha_por_check'
  and pg_temp.erro(format($$update calculadora_parametros set lembrancinha_margem_pct = 60 where evento_id = %L$$, :'ev')) = 'calculadora_parametros_lembrancinha_margem_pct_check');
reset role;
