-- VÉRTICE: banco completo para um ambiente novo (gerado por ferramentas/montar-banco-completo.py; não editar à mão).
-- NUNCA rodar no banco da Produção sem necessidade: lá cada arquivo já foi rodado.

-- ====================================================================================================
-- schema.sql
-- ====================================================================================================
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

-- ====================================================================================================
-- conta-cliente.sql
-- ====================================================================================================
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

-- ====================================================================================================
-- cadastros-por-conta.sql
-- ====================================================================================================
-- VÉRTICE: cadastros e configurações de cada conta (efetivo, listas, capacidade, cabeçalho dos relatórios).
-- Cada conta vê e altera só os seus; o administrador vê e altera os de todas.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

-- Alterações feitas no web. O tablet da conta (usuario_id) aplica na sincronização.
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

-- Cada conta é independente: espelho do tablet, PDFs enviados pelo web e páginas pintadas
-- só a própria conta lê; o administrador lê de todas.
drop policy if exists ler on public.espelho;
create policy ler on public.espelho for select to authenticated using (usuario_id = auth.uid() or public.eh_admin());
drop policy if exists ler on public.projetos_web;
create policy ler on public.projetos_web for select to authenticated using (usuario_id = auth.uid() or public.eh_admin());
drop policy if exists ler on public.paginas_pintadas;
create policy ler on public.paginas_pintadas for select to authenticated using (usuario_id = auth.uid() or public.eh_admin());

notify pgrst, 'reload schema';

-- ====================================================================================================
-- versoes-programacao.sql
-- ====================================================================================================
-- VÉRTICE: versões salvas da programação semanal (para recuperar depois de importar por cima, apagar sem querer etc.).
-- O banco guarda sozinho a semana como estava antes de uma gravação, no máximo uma vez a cada 10 minutos,
-- e a página web guarda uma versão antes de cada importação. Ficam as 80 mais novas de cada semana.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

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

-- ====================================================================================================
-- versoes-por-dia.sql
-- ====================================================================================================
-- Versões salvas da programação: além das 80 mais novas, guarda a primeira de cada dia (90 dias).
-- Rode no SQL Editor do Supabase (23/11/2026). Pode rodar mais de uma vez.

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

-- ====================================================================================================
-- fotos-e-alertas.sql
-- ====================================================================================================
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

-- ====================================================================================================
-- documentos-notas.sql
-- ====================================================================================================
-- VÉRTICE: anotações dos documentos de projeto (painel ao lado do desenho no sistema web).
-- Comentários, pontos marcados no desenho, pendências e o que mudou em cada revisão, por código do documento.
-- Cada conta vê as anotações dela e as feitas nos documentos dela; o administrador (e o cliente, só leitura) vê todas.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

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

-- ====================================================================================================
-- relatorios.sql
-- ====================================================================================================
-- VÉRTICE: CENTRAL DE RELATÓRIOS (22/11/2026).
-- 1) rel_itens: relatórios em lâminas ("rel:<uuid>"), modelos da empresa ("mod:<uuid>") e configuração ("cfg").
--    Excluir manda para a lixeira (excluido_em); só o administrador apaga de vez. A versão anterior vai para
--    historico_registros (o mesmo histórico do SESMT e da Qualidade): uma a cada 10 minutos de edição e sempre ao apagar.
-- 2) Pasta de arquivos privada "relatorios": fotos inseridas nas lâminas e arquivos de modelo (PPTX, DOCX, PDF).
-- Acesso: contas ativas de administrador, técnico e apropriador. Rode DEPOIS do sesmt.sql e do qualidade.sql, no SQL
-- Editor do Supabase (pode rodar mais de uma vez).

create table if not exists public.historico_registros (
  id bigserial primary key, tabela text not null, registro_id text not null, acao text not null,
  dados jsonb, por uuid default auth.uid(), em timestamptz not null default now());
create index if not exists historico_registros_reg on public.historico_registros (tabela, registro_id, em desc);
alter table public.historico_registros enable row level security;
create or replace function public.guardar_historico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.historico_registros (tabela, registro_id, acao, dados, por)
  values (tg_table_name, old.id::text, lower(tg_op), to_jsonb(old), auth.uid());
  return null;
end $$;
create or replace function public.sesmt_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'tecnico'));
$$;
create or replace function public.qual_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'tecnico'));
$$;

-- 1) Relatórios
create or replace function public.rel_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'tecnico', 'apropriador'));
$$;

create table if not exists public.rel_itens (
  id text primary key,
  tipo text not null check (tipo in ('relatorio', 'modelo', 'config')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index if not exists rel_itens_tipo on public.rel_itens (tipo);
alter table public.rel_itens enable row level security;

drop policy if exists ler on public.rel_itens;
create policy ler on public.rel_itens for select to authenticated using (public.rel_acesso());
drop policy if exists inserir on public.rel_itens;
create policy inserir on public.rel_itens for insert to authenticated with check (public.rel_acesso());
drop policy if exists alterar on public.rel_itens;
create policy alterar on public.rel_itens for update to authenticated using (public.rel_acesso()) with check (public.rel_acesso());
drop policy if exists apagar on public.rel_itens;
create policy apagar on public.rel_itens for delete to authenticated using (public.eh_admin());
grant select, insert, update, delete on public.rel_itens to authenticated;

-- O editor salva sozinho a cada poucos segundos: guarda uma versão a cada 10 minutos de edição da mesma pessoa
-- (e sempre ao apagar), para o histórico não encher de versões quase iguais.
create or replace function public.rel_guardar_historico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and exists (select 1 from public.historico_registros h where h.tabela = 'rel_itens'
      and h.registro_id = old.id and h.por is not distinct from auth.uid() and h.em > now() - interval '10 minutes') then
    return null;
  end if;
  insert into public.historico_registros (tabela, registro_id, acao, dados, por)
  values (tg_table_name, old.id::text, lower(tg_op), to_jsonb(old), auth.uid());
  return null;
end $$;
drop trigger if exists rel_itens_historico on public.rel_itens;
create trigger rel_itens_historico after update or delete on public.rel_itens
  for each row execute function public.rel_guardar_historico();

drop policy if exists ler on public.historico_registros;
create policy ler on public.historico_registros for select to authenticated
  using (public.eh_admin() or (tabela = 'sesmt_itens' and public.sesmt_acesso()) or (tabela = 'qual_itens' and public.qual_acesso())
    or (tabela = 'rel_itens' and public.rel_acesso()));
grant select on public.historico_registros to authenticated;

-- 2) Arquivos dos relatórios
insert into storage.buckets (id, name, public, file_size_limit) values ('relatorios', 'relatorios', false, 52428800)
  on conflict (id) do nothing;
drop policy if exists relatorios_ler on storage.objects;
create policy relatorios_ler on storage.objects for select to authenticated using (bucket_id = 'relatorios' and public.rel_acesso());
drop policy if exists relatorios_inserir on storage.objects;
create policy relatorios_inserir on storage.objects for insert to authenticated with check (bucket_id = 'relatorios' and public.rel_acesso());
drop policy if exists relatorios_apagar on storage.objects;
create policy relatorios_apagar on storage.objects for delete to authenticated using (bucket_id = 'relatorios' and public.eh_admin());

notify pgrst, 'reload schema';

-- ====================================================================================================
-- projeto-marcas.sql
-- ====================================================================================================
-- VÉRTICE: marcações nos PDFs de projeto, 21/11/2026.
-- Clicar no desenho da Programação (coluna DESENHO) abre o PDF de Projetos no visor de marcação: caneta, marca-texto,
-- formas, balões de comentário com seta, texto e cota. As marcações ficam aqui, uma linha por conta dona do documento +
-- código + revisão, em coordenadas da folha (pontos do PDF). O arquivo PDF não muda.
-- Quem lê: o dono do documento, quem marcou, o administrador e o cliente (só leitura).
-- Quem grava: o dono do documento e o administrador.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

create table if not exists public.projeto_marcas (
  id text primary key,                        -- <dono>|<código>|<revisão>
  codigo text not null,                       -- código do documento, sem a revisão (ex.: DF-EB-1000KN-M-88148-E-500203)
  revisao text not null default '0',
  dono_id uuid references public.perfis(id) on delete cascade,  -- conta dona do documento
  marcas jsonb not null default '{}'::jsonb,  -- {"1": [forma, …], "2": […]} por página
  n int not null default 0,                   -- quantas marcações
  atualizado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists projeto_marcas_codigo on public.projeto_marcas (codigo);
alter table public.projeto_marcas enable row level security;

create or replace function public.pjm_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'gerente'));
$$;

drop policy if exists ler on public.projeto_marcas;
create policy ler on public.projeto_marcas for select to authenticated using (
  dono_id = auth.uid() or atualizado_por = auth.uid() or public.pjm_admin()
  or exists (select 1 from public.perfis p where p.id = auth.uid() and p.papel in ('cliente', 'medicao') and p.ativo));
drop policy if exists inserir on public.projeto_marcas;
create policy inserir on public.projeto_marcas for insert to authenticated
  with check (public.conta_ativa() and (dono_id = auth.uid() or dono_id is null or public.pjm_admin()));
drop policy if exists alterar on public.projeto_marcas;
create policy alterar on public.projeto_marcas for update to authenticated
  using (dono_id = auth.uid() or (dono_id is null and atualizado_por = auth.uid()) or public.pjm_admin())
  with check (public.conta_ativa() and (dono_id = auth.uid() or dono_id is null or public.pjm_admin()));
drop policy if exists apagar on public.projeto_marcas;
create policy apagar on public.projeto_marcas for delete to authenticated
  using (dono_id = auth.uid() or public.pjm_admin());
grant select, insert, update, delete on public.projeto_marcas to authenticated;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- cronograma.sql
-- ====================================================================================================
-- VÉRTICE: cronograma da obra importado do Excel (MS Project / Primavera P6), um por conta.
-- O técnico importa e vê o dele; o administrador (e o cliente, só leitura) vê o de todas as contas.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

create table if not exists public.cronogramas (
  id uuid primary key references public.perfis(id) on delete cascade,  -- a conta dona do cronograma
  dados jsonb not null default '{}'::jsonb,                              -- {arquivo, colunas, limites, atividades: [...]}
  autor uuid default auth.uid(),
  importado_em timestamptz not null default now()
);
alter table public.cronogramas enable row level security;

drop policy if exists ler on public.cronogramas;
create policy ler on public.cronogramas for select to authenticated using (
  id = auth.uid() or public.eh_admin()
  or exists (select 1 from public.perfis p where p.id = auth.uid() and p.papel in ('cliente', 'producao', 'qualidade', 'medicao') and p.ativo));
drop policy if exists inserir on public.cronogramas;
create policy inserir on public.cronogramas for insert to authenticated
  with check ((id = auth.uid() or public.eh_admin()) and public.conta_ativa());
drop policy if exists alterar on public.cronogramas;
create policy alterar on public.cronogramas for update to authenticated
  using (id = auth.uid() or public.eh_admin()) with check ((id = auth.uid() or public.eh_admin()) and public.conta_ativa());
grant select, insert, update on public.cronogramas to authenticated;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- 6wla.sql
-- ====================================================================================================
-- VÉRTICE: ferramenta 6WLA (Six Week Lookahead), 18/11/2026.
-- Uma tabela para tudo do 6WLA: tipo "check" (análise de restrições 6M+S de uma atividade), "acao" (plano de ação),
-- "base" (atividades importadas da planilha 6WLA) e "config" (data de status).
-- Todas as contas ativas leem (inclusive o cliente); administrador e técnicos gravam; o cliente só visualiza.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

