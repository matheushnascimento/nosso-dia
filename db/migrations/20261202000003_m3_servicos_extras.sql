-- =============================================================================
-- Nosso Dia · M3 · #51 Serviços extras: espaço kids, transporte e hospedagem
-- =============================================================================
-- Quem precisa de transporte ou hospedagem é marcado em cada convidado; os totais (e as crianças para o espaço
-- kids) aparecem na calculadora. No destination, as tarefas que já existem (#21) levam até lá: sem tarefas novas.
-- =============================================================================

alter table public.pessoas
  add column precisa_transporte boolean not null default false,
  add column precisa_hospedagem boolean not null default false;

insert into public.tarefa_modelo_subitens (modelo_id, texto, ordem, link)
select m.id, s.texto, 0, '/convidados/calculadora'
  from public.tarefa_modelos m
  join (values
    ('dst_hospedagem', 'Ver quantos precisam de hospedagem'),
    ('dst_transporte', 'Ver quantos precisam de transporte')
  ) as s (codigo, texto) on s.codigo = m.codigo;

-- na sessão (não só na transação): o rodar.sh dos testes aplica sem transação
select set_config('nosso_dia.sistema', '1', false);
insert into public.tarefa_subitens (tarefa_id, modelo_subitem_id, texto, ordem)
select t.id, s.id, s.texto, s.ordem
  from public.tarefas t
  join public.tarefa_modelos m on m.id = t.modelo_id and m.codigo in ('dst_hospedagem', 'dst_transporte')
  join public.tarefa_modelo_subitens s on s.modelo_id = m.id and s.link = '/convidados/calculadora'
 where t.status = 'pendente';
select set_config('nosso_dia.sistema', '', false);
