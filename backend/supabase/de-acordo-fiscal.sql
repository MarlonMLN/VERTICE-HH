-- VÉRTICE: de acordo do fiscal pelo link do e-mail (pedido do MARLON, 09/12/2026).
--
-- O e-mail que o técnico manda ao fiscal pedindo o de acordo da SC leva um botão "Dar o de acordo no VÉRTICE".
-- O botão abre a página de-acordo.html do site (sem login): o fiscal vê a SC e clica em "De acordo" ou "Não de acordo",
-- com o nome dele e uma observação. A resposta cai na SC e o VÉRTICE avisa o técnico.
--
-- A página só enxerga a SC pelo código secreto (token) que vai no link; não lê nenhuma outra tabela nem outra SC.
-- Cada SC tem o seu código, trocado a cada novo pedido de de acordo.
--
-- Rode no SQL Editor do Supabase depois do fluxo-compras.sql (pode rodar mais de uma vez). Depois rode de novo o multi-empresa.sql.

-- 1) A página lê a SC pelo código do link (só o que o fiscal precisa ver).
create or replace function public.sc_deacordo_ver(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d jsonb;
begin
  if p_token is null or length(p_token) < 24 then return null; end if;
  select s.dados into d from public.sup_itens s
   where s.tipo = 'sc' and s.dados->'deacordo'->>'token' = p_token limit 1;
  if d is null then return null; end if;
  return jsonb_build_object('num', d->>'num', 'descricao', d->>'descricao', 'solicitante', d->>'solicitante', 'data', d->>'data',
    'discCod', d->>'discCod', 'abas', coalesce(d->'abas', '[]'::jsonb), 'status', d->>'status',
    'pedido_em', d->'deacordo'->>'pedido_em', 'resposta', d->'deacordo'->'resposta');
end $$;

-- 2) A página grava a resposta do fiscal (uma vez por pedido).
create or replace function public.sc_deacordo_responder(p_token text, p_ok boolean, p_nome text, p_obs text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.sup_itens; resp jsonb; st text; agora text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
  if p_token is null or length(p_token) < 24 then raise exception 'Link inválido.'; end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'Informe o seu nome.'; end if;
  select * into r from public.sup_itens s where s.tipo = 'sc' and s.dados->'deacordo'->>'token' = p_token limit 1 for update;
  if r.id is null then raise exception 'Este link não vale mais: peça um novo e-mail ao técnico.'; end if;
  if r.dados->'deacordo'->'resposta' is not null and r.dados->'deacordo'->'resposta' <> 'null'::jsonb then return r.dados->'deacordo'->'resposta'; end if;
  if coalesce(r.dados->>'envio_em', '') <> '' then raise exception 'Esta SC já foi enviada ao suprimentos.'; end if;
  st := case when p_ok then 'DE ACORDO DO FISCAL' else 'SEM DE ACORDO DO FISCAL' end;
  resp := jsonb_build_object('ok', p_ok, 'nome', left(trim(p_nome), 120), 'obs', left(coalesce(trim(p_obs), ''), 2000), 'em', agora, 'via', 'link');
  update public.sup_itens set
    dados = jsonb_set(jsonb_set(jsonb_set(dados, '{deacordo,resposta}', resp), '{status}', to_jsonb(st)), '{hist}',
      coalesce(dados->'hist', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('em', agora, 'status', st, 'por', left(trim(p_nome), 120),
        'txt', case when p_ok then 'Fiscal deu o de acordo pelo link do e-mail' else 'Fiscal NÃO deu o de acordo pelo link do e-mail' end
          || case when coalesce(trim(p_obs), '') <> '' then ': ' || left(trim(p_obs), 300) else '' end))),
    atualizado_em = now()
  where id = r.id;
  return resp;
end $$;

revoke all on function public.sc_deacordo_ver(text), public.sc_deacordo_responder(text, boolean, text, text) from public;
grant execute on function public.sc_deacordo_ver(text), public.sc_deacordo_responder(text, boolean, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