create table if not exists public.wla_itens (
  id text primary key,
  tipo text not null check (tipo in ('check', 'acao', 'base', 'config')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists wla_itens_tipo on public.wla_itens (tipo);
alter table public.wla_itens enable row level security;

drop policy if exists ler on public.wla_itens;
create policy ler on public.wla_itens for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.wla_itens;
create policy inserir on public.wla_itens for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.wla_itens;
create policy alterar on public.wla_itens for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.wla_itens;
create policy apagar on public.wla_itens for delete to authenticated using (public.conta_ativa());
grant select, insert, update, delete on public.wla_itens to authenticated;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- pull-planning.sql
-- ====================================================================================================
-- VÉRTICE: ferramenta Pull Planning (23/11/2026).
-- Tabela pull_itens: um registro por quadro, linha (disciplina/frente), cartão, restrição ou marco; os campos ficam em "dados".
-- Todas as contas ativas leem (inclusive o cliente); todas menos o cliente gravam (quadro colaborativo);
-- apaga quem criou o registro ou o administrador. Mudanças chegam na hora nos outros aparelhos (Realtime).
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Precisa do conta-cliente.sql já rodado.

create table if not exists public.pull_itens (
  id text primary key,
  tipo text not null check (tipo in ('quadro', 'frente', 'cartao', 'restricao', 'marco')),
  quadro text,
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists pull_itens_quadro on public.pull_itens (quadro);
alter table public.pull_itens enable row level security;

drop policy if exists ler on public.pull_itens;
create policy ler on public.pull_itens for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.pull_itens;
create policy inserir on public.pull_itens for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.pull_itens;
create policy alterar on public.pull_itens for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.pull_itens;
create policy apagar on public.pull_itens for delete to authenticated using (public.conta_ativa() and (autor = auth.uid() or public.eh_admin()));
grant select, insert, update, delete on public.pull_itens to authenticated;

-- Tempo real: o quadro aberto em outro aparelho recebe as mudanças na hora.
alter table public.pull_itens replica identity full;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pull_itens') then
    execute 'alter publication supabase_realtime add table public.pull_itens';
  end if;
end $$;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- informacoes-obra.sql
-- ====================================================================================================
-- VÉRTICE: informações importantes da obra e marcos / entregas do cronograma.
-- Informações importantes (ex.: data da PGU, parada geral da usina), mostradas no Dashboard e, as
-- marcadas como importantes, na bolha do canto da tela. Todas as contas ativas leem; só o administrador grava.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).
-- Leitura: qualquer conta ativa, inclusive as só visualização (cliente e técnico de medição), pela conta_leitura().
create or replace function public.conta_leitura() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

create table if not exists public.informacoes_obra (
  id text primary key,
  titulo text not null default '',
  texto text not null default '',
  data date,
  fonte text not null default 'Cliente',
  importante boolean not null default false,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
alter table public.informacoes_obra enable row level security;

drop policy if exists ler on public.informacoes_obra;
create policy ler on public.informacoes_obra for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.informacoes_obra;
create policy inserir on public.informacoes_obra for insert to authenticated with check (public.eh_admin());
drop policy if exists alterar on public.informacoes_obra;
create policy alterar on public.informacoes_obra for update to authenticated using (public.eh_admin()) with check (public.eh_admin());
drop policy if exists apagar on public.informacoes_obra;
create policy apagar on public.informacoes_obra for delete to authenticated using (public.eh_admin());
grant select, insert, update, delete on public.informacoes_obra to authenticated;

-- Marcos / entregas do cronograma (quadro Kanban na aba Cronograma).
create table if not exists public.marcos_entregas (
  id text primary key,
  id_cron text not null default '',          -- ID único da linha do cronograma
  descricao_cron text not null default '',   -- descrição da linha (vem do cronograma)
  disc text not null default '',
  entrega text not null default '',          -- descrição da entrega
  semana date,                               -- segunda-feira da semana de conclusão
  status text not null default 'programada' check (status in ('programada', 'andamento', 'concluida', 'nao_executada')),
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
-- Cor do post-it no quadro de Marcos (18/11/2026). Rodar o arquivo de novo só acrescenta a coluna.
alter table public.marcos_entregas add column if not exists cor text not null default 'verde';
-- Justificativa do não cumprimento da entrega (01/12/2026): nota que aparece no ícone de mensagem do post-it.
alter table public.marcos_entregas add column if not exists justificativa text not null default '';
alter table public.marcos_entregas enable row level security;
drop policy if exists ler on public.marcos_entregas;
create policy ler on public.marcos_entregas for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.marcos_entregas;
-- Marcos: técnicos e Produção também criam, editam e dão baixa (pedido do MARLON, 01/12/2026). Se permissoes.sql já
-- rodou, as regras perm_* dele ainda conferem o nível da ferramenta (Configurações › Permissões).
create or replace function public.edita_marcos() returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_admin() or exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('tecnico', 'producao'));
$$;
grant execute on function public.edita_marcos() to authenticated;
create policy inserir on public.marcos_entregas for insert to authenticated with check (public.edita_marcos());
drop policy if exists alterar on public.marcos_entregas;
create policy alterar on public.marcos_entregas for update to authenticated using (public.edita_marcos()) with check (public.edita_marcos());
drop policy if exists apagar on public.marcos_entregas;
create policy apagar on public.marcos_entregas for delete to authenticated using (public.edita_marcos());
grant select, insert, update, delete on public.marcos_entregas to authenticated;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- mapa-efetivo.sql
-- ====================================================================================================
-- VÉRTICE: Mapa de Efetivo com tabela própria (20/11/2026).
-- O efetivo do mapa é independente do efetivo da Programação e do 6WLA (pedido do MARLON, 19/11/2026).
-- Tabela ef_itens: tipo "pessoa" (uma linha por pessoa do efetivo do mapa) e "config" (id "org": gerentes e
-- engenheiros do organograma).
-- Todas as contas ativas leem (inclusive o cliente); administrador e técnicos gravam; o cliente só visualiza.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Precisa do conta-cliente.sql já rodado.

create table if not exists public.ef_itens (
  id text primary key,
  tipo text not null check (tipo in ('pessoa', 'config')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists ef_itens_tipo on public.ef_itens (tipo);
alter table public.ef_itens enable row level security;

drop policy if exists ler on public.ef_itens;
create policy ler on public.ef_itens for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.ef_itens;
create policy inserir on public.ef_itens for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.ef_itens;
create policy alterar on public.ef_itens for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.ef_itens;
create policy apagar on public.ef_itens for delete to authenticated using (public.conta_ativa());
grant select, insert, update, delete on public.ef_itens to authenticated;

-- A configuração do organograma que já foi salva na tabela do 6WLA vem para cá (uma vez).
do $$ begin
  if to_regclass('public.wla_itens') is not null then
    insert into public.ef_itens (id, tipo, dados, autor, atualizado_em)
      select w.id, 'config', w.dados, w.autor, w.atualizado_em from public.wla_itens w
       where w.id = 'org' and not exists (select 1 from public.ef_itens e where e.id = w.id);
  end if;
end $$;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- sala-guerra.sql
-- ====================================================================================================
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

-- ====================================================================================================
-- takeoff.sql
-- ====================================================================================================
-- VÉRTICE: ferramenta Take Off (21/11/2026).
-- Tabela takeoff_itens: um registro por item do take-off ("i:<ID ÚNICO>", campos em "dados": PQ, quantidades, etapas
-- executadas com data, valores medidos, histórico), mais a PQ contratual ("pq"), a configuração ("cfg": TAC vigente, BMs),
-- as semanas fechadas ("sem:...") e os itens fora do escopo ("fe:...").
-- Lê: qualquer conta ativa. Grava: conta ativa que não é cliente. Apaga: só o administrador.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Precisa do conta-cliente.sql já rodado.
create table if not exists public.takeoff_itens (
  id text primary key,
  tipo text not null default 'item' check (tipo in ('item', 'pq', 'cfg', 'semana', 'fora')),
  pq text,
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists takeoff_itens_tipo on public.takeoff_itens (tipo, pq);
alter table public.takeoff_itens enable row level security;

drop policy if exists ler on public.takeoff_itens;
create policy ler on public.takeoff_itens for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.takeoff_itens;
create policy inserir on public.takeoff_itens for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.takeoff_itens;
create policy alterar on public.takeoff_itens for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.takeoff_itens;
create policy apagar on public.takeoff_itens for delete to authenticated using (public.eh_admin());
grant select, insert, update, delete on public.takeoff_itens to authenticated;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- medicao.sql
-- ====================================================================================================
-- VÉRTICE: ferramenta Medição, 19/11/2026.
-- Pastas e desenhos (PDF ou imagem) de cada técnico, com as marcações feitas por cima (caneta, marca-texto, formas,
-- balões de comentário e cotas). Tipos: "pasta" (nome, pai) e "desenho" (nome, pasta, arquivo, marcas…).
-- Só técnicos e administradores entram na Medição. Cada técnico lê e grava só os dele (dados.dono, ou a coluna autor);
-- o administrador lê e grava todos. Cliente, apropriador e outras contas não veem nada.
-- O arquivo fica no bucket privado "medicao", na pasta des/.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

create table if not exists public.med_itens (
  id text primary key,
  tipo text not null check (tipo in ('pasta', 'desenho')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists med_itens_tipo on public.med_itens (tipo);
alter table public.med_itens enable row level security;

-- Quem entra na Medição (técnico e administrador) e quem vê tudo (administrador).
create or replace function public.med_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'gerente', 'tecnico', 'medicao'));
$$;
create or replace function public.med_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'gerente'));
$$;
create or replace function public.med_dono(d jsonb, a uuid) returns text
language sql immutable as $$ select coalesce(nullif(d->>'dono', ''), a::text) $$;

drop policy if exists ler on public.med_itens;
create policy ler on public.med_itens for select to authenticated
  using (public.med_acesso() and (public.med_admin() or public.med_dono(dados, autor) = auth.uid()::text));
drop policy if exists inserir on public.med_itens;
create policy inserir on public.med_itens for insert to authenticated
  with check (public.med_acesso() and (public.med_admin() or public.med_dono(dados, autor) = auth.uid()::text));
drop policy if exists alterar on public.med_itens;
create policy alterar on public.med_itens for update to authenticated
  using (public.med_acesso() and (public.med_admin() or public.med_dono(dados, autor) = auth.uid()::text))
  with check (public.med_acesso() and (public.med_admin() or public.med_dono(dados, autor) = auth.uid()::text));
drop policy if exists apagar on public.med_itens;
create policy apagar on public.med_itens for delete to authenticated
  using (public.med_acesso() and (public.med_admin() or public.med_dono(dados, autor) = auth.uid()::text));
grant select, insert, update, delete on public.med_itens to authenticated;

-- Arquivos dos desenhos: bucket privado "medicao" (até 50 MB por arquivo).
insert into storage.buckets (id, name, public, file_size_limit) values ('medicao', 'medicao', false, 52428800)
  on conflict (id) do nothing;

-- Abre o arquivo: o administrador, quem enviou, ou o dono do desenho (quando o administrador anexou para ele).
drop policy if exists medicao_ler on storage.objects;
create policy medicao_ler on storage.objects for select to authenticated
  using (bucket_id = 'medicao' and public.med_acesso() and (public.med_admin() or owner = auth.uid()
    or exists (select 1 from public.med_itens m where m.dados->>'arquivo' = storage.objects.name and public.med_dono(m.dados, m.autor) = auth.uid()::text)));
drop policy if exists medicao_inserir on storage.objects;
create policy medicao_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'medicao' and public.med_acesso());
drop policy if exists medicao_alterar on storage.objects;
create policy medicao_alterar on storage.objects for update to authenticated
  using (bucket_id = 'medicao' and public.med_acesso() and (public.med_admin() or owner = auth.uid()));
drop policy if exists medicao_apagar on storage.objects;
create policy medicao_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'medicao' and public.med_acesso() and (public.med_admin() or owner = auth.uid()
    or exists (select 1 from public.med_itens m where m.dados->>'arquivo' = storage.objects.name and public.med_dono(m.dados, m.autor) = auth.uid()::text)));

notify pgrst, 'reload schema';

-- ====================================================================================================
-- suprimentos.sql
-- ====================================================================================================
-- VÉRTICE: ferramenta Mapa de Suprimentos, 19/11/2026.
-- Uma tabela para tudo do Mapa de Suprimentos: tipo "pq" (planilha de quantidades importada), "pqh" (histórico das
-- revisões da PQ), "mapa" (disciplina, LMs e observação de cada item), "sc" (solicitação de compra), "rc" (recebimento
-- com nota fiscal e romaneio), "cfg" (configuração), "nfp" (pasta de notas fiscais) e "nfa" (arquivo de nota fiscal).
-- Cada técnico lê e grava só os registros dele (ver o fim do arquivo); administrador e cliente leem tudo; o cliente só visualiza.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

create table if not exists public.sup_itens (
  id text primary key,
  tipo text not null check (tipo in ('pq', 'pqh', 'mapa', 'sc', 'rc', 'cfg')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists sup_itens_tipo on public.sup_itens (tipo);
alter table public.sup_itens enable row level security;

drop policy if exists ler on public.sup_itens;
create policy ler on public.sup_itens for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.sup_itens;
create policy inserir on public.sup_itens for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.sup_itens;
create policy alterar on public.sup_itens for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.sup_itens;
create policy apagar on public.sup_itens for delete to authenticated using (public.conta_ativa());
grant select, insert, update, delete on public.sup_itens to authenticated;

notify pgrst, 'reload schema';

-- Numeração automática da Solicitação de Compras (19/11/2026): SC-PAR-CAR-EL-2026-001.
-- Cada prefixo (SC-empresa-obra-disciplina-ano) tem o seu último número; a função entrega o próximo dentro de uma
-- transação, então duas contas criando SC ao mesmo tempo nunca recebem o mesmo número.
create table if not exists public.sup_numeracao (
  chave text primary key,
  ultimo integer not null default 0
);
alter table public.sup_numeracao enable row level security;
drop policy if exists ler on public.sup_numeracao;
create policy ler on public.sup_numeracao for select to authenticated using (public.conta_leitura());

create or replace function public.sup_proximo_numero(p_chave text, p_minimo integer default 0)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.conta_ativa() then raise exception 'Conta sem acesso.'; end if;
  insert into public.sup_numeracao as s (chave, ultimo) values (p_chave, greatest(coalesce(p_minimo, 0), 0) + 1)
  on conflict (chave) do update set ultimo = greatest(s.ultimo, coalesce(p_minimo, 0)) + 1
  returning ultimo into n;
  return n;
end $$;
grant execute on function public.sup_proximo_numero(text, integer) to authenticated;

notify pgrst, 'reload schema';

-- Notas fiscais (19/11/2026): pastas ("nfp") e arquivos ("nfa") no sup_itens; o arquivo (PDF, XML ou imagem) fica no
-- bucket privado "suprimentos", na pasta nf/. Clicar no número da NF no Mapa ou em Recebimentos abre o arquivo.
alter table public.sup_itens drop constraint if exists sup_itens_tipo_check;
alter table public.sup_itens add constraint sup_itens_tipo_check check (tipo in ('pq', 'pqh', 'mapa', 'sc', 'rc', 'cfg', 'nfp', 'nfa', 'oin')); -- 'oin': Compras OIN (oin.sql)

insert into storage.buckets (id, name, public) values ('suprimentos', 'suprimentos', false)
  on conflict (id) do nothing;
drop policy if exists suprimentos_ler on storage.objects;
create policy suprimentos_ler on storage.objects for select to authenticated
  using (bucket_id = 'suprimentos' and public.conta_leitura());
drop policy if exists suprimentos_inserir on storage.objects;
create policy suprimentos_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'suprimentos' and public.conta_ativa());
drop policy if exists suprimentos_alterar on storage.objects;
create policy suprimentos_alterar on storage.objects for update to authenticated
  using (bucket_id = 'suprimentos' and public.conta_ativa());
drop policy if exists suprimentos_apagar on storage.objects;
create policy suprimentos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'suprimentos' and public.conta_ativa());

notify pgrst, 'reload schema';

-- Cada técnico monta o seu mapa (19/11/2026): itens do mapa, SCs, recebimentos e notas fiscais têm dono
-- (dados.dono; registro antigo sem dono = quem gravou, coluna autor). O técnico só lê e grava os dele; o administrador e o
-- cliente leem tudo; só o administrador grava no de outro e na PQ. A configuração ("cfg") qualquer conta ativa grava
-- (é onde fica o nome de cada um na SC).
create or replace function public.ve_tudo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel in ('admin', 'cliente', 'medicao') and ativo);
$$;
create or replace function public.sup_dono(d jsonb, a uuid) returns text
language sql immutable as $$ select coalesce(nullif(d->>'dono', ''), a::text) $$;

drop policy if exists ler on public.sup_itens;
create policy ler on public.sup_itens for select to authenticated using (
  public.conta_leitura() and (tipo in ('pq', 'pqh', 'cfg') or public.ve_tudo() or public.sup_dono(dados, autor) = auth.uid()::text));
drop policy if exists inserir on public.sup_itens;
create policy inserir on public.sup_itens for insert to authenticated with check (
  public.conta_ativa() and (public.eh_admin() or tipo = 'cfg' or (tipo not in ('pq', 'pqh') and public.sup_dono(dados, autor) = auth.uid()::text)));
drop policy if exists alterar on public.sup_itens;
create policy alterar on public.sup_itens for update to authenticated
  using (public.conta_ativa() and (public.eh_admin() or tipo = 'cfg' or public.sup_dono(dados, autor) = auth.uid()::text))
  with check (public.conta_ativa() and (public.eh_admin() or tipo = 'cfg' or (tipo not in ('pq', 'pqh') and public.sup_dono(dados, autor) = auth.uid()::text)));
drop policy if exists apagar on public.sup_itens;
create policy apagar on public.sup_itens for delete to authenticated using (
  public.conta_ativa() and (public.eh_admin() or (tipo not in ('pq', 'pqh', 'cfg') and public.sup_dono(dados, autor) = auth.uid()::text)));

-- Arquivo de nota fiscal: só quem enviou (ou o administrador) troca ou apaga.
drop policy if exists suprimentos_alterar on storage.objects;
create policy suprimentos_alterar on storage.objects for update to authenticated
  using (bucket_id = 'suprimentos' and public.conta_ativa() and (public.eh_admin() or owner = auth.uid()));
drop policy if exists suprimentos_apagar on storage.objects;
create policy suprimentos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'suprimentos' and public.conta_ativa() and (public.eh_admin() or owner = auth.uid()));

