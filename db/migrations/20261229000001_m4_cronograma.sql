-- =============================================================================
-- Nosso Dia · M4 · #66 Cronograma do dia D
-- =============================================================================
-- O dia do casamento hora a hora: cada item tem horário, o que acontece, local e quem cuida (uma pessoa,
-- em texto livre, e/ou um fornecedor do casamento). O modelo inicial é montado no app
-- (src/lib/cronograma.ts) a partir dos horários da cerimônia e da festa; `modelo` guarda a chave do item
-- de origem, para não duplicar se o modelo for aplicado de novo.
-- Horários antes das 5h contam como madrugada, depois da festa (a ordenação fica no app).
-- =============================================================================

create table public.cronograma_itens (
  id            uuid primary key default gen_random_uuid(),
  evento_id     uuid not null references public.eventos (id) on delete cascade,
  horario       time not null,
  titulo        text not null check (char_length(btrim(titulo)) between 1 and 140),
  local         text check (char_length(local) <= 120),
  responsavel   text check (char_length(responsavel) <= 80),
  fornecedor_id uuid references public.fornecedores (id) on delete set null,
  notas         text check (char_length(notas) <= 1000),
  modelo        text check (modelo ~ '^[a-z0-9_]{1,40}$'),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (evento_id, modelo)
);

create index cronograma_itens_evento_idx on public.cronograma_itens (evento_id, horario);
create index cronograma_itens_fornecedor_idx on public.cronograma_itens (fornecedor_id) where fornecedor_id is not null;

create trigger cronograma_itens_atualizado_em
  before update on public.cronograma_itens
  for each row execute function public.tg_set_atualizado_em();

-- -----------------------------------------------------------------------------
-- Regras: o fornecedor é do mesmo casamento; o item não troca de casamento
-- -----------------------------------------------------------------------------
create or replace function public.tg_cronograma_itens_regras()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.fornecedor_id is not null
     and not exists (select 1 from public.fornecedores f where f.id = new.fornecedor_id and f.evento_id = new.evento_id) then
    raise exception 'Esse fornecedor não é deste casamento.' using errcode = 'P0001', hint = 'fornecedor_de_outro_evento';
  end if;
  if tg_op = 'UPDATE' and new.evento_id is distinct from old.evento_id then
    raise exception 'O item não muda de casamento.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger cronograma_itens_regras
  before insert or update on public.cronograma_itens
  for each row execute function public.tg_cronograma_itens_regras();

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.cronograma_itens enable row level security;
revoke all on public.cronograma_itens from anon;
grant select, insert, update, delete on public.cronograma_itens to authenticated;

create policy cronograma_itens_select on public.cronograma_itens
  for select to authenticated using (public.eh_membro(evento_id));
create policy cronograma_itens_insert on public.cronograma_itens
  for insert to authenticated with check (public.eh_membro(evento_id));
create policy cronograma_itens_update on public.cronograma_itens
  for update to authenticated using (public.eh_membro(evento_id)) with check (public.eh_membro(evento_id));
create policy cronograma_itens_delete on public.cronograma_itens
  for delete to authenticated using (public.eh_membro(evento_id));
