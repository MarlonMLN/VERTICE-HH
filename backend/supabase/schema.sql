-- VÉRTICE (antigo PlanObra): banco do servidor online (Supabase)
-- Como usar: Supabase > SQL Editor > New query > cole este arquivo inteiro > Run.
-- Pode rodar de novo sem perder dados (só cria o que falta e atualiza as regras).
-- O PRIMEIRO cadastro feito vira administrador; os demais entram como apropriador (ou com o papel do convite).
-- Hierarquia: admin (Administrador: acesso total; cria, edita e exclui contas; exclui programação inteira),
-- tecnico (monta e edita a programação só das disciplinas liberadas na conta; pode ter mais de uma, separadas por vírgula),
-- apropriador (lança os avanços no tablet). O papel "gerente" deixou de existir: vira administrador.
-- Contas novas são criadas por convite (Equipe e acessos), com o e-mail corporativo, sem chave secreta.

-- ------------------------------------------------------------------ Perfis
create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  nome text not null default '',
  matricula text not null default '',
  papel text not null default 'apropriador' check (papel in ('apropriador', 'tecnico', 'admin')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Regra do papel: gerente (antigo) vira administrador.
alter table public.perfis drop constraint if exists perfis_papel_check;
update public.perfis set papel = 'admin' where papel = 'gerente';
alter table public.perfis add constraint perfis_papel_check check (papel in ('apropriador', 'tecnico', 'admin'));
alter table public.perfis add column if not exists disciplina text not null default '';
drop index if exists public.perfis_um_gerente;

-- Convites: o administrador cadastra e-mail, papel e disciplinas;
-- quando a conta é criada com esse e-mail, ela já nasce com esse papel e disciplina.
create table if not exists public.convites (
  email text primary key,
  nome text not null default '',
  matricula text not null default '',
  papel text not null check (papel in ('apropriador', 'tecnico', 'admin')),
  disciplina text not null default '',
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
alter table public.convites drop constraint if exists convites_papel_check;
update public.convites set papel = 'admin' where papel = 'gerente';
alter table public.convites add constraint convites_papel_check check (papel in ('apropriador', 'tecnico', 'admin'));

create or replace function public.criar_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.convites%rowtype;
begin
  select * into c from public.convites where email = lower(new.email);
  insert into public.perfis (id, email, nome, matricula, papel, disciplina)
  values (
    new.id, new.email,
    coalesce(nullif(new.raw_user_meta_data->>'nome', ''), c.nome, ''),
    coalesce(nullif(new.raw_user_meta_data->>'matricula', ''), c.matricula, ''),
    case when c.papel is not null then c.papel
         when exists (select 1 from public.perfis where papel = 'admin') then 'apropriador' else 'admin' end,
    coalesce(c.disciplina, '')
  )
  on conflict (id) do nothing;
  delete from public.convites where email = lower(new.email);
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

-- Administrador: acesso total.
create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'admin' and ativo);
$$;

-- Quem cria contas e muda papel, disciplinas e acesso: o administrador (nome antigo da função mantido).
create or replace function public.so_gerente() returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_admin();
$$;

create or replace function public.eh_tecnico() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel in ('tecnico', 'admin') and ativo);
$$;

create or replace function public.eh_gerente() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'admin' and ativo);
$$;

create or replace function public.conta_ativa() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

-- ------------------------------------------------------------------ Dados de campo
create table if not exists public.atividades_campo (
  id text primary key,
  codigo text, descricao text, projeto_codigo text, disciplina text, area text, cwp text,
  inicio_planejado date, termino_planejado date,
  quantidade_prevista numeric, unidade text,
  percentual numeric, status text,
  usuario_id uuid not null references public.perfis(id),
  atualizado_em timestamptz,
  recebido_em timestamptz not null default now()
);

create table if not exists public.producao (
  id text primary key,
  atividade_id text, atividade_codigo text, atividade_descricao text, projeto_codigo text, unidade text,
  data date, quantidade numeric, hh numeric, efetivo int, observacao text,
  usuario_id uuid not null references public.perfis(id),
  atualizado_em timestamptz,
  recebido_em timestamptz not null default now()
);
create index if not exists producao_data on public.producao (data);

