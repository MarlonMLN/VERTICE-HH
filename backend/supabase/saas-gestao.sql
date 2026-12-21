-- =====================================================================================================================
-- VÉRTICE | Gestão SaaS (pedido do MARLON, 03/12/2026)
-- Super administrador do VÉRTICE, planos e licenças, módulos por empresa, situação da empresa (ativa, teste, suspensa,
-- cancelada, vencida) e registro de auditoria.
--
-- Rodar DEPOIS do multi-empresa.sql (e rodar o multi-empresa.sql de novo sempre que rodar outro .sql).
-- Não muda nenhuma linha de dados das obras nem nenhuma conta: a empresa que já existe recebe o plano "Interno",
-- sem vencimento, sem limite e com todos os módulos liberados.
--
-- O super administrador NÃO lê os dados das obras dos clientes: só cadastro, plano, licença, quantidades e auditoria.
--
-- DEPOIS DE RODAR, defina quem é o super administrador (troque pelo SEU e-mail de login, uma vez só):
--   insert into public.super_admins (email) values ('seu-email-de-login@exemplo.com') on conflict do nothing;
-- =====================================================================================================================

begin;

-- ------------------------------------------------------------------------------------------------ 1) Tabelas
create table if not exists public.super_admins (
  email text primary key,
  criado_em timestamptz not null default now()
);

create table if not exists public.modulos (
  codigo text primary key,
  nome text not null,
  descricao text not null default '',
  ativo boolean not null default true,
  ordem int not null default 0
);

-- Assinatura atual de cada empresa (uma por empresa). Status, vencimento e limites valem a partir da tabela empresas
-- (multi-empresa.sql), que é o que as regras de acesso leem; aqui ficam plano e observações.
create table if not exists public.assinaturas (
  empresa_id uuid primary key references public.empresas(id) on delete cascade,
  plano text not null default 'Básico',
  data_inicio date not null default current_date,
  observacoes text not null default '',
  atualizado_em timestamptz not null default now()
);

-- Histórico de licenças: cada mudança de plano, vencimento, limite, módulos ou situação vira uma linha.
create table if not exists public.licencas (
  id bigserial primary key,
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  plano text not null default '',
  status text not null default '',
  vencimento date,
  quantidade_usuarios_permitida int,
  quantidade_obras_permitida int,
  modulos text[] not null default '{}',
  motivo text not null default '',
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists licencas_empresa on public.licencas (empresa_id, criado_em desc);

create table if not exists public.empresa_modulos (
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  modulo text not null references public.modulos(codigo) on delete cascade,
  liberado boolean not null default true,
  data_liberacao date not null default current_date,
  data_expiracao date,
  primary key (empresa_id, modulo)
);

create table if not exists public.auditoria (
  id bigserial primary key,
  empresa_id uuid,
  usuario_id uuid default auth.uid(),
  usuario_email text not null default '',
  acao text not null,
  entidade text not null default '',
  entidade_id text not null default '',
  dados_anteriores jsonb,
  dados_novos jsonb,
  ip text not null default '',
  user_agent text not null default '',
  criado_em timestamptz not null default now()
);
create index if not exists auditoria_empresa on public.auditoria (empresa_id, criado_em desc);

insert into public.modulos (codigo, nome, ordem) values
  ('programacao', 'Programação', 1), ('wla', '6WLA', 2), ('cronograma', 'Cronograma', 3), ('milestones', 'Milestones', 4),
  ('pull', 'Pull Planning', 5), ('salaguerra', 'Ações Sala de Guerra', 6), ('compromissos', 'Compromissos', 7),
  ('suprimentos', 'Suprimentos', 8), ('mapaefetivo', 'Mapa de Efetivo', 9), ('medicao', 'Medição', 10),
  ('takeoff', 'Take Off', 11), ('relatorios', 'Central de Relatórios', 12), ('indices', 'Índices de Produtividade', 13),
  ('memoria', 'Memória da Obra', 14)
on conflict (codigo) do nothing;

-- ------------------------------------------------------------------------------------------------ 2) Quem é super admin
create or replace function public.eh_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from auth.users u join public.super_admins s on lower(s.email) = lower(u.email) where u.id = auth.uid());
$$;
create or replace function public.saas_exigir() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_super_admin() then raise exception 'Só o super administrador do VÉRTICE.' using errcode = '42501'; end if;
end $$;
create or replace function public.sou_super_admin() returns boolean
language sql stable security definer set search_path = public as $$ select public.eh_super_admin(); $$;

