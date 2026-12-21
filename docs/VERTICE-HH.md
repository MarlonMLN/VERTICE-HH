# Vértice HH

Pedido do MARLON (21/12/2026): um Vértice voltado a HH, com controle de mão de obra, histograma por função, take off de HH
por atividade, controles e programação. Mesmo tema, layout e ícones do Vértice; só a cor padrão é mais clara.

## Sistema separado

O VÉRTICE HH é um sistema próprio (este repositório, com site Netlify e banco próprios). Foi copiado do VÉRTICE e
`frontend/nucleo/variante.js` liga o modo HH sempre (`VARIANTE_HH = true`): define `COR_MARCA` e `MARCA_SUFIXO` e põe
`data-variante="hh"` no `<html>`. A cor da marca é a variável CSS `--marca` (`nucleo/estilos.css`), `#192575`; o JS usa `COR_MARCA`.
A ferramenta HH é a primeira do Início (`ORDEM_FERR`).

## Telas (`frontend/ferramentas/hh/`)

| Tela | Arquivo | O que faz |
|---|---|---|
| Painel HH | `hh.js` | HH orçado, ganho (avanço), gasto (apropriado), IDC, efetivo em campo, curva previsto × apropriado, HH por função, efetivo previsto × real |
| Mão de obra | `hh-mao-obra.js` | Pessoas, Quadro por função (previsto, outros nomes, R$/HH) e Equipes por líder. Importa a planilha de mobilização. "Juntar funções" liga os nomes do cronograma aos do efetivo |
| Histograma | `hh-mao-obra.js` | Semana × função, previsto × real, MOD × MOI |
| Take Off | `hh-takeoff.js` | Atividades com HH por função em colunas, avanço, HH ganho e saldo. Importa o Excel exportado do MS Project |
| Programação HH | `hh-programacao.js` | Equipes da semana, horas programadas por dia e faltas/ajustes por pessoa |
| Controles | `hh-controles.js` | Controles genéricos (ver abaixo) |

## Controles genéricos

Um controle é uma lista de itens com campos que o usuário escolhe (aba Campos). Modelos: **Reforços** (desenho, elevação, engenharia,
tipo, prioridade, peso), **Genérico** e **Em branco**. Importar um Excel num controle em branco cria os campos a partir dos cabeçalhos.
Cada item guarda as execuções com data (`mont:[{d,q,por}]`); o painel mostra a curva semana a semana e tabelas por campo de agrupamento.
O avanço de uma atividade do Take Off pode vir de um controle (coluna Controle + filtro).

O executado conta no máximo o previsto de cada item; o que passa aparece em "Executado acima do previsto".

## Banco

Tabela `hh_itens (id, tipo, dados jsonb, autor, atualizado_em)`, tipos `cfg, pessoa, funcao, ativ, semana, ctrl, citem`.
Instalar: rodar `backend/supabase/hh.sql`, depois `permissoes.sql` e `multi-empresa.sql` no SQL Editor.

## Teste

`node testes/web/teste-hh.js [pasta das libs] [pasta dos prints]` abre o sistema em modo demonstração e confere as telas, contas,
importações e exportações.
