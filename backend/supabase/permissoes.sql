-- ------------------------------------------------------------------ Permissões por ferramenta (pedido do MARLON, 27/11/2026)
-- O administrador escolhe, para cada tipo de conta (e, se quiser, para uma conta só), o nível de cada ferramenta:
--   0 = sem acesso, 1 = só visualizar, 2 = visualizar e baixar, 3 = lançar avanço (só Programação), 4 = acesso total.
-- Criar, editar e excluir contas continua só do administrador (nenhum nível dá esse poder).
--
-- Como fica no banco: as regras que já existiam em cada tabela continuam valendo (quem é dono, disciplina, etc.).
-- Este arquivo só ACRESCENTA uma regra "restritiva" por tabela: além das regras antigas, a conta precisa ter o nível
-- da ferramenta (ler: nível 1 ou mais; gravar: nível 4, ou 3 nas tabelas da Programação). Por isso ele não conflita
-- com outros arquivos que mexam nas regras de cada tabela, e pode ser rodado de novo quando quiser.
--
-- Rode uma vez no SQL Editor do Supabase (projeto mfjfitzmjfvqwqsiglmw), depois dos outros arquivos.

create table if not exists public.permissoes (
  id text primary key,                         -- 'papel:tecnico', 'papel:producao'... ou 'conta:<id da conta>'
  niveis jsonb not null default '{}'::jsonb,   -- { "programacao": 3, "wla": 4, ... } (ferramenta ausente = padrão)
  extras jsonb not null default '{}'::jsonb,   -- { "comentar": true }
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
alter table public.permissoes enable row level security;
-- Setores criados pelo administrador (botão + em Configurações › Permissões, 27/11/2026):
--   linha 'papel:s_<nome>' com nome, base (tipo do VÉRTICE que decide as disciplinas que a conta vê) e os níveis;
--   a conta do setor fica com o papel da base em perfis e a linha 'conta:<id>' guarda o setor.
alter table public.permissoes add column if not exists nome text;
alter table public.permissoes add column if not exists base text;
alter table public.permissoes add column if not exists setor text;
-- SaaS (03/12/2026, multi-empresa.sql): tipos de conta e setores são de cada empresa. As colunas ficam vazias até rodar
-- o multi-empresa.sql; vazio com vazio também casa, então este arquivo continua certo antes e depois dele.
alter table public.perfis add column if not exists empresa_id uuid;
alter table public.permissoes add column if not exists empresa_id uuid;
-- SaaS (03/12/2026): módulo fora do plano da empresa = nível 0 (a versão de verdade está no saas-gestao.sql; aqui só
-- garante que a função existe, sem trocar a que já estiver no banco).
do $$ begin
  if to_regprocedure('public.modulo_liberado(text)') is null then
    execute 'create function public.modulo_liberado(f text) returns boolean language sql stable as $c$ select true $c$';
  end if;
end $$;

create or replace function public.eh_administrador() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'gerente'));
$$;

drop policy if exists ler on public.permissoes;
create policy ler on public.permissoes for select to authenticated using (true);
drop policy if exists inserir on public.permissoes;
create policy inserir on public.permissoes for insert to authenticated with check (public.eh_administrador());
drop policy if exists alterar on public.permissoes;
create policy alterar on public.permissoes for update to authenticated using (public.eh_administrador()) with check (public.eh_administrador());
drop policy if exists apagar on public.permissoes;
create policy apagar on public.permissoes for delete to authenticated using (public.eh_administrador());

-- Padrão do VÉRTICE para cada tipo de conta (igual ao que estava fixo no sistema até 26/11/2026).
-- Mantenha igual a PERM_PADRAO em frontend/nucleo/permissoes.js.
create or replace function public.nivel_padrao(p text, f text) returns int
language sql immutable as $$
  select case
    when p in ('admin', 'gerente') then 4
    when p = 'tecnico' then case when f in ('cronograma', 'pull', 'mapaefetivo', 'suprimentos', 'takeoff', 'relatorios') then 0 else 4 end
    when p = 'apropriador' then case f when 'programacao' then 3
      when 'suprimentos' then 4 when 'takeoff' then 4 when 'relatorios' then 4 when 'salaguerra' then 4
      when 'compromissos' then 4 when 'fluxo' then 4 when 'pull' then 4 when 'memoria' then 4 when 'hh' then 4 else 0 end
    when p = 'cliente' then case when f in ('programacao', 'wla', 'pull', 'milestones', 'salaguerra', 'hh') then 2 else 0 end
    when p = 'medicao' then case when f = 'medicao' then 4 when f in ('programacao', 'wla', 'pull', 'milestones', 'salaguerra', 'memoria') then 2 else 0 end
    when p = 'producao' then case when f = 'programacao' then 3 when f = 'cronograma' then 2
      when f in ('wla', 'pull', 'milestones', 'salaguerra', 'mapaefetivo', 'compromissos', 'fluxo', 'memoria', 'hh') then 4 else 0 end
    when p = 'qualidade' then case when f in ('programacao', 'wla', 'pull', 'milestones', 'cronograma', 'salaguerra', 'mapaefetivo', 'compromissos', 'fluxo', 'memoria', 'hh') then 2 else 0 end
    -- Supervisão de suprimentos e Comprador (fluxo-compras.sql, 02/12/2026): só a ferramenta Suprimentos.
    when p in ('sup_supervisor', 'sup_comprador') then case when f = 'suprimentos' then 4 else 0 end
    else 0 end;
$$;

