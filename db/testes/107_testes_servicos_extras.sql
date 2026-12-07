-- Testes do M3 · #51 serviços extras (rodada C).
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