notify pgrst, 'reload schema';

-- ====================================================================================================
-- sesmt.sql
-- ====================================================================================================
-- VÉRTICE: módulo SESMT · Segurança do Trabalho (22/11/2026).
-- 1) historico_registros: guarda a versão ANTERIOR de cada registro alterado ou apagado nos módulos novos
--    (SESMT agora; Qualidade e Relatórios depois). Ninguém grava nela direto: quem grava é o gatilho do banco.
-- 2) sesmt_itens: documentos da Biblioteca de Termos, modelos e termos do Criador, e a configuração (logotipo, cabeçalho…).
--    Cada documento guarda todas as versões dos arquivos; excluir manda para a lixeira (excluido_em) e só o
--    administrador apaga de vez.
-- 3) Pasta de arquivos privada "sesmt" (até 50 MB por arquivo).
-- Acesso: contas ativas de administrador e técnico. Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

-- 1) Histórico das alterações
create table if not exists public.historico_registros (
  id bigserial primary key,
  tabela text not null,
  registro_id text not null,
  acao text not null,
  dados jsonb,
  por uuid default auth.uid(),
  em timestamptz not null default now()
);
create index if not exists historico_registros_reg on public.historico_registros (tabela, registro_id, em desc);
alter table public.historico_registros enable row level security;

create or replace function public.guardar_historico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.historico_registros (tabela, registro_id, acao, dados, por)
  values (tg_table_name, old.id::text, lower(tg_op), to_jsonb(old), auth.uid());
  return null;
end $$;

-- 2) SESMT
create or replace function public.sesmt_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'tecnico'));
$$;

create table if not exists public.sesmt_itens (
  id text primary key,
  tipo text not null check (tipo in ('doc', 'modelo', 'termo', 'config')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index if not exists sesmt_itens_tipo on public.sesmt_itens (tipo);
alter table public.sesmt_itens enable row level security;

drop policy if exists ler on public.sesmt_itens;
create policy ler on public.sesmt_itens for select to authenticated using (public.sesmt_acesso());
drop policy if exists inserir on public.sesmt_itens;
create policy inserir on public.sesmt_itens for insert to authenticated with check (public.sesmt_acesso());
drop policy if exists alterar on public.sesmt_itens;
create policy alterar on public.sesmt_itens for update to authenticated using (public.sesmt_acesso()) with check (public.sesmt_acesso());
drop policy if exists apagar on public.sesmt_itens;
create policy apagar on public.sesmt_itens for delete to authenticated using (public.eh_admin());
grant select, insert, update, delete on public.sesmt_itens to authenticated;

-- Histórico: cada conta lê o histórico só das tabelas que ela mesma pode ler (os próximos módulos acrescentam as deles).
drop policy if exists ler on public.historico_registros;
create policy ler on public.historico_registros for select to authenticated
  using (public.eh_admin() or (tabela = 'sesmt_itens' and public.sesmt_acesso()));
grant select on public.historico_registros to authenticated;

drop trigger if exists sesmt_itens_historico on public.sesmt_itens;
create trigger sesmt_itens_historico after update or delete on public.sesmt_itens
  for each row execute function public.guardar_historico();

-- 3) Arquivos do SESMT: quem tem acesso lê e envia; só o administrador troca ou apaga arquivo
--    (as versões antigas nunca são sobrescritas: cada versão é um arquivo novo).
insert into storage.buckets (id, name, public, file_size_limit) values ('sesmt', 'sesmt', false, 52428800)
  on conflict (id) do nothing;
drop policy if exists sesmt_ler on storage.objects;
create policy sesmt_ler on storage.objects for select to authenticated using (bucket_id = 'sesmt' and public.sesmt_acesso());
drop policy if exists sesmt_inserir on storage.objects;
create policy sesmt_inserir on storage.objects for insert to authenticated with check (bucket_id = 'sesmt' and public.sesmt_acesso());
drop policy if exists sesmt_alterar on storage.objects;
create policy sesmt_alterar on storage.objects for update to authenticated using (bucket_id = 'sesmt' and public.eh_admin());
drop policy if exists sesmt_apagar on storage.objects;
create policy sesmt_apagar on storage.objects for delete to authenticated using (bucket_id = 'sesmt' and public.eh_admin());

notify pgrst, 'reload schema';

-- ====================================================================================================
-- qualidade.sql
-- ====================================================================================================
-- VÉRTICE: módulo QUALIDADE (22/11/2026): Controle de SIT, Controle de RNC e Biblioteca da Qualidade (pastas e documentos).
-- 1) qual_itens: uma linha por SIT ("sit:<uuid>") ou RNC ("rnc:<uuid>"); campos em "dados" (número, disciplina, local,
--    responsável, prazos, status, causa, ações, anexos…). Excluir manda para a lixeira (excluido_em); só o administrador
--    apaga de vez. Cada alteração guarda a versão anterior em historico_registros (o mesmo histórico do SESMT).
-- 2) Pasta de arquivos privada "qualidade" (fotos e documentos ligados a cada SIT/RNC, até 50 MB por arquivo).
-- Acesso: contas ativas de administrador e técnico. Rode DEPOIS do sesmt.sql, no SQL Editor do Supabase
-- (pode rodar mais de uma vez).

-- Histórico (já criado pelo sesmt.sql; repetido aqui para o script funcionar sozinho)
create table if not exists public.historico_registros (
  id bigserial primary key, tabela text not null, registro_id text not null, acao text not null,
  dados jsonb, por uuid default auth.uid(), em timestamptz not null default now());
create index if not exists historico_registros_reg on public.historico_registros (tabela, registro_id, em desc);
alter table public.historico_registros enable row level security;
create or replace function public.guardar_historico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.historico_registros (tabela, registro_id, acao, dados, por)
  values (tg_table_name, old.id::text, lower(tg_op), to_jsonb(old), auth.uid());
  return null;
end $$;
create or replace function public.sesmt_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'tecnico'));
$$;

-- 1) Qualidade
create or replace function public.qual_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel in ('admin', 'tecnico', 'qualidade'));
$$;

create table if not exists public.qual_itens (
  id text primary key,
  tipo text not null check (tipo in ('sit', 'rnc', 'relatorio', 'config', 'pasta', 'doc')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index if not exists qual_itens_tipo on public.qual_itens (tipo);
-- Biblioteca da Qualidade (24/11/2026): tabela criada antes aceita também 'pasta' e 'doc' (o mesmo do qualidade-biblioteca.sql).
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.qual_itens'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%tipo%'
  loop
    execute format('alter table public.qual_itens drop constraint %I', c);
  end loop;
end $$;
alter table public.qual_itens add constraint qual_itens_tipo_check check (tipo in ('sit', 'rnc', 'relatorio', 'config', 'pasta', 'doc'));
alter table public.qual_itens enable row level security;

drop policy if exists ler on public.qual_itens;
create policy ler on public.qual_itens for select to authenticated using (public.qual_acesso());
drop policy if exists inserir on public.qual_itens;
create policy inserir on public.qual_itens for insert to authenticated with check (public.qual_acesso());
drop policy if exists alterar on public.qual_itens;
create policy alterar on public.qual_itens for update to authenticated using (public.qual_acesso()) with check (public.qual_acesso());
drop policy if exists apagar on public.qual_itens;
create policy apagar on public.qual_itens for delete to authenticated using (public.eh_admin());
grant select, insert, update, delete on public.qual_itens to authenticated;

drop trigger if exists qual_itens_historico on public.qual_itens;
create trigger qual_itens_historico after update or delete on public.qual_itens
  for each row execute function public.guardar_historico();

-- Histórico: cada conta lê só o das tabelas que ela mesma pode ler.
drop policy if exists ler on public.historico_registros;
create policy ler on public.historico_registros for select to authenticated
  using (public.eh_admin() or (tabela = 'sesmt_itens' and public.sesmt_acesso()) or (tabela = 'qual_itens' and public.qual_acesso()));
grant select on public.historico_registros to authenticated;

-- 2) Arquivos da Qualidade: quem tem acesso lê e envia; apaga quem enviou (anexo retirado antes de salvar) ou o administrador.
insert into storage.buckets (id, name, public, file_size_limit) values ('qualidade', 'qualidade', false, 52428800)
  on conflict (id) do nothing;
drop policy if exists qualidade_ler on storage.objects;
create policy qualidade_ler on storage.objects for select to authenticated using (bucket_id = 'qualidade' and public.qual_acesso());
drop policy if exists qualidade_inserir on storage.objects;
create policy qualidade_inserir on storage.objects for insert to authenticated with check (bucket_id = 'qualidade' and public.qual_acesso());
drop policy if exists qualidade_apagar on storage.objects;
create policy qualidade_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'qualidade' and public.qual_acesso() and (owner = auth.uid() or public.eh_admin()));

notify pgrst, 'reload schema';

-- ====================================================================================================
-- qualidade-biblioteca.sql
-- ====================================================================================================
-- VÉRTICE: Biblioteca da Qualidade (24/11/2026).
-- Libera na tabela qual_itens os registros da biblioteca:
--   "pasta:<uuid>"  subpastas criadas dentro das pastas fixas SIT, RNC e Relatórios (tipo 'pasta')
--   "doc:<uuid>"    documentos da biblioteca, com versões e histórico (tipo 'doc')
-- Os arquivos vão para a pasta de arquivos "qualidade" já criada pelo qualidade.sql (subpasta biblioteca/).
-- Nada é apagado: só a regra que diz quais tipos a tabela aceita é trocada por uma que aceita os novos.
-- Rode DEPOIS do qualidade.sql, no SQL Editor do Supabase (pode rodar mais de uma vez).

do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.qual_itens'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%tipo%'
  loop
    execute format('alter table public.qual_itens drop constraint %I', c);
  end loop;
end $$;
alter table public.qual_itens add constraint qual_itens_tipo_check
  check (tipo in ('sit', 'rnc', 'relatorio', 'config', 'pasta', 'doc'));

notify pgrst, 'reload schema';

-- ====================================================================================================
-- conta-medicao.sql
-- ====================================================================================================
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

-- ====================================================================================================
-- compromissos.sql
-- ====================================================================================================
-- VÉRTICE: ferramenta Compromissos (26/11/2026).
-- Calendário dos compromissos da obra (reuniões, visitas, prazos), cada um com data, hora, local, participantes e link
-- da reunião do Teams. Uma linha por compromisso, com os campos em "dados" (título, data, início, fim, link, repetição…).
-- Quem vê: todas as contas ativas, menos os compromissos marcados como "Particular" (esses só quem criou vê).
-- Quem cria: todas as contas menos cliente e técnico de medição. Quem altera e apaga: quem criou ou o administrador.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). O script é independente: cria sozinho as funções que usa.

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

