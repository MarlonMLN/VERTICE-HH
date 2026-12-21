-- =====================================================================================================================
-- Corrigir o dono das atividades que ficaram com a conta errada (pedido do MARLON, 02/12/2026).
-- Ex.: atividades do HH - NOVO ESCOPO (Renildo) gravadas como "criado por Ray" (Elétrica).
--
-- PASSO 1 (este arquivo, SÓ LEITURA): lista, em todas as semanas, as atividades cujo dono é um técnico que NÃO tem a
-- disciplina da atividade no perfil, e quem deveria ser o dono (o único técnico ativo com essa disciplina).
-- Não muda nada. Confira a lista e, se estiver certa, rode o PASSO 2: corrigir-donos-aplicar.sql.
-- Rode DEPOIS de isolar-contas.sql. Desligue a tradução automática do navegador antes de colar.
-- =====================================================================================================================

create or replace function public.vt_discs(t text) returns text[]
language sql immutable as $$
  select coalesce(array_agg(public.vt_norm(d)) filter (where public.vt_norm(d) <> ''), '{}')
    from unnest(regexp_split_to_array(coalesce(t, ''), '[,;]')) d;
$$;

-- Dono certo de uma atividade com dono errado (técnico sem a disciplina dela). Null = está certo ou não há um
-- único técnico com a disciplina (aí não mexe).
create or replace function public.vt_dono_certo(l jsonb) returns text
language sql stable security definer set search_path = public as $$
  select case when (select count(*) from public.perfis t where t.papel = 'tecnico' and t.ativo
                     and public.vt_norm(l->>'disciplina') = any(public.vt_discs(t.disciplina))) = 1
              then (select t.id::text from public.perfis t where t.papel = 'tecnico' and t.ativo
                     and public.vt_norm(l->>'disciplina') = any(public.vt_discs(t.disciplina))) end
   where l->>'t' = 'a' and public.vt_norm(l->>'disciplina') <> ''
     and exists (select 1 from public.perfis p where p.id::text = l->>'criado_por' and p.papel = 'tecnico'
                  and cardinality(public.vt_discs(p.disciplina)) > 0
                  and not public.vt_norm(l->>'disciplina') = any(public.vt_discs(p.disciplina)));
$$;

select pc.semana, l->>'cod' cod, l->>'disciplina' disciplina, left(l->>'atividade', 60) atividade,
       coalesce(dono.nome, dono.email) dono_hoje,
       coalesce(certo.nome, certo.email, '(não há um único técnico com essa disciplina: fica como está)') dono_certo
  from public.programacoes_campo pc
  cross join lateral jsonb_array_elements(pc.dados->'linhas') l
  left join public.perfis dono on dono.id::text = l->>'criado_por'
  left join public.perfis certo on certo.id::text = public.vt_dono_certo(l)
 where l->>'t' = 'a' and dono.papel = 'tecnico' and cardinality(public.vt_discs(dono.disciplina)) > 0
   and public.vt_norm(l->>'disciplina') <> ''
   and not public.vt_norm(l->>'disciplina') = any(public.vt_discs(dono.disciplina))
 order by pc.inicio desc, l->>'disciplina', l->>'cod';
