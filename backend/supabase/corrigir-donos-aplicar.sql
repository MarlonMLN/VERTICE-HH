-- =====================================================================================================================
-- PASSO 2: aplica a correção listada no PASSO 1 (corrigir-donos.sql). Só troca o campo "criado por" das atividades
-- com dono errado para o único técnico que tem a disciplina. Não apaga linha, não muda ordem, avanço nem texto.
-- Antes guarda uma cópia de todas as semanas em programacoes_campo_copia_donos_20261202.
-- =====================================================================================================================

create table if not exists public.programacoes_campo_copia_donos_20261202 as table public.programacoes_campo;
alter table public.programacoes_campo_copia_donos_20261202 enable row level security;

update public.programacoes_campo pc
   set dados = jsonb_set(jsonb_set(pc.dados, '{revisao}', to_jsonb('donos-' || md5(random()::text))), '{linhas}', (
         select jsonb_agg(case when public.vt_dono_certo(x.l) is not null
                               then x.l || jsonb_build_object('criado_por', public.vt_dono_certo(x.l)) else x.l end
                          order by x.n)
           from jsonb_array_elements(pc.dados->'linhas') with ordinality x(l, n)))
   -- revisao nova: as telas abertas juntam de novo com o servidor e pegam o dono corrigido.
 where exists (select 1 from jsonb_array_elements(pc.dados->'linhas') l where public.vt_dono_certo(l) is not null);

-- Confere: deve voltar vazio (ou só linhas sem um único técnico certo).
select pc.semana, l->>'cod' cod, l->>'disciplina' disciplina
  from public.programacoes_campo pc cross join lateral jsonb_array_elements(pc.dados->'linhas') l
 where public.vt_dono_certo(l) is not null;
