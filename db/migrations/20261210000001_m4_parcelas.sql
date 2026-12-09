-- =============================================================================
-- Nosso Dia · M4 · #63 Parcelas e pagamentos
-- =============================================================================
-- Cada fornecedor contratado pode ter parcelas: a entrada (número 0) e as vezes (1, 2, …), cada uma com valor,
-- vencimento e a data em que foi paga. A divisão do valor contratado é feita no app (src/lib/parcelas.ts), que
-- grava o plano inteiro de uma vez; aqui ficam as regras que valem para qualquer caminho.
-- =============================================================================

create table public.parcelas (
  id             uuid primary key default gen_random_uuid(),
  evento_id      uuid not null references public.eventos (id) on delete cascade,
  fornecedor_id  uuid not null references public.fornecedores (id) on delete cascade,
  numero         smallint not null check (numero between 0 and 120),  -- 0 = entrada
  valor_centavos bigint not null check (valor_centavos between 1 and 100000000000),
  vencimento     date not null,
  paga_em        date,
  paga_por       uuid references public.perfis (id) on delete set null,
  criado_em      timestamptz not null default now(),
  unique (fornecedor_id, numero)
);

create index parcelas_fornecedor_idx on public.parcelas (fornecedor_id, numero);
-- painel: próximos vencimentos e atrasados
create index parcelas_abertas_idx on public.parcelas (evento_id, vencimento) where paga_em is null;

-- -----------------------------------------------------------------------------
-- Regras: o fornecedor é do mesmo casamento e a parcela não troca de fornecedor
-- -----------------------------------------------------------------------------
create or replace function public.tg_parcelas_regras()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.fornecedores f where f.id = new.fornecedor_id and f.evento_id = new.evento_id) then
    raise exception 'Esse fornecedor não é deste casamento.' using errcode = 'P0001', hint = 'fornecedor_de_outro_evento';
  end if;
  if tg_op = 'UPDATE' and (new.evento_id, new.fornecedor_id) is distinct from (old.evento_id, old.fornecedor_id) then
    raise exception 'A parcela não muda de fornecedor.' using errcode = 'P0001';
  end if;
  if new.paga_em is null then
    new.paga_por := null;
  end if;
  return new;
end;
$$;

create trigger parcelas_regras
  before insert or update on public.parcelas
  for each row execute function public.tg_parcelas_regras();

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.parcelas enable row level security;
revoke all on public.parcelas from anon;
grant select, insert, update, delete on public.parcelas to authenticated;

create policy parcelas_select on public.parcelas
  for select to authenticated using (public.eh_membro(evento_id));
create policy parcelas_insert on public.parcelas
  for insert to authenticated with check (public.eh_membro(evento_id));
create policy parcelas_update on public.parcelas
  for update to authenticated using (public.eh_membro(evento_id)) with check (public.eh_membro(evento_id));
create policy parcelas_delete on public.parcelas
  for delete to authenticated using (public.eh_membro(evento_id));
