-- Versões salvas da programação: além das 80 mais novas, guarda a primeira de cada dia (90 dias).
-- Rode no SQL Editor do Supabase (23/11/2026). Pode rodar mais de uma vez.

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
