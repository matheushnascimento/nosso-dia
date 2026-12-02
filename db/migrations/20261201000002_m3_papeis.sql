-- =============================================================================
-- Nosso Dia · M3 · #48 Padrinhos, daminhas e pajens: papéis na pessoa e checklists por papel
-- =============================================================================
-- Papéis: padrinho, madrinha, daminha, pajem, testemunha (do civil). Uma pessoa pode ter mais de um.
-- Os checklists por papel reaproveitam os pacotes por tag (#20), com tags AUTOMÁTICAS: o banco as liga
-- quando alguém ganha o papel e desliga quando o último perde (trigger em pessoa_papeis). O questionário de
-- estilo (definir_tags) passa a ignorar essas tags: nem as recebe, nem as apaga.
--   tem_padrinhos       ← padrinho ou madrinha → pacote padrinhos
--   tem_daminhas_pajens ← daminha ou pajem     → pacote daminhas_pajens
--   testemunha: sem checklist novo; o civil (M1) já tem "Escolher as testemunhas".
-- "Escolher padrinhos e madrinhas" (M0) vai para o pacote automático cortejo: precisa existir antes de
-- haver qualquer padrinho e não pode sumir quando o último sai.
-- =============================================================================

alter table public.tags add column automatica boolean not null default false;

insert into public.tags (codigo, grupo, nome, descricao, ordem, automatica) values
  ('tem_padrinhos',       null, 'Tem padrinhos',          'Ligada quando alguém da lista é padrinho ou madrinha.', 90, true),
  ('tem_daminhas_pajens', null, 'Tem daminhas ou pajens', 'Ligada quando alguém da lista é daminha ou pajem.',     91, true);

-- -----------------------------------------------------------------------------
-- Papéis
-- -----------------------------------------------------------------------------
create table public.pessoa_papeis (
  pessoa_id uuid not null references public.pessoas (id) on delete cascade,
  evento_id uuid not null references public.eventos (id) on delete cascade,
  -- src/lib/convidados.ts · PAPEIS
  papel     text not null check (papel in ('padrinho', 'madrinha', 'daminha', 'pajem', 'testemunha')),
  criado_em timestamptz not null default now(),
  primary key (pessoa_id, papel)
);

create index pessoa_papeis_evento_idx on public.pessoa_papeis (evento_id, papel);

-- o papel é do mesmo casamento da pessoa (security invoker: com o RLS, pessoa de outro casal nem aparece)
create or replace function public.tg_pessoa_papeis_regras()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.pessoas p where p.id = new.pessoa_id and p.evento_id = new.evento_id) then
    raise exception 'Essa pessoa não é deste casamento.'
      using errcode = 'P0001', hint = 'pessoa_de_outro_evento';
  end if;
  return new;
end;
$$;

create trigger pessoa_papeis_regras
  before insert or update on public.pessoa_papeis
  for each row execute function public.tg_pessoa_papeis_regras();

alter table public.pessoa_papeis enable row level security;
revoke all on public.pessoa_papeis from anon;
grant select, insert, update, delete on public.pessoa_papeis to authenticated;

create policy pessoa_papeis_select on public.pessoa_papeis
  for select to authenticated using (public.eh_membro(evento_id));
create policy pessoa_papeis_insert on public.pessoa_papeis
  for insert to authenticated with check (public.eh_membro(evento_id));
create policy pessoa_papeis_update on public.pessoa_papeis
  for update to authenticated using (public.eh_membro(evento_id)) with check (public.eh_membro(evento_id));
create policy pessoa_papeis_delete on public.pessoa_papeis
  for delete to authenticated using (public.eh_membro(evento_id));

