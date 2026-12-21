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
