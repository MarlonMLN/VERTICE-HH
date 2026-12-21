-- =====================================================================================================================
-- Devolver ao técnico da disciplina as atividades que ficaram com outra conta (pedido do MARLON, 09/12/2026).
-- Ex.: atividades do HH - NOVO ESCOPO (HH-204, HH-207, HH-255 a HH-262: montagem de eletroduto / reforços) apareciam
-- para o administrador mas não na conta do técnico do HH, porque o "criado por" delas era de outra conta (outro técnico
-- ou outro papel que não é administrador) que não tem essa disciplina no perfil. Cada conta só vê o que é dela.
--
-- O que faz: em todas as semanas, a atividade cujo dono NÃO é administrador e NÃO tem a disciplina da atividade no
-- perfil passa a ser do técnico da disciplina (quando existe um único técnico ativo com ela). Só troca o "criado por":
-- não apaga linha, não muda ordem, bloco, avanço, pendência nem texto. Atividade criada pelo técnico na disciplina
-- dele continua dele.
--
-- Antes guarda uma cópia de todas as semanas em programacoes_campo_copia_donos_20261209 (só na primeira vez).
-- Pode rodar mais de uma vez. Rode DEPOIS de isolar-contas.sql e, como sempre, rode multi-empresa.sql por último.
--
-- Como rodar: Supabase › SQL Editor › New query › cole este arquivo inteiro › Run.
-- Desligue a tradução automática do navegador na página do Supabase antes de colar.
-- =====================================================================================================================

create table if not exists public.programacoes_campo_copia_donos_20261209 as table public.programacoes_campo;
alter table public.programacoes_campo_copia_donos_20261209 enable row level security;

create or replace function public.vt_norm(t text) returns text
language sql immutable as $$
  select upper(trim(translate(coalesce(t, ''),
    'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ',
    'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')));
$$;

create or replace function public.vt_discs(t text) returns text[]
language sql immutable as $$
  select coalesce(array_agg(public.vt_norm(d)) filter (where public.vt_norm(d) <> ''), '{}')
    from unnest(regexp_split_to_array(coalesce(t, ''), '[,;]')) d;
$$;

-- Dono certo de uma atividade com dono errado. Null = está certo ou não há um único técnico com a disciplina.
-- (Igual à tela: semADisciplina + tecnicoDaDisciplina em frontend/nucleo/contas-e-acessos.js.)
create or replace function public.vt_dono_certo(l jsonb) returns text
language sql stable security definer set search_path = public as $$
  select case when (select count(*) from public.perfis t where t.papel = 'tecnico' and coalesce(t.ativo, true)
                     and public.vt_norm(l->>'disciplina') = any(public.vt_discs(t.disciplina))) = 1
              then (select t.id::text from public.perfis t where t.papel = 'tecnico' and coalesce(t.ativo, true)
                     and public.vt_norm(l->>'disciplina') = any(public.vt_discs(t.disciplina))) end
   where l->>'t' = 'a' and public.vt_norm(l->>'disciplina') <> ''
     and exists (select 1 from public.perfis p where p.id::text = l->>'criado_por'
                  and p.papel not in ('admin', 'gerente')
                  and not (p.papel = 'tecnico' and cardinality(public.vt_discs(p.disciplina)) = 0)
                  and not public.vt_norm(l->>'disciplina') = any(public.vt_discs(p.disciplina)));
$$;

-- Lista o que vai mudar (aparece no resultado junto com a conferência abaixo).
drop table if exists vt_mudou;
create temp table vt_mudou as
select pc.semana, l->>'cod' cod, l->>'disciplina' disciplina, left(l->>'atividade', 60) atividade,
       coalesce(dono.nome, dono.email) dono_antes, coalesce(certo.nome, certo.email) dono_agora
  from public.programacoes_campo pc
  cross join lateral jsonb_array_elements(pc.dados->'linhas') l
  left join public.perfis dono on dono.id::text = l->>'criado_por'
  join public.perfis certo on certo.id::text = public.vt_dono_certo(l);

update public.programacoes_campo pc
   set dados = jsonb_set(jsonb_set(pc.dados, '{revisao}', to_jsonb('donos-' || md5(random()::text))), '{linhas}', (
         select jsonb_agg(case when public.vt_dono_certo(x.l) is not null
                               then x.l || jsonb_build_object('criado_por', public.vt_dono_certo(x.l)) else x.l end
                          order by x.n)
           from jsonb_array_elements(pc.dados->'linhas') with ordinality x(l, n)))
   -- revisao nova: as telas abertas juntam de novo com o servidor e pegam o dono corrigido.
 where exists (select 1 from jsonb_array_elements(pc.dados->'linhas') l where public.vt_dono_certo(l) is not null);

-- Resultado: cada atividade que mudou de dono (semana, código, disciplina, de quem era, de quem ficou).
select * from vt_mudou order by semana desc, disciplina, cod;
