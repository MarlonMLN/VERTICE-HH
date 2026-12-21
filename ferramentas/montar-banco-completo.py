#!/usr/bin/env python3
"""
Monta backend/ambientes/banco-completo.sql: todos os arquivos de backend/supabase/ num só, na ordem certa.
Serve para criar o banco de um AMBIENTE NOVO (Desenvolvimento) de uma vez: Supabase > SQL Editor > colar > Run.
Pode rodar de novo sem perder dados (cada arquivo já é "seguro para rodar mais de uma vez").

Uso: python3 ferramentas/montar-banco-completo.py
Ao criar um .sql novo em backend/supabase/, acrescente o nome em ORDEM (o script avisa se faltar algum).
"""
import pathlib, sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
PASTA = RAIZ / "backend" / "supabase"
SAIDA = RAIZ / "backend" / "ambientes" / "banco-completo.sql"

# Ordem testada num Postgres com as funções do Supabase simuladas (auth, storage), duas vezes seguidas.
# permissoes.sql roda duas vezes: depois do base-por-disciplina (exigência dele) e no fim, para cobrir as tabelas novas.
# multi-empresa.sql (SaaS: empresa e obra em todas as tabelas) é SEMPRE o último das tabelas de dados (só o saas-gestao.sql, que não cria tabela de obra, vem depois): ele pega todas as tabelas que existirem.
# multi-empresa-passo2.sql fica de fora: só roda à mão, com o APK novo nos tablets (docs/SAAS-MULTIEMPRESA.md).
ORDEM = """schema conta-cliente cadastros-por-conta versoes-programacao versoes-por-dia fotos-e-alertas documentos-notas
relatorios projeto-marcas cronograma 6wla pull-planning informacoes-obra mapa-efetivo sala-guerra takeoff medicao suprimentos
sesmt qualidade qualidade-biblioteca conta-medicao compromissos fluxograma comentarios-permissoes base-por-disciplina
permissoes produtividade hh isolar-contas permissoes apresentador fluxo-compras de-acordo-fiscal memoria cabos tipos-do-admin config-obra programacao-materiais oin ativos tablet-so-inclui comentar-so-pelo-tipo multi-empresa desempenho-indices saas-gestao""".split()

# Fora da ORDEM: scripts avulsos de correção de dados e o passo 2 do SaaS (rodam à mão).
FORA = {"multi-empresa-passo2", "multi-empresa-passo2-desfazer", "corrigir-donos", "corrigir-donos-aplicar", "corrigir-donos-disciplina", "limpar-alterado-por"}
faltando = sorted({p.stem for p in PASTA.glob("*.sql")} - set(ORDEM) - FORA)
if faltando:
    sys.exit("Falta pôr na ORDEM: " + ", ".join(faltando))

partes = ["-- VÉRTICE: banco completo para um ambiente novo (gerado por ferramentas/montar-banco-completo.py; não editar à mão).\n"
          "-- NUNCA rodar no banco da Produção sem necessidade: lá cada arquivo já foi rodado.\n"]
for nome in ORDEM:
    partes.append(f"\n-- {'=' * 100}\n-- {nome}.sql\n-- {'=' * 100}\n")
    partes.append((PASTA / f"{nome}.sql").read_text(encoding="utf-8"))
SAIDA.parent.mkdir(parents=True, exist_ok=True)
SAIDA.write_text("".join(partes), encoding="utf-8")
print(f"{SAIDA.relative_to(RAIZ)}: {len(ORDEM)} partes")
