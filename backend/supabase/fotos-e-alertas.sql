-- Foto de perfil de cada conta e alerta ao administrador quando alguém exclui uma linha da Programação
-- (pedido do MARLON, 25/11/2026). Rode uma vez no SQL Editor do Supabase. Pode rodar de novo sem problema.

-- 1) Foto de perfil: cada conta grava a própria; todas as contas ativas veem (para mostrar "Fulano editou esta atividade").
create table if not exists public.perfis_fotos (
  id uuid primary key references public.perfis(id) on delete cascade,
  nome text not null default '',
  foto text not null default '',          -- imagem pequena (JPEG 160 px) em data URL
  atualizado_em timestamptz not null default now()
);
alter table public.perfis_fotos enable row level security;
drop policy if exists ler on public.perfis_fotos;
create policy ler on public.perfis_fotos for select to authenticated
  using (exists (select 1 from public.perfis where id = auth.uid() and ativo));
drop policy if exists inserir on public.perfis_fotos;
create policy inserir on public.perfis_fotos for insert to authenticated with check (id = auth.uid());
drop policy if exists alterar on public.perfis_fotos;
create policy alterar on public.perfis_fotos for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists apagar on public.perfis_fotos;
create policy apagar on public.perfis_fotos for delete to authenticated using (id = auth.uid());

-- 2) Alertas de exclusão: quem exclui grava o alerta; só o administrador lê e marca como visto.
create table if not exists public.alertas_exclusao (
  id uuid primary key default gen_random_uuid(),
  por_id uuid not null default auth.uid(),
  por_nome text not null default '',
  semana text,
  semana_nome text,
  tipo text not null default 'atividade', -- atividade | resumo
  cod text,
  descricao text,
  disciplina text,
  criado_em timestamptz not null default now(),
  visto boolean not null default false
);
alter table public.alertas_exclusao enable row level security;
drop policy if exists inserir on public.alertas_exclusao;
create policy inserir on public.alertas_exclusao for insert to authenticated
  with check (por_id = auth.uid() and exists (select 1 from public.perfis where id = auth.uid() and ativo));
drop policy if exists ler on public.alertas_exclusao;
create policy ler on public.alertas_exclusao for select to authenticated using (public.eh_admin());
drop policy if exists alterar on public.alertas_exclusao;
create policy alterar on public.alertas_exclusao for update to authenticated using (public.eh_admin());
drop policy if exists apagar on public.alertas_exclusao;
create policy apagar on public.alertas_exclusao for delete to authenticated using (public.eh_admin());
