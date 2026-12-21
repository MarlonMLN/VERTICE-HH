-- Comentários da Programação (pedido do MARLON, 25/11/2026)
-- Só técnicos, administrador (e gerente) e cliente fazem comentários. Produção, Qualidade e apropriador só leem.
-- Rode uma vez no SQL Editor do Supabase, depois do schema.sql.

create or replace function public.pode_comentar() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'gerente', 'tecnico', 'cliente'));
$$;

create or replace function public.conta_ligada() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

-- Todas as contas ativas leem os comentários (inclusive o cliente).
drop policy if exists ler on public.comentarios;
create policy ler on public.comentarios for select to authenticated using (public.conta_ligada());

-- Só quem pode comentar escreve, sempre em nome próprio.
drop policy if exists inserir on public.comentarios;
create policy inserir on public.comentarios for insert to authenticated with check (autor_id = auth.uid() and public.pode_comentar());

-- Resolver/reabrir: o autor ou um técnico/administrador, e só quem pode comentar.
drop policy if exists alterar on public.comentarios;
create policy alterar on public.comentarios for update to authenticated
  using (public.pode_comentar() and (autor_id = auth.uid() or public.eh_tecnico())) with check (public.pode_comentar());

-- Apagar: o próprio autor ou o administrador (sem mudança).
drop policy if exists apagar on public.comentarios;
create policy apagar on public.comentarios for delete to authenticated using (autor_id = auth.uid() or public.eh_admin());
