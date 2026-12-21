-- =====================================================================================================================
-- VÉRTICE SaaS · Fase 1 · Passo 1: dados separados por EMPRESA e por OBRA (pedido do MARLON, 03/12/2026).
--
-- O que este arquivo faz:
--   1. Cria as tabelas empresas e obras. Tudo o que já existe no banco vai para a "Empresa principal" e a
--      "Obra principal" (as do MARLON; os nomes podem ser trocados depois no sistema web).
--   2. Põe as colunas empresa_id e obra_id em TODAS as tabelas de dados (programação, 6WLA, Pull Planning, Sala de
--      Guerra, Suprimentos, Medição, Take Off, Compromissos, Mapa de Efetivo, Produtividade, versões, comentários,
--      cadastros, espelho do tablet...). As linhas que já existem ganham a Obra principal; as novas ganham sozinhas
--      a obra aberta por quem grava (o tablet antigo continua funcionando sem mudar nada).
--   3. Regras de acesso (RLS): cada conta só lê e grava a obra aberta, e só obras da própria empresa. Uma empresa nunca
--      vê contas, permissões, convites, dados nem arquivos (PDFs, fotos, anexos) de outra.
--   4. Funções para o sistema web: lista de obras (seletor no topo), criar e renomear obra, obra padrão de cada conta
--      (a que o tablet e o primeiro acesso usam), e nova_empresa() para cadastrar um cliente novo pelo SQL Editor.
--
-- Não apaga nada. Roda numa transação só: se der qualquer erro, nada muda. Pode rodar de novo quando quiser.
-- Como rodar: Supabase > SQL Editor > New query > colar este arquivo inteiro > Run.
--   (Desligue a tradução automática do navegador antes de colar: ela troca palavras do SQL.)
--
-- REGRA para quem criar tabela nova depois: rode este arquivo de novo depois do .sql novo (ele pega todas as
-- tabelas sozinho). Por isso ele é o ÚLTIMO da lista em ferramentas/montar-banco-completo.py.
-- O passo 2 (multi-empresa-passo2.sql) só pode rodar com o APK novo em todos os tablets: leia docs/SAAS-MULTIEMPRESA.md.
-- =====================================================================================================================

begin;

-- ------------------------------------------------------------------------------------------------ 1) Empresas e obras
create table if not exists public.empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create table if not exists public.obras (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  nome text not null,
  codigo text not null default '',
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create index if not exists obras_empresa on public.obras (empresa_id);

-- Dados comerciais e situação da licença (Gestão SaaS, saas-gestao.sql). Ficam aqui porque as regras de acesso abaixo
-- dependem deles. Empresa suspensa ou cancelada: sem acesso. Vencida: só leitura por "carencia_dias", depois sem acesso.
alter table public.empresas add column if not exists nome_exibicao text not null default '';
alter table public.empresas add column if not exists cnpj text not null default '';
alter table public.empresas add column if not exists email_contato text not null default '';
alter table public.empresas add column if not exists telefone text not null default '';
alter table public.empresas add column if not exists status text not null default 'ativa';
alter table public.empresas add column if not exists vencimento date;              -- vazio = sem vencimento
alter table public.empresas add column if not exists carencia_dias int not null default 15;
alter table public.empresas add column if not exists limite_usuarios int;          -- vazio = sem limite
alter table public.empresas add column if not exists limite_obras int;
alter table public.empresas add column if not exists atualizado_em timestamptz not null default now();
alter table public.empresas drop constraint if exists empresas_status_check;
alter table public.empresas add constraint empresas_status_check check (status in ('ativa', 'teste', 'suspensa', 'cancelada', 'vencida'));
alter table public.obras add column if not exists descricao text not null default '';
alter table public.obras add column if not exists status text not null default 'ativa';
alter table public.obras add column if not exists responsavel_id uuid;
alter table public.obras add column if not exists atualizado_em timestamptz not null default now();

-- Empresa e obra principais (ids fixos): na primeira vez, recebem tudo o que já existe.
insert into public.empresas (id, nome) values ('00000000-0000-4000-8000-000000000001', 'Empresa principal')
  on conflict (id) do nothing;
insert into public.obras (id, empresa_id, nome) values ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Obra principal')
  on conflict (id) do nothing;

-- Contas: empresa e obra padrão (a do tablet e a que abre no primeiro acesso).
alter table public.perfis add column if not exists empresa_id uuid;  -- (permissoes.sql também cria, sem a ligação)
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'perfis_empresa_id_fkey') then
    alter table public.perfis add constraint perfis_empresa_id_fkey foreign key (empresa_id) references public.empresas(id);
  end if;
