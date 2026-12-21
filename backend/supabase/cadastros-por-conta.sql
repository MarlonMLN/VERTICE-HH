-- VÉRTICE: cadastros e configurações de cada conta (efetivo, listas, capacidade, cabeçalho dos relatórios).
-- Cada conta vê e altera só os seus; o administrador vê e altera os de todas.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

-- Alterações feitas no web. O tablet da conta (usuario_id) aplica na sincronização.
create table if not exists public.cadastros_web (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis(id) on delete cascade,
  tabela text not null,
  registro_id text not null,
  dados jsonb,
  autor uuid default auth.uid(),
  editado_em timestamptz not null default now()
);
create index if not exists cadastros_web_conta on public.cadastros_web (usuario_id, editado_em);
alter table public.cadastros_web enable row level security;
drop policy if exists ler on public.cadastros_web;
create policy ler on public.cadastros_web for select to authenticated using (usuario_id = auth.uid() or public.eh_admin());
drop policy if exists inserir on public.cadastros_web;
create policy inserir on public.cadastros_web for insert to authenticated
  with check ((usuario_id = auth.uid() or public.eh_admin()) and public.conta_ativa());
grant select, insert on public.cadastros_web to authenticated;

-- Cada conta é independente: espelho do tablet, PDFs enviados pelo web e páginas pintadas
-- só a própria conta lê; o administrador lê de todas.
drop policy if exists ler on public.espelho;
create policy ler on public.espelho for select to authenticated using (usuario_id = auth.uid() or public.eh_admin());
drop policy if exists ler on public.projetos_web;
create policy ler on public.projetos_web for select to authenticated using (usuario_id = auth.uid() or public.eh_admin());
drop policy if exists ler on public.paginas_pintadas;
create policy ler on public.paginas_pintadas for select to authenticated using (usuario_id = auth.uid() or public.eh_admin());

notify pgrst, 'reload schema';
