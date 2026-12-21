#!/usr/bin/env bash
# Testa o multi-empresa.sql (passo 1) e o multi-empresa-passo2.sql num PostgreSQL local, com o Supabase simulado.
# Uso: testes/banco/testar-multi-empresa.sh "psql -h /tmp/pg -p 5433 -U postgres"
# 1) Banco "como a Produção de hoje" (banco-completo.sql da main antes do SaaS) com dados de exemplo;
# 2) roda o passo 1 duas vezes e confere que nenhuma linha mudou;
# 3) cria a empresa B e a Obra 2 e confere o isolamento (dados, contas, permissões, arquivos);
# 4) roda o passo 2 duas vezes e confere que as duas obras gravam o mesmo id;
# 5) banco novo do zero com o banco-completo.sql atual, duas vezes.
set -euo pipefail
export PGOPTIONS="-c client_min_messages=warning"
PSQL=${1:-"psql -h /tmp/pg -p 5433 -U postgres"}
RAIZ=$(cd "$(dirname "$0")/../.." && pwd)
DB=vt_teste_me
q() { $PSQL -v ON_ERROR_STOP=1 -q -X -d $DB "$@"; }

$PSQL -q -X -c "drop database if exists $DB" -c "create database $DB" >/dev/null
q -f "$RAIZ/testes/banco/supabase-simulado.sql" >/dev/null
# Banco antigo: o banco-completo.sql antes do SaaS (git) ou o atual sem as partes do SaaS.
if git -C "$RAIZ" cat-file -e dd47784:backend/ambientes/banco-completo.sql 2>/dev/null; then
  git -C "$RAIZ" show dd47784:backend/ambientes/banco-completo.sql > /tmp/vt_banco_antigo.sql
else
  sed '/^-- multi-empresa.sql$/,$d' "$RAIZ/backend/ambientes/banco-completo.sql" > /tmp/vt_banco_antigo.sql
fi
q -f /tmp/vt_banco_antigo.sql >/dev/null 2>&1
echo "ok  banco antigo montado"

# ---------------------------------------------------------------- dados de exemplo (como na Produção)
q >/dev/null <<'SQL'
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'marlon@obra.com', '{"nome":"MARLON"}'),
  ('22222222-2222-2222-2222-222222222222', 'tec@obra.com', '{"nome":"Técnico"}'),
  ('33333333-3333-3333-3333-333333333333', 'tablet@obra.com', '{"nome":"Apropriador"}');
update public.perfis set papel = 'tecnico', disciplina = 'ELÉTRICA' where id = '22222222-2222-2222-2222-222222222222';
insert into public.programacoes_campo (id, inicio, semana, atividades, dados, usuario_id) values
  ('2026-11-30', '2026-11-30', 'Sem 49', 1, '{"linhas":[{"t":"a","id":"a1","disciplina":"ELÉTRICA","descricao":"Cabo"}]}', '11111111-1111-1111-1111-111111111111');
update public.programacoes_campo set dados = '{"linhas":[{"t":"a","id":"a1","disciplina":"ELÉTRICA","descricao":"Cabo 2"}]}' where id = '2026-11-30';
insert into public.wla_itens (id, tipo, dados) values ('config', 'config', '{"x":1}'), ('w1', 'acao', '{"y":2}');
insert into public.permissoes (id, niveis) values ('papel:tecnico', '{"wla":1}');
insert into public.sup_numeracao (chave, ultimo) values ('SC-2026', 7);
insert into public.comentarios (atividade_id, autor_id, texto) values ('a1', '11111111-1111-1111-1111-111111111111', 'oi');
insert into public.convites (email, papel) values ('novo@obra.com', 'tecnico');
insert into storage.buckets (id, name) values ('projetos', 'projetos') on conflict do nothing;
insert into storage.objects (bucket_id, name, owner, owner_id) values
  ('projetos', 'tablet/abc.pdf', '33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333'),
  ('projetos', 'antigo.pdf', null, null);
SQL

