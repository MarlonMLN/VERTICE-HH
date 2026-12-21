-- VÉRTICE: anotações dos documentos de projeto (painel ao lado do desenho no sistema web).
-- Comentários, pontos marcados no desenho, pendências e o que mudou em cada revisão, por código do documento.
-- Cada conta vê as anotações dela e as feitas nos documentos dela; o administrador (e o cliente, só leitura) vê todas.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

create table if not exists public.documentos_notas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null,                       -- código do documento, sem a revisão (ex.: 0884-M001-EST-LO-255)
  revisao text not null default '',           -- revisão a que a anotação se refere (ex.: 2 = R02)
  tipo text not null default 'comentario' check (tipo in ('comentario', 'atencao', 'pendencia', 'revisao')),
  texto text not null,
  pagina int not null default 1,
  x real, y real,                             -- ponto no desenho (0..1 da largura/altura da folha); vazio = sem ponto
  resolvido boolean not null default false,
  dono_id uuid references public.perfis(id) on delete cascade,  -- conta dona do documento
  usuario_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists documentos_notas_codigo on public.documentos_notas (codigo);
alter table public.documentos_notas enable row level security;

drop policy if exists ler on public.documentos_notas;
create policy ler on public.documentos_notas for select to authenticated using (
  usuario_id = auth.uid() or dono_id = auth.uid() or public.eh_admin()
  or exists (select 1 from public.perfis p where p.id = auth.uid() and p.papel in ('cliente', 'medicao') and p.ativo));
drop policy if exists inserir on public.documentos_notas;
create policy inserir on public.documentos_notas for insert to authenticated
  with check (usuario_id = auth.uid() and public.conta_ativa());
drop policy if exists alterar on public.documentos_notas;
create policy alterar on public.documentos_notas for update to authenticated
  using (usuario_id = auth.uid() or dono_id = auth.uid() or public.eh_admin()) with check (public.conta_ativa());
drop policy if exists apagar on public.documentos_notas;
create policy apagar on public.documentos_notas for delete to authenticated
  using (usuario_id = auth.uid() or public.eh_admin());
grant select, insert, update, delete on public.documentos_notas to authenticated;

notify pgrst, 'reload schema';