-- ------------------------------------------------------------------------------------------------ 3) Acesso (RLS)
-- Leitura: o super admin vê tudo destas tabelas; a empresa vê só o que é dela. Gravação só pelas funções abaixo.
alter table public.super_admins enable row level security;
alter table public.modulos enable row level security;
alter table public.assinaturas enable row level security;
alter table public.licencas enable row level security;
alter table public.empresa_modulos enable row level security;
alter table public.auditoria enable row level security;

revoke all on public.super_admins, public.modulos, public.assinaturas, public.licencas, public.empresa_modulos, public.auditoria
  from anon, authenticated;
grant select on public.modulos, public.assinaturas, public.licencas, public.empresa_modulos, public.auditoria to authenticated;
revoke all on sequence public.licencas_id_seq, public.auditoria_id_seq from anon, authenticated;

drop policy if exists ler on public.modulos;
create policy ler on public.modulos for select to authenticated using (true);
do $$
declare t text;
begin
  foreach t in array array['assinaturas', 'licencas', 'empresa_modulos'] loop
    execute format('drop policy if exists ler on public.%I', t);
    execute format('create policy ler on public.%I for select to authenticated using (empresa_id = (select public.minha_empresa()) or (select public.eh_super_admin()))', t);
  end loop;
end $$;
-- Auditoria: o administrador da empresa vê a da empresa dele; o super admin vê tudo.
drop policy if exists ler on public.auditoria;
create policy ler on public.auditoria for select to authenticated
  using ((empresa_id = (select public.minha_empresa()) and (select public.eh_admin_da_empresa())) or (select public.eh_super_admin()));
-- Empresas e obras: o super admin lê o cadastro (só a tabela empresas/obras, nunca os dados das obras).
drop policy if exists ler_super on public.empresas;
create policy ler_super on public.empresas for select to authenticated using ((select public.eh_super_admin()));
drop policy if exists ler_super on public.obras;
create policy ler_super on public.obras for select to authenticated using ((select public.eh_super_admin()));

-- ------------------------------------------------------------------------------------------------ 4) Módulos por empresa
-- Módulo bloqueado ou expirado para a empresa: nível 0 em qualquer conta (permissoes.sql / multi-empresa.sql).
create or replace function public.modulo_liberado(f text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from public.empresa_modulos m join public.perfis p on p.empresa_id = m.empresa_id
     where p.id = auth.uid() and m.modulo = f
       and (not m.liberado or (m.data_expiracao is not null and m.data_expiracao < current_date)));
$$;

-- A empresa que já existe (e toda empresa sem assinatura): plano Interno, todos os módulos. Não muda nada do uso atual.
insert into public.assinaturas (empresa_id, plano)
  select id, case when id = '00000000-0000-4000-8000-000000000001' then 'Interno' else 'Básico' end from public.empresas
on conflict (empresa_id) do nothing;
insert into public.empresa_modulos (empresa_id, modulo)
  select e.id, m.codigo from public.empresas e cross join public.modulos m
   where not exists (select 1 from public.empresa_modulos x where x.empresa_id = e.id)
on conflict do nothing;

