-- =============================================================================
-- Nosso Dia · M3 · #50 Lembrancinhas
-- =============================================================================
-- Checklist automático (quem não quiser lembrancinha exclui as tarefas) e a quantidade na calculadora (#47):
-- por pessoa (adultos e crianças) ou por convite (família), mais uma margem.
-- =============================================================================

alter table public.calculadora_parametros
  add column lembrancinha_por        text     not null default 'pessoa' check (lembrancinha_por in ('pessoa', 'convite')),
  add column lembrancinha_margem_pct smallint not null default 5 check (lembrancinha_margem_pct between 0 and 50);

insert into public.pacotes (codigo, nome, descricao, automatico, ordem) values
  ('lembrancinhas', 'Lembrancinhas', 'Escolher, encomendar na quantidade certa e combinar a entrega.', true, 32);

insert into public.tarefa_modelos (codigo, pacote, titulo, descricao, categoria, offset_dias, ordem) values
  ('lem_escolher', 'lembrancinhas', 'Escolher a lembrancinha',
   'Se não quiserem lembrancinha, podem excluir as tarefas daqui.',
   'convidados', -150, 137),
  ('lem_encomendar', 'lembrancinhas', 'Encomendar as lembrancinhas',
   'A calculadora mostra a quantidade pelos confirmados, por pessoa ou por convite, com uma margem.',
   'convidados', -75, 202),
  ('lem_conferir', 'lembrancinhas', 'Conferir as lembrancinhas recebidas',
   'Quantidade, nomes e datas nas tags, e se nada chegou quebrado.',
   'convidados', -14, 218),
  ('lem_entrega', 'lembrancinhas', 'Combinar onde ficam e quem entrega as lembrancinhas',
   'Numa mesa na saída, nas mesas dos convidados ou entregues por alguém. Avisem o cerimonial e o espaço.',
   'convidados', -7, 221);

insert into public.tarefa_modelo_subitens (modelo_id, texto, ordem, link)
select m.id, s.texto, s.ordem, s.link
  from public.tarefa_modelos m
  join (values
    ('lem_escolher', 'Por pessoa ou uma por família', 1, null),
    ('lem_escolher', 'Orçamento por unidade', 2, null),
    ('lem_escolher', 'Prazo de produção', 3, null),
    ('lem_encomendar', 'Ver a quantidade na calculadora', 1, '/convidados/calculadora'),
    ('lem_encomendar', 'Tag ou cartão com os nomes e a data', 2, null),
    ('lem_encomendar', 'Embalagem', 3, null),
    ('lem_entrega', 'Quem leva até o espaço', 1, null),
    ('lem_entrega', 'Onde ficam durante a festa', 2, null)
  ) as s (codigo, texto, ordem, link) on s.codigo = m.codigo;

select public._aplicar_pacote_em_todos('lembrancinhas');