# Retrato de todas as tabelas (sem as colunas novas), para comparar antes e depois.
retrato() {
  q -At <<'SQL'
select string_agg(t || '=' || n || ':' || h, E'\n' order by t) from (
  select c.relname t,
         (xpath('/row/n/text()', query_to_xml(format('select count(*) n from public.%I', c.relname), false, true, '')))[1]::text n,
         (xpath('/row/h/text()', query_to_xml(format(
           'select md5(coalesce(string_agg((to_jsonb(x) - ''obra_id'' - ''empresa_id'' - ''obra_padrao'')::text, '','' order by (to_jsonb(x) - ''obra_id'' - ''empresa_id'' - ''obra_padrao'')::text), '''')) h from public.%I x', c.relname), false, true, '')))[1]::text h
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and c.relname not in ('empresas', 'obras', 'empresa_das_contas')) s;
SQL
}
retrato > /tmp/vt_antes.txt
q -f "$RAIZ/backend/supabase/multi-empresa.sql" >/dev/null
q -f "$RAIZ/backend/supabase/multi-empresa.sql" >/dev/null
retrato > /tmp/vt_depois.txt
diff /tmp/vt_antes.txt /tmp/vt_depois.txt && echo "ok  passo 1 (2x): nenhuma linha mudou ($(wc -l < /tmp/vt_antes.txt) tabelas)"
q -f "$RAIZ/backend/supabase/saas-gestao.sql" >/dev/null
q -f "$RAIZ/backend/supabase/saas-gestao.sql" >/dev/null
q -f "$RAIZ/backend/supabase/multi-empresa.sql" >/dev/null
retrato | grep -v -E '^(super_admins|modulos|assinaturas|licencas|empresa_modulos|auditoria)=' > /tmp/vt_depois.txt
diff /tmp/vt_antes.txt /tmp/vt_depois.txt && echo "ok  saas-gestao.sql (2x) + passo 1 de novo: nenhuma linha mudou"
igual() { [ "$1" = "$2" ] && echo "ok  $3" || { echo "ERRO $3: esperado '$2', veio '$1'"; exit 1; }; }
igual "$(q -At -c "select plano || '/' || public.empresa_acesso(empresa_id) || '/' || (select count(*) from public.empresa_modulos where liberado) from public.assinaturas")" "Interno/total/14" "empresa que já existe: plano Interno, acesso total, 14 módulos"

# Como uma conta: papel authenticated, id no token e, se quiser, a obra no cabeçalho x-obra.
como() { # como <uid> <obra|-> <sql>
  local h='{}'; [ "$2" != "-" ] && h="{\"x-obra\":\"$2\"}"
  q -At -c "begin; set local role authenticated; do \$x\$ begin perform set_config('request.jwt.claims', '{\"sub\":\"$1\"}', true); perform set_config('request.headers', '$h', true); end \$x\$;
$3
commit;"
}
M=11111111-1111-1111-1111-111111111111; T=22222222-2222-2222-2222-222222222222; A=33333333-3333-3333-3333-333333333333
O1=00000000-0000-4000-8000-000000000002
igual() { [ "$1" = "$2" ] && echo "ok  $3" || { echo "ERRO $3: esperado '$2', veio '$1'"; exit 1; }; }

igual "$(q -At -c "select count(*) from public.programacoes_campo where obra_id = '$O1'")" 1 "semana antiga na Obra principal"
igual "$(como $T - "select count(*) from public.programacoes_campo;")" 1 "técnico continua vendo a semana"
igual "$(como $T - "select count(*) from public.wla_itens;")" 2 "técnico vê o 6WLA"
igual "$(como $M - "select string_agg(nome, ',') from public.minhas_obras();")" "Obra principal" "seletor: Obra principal"
igual "$(como $M - "select count(*) from storage.objects;")" 2 "arquivos da empresa principal (inclusive sem dono)"
# Gravação do tablet antigo (upsert pelo id, sem obra): a linha nova cai na obra padrão.
como $A - "insert into public.atividades_campo (id, usuario_id) values ('t1', '$A') on conflict (id) do update set descricao = 'x';" >/dev/null
igual "$(q -At -c "select obra_id from public.atividades_campo where id = 't1'")" "$O1" "tablet antigo grava na Obra principal"

# ---------------------------------------------------------------- empresa B e Obra 2
B=$(q -At -c "select public.nova_empresa('Construtora B', 'Obra B', 'adm@b.com', 'Adm B')")
q -c "insert into auth.users (id, email) values ('44444444-4444-4444-4444-444444444444', 'adm@b.com'), ('55555555-5555-5555-5555-555555555555', 'curioso@x.com')" >/dev/null
BADM=44444444-4444-4444-4444-444444444444; SEM=55555555-5555-5555-5555-555555555555
igual "$(q -At -c "select papel || '/' || (empresa_id = '$B') from public.perfis where id = '$BADM'")" "admin/true" "convite da nova_empresa cria o admin da empresa B"
igual "$(q -At -c "select coalesce(empresa_id::text, 'sem') from public.perfis where id = '$SEM'")" "sem" "cadastro sem convite (2 empresas) fica sem empresa"
igual "$(como $SEM - "select count(*) from public.programacoes_campo;")" 0 "conta sem empresa não vê nada"
igual "$(como $BADM - "select count(*) from public.programacoes_campo;")" 0 "empresa B não vê a programação da A"
igual "$(como $BADM - "select count(*) from public.perfis;")" 1 "empresa B só vê a própria conta"
igual "$(como $BADM - "select count(*) from public.permissoes;")" 0 "empresa B não vê as permissões da A"
igual "$(como $BADM - "select count(*) from public.convites;")" 0 "empresa B não vê os convites da A"
igual "$(como $BADM - "select count(*) from storage.objects;")" 0 "empresa B não vê os arquivos da A"
como $BADM - "insert into public.wla_itens (id, tipo, dados) values ('wb', 'acao', '{}');
insert into storage.objects (bucket_id, name, owner, owner_id) values ('projetos', 'b/plano.pdf', '$BADM', '$BADM');" >/dev/null
igual "$(como $M - "select count(*) from public.wla_itens where id = 'wb';")" 0 "empresa A não vê o 6WLA da B"
igual "$(como $M - "select count(*) from storage.objects where name = 'b/plano.pdf';")" 0 "empresa A não vê o arquivo da B"
igual "$(como $BADM - "select count(*) from public.wla_itens;")" 1 "empresa B vê o próprio 6WLA"
if como $BADM - "update public.perfis set nome = 'hack' where id = '$M';" >/dev/null 2>&1 && [ "$(q -At -c "select nome from public.perfis where id = '$M'")" = "hack" ]; then echo "ERRO B alterou conta da A"; exit 1; fi
if como $BADM - "select public.editar_conta('$M', 'hack', null, null, null, null);" >/dev/null 2>&1; then echo "ERRO editar_conta de outra empresa"; exit 1; fi
igual "$(q -At -c "select nome from public.perfis where id = '$M'")" "MARLON" "B não edita conta da A (nem por editar_conta)"
if como $BADM - "select public.excluir_conta('$M');" >/dev/null 2>&1; then echo "ERRO excluir_conta de outra empresa"; exit 1; fi
echo "ok  B não exclui conta da A"
if como $BADM - "select public.nova_empresa('x','y','z@z');" >/dev/null 2>&1; then echo "ERRO nova_empresa liberada"; exit 1; fi
echo "ok  nova_empresa só pelo SQL Editor"

O2=$(como $M - "select public.salvar_obra(null, 'Obra 2');")
igual "$(como $M $O2 "select count(*) from public.programacoes_campo;")" 0 "Obra 2 aberta: não mostra a Obra principal"
igual "$(como $M - "select count(*) from public.programacoes_campo;")" 1 "sem cabeçalho: obra padrão (principal)"
como $M $O2 "insert into public.wla_itens (id, tipo, dados) values ('c-o2', 'acao', '{}');" >/dev/null
igual "$(q -At -c "select count(*) from public.wla_itens where id = 'c-o2' and obra_id = '$O2'")" 1 "gravação com a Obra 2 aberta vai para a Obra 2"
igual "$(como $BADM $O2 "select count(*) from public.wla_itens;")" 1 "cabeçalho com obra de outra empresa é ignorado"
igual "$(como $M $O2 "select string_agg(nome || ':' || atual, ',' order by nome) from public.minhas_obras();")" "Obra 2:true,Obra principal:false" "minhas_obras marca a obra aberta"
# Antes do passo 2: o id "config" da Obra 2 bate com o da principal (limite conhecido do passo 1).
if como $M $O2 "insert into public.wla_itens (id, tipo, dados) values ('config', 'config', '{}');" >/dev/null 2>&1; then echo "ERRO passo 1 não deveria aceitar id repetido"; exit 1; fi
echo "ok  passo 1: id repetido entre obras ainda recusado (precisa do passo 2)"

# ---------------------------------------------------------------- passo 2
retrato > /tmp/vt_antes2.txt
q -f "$RAIZ/backend/supabase/multi-empresa-passo2.sql" >/dev/null 2>&1
q -f "$RAIZ/backend/supabase/multi-empresa-passo2.sql" >/dev/null 2>&1
retrato > /tmp/vt_depois2.txt
diff /tmp/vt_antes2.txt /tmp/vt_depois2.txt && echo "ok  passo 2 (2x): nenhuma linha mudou"
igual "$(q -At -c "select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.programacoes_partes'::regclass and contype = 'f' and confrelid = 'public.programacoes_campo'::regclass")" \
  "FOREIGN KEY (obra_id, semana_id) REFERENCES programacoes_campo(obra_id, id) ON DELETE CASCADE" "ligação das partes refeita com a obra"
como $M $O2 "insert into public.wla_itens (id, tipo, dados) values ('config', 'config', '{\"o\":2}');
insert into public.programacoes_campo (id, inicio, dados, usuario_id) values ('2026-11-30', '2026-11-30', '{\"linhas\":[{\"t\":\"a\",\"id\":\"z\"}]}', '$M');
update public.programacoes_campo set dados = '{\"linhas\":[{\"t\":\"a\",\"id\":\"z2\"}]}' where id = '2026-11-30';" >/dev/null
igual "$(q -At -c "select count(*) from public.wla_itens where id = 'config'")" 2 "passo 2: 'config' nas duas obras"
igual "$(como $M - "select dados->'linhas'->0->>'descricao' from public.programacoes_campo where id = '2026-11-30';")" "Cabo 2" "semana da principal intacta"
igual "$(q -At -c "select string_agg(obra_id::text || ':' || (linhas->0->>'id'), ',' order by obra_id) from public.programacoes_partes where semana_id = '2026-11-30'")" "$O1:a1,$O2:z2" "partes por técnico separadas por obra"
igual "$(q -At -c "select count(*) from public.programacoes_versoes where semana_id = '2026-11-30' and obra_id = '$O2'")" 1 "versão salva na obra certa"
# Upsert sem on_conflict (como o tablet e o web novos): usa a chave (obra, id).
como $M $O2 "insert into public.wla_itens (id, tipo, dados) values ('config', 'config', '{\"o\":3}') on conflict (obra_id, id) do update set dados = excluded.dados;" >/dev/null
igual "$(como $M - "select dados->>'x' from public.wla_itens where id = 'config';")" 1 "upsert da Obra 2 não toca a principal"
igual "$(como $M $O2 "select public.sup_proximo_numero('SC-2026');")" 1 "numeração de Suprimentos própria da Obra 2"
igual "$(como $M - "select public.sup_proximo_numero('SC-2026');")" 8 "numeração da principal continua (7 → 8)"
como $BADM - "insert into public.permissoes (id, niveis) values ('papel:tecnico', '{\"wla\":4}');" >/dev/null
igual "$(como $T - "select public.nivel_ferr('wla');")" 1 "permissões do tipo técnico da A não mudam com as da B"

q -f "$RAIZ/backend/supabase/multi-empresa.sql" >/dev/null
q -f "$RAIZ/backend/supabase/permissoes.sql" >/dev/null
igual "$(como $T - "select public.nivel_ferr('wla');")" 1 "permissoes.sql rodado de novo continua por empresa"
echo "ok  passo 1 de novo depois do passo 2"

# ---------------------------------------------------------------- Gestão SaaS
falha() { if como "$@" >/dev/null 2>&1; then echo "ERRO deveria ser recusado: $3"; exit 1; fi; }
falha $M - "select public.saas_painel();"
echo "ok  sem estar em super_admins, nem o admin da empresa abre a Gestão SaaS"
q -c "insert into public.super_admins (email) values ('marlon@obra.com')" >/dev/null
igual "$(como $M - "select (public.saas_painel()->>'empresas');")" 2 "super admin vê o painel (2 empresas)"
falha $BADM - "select public.saas_painel();"
falha $BADM - "select public.saas_salvar_licenca('$B', '{\"limite_usuarios\":99}');"
falha $BADM - "insert into public.empresa_modulos (empresa_id, modulo) values ('$B', 'wla');"
como $BADM - "update public.empresas set status = 'ativa', vencimento = null where id = '$B';" >/dev/null 2>&1 || true
igual "$(q -At -c "select status from public.empresas where id = '$B'")" teste "admin da B não muda a situação da própria empresa"
echo "ok  admin da empresa B não mexe em licença, módulos nem situação"
igual "$(como $M - "select count(*) from public.wla_itens where empresa_id = '$B';")" 0 "super admin NÃO lê os dados das obras da B"
igual "$(como $BADM - "select count(*) from public.empresas;")" 1 "B só vê o cadastro da própria empresa"
# Módulo bloqueado
como $M - "select public.saas_salvar_licenca('$B', '{\"modulos\":[\"programacao\",\"pull\"]}');" >/dev/null
igual "$(como $BADM - "select public.nivel_ferr('wla') || '/' || public.nivel_ferr('programacao');")" "0/4" "módulo fora do plano: nível 0 até para o admin"
falha $BADM - "insert into public.wla_itens (id, tipo, dados) values ('wb2', 'acao', '{}');"
echo "ok  módulo bloqueado não grava"
igual "$(como $M - "select public.nivel_ferr('wla');")" 4 "módulos da B não mexem nos da A"
# Limite de usuários (conta ativa + convites pendentes)
como $M - "select public.saas_salvar_licenca('$B', '{\"limite_usuarios\":1}');" >/dev/null
falha $BADM - "insert into public.convites (email, papel) values ('x@b.com', 'tecnico');"
echo "ok  limite de usuários do plano barra convite novo"
# Suspensa: nada abre
como $M - "select public.saas_mudar_status('$B', 'suspensa', 'teste');" >/dev/null
igual "$(como $BADM - "select count(*) from public.programacoes_campo;")" 0 "empresa suspensa não lê nada"
falha $BADM - "insert into public.pull_itens (id, dados) values ('p1', '{}');"
echo "ok  empresa suspensa não grava"
# Vencida dentro da carência: só leitura
como $M - "select public.saas_mudar_status('$B', 'ativa'); select public.saas_salvar_licenca('$B', '{\"vencimento\":\"2020-01-01\",\"carencia_dias\":100000,\"modulos\":[\"wla\"]}');" >/dev/null
igual "$(como $BADM - "select count(*) from public.wla_itens;")" 1 "vencida na carência: lê"
falha $BADM - "insert into public.wla_itens (id, tipo, dados) values ('wb3', 'acao', '{}');"
echo "ok  vencida na carência: não grava"
como $M - "select public.saas_salvar_licenca('$B', '{\"vencimento\":\"\",\"limite_usuarios\":\"\"}');" >/dev/null
como $BADM - "insert into public.wla_itens (id, tipo, dados) values ('wb3', 'acao', '{}');" >/dev/null
echo "ok  licença renovada: volta a gravar"
falha $M - "select public.saas_mudar_status('00000000-0000-4000-8000-000000000001', 'suspensa');"
echo "ok  empresa principal não pode ser suspensa"
# Auditoria e histórico
igual "$(q -At -c "select count(*) > 3 from public.licencas where empresa_id = '$B'")" t "histórico de licenças guardado"
igual "$(como $BADM - "select count(*) > 0 from public.auditoria;") / $(como $BADM - "select count(*) from public.auditoria where empresa_id is distinct from '$B';")" "t / 0" "admin da B lê só a auditoria da B"
# Convite de admin pela Gestão SaaS
como $M - "select public.saas_convidar_admin('$B', 'Novo.Adm@B.com', 'Novo');" >/dev/null
igual "$(q -At -c "select papel || '/' || (empresa_id = '$B') from public.convites where email = 'novo.adm@b.com'")" "admin/true" "convite de admin da B"
falha $M - "select public.saas_convidar_admin('$B', 'tec@obra.com');"
echo "ok  e-mail que já tem conta não vira admin de outra empresa"
# Empresa nova pelo painel
C=$(como $M - "select public.saas_salvar_empresa(null, '{\"nome\":\"Construtora C\",\"obra\":\"Obra C\"}');")
igual "$(como $M - "select (public.saas_empresa('$C')->>'status') || '/' || (public.saas_empresa('$C')->>'obras');")" "teste/1" "empresa nova nasce em teste com 1 obra"

# Matriz A×B: em TODAS as tabelas de dados, a B não lê, não altera e não apaga nada da A.
TABS=$(q -At -c "select string_agg(t, ' ') from public.tabelas_por_obra() t")
como $BADM - "do \$m\$ declare t text; n bigint; begin
  foreach t in array string_to_array('$TABS', ' ') loop
    execute format('select count(*) from public.%I where empresa_id <> %L', t, '$B') into n;
    if n > 0 then raise exception 'B leu % linhas da A em %', n, t; end if;
    execute format('update public.%I set empresa_id = empresa_id where empresa_id <> %L', t, '$B'); get diagnostics n = row_count;
    if n > 0 then raise exception 'B alterou % linhas da A em %', n, t; end if;
    execute format('delete from public.%I where empresa_id <> %L', t, '$B'); get diagnostics n = row_count;
    if n > 0 then raise exception 'B apagou % linhas da A em %', n, t; end if;
  end loop; end \$m\$;" >/dev/null
echo "ok  matriz A×B: $(echo $TABS | wc -w) tabelas, B não lê, não altera e não apaga nada da A"

# ---------------------------------------------------------------- banco novo do zero
$PSQL -q -X -c "drop database if exists ${DB}_novo" -c "create database ${DB}_novo" >/dev/null
$PSQL -v ON_ERROR_STOP=1 -q -X -d ${DB}_novo -f "$RAIZ/testes/banco/supabase-simulado.sql" >/dev/null
for i in 1 2; do $PSQL -v ON_ERROR_STOP=1 -q -X -d ${DB}_novo -f "$RAIZ/backend/ambientes/banco-completo.sql" >/dev/null 2>&1; done
$PSQL -v ON_ERROR_STOP=1 -q -X -d ${DB}_novo -f "$RAIZ/backend/supabase/multi-empresa-passo2.sql" >/dev/null 2>&1
$PSQL -v ON_ERROR_STOP=1 -q -X -d ${DB}_novo -c "insert into auth.users (id, email) values ('$M', 'primeiro@x.com')" >/dev/null
igual "$($PSQL -At -X -d ${DB}_novo -c "select papel || '/' || (empresa_id is not null) from public.perfis")" "admin/true" "banco novo (2x + passo 2): primeira conta vira admin da Empresa principal"
echo "TUDO OK"
