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
