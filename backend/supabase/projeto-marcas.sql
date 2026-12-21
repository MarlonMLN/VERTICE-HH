-- VÉRTICE: marcações nos PDFs de projeto, 21/11/2026.
-- Clicar no desenho da Programação (coluna DESENHO) abre o PDF de Projetos no visor de marcação: caneta, marca-texto,
-- formas, balões de comentário com seta, texto e cota. As marcações ficam aqui, uma linha por conta dona do documento +
-- código + revisão, em coordenadas da folha (pontos do PDF). O arquivo PDF não muda.
-- Quem lê: o dono do documento, quem marcou, o administrador e o cliente (só leitura).
-- Quem grava: o dono do documento e o administrador.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

create table if not exists public.projeto_marcas (
  id text primary key,                        -- <dono>|<código>|<revisão>
  codigo text not null,                       -- código do documento, sem a revisão (ex.: DF-EB-1000KN-M-88148-E-500203)
  revisao text not null default '0',
  dono_id uuid references public.perfis(id) on delete cascade,  -- conta dona do documento
  marcas jsonb not null default '{}'::jsonb,  -- {"1": [forma, …], "2": […]} por página
  n int not null default 0,                   -- quantas marcações
  atualizado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists projeto_marcas_codigo on public.projeto_marcas (codigo);
alter table public.projeto_marcas enable row level security;

create or replace function public.pjm_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'gerente'));
$$;

drop policy if exists ler on public.projeto_marcas;
create policy ler on public.projeto_marcas for select to authenticated using (
  dono_id = auth.uid() or atualizado_por = auth.uid() or public.pjm_admin()
  or exists (select 1 from public.perfis p where p.id = auth.uid() and p.papel in ('cliente', 'medicao') and p.ativo));
drop policy if exists inserir on public.projeto_marcas;
create policy inserir on public.projeto_marcas for insert to authenticated
  with check (public.conta_ativa() and (dono_id = auth.uid() or dono_id is null or public.pjm_admin()));
drop policy if exists alterar on public.projeto_marcas;
create policy alterar on public.projeto_marcas for update to authenticated
  using (dono_id = auth.uid() or (dono_id is null and atualizado_por = auth.uid()) or public.pjm_admin())
  with check (public.conta_ativa() and (dono_id = auth.uid() or dono_id is null or public.pjm_admin()));
drop policy if exists apagar on public.projeto_marcas;
create policy apagar on public.projeto_marcas for delete to authenticated
  using (dono_id = auth.uid() or public.pjm_admin());
grant select, insert, update, delete on public.projeto_marcas to authenticated;

notify pgrst, 'reload schema';