end $$;
alter table public.perfis add column if not exists obra_padrao uuid references public.obras(id) on delete set null;
create index if not exists perfis_empresa on public.perfis (empresa_id);

-- Só na primeira vez (quando ainda não há conta ligada a empresa nenhuma): todas as contas de hoje são da Empresa principal.
-- Depois disso, conta sem empresa é conta que se cadastrou sem convite de nenhuma empresa, e fica sem acesso.
do $$ begin
  if not exists (select 1 from public.perfis where empresa_id is not null) then
    update public.perfis set empresa_id = '00000000-0000-4000-8000-000000000001' where empresa_id is null;
  end if;
end $$;

-- Histórico de qual empresa é cada conta (não se apaga quando a conta é excluída: os arquivos que ela enviou continuam
-- sendo da empresa dela).
create table if not exists public.empresa_das_contas (
  usuario_id uuid primary key,
  empresa_id uuid not null references public.empresas(id) on delete cascade
);
alter table public.empresa_das_contas enable row level security; -- sem regra de leitura: só as funções abaixo usam
insert into public.empresa_das_contas (usuario_id, empresa_id)
  select id, empresa_id from public.perfis where empresa_id is not null
  on conflict (usuario_id) do update set empresa_id = excluded.empresa_id;

create or replace function public.guardar_empresa_da_conta() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.empresa_id is not null then
    insert into public.empresa_das_contas (usuario_id, empresa_id) values (new.id, new.empresa_id)
      on conflict (usuario_id) do update set empresa_id = excluded.empresa_id;
  end if;
  return new;
end $$;
drop trigger if exists guardar_empresa_da_conta on public.perfis;
create trigger guardar_empresa_da_conta after insert or update of empresa_id on public.perfis
  for each row execute function public.guardar_empresa_da_conta();

-- ------------------------------------------------------------------------------------------------ 2) Quem sou eu
-- Empresa da conta que está usando o sistema.
create or replace function public.minha_empresa() returns uuid
language sql stable security definer set search_path = public as $$
  select empresa_id from public.perfis where id = auth.uid();
$$;

-- Situação de acesso da empresa: 'total', 'leitura' (vencida, dentro da carência) ou 'bloqueado'.
create or replace function public.empresa_acesso(emp uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when e.id is null or e.status in ('suspensa', 'cancelada') then 'bloqueado'
    when e.status = 'vencida' or (e.vencimento is not null and e.vencimento < current_date) then
      case when current_date <= coalesce(e.vencimento, current_date) + e.carencia_dias then 'leitura' else 'bloqueado' end
    else 'total' end
  from (select emp as id) x left join public.empresas e on e.id = x.id;
$$;
-- A conta pode gravar (empresa com acesso total). Usada nas regras de gravação de todas as tabelas.
create or replace function public.empresa_pode_gravar() returns boolean
language sql stable security definer set search_path = public as $$
  select public.empresa_acesso(public.minha_empresa()) = 'total';
$$;

-- Obra aberta: a que a aba do navegador pediu (cabeçalho x-obra, mandado pelo seletor do topo) se for da empresa da
-- conta; senão a obra padrão da conta; senão a primeira obra da empresa. O tablet não manda cabeçalho: usa a padrão.
create or replace function public.obra_atual() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare
  emp uuid; padrao uuid; pedido text; o uuid;
begin
  if auth.uid() is null then return null; end if;
  select empresa_id, obra_padrao into emp, padrao from public.perfis where id = auth.uid();
  if emp is null or public.empresa_acesso(emp) = 'bloqueado' then return null; end if;
  begin
    pedido := current_setting('request.headers', true)::json ->> 'x-obra';
  exception when others then pedido := null;
  end;
  if pedido ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select id into o from public.obras where id = pedido::uuid and empresa_id = emp and ativo;
    if o is not null then return o; end if;
  end if;
  if padrao is not null then
    select id into o from public.obras where id = padrao and empresa_id = emp and ativo;
    if o is not null then return o; end if;
  end if;
  select id into o from public.obras where empresa_id = emp and ativo order by criado_em, id limit 1;
  return o;
end $$;

create or replace function public.eh_admin_da_empresa() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'gerente') and empresa_id is not null);
$$;

