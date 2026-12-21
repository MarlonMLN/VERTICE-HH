-- VÉRTICE: ferramenta Pull Planning (23/11/2026).
-- Tabela pull_itens: um registro por quadro, linha (disciplina/frente), cartão, restrição ou marco; os campos ficam em "dados".
-- Todas as contas ativas leem (inclusive o cliente); todas menos o cliente gravam (quadro colaborativo);
-- apaga quem criou o registro ou o administrador. Mudanças chegam na hora nos outros aparelhos (Realtime).
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Precisa do conta-cliente.sql já rodado.

create table if not exists public.pull_itens (
  id text primary key,
  tipo text not null check (tipo in ('quadro', 'frente', 'cartao', 'restricao', 'marco')),
  quadro text,
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists pull_itens_quadro on public.pull_itens (quadro);
alter table public.pull_itens enable row level security;

drop policy if exists ler on public.pull_itens;
create policy ler on public.pull_itens for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.pull_itens;
create policy inserir on public.pull_itens for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.pull_itens;
create policy alterar on public.pull_itens for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.pull_itens;
create policy apagar on public.pull_itens for delete to authenticated using (public.conta_ativa() and (autor = auth.uid() or public.eh_admin()));
grant select, insert, update, delete on public.pull_itens to authenticated;

-- Tempo real: o quadro aberto em outro aparelho recebe as mudanças na hora.
alter table public.pull_itens replica identity full;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pull_itens') then
    execute 'alter publication supabase_realtime add table public.pull_itens';
  end if;
end $$;

notify pgrst, 'reload schema';
