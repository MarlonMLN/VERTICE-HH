-- VÉRTICE: fluxo de compra das SCs na ferramenta Suprimentos (pedido do MARLON, 02/12/2026).
--
-- O caminho de cada solicitação de compra (SC):
--   técnico cria e salva (SC EM ELABORAÇÃO) → envia uma ou várias ao suprimentos (ENVIADA AO SUPRIMENTOS)
--   → a supervisão de suprimentos destina um comprador → o comprador posta no Fluig e coloca o número (POSTADA NO FLUIG)
--   → o comprador atualiza: em aprovação pela gerência / diretoria / presidência, cotação, compra, em trânsito
--   → o técnico marca ENTREGUE NA OBRA, com o local onde ficou e o responsável pelo material.
--
-- Este arquivo:
--   1) cria dois tipos de conta: "sup_supervisor" (Supervisão de suprimentos) e "sup_comprador" (Comprador);
--   2) deixa essas contas lerem o Mapa de Suprimentos e as SCs já enviadas ao suprimentos (as em elaboração não);
--   3) deixa a supervisão mudar qualquer SC enviada, e o comprador só as SCs destinadas a ele;
--   4) protege a SC: a equipe de suprimentos só muda os campos da compra (status, comprador, Fluig, previsão,
--      fornecedor, pedido, observação e histórico); itens, número, dono e descrição continuam do técnico.
--
-- Rode no SQL Editor do Supabase depois do suprimentos.sql e do permissoes.sql (pode rodar mais de uma vez).

-- 1) Tipos de conta novos nas regras de perfis e convites. Se alguma conta tiver um papel fora da lista, a troca falha:
--    o erro vira um aviso (NOTICE) e o resto do script continua.
do $$
begin
  execute $q$alter table public.perfis drop constraint if exists perfis_papel_check$q$;
  execute $q$alter table public.perfis add constraint perfis_papel_check check (papel in ('apropriador', 'tecnico', 'admin', 'cliente', 'producao', 'qualidade', 'medicao', 'sup_supervisor', 'sup_comprador'))$q$;
  execute $q$alter table public.convites drop constraint if exists convites_papel_check$q$;
  execute $q$alter table public.convites add constraint convites_papel_check check (papel in ('apropriador', 'tecnico', 'admin', 'cliente', 'producao', 'qualidade', 'medicao', 'sup_supervisor', 'sup_comprador'))$q$;
exception when others then
  raise notice 'Regra de papéis não trocada: %', sqlerrm;
end $$;

drop policy if exists perfis_admin on public.perfis;
create policy perfis_admin on public.perfis for update to authenticated
  using (public.so_gerente() and id <> auth.uid()) with check (papel in ('admin', 'tecnico', 'apropriador', 'cliente', 'producao', 'qualidade', 'medicao', 'sup_supervisor', 'sup_comprador'));
drop policy if exists inserir on public.convites;
create policy inserir on public.convites for insert to authenticated
  with check (public.so_gerente() and papel in ('admin', 'tecnico', 'apropriador', 'cliente', 'producao', 'qualidade', 'medicao', 'sup_supervisor', 'sup_comprador'));
drop policy if exists alterar on public.convites;
create policy alterar on public.convites for update to authenticated
  using (public.so_gerente()) with check (public.so_gerente() and papel in ('admin', 'tecnico', 'apropriador', 'cliente', 'producao', 'qualidade', 'medicao', 'sup_supervisor', 'sup_comprador'));

create or replace function public.editar_conta(alvo uuid, novo_nome text, nova_matricula text, novo_papel text, nova_disciplina text, novo_ativo boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.so_gerente() then raise exception 'Só o administrador edita contas.'; end if;
  if alvo = auth.uid() then
    update public.perfis set nome = coalesce(novo_nome, nome), matricula = coalesce(nova_matricula, matricula),
      disciplina = coalesce(nova_disciplina, disciplina) where id = alvo;
    return;
  end if;
  if novo_papel is not null and novo_papel not in ('admin', 'tecnico', 'apropriador', 'cliente', 'producao', 'qualidade', 'medicao', 'sup_supervisor', 'sup_comprador') then raise exception 'Papel inválido.'; end if;
  update public.perfis set nome = coalesce(novo_nome, nome), matricula = coalesce(nova_matricula, matricula),
    papel = coalesce(novo_papel, papel),
    disciplina = coalesce(nova_disciplina, disciplina), ativo = coalesce(novo_ativo, ativo)
  where id = alvo;
end $$;

-- 2) Quem é da equipe de suprimentos.
create or replace function public.sup_equipe() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('sup_supervisor', 'sup_comprador'));
$$;
create or replace function public.sup_supervisao() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('sup_supervisor', 'admin', 'gerente'));
$$;

-- A equipe de suprimentos lê as contas (nomes dos técnicos e lista de compradores).
drop policy if exists perfis_ler_suprimentos on public.perfis;
create policy perfis_ler_suprimentos on public.perfis for select to authenticated using (public.sup_equipe());

