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