-- ------------------------------------------------------------------------------------------------ 3) Preencher sozinho
-- Linha nova sem obra (tablet antigo, telas que não sabem de obra, gatilhos): recebe a obra aberta de quem grava.
-- A empresa sempre vem da obra. Pelo SQL Editor (sem conta) vale a Obra principal.
create or replace function public.preencher_obra() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.obra_id is null then new.obra_id := public.obra_atual(); end if;
  if new.obra_id is null and auth.uid() is null then new.obra_id := '00000000-0000-4000-8000-000000000002'; end if;
  new.empresa_id := (select empresa_id from public.obras where id = new.obra_id);
  return new;
end $$;

-- Tabelas da empresa (sem obra): convites e permissões.
create or replace function public.preencher_empresa() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.empresa_id is null then new.empresa_id := public.minha_empresa(); end if;
  if new.empresa_id is null and auth.uid() is null then new.empresa_id := '00000000-0000-4000-8000-000000000001'; end if;
  return new;
end $$;

-- ------------------------------------------------------------------------------------------------ 4) Todas as tabelas de dados
-- Toda tabela do esquema public com RLS ligado, menos as da empresa (tratadas no item 5) e as cópias de segurança.
create or replace function public.tabelas_por_obra() returns setof text
language sql stable as $$
  select c.relname::text from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relrowsecurity
     and c.relname not in ('empresas', 'obras', 'perfis', 'convites', 'permissoes', 'perfis_fotos', 'empresa_das_contas',
                           'super_admins', 'modulos', 'assinaturas', 'licencas', 'empresa_modulos', 'auditoria')
     and c.relname not like '%\_copia\_%'
   order by 1;
$$;
revoke execute on function public.tabelas_por_obra() from public, anon, authenticated;

do $$
declare
  t text; trg record; faltam bigint;
begin
  for t in select * from public.tabelas_por_obra() loop
    -- Coluna nova já nasce preenchida com a Obra principal nas linhas que existem (sem regravar linha nenhuma).
    execute format('alter table public.%I add column if not exists obra_id uuid default %L references public.obras(id)', t, '00000000-0000-4000-8000-000000000002');
    execute format('alter table public.%I add column if not exists empresa_id uuid default %L references public.empresas(id)', t, '00000000-0000-4000-8000-000000000001');
    execute format('alter table public.%I alter column obra_id drop default', t);
    execute format('alter table public.%I alter column empresa_id drop default', t);
    -- Linhas sem obra (só se a coluna já existia vazia): Obra principal, sem disparar os gatilhos da tabela.
    execute format('select count(*) from public.%I where obra_id is null or empresa_id is null', t) into faltam;
    if faltam > 0 then
      for trg in select tgname from pg_trigger where tgrelid = ('public.' || t)::regclass and not tgisinternal and tgenabled = 'O' loop
        execute format('alter table public.%I disable trigger %I', t, trg.tgname);
      end loop;
      execute format('update public.%I set obra_id = coalesce(obra_id, %L), empresa_id = %L where obra_id is null or empresa_id is null',
        t, '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001');
      for trg in select tgname from pg_trigger where tgrelid = ('public.' || t)::regclass and not tgisinternal and tgenabled = 'D' loop
        execute format('alter table public.%I enable trigger %I', t, trg.tgname);
      end loop;
    end if;
    execute format('alter table public.%I alter column obra_id set not null', t);
    execute format('alter table public.%I alter column empresa_id set not null', t);
    execute format('create index if not exists %I on public.%I (obra_id)', t || '_obra', t);
    -- O nome começa com "a_" para este gatilho rodar antes dos outros (eles já veem a obra preenchida).
    execute format('drop trigger if exists a_preencher_obra on public.%I', t);
    execute format('create trigger a_preencher_obra before insert or update of obra_id on public.%I for each row execute function public.preencher_obra()', t);
    -- Regra restritiva: soma-se às regras que a tabela já tem (dono, disciplina, permissões) e não troca nenhuma delas.
    execute format('drop policy if exists obra_isolar on public.%I', t);
    execute format('create policy obra_isolar on public.%I as restrictive for all to public using (obra_id = (select public.obra_atual())) with check (obra_id = (select public.obra_atual()))', t);
    -- Empresa vencida (carência) só lê: incluir, alterar e apagar exigem licença em dia.
    execute format('drop policy if exists licenca_gravar on public.%I', t);
    execute format('drop policy if exists licenca_alterar on public.%I', t);
    execute format('drop policy if exists licenca_apagar on public.%I', t);
    execute format('create policy licenca_gravar on public.%I as restrictive for insert to public with check ((select public.empresa_pode_gravar()))', t);
    execute format('create policy licenca_alterar on public.%I as restrictive for update to public using ((select public.empresa_pode_gravar()))', t);
    execute format('create policy licenca_apagar on public.%I as restrictive for delete to public using ((select public.empresa_pode_gravar()))', t);
  end loop;
