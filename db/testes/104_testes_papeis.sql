-- Testes do M3 · #48 papéis e checklists por papel (rodada C).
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

-- ------------------------------------------------------------------ catálogo
select pg_temp.ok('cortejo automático em todo casamento, absorvendo "Escolher padrinhos" do M0 sem duplicar',
  (select automatico from pacotes where codigo = 'cortejo')
  and not exists (select 1 from eventos e where (select count(*) from tarefas t join tarefa_modelos m on m.id = t.modelo_id
                   where t.evento_id = e.id and m.codigo = 'cor_escolher') <> 1)
  and not exists (select 1 from tarefas t join tarefa_modelos m on m.id = t.modelo_id where m.codigo = 'escolher_padrinhos')
  and not exists (select 1 from tarefas where titulo = 'Escolher padrinhos e madrinhas' group by evento_id having count(*) > 1));
select pg_temp.ok('pacotes por papel: padrinhos (5) e daminhas_pajens (5), com tags automáticas fora do questionário',
  (select count(*) = 5 from tarefa_modelos where ativo and pacote = 'padrinhos')
  and (select count(*) = 5 from tarefa_modelos where ativo and pacote = 'daminhas_pajens')
  and (select bool_and(automatica and grupo is null) from tags where codigo in ('tem_padrinhos', 'tem_daminhas_pajens')));
select pg_temp.ok('ninguém tem os checklists por papel antes de marcar alguém',
  not exists (select 1 from evento_pacotes where pacote in ('padrinhos', 'daminhas_pajens')));

-- ------------------------------------------------------------------ papel liga e desliga o checklist
select pg_temp.como(:'ana', 'ana@x.com') \g /dev/null
set role authenticated;
insert into convites_familia (evento_id, nome) values (:'ev', 'Cortejo') returning id as cv \gset
insert into pessoas (evento_id, convite_id, nome) values (:'ev', :'cv', 'Gil') returning id as gil \gset
insert into pessoas (evento_id, convite_id, nome) values (:'ev', :'cv', 'Rita') returning id as rita \gset
insert into pessoas (evento_id, convite_id, nome, faixa) values (:'ev', :'cv', 'Lia', 'crianca') returning id as lia \gset
insert into pessoa_papeis (pessoa_id, evento_id, papel) values (:'gil', :'ev', 'padrinho');
select pg_temp.ok('primeiro padrinho liga a tag e traz as 5 tarefas dos padrinhos',
  exists (select 1 from evento_tags where evento_id = :'ev' and tag = 'tem_padrinhos')
  and (select count(*) = 5 from tarefas t join tarefa_modelos m on m.id = t.modelo_id where t.evento_id = :'ev' and m.pacote = 'padrinhos'));
insert into pessoa_papeis (pessoa_id, evento_id, papel) values (:'rita', :'ev', 'madrinha'), (:'gil', :'ev', 'testemunha');
select pg_temp.ok('madrinha e uma pessoa com dois papéis não duplicam nada; testemunha não traz checklist',
  (select count(*) = 5 from tarefas t join tarefa_modelos m on m.id = t.modelo_id where t.evento_id = :'ev' and m.pacote = 'padrinhos')
  and (select count(*) = 2 from pessoa_papeis where pessoa_id = :'gil'));
update tarefas set titulo = 'Convite dos padrinhos (caixa)'
 where evento_id = :'ev' and modelo_id = (select id from tarefa_modelos where codigo = 'pad_convidar');
delete from pessoa_papeis where pessoa_id = :'gil' and papel = 'padrinho';
select pg_temp.ok('com a madrinha ainda marcada, o checklist fica',
  (select count(*) = 5 from tarefas t join tarefa_modelos m on m.id = t.modelo_id where t.evento_id = :'ev' and m.pacote = 'padrinhos'));
