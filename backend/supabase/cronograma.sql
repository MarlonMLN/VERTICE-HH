-- VÉRTICE: cronograma da obra importado do Excel (MS Project / Primavera P6), um por conta.
-- O técnico importa e vê o dele; o administrador (e o cliente, só leitura) vê o de todas as contas.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

create table if not exists public.cronogramas (
  id uuid primary key references public.perfis(id) on delete cascade,  -- a conta dona do cronograma
  dados jsonb not null default '{}'::jsonb,                              -- {arquivo, colunas, limites, atividades: [...]}
  autor uuid default auth.uid(),
  importado_em timestamptz not null default now()
);
alter table public.cronogramas enable row level security;

drop policy if exists ler on public.cronogramas;
create policy ler on public.cronogramas for select to authenticated using (
  id = auth.uid() or public.eh_admin()
  or exists (select 1 from public.perfis p where p.id = auth.uid() and p.papel in ('cliente', 'producao', 'qualidade', 'medicao') and p.ativo));
drop policy if exists inserir on public.cronogramas;
create policy inserir on public.cronogramas for insert to authenticated
  with check ((id = auth.uid() or public.eh_admin()) and public.conta_ativa());
drop policy if exists alterar on public.cronogramas;
create policy alterar on public.cronogramas for update to authenticated
  using (id = auth.uid() or public.eh_admin()) with check ((id = auth.uid() or public.eh_admin()) and public.conta_ativa());
grant select, insert, update on public.cronogramas to authenticated;

notify pgrst, 'reload schema';