-- ------------------------------------------------------------------------------------------------ 5) Auditoria
create or replace function public.auditar(p_empresa uuid, p_acao text, p_entidade text, p_id text, p_antes jsonb, p_depois jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare h json; ip text := ''; ua text := ''; mail text := '';
begin
  begin
    h := current_setting('request.headers', true)::json;
    ip := coalesce(split_part(h ->> 'x-forwarded-for', ',', 1), '');
    ua := left(coalesce(h ->> 'user-agent', ''), 300);
  exception when others then null;
  end;
  if auth.uid() is not null then select coalesce(email, '') into mail from auth.users where id = auth.uid(); end if;
  insert into public.auditoria (empresa_id, usuario_id, usuario_email, acao, entidade, entidade_id, dados_anteriores, dados_novos, ip, user_agent)
  values (p_empresa, auth.uid(), coalesce(mail, ''), p_acao, p_entidade, coalesce(p_id, ''), p_antes, p_depois, trim(ip), ua);
end $$;
revoke execute on function public.auditar(uuid, text, text, text, jsonb, jsonb) from public, anon, authenticated;

-- Gatilho genérico: cadastro de empresa e obra, licença, módulos, contas, convites, permissões e super admins.
create or replace function public.auditar_linha() returns trigger
language plpgsql security definer set search_path = public as $$
declare antes jsonb; depois jsonb; emp uuid; idt text;
begin
  if tg_op <> 'INSERT' then antes := to_jsonb(old) - 'foto' - 'dados'; end if;
  if tg_op <> 'DELETE' then depois := to_jsonb(new) - 'foto' - 'dados'; end if;
  if tg_op = 'UPDATE' and antes = depois then return new; end if;
  emp := coalesce(depois ->> 'empresa_id', antes ->> 'empresa_id',
                  case when tg_table_name = 'empresas' then coalesce(depois ->> 'id', antes ->> 'id') end)::uuid;
  idt := coalesce(depois ->> 'id', antes ->> 'id', depois ->> 'email', antes ->> 'email', depois ->> 'modulo', antes ->> 'modulo', '');
  perform public.auditar(emp, lower(tg_op), tg_table_name, idt, antes, depois);
  return coalesce(new, old);
end $$;
do $$
declare t text;
begin
  foreach t in array array['empresas', 'obras', 'assinaturas', 'licencas', 'empresa_modulos', 'perfis', 'convites', 'permissoes', 'super_admins'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists z_auditoria on public.%I', t);
      execute format('create trigger z_auditoria after insert or update or delete on public.%I for each row execute function public.auditar_linha()', t);
    end if;
  end loop;
end $$;

-- ------------------------------------------------------------------------------------------------ 6) Painel Gestão SaaS
-- Resumo de uma empresa (sem nenhum dado das obras: só quantidades).
create or replace function public.saas_resumo_empresa(e public.empresas) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', e.id, 'nome', e.nome, 'nome_exibicao', e.nome_exibicao, 'cnpj', e.cnpj, 'email_contato', e.email_contato,
    'telefone', e.telefone, 'status', e.status, 'vencimento', e.vencimento, 'carencia_dias', e.carencia_dias,
    'limite_usuarios', e.limite_usuarios, 'limite_obras', e.limite_obras, 'criado_em', e.criado_em,
    'acesso', public.empresa_acesso(e.id),
    'plano', coalesce((select plano from public.assinaturas a where a.empresa_id = e.id), ''),
    'observacoes', coalesce((select observacoes from public.assinaturas a where a.empresa_id = e.id), ''),
    'usuarios', (select count(*) from public.perfis p where p.empresa_id = e.id and p.ativo),
    'convites', (select count(*) from public.convites c where c.empresa_id = e.id),
    'obras', (select count(*) from public.obras o where o.empresa_id = e.id and o.ativo),
    'admins', coalesce((select jsonb_agg(jsonb_build_object('nome', p.nome, 'email', p.email)) from public.perfis p
                         where p.empresa_id = e.id and p.ativo and p.papel in ('admin', 'gerente')), '[]'::jsonb),
    'modulos', coalesce((select jsonb_agg(m.modulo order by m.modulo) from public.empresa_modulos m
                          where m.empresa_id = e.id and m.liberado and (m.data_expiracao is null or m.data_expiracao >= current_date)), '[]'::jsonb));
$$;
revoke execute on function public.saas_resumo_empresa(public.empresas) from public, anon, authenticated;

create or replace function public.saas_empresas() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.saas_exigir();
  return coalesce((select jsonb_agg(public.saas_resumo_empresa(e) order by e.nome) from public.empresas e), '[]'::jsonb);
end $$;

