-- VÉRTICE: módulo QUALIDADE (22/11/2026): Controle de SIT, Controle de RNC e Biblioteca da Qualidade (pastas e documentos).
-- 1) qual_itens: uma linha por SIT ("sit:<uuid>") ou RNC ("rnc:<uuid>"); campos em "dados" (número, disciplina, local,
--    responsável, prazos, status, causa, ações, anexos…). Excluir manda para a lixeira (excluido_em); só o administrador
--    apaga de vez. Cada alteração guarda a versão anterior em historico_registros (o mesmo histórico do SESMT).
-- 2) Pasta de arquivos privada "qualidade" (fotos e documentos ligados a cada SIT/RNC, até 50 MB por arquivo).
-- Acesso: contas ativas de administrador e técnico. Rode DEPOIS do sesmt.sql, no SQL Editor do Supabase
-- (pode rodar mais de uma vez).

-- Histórico (já criado pelo sesmt.sql; repetido aqui para o script funcionar sozinho)
create table if not exists public.historico_registros (
  id bigserial primary key, tabela text not null, registro_id text not null, acao text not null,
  dados jsonb, por uuid default auth.uid(), em timestamptz not null default now());
create index if not exists historico_registros_reg on public.historico_registros (tabela, registro_id, em desc);
alter table public.historico_registros enable row level security;
create or replace function public.guardar_historico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.historico_registros (tabela, registro_id, acao, dados, por)
  values (tg_table_name, old.id::text, lower(tg_op), to_jsonb(old), auth.uid());
  return null;
end $$;
create or replace function public.sesmt_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'tecnico'));
$$;

-- 1) Qualidade
create or replace function public.qual_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'tecnico', 'qualidade'));
$$;

create table if not exists public.qual_itens (
  id text primary key,
  tipo text not null check (tipo in ('sit', 'rnc', 'relatorio', 'config', 'pasta', 'doc')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index if not exists qual_itens_tipo on public.qual_itens (tipo);
-- Biblioteca da Qualidade (24/11/2026): tabela criada antes aceita também 'pasta' e 'doc' (o mesmo do qualidade-biblioteca.sql).
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.qual_itens'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%tipo%'
  loop
    execute format('alter table public.qual_itens drop constraint %I', c);
  end loop;
end $$;
alter table public.qual_itens add constraint qual_itens_tipo_check check (tipo in ('sit', 'rnc', 'relatorio', 'config', 'pasta', 'doc'));
alter table public.qual_itens enable row level security;

drop policy if exists ler on public.qual_itens;
create policy ler on public.qual_itens for select to authenticated using (public.qual_acesso());
drop policy if exists inserir on public.qual_itens;
create policy inserir on public.qual_itens for insert to authenticated with check (public.qual_acesso());
drop policy if exists alterar on public.qual_itens;
create policy alterar on public.qual_itens for update to authenticated using (public.qual_acesso()) with check (public.qual_acesso());
drop policy if exists apagar on public.qual_itens;
create policy apagar on public.qual_itens for delete to authenticated using (public.eh_admin());
grant select, insert, update, delete on public.qual_itens to authenticated;

drop trigger if exists qual_itens_historico on public.qual_itens;
create trigger qual_itens_historico after update or delete on public.qual_itens
  for each row execute function public.guardar_historico();

-- Histórico: cada conta lê só o das tabelas que ela mesma pode ler.
drop policy if exists ler on public.historico_registros;
create policy ler on public.historico_registros for select to authenticated
  using (public.eh_admin() or (tabela = 'sesmt_itens' and public.sesmt_acesso()) or (tabela = 'qual_itens' and public.qual_acesso()));
grant select on public.historico_registros to authenticated;

-- 2) Arquivos da Qualidade: quem tem acesso lê e envia; apaga quem enviou (anexo retirado antes de salvar) ou o administrador.
insert into storage.buckets (id, name, public, file_size_limit) values ('qualidade', 'qualidade', false, 52428800)
  on conflict (id) do nothing;
drop policy if exists qualidade_ler on storage.objects;
create policy qualidade_ler on storage.objects for select to authenticated using (bucket_id = 'qualidade' and public.qual_acesso());
drop policy if exists qualidade_inserir on storage.objects;
create policy qualidade_inserir on storage.objects for insert to authenticated with check (bucket_id = 'qualidade' and public.qual_acesso());
drop policy if exists qualidade_apagar on storage.objects;
create policy qualidade_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'qualidade' and public.qual_acesso() and (owner = auth.uid() or public.eh_admin()));

notify pgrst, 'reload schema';
