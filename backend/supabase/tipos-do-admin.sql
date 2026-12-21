-- =====================================================================================================================
-- Tipos de atividade do administrador para os técnicos (pedido do MARLON, 04/12/2026).
-- O técnico que cuida de duas disciplinas (ex.: EQUIPAMENTOS - PRÉDIO E CTs e CALDEIRARIA) não via o tipo
-- "CAL - CALDEIRARIA": o tipo foi incluído pelo administrador e fica na conta dele, que o técnico não podia ler.
--
-- Esta regra deixa o técnico LER só a lista de tipos de atividade das contas administrador (nada mais dos cadastros
-- delas). A tela mostra ao técnico os tipos do administrador das disciplinas dele (pela sigla, ex.: CAL, ELET.) e
-- os gerais (sem sigla de disciplina, ex.: AND.). Ele continua sem poder editar nem excluir tipos.
-- Rode antes do multi-empresa.sql (e rode o multi-empresa.sql de novo depois). Pode rodar mais de uma vez.
-- =====================================================================================================================

create or replace function public.conta_eh_admin(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = u and papel in ('admin', 'gerente'));
$$;
revoke execute on function public.conta_eh_admin(uuid) from public, anon;
grant execute on function public.conta_eh_admin(uuid) to authenticated;

drop policy if exists ler_tipos_admin on public.cadastros_web;
create policy ler_tipos_admin on public.cadastros_web for select to authenticated
  using (tabela = 'listas' and registro_id = 'tipos' and public.conta_eh_admin(usuario_id));

notify pgrst, 'reload schema';
