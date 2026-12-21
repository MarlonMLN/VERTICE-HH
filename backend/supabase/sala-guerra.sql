-- VÉRTICE: ferramenta Ações Sala de Guerra e conta de PRODUÇÃO (19/11/2026).
-- 1) Papel novo "producao": entra no sistema web só nas Ações Sala de Guerra (cria e atualiza ações).
-- 2) Tabela sala_guerra: uma linha por ação (campos em "dados": o quê, responsável, prazo, status, prioridade…).
--    Todas as contas ativas leem (inclusive o cliente); todas menos o cliente gravam; apaga quem criou ou o administrador.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). O script é independente: cria sozinho as funções
-- que usa e, se a regra dos papéis não puder ser trocada, avisa (NOTICE) e cria a tabela mesmo assim.

-- 0) Funções usadas nas regras (as mesmas do conta-cliente.sql; recriar não muda nada)
create or replace function public.conta_leitura() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;
create or replace function public.conta_ativa() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel not in ('cliente', 'medicao'));
$$;
create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'admin' and ativo);
$$;

-- 1) Ações Sala de Guerra
create table if not exists public.sala_guerra (
  id text primary key,
  tipo text not null default 'acao' check (tipo in ('acao', 'config')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists sala_guerra_tipo on public.sala_guerra (tipo);
alter table public.sala_guerra enable row level security;

drop policy if exists ler on public.sala_guerra;
create policy ler on public.sala_guerra for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.sala_guerra;
create policy inserir on public.sala_guerra for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.sala_guerra;
create policy alterar on public.sala_guerra for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.sala_guerra;
create policy apagar on public.sala_guerra for delete to authenticated using (public.conta_ativa() and (autor = auth.uid() or public.eh_admin()));
grant select, insert, update, delete on public.sala_guerra to authenticated;

-- 2) Papel de Produção (e Qualidade). Se alguma conta tiver um papel fora da lista, a troca da regra falha:
--    o erro vira um aviso (NOTICE) e o resto do script continua.
do $$
begin
  execute $q$alter table public.perfis drop constraint if exists perfis_papel_check$q$;
  execute $q$alter table public.perfis add constraint perfis_papel_check check (papel in ('apropriador', 'tecnico', 'admin', 'cliente', 'producao', 'qualidade', 'medicao'))$q$;
  execute $q$alter table public.convites drop constraint if exists convites_papel_check$q$;
  execute $q$alter table public.convites add constraint convites_papel_check check (papel in ('apropriador', 'tecnico', 'admin', 'cliente', 'producao', 'qualidade', 'medicao'))$q$;
exception when others then
  raise notice 'Regra de papéis não trocada: %', sqlerrm;
end $$;

drop policy if exists perfis_admin on public.perfis;
create policy perfis_admin on public.perfis for update to authenticated
  using (public.so_gerente() and id <> auth.uid()) with check (papel in ('admin', 'tecnico', 'apropriador', 'cliente', 'producao', 'qualidade', 'medicao'));
drop policy if exists inserir on public.convites;
create policy inserir on public.convites for insert to authenticated
  with check (public.so_gerente() and papel in ('admin', 'tecnico', 'apropriador', 'cliente', 'producao', 'qualidade', 'medicao'));
drop policy if exists alterar on public.convites;
create policy alterar on public.convites for update to authenticated
  using (public.so_gerente()) with check (public.so_gerente() and papel in ('admin', 'tecnico', 'apropriador', 'cliente', 'producao', 'qualidade', 'medicao'));

create or replace function public.editar_conta(alvo uuid, novo_nome text, nova_matricula text, novo_papel text, nova_disciplina text, novo_ativo boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.so_gerente() then raise exception 'Só o administrador edita contas.'; end if;
  if alvo = auth.uid() then
    update public.perfis set nome = coalesce(novo_nome, nome), matricula = coalesce(nova_matricula, matricula),
      disciplina = coalesce(nova_disciplina, disciplina) where id = alvo;
    return;
  end if;
  if novo_papel is not null and novo_papel not in ('admin', 'tecnico', 'apropriador', 'cliente', 'producao', 'qualidade', 'medicao') then raise exception 'Papel inválido.'; end if;
  update public.perfis set nome = coalesce(novo_nome, nome), matricula = coalesce(nova_matricula, matricula),
    papel = coalesce(novo_papel, papel),
    disciplina = coalesce(nova_disciplina, disciplina), ativo = coalesce(novo_ativo, ativo)
  where id = alvo;
end $$;


notify pgrst, 'reload schema';