create or replace function public.saas_painel() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.saas_exigir();
  return jsonb_build_object(
    'empresas', (select count(*) from public.empresas),
    'ativas', (select count(*) from public.empresas e where public.empresa_acesso(e.id) = 'total' and e.status = 'ativa'),
    'teste', (select count(*) from public.empresas where status = 'teste'),
    'suspensas', (select count(*) from public.empresas where status in ('suspensa', 'cancelada')),
    'vencidas', (select count(*) from public.empresas e where public.empresa_acesso(e.id) <> 'total' and e.status not in ('suspensa', 'cancelada')),
    'vencendo', (select count(*) from public.empresas where vencimento between current_date and current_date + 30),
    'usuarios', (select count(*) from public.perfis where ativo and empresa_id is not null),
    'obras', (select count(*) from public.obras where ativo),
    'modulos', (select jsonb_agg(jsonb_build_object('codigo', codigo, 'nome', nome) order by ordem) from public.modulos where ativo));
end $$;

create or replace function public.saas_empresa(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.saas_exigir();
  select public.saas_resumo_empresa(e) into r from public.empresas e where e.id = p_id;
  if r is null then raise exception 'Empresa não encontrada.'; end if;
  return r || jsonb_build_object(
    'obras_lista', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nome', o.nome, 'ativo', o.ativo, 'criado_em', o.criado_em) order by o.criado_em)
                              from public.obras o where o.empresa_id = p_id), '[]'::jsonb),
    'modulos_lista', coalesce((select jsonb_agg(jsonb_build_object('modulo', m.modulo, 'liberado', m.liberado, 'data_expiracao', m.data_expiracao))
                                from public.empresa_modulos m where m.empresa_id = p_id), '[]'::jsonb),
    'historico', coalesce((select jsonb_agg(to_jsonb(l) order by l.criado_em desc) from
                            (select * from public.licencas where empresa_id = p_id order by criado_em desc limit 50) l), '[]'::jsonb),
    'auditoria', coalesce((select jsonb_agg(jsonb_build_object('quando', a.criado_em, 'quem', a.usuario_email, 'acao', a.acao,
                              'entidade', a.entidade, 'ip', a.ip) order by a.criado_em desc) from
                            (select * from public.auditoria where empresa_id = p_id order by criado_em desc limit 100) a), '[]'::jsonb));
end $$;

-- Guarda a licença atual no histórico.
create or replace function public.saas_registrar_licenca(p_id uuid, p_motivo text) returns void
language sql security definer set search_path = public as $$
  insert into public.licencas (empresa_id, plano, status, vencimento, quantidade_usuarios_permitida, quantidade_obras_permitida, modulos, motivo)
  select e.id, coalesce(a.plano, ''), e.status, e.vencimento, e.limite_usuarios, e.limite_obras,
         coalesce((select array_agg(m.modulo order by m.modulo) from public.empresa_modulos m where m.empresa_id = e.id and m.liberado), '{}'),
         coalesce(p_motivo, '')
    from public.empresas e left join public.assinaturas a on a.empresa_id = e.id where e.id = p_id;
$$;
revoke execute on function public.saas_registrar_licenca(uuid, text) from public, anon, authenticated;

