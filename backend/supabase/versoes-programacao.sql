-- VÉRTICE: versões salvas da programação semanal (para recuperar depois de importar por cima, apagar sem querer etc.).
-- O banco guarda sozinho a semana como estava antes de uma gravação, no máximo uma vez a cada 10 minutos,
-- e a página web guarda uma versão antes de cada importação. Ficam as 80 mais novas de cada semana.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

create table if not exists public.programacoes_versoes (
  id uuid primary key default gen_random_uuid(),
  semana_id text not null,
  dados jsonb not null,
  motivo text,
  versao_de timestamptz,
  usuario_id uuid references public.perfis(id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists programacoes_versoes_semana on public.programacoes_versoes (semana_id, criado_em desc);
alter table public.programacoes_versoes enable row level security;

-- Leitura: quem lê a programação (qualquer conta ativa; conta_leitura existe a partir do conta-cliente.sql).
drop policy if exists ler on public.programacoes_versoes;
do $$ begin
  if exists (select 1 from pg_proc where proname = 'conta_leitura') then
    execute 'create policy ler on public.programacoes_versoes for select to authenticated using (public.conta_leitura())';
  else
    execute 'create policy ler on public.programacoes_versoes for select to authenticated using (public.conta_ativa())';
  end if;
end $$;
-- Inclusão: contas que gravam a programação (o cliente não).
drop policy if exists inserir on public.programacoes_versoes;
create policy inserir on public.programacoes_versoes for insert to authenticated
  with check (usuario_id = auth.uid() and public.conta_ativa());
drop policy if exists apagar on public.programacoes_versoes;
create policy apagar on public.programacoes_versoes for delete to authenticated using (public.eh_admin());
grant select, insert, delete on public.programacoes_versoes to authenticated;

-- Guarda a versão anterior a cada gravação (no máximo uma a cada 10 minutos por semana) e mantém só as 80 mais novas.
create or replace function public.guardar_versao_programacao() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.dados is distinct from new.dados and jsonb_array_length(coalesce(old.dados->'linhas', '[]'::jsonb)) > 0
     and not exists (select 1 from public.programacoes_versoes v where v.semana_id = old.id and v.criado_em > now() - interval '10 minutes') then
    insert into public.programacoes_versoes (semana_id, dados, motivo, versao_de, usuario_id)
      values (old.id, old.dados, 'automática', old.atualizado_em, old.usuario_id);
  end if;
  -- Mantém as 80 mais novas e, além delas, a primeira versão de cada dia dos últimos 90 dias (para voltar a "ontem"
  -- mesmo depois de um dia inteiro de edições; MARLON, 23/11/2026).
  delete from public.programacoes_versoes where semana_id = old.id
    and id not in (select id from public.programacoes_versoes where semana_id = old.id order by criado_em desc limit 80)
    and id not in (select distinct on (criado_em::date) id from public.programacoes_versoes
                   where semana_id = old.id and criado_em > now() - interval '90 days' order by criado_em::date, criado_em);
  return new;
end $$;
drop trigger if exists guardar_versao on public.programacoes_campo;
create trigger guardar_versao before update on public.programacoes_campo
  for each row execute function public.guardar_versao_programacao();

notify pgrst, 'reload schema';
