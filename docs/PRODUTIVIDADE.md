# Produtividade — Índices, capacidade, atraso e curvas

Pedido do MARLON (02/12/2026). Este documento descreve onde ficam os dados, de onde vêm os números e como cada um é calculado,
para que qualquer resultado da tela possa ser conferido à mão.

## 1. Onde fica cada coisa

| Parte | Onde aparece | Arquivo |
|---|---|---|
| Biblioteca de índices | Ferramenta **Índices de Produtividade** e Configurações › **Índices**: um botão por disciplina (Elétrica, Estruturas Metálicas, Caldeiraria, Equipamentos, Tubulação), cada uma com a sua tabela | `frontend/ferramentas/produtividade/indices-produtividade.js` |
| Colunas ÍNDICE, PONDERAÇÃO DO ÍNDICE e HH PROG. | Programação › Semanal (podem ser ocultadas em Exibir) | `semanal-tela.js` chama `pdCelulaIndice`, `pdCelulaPond`, `pdCelulaHH` |
| Produtividade da Programação | Programação › **Produtividade** (abas Painel gerencial, Capacidade, Atraso e necessidade, Justificativas, Curvas de efetivo, Curvas de quantidade, Configuração e fórmulas) | `produtividade-telas.js` |
| Leitura das planilhas de curva | Curvas de efetivo / Curvas de quantidade › Importar planilha… | `produtividade-curvas.js` |
| Cálculos | — | `produtividade-base.js` |
| Banco | tabela `prod_itens` | `backend/supabase/produtividade.sql` |

**Planilha da equipe (02/12/2026):** Excel › Baixar modelo em branco gera, para a disciplina do botão, a planilha com título
"ÍNDICES DE PRODUTIVIDADE — <DISCIPLINA>" e as colunas Item, Grupo, Descrição do Material, Unid., Índice (Hh/unid.) e Atividade.
A importação põe tudo na disciplina do botão (ponderação 100%, HH por unidade), cada linha vira um índice, e o que já existe
(mesmo código, ou mesma descrição e unidade) é atualizado em vez de repetir. A exportação usa o mesmo layout, com Código,
Ponderação, Unidade do índice, Observações e Status no fim, e pode ser importada de volta. A planilha com coluna DISCIPLINA e a
planilha da programação continuam em Excel › Outra planilha.

O índice antigo do tablet (por conta) não aparece mais em Configurações › Índices; os dados dele continuam no banco. Se uma atividade não tem índice da biblioteca,
o sistema usa o índice e a ponderação que ela já tinha na Tabela (origem "Tabela").

## 2. Banco de dados

Uma tabela só, `prod_itens (id, tipo, disciplina, dados jsonb, autor, atualizado_em)`. A programação **não é duplicada**:
o vínculo aponta para a atividade pelo id dela.

| tipo | id | conteúdo de `dados` | quem grava |
|---|---|---|---|
| `indice` | `i:<uuid>` | disc, cod, tipoAtv, desc, und, valor, forma (HH_POR_UNIDADE ou UNIDADE_POR_HH), pond, obs, status | admin e técnico da disciplina (Permissões › Índices ≥ editar) |
| `vinculo` | `v:<id da atividade>` | atv, atividade, idx (cópia do índice no momento da escolha, com o id original), pond, por, em | quem edita a Programação |
| `curva` | `c:<uuid>` | tipoCurva (efetivo/quantidade), nome, arquivo, criado_em, por, alertas, series, edicoes | admin |
| `just` | `j:<uuid>` | disc, sem, motivo, natureza, atividade, resp, hh, obs, status | quem lança avanço, só na própria disciplina |
| `cfg` | `cfg` | hhSemana, lim {baixo, alto}, futuro, horizonte, curva ativa de cada tipo | admin |

Toda alteração ou exclusão guarda a versão anterior em `historico_registros` (gatilho `prod_guardar_historico`).
Por isso dá para ver o histórico de cada índice (botão 🕘) e as versões de curva ficam todas guardadas.

**Rodar uma vez no Supabase:** `backend/supabase/produtividade.sql` (depois de `permissoes.sql`), com a tradução automática do navegador desligada.

## 3. Fórmulas

**H** = HH por profissional na semana = Configuração (padrão: jornada do tablet × 5 dias = 8,8 × 5 = 44 h, igual ao histograma "HH da semana = MOD × 44").

1. **HH da atividade** = quantidade programada da semana × índice × ponderação, quando o índice é HH por unidade.
   Quando é unidade por HH: quantidade ÷ índice × ponderação. Ponderação vazia = 100%.
   É a mesma conta da planilha trisemanal: `L = SE(K="";X*J;X*J*K)`.
   - Unidade da atividade diferente da unidade do índice: **não calcula** (⚠ na célula). Unidades equivalentes: t = ton, m = metro, un = und = pç, m², m³, pol.
   - Atividade em %: não calcula. O % não tem quantidade física.
   - HH real = quantidade REAL × índice × ponderação.
2. **Efetivo disponível** = REAL da curva de efetivo. Sem dado na curva, só na semana atual e nas futuras, conta os colaboradores diretos ativos do cadastro do Efetivo da disciplina. A origem aparece na tela.
3. **HH disponíveis** = efetivo disponível × H. **HH previstas** = efetivo previsto × H.
4. **Efetivo necessário** = HH programadas ÷ H.
5. **Capacidade produtiva** = HH disponíveis − HH impactadas das justificativas **abertas** da semana.
6. **Utilização** = HH programadas ÷ HH disponíveis.
   - Abaixo da capacidade: < 85%. Dentro: 85–105%. Acima: > 105%. Os limites mudam em Configuração.
   - Efetivo insuficiente: disponível < 95% do previsto.
   - Efetivo ocioso: utilização abaixo da faixa.
   - Incompatível: efetivo necessário maior que o disponível e maior que o previsto.
