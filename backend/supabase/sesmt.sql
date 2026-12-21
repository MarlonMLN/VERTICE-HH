-- VÉRTICE: módulo SESMT · Segurança do Trabalho (22/11/2026).
-- 1) historico_registros: guarda a versão ANTERIOR de cada registro alterado ou apagado nos módulos novos
--    (SESMT agora; Qualidade e Relatórios depois). Ninguém grava nela direto: quem grava é o gatilho do banco.
-- 2) sesmt_itens: documentos da Biblioteca de Termos, modelos e termos do Criador, e a configuração (logotipo, cabeçalho…).
--    Cada documento guarda todas as versões dos arquivos; excluir manda para a lixeira (excluido_em) e só o
--    administrador apaga de vez.
-- 3) Pasta de arquivos privada "sesmt" (até 50 MB por arquivo).
-- Acesso: contas ativas de administrador e técnico. Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

-- 1) Histórico das alterações
create table if not exists public.historico_registros (
  id bigserial primary key,
  tabela text not null,
  registro_id text not null,
  acao text not null,
  dados jsonb,
  por uuid default auth.uid(),
  em timestamptz not null default now()
);
create index if not exists historico_registros_reg on public.historico_registros (tabela, registro_id, em desc);
alter table public.historico_registros enable row level security;

create or replace function public.guardar_historico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.historico_registros (tabela, registro_id, acao, dados, por)
  values (tg_table_name, old.id::text, lower(tg_op), to_jsonb(old), auth.uid());
  return null;
end $$;

-- 2) SESMT
create or replace function public.sesmt_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'tecnico'));
$$;

create table if not exists public.sesmt_itens (
  id text primary key,
  tipo text not null check (tipo in ('doc', 'modelo', 'termo', 'config')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index if not exists sesmt_itens_tipo on public.sesmt_itens (tipo);
alter table public.sesmt_itens enable row level security;

drop policy if exists ler on public.sesmt_itens;
create policy ler on public.sesmt_itens for select to authenticated using (public.sesmt_acesso());
drop policy if exists inserir on public.sesmt_itens;
create policy inserir on public.sesmt_itens for insert to authenticated with check (public.sesmt_acesso());
drop policy if exists alterar on public.sesmt_itens;
create policy alterar on public.sesmt_itens for update to authenticated using (public.sesmt_acesso()) with check (public.sesmt_acesso());
drop policy if exists apagar on public.sesmt_itens;
create policy apagar on public.sesmt_itens for delete to authenticated using (public.eh_admin());
grant select, insert, update, delete on public.sesmt_itens to authenticated;

-- Histórico: cada conta lê o histórico só das tabelas que ela mesma pode ler (os próximos módulos acrescentam as deles).
drop policy if exists ler on public.historico_registros;
create policy ler on public.historico_registros for select to authenticated
  using (public.eh_admin() or (tabela = 'sesmt_itens' and public.sesmt_acesso()));
grant select on public.historico_registros to authenticated;

drop trigger if exists sesmt_itens_historico on public.sesmt_itens;
create trigger sesmt_itens_historico after update or delete on public.sesmt_itens
  for each row execute function public.guardar_historico();

-- 3) Arquivos do SESMT: quem tem acesso lê e envia; só o administrador troca ou apaga arquivo
--    (as versões antigas nunca são sobrescritas: cada versão é um arquivo novo).
insert into storage.buckets (id, name, public, file_size_limit) values ('sesmt', 'sesmt', false, 52428800)
  on conflict (id) do nothing;
drop policy if exists sesmt_ler on storage.objects;
create policy sesmt_ler on storage.objects for select to authenticated using (bucket_id = 'sesmt' and public.sesmt_acesso());
drop policy if exists sesmt_inserir on storage.objects;
create policy sesmt_inserir on storage.objects for insert to authenticated with check (bucket_id = 'sesmt' and public.sesmt_acesso());
drop policy if exists sesmt_alterar on storage.objects;
create policy sesmt_alterar on storage.objects for update to authenticated using (bucket_id = 'sesmt' and public.eh_admin());
drop policy if exists sesmt_apagar on storage.objects;
create policy sesmt_apagar on storage.objects for delete to authenticated using (bucket_id = 'sesmt' and public.eh_admin());

notify pgrst, 'reload schema';
