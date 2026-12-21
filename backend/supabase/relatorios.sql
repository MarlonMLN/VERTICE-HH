-- VÉRTICE: CENTRAL DE RELATÓRIOS (22/11/2026).
-- 1) rel_itens: relatórios em lâminas ("rel:<uuid>"), modelos da empresa ("mod:<uuid>") e configuração ("cfg").
--    Excluir manda para a lixeira (excluido_em); só o administrador apaga de vez. A versão anterior vai para
--    historico_registros (o mesmo histórico do SESMT e da Qualidade): uma a cada 10 minutos de edição e sempre ao apagar.
-- 2) Pasta de arquivos privada "relatorios": fotos inseridas nas lâminas e arquivos de modelo (PPTX, DOCX, PDF).
-- Acesso: contas ativas de administrador, técnico e apropriador. Rode DEPOIS do sesmt.sql e do qualidade.sql, no SQL
-- Editor do Supabase (pode rodar mais de uma vez).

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
create or replace function public.qual_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'tecnico'));
$$;

-- 1) Relatórios
create or replace function public.rel_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'tecnico', 'apropriador'));
$$;

create table if not exists public.rel_itens (
  id text primary key,
  tipo text not null check (tipo in ('relatorio', 'modelo', 'config')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index if not exists rel_itens_tipo on public.rel_itens (tipo);
alter table public.rel_itens enable row level security;

drop policy if exists ler on public.rel_itens;
create policy ler on public.rel_itens for select to authenticated using (public.rel_acesso());
drop policy if exists inserir on public.rel_itens;
create policy inserir on public.rel_itens for insert to authenticated with check (public.rel_acesso());
drop policy if exists alterar on public.rel_itens;
create policy alterar on public.rel_itens for update to authenticated using (public.rel_acesso()) with check (public.rel_acesso());
drop policy if exists apagar on public.rel_itens;
create policy apagar on public.rel_itens for delete to authenticated using (public.eh_admin());
grant select, insert, update, delete on public.rel_itens to authenticated;

-- O editor salva sozinho a cada poucos segundos: guarda uma versão a cada 10 minutos de edição da mesma pessoa
-- (e sempre ao apagar), para o histórico não encher de versões quase iguais.
create or replace function public.rel_guardar_historico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and exists (select 1 from public.historico_registros h where h.tabela = 'rel_itens'
      and h.registro_id = old.id and h.por is not distinct from auth.uid() and h.em > now() - interval '10 minutes') then
    return null;
  end if;
  insert into public.historico_registros (tabela, registro_id, acao, dados, por)
  values (tg_table_name, old.id::text, lower(tg_op), to_jsonb(old), auth.uid());
  return null;
end $$;
drop trigger if exists rel_itens_historico on public.rel_itens;
create trigger rel_itens_historico after update or delete on public.rel_itens
  for each row execute function public.rel_guardar_historico();

drop policy if exists ler on public.historico_registros;
create policy ler on public.historico_registros for select to authenticated
  using (public.eh_admin() or (tabela = 'sesmt_itens' and public.sesmt_acesso()) or (tabela = 'qual_itens' and public.qual_acesso())
    or (tabela = 'rel_itens' and public.rel_acesso()));
grant select on public.historico_registros to authenticated;

-- 2) Arquivos dos relatórios
insert into storage.buckets (id, name, public, file_size_limit) values ('relatorios', 'relatorios', false, 52428800)
  on conflict (id) do nothing;
drop policy if exists relatorios_ler on storage.objects;
create policy relatorios_ler on storage.objects for select to authenticated using (bucket_id = 'relatorios' and public.rel_acesso());
drop policy if exists relatorios_inserir on storage.objects;
create policy relatorios_inserir on storage.objects for insert to authenticated with check (bucket_id = 'relatorios' and public.rel_acesso());
drop policy if exists relatorios_apagar on storage.objects;
create policy relatorios_apagar on storage.objects for delete to authenticated using (bucket_id = 'relatorios' and public.eh_admin());

notify pgrst, 'reload schema';
