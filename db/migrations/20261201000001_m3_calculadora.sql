-- =============================================================================
-- Nosso Dia · M3 · #47 Calculadora a partir da lista de convidados
-- =============================================================================
-- O cálculo é feito no app (src/lib/calculadora.ts); aqui ficam só os parâmetros que o casal ajusta.
-- Sem linha, valem os padrões (os mesmos defaults das colunas).
-- =============================================================================

create table public.calculadora_parametros (
  evento_id             uuid primary key references public.eventos (id) on delete cascade,
  -- quanto dos pendentes entra na conta, além dos confirmados
  pendentes_pct         smallint not null default 80 check (pendentes_pct between 0 and 100),
  pessoas_por_mesa      smallint not null default 10 check (pessoas_por_mesa between 2 and 20),
  horas_festa           smallint not null default 5  check (horas_festa between 1 and 14),
  bebem_alcool_pct      smallint not null default 70 check (bebem_alcool_pct between 0 and 100),
  perfil_bebida         text     not null default 'moderado' check (perfil_bebida in ('leve', 'moderado', 'animado')),
  doces_por_pessoa      smallint not null default 4  check (doces_por_pessoa between 0 and 20),
  convidados_por_garcom smallint not null default 15 check (convidados_por_garcom between 5 and 40),
  atualizado_em         timestamptz not null default now()
);

create trigger calculadora_parametros_atualizado_em
  before update on public.calculadora_parametros
  for each row execute function public.tg_set_atualizado_em();

alter table public.calculadora_parametros enable row level security;
revoke all on public.calculadora_parametros from anon;
grant select, insert, update, delete on public.calculadora_parametros to authenticated;

create policy calculadora_parametros_select on public.calculadora_parametros
  for select to authenticated using (public.eh_membro(evento_id));
create policy calculadora_parametros_insert on public.calculadora_parametros
  for insert to authenticated with check (public.eh_membro(evento_id));
create policy calculadora_parametros_update on public.calculadora_parametros
  for update to authenticated using (public.eh_membro(evento_id)) with check (public.eh_membro(evento_id));
create policy calculadora_parametros_delete on public.calculadora_parametros
  for delete to authenticated using (public.eh_membro(evento_id));

-- -----------------------------------------------------------------------------
-- A tarefa "Estimar o consumo de bebidas" (#23) prometia a calculadora: agora aponta para ela.
-- -----------------------------------------------------------------------------
-- na sessão (não só na transação): o rodar.sh dos testes aplica sem transação
select set_config('nosso_dia.sistema', '1', false);

update public.tarefa_modelos
   set descricao = 'A calculadora em Convidados estima a partir da lista. Confiram com o fornecedor antes de fechar.'
 where codigo = 'beb_estimar';

-- tarefas que ninguém mexeu recebem o texto novo (concluídas e editadas ficam como estão)
update public.tarefas t
   set descricao = m.descricao
  from public.tarefa_modelos m
 where m.id = t.modelo_id and m.codigo = 'beb_estimar'
   and t.status = 'pendente' and not t.editada;

insert into public.tarefa_modelo_subitens (modelo_id, texto, ordem, link)
select id, 'Abrir a calculadora', 0, '/convidados/calculadora'
  from public.tarefa_modelos where codigo = 'beb_estimar';

-- o item novo também nas tarefas que já existem (pendentes)
insert into public.tarefa_subitens (tarefa_id, modelo_subitem_id, texto, ordem)
select t.id, s.id, s.texto, s.ordem
  from public.tarefas t
  join public.tarefa_modelos m on m.id = t.modelo_id and m.codigo = 'beb_estimar'
  join public.tarefa_modelo_subitens s on s.modelo_id = m.id and s.link = '/convidados/calculadora'
 where t.status = 'pendente';

select set_config('nosso_dia.sistema', '', false);
