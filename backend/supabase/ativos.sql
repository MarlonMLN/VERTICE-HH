-- VÉRTICE: ferramenta Ativos (17/12/2026), acompanhamento ativo por ativo a partir do Take Off.
-- Tabela ativos_notas: histórico de cada ativo (anotações, pendências com aberta/resolvida, problemas e liberações).
-- Campos: ativo (nome do ativo, ex. TR-1310KN-126) e "dados" { tipo, texto, tag, status, autor_nome, resolvido_por, resolvido_em }.
-- Os percentuais e pendências dos itens vêm de takeoff_itens (não muda nada no Take Off).
-- Lê: quem abre a ferramenta Ativos (nível 1+). Anota e resolve: acesso total (nível 4). Exclui: o próprio autor ou o administrador.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Precisa do permissoes.sql já rodado.
-- DEPOIS rode de novo o multi-empresa.sql (ele põe empresa/obra nesta tabela nova).
create table if not exists public.ativos_notas (
  id text primary key,
  ativo text not null,
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists ativos_notas_ativo on public.ativos_notas (ativo);
alter table public.ativos_notas enable row level security;

drop policy if exists ler on public.ativos_notas;
create policy ler on public.ativos_notas for select to authenticated
  using (public.conta_leitura() and public.nivel_ferr('ativos') >= 1);
drop policy if exists inserir on public.ativos_notas;
create policy inserir on public.ativos_notas for insert to authenticated
  with check (public.conta_ativa() and public.nivel_ferr('ativos') >= 4);
drop policy if exists alterar on public.ativos_notas;
create policy alterar on public.ativos_notas for update to authenticated
  using (public.nivel_ferr('ativos') >= 4) with check (public.nivel_ferr('ativos') >= 4);
drop policy if exists apagar on public.ativos_notas;
create policy apagar on public.ativos_notas for delete to authenticated
  using (public.nivel_ferr('ativos') >= 4 and (autor = auth.uid() or public.eh_admin()));
grant select, insert, update, delete on public.ativos_notas to authenticated;

-- Fotos das anotações (17/12/2026): bucket privado "ativos" (pasta fotos/<ativo>/; até 10 MB por foto; o site reduz para 1600 px).
-- Ver: quem lê a ferramenta Ativos. Enviar: acesso total. Apagar: quem enviou ou o administrador.
insert into storage.buckets (id, name, public, file_size_limit) values ('ativos', 'ativos', false, 10485760)
  on conflict (id) do update set file_size_limit = excluded.file_size_limit;
drop policy if exists ativos_fotos_ler on storage.objects;
create policy ativos_fotos_ler on storage.objects for select to authenticated
  using (bucket_id = 'ativos' and public.nivel_ferr('ativos') >= 1);
drop policy if exists ativos_fotos_inserir on storage.objects;
create policy ativos_fotos_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'ativos' and public.nivel_ferr('ativos') >= 4);
drop policy if exists ativos_fotos_apagar on storage.objects;
create policy ativos_fotos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'ativos' and public.nivel_ferr('ativos') >= 4 and (public.eh_admin() or owner = auth.uid()));

notify pgrst, 'reload schema';
