# Modelo de banco de dados

Banco SQLite local (Room), 16 tabelas. Definições em
`app/src/main/java/br/com/planobra/data/model/Entities.kt`.

```mermaid
erDiagram
    pastas ||--o{ pastas : "subpastas"
    pastas ||--o{ projetos : contem
    projetos ||--o{ documentos : possui
    documentos ||--o{ revisoes : "revisões (PDF)"
    revisoes ||--o{ anotacoes : "por página"
    projetos ||--o{ atividades : "vinculadas"
    supervisores ||--o{ encarregados : supervisiona
    encarregados ||--o{ atividades : executa
    supervisores ||--o{ atividades : responde
    indices_produtividade ||--o{ atividades : "índice aplicado"
    atividades ||--o{ alocacoes_efetivo : "efetivo previsto"
    encarregados ||--o{ alocacoes_efetivo : equipe
    categorias_profissionais ||--o{ alocacoes_efetivo : funcao
    encarregados ||--o{ indisponibilidades : "folgas/paradas"
    atividades ||--o{ registros_producao : "produção real"
    atividades ||--o{ relatorios : "relatórios"
    relatorios ||--o{ fotos : "fotos com legenda"
```

## Tabelas

| Tabela | Finalidade | Campos principais |
|---|---|---|
| `pastas` | Organização em pastas e subpastas | nome, parentId |
| `projetos` | Projeto/desenho da obra | **codigo (único)**, titulo, disciplina, area, revisaoAtual, contrato, arquivado |
| `documentos` | Documento PDF de um projeto | titulo, principal |
| `revisoes` | Cada PDF importado (revisão) | revisao, arquivo interno, nomeOriginal, sha256, paginas, **ultimaPagina**, vigente |
| `anotacoes` | Traços do caderno | revisaoId, pagina, tipo, cor, espessura, pontos normalizados, texto |
| `atividades` | Programação | seq (ATV-0001), projetoId, descricao, disciplina, area, cwp, encarregadoId, supervisorId, inicio/termino planejados, quantidade, unidade, % concluído, efetivo, indiceId, observacoes, status, prioridade |
| `historico` | Alterações relevantes | entidade, entidadeId, campo, valor anterior → novo, data/hora, usuário |
| `supervisores` | Supervisores | **nome (único)**, matrícula, disciplina, ativo |
| `encarregados` | Encarregados | **nome (único)**, matrícula, disciplina, supervisorId, equipe, ativo |
| `categorias_profissionais` | Eletricista, ajudante, montador… | **nome (único)**, ativo |
| `alocacoes_efetivo` | Efetivo previsto por atividade | atividade, encarregado, categoria, quantidade, horas/dia, período, dias |
| `indisponibilidades` | Reduz HH disponíveis | encarregado, data, HH indisponíveis, motivo |
| `indices_produtividade` | Índices da empresa | **codigo (único)**, descrição, disciplina, unidade, valor, tipo (HH/un ou un/HH), fonte, validade, ativo |
| `registros_producao` | Apontamento real | atividade + data (**único**), quantidade executada, HH consumidas, efetivo real |
| `relatorios` | Relatório fotográfico | **numero (único)**, título, projeto, contrato, data, responsáveis, atividade, status |
| `fotos` | Fotos do relatório | ordem, arquivo, legenda, observação técnica, atividade, data/hora |

## Regras de exclusão

- Excluir **pasta**: subpastas removidas; projetos ficam "sem pasta".
- Excluir **projeto**: documentos, revisões e anotações removidos (e os arquivos); atividades e
  relatórios mantidos, sem projeto. A tela sugere arquivar em vez de excluir.
- Excluir **atividade**: alocações e produção removidas; relatórios mantidos, sem atividade.
- Excluir **encarregado/supervisor**: atividades mantidas, sem responsável.

## Fórmulas (domain/Capacidade.kt)

- HH prevista = Σ (profissionais × horas/dia × dias)
- HH necessária = quantidade × índice (HH por unidade) ou quantidade ÷ índice (unidade por HH)
- Utilização (%) = HH necessárias ÷ HH disponíveis × 100 — só no mesmo período
- Demanda por semana: a HH da atividade é distribuída proporcionalmente aos **dias de trabalho** do
  intervalo planejado que caem na semana (dias de trabalho definidos em Configurações).

## Capacidade do dashboard (domain/Painel.kt)

- HH disponíveis vêm das alocações de efetivo, rateadas pelos dias de trabalho do período da alocação.
- Atividade sem alocação: usa efetivo previsto × jornada padrão × dias de trabalho, e o valor aparece
  como "estimado" no dashboard.
- Indisponibilidades descontam HH do encarregado no dia em que ocorrem.
- Atividades concluídas ou canceladas não geram demanda nem capacidade; atividades sem índice não
  geram demanda (são listadas nos alertas).
- Situação: déficit acima de 100% de utilização, limite em 100%, folga abaixo; subutilizado abaixo de 70%.
- Produtividade real (HH/unidade) = HH consumidas ÷ quantidade executada nos apontamentos; o índice
  un/HH é convertido para HH/un para comparar.
- Curva S: planejado linear entre início e término de cada atividade; realizado = quantidade apontada
  acumulada ÷ quantidade prevista; ponderação pelas HH necessárias (ou peso igual se faltar índice).
