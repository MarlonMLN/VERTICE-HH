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

## Como publicar

1. Netlify: Add new site › Import from GitHub › este repositório. O `netlify.toml` já aponta para `frontend/`.
2. Supabase: URL e chave pública em `frontend/nucleo/tema-e-base.js` (`AMBIENTES.producao`). Rodar `backend/supabase/hh.sql`,
   `permissoes.sql` e `multi-empresa.sql` no SQL Editor.
