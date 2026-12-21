-- VÉRTICE: conta de CLIENTE (só visualização).
-- O cliente vê tudo o que o administrador vê (programações, avanços, painéis, projetos) e pode baixar,
-- mas não grava nada: o banco recusa qualquer inclusão, alteração ou exclusão dele.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

-- 1) Papel novo
alter table public.perfis drop constraint if exists perfis_papel_check;
alter table public.perfis add constraint perfis_papel_check check (papel in ('apropriador', 'tecnico', 'admin', 'cliente', 'producao', 'qualidade', 'medicao'));
alter table public.convites drop constraint if exists convites_papel_check;
alter table public.convites add constraint convites_papel_check check (papel in ('apropriador', 'tecnico', 'admin', 'cliente', 'producao', 'qualidade', 'medicao'));

-- 2) Quem vê tudo (administrador e cliente) e quem só lê (qualquer conta ativa)
create or replace function public.ve_tudo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel in ('admin', 'cliente', 'medicao') and ativo);
$$;
create or replace function public.conta_leitura() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;
-- conta_ativa() é usada em todas as regras de GRAVAÇÃO: o cliente fica de fora.
create or replace function public.conta_ativa() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel not in ('cliente', 'medicao'));
$$;

-- 3) Regras de LEITURA: o cliente lê o mesmo que o administrador
do $$
declare t text;
begin
  foreach t in array array['atividades_campo', 'producao', 'paginas_pintadas', 'espelho', 'projetos_web', 'cadastros_web'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists ler on public.%I', t);
      execute format('create policy ler on public.%I for select to authenticated using (usuario_id = auth.uid() or public.ve_tudo())', t);
    end if;
  end loop;
  foreach t in array array['programacoes_campo', 'comentarios', 'justificativas', 'edicoes_atividade'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists ler on public.%I', t);
      execute format('create policy ler on public.%I for select to authenticated using (public.conta_leitura())', t);
    end if;
  end loop;
end $$;

drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated using (id = auth.uid() or public.eh_tecnico() or public.ve_tudo());

drop policy if exists projetos_ler on storage.objects;
create policy projetos_ler on storage.objects for select to authenticated using (bucket_id = 'projetos' and public.conta_leitura());
drop policy if exists paginas_ler on storage.objects;
create policy paginas_ler on storage.objects for select to authenticated using (bucket_id = 'paginas' and public.conta_leitura());

-- 4) O administrador pode dar o papel de cliente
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