-- Nível da conta que está usando o sistema na ferramenta f: a conta (se personalizada) > o tipo de conta > o padrão.
create or replace function public.nivel_ferr(f text) returns int
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case
      when not public.modulo_liberado(f) then 0
      when not p.ativo then 0
      when p.papel in ('admin', 'gerente') then 4
      else coalesce(nullif(c.niveis ->> f, '')::int, nullif(s.niveis ->> f, '')::int, nullif(t.niveis ->> f, '')::int, public.nivel_padrao(p.papel, f)) end
    from public.perfis p
    left join public.permissoes c on c.id = 'conta:' || p.id::text and c.empresa_id is not distinct from p.empresa_id
    left join public.permissoes s on c.setor is not null and s.id = 'papel:' || c.setor and s.empresa_id is not distinct from p.empresa_id
    left join public.permissoes t on t.id = 'papel:' || p.papel and t.empresa_id is not distinct from p.empresa_id
    where p.id = auth.uid()), 0);
$$;

-- Permissões extras (sim/não). Hoje: "comentar" nas atividades da Programação.
create or replace function public.extra_padrao(p text, e text) returns boolean
language sql immutable as $$
  select case e when 'comentar' then p in ('admin', 'gerente', 'tecnico', 'cliente') else false end;
$$;
create or replace function public.pode_extra(e text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case
      when not p.ativo then false
      when p.papel in ('admin', 'gerente') then true
      else coalesce((c.extras ->> e)::boolean, (s.extras ->> e)::boolean, (t.extras ->> e)::boolean, public.extra_padrao(p.papel, e)) end
    from public.perfis p
    left join public.permissoes c on c.id = 'conta:' || p.id::text and c.empresa_id is not distinct from p.empresa_id
    left join public.permissoes s on c.setor is not null and s.id = 'papel:' || c.setor and s.empresa_id is not distinct from p.empresa_id
    left join public.permissoes t on t.id = 'papel:' || p.papel and t.empresa_id is not distinct from p.empresa_id
    where p.id = auth.uid()), false);
$$;

-- Comentários da Programação: passam a seguir a permissão "comentar" (as regras da tabela comentarios já usam esta função).
create or replace function public.pode_comentar() returns boolean
language sql stable security definer set search_path = public as $$
  select public.pode_extra('comentar') and public.nivel_ferr('programacao') >= 1;
$$;
-- 21/12/2026: comentar passou a seguir só o tipo/setor (sem ajuste por conta): ver comentar-so-pelo-tipo.sql (rode depois deste).

-- Regras restritivas: cada tabela fica presa ao nível da ferramenta dona dela.
-- ler = nível mínimo para ler (0 = não restringe a leitura), gravar = nível mínimo para incluir, alterar e apagar.
do $$
declare
  r record;
begin
  for r in select * from (values
    -- Programação (nível 3 = lançar avanço já grava a semana, justificativas e marcações)
    ('programacoes_campo', 'programacao', 1, 3), ('edicoes_atividade', 'programacao', 1, 3), ('justificativas', 'programacao', 1, 3),
    ('programacoes_versoes', 'programacao', 1, 3), ('projeto_marcas', 'programacao', 1, 3), ('projetos_web', 'programacao', 1, 3),
    ('documentos_notas', 'programacao', 1, 3), ('programacoes_partes', 'programacao', 1, 3), -- partes por técnico (base-por-disciplina.sql; pulada se ainda não existir)
    -- Demais ferramentas (gravar = acesso total). Cronograma e Milestones são lidos também pelo Início, pelo 6WLA
    -- e pelo Fluxograma, então a leitura deles não é restringida aqui.
    ('wla_itens', 'wla', 1, 4), ('pull_itens', 'pull', 1, 4), ('sala_guerra', 'salaguerra', 1, 4),
    ('sup_itens', 'suprimentos', 1, 4), ('ef_itens', 'mapaefetivo', 1, 4), ('med_itens', 'medicao', 1, 4),
    ('takeoff_itens', 'takeoff', 1, 4), ('rel_itens', 'relatorios', 1, 4), ('compromissos', 'compromissos', 1, 4),
    ('fluxo_vinculos', 'fluxo', 1, 4), ('cronogramas', 'cronograma', 0, 4), ('marcos_entregas', 'milestones', 0, 4),
    ('hh_itens', 'hh', 1, 4) -- VÉRTICE HH (hh.sql, 21/12/2026)
  ) as x(tabela, ferr, ler, gravar)
  loop
    if to_regclass('public.' || r.tabela) is null then
      raise notice 'Tabela % não existe neste banco: pulada.', r.tabela;
      continue;
    end if;
    execute format('drop policy if exists perm_ler on public.%I', r.tabela);
    execute format('drop policy if exists perm_inserir on public.%I', r.tabela);
    execute format('drop policy if exists perm_alterar on public.%I', r.tabela);
    execute format('drop policy if exists perm_apagar on public.%I', r.tabela);
    if r.ler > 0 then
      execute format('create policy perm_ler on public.%I as restrictive for select using ((select public.nivel_ferr(%L)) >= %s)', r.tabela, r.ferr, r.ler);
    end if;
    execute format('create policy perm_inserir on public.%I as restrictive for insert with check ((select public.nivel_ferr(%L)) >= %s)', r.tabela, r.ferr, r.gravar);
    execute format('create policy perm_alterar on public.%I as restrictive for update using ((select public.nivel_ferr(%L)) >= %s) with check ((select public.nivel_ferr(%L)) >= %s)', r.tabela, r.ferr, r.gravar, r.ferr, r.gravar);
    execute format('create policy perm_apagar on public.%I as restrictive for delete using ((select public.nivel_ferr(%L)) >= %s)', r.tabela, r.ferr, r.gravar);
  end loop;
end $$;

-- Para conferir o nível de uma conta (rode logado como ela, ou troque auth.uid() por um id):
-- select public.nivel_ferr('programacao'), public.nivel_ferr('wla'), public.pode_extra('comentar');
