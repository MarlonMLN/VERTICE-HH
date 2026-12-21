-- VÉRTICE: ferramenta Medição, 19/11/2026.
-- Pastas e desenhos (PDF ou imagem) de cada técnico, com as marcações feitas por cima (caneta, marca-texto, formas,
-- balões de comentário e cotas). Tipos: "pasta" (nome, pai) e "desenho" (nome, pasta, arquivo, marcas…).
-- Só técnicos e administradores entram na Medição. Cada técnico lê e grava só os dele (dados.dono, ou a coluna autor);
-- o administrador lê e grava todos. Cliente, apropriador e outras contas não veem nada.
-- O arquivo fica no bucket privado "medicao", na pasta des/.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

create table if not exists public.med_itens (
  id text primary key,
  tipo text not null check (tipo in ('pasta', 'desenho')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists med_itens_tipo on public.med_itens (tipo);
alter table public.med_itens enable row level security;

-- Quem entra na Medição (técnico e administrador) e quem vê tudo (administrador).
create or replace function public.med_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'gerente', 'tecnico', 'medicao'));
$$;
create or replace function public.med_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'gerente'));
$$;
create or replace function public.med_dono(d jsonb, a uuid) returns text
language sql immutable as $$ select coalesce(nullif(d->>'dono', ''), a::text) $$;

drop policy if exists ler on public.med_itens;
create policy ler on public.med_itens for select to authenticated
  using (public.med_acesso() and (public.med_admin() or public.med_dono(dados, autor) = auth.uid()::text));
drop policy if exists inserir on public.med_itens;
create policy inserir on public.med_itens for insert to authenticated
  with check (public.med_acesso() and (public.med_admin() or public.med_dono(dados, autor) = auth.uid()::text));
drop policy if exists alterar on public.med_itens;
create policy alterar on public.med_itens for update to authenticated
  using (public.med_acesso() and (public.med_admin() or public.med_dono(dados, autor) = auth.uid()::text))
  with check (public.med_acesso() and (public.med_admin() or public.med_dono(dados, autor) = auth.uid()::text));
drop policy if exists apagar on public.med_itens;
create policy apagar on public.med_itens for delete to authenticated
  using (public.med_acesso() and (public.med_admin() or public.med_dono(dados, autor) = auth.uid()::text));
grant select, insert, update, delete on public.med_itens to authenticated;

-- Arquivos dos desenhos: bucket privado "medicao" (até 50 MB por arquivo).
insert into storage.buckets (id, name, public, file_size_limit) values ('medicao', 'medicao', false, 52428800)
  on conflict (id) do nothing;

-- Abre o arquivo: o administrador, quem enviou, ou o dono do desenho (quando o administrador anexou para ele).
drop policy if exists medicao_ler on storage.objects;
create policy medicao_ler on storage.objects for select to authenticated
  using (bucket_id = 'medicao' and public.med_acesso() and (public.med_admin() or owner = auth.uid()
    or exists (select 1 from public.med_itens m where m.dados->>'arquivo' = storage.objects.name and public.med_dono(m.dados, m.autor) = auth.uid()::text)));
drop policy if exists medicao_inserir on storage.objects;
create policy medicao_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'medicao' and public.med_acesso());
drop policy if exists medicao_alterar on storage.objects;
create policy medicao_alterar on storage.objects for update to authenticated
  using (bucket_id = 'medicao' and public.med_acesso() and (public.med_admin() or owner = auth.uid()));
drop policy if exists medicao_apagar on storage.objects;
create policy medicao_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'medicao' and public.med_acesso() and (public.med_admin() or owner = auth.uid()
    or exists (select 1 from public.med_itens m where m.dados->>'arquivo' = storage.objects.name and public.med_dono(m.dados, m.autor) = auth.uid()::text)));

notify pgrst, 'reload schema';
