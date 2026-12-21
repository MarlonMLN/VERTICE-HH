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
