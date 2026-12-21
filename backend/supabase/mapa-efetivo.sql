-- VÉRTICE: Mapa de Efetivo com tabela própria (20/11/2026).
-- O efetivo do mapa é independente do efetivo da Programação e do 6WLA (pedido do MARLON, 19/11/2026).
-- Tabela ef_itens: tipo "pessoa" (uma linha por pessoa do efetivo do mapa) e "config" (id "org": gerentes e
-- engenheiros do organograma).
-- Todas as contas ativas leem (inclusive o cliente); administrador e técnicos gravam; o cliente só visualiza.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Precisa do conta-cliente.sql já rodado.

create table if not exists public.ef_itens (
  id text primary key,
  tipo text not null check (tipo in ('pessoa', 'config')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists ef_itens_tipo on public.ef_itens (tipo);
alter table public.ef_itens enable row level security;

drop policy if exists ler on public.ef_itens;
create policy ler on public.ef_itens for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.ef_itens;
create policy inserir on public.ef_itens for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.ef_itens;
create policy alterar on public.ef_itens for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.ef_itens;
create policy apagar on public.ef_itens for delete to authenticated using (public.conta_ativa());
grant select, insert, update, delete on public.ef_itens to authenticated;

-- A configuração do organograma que já foi salva na tabela do 6WLA vem para cá (uma vez).
do $$ begin
  if to_regclass('public.wla_itens') is not null then
    insert into public.ef_itens (id, tipo, dados, autor, atualizado_em)
      select w.id, 'config', w.dados, w.autor, w.atualizado_em from public.wla_itens w
       where w.id = 'org' and not exists (select 1 from public.ef_itens e where e.id = w.id);
  end if;
end $$;

notify pgrst, 'reload schema';
