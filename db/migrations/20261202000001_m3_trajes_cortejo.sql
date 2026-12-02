-- =============================================================================
-- Nosso Dia · M3 · #49 Trajes do cortejo: orientação por papel, situação de cada pessoa e ordem de entrada
-- =============================================================================
-- Cortejo = quem tem papel de padrinho, madrinha, daminha ou pajem (testemunha do civil fica de fora).
-- A situação do traje e a posição na entrada ficam na própria linha de pessoa_papeis.
-- =============================================================================

create type public.situacao_traje as enum ('pendente', 'avisada', 'providenciou', 'provou');

alter table public.pessoa_papeis
  add column traje          public.situacao_traje not null default 'pendente',
  -- posição na entrada; sem posição, vai para o fim (na ordem em que o papel foi marcado)
  add column ordem          integer,
  -- entra junto com a pessoa anterior (ex.: o casal de padrinhos)
  add column junto_anterior boolean not null default false,
  -- o que leva ou um lembrete para a entrada (ex.: "leva as alianças")
  add column nota_entrada   text check (char_length(nota_entrada) <= 120);

-- -----------------------------------------------------------------------------
-- Orientação de traje por papel
-- -----------------------------------------------------------------------------
create table public.cortejo_orientacoes (
  evento_id     uuid not null references public.eventos (id) on delete cascade,
  papel         text not null check (papel in ('padrinho', 'madrinha', 'daminha', 'pajem')),
  cor           text check (char_length(cor) <= 80),
  tecido        text check (char_length(tecido) <= 80),
  referencia    text check (referencia ~ '^https?://[^\s/$.?#][^\s]*$' and char_length(referencia) <= 2000),
  observacao    text check (char_length(observacao) <= 1000),
  atualizado_em timestamptz not null default now(),
  primary key (evento_id, papel)
);

create trigger cortejo_orientacoes_atualizado_em
  before update on public.cortejo_orientacoes
  for each row execute function public.tg_set_atualizado_em();

alter table public.cortejo_orientacoes enable row level security;
revoke all on public.cortejo_orientacoes from anon;
grant select, insert, update, delete on public.cortejo_orientacoes to authenticated;

create policy cortejo_orientacoes_select on public.cortejo_orientacoes
  for select to authenticated using (public.eh_membro(evento_id));
create policy cortejo_orientacoes_insert on public.cortejo_orientacoes
  for insert to authenticated with check (public.eh_membro(evento_id));
create policy cortejo_orientacoes_update on public.cortejo_orientacoes
  for update to authenticated using (public.eh_membro(evento_id)) with check (public.eh_membro(evento_id));
create policy cortejo_orientacoes_delete on public.cortejo_orientacoes
  for delete to authenticated using (public.eh_membro(evento_id));

-- -----------------------------------------------------------------------------
-- Tarefas que levam à página do cortejo
-- -----------------------------------------------------------------------------
-- "Ordem de entrada do cortejo" (roteiros de cerimônia do M1): o link vale também nas tarefas que já existem,
-- porque é lido do item do catálogo
update public.tarefa_modelo_subitens set link = '/convidados/cortejo' where texto = 'Ordem de entrada do cortejo';

insert into public.tarefa_modelo_subitens (modelo_id, texto, ordem, link)
select m.id, s.texto, 0, '/convidados/cortejo'
  from public.tarefa_modelos m
  join (values
    ('pad_traje', 'Anotar a orientação e acompanhar cada um'),
    ('dp_roupa',  'Anotar a orientação e acompanhar cada criança'),
    ('dp_funcao', 'Anotar na ordem de entrada')
  ) as s (codigo, texto) on s.codigo = m.codigo;

-- na sessão (não só na transação): o rodar.sh dos testes aplica sem transação
select set_config('nosso_dia.sistema', '1', false);
insert into public.tarefa_subitens (tarefa_id, modelo_subitem_id, texto, ordem)
select t.id, s.id, s.texto, s.ordem
  from public.tarefas t
  join public.tarefa_modelos m on m.id = t.modelo_id and m.codigo in ('pad_traje', 'dp_roupa', 'dp_funcao')
  join public.tarefa_modelo_subitens s on s.modelo_id = m.id and s.link = '/convidados/cortejo'
 where t.status = 'pendente';
select set_config('nosso_dia.sistema', '', false);
