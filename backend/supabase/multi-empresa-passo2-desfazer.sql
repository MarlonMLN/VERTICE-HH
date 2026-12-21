-- =====================================================================================================================
-- VÉRTICE SaaS · DESFAZ o passo 2 (multi-empresa-passo2.sql), sem apagar nada (03/12/2026).
-- Use se o passo 2 rodou antes de todos os tablets estarem com o APK novo: a chave das tabelas volta a ser só o id,
-- e o APK antigo volta a sincronizar. O passo 1 (empresa e obra em cada linha, isolamento) continua valendo.
-- Só funciona enquanto nenhum id se repete entre obras (com uma obra só, sempre). Se repetir, nada muda e avisa.
-- Roda numa transação só; pode rodar de novo. (Desligue a tradução automática do navegador antes de colar.)
-- =====================================================================================================================
begin;

create or replace function pg_temp.voltar_chave(t text, col text) returns text language plpgsql as $$
declare
  pk record; resto text[]; fk record; repetidos bigint; quantas int := 0;
begin
  select c.conname, array_agg(a.attname::text order by k.ord) as colunas into pk
    from pg_constraint c
    cross join lateral unnest(c.conkey) with ordinality k(attnum, ord)
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum
   where c.conrelid = ('public.' || t)::regclass and c.contype = 'p'
   group by c.conname;
  if pk.conname is null or pk.colunas[1] is distinct from col or array_length(pk.colunas, 1) < 2 then return t || ': já está'; end if;
  resto := pk.colunas[2:];
  execute format('select count(*) from (select 1 from public.%I group by %s having count(*) > 1) x', t,
    (select string_agg(quote_ident(x), ', ') from unnest(resto) x)) into repetidos;
  if repetidos > 0 then raise exception '%: % id(s) repetidos entre obras; não dá para voltar a chave.', t, repetidos; end if;
  create temp table if not exists fks_voltar (tabela text, nome text, colunas text[], refcolunas text[], acao text) on commit drop;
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
    continue when fk.refcolunas is distinct from pk.colunas;
    insert into fks_voltar values (fk.tabela, fk.conname, fk.colunas[2:], fk.refcolunas[2:], fk.acao);
    execute format('alter table %s drop constraint %I', fk.tabela, fk.conname);
  end loop;
  execute format('alter table public.%I drop constraint %I', t, pk.conname);
  execute format('alter table public.%I add primary key (%s)', t, (select string_agg(quote_ident(x), ', ') from unnest(resto) x));
  for fk in select * from fks_voltar loop
    execute format('alter table %s add constraint %I foreign key (%s) references public.%I (%s) %s', fk.tabela, fk.nome,
      (select string_agg(quote_ident(x), ', ') from unnest(fk.colunas) x), t,
      (select string_agg(quote_ident(x), ', ') from unnest(fk.refcolunas) x), fk.acao);
    quantas := quantas + 1;
  end loop;
  delete from fks_voltar;
  return t || ': chave (' || array_to_string(resto, ', ') || ')';
end $$;

do $$
declare t text;
begin
  -- Primeiro as tabelas que apontam para outras (partes da Programação), depois o resto.
  for t in select * from public.tabelas_por_obra() order by (t = 'programacoes_campo') loop
    raise notice '%', pg_temp.voltar_chave(t, 'obra_id');
  end loop;
  raise notice '%', pg_temp.voltar_chave('permissoes', 'empresa_id');
end $$;

notify pgrst, 'reload schema';
commit;

select c.conrelid::regclass as tabela, pg_get_constraintdef(c.oid) as chave
  from pg_constraint c
 where c.contype = 'p' and c.connamespace = 'public'::regnamespace and c.conrelid::regclass::text not like '%copia%'
 order by 1;