create table if not exists public.paginas_pintadas (
  id text primary key,
  projeto_codigo text, projeto_titulo text, documento text, revisao text,
  pagina int, total_paginas int, anotacoes int,
  imagem text,
  usuario_id uuid not null references public.perfis(id),
  atualizado_em timestamptz,
  recebido_em timestamptz not null default now()
);

-- Programação semanal (atividades, tarefas resumo, PROG e REAL por dia, pendências) num JSON por semana.
-- Uma linha por semana, id = data da segunda-feira (AAAA-MM-DD): o tablet envia e baixa, o técnico edita pela web.
create table if not exists public.programacoes_campo (
  id text primary key,
  inicio date not null,
  semana text,
  atividades int,
  dados jsonb not null,
  usuario_id uuid not null references public.perfis(id),
  atualizado_em timestamptz,
  recebido_em timestamptz not null default now()
);
create index if not exists programacoes_campo_inicio on public.programacoes_campo (inicio);

-- Espelho do tablet: cada tabela do app (projetos, efetivo, índices, notas, relatórios...) como um JSON por tablet.
-- A página web mostra as mesmas telas do app a partir daqui. Uma linha por (tabela, conta do tablet).
create table if not exists public.espelho (
  tabela text not null,
  usuario_id uuid not null references public.perfis(id),
  dados jsonb not null,
  atualizado_em timestamptz,
  recebido_em timestamptz not null default now(),
  primary key (tabela, usuario_id)
);

-- Atualiza "recebido_em" também quando a linha é reenviada.
create or replace function public.marcar_recebido() returns trigger language plpgsql as $$
begin new.recebido_em := now(); return new; end $$;
drop trigger if exists recebido on public.atividades_campo;
create trigger recebido before update on public.atividades_campo for each row execute function public.marcar_recebido();
drop trigger if exists recebido on public.producao;
create trigger recebido before update on public.producao for each row execute function public.marcar_recebido();
drop trigger if exists recebido on public.paginas_pintadas;
create trigger recebido before update on public.paginas_pintadas for each row execute function public.marcar_recebido();
drop trigger if exists recebido on public.programacoes_campo;
create trigger recebido before update on public.programacoes_campo for each row execute function public.marcar_recebido();
drop trigger if exists recebido on public.espelho;
create trigger recebido before update on public.espelho for each row execute function public.marcar_recebido();

-- ------------------------------------------------------------------ Regras de acesso (RLS)
-- Apropriador: grava e lê só o que é dele. Administrador: lê tudo.
alter table public.perfis enable row level security;
alter table public.atividades_campo enable row level security;
alter table public.producao enable row level security;
alter table public.paginas_pintadas enable row level security;
alter table public.programacoes_campo enable row level security;
alter table public.espelho enable row level security;

-- Só o administrador muda papel, disciplinas e acesso das outras contas (não a própria).
drop policy if exists perfis_admin on public.perfis;
create policy perfis_admin on public.perfis for update to authenticated
  using (public.so_gerente() and id <> auth.uid()) with check (papel in ('admin', 'tecnico', 'apropriador'));

do $$
declare t text;
begin
  foreach t in array array['atividades_campo', 'producao', 'paginas_pintadas'] loop
    execute format('drop policy if exists ler on public.%I', t);
    execute format('create policy ler on public.%I for select to authenticated using (usuario_id = auth.uid() or public.eh_admin())', t);
    execute format('drop policy if exists inserir on public.%I', t);
    execute format('create policy inserir on public.%I for insert to authenticated with check (usuario_id = auth.uid() and public.conta_ativa())', t);
    execute format('drop policy if exists alterar on public.%I', t);
    execute format('create policy alterar on public.%I for update to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid() and public.conta_ativa())', t);
    execute format('drop policy if exists apagar on public.%I', t);
    execute format('create policy apagar on public.%I for delete to authenticated using (usuario_id = auth.uid() or public.eh_admin())', t);
  end loop;
end $$;

