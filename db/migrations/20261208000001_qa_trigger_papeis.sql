-- =============================================================================
-- Nosso Dia · QA (#70) · sincronizar papéis só quando o papel muda
-- =============================================================================
-- O trigger da #48 rodava em QUALQUER update de pessoa_papeis: mudar a ordem de entrada, o traje ou a nota (#49)
-- travava o casamento e refazia a conferência dos checklists, uma vez por linha. Agora só em insert, delete e
-- update das colunas que mudam o papel.
-- =============================================================================

drop trigger pessoa_papeis_sincronizar on public.pessoa_papeis;

create trigger pessoa_papeis_sincronizar
  after insert or delete or update of papel, evento_id, pessoa_id on public.pessoa_papeis
  for each row execute function public.tg_pessoa_papeis_sincronizar();
