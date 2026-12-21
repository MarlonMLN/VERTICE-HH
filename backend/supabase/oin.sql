-- VÉRTICE · Suprimentos › Compras OIN (pedido do MARLON, 09/12/2026)
-- Área só para cadastrar e acompanhar os itens comprados via OIN (compras de itens FORA DA PQ).
-- Cada OIN é um registro tipo "oin" na tabela sup_itens (itens, andamento da compra e entregas dentro de "dados").
-- As regras de acesso da sup_itens já valem: o técnico vê e muda só as OINs dele; o administrador vê e muda todas;
-- a equipe de suprimentos só lê. O Nº automático (OIN-2026-001) usa a função sup_proximo_numero (suprimentos.sql).
--
-- Rodar no SQL Editor do Supabase e, depois, rodar de novo o multi-empresa.sql (sempre o último).

alter table public.sup_itens drop constraint if exists sup_itens_tipo_check;
alter table public.sup_itens add constraint sup_itens_tipo_check
  check (tipo in ('pq', 'pqh', 'mapa', 'sc', 'rc', 'cfg', 'nfp', 'nfa', 'oin'));

notify pgrst, 'reload schema';