end $$;

-- ------------------------------------------------------------------------------------------------ 5) Tabelas da empresa
alter table public.convites add column if not exists empresa_id uuid references public.empresas(id) on delete cascade;
alter table public.convites add column if not exists obra_id uuid references public.obras(id) on delete set null;
alter table public.permissoes add column if not exists empresa_id uuid;  -- (permissoes.sql também cria, sem a ligação)
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'permissoes_empresa_id_fkey') then
    alter table public.permissoes add constraint permissoes_empresa_id_fkey foreign key (empresa_id) references public.empresas(id) on delete cascade;
  end if;
end $$;
update public.convites set empresa_id = '00000000-0000-4000-8000-000000000001' where empresa_id is null;
update public.permissoes set empresa_id = '00000000-0000-4000-8000-000000000001' where empresa_id is null;
alter table public.convites alter column empresa_id set not null;
alter table public.permissoes alter column empresa_id set not null;
-- Limite de usuários do plano: contas ativas + convites pendentes + as que vão entrar não passam do limite.
create or replace function public.conferir_limite_usuarios(emp uuid, novas int) returns void
language plpgsql security definer set search_path = public as $$
declare lim int; usadas int;
begin
  select limite_usuarios into lim from public.empresas where id = emp;
  if lim is null then return; end if;
  usadas := (select count(*) from public.perfis where empresa_id = emp and ativo)
          + (select count(*) from public.convites where empresa_id = emp);
  if usadas + novas > lim then
    raise exception 'Limite de % usuários do plano atingido. Fale com o VÉRTICE para ampliar.', lim using errcode = '42501';
  end if;
end $$;

-- Convite feito com uma obra aberta: a conta nova começa nessa obra.
create or replace function public.preencher_convite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.empresa_id is null then new.empresa_id := public.minha_empresa(); end if;
  if new.empresa_id is null and auth.uid() is null then new.empresa_id := '00000000-0000-4000-8000-000000000001'; end if;
  if new.obra_id is null then new.obra_id := public.obra_atual(); end if;
  if auth.uid() is not null and public.empresa_acesso(new.empresa_id) <> 'total' then
    raise exception 'A licença desta empresa não está em dia: não é possível convidar contas.' using errcode = '42501';
  end if;
  perform public.conferir_limite_usuarios(new.empresa_id, 1);
  return new;
end $$;
drop trigger if exists a_preencher_empresa on public.convites;
create trigger a_preencher_empresa before insert on public.convites for each row execute function public.preencher_convite();
drop trigger if exists a_preencher_empresa on public.permissoes;
create trigger a_preencher_empresa before insert on public.permissoes for each row execute function public.preencher_empresa();

