-- Comentários da Programação seguem SÓ o modelo do tipo de conta / setor (Configurações › Permissões).
-- Pedido do MARLON (21/12/2026): a conta da Qualidade conseguiu comentar, com o tipo Qualidade marcado SEM "Comentar".
-- Um ajuste antigo gravado na própria conta (permissoes 'conta:<id>', extras.comentar) passava por cima do tipo.
-- Rode no SQL Editor do Supabase e, depois, rode o multi-empresa.sql de novo (regra do projeto).

-- 1) Apaga o "comentar" gravado em contas (o tipo/setor passa a valer sozinho).
update public.permissoes set extras = extras - 'comentar'
 where id like 'conta:%' and extras ? 'comentar';

-- 2) Quem pode comentar: administrador; senão o setor da conta, o tipo da conta ou o padrão (técnico e cliente).
create or replace function public.pode_comentar() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case
      when not p.ativo then false
      when p.papel in ('admin', 'gerente') then true
      else coalesce((s.extras ->> 'comentar')::boolean, (t.extras ->> 'comentar')::boolean, public.extra_padrao(p.papel, 'comentar')) end
    from public.perfis p
    left join public.permissoes c on c.id = 'conta:' || p.id::text and c.empresa_id is not distinct from p.empresa_id
    left join public.permissoes s on c.setor is not null and s.id = 'papel:' || c.setor and s.empresa_id is not distinct from p.empresa_id
    left join public.permissoes t on t.id = 'papel:' || p.papel and t.empresa_id is not distinct from p.empresa_id
    where p.id = auth.uid()), false) and public.nivel_ferr('programacao') >= 1;
$$;

-- Conferir (logado como a conta): select public.pode_comentar();
-- Ver quem já comentou: select autor_nome, texto, criado_em from public.comentarios order by criado_em desc limit 20;
