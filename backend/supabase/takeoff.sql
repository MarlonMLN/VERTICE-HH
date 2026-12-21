-- VÉRTICE: ferramenta Take Off (21/11/2026).
-- Tabela takeoff_itens: um registro por item do take-off ("i:<ID ÚNICO>", campos em "dados": PQ, quantidades, etapas
-- executadas com data, valores medidos, histórico), mais a PQ contratual ("pq"), a configuração ("cfg": TAC vigente, BMs),
-- as semanas fechadas ("sem:...") e os itens fora do escopo ("fe:...").
-- Lê: qualquer conta ativa. Grava: conta ativa que não é cliente. Apaga: só o administrador.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Precisa do conta-cliente.sql já rodado.
create table if not exists public.takeoff_itens (
  id text primary key,
  tipo text not null default 'item' check (tipo in ('item', 'pq', 'cfg', 'semana', 'fora')),
  pq text,
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists takeoff_itens_tipo on public.takeoff_itens (tipo, pq);
alter table public.takeoff_itens enable row level security;

drop policy if exists ler on public.takeoff_itens;
create policy ler on public.takeoff_itens for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.takeoff_itens;
create policy inserir on public.takeoff_itens for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.takeoff_itens;
create policy alterar on public.takeoff_itens for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.takeoff_itens;
create policy apagar on public.takeoff_itens for delete to authenticated using (public.eh_admin());
grant select, insert, update, delete on public.takeoff_itens to authenticated;

notify pgrst, 'reload schema';
