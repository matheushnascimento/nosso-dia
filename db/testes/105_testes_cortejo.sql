-- Testes do M3 · #49 trajes do cortejo (rodada C).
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

select pg_temp.ok('"Ordem de entrada do cortejo" dos roteiros aponta para o cortejo',
  not exists (select 1 from tarefa_modelo_subitens where texto = 'Ordem de entrada do cortejo' and link is distinct from '/convidados/cortejo')
  and exists (select 1 from tarefa_modelo_subitens where texto = 'Ordem de entrada do cortejo'));
select pg_temp.ok('traje e entrada das crianças e dos padrinhos levam ao cortejo',
  (select count(*) = 3 from tarefa_modelo_subitens s join tarefa_modelos m on m.id = s.modelo_id
    where s.link = '/convidados/cortejo' and m.codigo in ('pad_traje', 'dp_roupa', 'dp_funcao')));

select pg_temp.como(:'ana', 'ana@x.com') \g /dev/null
set role authenticated;
insert into convites_familia (evento_id, nome) values (:'ev', 'Cortejo') returning id as cv \gset
insert into pessoas (evento_id, convite_id, nome) values (:'ev', :'cv', 'Gil') returning id as gil \gset
insert into pessoa_papeis (pessoa_id, evento_id, papel) values (:'gil', :'ev', 'padrinho');
select pg_temp.ok('papel novo: traje pendente, sem posição, entrando sozinho',
  (select traje = 'pendente' and ordem is null and not junto_anterior from pessoa_papeis where pessoa_id = :'gil'));
update pessoa_papeis set traje = 'provou', ordem = 1, nota_entrada = 'leva as alianças' where pessoa_id = :'gil';
select pg_temp.ok('Ana atualiza traje, posição e nota (sem mexer no checklist dos padrinhos)',
  (select traje = 'provou' from pessoa_papeis where pessoa_id = :'gil')
  and (select count(*) = 5 from tarefas t join tarefa_modelos m on m.id = t.modelo_id where t.evento_id = :'ev' and m.pacote = 'padrinhos'));
insert into cortejo_orientacoes (evento_id, papel, cor, tecido, referencia)
  values (:'ev', 'madrinha', 'verde-oliva', 'cetim', 'https://exemplo.com/vestido');
select pg_temp.ok('orientação por papel; link só http(s); papel só do cortejo; situação só da lista',
  exists (select 1 from cortejo_orientacoes where evento_id = :'ev' and papel = 'madrinha')
  and pg_temp.erro(format($$insert into cortejo_orientacoes (evento_id, papel, referencia) values (%L, 'padrinho', 'javascript:x')$$, :'ev')) = 'cortejo_orientacoes_referencia_check'
  and pg_temp.erro(format($$insert into cortejo_orientacoes (evento_id, papel) values (%L, 'testemunha')$$, :'ev')) = 'cortejo_orientacoes_papel_check'
  and pg_temp.erro(format($$update pessoa_papeis set traje = 'rasgou' where pessoa_id = %L$$, :'gil')) = '22P02');
reset role;

select pg_temp.como(:'carla', 'carla@x.com') \g /dev/null
set role authenticated;
select pg_temp.ok('Carla não lê as orientações da Ana', pg_temp.linhas('select * from cortejo_orientacoes') = 0);
update cortejo_orientacoes set cor = 'invadido';
update pessoa_papeis set traje = 'pendente';
select pg_temp.ok('Carla não cria orientação no casamento da Ana',
  pg_temp.erro(format($$insert into cortejo_orientacoes (evento_id, papel) values (%L, 'padrinho')$$, :'ev')) = '42501');
reset role;
select pg_temp.ok('...conferindo como superusuário: orientação e traje da Ana intactos',
  (select cor = 'verde-oliva' from cortejo_orientacoes where evento_id = :'ev' and papel = 'madrinha')
  and (select traje = 'provou' from pessoa_papeis where pessoa_id = :'gil'));
set role anon;
select pg_temp.ok('anônimo não acessa as orientações', pg_temp.erro('select * from cortejo_orientacoes') = '42501');
reset role;

-- QA (#70): mudar ordem, traje ou nota não passa pela sincronização dos checklists de papel
select pg_temp.ok('o trigger de papéis só dispara quando o papel muda',
  (select pg_get_triggerdef(oid) like '%UPDATE OF papel, evento_id, pessoa_id%' from pg_trigger where tgname = 'pessoa_papeis_sincronizar'));