create table if not exists public.compromissos (
  id text primary key,
  tipo text not null default 'compromisso' check (tipo in ('compromisso', 'config')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists compromissos_data on public.compromissos ((dados->>'data'));
alter table public.compromissos enable row level security;

drop policy if exists ler on public.compromissos;
create policy ler on public.compromissos for select to authenticated
  using (public.conta_leitura() and (coalesce(dados->>'privado', 'false') <> 'true' or autor = auth.uid()));
drop policy if exists inserir on public.compromissos;
create policy inserir on public.compromissos for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.compromissos;
create policy alterar on public.compromissos for update to authenticated
  using (public.conta_ativa() and (autor = auth.uid() or public.eh_admin())) with check (public.conta_ativa());
drop policy if exists apagar on public.compromissos;
create policy apagar on public.compromissos for delete to authenticated
  using (public.conta_ativa() and (autor = auth.uid() or public.eh_admin()));
grant select, insert, update, delete on public.compromissos to authenticated;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- fluxograma.sql
-- ====================================================================================================
-- VÉRTICE: ferramenta Fluxograma da Programação (26/11/2026).
-- Tabela fluxo_vinculos: um registro por ligação "a atividade PARA depende da atividade DE" (término → início).
-- As atividades são as da Programação semanal (mesmo id da Tabela), então a ligação vale em todas as semanas em
-- que as duas atividades aparecem. "semana" guarda só a semana em que a ligação foi feita.
-- Todas as contas ativas leem (inclusive o cliente); todas menos o cliente gravam (o sistema só deixa o administrador
-- e o técnico da disciplina ligarem); apaga quem criou a ligação ou o administrador.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Precisa do conta-cliente.sql já rodado.

create table if not exists public.fluxo_vinculos (
  id text primary key,
  de text not null,
  para text not null,
  semana text,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists fluxo_vinculos_para on public.fluxo_vinculos (para);
alter table public.fluxo_vinculos enable row level security;

drop policy if exists ler on public.fluxo_vinculos;
create policy ler on public.fluxo_vinculos for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.fluxo_vinculos;
create policy inserir on public.fluxo_vinculos for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.fluxo_vinculos;
create policy alterar on public.fluxo_vinculos for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.fluxo_vinculos;
create policy apagar on public.fluxo_vinculos for delete to authenticated using (public.conta_ativa() and (autor = auth.uid() or public.eh_admin()));
grant select, insert, update, delete on public.fluxo_vinculos to authenticated;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- comentarios-permissoes.sql
-- ====================================================================================================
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

-- ====================================================================================================
-- base-por-disciplina.sql
-- ====================================================================================================
-- =====================================================================================================================
-- Base por disciplina (pedido do MARLON, 27/11/2026): fase 1, Programação.
--
-- Cada conta de técnico passa a ter a sua parte de cada semana numa tabela própria (programacoes_partes), criada
-- automaticamente na primeira gravação. A semana completa (programacoes_campo) continua sendo a BASE GERAL que o
-- administrador, o cliente e o tablet leem, montada a partir das partes.
--
-- O que muda na prática:
--   1. Um técnico nunca mais altera, apaga ou bagunça linhas de outro técnico, nem pelo web nem pelo tablet. O banco
--      confere linha por linha: o que não é dele volta como estava no servidor, no mesmo lugar.
--   2. Duas gravações ao mesmo tempo não se sobrescrevem mais: se a semana mudou depois que a tela leu, o banco recusa
--      e a tela junta de novo com a versão mais nova antes de salvar (a tela faz isso sozinha).
--   3. O administrador continua editando tudo. Apropriador, produção e qualidade continuam como hoje.
--
-- Seguro para rodar mais de uma vez. NÃO apaga nem altera nada que já existe: antes de tudo guarda uma cópia
-- completa das programações em programacoes_campo_copia_20261127.
--
-- Como rodar: Supabase › SQL Editor › New query › cole este arquivo inteiro › Run.
-- =====================================================================================================================

-- 1) Cópia de segurança de todas as semanas, do jeito que estão agora (só na primeira vez que o script roda).
create table if not exists public.programacoes_campo_copia_20261127 as table public.programacoes_campo;
alter table public.programacoes_campo_copia_20261127 enable row level security; -- sem regra de leitura: só pelo SQL Editor

-- 2) A parte de cada conta em cada semana. dono = id da conta (texto) ou 'geral' para linha sem dono.
create table if not exists public.programacoes_partes (
  semana_id text not null references public.programacoes_campo(id) on delete cascade,
  dono text not null,
  linhas jsonb not null default '[]'::jsonb,
  atividades int not null default 0,
  atualizado_em timestamptz not null default now(),
  primary key (semana_id, dono)
);
create index if not exists programacoes_partes_dono on public.programacoes_partes (dono);
alter table public.programacoes_partes enable row level security;

-- Técnico lê só a parte dele; as demais contas ativas (administrador, cliente, produção...) leem todas.
-- Ninguém grava direto: quem grava é o próprio banco, a partir da semana.
drop policy if exists disc_ler on public.programacoes_partes;
create policy disc_ler on public.programacoes_partes for select to authenticated using (
  exists (select 1 from public.perfis p where p.id = auth.uid() and p.ativo and (p.papel <> 'tecnico' or dono = p.id::text))
);

-- 3) Funções auxiliares.
-- Mesma normalização da tela (normDisc): sem acento, sem espaço nas pontas, maiúsculas.
create or replace function public.vt_norm(t text) returns text
language sql immutable as $$
  select upper(trim(translate(coalesce(t, ''),
    'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ',
    'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')));
$$;

-- Chave de uma linha, igual à da tela (chavesLinhas): atividade pelo id; tarefa resumo pelo código + título (ou nível +
-- título). Quem chama acrescenta "#n" (1ª, 2ª... vez que a mesma chave aparece), para títulos repetidos não se perderem.
create or replace function public.vt_chave(l jsonb) returns text
language sql immutable as $$
  select case when l->>'t' = 'a' then 'a|' || coalesce(l->>'id', '')
              else 'r|' || coalesce(nullif(l->>'cod', '') || '|', coalesce(nullif(l->>'nivel', ''), '1') || '|') || public.vt_norm(l->>'titulo') end;
$$;

-- A linha é do técnico? (mesma regra da tela, linhaMinha): criada por ele, ou de uma disciplina liberada no perfil dele.
create or replace function public.vt_do_tecnico(l jsonb, uid text, discs text[]) returns boolean
language sql immutable as $$
  select coalesce(l->>'criado_por', '') = uid
      or (l->>'t' = 'a' and public.vt_norm(l->>'disciplina') <> '' and public.vt_norm(l->>'disciplina') = any(discs))
      or (l->>'t' <> 'a' and coalesce(l->>'criado_por', '') = '' and exists (
            select 1 from unnest(regexp_split_to_array(coalesce(l->>'disc', ''), '[,;]')) d
            where public.vt_norm(d) <> '' and public.vt_norm(d) = any(discs)));
$$;

-- 4) Antes de gravar a semana: confere a versão e protege as linhas dos outros técnicos.
create or replace function public.programacao_proteger() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  eu public.perfis;
  discs text[];
  velhas jsonb := coalesce(old.dados->'linhas', '[]'::jsonb);
  novas jsonb := coalesce(new.dados->'linhas', '[]'::jsonb);
  velha_de jsonb := '{}'::jsonb;   -- chave -> linha do servidor
  ordem_velha text[] := '{}';
  chaves text[] := '{}';           -- resultado: chaves
  vistas jsonb;                    -- chave -> quantas vezes já apareceu
  saida jsonb[] := '{}';           -- resultado: linhas
  l jsonb; k text; i int; j int; pos int;
begin
  -- Versão: a tela manda em rev_base a revisão que ela leu e juntou. Se outra gravação entrou no meio, recusa
  -- (a tela lê de novo, junta e tenta outra vez). O tablet não manda rev_base e segue como antes.
  if new.dados ? 'rev_base' then
    if coalesce(old.dados->>'revisao', '') <> coalesce(new.dados->>'rev_base', '') then
      raise exception 'VERTICE_CONFLITO: a semana foi salva por outra conta agora há pouco' using errcode = '40001';
    end if;
    new.dados := new.dados - 'rev_base';
  end if;

  select * into eu from public.perfis where id = auth.uid();
  if eu.id is null or eu.papel is distinct from 'tecnico' then return new; end if; -- só o técnico é limitado

  select coalesce(array_agg(public.vt_norm(d)) filter (where public.vt_norm(d) <> ''), '{}') into discs
    from unnest(regexp_split_to_array(coalesce(eu.disciplina, ''), '[,;]')) d;

  vistas := '{}'::jsonb;
  for l in select * from jsonb_array_elements(velhas) loop
    k := public.vt_chave(l);
    vistas := vistas || jsonb_build_object(k, coalesce((vistas->>k)::int, 0) + 1);
    k := k || '#' || (vistas->>k);
    velha_de := velha_de || jsonb_build_object(k, l); ordem_velha := ordem_velha || k;
  end loop;

  -- Linhas que a tela mandou: a do técnico entra como veio; a de outra conta volta como está no servidor;
  -- a de outra conta que não existe mais no servidor (o dono apagou) não volta.
  vistas := '{}'::jsonb;
  for l in select * from jsonb_array_elements(novas) loop
    k := public.vt_chave(l);
    vistas := vistas || jsonb_build_object(k, coalesce((vistas->>k)::int, 0) + 1);
    k := k || '#' || (vistas->>k);
    if velha_de ? k then
      if public.vt_do_tecnico(velha_de->k, eu.id::text, discs) then saida := saida || l; else saida := saida || (velha_de->k); end if;
    elsif public.vt_do_tecnico(l, eu.id::text, discs) or coalesce(l->>'criado_por', '') = '' then
      saida := saida || l;
    else
      continue;
    end if;
    chaves := chaves || k;
  end loop;

  -- Linhas de outra conta que a tela tirou: voltam logo depois da linha que estava acima delas no servidor.
  for i in 1 .. coalesce(array_length(ordem_velha, 1), 0) loop
    k := ordem_velha[i];
    -- Atividade (t = 'a') que o técnico tirou volta também, mesmo sendo dele: técnico não exclui atividades
    -- (pedido do MARLON, 09/12/2026). Tarefa resumo dele pode sair.
    if k = any(chaves) or (public.vt_do_tecnico(velha_de->k, eu.id::text, discs) and velha_de->k->>'t' <> 'a') then continue; end if;
    pos := 0;
    for j in reverse i - 1 .. 1 loop
      pos := coalesce(array_position(chaves, ordem_velha[j]), 0);
      exit when pos > 0;
    end loop;
    chaves := chaves[1:pos] || k || chaves[pos + 1:];
    saida := saida[1:pos] || (velha_de->k) || saida[pos + 1:];
  end loop;

  new.dados := jsonb_set(new.dados, '{linhas}', coalesce(to_jsonb(saida), '[]'::jsonb));
  new.atividades := (select count(*) from jsonb_array_elements(new.dados->'linhas') x where x->>'t' = 'a');
  return new;
end $$;

drop trigger if exists programacao_proteger on public.programacoes_campo;
create trigger programacao_proteger before update on public.programacoes_campo
  for each row execute function public.programacao_proteger();

-- 5) Depois de gravar a semana: atualiza a parte de cada conta (a base por disciplina).
create or replace function public.programacao_partes_sync(sem text) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.programacoes_partes where semana_id = sem;
  insert into public.programacoes_partes (semana_id, dono, linhas, atividades, atualizado_em)
  select sem, x.dono, jsonb_agg(x.l order by x.n), count(*) filter (where x.l->>'t' = 'a'), now()
    from (select coalesce(nullif(l->>'criado_por', ''), 'geral') dono, l, n
            from public.programacoes_campo c, jsonb_array_elements(coalesce(c.dados->'linhas', '[]'::jsonb)) with ordinality as e(l, n)
           where c.id = sem) x
   group by x.dono;
end $$;

create or replace function public.programacao_partes_apos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.programacao_partes_sync(new.id);
  return null;
end $$;

drop trigger if exists programacao_partes_apos on public.programacoes_campo;
create trigger programacao_partes_apos after insert or update on public.programacoes_campo
  for each row execute function public.programacao_partes_apos();

-- 6) Monta as partes das semanas que já existem (não altera as semanas).
do $$ declare s text; begin
  for s in select id from public.programacoes_campo loop perform public.programacao_partes_sync(s); end loop;
end $$;

-- Conferência: quantas semanas e partes ficaram.
select (select count(*) from public.programacoes_campo) as semanas,
       (select count(*) from public.programacoes_partes) as partes,
       (select count(*) from public.programacoes_campo_copia_20261127) as semanas_na_copia;

-- ====================================================================================================
-- permissoes.sql
-- ====================================================================================================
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

-- ====================================================================================================
-- produtividade.sql
-- ====================================================================================================
-- VÉRTICE: Índices de Produtividade e Produtividade da Programação (pedido do MARLON, 02/12/2026).
-- Uma tabela só, prod_itens, com o campo "tipo":
--   'indice'  biblioteca central de índices de produtividade, por disciplina (id "i:<uuid>")
--   'vinculo' índice e ponderação escolhidos para uma atividade da Programação (id "v:<id da atividade>").
--             Fica pelo id da atividade: vale em todas as semanas em que ela aparece e o tablet não apaga.
--   'curva'   uma versão importada ou cadastrada das curvas (efetivo previsto/disponível ou quantidades), id "c:<uuid>".
--             Versões antigas ficam guardadas; a configuração diz qual versão está em uso.
--   'just'    justificativa de programação abaixo da capacidade (id "j:<uuid>")
--   'cfg'     configuração da análise (id "cfg": versões em uso, limites, HH por profissional)
-- A programação continua só em programacoes_campo: aqui não há cópia dela.
-- Toda alteração ou exclusão guarda a versão anterior em historico_registros (histórico dos índices e das curvas).
--
-- Quem grava (o sistema já recusa antes, na tela):
--   índices: nível 4 em "Índices de Produtividade"; o técnico só nas disciplinas dele; o administrador em todas.
--   vínculos: nível 4 na Programação (quem monta a atividade).
--   justificativas: nível 3 na Programação (quem lança avanço), na disciplina da conta.
--   curvas e configuração: só o administrador.
-- Lê: qualquer conta ativa.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez), DEPOIS do permissoes.sql.
-- IMPORTANTE: desligue a tradução automática do navegador antes de copiar e colar este arquivo.

