-- VÉRTICE: informações importantes da obra e marcos / entregas do cronograma.
-- Informações importantes (ex.: data da PGU, parada geral da usina), mostradas no Dashboard e, as
-- marcadas como importantes, na bolha do canto da tela. Todas as contas ativas leem; só o administrador grava.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).
-- Leitura: qualquer conta ativa, inclusive as só visualização (cliente e técnico de medição), pela conta_leitura().
create or replace function public.conta_leitura() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

create table if not exists public.informacoes_obra (
  id text primary key,
  titulo text not null default '',
  texto text not null default '',
  data date,
  fonte text not null default 'Cliente',
  importante boolean not null default false,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
alter table public.informacoes_obra enable row level security;

drop policy if exists ler on public.informacoes_obra;
create policy ler on public.informacoes_obra for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.informacoes_obra;
create policy inserir on public.informacoes_obra for insert to authenticated with check (public.eh_admin());
drop policy if exists alterar on public.informacoes_obra;
create policy alterar on public.informacoes_obra for update to authenticated using (public.eh_admin()) with check (public.eh_admin());
drop policy if exists apagar on public.informacoes_obra;
create policy apagar on public.informacoes_obra for delete to authenticated using (public.eh_admin());
grant select, insert, update, delete on public.informacoes_obra to authenticated;

-- Marcos / entregas do cronograma (quadro Kanban na aba Cronograma).
create table if not exists public.marcos_entregas (
  id text primary key,
  id_cron text not null default '',          -- ID único da linha do cronograma
  descricao_cron text not null default '',   -- descrição da linha (vem do cronograma)
  disc text not null default '',
  entrega text not null default '',          -- descrição da entrega
  semana date,                               -- segunda-feira da semana de conclusão
  status text not null default 'programada' check (status in ('programada', 'andamento', 'concluida', 'nao_executada')),
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
-- Cor do post-it no quadro de Marcos (18/11/2026). Rodar o arquivo de novo só acrescenta a coluna.
alter table public.marcos_entregas add column if not exists cor text not null default 'verde';
-- Justificativa do não cumprimento da entrega (01/12/2026): nota que aparece no ícone de mensagem do post-it.
alter table public.marcos_entregas add column if not exists justificativa text not null default '';
alter table public.marcos_entregas enable row level security;
drop policy if exists ler on public.marcos_entregas;
create policy ler on public.marcos_entregas for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.marcos_entregas;
-- Marcos: técnicos e Produção também criam, editam e dão baixa (pedido do MARLON, 01/12/2026). Se permissoes.sql já
-- rodou, as regras perm_* dele ainda conferem o nível da ferramenta (Configurações › Permissões).
create or replace function public.edita_marcos() returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_admin() or exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('tecnico', 'producao'));
$$;
grant execute on function public.edita_marcos() to authenticated;
create policy inserir on public.marcos_entregas for insert to authenticated with check (public.edita_marcos());
drop policy if exists alterar on public.marcos_entregas;
create policy alterar on public.marcos_entregas for update to authenticated using (public.edita_marcos()) with check (public.edita_marcos());
drop policy if exists apagar on public.marcos_entregas;
create policy apagar on public.marcos_entregas for delete to authenticated using (public.edita_marcos());
grant select, insert, update, delete on public.marcos_entregas to authenticated;

notify pgrst, 'reload schema';