-- Padrão de permissões (igual a PERM_PADRAO em frontend/nucleo/permissoes.js e ao permissoes.sql): a equipe de
-- suprimentos tem acesso total à ferramenta Suprimentos e nenhuma outra. O administrador muda em Configurações › Permissões.
create or replace function public.nivel_padrao(p text, f text) returns int
language sql immutable as $$
  select case
    when p in ('admin', 'gerente') then 4
    when p = 'tecnico' then case when f in ('cronograma', 'pull', 'mapaefetivo', 'suprimentos', 'takeoff', 'relatorios') then 0 else 4 end
    when p = 'apropriador' then case f when 'programacao' then 3
      when 'suprimentos' then 4 when 'takeoff' then 4 when 'relatorios' then 4 when 'salaguerra' then 4
      when 'compromissos' then 4 when 'fluxo' then 4 when 'pull' then 4 when 'memoria' then 4 else 0 end
    when p = 'cliente' then case when f in ('programacao', 'wla', 'pull', 'milestones', 'salaguerra') then 2 else 0 end
    when p = 'medicao' then case when f = 'medicao' then 4 when f in ('programacao', 'wla', 'pull', 'milestones', 'salaguerra', 'memoria') then 2 else 0 end
    when p = 'producao' then case when f = 'programacao' then 3 when f = 'cronograma' then 2
      when f in ('wla', 'pull', 'milestones', 'salaguerra', 'mapaefetivo', 'compromissos', 'fluxo', 'memoria') then 4 else 0 end
    when p = 'qualidade' then case when f in ('programacao', 'wla', 'pull', 'milestones', 'cronograma', 'salaguerra', 'mapaefetivo', 'compromissos', 'fluxo', 'memoria') then 2 else 0 end
    when p in ('sup_supervisor', 'sup_comprador') then case when f = 'suprimentos' then 4 else 0 end
    else 0 end;
$$;

-- 3) Regras da tabela sup_itens (as de suprimentos.sql + a equipe de suprimentos).
--    SC enviada = dados.envio_em preenchido (o sistema grava quando o técnico clica em "Enviar ao suprimentos").
drop policy if exists ler on public.sup_itens;
create policy ler on public.sup_itens for select to authenticated using (
  public.conta_leitura() and (tipo in ('pq', 'pqh', 'cfg') or public.ve_tudo() or public.sup_dono(dados, autor) = auth.uid()::text
    or (public.sup_equipe() and (tipo <> 'sc' or coalesce(dados->>'envio_em', '') <> ''))));
-- A equipe de suprimentos não cria registros (SC, mapa, baixa, NF): só atualiza as SCs enviadas. A configuração continua livre.
drop policy if exists inserir on public.sup_itens;
create policy inserir on public.sup_itens for insert to authenticated with check (
  public.conta_ativa() and (public.eh_admin() or tipo = 'cfg' or (tipo not in ('pq', 'pqh') and public.sup_dono(dados, autor) = auth.uid()::text and not public.sup_equipe())));
drop policy if exists alterar on public.sup_itens;
create policy alterar on public.sup_itens for update to authenticated
  using (public.conta_ativa() and (public.eh_admin() or tipo = 'cfg' or public.sup_dono(dados, autor) = auth.uid()::text
    or (public.sup_equipe() and tipo = 'sc' and coalesce(dados->>'envio_em', '') <> ''
        and (public.sup_supervisao() or dados->>'comprador_id' = auth.uid()::text))))
  with check (public.conta_ativa() and (public.eh_admin() or tipo = 'cfg' or (tipo not in ('pq', 'pqh') and public.sup_dono(dados, autor) = auth.uid()::text)
    or (public.sup_equipe() and tipo = 'sc' and coalesce(dados->>'envio_em', '') <> ''
        and (public.sup_supervisao() or dados->>'comprador_id' = auth.uid()::text))));

-- 4) A equipe de suprimentos só muda os campos da compra; o resto da SC volta ao que era.
create or replace function public.sup_protege_sc() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  livres text[] := array['status', 'comprador', 'comprador_id', 'atribuido_em', 'fluig', 'previsao', 'fornecedor', 'pedido', 'valor', 'obs_sup', 'hist', 'atualizado_sup'];
  mudou jsonb;
begin
  if new.tipo <> 'sc' or public.eh_admin() or not public.sup_equipe() then return new; end if;
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into mudou from jsonb_each(new.dados) as e(k, v) where k = any(livres);
  new.dados := old.dados || mudou;
  -- o comprador não passa a SC para outra pessoa (só a supervisão destina)
  if not public.sup_supervisao() then new.dados := jsonb_set(new.dados, '{comprador_id}', coalesce(old.dados->'comprador_id', 'null'::jsonb)); end if;
  new.autor := old.autor;
  return new;
end $$;
drop trigger if exists sup_protege_sc on public.sup_itens;
create trigger sup_protege_sc before update on public.sup_itens for each row execute function public.sup_protege_sc();

notify pgrst, 'reload schema';
