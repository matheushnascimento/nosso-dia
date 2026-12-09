-- =============================================================================
-- Nosso Dia · M4 · #64 Lembretes por e-mail
-- =============================================================================
-- Um e-mail por dia, de manhã, para cada membro: parcelas em aberto que vencem nos próximos dias (e as vencidas)
-- e tarefas atrasadas dele ou sem responsável. Quem chama é o cron da Vercel, sem usuário logado; por isso o
-- acesso é por duas funções estreitas, que só a conexão do próprio app executa (nunca authenticated nem anon).
-- =============================================================================

-- cada membro pode desligar os próprios lembretes (Configurações)
alter table public.perfis add column lembretes_email boolean not null default true;
grant update (lembretes_email) on public.perfis to authenticated;

-- um registro por pessoa e dia: é o que impede dois e-mails no mesmo dia
create table public.lembretes_enviados (
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  dia        date not null,
  enviado_em timestamptz not null default now(),
  primary key (usuario_id, dia)
);
alter table public.lembretes_enviados enable row level security;
revoke all on public.lembretes_enviados from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- O que lembrar hoje (uma linha por item, para cada membro com os lembretes ligados)
-- -----------------------------------------------------------------------------
create or replace function public.lembretes_do_dia(p_hoje date, p_dias integer default 7)
returns table (
  usuario_id     uuid,
  email          text,
  nome           text,
  evento         text,
  tipo           text,     -- 'parcela' | 'tarefa'
  titulo         text,
  valor_centavos bigint,   -- só parcelas
  data           date,     -- vencimento ou prazo
  item_id        uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.usuario_id, u.email, pf.nome, e.nome_exibicao, 'parcela',
         f.nome || case
           when pa.numero = 0 then ' · entrada'
           else ' · parcela ' || pa.numero || '/' ||
                (select count(*) from public.parcelas q where q.fornecedor_id = pa.fornecedor_id and q.numero > 0)
         end,
         pa.valor_centavos, pa.vencimento, pa.id
    from public.parcelas pa
    join public.fornecedores f on f.id = pa.fornecedor_id
    join public.eventos e      on e.id = pa.evento_id
    join public.membros m      on m.evento_id = pa.evento_id
    join public.perfis pf      on pf.id = m.usuario_id
    join auth.users u          on u.id = m.usuario_id
   where pa.paga_em is null
     and pa.vencimento <= p_hoje + p_dias
     and pf.lembretes_email
  union all
  select m.usuario_id, u.email, pf.nome, e.nome_exibicao, 'tarefa', t.titulo, null, t.prazo_efetivo, t.id
    from public.tarefas_com_prazo t
    join public.eventos e on e.id = t.evento_id
    join public.membros m on m.evento_id = t.evento_id
    join public.perfis pf on pf.id = m.usuario_id
    join auth.users u     on u.id = m.usuario_id
   where t.status = 'pendente'
     and (t.responsavel is null or t.responsavel = m.usuario_id)
     and public.grupo_tarefa(t.status, t.prazo_efetivo, (t.criado_em at time zone e.fuso)::date, p_hoje) = 'atrasadas'
     and pf.lembretes_email
   order by 1, 5, 8, 6;
$$;

-- -----------------------------------------------------------------------------
-- Registro do envio: true se ainda não tinha sido enviado hoje (e agora fica marcado)
-- -----------------------------------------------------------------------------
create or replace function public.marcar_lembrete(p_usuario uuid, p_dia date)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  with novo as (
    insert into public.lembretes_enviados (usuario_id, dia) values (p_usuario, p_dia)
    on conflict do nothing
    returning 1
  )
  select exists (select 1 from novo);
$$;

-- se o envio falhou, libera o dia para a próxima tentativa
create or replace function public.desmarcar_lembrete(p_usuario uuid, p_dia date)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.lembretes_enviados where usuario_id = p_usuario and dia = p_dia;
$$;

revoke execute on function public.lembretes_do_dia(date, integer) from public, anon, authenticated;
revoke execute on function public.marcar_lembrete(uuid, date) from public, anon, authenticated;
revoke execute on function public.desmarcar_lembrete(uuid, date) from public, anon, authenticated;
