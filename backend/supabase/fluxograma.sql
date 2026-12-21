-- VÉRTICE: ferramenta Fluxograma da Programação (26/11/2026).
-- Tabela fluxo_vinculos: um registro por ligação "a atividade PARA depende da atividade DE" (término → início).
-- As atividades são as da Programação semanal (mesmo id da Tabela), então a ligação vale em todas as semanas em
-- que as duas atividades aparecem. "semana" guarda só a semana em que a ligação foi feita.
-- Todas as contas ativas leem (inclusive o cliente); todas menos o cliente gravam (o sistema só deixa o administrador
-- e o técnico da disciplina ligarem); apaga quem criou a ligação ou o administrador.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Precisa do conta-cliente.sql já rodado.

create table if not exists public.fluxo_vinculos (
  id text primary key,
  de text not null,
  para text not null,
  semana text,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists fluxo_vinculos_para on public.fluxo_vinculos (para);
alter table public.fluxo_vinculos enable row level security;

drop policy if exists ler on public.fluxo_vinculos;
create policy ler on public.fluxo_vinculos for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.fluxo_vinculos;
create policy inserir on public.fluxo_vinculos for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.fluxo_vinculos;
create policy alterar on public.fluxo_vinculos for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.fluxo_vinculos;
create policy apagar on public.fluxo_vinculos for delete to authenticated using (public.conta_ativa() and (autor = auth.uid() or public.eh_admin()));
grant select, insert, update, delete on public.fluxo_vinculos to authenticated;

notify pgrst, 'reload schema';