-- Cadastrar (p_id vazio) ou editar empresa. Empresa nova nasce em TESTE por 30 dias, com a primeira obra e todos os
-- módulos. d: nome, nome_exibicao, cnpj, email_contato, telefone, obra (nome da 1ª obra), plano, observacoes.
create or replace function public.saas_salvar_empresa(p_id uuid, d jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare emp uuid := p_id;
begin
  perform public.saas_exigir();
  if coalesce(trim(d ->> 'nome'), '') = '' then raise exception 'Dê o nome (razão social) da empresa.'; end if;
  if emp is null then
    insert into public.empresas (nome, nome_exibicao, cnpj, email_contato, telefone, status, vencimento, limite_usuarios, limite_obras)
    values (trim(d ->> 'nome'), coalesce(trim(d ->> 'nome_exibicao'), ''), coalesce(trim(d ->> 'cnpj'), ''),
            lower(coalesce(trim(d ->> 'email_contato'), '')), coalesce(trim(d ->> 'telefone'), ''),
            'teste', current_date + 30, coalesce(nullif(d ->> 'limite_usuarios', '')::int, 10), coalesce(nullif(d ->> 'limite_obras', '')::int, 1))
    returning id into emp;
    insert into public.obras (empresa_id, nome) values (emp, coalesce(nullif(trim(d ->> 'obra'), ''), 'Obra 1'));
    insert into public.assinaturas (empresa_id, plano, observacoes)
      values (emp, coalesce(nullif(trim(d ->> 'plano'), ''), 'Teste'), coalesce(d ->> 'observacoes', ''));
    insert into public.empresa_modulos (empresa_id, modulo) select emp, codigo from public.modulos where ativo;
    perform public.saas_registrar_licenca(emp, 'Empresa cadastrada (teste de 30 dias)');
  else
    update public.empresas set nome = trim(d ->> 'nome'),
           nome_exibicao = coalesce(trim(d ->> 'nome_exibicao'), nome_exibicao), cnpj = coalesce(trim(d ->> 'cnpj'), cnpj),
           email_contato = lower(coalesce(trim(d ->> 'email_contato'), email_contato)), telefone = coalesce(trim(d ->> 'telefone'), telefone),
           atualizado_em = now()
     where id = emp;
    if not found then raise exception 'Empresa não encontrada.'; end if;
    if d ? 'observacoes' then
      insert into public.assinaturas (empresa_id, observacoes) values (emp, d ->> 'observacoes')
      on conflict (empresa_id) do update set observacoes = excluded.observacoes, atualizado_em = now();
    end if;
  end if;
  return emp;
end $$;

-- Licença: plano, vencimento, carência, limites e módulos. d: plano, vencimento (aaaa-mm-dd ou vazio), carencia_dias,
-- limite_usuarios, limite_obras (vazio = sem limite), modulos (lista de códigos liberados), motivo.
create or replace function public.saas_salvar_licenca(p_id uuid, d jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.saas_exigir();
  if not exists (select 1 from public.empresas where id = p_id) then raise exception 'Empresa não encontrada.'; end if;
  update public.empresas set
    vencimento = case when d ? 'vencimento' then nullif(d ->> 'vencimento', '')::date else vencimento end,
    carencia_dias = coalesce(nullif(d ->> 'carencia_dias', '')::int, carencia_dias),
    limite_usuarios = case when d ? 'limite_usuarios' then nullif(d ->> 'limite_usuarios', '')::int else limite_usuarios end,
    limite_obras = case when d ? 'limite_obras' then nullif(d ->> 'limite_obras', '')::int else limite_obras end,
    status = case when status = 'vencida' and d ? 'vencimento' and (nullif(d ->> 'vencimento', '')::date is null or (d ->> 'vencimento')::date >= current_date)
                  then 'ativa' else status end,
    atualizado_em = now()
   where id = p_id;
  if d ? 'plano' then
    insert into public.assinaturas (empresa_id, plano) values (p_id, coalesce(d ->> 'plano', ''))
    on conflict (empresa_id) do update set plano = excluded.plano, atualizado_em = now();
  end if;
  if d ? 'modulos' then
    insert into public.empresa_modulos (empresa_id, modulo, liberado)
      select p_id, m.codigo, m.codigo in (select jsonb_array_elements_text(d -> 'modulos')) from public.modulos m
    on conflict (empresa_id, modulo) do update set liberado = excluded.liberado,
      data_liberacao = case when excluded.liberado and not empresa_modulos.liberado then current_date else empresa_modulos.data_liberacao end;
  end if;
  perform public.saas_registrar_licenca(p_id, coalesce(nullif(d ->> 'motivo', ''), 'Licença alterada'));
end $$;

-- Ativar, colocar em teste, suspender, cancelar ou marcar como vencida. Nada é apagado.
create or replace function public.saas_mudar_status(p_id uuid, p_status text, p_motivo text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.saas_exigir();
  if p_status not in ('ativa', 'teste', 'suspensa', 'cancelada', 'vencida') then raise exception 'Situação inválida.'; end if;
  if p_id = '00000000-0000-4000-8000-000000000001' and p_status <> 'ativa' then
    raise exception 'A empresa principal do VÉRTICE não pode ser suspensa.';
  end if;
  update public.empresas set status = p_status, atualizado_em = now() where id = p_id;
  if not found then raise exception 'Empresa não encontrada.'; end if;
  perform public.saas_registrar_licenca(p_id, 'Situação: ' || p_status || coalesce(' · ' || nullif(p_motivo, ''), ''));
end $$;

-- Convite do administrador da empresa. Quem envia o e-mail com o link de primeiro acesso é o sistema web
-- (link temporário de entrada do Supabase); aqui só fica registrado que esse e-mail entra como administrador.
create or replace function public.saas_convidar_admin(p_id uuid, p_email text, p_nome text default '') returns void
language plpgsql security definer set search_path = public as $$
declare mail text := lower(trim(coalesce(p_email, '')));
begin
  perform public.saas_exigir();
  if mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail inválido.'; end if;
  if not exists (select 1 from public.empresas where id = p_id) then raise exception 'Empresa não encontrada.'; end if;
  if exists (select 1 from public.perfis where lower(email) = mail) then
    raise exception 'Este e-mail já tem conta no VÉRTICE. Use outro e-mail para o administrador.';
  end if;
  insert into public.convites (email, nome, papel, empresa_id, obra_id)
    values (mail, coalesce(p_nome, ''), 'admin', p_id,
            (select id from public.obras where empresa_id = p_id and ativo order by criado_em, id limit 1))
    on conflict (email) do update set papel = 'admin', empresa_id = excluded.empresa_id, obra_id = excluded.obra_id, nome = excluded.nome;
end $$;

-- Licença da empresa da conta (Configurações › Minha empresa e aviso de licença no sistema web).
create or replace function public.minha_licenca() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'empresa', e.nome, 'status', e.status, 'acesso', public.empresa_acesso(e.id), 'vencimento', e.vencimento,
    'carencia_dias', e.carencia_dias, 'limite_usuarios', e.limite_usuarios, 'limite_obras', e.limite_obras,
    'plano', coalesce(a.plano, ''),
    'usuarios', (select count(*) from public.perfis p where p.empresa_id = e.id and p.ativo),
    'convites', (select count(*) from public.convites c where c.empresa_id = e.id),
    'obras', (select count(*) from public.obras o where o.empresa_id = e.id and o.ativo),
    'bloqueados', coalesce((select jsonb_agg(m.modulo) from public.empresa_modulos m where m.empresa_id = e.id
                             and (not m.liberado or (m.data_expiracao is not null and m.data_expiracao < current_date))), '[]'::jsonb),
    'super_admin', public.eh_super_admin())
  from public.perfis p join public.empresas e on e.id = p.empresa_id left join public.assinaturas a on a.empresa_id = e.id
  where p.id = auth.uid();
$$;

-- nova_empresa (cliente novo pelo SQL Editor) fica no multi-empresa.sql e já cria assinatura, módulos e histórico.


revoke execute on function public.saas_exigir(), public.sou_super_admin(), public.eh_super_admin(), public.saas_empresas(), public.saas_painel(),
  public.saas_empresa(uuid), public.saas_salvar_empresa(uuid, jsonb), public.saas_salvar_licenca(uuid, jsonb),
  public.saas_mudar_status(uuid, text, text), public.saas_convidar_admin(uuid, text, text), public.minha_licenca(),
  public.modulo_liberado(text) from public, anon;
grant execute on function public.saas_exigir(), public.sou_super_admin(), public.eh_super_admin(), public.saas_empresas(), public.saas_painel(),
  public.saas_empresa(uuid), public.saas_salvar_empresa(uuid, jsonb), public.saas_salvar_licenca(uuid, jsonb),
  public.saas_mudar_status(uuid, text, text), public.saas_convidar_admin(uuid, text, text), public.minha_licenca(),
  public.modulo_liberado(text) to authenticated;

commit;

-- Conferência (aparece embaixo no SQL Editor).
select e.nome as empresa, a.plano, e.status, public.empresa_acesso(e.id) as acesso,
       (select count(*) from public.empresa_modulos m where m.empresa_id = e.id and m.liberado) as modulos_liberados,
       (select count(*) from public.super_admins) as super_admins
  from public.empresas e left join public.assinaturas a on a.empresa_id = e.id order by e.criado_em;
