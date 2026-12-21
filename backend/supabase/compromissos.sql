-- VÉRTICE: ferramenta Compromissos (26/11/2026).
-- Calendário dos compromissos da obra (reuniões, visitas, prazos), cada um com data, hora, local, participantes e link
-- da reunião do Teams. Uma linha por compromisso, com os campos em "dados" (título, data, início, fim, link, repetição…).
-- Quem vê: todas as contas ativas, menos os compromissos marcados como "Particular" (esses só quem criou vê).
-- Quem cria: todas as contas menos cliente e técnico de medição. Quem altera e apaga: quem criou ou o administrador.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). O script é independente: cria sozinho as funções que usa.

create or replace function public.conta_leitura() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;
create or replace function public.conta_ativa() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel not in ('cliente', 'medicao'));
$$;
create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'admin' and ativo);
$$;

create table if not exists public.compromissos (
  id text primary key,
  tipo text not null default 'compromisso' check (tipo in ('compromisso', 'config')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists compromissos_data on public.compromissos ((dados->>'data'));
alter table public.compromissos enable row level security;

drop policy if exists ler on public.compromissos;
create policy ler on public.compromissos for select to authenticated
  using (public.conta_leitura() and (coalesce(dados->>'privado', 'false') <> 'true' or autor = auth.uid()));
drop policy if exists inserir on public.compromissos;
create policy inserir on public.compromissos for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.compromissos;
create policy alterar on public.compromissos for update to authenticated
  using (public.conta_ativa() and (autor = auth.uid() or public.eh_admin())) with check (public.conta_ativa());
drop policy if exists apagar on public.compromissos;
create policy apagar on public.compromissos for delete to authenticated
  using (public.conta_ativa() and (autor = auth.uid() or public.eh_admin()));
grant select, insert, update, delete on public.compromissos to authenticated;

notify pgrst, 'reload schema';
