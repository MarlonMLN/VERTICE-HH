-- VÉRTICE: conta de TÉCNICO DE MEDIÇÃO (pedido do MARLON, 26/11/2026).
-- Papel novo "medicao":
--   * Medição: acesso completo (pastas, desenhos, marcações, balões e cotas). Cada técnico de medição vê e grava os
--     desenhos dele; o administrador vê todos e filtra por técnico.
--   * Programação, 6WLA, Pull Planning, Milestones e Ações Sala de Guerra: só vê e baixa, como o cliente
--     (não edita, não comenta). O banco recusa gravação dele fora da Medição.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). O script é independente.

-- 1) Papel novo nas regras de perfis e convites. Se alguma conta tiver um papel fora da lista, a troca falha:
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

-- 2) Leitura e gravação: vê tudo como o cliente (ve_tudo) e fica fora das gravações (conta_ativa), como o cliente.
create or replace function public.ve_tudo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel in ('admin', 'cliente', 'medicao') and ativo);
$$;
create or replace function public.conta_leitura() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;
create or replace function public.conta_ativa() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel not in ('cliente', 'medicao'));
$$;

-- 3) Leituras que listavam só o cliente (projetos marcados, notas dos documentos, cronograma) e os Milestones /
--    informações da obra (antes só para quem grava). Só troca a regra se a tabela já existir.
do $$
begin
  if to_regclass('public.projeto_marcas') is not null and exists (select 1 from pg_proc where proname = 'pjm_admin') then
    execute 'drop policy if exists ler on public.projeto_marcas';
    execute $q$create policy ler on public.projeto_marcas for select to authenticated using (
      dono_id = auth.uid() or atualizado_por = auth.uid() or public.pjm_admin()
      or exists (select 1 from public.perfis p where p.id = auth.uid() and p.papel in ('cliente', 'medicao') and p.ativo))$q$;
  end if;
  if to_regclass('public.documentos_notas') is not null then
    execute 'drop policy if exists ler on public.documentos_notas';
    execute $q$create policy ler on public.documentos_notas for select to authenticated using (
      usuario_id = auth.uid() or dono_id = auth.uid() or public.eh_admin()
      or exists (select 1 from public.perfis p where p.id = auth.uid() and p.papel in ('cliente', 'medicao') and p.ativo))$q$;
  end if;
  if to_regclass('public.cronogramas') is not null then
    execute 'drop policy if exists ler on public.cronogramas';
    execute $q$create policy ler on public.cronogramas for select to authenticated using (
      id = auth.uid() or public.eh_admin()
      or exists (select 1 from public.perfis p where p.id = auth.uid() and p.papel in ('cliente', 'producao', 'qualidade', 'medicao') and p.ativo))$q$;
  end if;
  if to_regclass('public.marcos_entregas') is not null then
    execute 'drop policy if exists ler on public.marcos_entregas';
    execute 'create policy ler on public.marcos_entregas for select to authenticated using (public.conta_leitura())';
  end if;
  if to_regclass('public.informacoes_obra') is not null then
    execute 'drop policy if exists ler on public.informacoes_obra';
    execute 'create policy ler on public.informacoes_obra for select to authenticated using (public.conta_leitura())';
  end if;
end $$;

-- 4) Medição: o técnico de medição entra na ferramenta (as regras da tabela med_itens e do bucket "medicao" usam esta função).
create or replace function public.med_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'gerente', 'tecnico', 'medicao'));
$$;

notify pgrst, 'reload schema';
