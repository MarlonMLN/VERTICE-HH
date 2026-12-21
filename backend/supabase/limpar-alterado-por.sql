-- =====================================================================================================================
-- Limpar o "Alterado por" de um técnico gravado em atividade de OUTRA conta (pedido do MARLON, 03/12/2026).
-- Ex.: "Renildo Ramos Ferreira, 30/11 14:55" em atividades da Elétrica do Ray e do TR-126 da Carla: a tela do Renildo
-- regravou a semana inteira e assinou linhas que não eram dele.
--
-- Só tira o nome/data do "Alterado por" dessas linhas. NÃO mexe em atividade, quantidade, avanço, ordem nem dono.
-- Antes guarda uma cópia de todas as semanas em programacoes_campo_copia_alterado_20261203.
-- Rode DEPOIS de isolar-contas.sql (usa vt_norm). Desligue a tradução automática do navegador antes de colar. Pode rodar mais de uma vez.
-- =====================================================================================================================

create table if not exists public.programacoes_campo_copia_alterado_20261203 as table public.programacoes_campo;
alter table public.programacoes_campo_copia_alterado_20261203 enable row level security;

-- Assinatura errada: quem alterou é técnico, não é o dono da linha e (linha sem dono) a disciplina não é dele.
create or replace function public.vt_discs(t text) returns text[]
language sql immutable as $$
  select coalesce(array_agg(public.vt_norm(d)) filter (where public.vt_norm(d) <> ''), '{}')
    from unnest(regexp_split_to_array(coalesce(t, ''), '[,;]')) d;
$$;

create or replace function public.vt_por_errado(l jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select l->>'t' = 'a' and coalesce(l->>'por_id', '') <> '' and l->>'por_id' <> coalesce(l->>'criado_por', '')
     and exists (select 1 from public.perfis p where p.id::text = l->>'por_id' and p.papel = 'tecnico'
                  and (coalesce(l->>'criado_por', '') <> ''
                       or not public.vt_norm(l->>'disciplina') = any(public.vt_discs(p.disciplina))));
$$;

update public.programacoes_campo pc
   set dados = jsonb_set(jsonb_set(pc.dados, '{revisao}', to_jsonb('alterado-' || md5(random()::text))), '{linhas}', (
         select jsonb_agg(case when public.vt_por_errado(x.l) then x.l - 'por' - 'por_id' - 'por_em' else x.l end order by x.n)
           from jsonb_array_elements(pc.dados->'linhas') with ordinality x(l, n)))
 where exists (select 1 from jsonb_array_elements(pc.dados->'linhas') l where public.vt_por_errado(l))
returning pc.semana as semana_limpa;
