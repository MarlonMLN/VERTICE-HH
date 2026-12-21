-- =====================================================================================================================
-- VÉRTICE SaaS · Fase 1 · Passo 2: o mesmo "id" pode existir em obras diferentes (pedido do MARLON, 03/12/2026).
--
-- Muitas tabelas usam um id que se repete de obra para obra: a semana da Programação (data da segunda-feira), a
-- configuração do 6WLA ("config"), os tipos de conta das Permissões ("papel:tecnico"), a numeração dos Suprimentos...
-- No passo 1 a chave dessas tabelas ainda é só o id, então a 2ª obra (ou a 2ª empresa) não consegue gravar um id que
-- a 1ª já usa. Este passo troca a chave para (obra, id) — ou (empresa, id) nas Permissões.
--
-- SÓ RODE QUANDO:
--   1. o multi-empresa.sql já rodou;
--   2. TODOS os tablets estiverem com o APK novo (o antigo grava pela chave "id" e pararia de sincronizar);
--   3. antes de criar a 2ª obra ou a 2ª empresa com dados de verdade.
-- Teste primeiro no banco de Desenvolvimento. Não apaga nada; roda numa transação só; pode rodar de novo.
-- (Desligue a tradução automática do navegador antes de colar no SQL Editor.)
-- =====================================================================================================================

begin;

do $$ begin
  if to_regprocedure('public.obra_atual()') is null then
    raise exception 'Rode primeiro o multi-empresa.sql (passo 1).';
  end if;
end $$;

-- Troca a chave primária de uma tabela para (coluna_tenant, chave de antes). As ligações (foreign keys) que apontam
-- para ela são refeitas com a obra junto.
create or replace function pg_temp.trocar_chave(t text, col text) returns text language plpgsql as $$
declare
  pk record; cols text[]; fk record; refcols text; quantas int := 0;
begin
  select c.conname, array_agg(a.attname::text order by k.ord) as colunas
    into pk
    from pg_constraint c
    cross join lateral unnest(c.conkey) with ordinality k(attnum, ord)
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum
   where c.conrelid = ('public.' || t)::regclass and c.contype = 'p'
   group by c.conname;
  if pk.conname is null then return t || ': sem chave'; end if;
  cols := pk.colunas;
  if col = any(cols) then return t || ': já está'; end if;
  -- id gerado sozinho (uuid aleatório ou número): nunca se repete, não precisa trocar.
  if array_length(cols, 1) = 1 and exists (
       select 1 from information_schema.columns
        where table_schema = 'public' and table_name = t and column_name = cols[1] and column_default is not null) then
    return t || ': id único (mantida)';
  end if;
  -- Guarda e apaga as ligações que apontam para esta chave.
  create temp table if not exists fks_refazer (tabela text, nome text, colunas text[], refcolunas text[], acao text) on commit drop;
  for fk in
    select c.conname, c.conrelid::regclass::text as tabela,
           (select array_agg(a.attname::text order by k.ord) from unnest(c.conkey) with ordinality k(attnum, ord)
              join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum) as colunas,
           (select array_agg(a.attname::text order by k.ord) from unnest(c.confkey) with ordinality k(attnum, ord)
              join pg_attribute a on a.attrelid = c.confrelid and a.attnum = k.attnum) as refcolunas,
           case c.confdeltype when 'c' then 'on delete cascade' when 'n' then 'on delete set null' else '' end as acao
      from pg_constraint c
     where c.contype = 'f' and c.confrelid = ('public.' || t)::regclass
  loop
    continue when fk.refcolunas is distinct from cols; -- ligação com outra coluna única: fica como está
    insert into fks_refazer values (fk.tabela, fk.conname, fk.colunas, fk.refcolunas, fk.acao);
    execute format('alter table %s drop constraint %I', fk.tabela, fk.conname);
  end loop;
  execute format('alter table public.%I drop constraint %I', t, pk.conname);
  execute format('alter table public.%I add primary key (%s)', t,
    (select string_agg(quote_ident(x), ', ') from unnest(array[col] || cols) x));
  -- Refaz as ligações com a obra na frente (a tabela que aponta também tem obra_id).
  for fk in select * from fks_refazer where refcolunas = cols loop
    execute format('alter table %s add constraint %I foreign key (%s) references public.%I (%s) %s',
      fk.tabela, fk.nome,
      (select string_agg(quote_ident(x), ', ') from unnest(array[col] || fk.colunas) x), t,
      (select string_agg(quote_ident(x), ', ') from unnest(array[col] || fk.refcolunas) x), fk.acao);
    quantas := quantas + 1;
  end loop;
  delete from fks_refazer;
  return t || ': chave (' || col || ', ' || array_to_string(cols, ', ') || ')' || case when quantas > 0 then ' + ' || quantas || ' ligação(ões)' else '' end;
end $$;

do $$
declare t text; r text;
begin
  for t in select * from public.tabelas_por_obra() loop
    r := pg_temp.trocar_chave(t, 'obra_id'); raise notice '%', r;
  end loop;
  r := pg_temp.trocar_chave('permissoes', 'empresa_id'); raise notice '%', r;
end $$;

notify pgrst, 'reload schema';
commit;

-- Conferência: chave de cada tabela depois da troca.
select c.conrelid::regclass as tabela, pg_get_constraintdef(c.oid) as chave
  from pg_constraint c
 where c.contype = 'p' and c.connamespace = 'public'::regnamespace
   and c.conrelid::regclass::text not like '%copia%'
 order by 1;
