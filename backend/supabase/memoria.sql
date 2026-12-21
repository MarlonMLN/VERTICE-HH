-- VÉRTICE: Memória da Obra (pedido do MARLON, 02/12/2026).
-- Caderno de conhecimento da obra no estilo do Obsidian: notas em Markdown ligadas entre si com [[nome da nota]],
-- #etiquetas, pastas, anexos (fotos e arquivos), histórico de versões e grafo.
-- Uma tabela só, memoria_itens, com o campo "tipo":
--   'nota'   uma nota (id "n:<uuid>"): título, pasta, texto, particular, fixada, versões anteriores... em "dados"
--   'pasta'  pasta criada vazia (id "p:<uuid>"): caminho em "dados"
-- Anexos ficam no bucket privado "memoria" (pasta anexos/); a nota guarda só o caminho.
--
-- Quem vê: quem tem nível 1 ou mais em "Memória da Obra" (Configurações › Permissões). Nota "Particular" só quem criou vê.
-- Quem cria e edita: nível 4 (acesso total). Notas compartilhadas qualquer conta com nível 4 edita (é um caderno da equipe);
-- a particular só quem criou. Quem exclui: quem criou ou o administrador.
-- Padrão: técnico, apropriador e produção = acesso total; qualidade e técnico de medição = ver e baixar; cliente = sem acesso.
--
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez), DEPOIS do permissoes.sql.
-- IMPORTANTE: desligue a tradução automática do navegador antes de copiar e colar este arquivo.

create or replace function public.conta_leitura() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

-- Padrão de cada tipo de conta, agora com a Memória da Obra (igual ao permissoes.sql e a PERM_PADRAO no sistema).
create or replace function public.nivel_padrao(p text, f text) returns int
language sql immutable as $$
  select case
    when p in ('admin', 'gerente') then 4
    when p = 'tecnico' then case when f in ('cronograma', 'pull', 'mapaefetivo', 'suprimentos', 'takeoff', 'relatorios') then 0 else 4 end
    when p = 'apropriador' then case f when 'programacao' then 3
      when 'suprimentos' then 4 when 'takeoff' then 4 when 'relatorios' then 4 when 'salaguerra' then 4
      when 'compromissos' then 4 when 'fluxo' then 4 when 'pull' then 4 when 'memoria' then 4 else 0 end
    when p = 'cliente' then case when f in ('programacao', 'wla', 'pull', 'milestones', 'salaguerra') then 2 else 0 end
    when p = 'medicao' then case when f = 'medicao' then 4 when f in ('programacao', 'wla', 'pull', 'milestones', 'salaguerra', 'memoria') then 2 else 0 end
    when p = 'producao' then case when f = 'programacao' then 3 when f = 'cronograma' then 2
      when f in ('wla', 'pull', 'milestones', 'salaguerra', 'mapaefetivo', 'compromissos', 'fluxo', 'memoria') then 4 else 0 end
    when p = 'qualidade' then case when f in ('programacao', 'wla', 'pull', 'milestones', 'cronograma', 'salaguerra', 'mapaefetivo', 'compromissos', 'fluxo', 'memoria') then 2 else 0 end
    when p in ('sup_supervisor', 'sup_comprador') then case when f = 'suprimentos' then 4 else 0 end
    else 0 end;
$$;

create table if not exists public.memoria_itens (
  id text primary key,
  tipo text not null default 'nota' check (tipo in ('nota', 'pasta')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists memoria_itens_tipo on public.memoria_itens (tipo);
alter table public.memoria_itens enable row level security;

drop policy if exists ler on public.memoria_itens;
create policy ler on public.memoria_itens for select to authenticated
  using (public.conta_leitura() and public.nivel_ferr('memoria') >= 1
    and (coalesce(dados->>'privado', 'false') <> 'true' or autor = auth.uid()));
drop policy if exists inserir on public.memoria_itens;
create policy inserir on public.memoria_itens for insert to authenticated
  with check (public.nivel_ferr('memoria') >= 4 and (autor is null or autor = auth.uid()));
drop policy if exists alterar on public.memoria_itens;
create policy alterar on public.memoria_itens for update to authenticated
  using (public.nivel_ferr('memoria') >= 4 and (coalesce(dados->>'privado', 'false') <> 'true' or autor = auth.uid()))
  with check (public.nivel_ferr('memoria') >= 4);
drop policy if exists apagar on public.memoria_itens;
create policy apagar on public.memoria_itens for delete to authenticated
  using (public.nivel_ferr('memoria') >= 4 and (public.eh_administrador() or autor = auth.uid() or autor is null));
grant select, insert, update, delete on public.memoria_itens to authenticated;

-- Anexos das notas: bucket privado "memoria" (até 50 MB por arquivo).
insert into storage.buckets (id, name, public, file_size_limit) values ('memoria', 'memoria', false, 52428800)
  on conflict (id) do update set file_size_limit = excluded.file_size_limit;
drop policy if exists memoria_ler on storage.objects;
create policy memoria_ler on storage.objects for select to authenticated
  using (bucket_id = 'memoria' and public.nivel_ferr('memoria') >= 1);
drop policy if exists memoria_inserir on storage.objects;
create policy memoria_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'memoria' and public.nivel_ferr('memoria') >= 4);
drop policy if exists memoria_alterar on storage.objects;
create policy memoria_alterar on storage.objects for update to authenticated
  using (bucket_id = 'memoria' and public.nivel_ferr('memoria') >= 4 and (public.eh_administrador() or owner = auth.uid()));
drop policy if exists memoria_apagar on storage.objects;
create policy memoria_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'memoria' and public.nivel_ferr('memoria') >= 4 and (public.eh_administrador() or owner = auth.uid()));

notify pgrst, 'reload schema';