create table if not exists public.prod_itens (
  id text primary key,
  tipo text not null check (tipo in ('indice', 'vinculo', 'curva', 'just', 'cfg')),
  disciplina text,
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists prod_itens_tipo on public.prod_itens (tipo, disciplina);
alter table public.prod_itens enable row level security;

-- Texto sem acento, maiúsculo e com um espaço só (para comparar disciplinas).
create or replace function public.prod_norm(t text) returns text
language sql immutable as $$
  select upper(trim(regexp_replace(translate(coalesce(t, ''),
    'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇáàâãäéèêëíìîïóòôõöúùûüç', 'AAAAAEEEEIIIIOOOOOUUUUCaaaaaeeeeiiiiooooouuuuc'), '\s+', ' ', 'g')));
$$;

-- A conta pode gravar nesta disciplina? Administrador: todas. Conta sem disciplina no perfil: todas.
-- Técnico: as disciplinas do perfil (separadas por vírgula), aceitando singular/plural (ESTRUTURA x ESTRUTURAS).
create or replace function public.prod_pode_disc(d text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.perfis p
    where p.id = auth.uid() and p.ativo and (
      p.papel in ('admin', 'gerente')
      or coalesce(trim(p.disciplina), '') = ''
      or exists (select 1 from unnest(regexp_split_to_array(p.disciplina, '[,;]')) x
                 where public.prod_norm(x) <> '' and (public.prod_norm(x) = public.prod_norm(d)
                   or left(public.prod_norm(x), 6) = left(public.prod_norm(d), 6)))));
$$;

create or replace function public.prod_pode_gravar(t text, d text) returns boolean
language sql stable security definer set search_path = public as $$
  select case t
    when 'indice' then public.nivel_ferr('indices') >= 4 and public.prod_pode_disc(d)
    when 'vinculo' then public.nivel_ferr('programacao') >= 4
    when 'just' then public.nivel_ferr('programacao') >= 3 and public.prod_pode_disc(d)
    else public.eh_administrador() end;
$$;

drop policy if exists ler on public.prod_itens;
create policy ler on public.prod_itens for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.prod_itens;
create policy inserir on public.prod_itens for insert to authenticated
  with check (public.conta_ativa() and public.prod_pode_gravar(tipo, disciplina));
drop policy if exists alterar on public.prod_itens;
create policy alterar on public.prod_itens for update to authenticated
  using (public.conta_ativa() and public.prod_pode_gravar(tipo, disciplina))
  with check (public.conta_ativa() and public.prod_pode_gravar(tipo, disciplina));
drop policy if exists apagar on public.prod_itens;
create policy apagar on public.prod_itens for delete to authenticated
  using (public.conta_ativa() and (public.eh_administrador() or (public.prod_pode_gravar(tipo, disciplina) and autor = auth.uid())));
grant select, insert, update, delete on public.prod_itens to authenticated;

-- Histórico: a versão anterior de cada índice, curva, vínculo ou justificativa alterada ou apagada.
create table if not exists public.historico_registros (
  id bigserial primary key, tabela text not null, registro_id text not null, acao text not null,
  dados jsonb, por uuid default auth.uid(), em timestamptz not null default now());
create index if not exists historico_registros_reg on public.historico_registros (tabela, registro_id, em desc);
alter table public.historico_registros enable row level security;
create or replace function public.prod_guardar_historico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.historico_registros (tabela, registro_id, acao, dados, por)
  values ('prod_itens', old.id, lower(tg_op), to_jsonb(old), auth.uid());
  return null;
end $$;
drop trigger if exists prod_itens_historico on public.prod_itens;
create trigger prod_itens_historico after update or delete on public.prod_itens
  for each row execute function public.prod_guardar_historico();
-- Regra a mais (as regras de leitura dos outros arquivos continuam valendo): o histórico da produtividade é lido por toda conta ativa.
drop policy if exists ler_prod on public.historico_registros;
create policy ler_prod on public.historico_registros for select to authenticated
  using (tabela = 'prod_itens' and public.conta_leitura());
grant select on public.historico_registros to authenticated;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- hh.sql
-- ====================================================================================================
-- VÉRTICE HH: ferramenta HH (21/12/2026).
-- Tabela hh_itens: um registro por coisa do HH, com os campos em "dados" (JSON):
--   "cfg"            parâmetros (jornada por dia, valor do HH, funções extras do take off)
--   "p:<id>"         pessoa (plano de mobilização: matrícula, nome, função, MOD/MOI, líder, local, turno, status, datas)
--   "f:<função>"     função (previsto, MOD/MOI, outros nomes, R$/hora)
--   "a:<id>"         atividade do take off (EDT, datas, HH por função, avanço ou controle ligado)
--   "s:<segunda>"    semana da programação (equipes, membros, horas programadas e realizadas por dia)
--   "c:<id>"         controle genérico (campos, quantidade, peso, agrupamentos)
--   "ci:<id>"        item de um controle (valores dos campos e execuções com data)
-- Lê: qualquer conta ativa com acesso ao HH. Grava: conta ativa (não cliente) com acesso total ao HH (permissoes.sql).
-- Apaga: conta ativa com acesso total (o sistema confere o nível antes).
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Depois rode de novo o permissoes.sql (nível padrão do HH)
-- e o multi-empresa.sql (empresa e obra em todas as tabelas).
create table if not exists public.hh_itens (
  id text primary key,
  tipo text not null check (tipo in ('cfg', 'pessoa', 'funcao', 'ativ', 'semana', 'ctrl', 'citem')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists hh_itens_tipo on public.hh_itens (tipo);
create index if not exists hh_itens_controle on public.hh_itens ((dados ->> 'c')) where tipo = 'citem';
alter table public.hh_itens enable row level security;

drop policy if exists ler on public.hh_itens;
create policy ler on public.hh_itens for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.hh_itens;
create policy inserir on public.hh_itens for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.hh_itens;
create policy alterar on public.hh_itens for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.hh_itens;
create policy apagar on public.hh_itens for delete to authenticated using (public.conta_ativa());
grant select, insert, update, delete on public.hh_itens to authenticated;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- isolar-contas.sql
-- ====================================================================================================
-- =====================================================================================================================
-- Isolar as contas dos técnicos (pedido do MARLON, 02/12/2026). ARQUIVO COMPLETO: não depende de outro SQL.
--
-- Problema: na conta da técnica Carla apareciam (e podiam ser alteradas) atividades criadas por outro técnico
-- (Renildo) só porque eram da mesma disciplina. Regra nova: atividade criada por OUTRA conta que não é administrador
-- nunca é do técnico, mesmo na disciplina dele. Pela disciplina vale só a atividade sem dono ou montada pelo
-- administrador. O banco confere cada gravação de técnico: linha de outra conta volta como está no servidor.
--
-- NÃO apaga nada. Antes de tudo guarda uma cópia de todas as semanas em programacoes_campo_copia_20261202.
-- Pode rodar mais de uma vez.
--
-- Como rodar: Supabase › SQL Editor › New query › cole este arquivo inteiro › Run.
-- IMPORTANTE: desligue a tradução automática do navegador na página do Supabase antes de colar (no Chrome/Edge:
-- clique no ícone de tradução na barra de endereço › "Nunca traduzir este site"). Se o editor mostrar palavras
-- como "junção", "onde", "público", "coalescer", o SQL foi traduzido e não vai funcionar.
-- =====================================================================================================================

-- 1) Cópia de segurança de todas as semanas, do jeito que estão agora (só na primeira vez que o script roda).
create table if not exists public.programacoes_campo_copia_20261202 as table public.programacoes_campo;
alter table public.programacoes_campo_copia_20261202 enable row level security; -- sem regra de leitura: só pelo SQL Editor

-- 2) Funções auxiliares (as mesmas da tela).
-- Mesma normalização da tela (normDisc): sem acento, sem espaço nas pontas, maiúsculas.
create or replace function public.vt_norm(t text) returns text
language sql immutable as $$
  select upper(trim(translate(coalesce(t, ''),
    'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ',
    'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')));
$$;

-- Chave de uma linha, igual à da tela (chavesLinhas): atividade pelo id; tarefa resumo pelo código + título (ou nível +
-- título). Quem chama acrescenta "#n" (1ª, 2ª... vez que a mesma chave aparece), para títulos repetidos não se perderem.
create or replace function public.vt_chave(l jsonb) returns text
language sql immutable as $$
  select case when l->>'t' = 'a' then 'a|' || coalesce(l->>'id', '')
              else 'r|' || coalesce(nullif(l->>'cod', '') || '|', coalesce(nullif(l->>'nivel', ''), '1') || '|') || public.vt_norm(l->>'titulo') end;
$$;

-- 3) A linha é do técnico? Criada por ele; ou, na disciplina dele, sem dono ou montada pelo administrador.
create or replace function public.vt_do_tecnico(l jsonb, uid text, discs text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(l->>'criado_por', '') = uid
      or (l->>'t' = 'a' and public.vt_norm(l->>'disciplina') <> '' and public.vt_norm(l->>'disciplina') = any(discs)
          and (coalesce(l->>'criado_por', '') = ''
               or exists (select 1 from public.perfis p where p.id::text = l->>'criado_por' and p.papel in ('admin', 'gerente'))))
      or (l->>'t' <> 'a' and coalesce(l->>'criado_por', '') = '' and exists (
            select 1 from unnest(regexp_split_to_array(coalesce(l->>'disc', ''), '[,;]')) d
            where public.vt_norm(d) <> '' and public.vt_norm(d) = any(discs)));
$$;

-- 4) Antes de gravar a semana: confere a versão e protege as linhas dos outros técnicos.
create or replace function public.programacao_proteger() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  eu public.perfis;
  discs text[];
  velhas jsonb := coalesce(old.dados->'linhas', '[]'::jsonb);
  novas jsonb := coalesce(new.dados->'linhas', '[]'::jsonb);
  velha_de jsonb := '{}'::jsonb;   -- chave -> linha do servidor
  ordem_velha text[] := '{}';
  chaves text[] := '{}';           -- resultado: chaves
  vistas jsonb;                    -- chave -> quantas vezes já apareceu
  saida jsonb[] := '{}';           -- resultado: linhas
  l jsonb; k text; i int; j int; pos int;
begin
  -- Versão: a tela manda em rev_base a revisão que ela leu e juntou. Se outra gravação entrou no meio, recusa
  -- (a tela lê de novo, junta e tenta outra vez). O tablet não manda rev_base e segue como antes.
  if new.dados ? 'rev_base' then
    if coalesce(old.dados->>'revisao', '') <> coalesce(new.dados->>'rev_base', '') then
      raise exception 'VERTICE_CONFLITO: a semana foi salva por outra conta agora há pouco' using errcode = '40001';
    end if;
    new.dados := new.dados - 'rev_base';
  end if;

  select * into eu from public.perfis where id = auth.uid();
  if eu.id is null or eu.papel is distinct from 'tecnico' then return new; end if; -- só o técnico é limitado

  select coalesce(array_agg(public.vt_norm(d)) filter (where public.vt_norm(d) <> ''), '{}') into discs
    from unnest(regexp_split_to_array(coalesce(eu.disciplina, ''), '[,;]')) d;

  vistas := '{}'::jsonb;
  for l in select * from jsonb_array_elements(velhas) loop
    k := public.vt_chave(l);
    vistas := vistas || jsonb_build_object(k, coalesce((vistas->>k)::int, 0) + 1);
    k := k || '#' || (vistas->>k);
    velha_de := velha_de || jsonb_build_object(k, l); ordem_velha := ordem_velha || k;
  end loop;

  -- Linhas que a tela mandou: a do técnico entra como veio; a de outra conta volta como está no servidor;
  -- a de outra conta que não existe mais no servidor (o dono apagou) não volta.
  vistas := '{}'::jsonb;
  for l in select * from jsonb_array_elements(novas) loop
    k := public.vt_chave(l);
    vistas := vistas || jsonb_build_object(k, coalesce((vistas->>k)::int, 0) + 1);
    k := k || '#' || (vistas->>k);
    if velha_de ? k then
      if public.vt_do_tecnico(velha_de->k, eu.id::text, discs) then
        -- O dono que já está gravado nunca muda pela gravação de um técnico.
        if coalesce(velha_de->k->>'criado_por', '') <> '' then l := l || jsonb_build_object('criado_por', velha_de->k->>'criado_por'); end if;
        saida := saida || l;
      else saida := saida || (velha_de->k); end if;
    elsif public.vt_do_tecnico(l, eu.id::text, discs) or coalesce(l->>'criado_por', '') = '' then
      saida := saida || l;
    else
      continue;
    end if;
    chaves := chaves || k;
  end loop;

  -- Linhas de outra conta que a tela tirou: voltam logo depois da linha que estava acima delas no servidor.
  for i in 1 .. coalesce(array_length(ordem_velha, 1), 0) loop
    k := ordem_velha[i];
    -- Atividade (t = 'a') que o técnico tirou volta também, mesmo sendo dele: técnico não exclui atividades
    -- (pedido do MARLON, 09/12/2026). Tarefa resumo dele pode sair.
    if k = any(chaves) or (public.vt_do_tecnico(velha_de->k, eu.id::text, discs) and velha_de->k->>'t' <> 'a') then continue; end if;
    pos := 0;
    for j in reverse i - 1 .. 1 loop
      pos := coalesce(array_position(chaves, ordem_velha[j]), 0);
      exit when pos > 0;
    end loop;
    chaves := chaves[1:pos] || k || chaves[pos + 1:];
    saida := saida[1:pos] || (velha_de->k) || saida[pos + 1:];
  end loop;

  new.dados := jsonb_set(new.dados, '{linhas}', coalesce(to_jsonb(saida), '[]'::jsonb));
  new.atividades := (select count(*) from jsonb_array_elements(new.dados->'linhas') x where x->>'t' = 'a');
  return new;
end $$;

drop trigger if exists programacao_proteger on public.programacoes_campo;
create trigger programacao_proteger before update on public.programacoes_campo
  for each row execute function public.programacao_proteger();

-- Conferência (só leitura, aparece como resultado): atividades da semana de 30/11/2026 (Sem 49) em que quem alterou por
-- último NÃO é o dono da linha. Mostra disciplina, quem criou e quem alterou. Troque a data para ver outra semana.
select l->>'cod' cod, left(l->>'atividade', 60) atividade, l->>'disciplina' disciplina,
       coalesce(dono.nome, dono.email, '(sem dono)') criado_por, l->>'por' alterado_por,
       to_timestamp(nullif(l->>'por_em', '')::bigint / 1000.0) alterado_em
  from public.programacoes_campo pc
  cross join lateral jsonb_array_elements(pc.dados->'linhas') l
  left join public.perfis dono on dono.id::text = l->>'criado_por'
 where pc.inicio = date '2026-11-30' and l->>'t' = 'a'
   and coalesce(l->>'por_id', '') <> '' and l->>'por_id' <> coalesce(l->>'criado_por', '')
 order by l->>'disciplina', l->>'cod';

-- ====================================================================================================
-- permissoes.sql
-- ====================================================================================================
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

-- ====================================================================================================
-- apresentador.sql
-- ====================================================================================================
-- =====================================================================================================================
-- Conta apresentadora (pedido do MARLON, 15/12/2026): caixinha "Apresentador" em Criar/Editar conta e em Configurações ›
-- Permissões. A conta vê a programação de todas as disciplinas, mas só altera e dá avanço na dela.
--
-- A marca fica em permissoes.extras ({"apresentador": true}) e não precisa de coluna nova. O TÉCNICO apresentador já é
-- barrado pelo banco desde o isolar-contas.sql. Este arquivo estende a mesma trava às contas de OUTROS tipos (Produção,
-- Qualidade, apropriador) quando estão marcadas como apresentadoras. Para as demais contas nada muda.
--
-- Não altera nenhum dado. Pode rodar mais de uma vez. Rode depois do isolar-contas.sql e do permissoes.sql; se um dia
-- rodar o isolar-contas.sql ou o base-por-disciplina.sql de novo, rode este em seguida (eles recriam a função abaixo).
--
-- Como rodar: Supabase › SQL Editor › New query › cole este arquivo inteiro › Run.
-- =====================================================================================================================

create or replace function public.programacao_proteger() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  eu public.perfis;
  discs text[];
  velhas jsonb := coalesce(old.dados->'linhas', '[]'::jsonb);
  novas jsonb := coalesce(new.dados->'linhas', '[]'::jsonb);
  velha_de jsonb := '{}'::jsonb;   -- chave -> linha do servidor
  ordem_velha text[] := '{}';
  chaves text[] := '{}';           -- resultado: chaves
  vistas jsonb;                    -- chave -> quantas vezes já apareceu
  saida jsonb[] := '{}';           -- resultado: linhas
  l jsonb; k text; i int; j int; pos int;
