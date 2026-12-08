-- =============================================================================
-- Nosso Dia · M4 · #62 Contratos: arquivos dos fornecedores e checklist de cláusulas
-- =============================================================================
-- Os arquivos ficam num store PRIVADO da Vercel Blob (em desenvolvimento, numa pasta local); aqui fica só o
-- registro. O caminho sempre começa por eventos/<evento>/fornecedores/<fornecedor>/, conferido no banco.
-- O download passa por uma rota do app que lê este registro como o usuário (RLS) antes de servir o arquivo.
-- =============================================================================

create type public.tipo_arquivo as enum ('contrato', 'proposta', 'outro');

create table public.arquivos (
  id            uuid primary key default gen_random_uuid(),
  evento_id     uuid not null references public.eventos (id) on delete cascade,
  fornecedor_id uuid not null references public.fornecedores (id) on delete cascade,
  tipo          public.tipo_arquivo not null default 'contrato',
  nome          text not null check (char_length(btrim(nome)) between 1 and 200),
  caminho       text not null unique check (char_length(caminho) <= 400),
  tamanho       bigint not null check (tamanho between 1 and 20971520),  -- até 20 MB
  mime          text not null check (mime in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic')),
  criado_por    uuid references public.perfis (id) on delete set null,
  criado_em     timestamptz not null default now()
);

create index arquivos_fornecedor_idx on public.arquivos (fornecedor_id, criado_em);

-- itens do checklist de cláusulas marcados (a lista de itens fica em src/lib/contrato.ts)
create table public.contrato_revisao (
  fornecedor_id uuid not null references public.fornecedores (id) on delete cascade,
  evento_id     uuid not null references public.eventos (id) on delete cascade,
  item          text not null check (item ~ '^[a-z0-9_]{1,40}$'),
  marcado_em    timestamptz not null default now(),
  primary key (fornecedor_id, item)
);

-- -----------------------------------------------------------------------------
-- Regras: o fornecedor é do mesmo casamento; o caminho é da pasta dele
-- -----------------------------------------------------------------------------
create or replace function public.tg_arquivos_regras()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.fornecedores f where f.id = new.fornecedor_id and f.evento_id = new.evento_id) then
    raise exception 'Esse fornecedor não é deste casamento.' using errcode = 'P0001', hint = 'fornecedor_de_outro_evento';
  end if;
  if not starts_with(new.caminho, 'eventos/' || new.evento_id || '/fornecedores/' || new.fornecedor_id || '/') then
    raise exception 'Caminho de arquivo inválido.' using errcode = 'P0001', hint = 'caminho_invalido';
  end if;
  if tg_op = 'UPDATE' and (new.caminho, new.evento_id, new.fornecedor_id) is distinct from (old.caminho, old.evento_id, old.fornecedor_id) then
    raise exception 'O arquivo não muda de lugar.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger arquivos_regras
  before insert or update on public.arquivos
  for each row execute function public.tg_arquivos_regras();

create or replace function public.tg_contrato_revisao_regras()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.fornecedores f where f.id = new.fornecedor_id and f.evento_id = new.evento_id) then
    raise exception 'Esse fornecedor não é deste casamento.' using errcode = 'P0001', hint = 'fornecedor_de_outro_evento';
  end if;
  return new;
end;
$$;

create trigger contrato_revisao_regras
  before insert or update on public.contrato_revisao
  for each row execute function public.tg_contrato_revisao_regras();

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.arquivos enable row level security;
revoke all on public.arquivos from anon;
grant select, insert, update, delete on public.arquivos to authenticated;

create policy arquivos_select on public.arquivos
  for select to authenticated using (public.eh_membro(evento_id));
create policy arquivos_insert on public.arquivos
  for insert to authenticated with check (public.eh_membro(evento_id));
create policy arquivos_update on public.arquivos
  for update to authenticated using (public.eh_membro(evento_id)) with check (public.eh_membro(evento_id));
create policy arquivos_delete on public.arquivos
  for delete to authenticated using (public.eh_membro(evento_id));

alter table public.contrato_revisao enable row level security;
revoke all on public.contrato_revisao from anon;
grant select, insert, delete on public.contrato_revisao to authenticated;

create policy contrato_revisao_select on public.contrato_revisao
  for select to authenticated using (public.eh_membro(evento_id));
create policy contrato_revisao_insert on public.contrato_revisao
  for insert to authenticated with check (public.eh_membro(evento_id));
create policy contrato_revisao_delete on public.contrato_revisao
  for delete to authenticated using (public.eh_membro(evento_id));