do $$
declare t text;
begin
  foreach t in array array['convites', 'permissoes'] loop
    execute format('drop policy if exists empresa_isolar on public.%I', t);
    execute format('create policy empresa_isolar on public.%I as restrictive for all to public using (empresa_id = (select public.minha_empresa())) with check (empresa_id = (select public.minha_empresa()))', t);
  end loop;
end $$;

-- Contas: cada conta vê a si mesma e as contas da própria empresa.
drop policy if exists empresa_isolar on public.perfis;
create policy empresa_isolar on public.perfis as restrictive for all to public
  using (id = auth.uid() or empresa_id = (select public.minha_empresa()))
  with check (id = auth.uid() or empresa_id = (select public.minha_empresa()));
-- Fotos de perfil: só as das contas da mesma empresa.
drop policy if exists empresa_isolar on public.perfis_fotos;
create policy empresa_isolar on public.perfis_fotos as restrictive for all to public
  using (exists (select 1 from public.empresa_das_contas e where e.usuario_id = perfis_fotos.id and e.empresa_id = (select public.minha_empresa())))
  with check (exists (select 1 from public.empresa_das_contas e where e.usuario_id = perfis_fotos.id and e.empresa_id = (select public.minha_empresa())));

-- Editar ou excluir conta (editar_conta, excluir_conta e telas): só conta da mesma empresa; a empresa de uma conta só
-- muda pelo SQL Editor. Vale para qualquer versão dessas funções (elas estão em vários arquivos).
create or replace function public.proteger_conta_da_empresa() returns trigger
language plpgsql security definer set search_path = public as $$
declare emp uuid;
begin
  if auth.uid() is null then return coalesce(new, old); end if;
  emp := public.minha_empresa();
  if old.id <> auth.uid() and old.empresa_id is distinct from emp then
    raise exception 'Esta conta é de outra empresa.' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'A empresa de uma conta só muda pelo suporte do VÉRTICE.' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.ativo and not old.ativo and new.empresa_id is not null then
    perform public.conferir_limite_usuarios(new.empresa_id, 1);
  end if;
  if tg_op = 'UPDATE' and new.obra_padrao is not null and new.obra_padrao is distinct from old.obra_padrao
     and not exists (select 1 from public.obras where id = new.obra_padrao and empresa_id = new.empresa_id) then
    raise exception 'Obra de outra empresa.' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists proteger_conta_da_empresa on public.perfis;
create trigger proteger_conta_da_empresa before update or delete on public.perfis
  for each row execute function public.proteger_conta_da_empresa();

-- Conta nova: entra na empresa (e obra) do convite. Sem convite, NUNCA entra em empresa nenhuma (sem acesso), para
-- nenhum cliente receber acesso sem aprovação (pedido do MARLON, 03/12/2026). Única exceção: banco novo, sem nenhuma
-- conta ainda (a primeira vira administradora da Empresa principal).
create or replace function public.criar_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c public.convites%rowtype;
  emp uuid; obra uuid;
begin
  select * into c from public.convites where email = lower(new.email);
  if c.email is not null then
    emp := c.empresa_id; obra := c.obra_id;
  elsif not exists (select 1 from public.perfis) then
    emp := '00000000-0000-4000-8000-000000000001';
  end if;
  insert into public.perfis (id, email, nome, matricula, papel, disciplina, empresa_id, obra_padrao)
  values (
    new.id, new.email,
    coalesce(nullif(new.raw_user_meta_data->>'nome', ''), c.nome, ''),
    coalesce(nullif(new.raw_user_meta_data->>'matricula', ''), c.matricula, ''),
    case when c.papel is not null then c.papel
         when emp is not null and not exists (select 1 from public.perfis where papel = 'admin' and empresa_id = emp) then 'admin'
         else 'apropriador' end,
    coalesce(c.disciplina, ''),
    emp, obra
  )
  on conflict (id) do nothing;
  delete from public.convites where email = lower(new.email);
  return new;
end $$;