delete from pessoa_papeis where pessoa_id = :'rita';
select pg_temp.ok('sem o último padrinho: tag e checklist saem, a tarefa editada fica',
  not exists (select 1 from evento_tags where evento_id = :'ev' and tag = 'tem_padrinhos')
  and not exists (select 1 from evento_pacotes where evento_id = :'ev' and pacote = 'padrinhos')
  and (select count(*) = 1 and bool_and(t.titulo = 'Convite dos padrinhos (caixa)')
         from tarefas t join tarefa_modelos m on m.id = t.modelo_id where t.evento_id = :'ev' and m.pacote = 'padrinhos'));

insert into pessoa_papeis (pessoa_id, evento_id, papel) values (:'lia', :'ev', 'daminha');
select pg_temp.ok('daminha traz as 5 tarefas das crianças',
  (select count(*) = 5 from tarefas t join tarefa_modelos m on m.id = t.modelo_id where t.evento_id = :'ev' and m.pacote = 'daminhas_pajens'));
-- o questionário de estilo não apaga a tag automática nem aceita recebê-la
select criadas from definir_tags(:'ev', array['noite']) \g /dev/null
select pg_temp.ok('salvar o estilo mantém a tag das crianças e o checklist',
  exists (select 1 from evento_tags where evento_id = :'ev' and tag = 'tem_daminhas_pajens')
  and exists (select 1 from evento_tags where evento_id = :'ev' and tag = 'noite')
  and exists (select 1 from evento_pacotes where evento_id = :'ev' and pacote = 'daminhas_pajens'));
select pg_temp.ok('o estilo não liga tag automática à mão',
  pg_temp.erro(format($$select * from definir_tags(%L, array['tem_padrinhos'])$$, :'ev')) = 'P0001');
select saem from previa_tags(:'ev', array[]::text[]) \gset
select pg_temp.ok('prévia do estilo não conta as tarefas dos papéis como saindo', :saem = 2);
select criadas from definir_tags(:'ev', array[]::text[]) \g /dev/null
delete from pessoas where id = :'lia';
select pg_temp.ok('excluir a única daminha (cascata) tira o checklist das crianças',
  not exists (select 1 from evento_pacotes where evento_id = :'ev' and pacote = 'daminhas_pajens')
  and not exists (select 1 from tarefas t join tarefa_modelos m on m.id = t.modelo_id where t.evento_id = :'ev' and m.pacote = 'daminhas_pajens'));
select pg_temp.ok('papel só da lista',
  pg_temp.erro(format($$insert into pessoa_papeis (pessoa_id, evento_id, papel) values (%L, %L, 'florista')$$, :'gil', :'ev')) = 'pessoa_papeis_papel_check');
reset role;

-- ------------------------------------------------------------------ outro casal
select pg_temp.como(:'carla', 'carla@x.com') \g /dev/null
set role authenticated;
select pg_temp.ok('Carla não lê os papéis da Ana', pg_temp.linhas('select * from pessoa_papeis') = 0);
select pg_temp.ok('Carla não marca papel em convidado da Ana',
  pg_temp.erro(format($$insert into pessoa_papeis (pessoa_id, evento_id, papel) values (%L, %L, 'padrinho')$$, :'gil', :'ev')) in ('42501', 'P0001')
  and pg_temp.erro(format($$insert into pessoa_papeis (pessoa_id, evento_id, papel) values (%L, %L, 'padrinho')$$, :'gil', :'carla_ev')) = 'P0001');
delete from pessoa_papeis;
reset role;
select pg_temp.ok('...conferindo como superusuário: o papel de testemunha do Gil intacto',
  exists (select 1 from pessoa_papeis where pessoa_id = :'gil' and papel = 'testemunha'));
set role anon;
select pg_temp.ok('anônimo não acessa papéis', pg_temp.erro('select * from pessoa_papeis') = '42501');
reset role;
-- apagar o casamento inteiro com papéis marcados não quebra
-- (numa transação desfeita no fim: os próximos arquivos de teste usam o casamento da Ana)
begin;
insert into pessoa_papeis (pessoa_id, evento_id, papel) values (:'gil', :'ev', 'padrinho');
delete from eventos where id = :'ev';
select pg_temp.ok('apagar o casamento com padrinhos marcados não quebra', not exists (select 1 from eventos where id = :'ev'));
rollback;