begin
  -- Versão: a tela manda em rev_base a revisão que ela leu e juntou. Se outra gravação entrou no meio, recusa
  -- (a tela lê de novo, junta e tenta outra vez). O tablet não manda rev_base e segue como antes.
  if new.dados ? 'rev_base' then
    if coalesce(old.dados->>'revisao', '') <> coalesce(new.dados->>'rev_base', '') then
      raise exception 'VERTICE_CONFLITO: a semana foi salva por outra conta agora há pouco' using errcode = '40001';
    end if;
    new.dados := new.dados - 'rev_base';
  end if;

  select * into eu from public.perfis where id = auth.uid();
  -- Limitados: o técnico (como antes) e a conta apresentadora de qualquer tipo. Administrador nunca é limitado.
  if eu.id is null or coalesce(eu.papel, '') in ('admin', 'gerente') then return new; end if;
  if eu.papel is distinct from 'tecnico' and not public.pode_extra('apresentador') then return new; end if;

  select coalesce(array_agg(public.vt_norm(d)) filter (where public.vt_norm(d) <> ''), '{}') into discs
    from unnest(regexp_split_to_array(coalesce(eu.disciplina, ''), '[,;]')) d;

  vistas := '{}'::jsonb;
  for l in select * from jsonb_array_elements(velhas) loop
    k := public.vt_chave(l);
    vistas := vistas || jsonb_build_object(k, coalesce((vistas->>k)::int, 0) + 1);
    k := k || '#' || (vistas->>k);
    velha_de := velha_de || jsonb_build_object(k, l); ordem_velha := ordem_velha || k;
  end loop;

  -- Linhas que a tela mandou: a do técnico entra como veio; a de outra conta volta como está no servidor;
  -- a de outra conta que não existe mais no servidor (o dono apagou) não volta.
  vistas := '{}'::jsonb;
  for l in select * from jsonb_array_elements(novas) loop
    k := public.vt_chave(l);
    vistas := vistas || jsonb_build_object(k, coalesce((vistas->>k)::int, 0) + 1);
    k := k || '#' || (vistas->>k);
    if velha_de ? k then
      if public.vt_do_tecnico(velha_de->k, eu.id::text, discs) then
        -- O dono que já está gravado nunca muda pela gravação de um técnico.
        if coalesce(velha_de->k->>'criado_por', '') <> '' then l := l || jsonb_build_object('criado_por', velha_de->k->>'criado_por'); end if;
        saida := saida || l;
      else saida := saida || (velha_de->k); end if;
    elsif public.vt_do_tecnico(l, eu.id::text, discs) or coalesce(l->>'criado_por', '') = '' then
      saida := saida || l;
    else
      continue;
    end if;
    chaves := chaves || k;
  end loop;

  -- Linhas de outra conta que a tela tirou: voltam logo depois da linha que estava acima delas no servidor.
  for i in 1 .. coalesce(array_length(ordem_velha, 1), 0) loop
    k := ordem_velha[i];
    -- Atividade (t = 'a') que o técnico tirou volta também, mesmo sendo dele: técnico não exclui atividades
    -- (pedido do MARLON, 09/12/2026). Tarefa resumo dele pode sair.
    if k = any(chaves) or (public.vt_do_tecnico(velha_de->k, eu.id::text, discs) and velha_de->k->>'t' <> 'a') then continue; end if;
    pos := 0;
    for j in reverse i - 1 .. 1 loop
      pos := coalesce(array_position(chaves, ordem_velha[j]), 0);
      exit when pos > 0;
    end loop;
    chaves := chaves[1:pos] || k || chaves[pos + 1:];
    saida := saida[1:pos] || (velha_de->k) || saida[pos + 1:];
  end loop;

  new.dados := jsonb_set(new.dados, '{linhas}', coalesce(to_jsonb(saida), '[]'::jsonb));
  new.atividades := (select count(*) from jsonb_array_elements(new.dados->'linhas') x where x->>'t' = 'a');
  return new;
end $$;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- fluxo-compras.sql
-- ====================================================================================================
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

-- ====================================================================================================
-- de-acordo-fiscal.sql
-- ====================================================================================================
-- VÉRTICE: de acordo do fiscal pelo link do e-mail (pedido do MARLON, 09/12/2026).
--
-- O e-mail que o técnico manda ao fiscal pedindo o de acordo da SC leva um botão "Dar o de acordo no VÉRTICE".
-- O botão abre a página de-acordo.html do site (sem login): o fiscal vê a SC e clica em "De acordo" ou "Não de acordo",
-- com o nome dele e uma observação. A resposta cai na SC e o VÉRTICE avisa o técnico.
--
-- A página só enxerga a SC pelo código secreto (token) que vai no link; não lê nenhuma outra tabela nem outra SC.
-- Cada SC tem o seu código, trocado a cada novo pedido de de acordo.
--
-- Rode no SQL Editor do Supabase depois do fluxo-compras.sql (pode rodar mais de uma vez). Depois rode de novo o multi-empresa.sql.

-- 1) A página lê a SC pelo código do link (só o que o fiscal precisa ver).
create or replace function public.sc_deacordo_ver(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d jsonb;
begin
  if p_token is null or length(p_token) < 24 then return null; end if;
  select s.dados into d from public.sup_itens s
   where s.tipo = 'sc' and s.dados->'deacordo'->>'token' = p_token limit 1;
  if d is null then return null; end if;
  return jsonb_build_object('num', d->>'num', 'descricao', d->>'descricao', 'solicitante', d->>'solicitante', 'data', d->>'data',
    'discCod', d->>'discCod', 'abas', coalesce(d->'abas', '[]'::jsonb), 'status', d->>'status',
    'pedido_em', d->'deacordo'->>'pedido_em', 'resposta', d->'deacordo'->'resposta');
end $$;

-- 2) A página grava a resposta do fiscal (uma vez por pedido).
create or replace function public.sc_deacordo_responder(p_token text, p_ok boolean, p_nome text, p_obs text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.sup_itens; resp jsonb; st text; agora text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
  if p_token is null or length(p_token) < 24 then raise exception 'Link inválido.'; end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'Informe o seu nome.'; end if;
  select * into r from public.sup_itens s where s.tipo = 'sc' and s.dados->'deacordo'->>'token' = p_token limit 1 for update;
  if r.id is null then raise exception 'Este link não vale mais: peça um novo e-mail ao técnico.'; end if;
  if r.dados->'deacordo'->'resposta' is not null and r.dados->'deacordo'->'resposta' <> 'null'::jsonb then return r.dados->'deacordo'->'resposta'; end if;
  if coalesce(r.dados->>'envio_em', '') <> '' then raise exception 'Esta SC já foi enviada ao suprimentos.'; end if;
  st := case when p_ok then 'DE ACORDO DO FISCAL' else 'SEM DE ACORDO DO FISCAL' end;
  resp := jsonb_build_object('ok', p_ok, 'nome', left(trim(p_nome), 120), 'obs', left(coalesce(trim(p_obs), ''), 2000), 'em', agora, 'via', 'link');
  update public.sup_itens set
    dados = jsonb_set(jsonb_set(jsonb_set(dados, '{deacordo,resposta}', resp), '{status}', to_jsonb(st)), '{hist}',
      coalesce(dados->'hist', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('em', agora, 'status', st, 'por', left(trim(p_nome), 120),
        'txt', case when p_ok then 'Fiscal deu o de acordo pelo link do e-mail' else 'Fiscal NÃO deu o de acordo pelo link do e-mail' end
          || case when coalesce(trim(p_obs), '') <> '' then ': ' || left(trim(p_obs), 300) else '' end))),
    atualizado_em = now()
  where id = r.id;
  return resp;
end $$;

revoke all on function public.sc_deacordo_ver(text), public.sc_deacordo_responder(text, boolean, text, text) from public;
grant execute on function public.sc_deacordo_ver(text), public.sc_deacordo_responder(text, boolean, text, text) to anon, authenticated;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- memoria.sql
-- ====================================================================================================
-- VÉRTICE: Memória da Obra (pedido do MARLON, 02/12/2026).
-- Caderno de conhecimento da obra no estilo do Obsidian: notas em Markdown ligadas entre si com [[nome da nota]],
-- #etiquetas, pastas, anexos (fotos e arquivos), histórico de versões e grafo.
-- Uma tabela só, memoria_itens, com o campo "tipo":
--   'nota'   uma nota (id "n:<uuid>"): título, pasta, texto, particular, fixada, versões anteriores... em "dados"
--   'pasta'  pasta criada vazia (id "p:<uuid>"): caminho em "dados"
-- Anexos ficam no bucket privado "memoria" (pasta anexos/); a nota guarda só o caminho.
--
-- Quem vê: quem tem nível 1 ou mais em "Memória da Obra" (Configurações › Permissões). Nota "Particular" só quem criou vê.
-- Quem cria e edita: nível 4 (acesso total). Notas compartilhadas qualquer conta com nível 4 edita (é um caderno da equipe);
-- a particular só quem criou. Quem exclui: quem criou ou o administrador.
-- Padrão: técnico, apropriador e produção = acesso total; qualidade e técnico de medição = ver e baixar; cliente = sem acesso.
--
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez), DEPOIS do permissoes.sql.
-- IMPORTANTE: desligue a tradução automática do navegador antes de copiar e colar este arquivo.

create or replace function public.conta_leitura() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

-- Padrão de cada tipo de conta, agora com a Memória da Obra (igual ao permissoes.sql e a PERM_PADRAO no sistema).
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

create table if not exists public.memoria_itens (
  id text primary key,
  tipo text not null default 'nota' check (tipo in ('nota', 'pasta')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists memoria_itens_tipo on public.memoria_itens (tipo);
alter table public.memoria_itens enable row level security;

drop policy if exists ler on public.memoria_itens;
create policy ler on public.memoria_itens for select to authenticated
  using (public.conta_leitura() and public.nivel_ferr('memoria') >= 1
    and (coalesce(dados->>'privado', 'false') <> 'true' or autor = auth.uid()));
drop policy if exists inserir on public.memoria_itens;
create policy inserir on public.memoria_itens for insert to authenticated
  with check (public.nivel_ferr('memoria') >= 4 and (autor is null or autor = auth.uid()));
drop policy if exists alterar on public.memoria_itens;
create policy alterar on public.memoria_itens for update to authenticated
  using (public.nivel_ferr('memoria') >= 4 and (coalesce(dados->>'privado', 'false') <> 'true' or autor = auth.uid()))
  with check (public.nivel_ferr('memoria') >= 4);
drop policy if exists apagar on public.memoria_itens;
create policy apagar on public.memoria_itens for delete to authenticated
  using (public.nivel_ferr('memoria') >= 4 and (public.eh_administrador() or autor = auth.uid() or autor is null));
grant select, insert, update, delete on public.memoria_itens to authenticated;

-- Anexos das notas: bucket privado "memoria" (até 50 MB por arquivo).
insert into storage.buckets (id, name, public, file_size_limit) values ('memoria', 'memoria', false, 52428800)
  on conflict (id) do update set file_size_limit = excluded.file_size_limit;
drop policy if exists memoria_ler on storage.objects;
create policy memoria_ler on storage.objects for select to authenticated
  using (bucket_id = 'memoria' and public.nivel_ferr('memoria') >= 1);
drop policy if exists memoria_inserir on storage.objects;
create policy memoria_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'memoria' and public.nivel_ferr('memoria') >= 4);
drop policy if exists memoria_alterar on storage.objects;
create policy memoria_alterar on storage.objects for update to authenticated
  using (bucket_id = 'memoria' and public.nivel_ferr('memoria') >= 4 and (public.eh_administrador() or owner = auth.uid()));
drop policy if exists memoria_apagar on storage.objects;
create policy memoria_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'memoria' and public.nivel_ferr('memoria') >= 4 and (public.eh_administrador() or owner = auth.uid()));

notify pgrst, 'reload schema';

