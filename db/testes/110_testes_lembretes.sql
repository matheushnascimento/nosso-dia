-- Testes do M4 · #64 lembretes por e-mail (rodada C).
\ir _ajudantes.sql
select id as ev from eventos where nome_exibicao = 'Ana & Bruno' \gset
select id as carla_ev from eventos where nome_exibicao = 'Carla & Davi' \gset
\set ana   '00000000-0000-0000-0000-00000000000a'
\set carla '00000000-0000-0000-0000-00000000000c'
\set bruno '00000000-0000-0000-0000-00000000000b'
-- (Bruno já é membro do casamento da Ana nos dados de teste)

-- dados de Ana: parcelas (vencida, vence em 3 dias, vence em 20, paga) e tarefas atrasadas (dela, sem responsável, de outro)
insert into fornecedores (evento_id, categoria, nome, status, valor_contratado_centavos)
  values (:'ev', 'buffet', 'Buffet Lembrete', 'contratado', 400) returning id as fa \gset
insert into parcelas (evento_id, fornecedor_id, numero, valor_centavos, vencimento, paga_em) values
  (:'ev', :'fa', 0, 100, current_date - 2, null),
  (:'ev', :'fa', 1, 100, current_date + 3, null),
  (:'ev', :'fa', 2, 100, current_date + 20, null),
  (:'ev', :'fa', 3, 100, current_date + 1, current_date);
update tarefas set status = 'concluida' where evento_id in (:'ev', :'carla_ev');
insert into tarefas (evento_id, titulo, prazo_fixo, responsavel, criado_em) values
  (:'ev', 'Atrasada da Ana', current_date - 5, :'ana', now() - interval '30 days'),
  (:'ev', 'Atrasada sem responsável', current_date - 1, null, now() - interval '30 days'),
  (:'ev', 'Atrasada do Bruno', current_date - 1, :'bruno', now() - interval '30 days'),
  (:'ev', 'Criada já atrasada (começar agora)', current_date - 3, null, now());
insert into tarefas (evento_id, titulo, prazo_fixo, criado_em) values (:'carla_ev', 'Atrasada da Carla', current_date - 1, now() - interval '30 days');

select pg_temp.ok('Ana: parcela vencida e a que vence em 3 dias (não a de 20 dias nem a paga)',
  (select string_agg(titulo, ' | ' order by data) from lembretes_do_dia(current_date) where usuario_id = :'ana' and tipo = 'parcela')
  = 'Buffet Lembrete · entrada | Buffet Lembrete · parcela 1/3');
select pg_temp.ok('Ana: tarefas atrasadas dela e sem responsável (não as do Bruno nem as de "começar agora")',
  (select string_agg(titulo, ' | ' order by titulo) from lembretes_do_dia(current_date) where usuario_id = :'ana' and tipo = 'tarefa')
  = 'Atrasada da Ana | Atrasada sem responsável');
select pg_temp.ok('Bruno: as mesmas parcelas, a tarefa dele e a sem responsável',
  (select count(*) from lembretes_do_dia(current_date) where usuario_id = :'bruno' and tipo = 'parcela') = 2
  and (select string_agg(titulo, ' | ' order by titulo) from lembretes_do_dia(current_date) where usuario_id = :'bruno' and tipo = 'tarefa')
      = 'Atrasada do Bruno | Atrasada sem responsável');
select pg_temp.ok('Carla recebe só o do casamento dela, com e-mail e nome',
  (select array_agg(distinct evento) = '{"Carla & Davi"}' and bool_and(email = 'carla@x.com') from lembretes_do_dia(current_date) where usuario_id = :'carla'));

-- desligar
select pg_temp.como(:'ana', 'ana@x.com') \g /dev/null
set role authenticated;
update perfis set lembretes_email = false where id = :'ana';
update perfis set lembretes_email = false where id = :'carla';
reset role;
select pg_temp.ok('Ana desliga os próprios lembretes e some da lista; não desliga os da Carla',
  not exists (select 1 from lembretes_do_dia(current_date) where usuario_id = :'ana')
  and exists (select 1 from lembretes_do_dia(current_date) where usuario_id = :'carla'));
update perfis set lembretes_email = true where id = :'ana';

-- envio só uma vez por dia
select pg_temp.ok('marcar o envio: primeira vez sim, segunda não; outro dia pode',
  marcar_lembrete(:'ana', current_date) and not marcar_lembrete(:'ana', current_date) and marcar_lembrete(:'ana', current_date + 1));
select desmarcar_lembrete(:'ana', current_date) \g /dev/null
select pg_temp.ok('desmarcar (envio falhou) libera o dia', marcar_lembrete(:'ana', current_date));

-- ninguém de fora usa as funções nem a tabela
select pg_temp.como(:'ana', 'ana@x.com') \g /dev/null
set role authenticated;
select pg_temp.ok('usuário logado não chama as funções nem lê os envios',
  pg_temp.erro('select * from lembretes_do_dia(current_date)') = '42501'
  and pg_temp.erro(format('select marcar_lembrete(%L, current_date + 5)', :'ana')) = '42501'
  and pg_temp.erro(format('select desmarcar_lembrete(%L, current_date)', :'ana')) = '42501'
  and pg_temp.erro('select * from lembretes_enviados') = '42501');
reset role;
set role anon;
select pg_temp.ok('anônimo também não', pg_temp.erro('select * from lembretes_do_dia(current_date)') = '42501');
reset role;
delete from fornecedores where id = :'fa';