-- Programação semanal: é da obra, não de uma pessoa. Toda conta ativa lê e grava (o tablet baixa o que o técnico fez);
-- só o administrador exclui uma programação inteira.
drop policy if exists ler on public.programacoes_campo;
create policy ler on public.programacoes_campo for select to authenticated using (public.conta_ativa());
drop policy if exists inserir on public.programacoes_campo;
create policy inserir on public.programacoes_campo for insert to authenticated with check (usuario_id = auth.uid() and public.conta_ativa());
drop policy if exists alterar on public.programacoes_campo;
create policy alterar on public.programacoes_campo for update to authenticated using (public.conta_ativa()) with check (usuario_id = auth.uid() and public.conta_ativa());
drop policy if exists apagar on public.programacoes_campo;
create policy apagar on public.programacoes_campo for delete to authenticated using (public.eh_gerente());

-- Espelho do tablet: cada conta lê só o dela; o administrador lê todos.
drop policy if exists ler on public.espelho;
create policy ler on public.espelho for select to authenticated using (usuario_id = auth.uid() or public.eh_admin());
drop policy if exists inserir on public.espelho;
create policy inserir on public.espelho for insert to authenticated with check (usuario_id = auth.uid() and public.conta_ativa());
drop policy if exists alterar on public.espelho;
create policy alterar on public.espelho for update to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid() and public.conta_ativa());
drop policy if exists apagar on public.espelho;
create policy apagar on public.espelho for delete to authenticated using (usuario_id = auth.uid() or public.eh_admin());

-- Técnicos veem os nomes da equipe (para a página), mas só o administrador muda papel e acesso.
drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated using (id = auth.uid() or public.eh_tecnico());

-- Convites: só o administrador convida (administrador, técnico ou apropriador).
alter table public.convites enable row level security;
drop policy if exists ler on public.convites;
create policy ler on public.convites for select to authenticated using (public.so_gerente());
drop policy if exists inserir on public.convites;
create policy inserir on public.convites for insert to authenticated
  with check (public.so_gerente() and papel in ('admin', 'tecnico', 'apropriador'));
drop policy if exists alterar on public.convites;
create policy alterar on public.convites for update to authenticated
  using (public.so_gerente()) with check (public.so_gerente() and papel in ('admin', 'tecnico', 'apropriador'));
drop policy if exists apagar on public.convites;
create policy apagar on public.convites for delete to authenticated using (public.so_gerente());

-- Regra antiga do gerente: agora é a perfis_admin.
drop policy if exists perfis_gerente on public.perfis;

-- A gerência deixou de existir.
drop function if exists public.passar_gerencia(uuid);

