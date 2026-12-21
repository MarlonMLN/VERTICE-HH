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