7. **Previsto acumulado** (até a semana anterior à analisada) = acumulado antes de 2026 (colunas de anos da planilha) + soma do previsto semanal.
8. **Realizado acumulado** = acumulado anterior + real semanal da curva. Depois da última semana com real na planilha, soma o REAL da Programação das atividades da categoria. A categoria é reconhecida pela disciplina, pelas palavras do TIPO e pela unidade compatível; a tela marca "+prog.".
9. **Atraso acumulado** = previsto acumulado − realizado acumulado. **Saldo** = total previsto − realizado acumulado. **% avanço** = realizado acumulado ÷ total previsto.
10. **Necessário para recuperar em N semanas** = previsto da semana + atraso × (previsto da semana ÷ soma do previsto das N semanas).
    Reparte o atraso na proporção da curva, não em partes iguais.
11. **Recomendado (cabe na capacidade)**, semana a semana no horizonte:
    - capacidade da semana = efetivo × H − HH das restrições abertas;
    - primeiro garante o previsto da curva (em HH, pelo índice de referência da categoria);
    - a sobra vai para recuperar o atraso, repartida pelo atraso em HH de cada categoria.
    - Efetivo futuro: o disponível atual mantido, ou o previsto da curva (Configuração).
12. **Déficit e efetivo adicional**: déficit = HH que faltam para manter a curva e zerar o atraso no horizonte.
    Adicional = déficit ÷ (H × semanas do horizonte), arredondado para cima. "Recupera em" = primeira semana em que o atraso zera.
13. **Índice de referência da categoria** de quantidade: o escolhido em Curvas de quantidade › Unidade, palavras e índice; se não houver, o único índice ativo da biblioteca da mesma disciplina, com as palavras do TIPO e a mesma unidade.
    Sem índice, a capacidade em quantidade daquela categoria não é calculada e a tela diz isso.

PPC continua igual (exclui HH, andaime e FORA DA PROGRAMAÇÃO). Esta análise não altera o PPC nem o IPC.

## 4. Leitura das planilhas

### Histograma (aba HIST_MO)
- Linha de datas (domingos) + linha de números de semana; colunas de média mensal (sem número de semana) são ignoradas.
  Semana = segunda-feira seguinte ao domingo.
- Grupos de MOD por disciplina: PREVISTO LB.2, PREV. REPLAN 26 (**usado como previsto**), REAL (**usado como disponível**), TENDÊNCIA.
- Mapa de disciplinas: CIVIL; ESTRUTURAS PRÉ-MONTAGEM + MONTAGEM → ESTRUTURA METÁLICA; EQUIPAMENTOS; CALDEIRARIA; ELÉTRICA; TUBULAÇÃO.
  PINTURA, ANDAIMES e PRÉ-COM entram só no total MECÂNICA, que fica marcado como agregado e não soma de novo no consolidado.
- REAL depois da última semana lançada fica em branco, e não zero.

### Curva de quantidade (Curva_Plan)
- Abas "Curva de quantidade Mecânica/Elétrica" e "Curva de Tubulação"; semanas "S 01-26"; colunas de ano = acumulado anterior; colunas de total mensal ignoradas.
- Categorias:
  - Mecânica: Equipamentos, Caldeiraria, Estrutura (t).
  - Elétrica: Eletrodutos, Leitos, Cabos (m).
  - Tubulação: Fabricação, Montagem.
  - O Consolidado não entra.

### Pontos que a importação sinaliza para validação (nada é inventado)
- Caldeiraria: REAL zerado a partir da S34 e Estrutura pré-montagem a partir da S42, com previsto > 0. Os zeros ficaram em branco e a tela pede confirmação.
- Leitos e Cabos (2027): o "Prev Acum" da planilha não bate com a soma semanal. A planilha parece somar a coluna mensal. O sistema usa a soma semanal e avisa.
- Equipamentos: real acumulado na S44 sem valor semanal.
- Curva de Tubulação sem unidade na planilha. O sistema deixa em branco e pede para informar na prévia ou depois.
- Unidade da Mecânica (t) deduzida das abas de Extratificação. Pode ser confirmada na prévia.
- Índices de atividades em % da planilha de programação vêm desmarcados na prévia, porque o % não tem quantidade física.

## 5. Permissões
- **Índices de Produtividade**: nova ferramenta em Configurações › Permissões (padrão: admin e técnico editam, o técnico só a própria disciplina; os demais só veem).
- **Vínculo índice/ponderação**: quem edita a Programação, só nas linhas da própria disciplina.
- **Justificativas**: quem lança avanço, só na própria disciplina. O banco confere a disciplina (`prod_pode_disc`).
- **Curvas e configuração**: só admin.
- Cliente e contas só de leitura veem, sem editar.

## Índice sugerido pela atividade (14/12/2026)

`frontend/ferramentas/produtividade/indices-sugestao.js`. O sistema lê o texto da atividade e sugere índice e ponderação
da biblioteca, sem IA (regras no cabeçalho do arquivo): atividade igual já confirmada → mesma escolha; senão disciplina,
unidade igual, mesmo serviço (lançamento/interligação/montagem/teste/desmontagem), palavras do material, formação do
cabo (1 x 3 x 1,5 = 1x3x#1,5mm²) e medidas (Ø 1", 400mm). A sugestão aparece em itálico roxo com a etiqueta
"sugerido" e NÃO entra nas HH/painéis até ser confirmada (na célula ou em lote pelo chip "✨ N índices sugeridos").
Atividade com índice escolhido à mão nunca recebe sugestão. "Não sugerir" grava um vínculo sem índice (Tirar o índice desfaz).
