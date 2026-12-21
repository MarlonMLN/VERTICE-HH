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