-- ====================================================================================================
-- cabos.sql
-- ====================================================================================================
-- VÉRTICE: Caderno de Projeto, Lista de cabos e Lista de infra (04/12/2026).
-- Tabela cabos_itens: um registro por cabo (tipo 'cabo') ou item de infra/equipamento (tipo 'infra'). Campos em "dados":
-- tag, formação, origem, destino, comprimento, rota, desenho, área… e "serv" com cada serviço (lançamento, interligação,
-- fabricação/montagem de suporte, montagem da infra, montagem do equipamento): data programada (prog), semana e baixa (feito).
-- Lê: quem vê a Programação. Programa e dá baixa: quem lança avanço na Programação (nível 3). Exclui: acesso total (nível 4).
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Precisa do permissoes.sql já rodado.
-- DEPOIS rode de novo o multi-empresa.sql (ele põe empresa/obra nesta tabela nova).
create table if not exists public.cabos_itens (
  id text primary key,
  tipo text not null default 'cabo' check (tipo in ('cabo', 'infra')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists cabos_itens_tipo on public.cabos_itens (tipo);
alter table public.cabos_itens enable row level security;

drop policy if exists ler on public.cabos_itens;
create policy ler on public.cabos_itens for select to authenticated
  using (public.conta_leitura() and public.nivel_ferr('programacao') >= 1);
drop policy if exists inserir on public.cabos_itens;
create policy inserir on public.cabos_itens for insert to authenticated
  with check (public.nivel_ferr('programacao') >= 3);
drop policy if exists alterar on public.cabos_itens;
create policy alterar on public.cabos_itens for update to authenticated
  using (public.nivel_ferr('programacao') >= 3) with check (public.nivel_ferr('programacao') >= 3);
drop policy if exists apagar on public.cabos_itens;
create policy apagar on public.cabos_itens for delete to authenticated
  using (public.nivel_ferr('programacao') >= 4);
grant select, insert, update, delete on public.cabos_itens to authenticated;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- tipos-do-admin.sql
-- ====================================================================================================
-- =====================================================================================================================
-- Tipos de atividade do administrador para os técnicos (pedido do MARLON, 04/12/2026).
-- O técnico que cuida de duas disciplinas (ex.: EQUIPAMENTOS - PRÉDIO E CTs e CALDEIRARIA) não via o tipo
-- "CAL - CALDEIRARIA": o tipo foi incluído pelo administrador e fica na conta dele, que o técnico não podia ler.
--
-- Esta regra deixa o técnico LER só a lista de tipos de atividade das contas administrador (nada mais dos cadastros
-- delas). A tela mostra ao técnico os tipos do administrador das disciplinas dele (pela sigla, ex.: CAL, ELET.) e
-- os gerais (sem sigla de disciplina, ex.: AND.). Ele continua sem poder editar nem excluir tipos.
-- Rode antes do multi-empresa.sql (e rode o multi-empresa.sql de novo depois). Pode rodar mais de uma vez.
-- =====================================================================================================================

create or replace function public.conta_eh_admin(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = u and papel in ('admin', 'gerente'));
$$;
revoke execute on function public.conta_eh_admin(uuid) from public, anon;
grant execute on function public.conta_eh_admin(uuid) to authenticated;

drop policy if exists ler_tipos_admin on public.cadastros_web;
create policy ler_tipos_admin on public.cadastros_web for select to authenticated
  using (tabela = 'listas' and registro_id = 'tipos' and public.conta_eh_admin(usuario_id));

notify pgrst, 'reload schema';

-- ====================================================================================================
-- config-obra.sql
-- ====================================================================================================
-- VÉRTICE: configurações da obra que valem para TODAS as contas (pedido do MARLON, 06/12/2026).
-- Primeiro uso: "coresNiveisSemanal" = fundo e fonte dos resumos N1, N2 e N3 da Programação semanal
-- (Programação › Configurações › Cores dos níveis). Cada gravação é uma linha nova (id único) com a chave da
-- configuração; vale a mais nova de cada chave. Assim cada obra tem as suas, sem uma esbarrar na outra.
-- Todas as contas ativas leem (inclusive cliente e só visualização); só o administrador grava.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). DEPOIS rode o multi-empresa.sql de novo
-- (ele põe empresa e obra nesta tabela nova, para cada obra ter as próprias cores).

create or replace function public.conta_leitura() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

create table if not exists public.config_obra (
  id text primary key,
  chave text not null default '',
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
alter table public.config_obra add column if not exists chave text not null default '';
create index if not exists config_obra_chave on public.config_obra (chave, atualizado_em);
alter table public.config_obra enable row level security;

drop policy if exists ler on public.config_obra;
create policy ler on public.config_obra for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.config_obra;
create policy inserir on public.config_obra for insert to authenticated with check (public.eh_admin());
drop policy if exists alterar on public.config_obra;
create policy alterar on public.config_obra for update to authenticated using (public.eh_admin()) with check (public.eh_admin());
drop policy if exists apagar on public.config_obra;
create policy apagar on public.config_obra for delete to authenticated using (public.eh_admin());
grant select, insert, update, delete on public.config_obra to authenticated;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- programacao-materiais.sql
-- ====================================================================================================
-- VÉRTICE: Programação de materiais (pedido do MARLON, 07/12/2026), tela logo abaixo da Programação semanal.
-- Modelo da planilha do planejamento (PROG-EQUIP-PCT01-SEM50): uma linha por item (planejador, saída, entrega,
-- responsável, disciplina, observação) e um retângulo por dia com o que sai (PROG.) e o avanço (REAL.).
-- Um registro por item: "semana" = segunda-feira (AAAA-MM-DD); o resto em "dados".
-- Permissão própria "Prog. de materiais" em Configurações › Permissões (pedido do MARLON, 07/12/2026). Enquanto o
-- administrador não escolher um nível para ela, vale o nível da Programação (nivel_mat()).
-- Quem vê: nível 1 ou mais. Quem dá avanço: nível 3 ou mais. Quem monta (a tela) e exclui: nível 4.
--
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez), DEPOIS do permissoes.sql. Depois rode o multi-empresa.sql
-- de novo (ele põe empresa e obra nesta tabela nova). Desligue a tradução automática do navegador antes de copiar.

create or replace function public.conta_leitura() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

-- Nível da conta na Prog. de materiais: o escolhido em Permissões (conta > setor > tipo) ou, sem escolha, o da Programação.
create or replace function public.nivel_mat() returns int
language sql stable security definer set search_path = public as $$
  select case when exists (
      select 1 from public.perfis p
      left join public.permissoes c on c.id = 'conta:' || p.id::text and c.empresa_id is not distinct from p.empresa_id
      left join public.permissoes s on c.setor is not null and s.id = 'papel:' || c.setor and s.empresa_id is not distinct from p.empresa_id
      left join public.permissoes t on t.id = 'papel:' || p.papel and t.empresa_id is not distinct from p.empresa_id
      where p.id = auth.uid()
        and coalesce(nullif(c.niveis ->> 'materiais', ''), nullif(s.niveis ->> 'materiais', ''), nullif(t.niveis ->> 'materiais', '')) is not null)
    then public.nivel_ferr('materiais') else public.nivel_ferr('programacao') end;
$$;
grant execute on function public.nivel_mat() to authenticated;

create table if not exists public.mat_prog (
  id text primary key,
  semana text not null default '',
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists mat_prog_semana on public.mat_prog (semana);
alter table public.mat_prog enable row level security;

drop policy if exists ler on public.mat_prog;
create policy ler on public.mat_prog for select to authenticated
  using (public.conta_leitura() and public.nivel_mat() >= 1);
drop policy if exists inserir on public.mat_prog;
create policy inserir on public.mat_prog for insert to authenticated
  with check (public.conta_leitura() and public.nivel_mat() >= 3);
drop policy if exists alterar on public.mat_prog;
create policy alterar on public.mat_prog for update to authenticated
  using (public.conta_leitura() and public.nivel_mat() >= 3)
  with check (public.nivel_mat() >= 3);
drop policy if exists apagar on public.mat_prog;
create policy apagar on public.mat_prog for delete to authenticated
  using (public.conta_leitura() and public.nivel_mat() >= 4);
grant select, insert, update, delete on public.mat_prog to authenticated;

notify pgrst, 'reload schema';

-- ====================================================================================================
-- oin.sql
-- ====================================================================================================
-- VÉRTICE · Suprimentos › Compras OIN (pedido do MARLON, 09/12/2026)
-- Área só para cadastrar e acompanhar os itens comprados via OIN (compras de itens FORA DA PQ).
-- Cada OIN é um registro tipo "oin" na tabela sup_itens (itens, andamento da compra e entregas dentro de "dados").
-- As regras de acesso da sup_itens já valem: o técnico vê e muda só as OINs dele; o administrador vê e muda todas;
-- a equipe de suprimentos só lê. O Nº automático (OIN-2026-001) usa a função sup_proximo_numero (suprimentos.sql).
--
-- Rodar no SQL Editor do Supabase e, depois, rodar de novo o multi-empresa.sql (sempre o último).

alter table public.sup_itens drop constraint if exists sup_itens_tipo_check;
alter table public.sup_itens add constraint sup_itens_tipo_check
  check (tipo in ('pq', 'pqh', 'mapa', 'sc', 'rc', 'cfg', 'nfp', 'nfa', 'oin'));

notify pgrst, 'reload schema';

-- ====================================================================================================
-- ativos.sql
-- ====================================================================================================
-- VÉRTICE: ferramenta Ativos (17/12/2026), acompanhamento ativo por ativo a partir do Take Off.
-- Tabela ativos_notas: histórico de cada ativo (anotações, pendências com aberta/resolvida, problemas e liberações).
-- Campos: ativo (nome do ativo, ex. TR-1310KN-126) e "dados" { tipo, texto, tag, status, autor_nome, resolvido_por, resolvido_em }.
-- Os percentuais e pendências dos itens vêm de takeoff_itens (não muda nada no Take Off).
-- Lê: quem abre a ferramenta Ativos (nível 1+). Anota e resolve: acesso total (nível 4). Exclui: o próprio autor ou o administrador.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Precisa do permissoes.sql já rodado.
-- DEPOIS rode de novo o multi-empresa.sql (ele põe empresa/obra nesta tabela nova).
create table if not exists public.ativos_notas (
  id text primary key,
  ativo text not null,
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists ativos_notas_ativo on public.ativos_notas (ativo);
alter table public.ativos_notas enable row level security;

drop policy if exists ler on public.ativos_notas;
create policy ler on public.ativos_notas for select to authenticated
  using (public.conta_leitura() and public.nivel_ferr('ativos') >= 1);
drop policy if exists inserir on public.ativos_notas;
create policy inserir on public.ativos_notas for insert to authenticated
  with check (public.conta_ativa() and public.nivel_ferr('ativos') >= 4);
drop policy if exists alterar on public.ativos_notas;
create policy alterar on public.ativos_notas for update to authenticated
  using (public.nivel_ferr('ativos') >= 4) with check (public.nivel_ferr('ativos') >= 4);
drop policy if exists apagar on public.ativos_notas;
create policy apagar on public.ativos_notas for delete to authenticated
  using (public.nivel_ferr('ativos') >= 4 and (autor = auth.uid() or public.eh_admin()));
grant select, insert, update, delete on public.ativos_notas to authenticated;

-- Fotos das anotações (17/12/2026): bucket privado "ativos" (pasta fotos/<ativo>/; até 10 MB por foto; o site reduz para 1600 px).
-- Ver: quem lê a ferramenta Ativos. Enviar: acesso total. Apagar: quem enviou ou o administrador.
insert into storage.buckets (id, name, public, file_size_limit) values ('ativos', 'ativos', false, 10485760)
  on conflict (id) do update set file_size_limit = excluded.file_size_limit;
drop policy if exists ativos_fotos_ler on storage.objects;
create policy ativos_fotos_ler on storage.objects for select to authenticated
  using (bucket_id = 'ativos' and public.nivel_ferr('ativos') >= 1);
drop policy if exists ativos_fotos_inserir on storage.objects;
create policy ativos_fotos_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'ativos' and public.nivel_ferr('ativos') >= 4);
drop policy if exists ativos_fotos_apagar on storage.objects;
create policy ativos_fotos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'ativos' and public.nivel_ferr('ativos') >= 4 and (public.eh_admin() or owner = auth.uid()));

notify pgrst, 'reload schema';

-- ====================================================================================================
-- tablet-so-inclui.sql
-- ====================================================================================================
-- =====================================================================================================================
-- Tablet só INCLUI, nunca sobrescreve o sistema (pedido do MARLON, 10/12/2026). ARQUIVO COMPLETO.
--
-- Regra nova (substitui "vale a última edição de qualquer aparelho"): o que já está no sistema (web/servidor) fica.
-- O tablet só entra com o que ainda NÃO existe no sistema, como o Samsung Notes:
--   * Programação semanal (programacoes_campo): cada campo de cada linha que já tem valor no sistema fica como está
--     (REAL de cada dia, PROG, pendências por dia, observações, responsável, status, supervisor...). O tablet só
--     preenche o que está VAZIO no sistema e acrescenta linhas que o sistema ainda não tem. O tablet não apaga linha,
--     não muda a ordem e não traz de volta atividade que alguém excluiu no web.
--   * Marcações do Caderno (projeto_marcas, páginas "cad|..."): o tablet só acrescenta marcação nova. Marcação que já
--     está no sistema não é mudada nem apagada pelo tablet; marcação apagada no PC não volta pelo tablet.
--
-- Vale para o APK novo e para o APK ANTIGO que ainda estiver em uso: a proteção está no banco.
-- Web e SQL Editor continuam gravando normalmente.
--
-- Não apaga nada. Pode rodar mais de uma vez.
-- Como rodar: Supabase › SQL Editor › New query › cole este arquivo inteiro › Run. Depois rode de novo o
-- multi-empresa.sql (ele é sempre o último).
-- IMPORTANTE: desligue a tradução automática do navegador na página do Supabase antes de colar.
-- =====================================================================================================================

-- 1) Valor "vazio": nulo, texto em branco, lista vazia ou objeto vazio. Zero NÃO é vazio (REAL lançado como zero vale).
create or replace function public.vt_vazio(v jsonb) returns boolean
language sql immutable as $$
  select v is null
      or jsonb_typeof(v) = 'null'
      or (jsonb_typeof(v) = 'string' and btrim(v #>> '{}') = '')
      or (jsonb_typeof(v) = 'array' and jsonb_array_length(v) = 0)
      or (jsonb_typeof(v) = 'object' and v = '{}'::jsonb);
$$;

-- 2) Junta "só incluir": fica o valor do sistema; o do tablet só entra onde o sistema está vazio.
--    Objetos campo a campo; listas (PROG/REAL por dia, pendências por dia) posição a posição.
create or replace function public.vt_preencher(sistema jsonb, tablet jsonb) returns jsonb
language plpgsql immutable as $$
declare r jsonb; k text; v jsonb; i int; n int;
begin
  if public.vt_vazio(sistema) then
    return case when public.vt_vazio(tablet) then coalesce(sistema, tablet) else tablet end;
  end if;
  if public.vt_vazio(tablet) then return sistema; end if;
  if jsonb_typeof(sistema) = 'object' and jsonb_typeof(tablet) = 'object' then
    r := sistema;
    for k, v in select * from jsonb_each(tablet) loop
      r := r || jsonb_build_object(k, coalesce(public.vt_preencher(sistema -> k, v), 'null'::jsonb));
    end loop;
    return r;
  end if;
  if jsonb_typeof(sistema) = 'array' and jsonb_typeof(tablet) = 'array' then
    r := '[]'::jsonb;
    n := greatest(jsonb_array_length(sistema), jsonb_array_length(tablet));
    for i in 0 .. n - 1 loop
      r := r || jsonb_build_array(coalesce(public.vt_preencher(sistema -> i, tablet -> i), 'null'::jsonb));
    end loop;
    return r;
  end if;
  return sistema;
end $$;

-- 3) Chave da linha para casar sistema × tablet: atividade pelo id; tarefa resumo pelo nível + título.
create or replace function public.vt_chave_linha(l jsonb) returns text
language sql immutable as $$
  select case when l->>'t' = 'a' then 'a|' || coalesce(l->>'id', '')
              else 'r|' || coalesce(nullif(l->>'nivel', ''), '1') || '|' || upper(btrim(coalesce(l->>'titulo', ''))) end;
$$;

