-- VÉRTICE: configurações da obra que valem para TODAS as contas (pedido do MARLON, 06/12/2026).
-- Primeiro uso: "coresNiveisSemanal" = fundo e fonte dos resumos N1, N2 e N3 da Programação semanal
-- (Programação › Configurações › Cores dos níveis). Cada gravação é uma linha nova (id único) com a chave da
-- configuração; vale a mais nova de cada chave. Assim cada obra tem as suas, sem uma esbarrar na outra.
-- Todas as contas ativas leem (inclusive cliente e só visualização); só o administrador grava.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). DEPOIS rode o multi-empresa.sql de novo
-- (ele põe empresa e obra nesta tabela nova, para cada obra ter as próprias cores).

create or replace function public.conta_leitura() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

create table if not exists public.config_obra (
  id text primary key,
  chave text not null default '',
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
alter table public.config_obra add column if not exists chave text not null default '';
create index if not exists config_obra_chave on public.config_obra (chave, atualizado_em);
alter table public.config_obra enable row level security;

drop policy if exists ler on public.config_obra;
create policy ler on public.config_obra for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.config_obra;
create policy inserir on public.config_obra for insert to authenticated with check (public.eh_admin());
drop policy if exists alterar on public.config_obra;
create policy alterar on public.config_obra for update to authenticated using (public.eh_admin()) with check (public.eh_admin());
drop policy if exists apagar on public.config_obra;
create policy apagar on public.config_obra for delete to authenticated using (public.eh_admin());
grant select, insert, update, delete on public.config_obra to authenticated;

notify pgrst, 'reload schema';
