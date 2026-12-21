-- VÉRTICE: ferramenta Mapa de Suprimentos, 19/11/2026.
-- Uma tabela para tudo do Mapa de Suprimentos: tipo "pq" (planilha de quantidades importada), "pqh" (histórico das
-- revisões da PQ), "mapa" (disciplina, LMs e observação de cada item), "sc" (solicitação de compra), "rc" (recebimento
-- com nota fiscal e romaneio), "cfg" (configuração), "nfp" (pasta de notas fiscais) e "nfa" (arquivo de nota fiscal).
-- Cada técnico lê e grava só os registros dele (ver o fim do arquivo); administrador e cliente leem tudo; o cliente só visualiza.
-- Rode no SQL Editor do Supabase (pode rodar mais de uma vez).

create table if not exists public.sup_itens (
  id text primary key,
  tipo text not null check (tipo in ('pq', 'pqh', 'mapa', 'sc', 'rc', 'cfg')),
  dados jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create index if not exists sup_itens_tipo on public.sup_itens (tipo);
alter table public.sup_itens enable row level security;

drop policy if exists ler on public.sup_itens;
create policy ler on public.sup_itens for select to authenticated using (public.conta_leitura());
drop policy if exists inserir on public.sup_itens;
create policy inserir on public.sup_itens for insert to authenticated with check (public.conta_ativa());
drop policy if exists alterar on public.sup_itens;
create policy alterar on public.sup_itens for update to authenticated using (public.conta_ativa()) with check (public.conta_ativa());
drop policy if exists apagar on public.sup_itens;
create policy apagar on public.sup_itens for delete to authenticated using (public.conta_ativa());
grant select, insert, update, delete on public.sup_itens to authenticated;

notify pgrst, 'reload schema';

-- Numeração automática da Solicitação de Compras (19/11/2026): SC-PAR-CAR-EL-2026-001.
-- Cada prefixo (SC-empresa-obra-disciplina-ano) tem o seu último número; a função entrega o próximo dentro de uma
-- transação, então duas contas criando SC ao mesmo tempo nunca recebem o mesmo número.
create table if not exists public.sup_numeracao (
  chave text primary key,
  ultimo integer not null default 0
);
alter table public.sup_numeracao enable row level security;
drop policy if exists ler on public.sup_numeracao;
create policy ler on public.sup_numeracao for select to authenticated using (public.conta_leitura());

create or replace function public.sup_proximo_numero(p_chave text, p_minimo integer default 0)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.conta_ativa() then raise exception 'Conta sem acesso.'; end if;
  insert into public.sup_numeracao as s (chave, ultimo) values (p_chave, greatest(coalesce(p_minimo, 0), 0) + 1)
  on conflict (chave) do update set ultimo = greatest(s.ultimo, coalesce(p_minimo, 0)) + 1
  returning ultimo into n;
  return n;
end $$;
grant execute on function public.sup_proximo_numero(text, integer) to authenticated;

notify pgrst, 'reload schema';

-- Notas fiscais (19/11/2026): pastas ("nfp") e arquivos ("nfa") no sup_itens; o arquivo (PDF, XML ou imagem) fica no
-- bucket privado "suprimentos", na pasta nf/. Clicar no número da NF no Mapa ou em Recebimentos abre o arquivo.
alter table public.sup_itens drop constraint if exists sup_itens_tipo_check;
alter table public.sup_itens add constraint sup_itens_tipo_check check (tipo in ('pq', 'pqh', 'mapa', 'sc', 'rc', 'cfg', 'nfp', 'nfa', 'oin')); -- 'oin': Compras OIN (oin.sql)

insert into storage.buckets (id, name, public) values ('suprimentos', 'suprimentos', false)
  on conflict (id) do nothing;
drop policy if exists suprimentos_ler on storage.objects;
create policy suprimentos_ler on storage.objects for select to authenticated
  using (bucket_id = 'suprimentos' and public.conta_leitura());
drop policy if exists suprimentos_inserir on storage.objects;
create policy suprimentos_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'suprimentos' and public.conta_ativa());
drop policy if exists suprimentos_alterar on storage.objects;
create policy suprimentos_alterar on storage.objects for update to authenticated
  using (bucket_id = 'suprimentos' and public.conta_ativa());
drop policy if exists suprimentos_apagar on storage.objects;
create policy suprimentos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'suprimentos' and public.conta_ativa());

notify pgrst, 'reload schema';

-- Cada técnico monta o seu mapa (19/11/2026): itens do mapa, SCs, recebimentos e notas fiscais têm dono
-- (dados.dono; registro antigo sem dono = quem gravou, coluna autor). O técnico só lê e grava os dele; o administrador e o
-- cliente leem tudo; só o administrador grava no de outro e na PQ. A configuração ("cfg") qualquer conta ativa grava
-- (é onde fica o nome de cada um na SC).
create or replace function public.ve_tudo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel in ('admin', 'cliente', 'medicao') and ativo);
$$;
create or replace function public.sup_dono(d jsonb, a uuid) returns text
language sql immutable as $$ select coalesce(nullif(d->>'dono', ''), a::text) $$;

drop policy if exists ler on public.sup_itens;
create policy ler on public.sup_itens for select to authenticated using (
  public.conta_leitura() and (tipo in ('pq', 'pqh', 'cfg') or public.ve_tudo() or public.sup_dono(dados, autor) = auth.uid()::text));
drop policy if exists inserir on public.sup_itens;
create policy inserir on public.sup_itens for insert to authenticated with check (
  public.conta_ativa() and (public.eh_admin() or tipo = 'cfg' or (tipo not in ('pq', 'pqh') and public.sup_dono(dados, autor) = auth.uid()::text)));
drop policy if exists alterar on public.sup_itens;
create policy alterar on public.sup_itens for update to authenticated
  using (public.conta_ativa() and (public.eh_admin() or tipo = 'cfg' or public.sup_dono(dados, autor) = auth.uid()::text))
  with check (public.conta_ativa() and (public.eh_admin() or tipo = 'cfg' or (tipo not in ('pq', 'pqh') and public.sup_dono(dados, autor) = auth.uid()::text)));
drop policy if exists apagar on public.sup_itens;
create policy apagar on public.sup_itens for delete to authenticated using (
  public.conta_ativa() and (public.eh_admin() or (tipo not in ('pq', 'pqh', 'cfg') and public.sup_dono(dados, autor) = auth.uid()::text)));

-- Arquivo de nota fiscal: só quem enviou (ou o administrador) troca ou apaga.
drop policy if exists suprimentos_alterar on storage.objects;
create policy suprimentos_alterar on storage.objects for update to authenticated
  using (bucket_id = 'suprimentos' and public.conta_ativa() and (public.eh_admin() or owner = auth.uid()));
drop policy if exists suprimentos_apagar on storage.objects;
create policy suprimentos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'suprimentos' and public.conta_ativa() and (public.eh_admin() or owner = auth.uid()));

notify pgrst, 'reload schema';
