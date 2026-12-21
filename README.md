# VÉRTICE HH — controle de HH e mão de obra da obra

Sistema web separado do VÉRTICE (copiado dele em 21/12/2026, a pedido do MARLON). Mesmo tema, layout e ícones; a cor
padrão é um pouco mais clara (`#192575` no lugar de `#0B1033`).

Ferramenta principal **HH**: Painel HH, Mão de obra (pessoas, quadro por função, equipes por líder), Histograma por função,
Take Off de HH por atividade (com valores em R$), Programação HH semanal e Controles genéricos (reforços ou qualquer outra
lista de itens). Detalhes em [docs/VERTICE-HH.md](docs/VERTICE-HH.md).

As demais ferramentas do VÉRTICE vieram junto na cópia e continuam funcionando.

## Estrutura

- `frontend/`: sistema web (site estático, sem build), publicado na Netlify a partir desta pasta.
- `backend/supabase/`: banco de dados (SQL). A tabela do HH é `hh_itens` (`hh.sql`).
- `testes/web/`: testes automáticos (`teste-hh.js`, `teste-fumaca.js`…).
- `ferramentas/`: utilitários (arquivo único, banco completo).
- `docs/`: documentação ([ESTRUTURA.md](docs/ESTRUTURA.md)).

## Como ligar o banco (Supabase próprio, uma vez só)

1. Supabase › New project (região São Paulo). O plano grátis permite 2 projetos por conta.
2. SQL Editor › New query › colar `backend/ambientes/banco-completo.sql` inteiro › Run. Cria todas as tabelas, inclusive a
   `hh_itens` do HH. Pode rodar de novo sem perder dados.
3. Project Settings › API Keys: copiar a **URL** e a chave **publishable** (nunca a secret) para `AMBIENTES.producao` em
   `frontend/nucleo/tema-e-base.js`. Enquanto estiver vazio, a tela de entrada avisa e só o modo `?demo` funciona.
4. Authentication › URL Configuration › Site URL: o endereço do site do VÉRTICE HH na Netlify.
5. No site, criar a primeira conta: ela vira administradora.

## Como publicar

Netlify › Add new site › Import from GitHub › este repositório. O `netlify.toml` já aponta para `frontend/` (sem build).
Cada push na `main` publica de novo.
