# Arquitetura técnica

## Decisões

| Tema | Escolha | Motivo |
|---|---|---|
| Plataforma | Android nativo, Kotlin, minSdk 26 (Android 8), alvo API 34 | Desempenho em tablet, acesso direto a caneta, câmera e arquivos |
| Interface | Jetpack Compose + Material 3 | Layout responsivo para telas grandes, componentes de toque grandes |
| Banco local | Room (SQLite) em modo WAL | Offline, transacional, resistente a fechamento inesperado |
| PDF | `PdfRenderer` nativo do Android | Sem dependência ou licença externa; renderização por região para zoom nítido |
| Anotações | Vetores em tabela própria, coordenadas normalizadas (0–1) | Original intacto; independente de resolução; exportável |
| Exportação anotada | `PdfDocument` nativo: página rasterizada (até 4096 px) + traços vetoriais | Cópia nova, original preservado |
| Arquivos | Cópia interna em `files/documentos/<uuid>.pdf` | Vínculos por ID sobrevivem a renomear pastas ou arquivos |
| IDs | UUID em texto | Criação offline em vários tablets e sincronização futura sem colisão |
| Injeção de dependências | Manual (`AppContainer`) | Simples, sem bibliotecas extras |

Bibliotecas: apenas AndroidX (Apache 2.0) e Kotlin (Apache 2.0). Nenhuma biblioteca de PDF com
licença AGPL/comercial.

## Camadas

```
UI (Compose)            ui/<módulo>/…Screen.kt  — telas, sem regra de negócio
  │ observa StateFlow
ViewModel               ui/<módulo>/…ViewModel.kt — filtros, estado de tela, validação
  │
Repositórios / regras   data/repo — importação de PDF, histórico de alterações, edição em lote
Cálculos                domain/Capacidade.kt — HH necessária, HH prevista, utilização (testado)
  │
Room DAOs               data/db/Daos.kt — consultas reativas (Flow)
Arquivos                data/files — PDFs, fotos, backup .zip
```

Todas as telas leem do mesmo banco por `Flow`: uma atividade criada na programação aparece na hora
no dashboard e estará disponível nos relatórios.

## Fluxo: tocar no código do projeto → abrir o PDF

1. A linha da programação mostra `projetoCodigo` (JOIN com `projetos`).
2. Ao tocar, `DocumentoDao.revisaoPrincipalDoProjeto` escolhe o documento marcado como principal
   (ou o primeiro), na revisão vigente.
3. O leitor abre em `revisoes.ultimaPagina`, que é atualizada a cada troca de página.

## Caderno digital

- Dois dedos sempre fazem zoom e movimento; um dedo/caneta usa a ferramenta ativa.
- Quando a caneta é detectada, o modo "só caneta" liga sozinho (rejeição de palma).
- Com zoom acima de 1,4×, a área visível é re-renderizada na resolução da tela (nitidez em A1/A0).
- Cada traço é gravado assim que termina (`INSERT`), por revisão e página. Não há botão "salvar".
- A espessura escolhida vale em pixels da tela no momento do desenho e acompanha o zoom depois.

## Integridade e segurança

- PDFs originais abertos somente para leitura; exportações são cópias com nome
  `<codigo>_rev<rev>_anotado_<data>.pdf` e rodapé de identificação.
- Projeto com código único; supervisor, encarregado e índice com nome/código único; mesmo PDF
  (SHA-256) não é importado duas vezes no mesmo projeto; apontamento de produção único por
  atividade e dia.
- Histórico de alterações de status, datas, responsáveis, avanço, quantidade e índice.
- Backup .zip completo; a restauração valida o arquivo antes de substituir os dados.

## Relatórios fotográficos

- Fotos copiadas para o armazenamento interno (`files/fotos`), com rotação EXIF aplicada e lado maior
  limitado a 2048 px (JPEG 88), para o PDF não ficar pesado.
- O editor salva sozinho 600 ms depois da última alteração e ao sair da tela.
- O PDF é desenhado com `PdfDocument` em A4, sem biblioteca externa; o arquivo vai para o cache e é
  compartilhado por `FileProvider`.

## Dashboard

- Os cálculos ficam em `domain/Painel.kt` (testado) e rodam fora da thread de tela.
- Gráficos desenhados em `Canvas` do Compose (`ui/dashboard/Graficos.kt`), sem biblioteca de
  gráficos, para funcionar offline e não aumentar o APK.

## Evolução prevista

- **Sincronização**: todas as tabelas têm `updatedAt` e IDs UUID; um servidor futuro pode receber
  alterações por `updatedAt > última sincronização`.
- **Controle de acesso**: campo `usuario` já existe no histórico; perfis (planejador, supervisor,
  encarregado) entram com a sincronização.
- **Alimentar controles pelo app**: a tabela `registros_producao` (quantidade executada, HH
  consumidas, efetivo real por dia) é a base para o campo informar o avanço direto no tablet.
- **Pesquisa de texto no PDF**: o `PdfRenderer` só extrai texto a partir do Android 15; para
  versões anteriores, avaliar a biblioteca PdfBox-Android (Apache 2.0).