-- Editar uma conta (só o administrador). Na própria conta muda só nome, matrícula e disciplinas.
create or replace function public.editar_conta(alvo uuid, novo_nome text, nova_matricula text, novo_papel text, nova_disciplina text, novo_ativo boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.so_gerente() then raise exception 'Só o administrador edita contas.'; end if;
  if alvo = auth.uid() then
    update public.perfis set nome = coalesce(novo_nome, nome), matricula = coalesce(nova_matricula, matricula),
      disciplina = coalesce(nova_disciplina, disciplina) where id = alvo;
    return;
  end if;
  if novo_papel is not null and novo_papel not in ('admin', 'tecnico', 'apropriador') then raise exception 'Papel inválido.'; end if;
  update public.perfis set nome = coalesce(novo_nome, nome), matricula = coalesce(nova_matricula, matricula),
    papel = coalesce(novo_papel, papel),
    disciplina = coalesce(nova_disciplina, disciplina), ativo = coalesce(novo_ativo, ativo)
  where id = alvo;
end $$;

-- Excluir uma conta (só o administrador; não a própria). Se a conta já tem lançamentos, ela é bloqueada em vez de apagada,
-- para não perder o histórico. Devolve 'excluida' ou 'desativada'.
create or replace function public.excluir_conta(alvo uuid) returns text
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.so_gerente() then raise exception 'Só o administrador exclui contas.'; end if;
  if alvo = auth.uid() then raise exception 'Você não pode excluir a própria conta. Peça a outro administrador.'; end if;
  begin
    delete from auth.users where id = alvo;
    delete from public.perfis where id = alvo;
    return 'excluida';
  exception when foreign_key_violation then
    update public.perfis set ativo = false where id = alvo;
    return 'desativada';
  end;
end $$;

revoke execute on function public.editar_conta(uuid, text, text, text, text, boolean) from public, anon;
revoke execute on function public.excluir_conta(uuid) from public, anon;
grant execute on function public.editar_conta(uuid, text, text, text, text, boolean) to authenticated;
grant execute on function public.excluir_conta(uuid) to authenticated;

-- ------------------------------------------------------------------ Comentários e justificativas
-- Comentário numa atividade (qualquer conta ativa): "Fulano comentou"; o técnico responde (resposta_de) e marca como resolvido.
create table if not exists public.comentarios (
  id uuid primary key default gen_random_uuid(),
  atividade_id text not null,
  semana text,
  autor_id uuid not null default auth.uid() references public.perfis(id),
  autor_nome text not null default '',
  texto text not null,
  resposta_de uuid references public.comentarios(id) on delete cascade,
  resolvido boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists comentarios_atividade on public.comentarios (atividade_id);
alter table public.comentarios enable row level security;
drop policy if exists ler on public.comentarios;
create policy ler on public.comentarios for select to authenticated using (public.conta_ativa());
drop policy if exists inserir on public.comentarios;
create policy inserir on public.comentarios for insert to authenticated with check (autor_id = auth.uid() and public.conta_ativa());
drop policy if exists alterar on public.comentarios;
create policy alterar on public.comentarios for update to authenticated using (autor_id = auth.uid() or public.eh_tecnico()) with check (public.conta_ativa());
drop policy if exists apagar on public.comentarios;
create policy apagar on public.comentarios for delete to authenticated using (autor_id = auth.uid() or public.eh_admin());

-- Justificativa do dia: atividade não executada ou abaixo do programado (o técnico explica a baixa produtividade).
create table if not exists public.justificativas (
  atividade_id text not null,
  dia date not null,
  texto text not null,
  autor_id uuid not null default auth.uid() references public.perfis(id),
  autor_nome text not null default '',
  atualizado_em timestamptz not null default now(),
  primary key (atividade_id, dia)
);
alter table public.justificativas enable row level security;
drop policy if exists ler on public.justificativas;
create policy ler on public.justificativas for select to authenticated using (public.conta_ativa());
drop policy if exists inserir on public.justificativas;
create policy inserir on public.justificativas for insert to authenticated with check (autor_id = auth.uid() and public.eh_tecnico());
drop policy if exists alterar on public.justificativas;
create policy alterar on public.justificativas for update to authenticated using (public.eh_tecnico()) with check (autor_id = auth.uid() and public.eh_tecnico());
drop policy if exists apagar on public.justificativas;
create policy apagar on public.justificativas for delete to authenticated using (public.eh_tecnico());

-- ------------------------------------------------------------------ Imagens das páginas pintadas
insert into storage.buckets (id, name, public) values ('paginas', 'paginas', false)
on conflict (id) do nothing;

drop policy if exists paginas_inserir on storage.objects;
create policy paginas_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'paginas' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists paginas_alterar on storage.objects;
create policy paginas_alterar on storage.objects for update to authenticated
  using (bucket_id = 'paginas' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists paginas_ler on storage.objects;
create policy paginas_ler on storage.objects for select to authenticated
  using (bucket_id = 'paginas' and ((storage.foldername(name))[1] = auth.uid()::text or public.eh_admin()));

-- ------------------------------------------------------------------ Edição de atividades pela página web
-- O técnico (nas disciplinas liberadas) e o administrador editam a atividade inteira no web.
-- Cada edição fica guardada aqui; o tablet baixa na sincronização e aplica (vale a alteração mais nova).
create table if not exists public.edicoes_atividade (
  id uuid primary key default gen_random_uuid(),
  atividade_id text not null,
  campos jsonb not null,
  usuario_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  editado_em timestamptz not null default now()
);
create index if not exists edicoes_atividade_em on public.edicoes_atividade (editado_em);
alter table public.edicoes_atividade enable row level security;
drop policy if exists ler on public.edicoes_atividade;
create policy ler on public.edicoes_atividade for select to authenticated using (public.conta_ativa());
drop policy if exists inserir on public.edicoes_atividade;
create policy inserir on public.edicoes_atividade for insert to authenticated with check (usuario_id = auth.uid() and public.eh_tecnico());
drop policy if exists apagar on public.edicoes_atividade;
create policy apagar on public.edicoes_atividade for delete to authenticated using (public.eh_admin());
grant select, insert, delete on public.edicoes_atividade to authenticated;

-- ------------------------------------------------------------------ PDFs de projeto enviados pela página web
-- O técnico ou o administrador sobe o PDF pelo notebook; cada tablet baixa na sincronização e importa
-- na pasta escolhida (o código do projeto sai do nome do arquivo, como na importação do tablet).
create table if not exists public.projetos_web (
  id uuid primary key default gen_random_uuid(),
  arquivo text not null,
  nome text not null,
  pasta_id text,
  tamanho bigint,
  usuario_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  criado_em timestamptz not null default now()
);
alter table public.projetos_web enable row level security;
drop policy if exists ler on public.projetos_web;
create policy ler on public.projetos_web for select to authenticated using (usuario_id = auth.uid() or public.eh_admin());
drop policy if exists inserir on public.projetos_web;
create policy inserir on public.projetos_web for insert to authenticated with check (usuario_id = auth.uid() and public.eh_tecnico());
drop policy if exists apagar on public.projetos_web;
create policy apagar on public.projetos_web for delete to authenticated using (usuario_id = auth.uid() or public.eh_admin());
grant select, insert, delete on public.projetos_web to authenticated;

insert into storage.buckets (id, name, public) values ('projetos', 'projetos', false)
  on conflict (id) do nothing;
drop policy if exists projetos_inserir on storage.objects;
create policy projetos_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'projetos' and (public.eh_tecnico() or ((storage.foldername(name))[1] = 'tablet' and public.conta_ativa())));
-- O tablet (qualquer conta ativa) manda uma cópia dos PDFs que importou, na pasta tablet/, para o web abrir.
drop policy if exists projetos_alterar on storage.objects;
create policy projetos_alterar on storage.objects for update to authenticated
  using (bucket_id = 'projetos' and (storage.foldername(name))[1] = 'tablet' and public.conta_ativa());
drop policy if exists projetos_ler on storage.objects;
create policy projetos_ler on storage.objects for select to authenticated
  using (bucket_id = 'projetos' and public.conta_ativa());
drop policy if exists projetos_apagar on storage.objects;
create policy projetos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'projetos' and public.eh_tecnico());

-- ------------------------------------------------------------------ Páginas pintadas: cada conta vê as dela; o administrador, todas
drop policy if exists ler on public.paginas_pintadas;
create policy ler on public.paginas_pintadas for select to authenticated using (usuario_id = auth.uid() or public.eh_admin());
drop policy if exists paginas_ler on storage.objects;
create policy paginas_ler on storage.objects for select to authenticated
  using (bucket_id = 'paginas' and public.conta_ativa());

-- ------------------------------------------------------------------ Cadastros de cada conta alterados no web
-- O tablet da conta (usuario_id) aplica na sincronização. Cada conta só os seus; o administrador, os de todas.
create table if not exists public.cadastros_web (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis(id) on delete cascade,
  tabela text not null,
  registro_id text not null,
  dados jsonb,
  autor uuid default auth.uid(),
  editado_em timestamptz not null default now()
);
create index if not exists cadastros_web_conta on public.cadastros_web (usuario_id, editado_em);
alter table public.cadastros_web enable row level security;
drop policy if exists ler on public.cadastros_web;
create policy ler on public.cadastros_web for select to authenticated using (usuario_id = auth.uid() or public.eh_admin());
drop policy if exists inserir on public.cadastros_web;
create policy inserir on public.cadastros_web for insert to authenticated
  with check ((usuario_id = auth.uid() or public.eh_admin()) and public.conta_ativa());
grant select, insert on public.cadastros_web to authenticated;

-- ------------------------------------------------------------------ Fim
-- Avisa a API do Supabase para reler as funções e tabelas novas (senão a página pode dizer que a função não existe).
notify pgrst, 'reload schema';

-- ------------------------------------------------------------------ Conta de cliente (só visualização)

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

-- ------------------------------------------------------------------ Versões salvas da programação

create table if not exists public.programacoes_versoes (
  id uuid primary key default gen_random_uuid(),
  semana_id text not null,
  dados jsonb not null,
  motivo text,
  versao_de timestamptz,
  usuario_id uuid references public.perfis(id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists programacoes_versoes_semana on public.programacoes_versoes (semana_id, criado_em desc);
alter table public.programacoes_versoes enable row level security;

-- Leitura: quem lê a programação (qualquer conta ativa; conta_leitura existe a partir do conta-cliente.sql).
drop policy if exists ler on public.programacoes_versoes;
do $$ begin
  if exists (select 1 from pg_proc where proname = 'conta_leitura') then
    execute 'create policy ler on public.programacoes_versoes for select to authenticated using (public.conta_leitura())';
  else
    execute 'create policy ler on public.programacoes_versoes for select to authenticated using (public.conta_ativa())';
  end if;
end $$;
-- Inclusão: contas que gravam a programação (o cliente não).
drop policy if exists inserir on public.programacoes_versoes;
create policy inserir on public.programacoes_versoes for insert to authenticated
  with check (usuario_id = auth.uid() and public.conta_ativa());
drop policy if exists apagar on public.programacoes_versoes;
create policy apagar on public.programacoes_versoes for delete to authenticated using (public.eh_admin());
grant select, insert, delete on public.programacoes_versoes to authenticated;

-- Guarda a versão anterior a cada gravação (no máximo uma a cada 10 minutos por semana) e mantém só as 80 mais novas.
create or replace function public.guardar_versao_programacao() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.dados is distinct from new.dados and jsonb_array_length(coalesce(old.dados->'linhas', '[]'::jsonb)) > 0
     and not exists (select 1 from public.programacoes_versoes v where v.semana_id = old.id and v.criado_em > now() - interval '10 minutes') then
    insert into public.programacoes_versoes (semana_id, dados, motivo, versao_de, usuario_id)
      values (old.id, old.dados, 'automática', old.atualizado_em, old.usuario_id);
  end if;
  -- Mantém as 80 mais novas e, além delas, a primeira versão de cada dia dos últimos 90 dias (para voltar a "ontem"
  -- mesmo depois de um dia inteiro de edições; MARLON, 23/11/2026).
  delete from public.programacoes_versoes where semana_id = old.id
    and id not in (select id from public.programacoes_versoes where semana_id = old.id order by criado_em desc limit 80)
    and id not in (select distinct on (criado_em::date) id from public.programacoes_versoes
                   where semana_id = old.id and criado_em > now() - interval '90 days' order by criado_em::date, criado_em);
  return new;
end $$;
drop trigger if exists guardar_versao on public.programacoes_campo;
create trigger guardar_versao before update on public.programacoes_campo
  for each row execute function public.guardar_versao_programacao();

notify pgrst, 'reload schema';

-- ------------------------------------------------------------------ Anotações dos documentos de projeto
create table if not exists public.documentos_notas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null,                       -- código do documento, sem a revisão (ex.: 0884-M001-EST-LO-255)
  revisao text not null default '',           -- revisão a que a anotação se refere (ex.: 2 = R02)
  tipo text not null default 'comentario' check (tipo in ('comentario', 'atencao', 'pendencia', 'revisao')),
  texto text not null,
  pagina int not null default 1,
  x real, y real,                             -- ponto no desenho (0..1 da largura/altura da folha); vazio = sem ponto
  resolvido boolean not null default false,
  dono_id uuid references public.perfis(id) on delete cascade,  -- conta dona do documento
  usuario_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists documentos_notas_codigo on public.documentos_notas (codigo);
alter table public.documentos_notas enable row level security;

drop policy if exists ler on public.documentos_notas;
create policy ler on public.documentos_notas for select to authenticated using (
  usuario_id = auth.uid() or dono_id = auth.uid() or public.eh_admin()
  or exists (select 1 from public.perfis p where p.id = auth.uid() and p.papel in ('cliente', 'medicao') and p.ativo));
drop policy if exists inserir on public.documentos_notas;
create policy inserir on public.documentos_notas for insert to authenticated
  with check (usuario_id = auth.uid() and public.conta_ativa());
drop policy if exists alterar on public.documentos_notas;
create policy alterar on public.documentos_notas for update to authenticated
  using (usuario_id = auth.uid() or dono_id = auth.uid() or public.eh_admin()) with check (public.conta_ativa());
drop policy if exists apagar on public.documentos_notas;
create policy apagar on public.documentos_notas for delete to authenticated
  using (usuario_id = auth.uid() or public.eh_admin());
grant select, insert, update, delete on public.documentos_notas to authenticated;

notify pgrst, 'reload schema';
