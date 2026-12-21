-- VÉRTICE HH: ferramenta HH (21/12/2026).
-- Tabela hh_itens: um registro por coisa do HH, com os campos em "dados" (JSON):
--   "cfg"            parâmetros (jornada por dia, valor do HH, funções extras do take off)
--   "p:<id>"         pessoa (plano de mobilização: matrícula, nome, função, MOD/MOI, líder, local, turno, status, datas)
--   "f:<função>"     função (previsto, MOD/MOI, outros nomes, R$/hora)
--   "a:<id>"         atividade do take off (EDT, datas, HH por função, avanço ou controle ligado)
--   "s:<segunda>"    semana da programação (equipes, membros, horas programadas e realizadas por dia)
--   "c:<id>"         controle genérico (campos, quantidade, peso, agrupamentos)
--   "ci:<id>"        item de um controle (valores dos campos e execuções com data)
-- Lê: qualquer conta ativa com acesso ao HH. Grava: conta ativa (não cliente) com acesso total ao HH (permissoes.sql).
-- Apaga: conta ativa com acesso total (o sistema confere o nível antes).
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez). Depois rode de novo o permissoes.sql (nível padrão do HH)
-- e o multi-empresa.sql (empresa e obra em todas as tabelas).
create table if not exists public.hh_itens (
  id text primary key,
  tipo text not null check (tipo in ('cfg', 'pessoa', 'funcao', 'ativ', 'semana', 'ctrl', 'citem')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists hh_itens_tipo on public.hh_itens (tipo);
create index if not exists hh_itens_controle on public.hh_itens ((dados ->> 'c')) where tipo = 'citem';
alter table public.hh_itens enable row level security;

drop policy if exists ler on public.hh_itens;
create policy ler on public.hh_itens for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.hh_itens;
create policy inserir on public.hh_itens for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.hh_itens;
create policy alterar on public.hh_itens for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.hh_itens;
create policy apagar on public.hh_itens for delete to authenticated using (public.conta_ativa());
grant select, insert, update, delete on public.hh_itens to authenticated;

notify pgrst, 'reload schema';
