-- VÉRTICE: Caderno de Projeto, Lista de cabos e Lista de infra (04/12/2026).
-- Tabela cabos_itens: um registro por cabo (tipo 'cabo') ou item de infra/equipamento (tipo 'infra'). Campos em "dados":
-- tag, formação, origem, destino, comprimento, rota, desenho, área… e "serv" com cada serviço (lançamento, interligação,
-- fabricação/montagem de suporte, montagem da infra, montagem do equipamento): data programada (prog), semana e baixa (feito).
-- Lê: quem vê a Programação. Programa e dá baixa: quem lança avanço na Programação (nível 3). Exclui: acesso total (nível 4).
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Precisa do permissoes.sql já rodado.
-- DEPOIS rode de novo o multi-empresa.sql (ele põe empresa/obra nesta tabela nova).
create table if not exists public.cabos_itens (
  id text primary key,
  tipo text not null default 'cabo' check (tipo in ('cabo', 'infra')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists cabos_itens_tipo on public.cabos_itens (tipo);
alter table public.cabos_itens enable row level security;

drop policy if exists ler on public.cabos_itens;
create policy ler on public.cabos_itens for select to authenticated
  using (public.conta_leitura() and public.nivel_ferr('programacao') >= 1);
drop policy if exists inserir on public.cabos_itens;
create policy inserir on public.cabos_itens for insert to authenticated
  with check (public.nivel_ferr('programacao') >= 3);
drop policy if exists alterar on public.cabos_itens;
create policy alterar on public.cabos_itens for update to authenticated
  using (public.nivel_ferr('programacao') >= 3) with check (public.nivel_ferr('programacao') >= 3);
drop policy if exists apagar on public.cabos_itens;
create policy apagar on public.cabos_itens for delete to authenticated
  using (public.nivel_ferr('programacao') >= 4);
grant select, insert, update, delete on public.cabos_itens to authenticated;

notify pgrst, 'reload schema';
