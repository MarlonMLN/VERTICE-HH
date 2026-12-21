-- VÉRTICE: Programação de materiais (pedido do MARLON, 07/12/2026), tela logo abaixo da Programação semanal.
-- Modelo da planilha do planejamento (PROG-EQUIP-PCT01-SEM50): uma linha por item (planejador, saída, entrega,
-- responsável, disciplina, observação) e um retângulo por dia com o que sai (PROG.) e o avanço (REAL.).
-- Um registro por item: "semana" = segunda-feira (AAAA-MM-DD); o resto em "dados".
-- Permissão própria "Prog. de materiais" em Configurações › Permissões (pedido do MARLON, 07/12/2026). Enquanto o
-- administrador não escolher um nível para ela, vale o nível da Programação (nivel_mat()).
-- Quem vê: nível 1 ou mais. Quem dá avanço: nível 3 ou mais. Quem monta (a tela) e exclui: nível 4.
--
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez), DEPOIS do permissoes.sql. Depois rode o multi-empresa.sql
-- de novo (ele põe empresa e obra nesta tabela nova). Desligue a tradução automática do navegador antes de copiar.

create or replace function public.conta_leitura() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

-- Nível da conta na Prog. de materiais: o escolhido em Permissões (conta > setor > tipo) ou, sem escolha, o da Programação.
create or replace function public.nivel_mat() returns int
language sql stable security definer set search_path = public as $$
  select case when exists (
      select 1 from public.perfis p
      left join public.permissoes c on c.id = 'conta:' || p.id::text and c.empresa_id is not distinct from p.empresa_id
      left join public.permissoes s on c.setor is not null and s.id = 'papel:' || c.setor and s.empresa_id is not distinct from p.empresa_id
      left join public.permissoes t on t.id = 'papel:' || p.papel and t.empresa_id is not distinct from p.empresa_id
      where p.id = auth.uid()
        and coalesce(nullif(c.niveis ->> 'materiais', ''), nullif(s.niveis ->> 'materiais', ''), nullif(t.niveis ->> 'materiais', '')) is not null)
    then public.nivel_ferr('materiais') else public.nivel_ferr('programacao') end;
$$;
grant execute on function public.nivel_mat() to authenticated;

create table if not exists public.mat_prog (
  id text primary key,
  semana text not null default '',
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists mat_prog_semana on public.mat_prog (semana);
alter table public.mat_prog enable row level security;

drop policy if exists ler on public.mat_prog;
create policy ler on public.mat_prog for select to authenticated
  using (public.conta_leitura() and public.nivel_mat() >= 1);
drop policy if exists inserir on public.mat_prog;
create policy inserir on public.mat_prog for insert to authenticated
  with check (public.conta_leitura() and public.nivel_mat() >= 3);
drop policy if exists alterar on public.mat_prog;
create policy alterar on public.mat_prog for update to authenticated
  using (public.conta_leitura() and public.nivel_mat() >= 3)
  with check (public.nivel_mat() >= 3);
drop policy if exists apagar on public.mat_prog;
create policy apagar on public.mat_prog for delete to authenticated
  using (public.conta_leitura() and public.nivel_mat() >= 4);
grant select, insert, update, delete on public.mat_prog to authenticated;

notify pgrst, 'reload schema';
