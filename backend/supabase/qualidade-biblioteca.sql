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
