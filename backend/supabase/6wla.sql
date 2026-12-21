-- VÉRTICE: ferramenta 6WLA (Six Week Lookahead), 18/11/2026.
-- Uma tabela para tudo do 6WLA: tipo "check" (análise de restrições 6M+S de uma atividade), "acao" (plano de ação),
-- "base" (atividades importadas da planilha 6WLA) e "config" (data de status).
-- Todas as contas ativas leem (inclusive o cliente); administrador e técnicos gravam; o cliente só visualiza.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

create table if not exists public.wla_itens (
  id text primary key,
  tipo text not null check (tipo in ('check', 'acao', 'base', 'config')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists wla_itens_tipo on public.wla_itens (tipo);
alter table public.wla_itens enable row level security;

drop policy if exists ler on public.wla_itens;
create policy ler on public.wla_itens for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.wla_itens;
create policy inserir on public.wla_itens for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.wla_itens;
create policy alterar on public.wla_itens for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.wla_itens;
create policy apagar on public.wla_itens for delete to authenticated using (public.conta_ativa());
grant select, insert, update, delete on public.wla_itens to authenticated;

notify pgrst, 'reload schema';