-- -----------------------------------------------------------------------------
-- Papéis → tags automáticas → pacotes
-- -----------------------------------------------------------------------------
create or replace function public._sincronizar_papeis(p_evento_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r        record;
  v_tem    boolean;
  v_estava boolean;
  v_pacote text;
begin
  -- evento sendo apagado (cascata): nada a fazer
  perform 1 from public.eventos where id = p_evento_id for update;
  if not found then
    return;
  end if;

  for r in
    select * from (values
      ('tem_padrinhos',       array['padrinho', 'madrinha']),
      ('tem_daminhas_pajens', array['daminha', 'pajem'])
    ) as v (tag, papeis)
  loop
    v_tem := exists (select 1 from public.pessoa_papeis where evento_id = p_evento_id and papel = any (r.papeis));
    v_estava := exists (select 1 from public.evento_tags where evento_id = p_evento_id and tag = r.tag);

    if v_tem and not v_estava then
      insert into public.evento_tags (evento_id, tag, definida_por) values (p_evento_id, r.tag, (select auth.uid()));
      for v_pacote in select codigo from public.pacotes where tag = r.tag and ativo order by ordem loop
        perform public._copiar_pacote(p_evento_id, v_pacote);
      end loop;
    elsif not v_tem and v_estava then
      delete from public.evento_tags where evento_id = p_evento_id and tag = r.tag;
      for v_pacote in
        select ep.pacote from public.evento_pacotes ep join public.pacotes p on p.codigo = ep.pacote
         where ep.evento_id = p_evento_id and p.tag = r.tag
      loop
        perform public._remover_pacote(p_evento_id, v_pacote);
      end loop;
    end if;
  end loop;
end;
$$;

revoke execute on function public._sincronizar_papeis(uuid) from public, anon, authenticated;

create or replace function public.tg_pessoa_papeis_sincronizar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._sincronizar_papeis(coalesce(new.evento_id, old.evento_id));
  return null;
end;
$$;

create trigger pessoa_papeis_sincronizar
  after insert or update or delete on public.pessoa_papeis
  for each row execute function public.tg_pessoa_papeis_sincronizar();

-- -----------------------------------------------------------------------------
-- O questionário de estilo não mexe nas tags automáticas (iguais à #20, fora isso)
-- -----------------------------------------------------------------------------
create or replace function public._normalizar_tags(p_tags text[])
returns text[]
language plpgsql
stable
set search_path = ''
as $$
declare
  v_tags text[] := coalesce(
    (select array_agg(distinct t order by t) from unnest(p_tags) t where t is not null), '{}');
begin
  if exists (
    select 1 from unnest(v_tags) t
     where not exists (select 1 from public.tags g where g.codigo = t and g.ativo and not g.automatica)
  ) then
    raise exception 'Tag desconhecida.' using errcode = 'P0001', hint = 'tag_inexistente';
  end if;
  return v_tags;
end;
$$;

create or replace function public.previa_tags(p_evento_id uuid, p_tags text[])
returns table (entram integer, saem integer, ficam integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tags text[];
begin
  if (select auth.uid()) is null or not public.eh_membro(p_evento_id) then
    raise exception 'Sem acesso a este casamento.' using errcode = '42501';
  end if;
  v_tags := public._normalizar_tags(p_tags);

  return query
  with ganhos as (
    select p.codigo from public.pacotes p
     where p.ativo and p.tag = any (v_tags)
       and not exists (select 1 from public.evento_pacotes ep where ep.evento_id = p_evento_id and ep.pacote = p.codigo)
  ),
  perdidos as (
    select ep.pacote as codigo from public.evento_pacotes ep
      join public.pacotes p on p.codigo = ep.pacote
      join public.tags g on g.codigo = p.tag and not g.automatica
     where ep.evento_id = p_evento_id and not (p.tag = any (v_tags))
  ),
  tarefas_perdidas as (
    select t.status, t.editada from public.tarefas t
      join public.tarefa_modelos m on m.id = t.modelo_id
     where t.evento_id = p_evento_id and m.pacote in (select codigo from perdidos)
  )
  select
    (select count(*) from public.tarefa_modelos m
      where m.ativo and m.pacote in (select codigo from ganhos)
        and not exists (select 1 from public.tarefas t where t.evento_id = p_evento_id and t.modelo_id = m.id)
        and not exists (
          select 1 from public.tarefas t join public.tarefa_modelos velho on velho.id = t.modelo_id
           where t.evento_id = p_evento_id and velho.codigo = any (m.substitui)))::integer,
    (select count(*) from tarefas_perdidas where status = 'pendente' and not editada)::integer,
    (select count(*) from tarefas_perdidas where status = 'concluida' or editada)::integer;
end;
$$;

create or replace function public.definir_tags(p_evento_id uuid, p_tags text[])
returns table (criadas integer, removidas integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := (select auth.uid());
  v_tags      text[];
  v_pacote    text;
  v_criadas   integer := 0;
  v_removidas integer := 0;
begin
  if v_uid is null or not public.eh_membro(p_evento_id) then
    raise exception 'Sem acesso a este casamento.' using errcode = '42501';
  end if;
  v_tags := public._normalizar_tags(p_tags);

  perform 1 from public.eventos where id = p_evento_id for update;  -- serializa mudanças concorrentes

  delete from public.evento_tags et
   using public.tags g
   where g.codigo = et.tag and not g.automatica
     and et.evento_id = p_evento_id and not (et.tag = any (v_tags));
  insert into public.evento_tags (evento_id, tag, definida_por)
  select p_evento_id, t, v_uid from unnest(v_tags) t
  on conflict (evento_id, tag) do nothing;

  for v_pacote in
    select ep.pacote from public.evento_pacotes ep
      join public.pacotes p on p.codigo = ep.pacote
      join public.tags g on g.codigo = p.tag and not g.automatica
     where ep.evento_id = p_evento_id and not (p.tag = any (v_tags))
  loop
    v_removidas := v_removidas + public._remover_pacote(p_evento_id, v_pacote);
  end loop;

  for v_pacote in
    select p.codigo from public.pacotes p where p.ativo and p.tag = any (v_tags) order by p.ordem, p.codigo
  loop
    v_criadas := v_criadas + public._copiar_pacote(p_evento_id, v_pacote);
  end loop;

  return query select v_criadas, v_removidas;
end;
$$;

-- -----------------------------------------------------------------------------
-- Conteúdo
-- -----------------------------------------------------------------------------
insert into public.pacotes (codigo, nome, descricao, automatico, tag, ordem) values
  ('cortejo',         'Cortejo',            'Quem entra com vocês: padrinhos, daminhas e pajens.',          true,  null,                  31),
  ('padrinhos',       'Padrinhos e madrinhas', 'Convite, grupo de avisos, traje, lembrança e horários.',     false, 'tem_padrinhos',       63),
  ('daminhas_pajens', 'Daminhas e pajens',  'Conversa com os pais, roupa, o que levam e ensaio da entrada.', false, 'tem_daminhas_pajens', 64);

insert into public.tarefa_modelos (codigo, pacote, titulo, descricao, categoria, offset_dias, ordem, substitui) values
  ('cor_escolher', 'cortejo', 'Escolher padrinhos e madrinhas',
   'Marquem cada um na lista de convidados: as tarefas dos padrinhos e das crianças aparecem sozinhas.',
   'cortejo', -240, 110, '{escolher_padrinhos}'),
  -- padrinhos
  ('pad_convidar', 'padrinhos', 'Fazer o convite aos padrinhos e madrinhas',
   'Muitos casais fazem um convite especial: uma caixa, uma carta ou um encontro.',
   'cortejo', -210, 112, '{}'),
  ('pad_grupo', 'padrinhos', 'Criar um grupo de avisos com os padrinhos',
   'Para combinar traje, horários, ensaio e despedidas sem repetir tudo para cada um.',
   'cortejo', -180, 113, '{}'),
  ('pad_traje', 'padrinhos', 'Combinar o traje dos padrinhos e madrinhas',
   'Cor, tecido e comprimento, com tempo para cada um comprar ou alugar.',
   'cortejo', -150, 140, '{}'),
  ('pad_lembranca', 'padrinhos', 'Escolher a lembrança dos padrinhos',
   'Um presente ou uma lembrança para agradecer. Encomendem com antecedência.',
   'cortejo', -60, 204, '{}'),
  ('pad_horarios', 'padrinhos', 'Passar aos padrinhos o horário e o local de chegada',
   'Onde se arrumar, a que horas chegar, o ensaio (se houver) e quem procurar no dia.',
   'cortejo', -7, 219, '{}'),
  -- daminhas e pajens
  ('dp_pais', 'daminhas_pajens', 'Conversar com os pais das daminhas e pajens',
   'Combinem roupa, quem paga, horário e quem acompanha a criança no dia.',
   'cortejo', -180, 114, '{}'),
  ('dp_roupa', 'daminhas_pajens', 'Providenciar a roupa das daminhas e pajens',
   'Deixem uma prova perto da data: criança cresce rápido.',
   'cortejo', -90, 141, '{}'),
  ('dp_funcao', 'daminhas_pajens', 'Definir o que cada criança leva na entrada',
   'Alianças, flores, placa ou pétalas. Com alianças de verdade, combinem quem guarda até a hora.',
   'cortejo', -60, 203, '{}'),
  ('dp_dia', 'daminhas_pajens', 'Separar um adulto responsável e um lanche para as crianças',
   'Alguém que não seja do cortejo para cuidar delas antes e depois da entrada.',
   'cortejo', -7, 220, '{}'),
  ('dp_ensaio', 'daminhas_pajens', 'Ensaiar a entrada com as crianças',
   'Um ensaio curto no local ajuda muito. Se não der, mostrem o caminho antes da cerimônia.',
   'cortejo', -2, 225, '{}');

insert into public.tarefa_modelo_subitens (modelo_id, texto, ordem, link)
select m.id, s.texto, s.ordem, s.link
  from public.tarefa_modelos m
  join (values
    ('cor_escolher', 'Padrinhos e madrinhas', 1, null),
    ('cor_escolher', 'Daminhas e pajens, se tiverem', 2, null),
    ('cor_escolher', 'Marcar cada um na lista de convidados', 3, '/convidados'),
    ('pad_horarios', 'Local e horário para se arrumar', 1, null),
    ('pad_horarios', 'Horário de chegada à cerimônia', 2, null),
    ('pad_horarios', 'Ordem de entrada', 3, null)
  ) as s (codigo, texto, ordem, link) on s.codigo = m.codigo;

update public.tarefa_modelos set ativo = false where codigo = 'escolher_padrinhos';

-- "Escolher as testemunhas" (civil) aponta para a lista, onde agora se marca o papel
insert into public.tarefa_modelo_subitens (modelo_id, texto, ordem, link)
select id, 'Marcar as testemunhas na lista de convidados', 0, '/convidados'
  from public.tarefa_modelos where codigo = 'cv_testemunhas';

-- na sessão (não só na transação): o rodar.sh dos testes aplica sem transação
select set_config('nosso_dia.sistema', '1', false);
insert into public.tarefa_subitens (tarefa_id, modelo_subitem_id, texto, ordem)
select t.id, s.id, s.texto, s.ordem
  from public.tarefas t
  join public.tarefa_modelos m on m.id = t.modelo_id and m.codigo = 'cv_testemunhas'
  join public.tarefa_modelo_subitens s on s.modelo_id = m.id and s.link = '/convidados'
 where t.status = 'pendente';
select set_config('nosso_dia.sistema', '', false);

-- o cortejo vai para todos os casamentos (absorve "Escolher padrinhos e madrinhas" do M0 sem duplicar)
select public._aplicar_pacote_em_todos('cortejo');