-- ------------------------------------------------------------------------------------------------ 6) Obras no sistema web
-- Obras que a conta pode abrir (seletor do topo). atual = a aberta nesta aba; padrao = a do tablet / primeiro acesso.
create or replace function public.minhas_obras()
returns table (id uuid, nome text, codigo text, empresa_id uuid, empresa_nome text, atual boolean, padrao boolean)
language sql stable security definer set search_path = public as $$
  select o.id, o.nome, o.codigo, o.empresa_id, e.nome, o.id = public.obra_atual(), o.id = p.obra_padrao
    from public.perfis p
    join public.obras o on o.empresa_id = p.empresa_id and o.ativo
    join public.empresas e on e.id = o.empresa_id
   where p.id = auth.uid() and p.ativo
   order by o.criado_em, o.id;
$$;

-- Criar obra (p_id vazio) ou renomear. Só o administrador da empresa.
create or replace function public.salvar_obra(p_id uuid, p_nome text, p_codigo text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare emp uuid := public.minha_empresa(); r uuid;
begin
  if not public.eh_admin_da_empresa() then raise exception 'Só o administrador cria ou renomeia obras.' using errcode = '42501'; end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'Dê um nome para a obra.'; end if;
  if p_id is null then
    if (select limite_obras from public.empresas where id = emp) <= (select count(*) from public.obras where empresa_id = emp and ativo) then
      raise exception 'Limite de obras do plano atingido. Fale com o VÉRTICE para ampliar.' using errcode = '42501';
    end if;
    insert into public.obras (empresa_id, nome, codigo) values (emp, trim(p_nome), coalesce(trim(p_codigo), '')) returning id into r;
  else
    update public.obras set nome = trim(p_nome), codigo = coalesce(trim(p_codigo), codigo)
     where id = p_id and empresa_id = emp returning id into r;
    if r is null then raise exception 'Obra não encontrada nesta empresa.'; end if;
  end if;
  return r;
end $$;

create or replace function public.renomear_empresa(p_nome text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin_da_empresa() then raise exception 'Só o administrador renomeia a empresa.' using errcode = '42501'; end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'Dê um nome para a empresa.'; end if;
  update public.empresas set nome = trim(p_nome) where id = public.minha_empresa();
end $$;

-- Obra padrão de uma conta (a que o tablet dela usa). O administrador muda a de qualquer conta da empresa.
create or replace function public.definir_obra_padrao(p_conta uuid, p_obra uuid) returns void
language plpgsql security definer set search_path = public as $$
declare emp uuid := public.minha_empresa();
begin
  if not public.eh_admin_da_empresa() then raise exception 'Só o administrador muda a obra padrão das contas.' using errcode = '42501'; end if;
  if not exists (select 1 from public.obras where id = p_obra and empresa_id = emp) then raise exception 'Obra de outra empresa.'; end if;
  update public.perfis set obra_padrao = p_obra where id = p_conta and empresa_id = emp;
  if not found then raise exception 'Conta de outra empresa.'; end if;
end $$;

-- Lista das obras e das contas para a janela "Obras" do administrador (perfis já está liberada pela regra acima).
grant select on public.empresas, public.obras to authenticated;
alter table public.empresas enable row level security;
alter table public.obras enable row level security;
drop policy if exists ler on public.empresas;
create policy ler on public.empresas for select to authenticated using (id = (select public.minha_empresa()));
drop policy if exists ler on public.obras;
create policy ler on public.obras for select to authenticated using (empresa_id = (select public.minha_empresa()));

-- Cliente novo (só pelo SQL Editor, pelo dono do VÉRTICE):
--   select public.nova_empresa('Construtora X', 'Obra Y', 'admin@construtorax.com.br', 'Nome do administrador');
-- Cria a empresa, a primeira obra e o convite de administrador. A pessoa entra em "Criar conta" com esse e-mail.
create or replace function public.nova_empresa(p_empresa text, p_obra text, p_email_admin text, p_nome_admin text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare emp uuid; obra uuid;
begin
  -- Empresa nova nasce em teste por 30 dias (10 usuários, 1 obra); o super administrador muda em Gestão SaaS.
  insert into public.empresas (nome, status, vencimento, limite_usuarios, limite_obras)
    values (trim(p_empresa), 'teste', current_date + 30, 10, 1) returning id into emp;
  insert into public.obras (empresa_id, nome) values (emp, trim(p_obra)) returning id into obra;
  if to_regclass('public.assinaturas') is not null then  -- saas-gestao.sql já rodou
    insert into public.assinaturas (empresa_id, plano) values (emp, 'Teste') on conflict do nothing;
    insert into public.empresa_modulos (empresa_id, modulo) select emp, codigo from public.modulos where ativo on conflict do nothing;
    perform public.saas_registrar_licenca(emp, 'Empresa cadastrada pelo SQL Editor');
  end if;
  insert into public.convites (email, nome, papel, empresa_id, obra_id)
    values (lower(trim(p_email_admin)), coalesce(p_nome_admin, ''), 'admin', emp, obra)
    on conflict (email) do update set papel = 'admin', empresa_id = excluded.empresa_id, obra_id = excluded.obra_id, nome = excluded.nome;
  return emp;
end $$;

revoke execute on function public.nova_empresa(text, text, text, text) from public, anon, authenticated;
revoke execute on function public.salvar_obra(uuid, text, text), public.renomear_empresa(text), public.definir_obra_padrao(uuid, uuid),
  public.minhas_obras() from public, anon;
grant execute on function public.salvar_obra(uuid, text, text), public.renomear_empresa(text), public.definir_obra_padrao(uuid, uuid),
  public.minhas_obras(), public.obra_atual(), public.minha_empresa() to authenticated;

-- ------------------------------------------------------------------------------------------------ 7) Funções que buscam por id
-- Funções "security definer" não passam pelo RLS: as que procuram linhas pelo id passam a olhar só a obra (ou a
-- empresa) certa. Assim continuam certas mesmo quando duas obras tiverem o mesmo id (ex.: a mesma semana).

-- Permissões: tipo de conta e setor são da empresa da conta.
-- Módulo fora do plano (empresa_modulos, saas-gestao.sql): nível 0 para qualquer conta, até o administrador.
create or replace function public.modulo_liberado(f text) returns boolean
language sql stable security definer set search_path = public as $$
  select true;
$$;
do $$ begin
  if to_regclass('public.empresa_modulos') is not null then
    execute $f$
create or replace function public.modulo_liberado(f text) returns boolean
language sql stable security definer set search_path = public as $c$
  select not exists (
    select 1 from public.empresa_modulos m join public.perfis p on p.empresa_id = m.empresa_id
     where p.id = auth.uid() and m.modulo = f
       and (not m.liberado or (m.data_expiracao is not null and m.data_expiracao < current_date)));
$c$;
$f$;
  end if;
end $$;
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

-- Partes da Programação por técnico (base-por-disciplina.sql): a semana é a da mesma obra.
create or replace function public.programacao_partes_sync(sem text, obra uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.programacoes_partes where semana_id = sem and obra_id = obra;
  insert into public.programacoes_partes (obra_id, semana_id, dono, linhas, atividades, atualizado_em)
  select obra, sem, x.dono, jsonb_agg(x.l order by x.n), count(*) filter (where x.l->>'t' = 'a'), now()
    from (select coalesce(nullif(l->>'criado_por', ''), 'geral') dono, l, n
            from public.programacoes_campo c, jsonb_array_elements(coalesce(c.dados->'linhas', '[]'::jsonb)) with ordinality as e(l, n)
           where c.id = sem and c.obra_id = obra) x
   group by x.dono;
end $$;
-- Versão antiga (só a semana): usa a obra aberta.
create or replace function public.programacao_partes_sync(sem text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.programacao_partes_sync(sem, coalesce(public.obra_atual(), '00000000-0000-4000-8000-000000000002'));
end $$;
create or replace function public.programacao_partes_apos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.programacao_partes_sync(new.id, new.obra_id);
  return null;
end $$;

-- Versões salvas da semana: as 80 mais novas e a primeira de cada dia (90 dias), contadas dentro da mesma obra.
create or replace function public.guardar_versao_programacao() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.dados is distinct from new.dados and jsonb_array_length(coalesce(old.dados->'linhas', '[]'::jsonb)) > 0
     and not exists (select 1 from public.programacoes_versoes v where v.semana_id = old.id and v.obra_id = old.obra_id
                     and v.criado_em > now() - interval '10 minutes') then
    insert into public.programacoes_versoes (obra_id, semana_id, dados, motivo, versao_de, usuario_id)
      values (old.obra_id, old.id, old.dados, 'automática', old.atualizado_em, old.usuario_id);
  end if;
  delete from public.programacoes_versoes where semana_id = old.id and obra_id = old.obra_id
    and id not in (select id from public.programacoes_versoes where semana_id = old.id and obra_id = old.obra_id order by criado_em desc limit 80)
    and id not in (select distinct on (criado_em::date) id from public.programacoes_versoes
                   where semana_id = old.id and obra_id = old.obra_id and criado_em > now() - interval '90 days' order by criado_em::date, criado_em);
  return new;
end $$;

-- Numeração das solicitações de Suprimentos: a sequência é de cada obra.
do $$ begin
  if to_regclass('public.sup_numeracao') is not null then
    execute $f$
create or replace function public.sup_proximo_numero(p_chave text, p_minimo integer default 0)
returns integer language plpgsql security definer set search_path = public as $c$
declare n integer; obra uuid := public.obra_atual();
begin
  if not public.conta_ativa() or obra is null then raise exception 'Conta sem acesso.'; end if;
  for i in 1 .. 3 loop
    update public.sup_numeracao s set ultimo = greatest(s.ultimo, coalesce(p_minimo, 0)) + 1
     where s.chave = p_chave and s.obra_id = obra returning s.ultimo into n;
    if n is not null then return n; end if;
    begin
      insert into public.sup_numeracao (obra_id, chave, ultimo) values (obra, p_chave, greatest(coalesce(p_minimo, 0), 0) + 1)
        returning ultimo into n;
      return n;
    exception when unique_violation then null; -- outra gravação criou ao mesmo tempo: tenta de novo
    end;
  end loop;
  raise exception 'Não foi possível numerar agora. Tente de novo.';
end $c$;
$f$;
  end if;
end $$;

-- ------------------------------------------------------------------------------------------------ 8) Arquivos (Storage)
-- PDFs, fotos e anexos de todos os buckets: cada empresa só abre, envia, troca ou apaga arquivos enviados por contas
-- da própria empresa. Os caminhos dos arquivos não mudam (nada precisa ser movido). Arquivo sem dono = Empresa principal.
create or replace function public.arquivo_da_minha_empresa(dono text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select e.empresa_id from public.empresa_das_contas e where e.usuario_id::text = nullif(dono, '')),
    case when nullif(dono, '') is null then '00000000-0000-4000-8000-000000000001'::uuid end
  ) = public.minha_empresa();
$$;
grant execute on function public.arquivo_da_minha_empresa(text) to authenticated;

do $$
declare dono text;
begin
  if to_regclass('storage.objects') is null then return; end if;
  if exists (select 1 from information_schema.columns where table_schema = 'storage' and table_name = 'objects' and column_name = 'owner_id') then
    dono := 'coalesce(owner_id, owner::text)';
  else
    dono := 'owner::text';
  end if;
  execute 'drop policy if exists empresa_isolar on storage.objects';
  execute format('create policy empresa_isolar on storage.objects as restrictive for all to authenticated using (public.arquivo_da_minha_empresa(%s)) with check (public.arquivo_da_minha_empresa(%s))', dono, dono);
end $$;

notify pgrst, 'reload schema';
commit;

-- Conferência (aparece embaixo, em Results): cada obra com as contas da empresa e as semanas da Programação.
select e.nome as empresa, o.nome as obra,
       (select count(*) from public.perfis p where p.empresa_id = e.id) as contas,
       (select count(*) from public.perfis p where p.empresa_id is null) as contas_sem_empresa,
       (select count(*) from public.programacoes_campo pc where pc.obra_id = o.id) as semanas
  from public.obras o join public.empresas e on e.id = o.empresa_id order by e.criado_em, o.criado_em;