-- 4) Programação semanal.
create or replace function public.programacao_tablet_so_inclui() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  velhas jsonb := coalesce(old.dados->'linhas', '[]'::jsonb);
  novas jsonb := coalesce(new.dados->'linhas', '[]'::jsonb);
  apagadas jsonb := coalesce(old.dados->'_apagadas', '[]'::jsonb);
  velha_de jsonb := '{}'::jsonb;  -- chave#n -> linha do sistema
  nova_de jsonb := '{}'::jsonb;   -- chave#n -> linha do tablet
  ordem_velha text[] := '{}';
  ordem_nova text[] := '{}';
  chaves text[] := '{}';
  saida jsonb[] := '{}';
  vistas jsonb;
  res jsonb;
  tem_rw boolean := coalesce(new.dados, '{}'::jsonb) ? 'real_web';
  l jsonb; k text; i int; j int; pos int;
begin
  -- Quem NÃO é tablet (web, SQL Editor, correções) grava normalmente. Só lembra as atividades que saíram da semana,
  -- para um tablet desatualizado não trazer de volta o que foi excluído.
  if coalesce(new.dados->>'origem', '') <> 'tablet'
     or coalesce(new.dados->>'revisao', '') = coalesce(old.dados->>'revisao', '')
     or auth.uid() is null then
    if old.dados is not null and new.dados is not null then
      select coalesce(jsonb_agg(distinct x), '[]'::jsonb) into apagadas from (
        select jsonb_array_elements_text(apagadas) x
        union
        select public.vt_chave_linha(o) from jsonb_array_elements(velhas) o
         where o->>'t' = 'a' and coalesce(o->>'id', '') <> ''
      ) t
      where x not in (select public.vt_chave_linha(o) from jsonb_array_elements(novas) o where o->>'t' = 'a');
      new.dados := new.dados || jsonb_build_object('_apagadas', apagadas);
    end if;
    return new;
  end if;
  if old.dados is null then return new; end if;

  vistas := '{}'::jsonb;
  for l in select * from jsonb_array_elements(velhas) loop
    k := public.vt_chave_linha(l);
    vistas := vistas || jsonb_build_object(k, coalesce((vistas->>k)::int, 0) + 1);
    k := k || '#' || (vistas->>k);
    velha_de := velha_de || jsonb_build_object(k, l); ordem_velha := ordem_velha || k;
  end loop;
  vistas := '{}'::jsonb;
  for l in select * from jsonb_array_elements(novas) loop
    k := public.vt_chave_linha(l);
    vistas := vistas || jsonb_build_object(k, coalesce((vistas->>k)::int, 0) + 1);
    k := k || '#' || (vistas->>k);
    nova_de := nova_de || jsonb_build_object(k, l); ordem_nova := ordem_nova || k;
  end loop;

  -- Linhas do sistema, na ordem do sistema, com os campos vazios preenchidos pelo tablet.
  for i in 1 .. coalesce(array_length(ordem_velha, 1), 0) loop
    k := ordem_velha[i];
    chaves := chaves || k;
    saida := saida || (case when nova_de ? k then public.vt_preencher(velha_de->k, nova_de->k) else velha_de->k end);
  end loop;

  -- Linhas que só o tablet tem: entram logo abaixo da linha que está acima delas no tablet
  -- (menos atividade que alguém excluiu no sistema).
  for i in 1 .. coalesce(array_length(ordem_nova, 1), 0) loop
    k := ordem_nova[i];
    if k = any(chaves) then continue; end if;
    if nova_de->k->>'t' = 'a' and apagadas ? split_part(k, '#', 1) then continue; end if;
    pos := 0;
    for j in reverse i - 1 .. 1 loop
      pos := coalesce(array_position(chaves, ordem_nova[j]), 0);
      exit when pos > 0;
    end loop;
    chaves := chaves[1:pos] || k || chaves[pos + 1:];
    saida := saida[1:pos] || (nova_de->k) || saida[pos + 1:];
  end loop;

  res := coalesce(to_jsonb(saida), '[]'::jsonb);
  -- Resto da semana (organização, ordem, real_web...): fica o do sistema; o tablet só acrescenta chave que não existe.
  -- real_web sai quando o tablet não manda (ele já aplicou esses lançamentos), como antes.
  new.dados := (new.dados - 'linhas') || (old.dados - 'linhas' - 'revisao' - 'origem' - 'editado_por')
               || jsonb_build_object('linhas', res);
  if not tem_rw then new.dados := new.dados - 'real_web'; end if;
  -- O sistema não aceitou tudo o que o tablet mandou: revisão nova, para o tablet baixar como ficou.
  if res is distinct from novas then
    new.dados := new.dados || jsonb_build_object('revisao', gen_random_uuid()::text);
  end if;
  new.atividades := (select count(*) from jsonb_array_elements(res) x where x->>'t' = 'a');
  return new;
end $$;

drop trigger if exists programacao_tablet_so_inclui on public.programacoes_campo;
create trigger programacao_tablet_so_inclui before update on public.programacoes_campo
  for each row execute function public.programacao_tablet_so_inclui();

-- 5) Marcações do Caderno (páginas "cad|..."). O web grava marcas._pc; quem grava sem _pc é o tablet.
create or replace function public.marcas_tablet_so_inclui() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  velhas jsonb := coalesce(old.marcas->'1', '[]'::jsonb);
  novas jsonb := coalesce(new.marcas->'1', '[]'::jsonb);
  apagadas jsonb := coalesce(old.marcas->'_apagadas', '[]'::jsonb);
  ids text[];
  res jsonb;
  f jsonb;
begin
  if new.id not like 'cad|%' then return new; end if;
  select coalesce(array_agg(x->>'id') filter (where coalesce(x->>'id', '') <> ''), '{}') into ids from jsonb_array_elements(velhas) x;
  if coalesce(new.marcas, '{}'::jsonb) ? '_pc' then
    -- PC: grava como veio; guarda as marcações apagadas para o tablet não trazer de volta.
    select coalesce(jsonb_agg(distinct a), '[]'::jsonb) into apagadas from (
      select jsonb_array_elements_text(apagadas) a
      union select unnest(ids)
    ) t where a not in (select coalesce(x->>'id', '') from jsonb_array_elements(novas) x);
    new.marcas := new.marcas || jsonb_build_object('_apagadas', apagadas);
    return new;
  end if;
  -- Tablet: fica tudo o que está no sistema; entra só marcação nova (id que o sistema nunca teve).
  res := velhas;
  for f in select * from jsonb_array_elements(novas) loop
    if coalesce(f->>'id', '') = '' or f->>'id' = any(ids) or apagadas ? (f->>'id') then continue; end if;
    res := res || jsonb_build_array(f);
  end loop;
  new.marcas := (coalesce(new.marcas, '{}'::jsonb) - '1') || (coalesce(old.marcas, '{}'::jsonb) - '1') || jsonb_build_object('1', res);
  new.n := jsonb_array_length(res);
  return new;
end $$;

do $$ begin
  if to_regclass('public.projeto_marcas') is not null then
    drop trigger if exists marcas_tablet_so_inclui on public.projeto_marcas;
    create trigger marcas_tablet_so_inclui before update on public.projeto_marcas
      for each row execute function public.marcas_tablet_so_inclui();
  end if;
end $$;

notify pgrst, 'reload schema';

-- Conferência (só leitura): os gatilhos instalados.
select tgname as gatilho, tgrelid::regclass as tabela from pg_trigger
 where tgname in ('programacao_tablet_so_inclui', 'marcas_tablet_so_inclui');

-- ====================================================================================================
-- comentar-so-pelo-tipo.sql
-- ====================================================================================================
-- Comentários da Programação seguem SÓ o modelo do tipo de conta / setor (Configurações › Permissões).
-- Pedido do MARLON (21/12/2026): a conta da Qualidade conseguiu comentar, com o tipo Qualidade marcado SEM "Comentar".
-- Um ajuste antigo gravado na própria conta (permissoes 'conta:<id>', extras.comentar) passava por cima do tipo.
-- Rode no SQL Editor do Supabase e, depois, rode o multi-empresa.sql de novo (regra do projeto).

-- 1) Apaga o "comentar" gravado em contas (o tipo/setor passa a valer sozinho).
update public.permissoes set extras = extras - 'comentar'
 where id like 'conta:%' and extras ? 'comentar';

-- 2) Quem pode comentar: administrador; senão o setor da conta, o tipo da conta ou o padrão (técnico e cliente).
create or replace function public.pode_comentar() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case
      when not p.ativo then false
      when p.papel in ('admin', 'gerente') then true
      else coalesce((s.extras ->> 'comentar')::boolean, (t.extras ->> 'comentar')::boolean, public.extra_padrao(p.papel, 'comentar')) end
    from public.perfis p
    left join public.permissoes c on c.id = 'conta:' || p.id::text and c.empresa_id is not distinct from p.empresa_id
    left join public.permissoes s on c.setor is not null and s.id = 'papel:' || c.setor and s.empresa_id is not distinct from p.empresa_id
    left join public.permissoes t on t.id = 'papel:' || p.papel and t.empresa_id is not distinct from p.empresa_id
    where p.id = auth.uid()), false) and public.nivel_ferr('programacao') >= 1;
$$;

-- Conferir (logado como a conta): select public.pode_comentar();
-- Ver quem já comentou: select autor_nome, texto, criado_em from public.comentarios order by criado_em desc limit 20;

-- ====================================================================================================
-- multi-empresa.sql
-- ====================================================================================================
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

-- ====================================================================================================
-- desempenho-indices.sql
-- ====================================================================================================
-- =====================================================================================================================
-- VÉRTICE: índices para as consultas que o site faz ao entrar e a cada minuto (pedido do MARLON, 21/12/2026).
--
-- Como rodar: Supabase › SQL Editor › colar este arquivo inteiro › Run. Pode rodar quantas vezes quiser (só cria o que
-- falta, não apaga nada, não muda nenhum dado). Depois rode de novo o multi-empresa.sql (regra: ele é sempre o último).
--
-- Por quê: toda tabela já tinha índice só em obra_id (a regra de segurança filtra por obra). Mas as consultas do site
-- também ORDENAM (inicio, criado_em, editado_em, data, codigo) e, para quem não é administrador, filtram por usuario_id.
-- Sem índice composto o banco lê todas as linhas da obra e ordena na memória a cada consulta. Com o índice ele já lê na
-- ordem certa e só as linhas da conta.
-- =====================================================================================================================
do $$
declare
  ix record;
begin
  for ix in
    select * from (values
      -- Cabeçalho das semanas (seletor e conferência de cada minuto): obra + início, do mais novo para o mais velho.
      ('programacoes_campo',  'programacoes_campo_obra_inicio',  '(obra_id, inicio desc)'),
      -- Versões salvas da semana (gatilho que guarda/limpa as 80 últimas e a tela de versões).
      ('programacoes_versoes','programacoes_versoes_obra_sem',   '(obra_id, semana_id, criado_em desc)'),
      -- Tabelas que o técnico lê só as próprias linhas (usuario_id) e em ordem.
      ('espelho',             'espelho_obra_usuario',            '(obra_id, usuario_id)'),
      ('paginas_pintadas',    'paginas_pintadas_obra_usuario',   '(obra_id, usuario_id, atualizado_em desc)'),
      ('projetos_web',        'projetos_web_obra_usuario',       '(obra_id, usuario_id, criado_em desc)'),
      ('cadastros_web',       'cadastros_web_obra_editado',      '(obra_id, editado_em)'),
      -- Listas lidas sempre em ordem de data/código.
      ('comentarios',         'comentarios_obra_criado',         '(obra_id, criado_em)'),
      ('edicoes_atividade',   'edicoes_atividade_obra_editado',  '(obra_id, editado_em)'),
      ('alertas_exclusao',    'alertas_exclusao_obra_criado',    '(obra_id, criado_em desc)'),
      ('producao',            'producao_obra_data',              '(obra_id, data desc)'),
      ('atividades_campo',    'atividades_campo_obra_codigo',    '(obra_id, codigo)'),
      -- Ferramentas com várias listas na mesma tabela (coluna tipo): obra + tipo.
      ('wla_itens',           'wla_itens_obra_tipo',             '(obra_id, tipo)'),
      ('sup_itens',           'sup_itens_obra_tipo',             '(obra_id, tipo)'),
      ('ef_itens',            'ef_itens_obra_tipo',              '(obra_id, tipo)'),
      ('med_itens',           'med_itens_obra_tipo',             '(obra_id, tipo)'),
      ('sala_guerra',         'sala_guerra_obra_tipo',           '(obra_id, tipo)'),
      ('memoria_itens',       'memoria_itens_obra_tipo',         '(obra_id, tipo)'),
      ('cabos_itens',         'cabos_itens_obra_tipo',           '(obra_id, tipo)'),
      ('takeoff_itens',       'takeoff_itens_obra_tipo',         '(obra_id, tipo)'),
      ('prod_itens',          'prod_itens_obra_tipo',            '(obra_id, tipo)'),
      ('mat_prog',            'mat_prog_obra_semana',            '(obra_id, semana)'),
      -- Funções da regra de segurança (obra_atual, minha_empresa) procuram a conta pelo id a cada consulta.
      ('perfis',              'perfis_empresa_papel',            '(empresa_id, papel)')
    ) as t(tabela, nome, colunas)
  loop
    -- Só cria se a tabela existe (banco sem alguma ferramenta não dá erro).
    if to_regclass('public.' || ix.tabela) is not null then
      begin
        execute format('create index if not exists %I on public.%I %s', ix.nome, ix.tabela, ix.colunas);
      exception when undefined_column then
        raise notice 'Índice % pulado: a tabela % não tem uma das colunas %', ix.nome, ix.tabela, ix.colunas;
      end;
    end if;
  end loop;
end $$;

-- Estatísticas atualizadas para o banco escolher os índices novos.
analyze public.programacoes_campo;

-- ---------------------------------------------------------------------------------------------------------------------
-- (Opcional) Conferir as consultas mais pesadas do banco. Rode só o bloco abaixo, separado, no SQL Editor.
-- Mostra as 20 consultas que mais gastaram tempo no total desde a última limpeza das estatísticas.
-- ---------------------------------------------------------------------------------------------------------------------
-- select round(total_exec_time::numeric / 1000, 2) as total_s, calls as vezes,
--        round(mean_exec_time::numeric, 2) as media_ms, rows as linhas, left(query, 160) as consulta
--   from extensions.pg_stat_statements
--  order by total_exec_time desc
--  limit 20;

-- ====================================================================================================
-- saas-gestao.sql
-- ====================================================================================================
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
