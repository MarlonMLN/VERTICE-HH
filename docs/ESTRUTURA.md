# Estrutura do repositório (VÉRTICE HH)

```
Controle_Obra/
├── app/                      App Android do tablet (Kotlin, Jetpack Compose, Room). Fica na raiz porque o Gradle
│                             (settings.gradle.kts, gradlew) e o build do APK no GitHub Actions apontam para ele.
├── frontend/                 Sistema web (o que a Netlify publica em vertice-obras.netlify.app)
│   ├── index.html            Só a estrutura da página: carrega os CSS e os scripts, NA ORDEM em que precisam rodar
│   ├── nucleo/               O que todas as ferramentas usam
│   │   ├── variante.js       Primeiro script: liga o modo Vértice HH (sempre ligado neste repositório) (data-variante="hh", COR_MARCA #192575, nome "VÉRTICE HH")
│   │   ├── estilos.css       Visual comum: cores, tema claro/escuro, menu, diálogos, tabelas e a Programação
│   │   ├── desempenho.js  Monitor de desempenho: tempo de cada consulta ao banco, processamento e tela (Ctrl+Shift+D)
│   │   ├── semanas-sob-demanda.js  Programação semanal sob demanda: baixa só o cabeçalho de cada semana; as linhas só da trisemanal (anterior,
│   │   │                     vigente, próxima) e da selecionada (histórico quando uma tela de gráficos pede); cópia no navegador por revisão
│   │   ├── tema-e-base.js, modo-demonstracao.js, login.js, contas-e-acessos.js, permissoes.js, dados-servidor.js,
│   │   │   menu-e-telas.js, menus-avisos-dialogos.js
│   │   ├── arquivos-e-historico.js  Bibliotecas sob demanda (Word, PowerPoint), visualizador de PDF/DOCX/imagem, histórico de registros
│   │   ├── paleta-cores.js/.css  Janela de cores e tons prontos que abre em todo campo de cor (input type=color)
│   │   ├── menu-colunas.js/.css  Menu de coluna estilo Microsoft Lists (A a Z, filtrar, agrupar, ocultar, totais, layouts salvos) no 6WLA, Pendências, Suprimentos, Efetivo e Take Off
│   │   ├── planilha-grade.js/.css  Grade estilo Excel reaproveitável (editar na célula, copiar/colar com o Excel, Ctrl+D, Ctrl+Z, borda tracejada no Ctrl+C); usada nas Ações Sala de Guerra (Planilha) e no Take Off › Itens
│   │   ├── barra-lateral.js/.css  Menu lateral recolhível: logo expande/recolhe, ferramentas com as telas abaixo
│   │   └── iniciar.js        Começa o sistema depois que todos os outros foram carregados
│   ├── inicio/               Tela Início (Treinamentos em vídeo, apresentação em zigue-zague, busca, balão de Importantes) + inicio.css
│   ├── ferramentas/          Uma pasta por ferramenta, com o JS e o CSS dela
│   │   ├── programacao/      Semanal, tabela, kanban, Prog. x Real, Dashboard, projetos, caderno, cadastros…
│   │   │                     fmds.js/.css: modo apresentação da reunião FMDS (botão ⛶): lâminas Segurança, Qualidade, Resumo de cada disciplina com os ofensores do dia anterior, PPC/IPC/Prog. x Real e Gráficos; cartão no Início
│   │   ├── cronograma/       Telas do Cronograma, que ficam dentro do 6WLA: Gantt estilo P6, EAP, críticas, plano de ação das atrasadas
│   │   │                     e painel (cronograma-6wla.js lê o cronograma importado no Lookahead) (+ cronograma.css)
│   │   ├── milestones/       Quadro de marcos/entregas
│   │   ├── 6wla/             Lookahead, agrupar por (estilo P6), plano de ação, painel e exportação (+ 6wla.css)
│   │   ├── mapa-efetivo/     Mobilização (planilha de mobilização .xlsm: previsto × real, fases, vagas; mobilizacao.js), mapa do dia, histograma, equipes, organograma, efetivo próprio, coluna em árvore das equipes e filtro por coordenador/engenheiro/supervisor (arvore-equipes.js), Efetivo em modo planilha estilo Excel (efetivo-planilha.js), abas Resumo, Equipes, Supervisores, Engenheiros e Pontos de atenção do efetivo (efetivo-abas.js), editar/incluir/excluir pessoas, supervisores e engenheiros no painel de baixo (efetivo-editar.js) (+ mapa-efetivo.css)
│   │   ├── suprimentos/      Ferramenta Suprimentos: Mapa de Suprimentos (abas Mapa, Compras, Recebimentos, NFs, PQ) e Solicitações de
│   │   │                     compra com o fluxo técnico → supervisão → comprador → Fluig → entregue (fluxo-compras.js) (+ suprimentos.css)
│   │   ├── sala-guerra/      Ações Sala de Guerra, visão Planilha em sala-guerra-planilha.js (+ sala-guerra.css)
│   │   ├── produtividade/    Índices de Produtividade (biblioteca) e Produtividade da Programação: capacidade, atraso e necessidade,
│   │   │                     justificativas, curvas de efetivo/quantidade e painel gerencial (ver docs/PRODUTIVIDADE.md)
│   │   ├── hh/               Vértice HH (primeira ferramenta do Início): Painel HH, Mão de obra (pessoas, quadro por função, equipes por líder),
│   │   │                     Histograma por função, Take Off de HH por atividade, Programação HH semanal e Controles genéricos
│   │   │                     (reforços ou qualquer outra lista de itens) (ver docs/VERTICE-HH.md) (+ hh.css)
│   │   ├── compromissos/     Calendário de compromissos (mês, semana, lista) com link do Teams e .ics (+ compromissos.css)
│   │   ├── memoria/          Memória da Obra (editor visual em memoria-editor.js): notas em Markdown ligadas com [[nome]], #etiquetas, pastas, anexos, versões,
│   │   │                     nota do dia (diário), importar .md do Obsidian e grafo das ligações (+ memoria.css)
│   │   ├── medicao/          Desenhos PDF com caneta, marca-texto, formas, balões e cotas (+ medicao.css)
│   │   ├── caderno-projeto/  Caderno de Projeto (telas na Programação): Lista de cabos e Lista de infra com programação em Excel e baixa
│   │   │                     (lista-cabos.js) e, no visor de marcação, "Achar tag" e "Tipo de serviço" por tag (tags-no-pdf.js; texto desenhado como linhas é lido da imagem em ocr-tags.js); abas e aba Caderno com todos os projetos (caderno-unido.js); Montagem da programação da semana, Excel no modelo e envio para a Programação (montagem-programacao.js) (+ caderno-projeto.css)
│   │   ├── takeoff/          Take Off: PQs com critério de medição, avanço, PQ × take-off, painel e conferência, Itens em modo planilha (takeoff-planilha.js), importar avanços do Mapa de Cabos (takeoff-avancos-cabos.js) (+ takeoff.css)
│   │   ├── ativos/           Ativos: acompanhamento ativo por ativo a partir do Take Off (montagem, cabos lançados e interligados, TAGs, pendências,
│   │   │                     histórico de anotações em ativos_notas) e modelos de ícones grandes dos instrumentos (ativos-icones.js) (+ ativos.css)
│   │   │                     ativos-mais.js: liberação p/ comissionamento, previsão de término, responsável/prazo, fotos, desenhos, programar, PDF
│   │   │                     ativos-acomp.js: 📊 Acompanhamento do ativo (indicadores, linha de balanço, curva S, mapa por data, EAP)
│   │   ├── qualidade/        Qualidade: Controle de SIT, Controle de RNC (fotos, anexos, histórico) e relatório fotográfico (qualidade.js),
│   │   │                     Biblioteca da Qualidade com pastas SIT, RNC e Relatórios e subpastas (biblioteca-qualidade.js) (+ qualidade.css)
│   │   ├── relatorios/       Central de Relatórios: relatorios.js (galeria, novo relatório), editor-laminas.js (editor e apresentação),
│   │   │                     exportar-relatorio.js (PDF, PPTX, DOCX), modelos-relatorio.js (modelos da empresa),
│   │   │                     dados-obra.js (lâminas com dados da Programação e da Qualidade) (+ relatorios.css)
│   │   └── pull-planning/    Pull Planning: quadro disciplina × dias, cartões ligados, restrições, marcos, painel e a ferramenta Instruções (+ pull-planning.css)
│   ├── img/                  Imagens (favicon, capas, logos, sobre-*.webp do Início)
│   └── modelos/              Planilhas modelo para baixar (importação de efetivo)
├── backend/
│   ├── supabase/             Banco de dados (Supabase/PostgreSQL): schema.sql e os scripts avulsos de cada mudança
│   └── ambientes/            banco-completo.sql: todos os .sql juntos, para criar o banco de Desenvolvimento
├── testes/
│   └── web/teste-fumaca.js   Abre o web em modo demonstração e passa por todas as abas procurando erros
│       web/teste-semanas-sob-demanda.js  Semanas passadas só baixam quando selecionadas; atualização não baixa o que não mudou
│       web/teste-takeoff-excel.js  Take Off: Excel no modelo da planilha original (ida e volta), PESO TOTAL, data do avanço, colar do Excel, item novo por tipo
│       web/teste-relatorios.js  Ponta a ponta da Qualidade e Central de Relatórios (exportação, lixeira, celular)
│       web/teste-apresentador.js  Conta apresentadora: vê todas as disciplinas e só altera a dela
│       web/teste-editor-prog.js  Técnico com "Editar a própria programação": descrição e PROG. na semana vigente
│       banco/testar-multi-empresa.sh  Testa os SQLs de empresas e obras num PostgreSQL local (Supabase simulado)
├── ferramentas/
│   └── montar-arquivo-unico.py  Gera o VERTICE-Sistema.html (arquivo único) a partir de frontend/
├── docs/                     Arquitetura, modelo de dados e marca (logo)
├── .github/workflows/        Build do APK
└── netlify.toml              Publicação do web (pasta frontend/)
```

## App no PC sem internet (10/12/2026)

- `frontend/manifest.webmanifest` + `frontend/img/app-*.png`: o site pode ser instalado no PC (Edge/Chrome › Instalar VÉRTICE).
- `frontend/sw.js`: guarda telas, bibliotecas e fontes no PC (arquivos do site sempre buscam a versão nova; sem internet, a guardada).
- `frontend/nucleo/offline.js` (carregado antes de `tema-e-base.js`): fica entre o sistema e o Supabase. Leituras ficam guardadas
  no PC (IndexedDB); gravações sem internet vão para uma fila e sobem quando a internet volta **sem sobrescrever o sistema**
  (só entra o que o sistema ainda não tem; excluído no sistema não volta; excluir sem internet não é permitido).
  Teste: `testes/web/teste-offline.js`.

## Regras

- **Web**: editar os arquivos em `frontend/`. Os scripts são comuns (sem `import`), dividem o mesmo escopo global e
  rodam na ordem em que aparecem no `index.html`. Um arquivo só pode usar, **na hora em que carrega**, o que já foi definido nos anteriores;
  dentro de funções (cliques, telas) pode usar qualquer um.
- **Ferramenta nova**: crie `frontend/ferramentas/<nome>/` com `<nome>.js` (e `<nome>.css` se tiver visual próprio),
  ponha o `<script>` antes de `nucleo/iniciar.js` e o `<link>` depois de `nucleo/estilos.css` no `index.html`, e registre
  a ferramenta em `inicio/inicio-ferramentas.js` (FERRAMENTAS, FERR_PAPEIS) e as telas em `nucleo/menu-e-telas.js`
  (ICONES, MENU, TELAS). Classes de CSS de uma ferramenta levam o prefixo dela (`mv-`, `sup-`, `sg-`…).
- **HTML das telas**: as telas são montadas pelo JS de cada ferramenta (texto HTML dentro das funções `tela…()`), então
  o HTML de cada ferramenta já fica na pasta dela. Arquivos `.html` soltos por ferramenta não são usados porque o
  arquivo único (VERTICE-Sistema.html) e a abertura com dois cliques não conseguem carregar `.html` externos.
- A pasta `ferramentas/` da raiz (scripts de apoio, como o montador do arquivo único) é outra coisa: não confundir com
  `frontend/ferramentas/`.
- **Página com abas**: use `abasPagina(opcoes, atual, acao)` (nucleo/menu-e-telas.js). É o modelo padrão desde 02/12/2026: nomes em linha, a aba atual sublinhada em azul. Já usam: Configurações, Dashboard (PPC, IPC e Prog. x Real juntos; Curvas S e Histórico juntos), Produtividade e o Mapa de Suprimentos. Uma tela que vira aba de outra entra em `SUB_ABAS` (nucleo/menu-e-telas.js) e some do menu lateral.
- **Arquivo único**: `python3 ferramentas/montar-arquivo-unico.py` gera `dist/VERTICE-Sistema.html`, o mesmo sistema
  num HTML só (abre com dois cliques). `dist/` não vai para o Git.
- **Ver × alterar linhas da Programação**: `veTudo()` diz o que a conta vê e `linhaMinha(l)` o que ela altera (a conta
  apresentadora vê tudo e altera só a disciplina dela). Tela nova que grava em linha precisa conferir `linhaMinha`.
- **Semana travada para o técnico**: use `semanaTravadaEdicao(ini)` para editar linhas (a autorização "Editar a própria
  programação" abre a semana vigente) e `semanaFechadaTec(ini)` para importar/colocar programação (só semanas futuras).
- **Banco**: toda mudança de tabela ou função vai num `.sql` em `backend/supabase/` e precisa ser rodada no
  SQL Editor do Supabase (primeiro no de Desenvolvimento, depois no da Produção). Depois, acrescente o nome em
  `ferramentas/montar-banco-completo.py` e rode o script. Ambientes: ver `docs/AMBIENTES.md`.
- **Empresas e obras (SaaS)**: toda tabela de dados tem `empresa_id` e `obra_id`, preenchidas pelo banco. Tabela nova:
  crie normalmente (com RLS ligado) e rode o `multi-empresa.sql` de novo depois do seu `.sql`; ele põe as colunas e a
  regra de isolamento sozinho. Função `security definer` que procura linha por id precisa filtrar pela obra
  (`obra_id = public.obra_atual()`), porque ela não passa pelo RLS. Ver `docs/SAAS-MULTIEMPRESA.md`.
- **Teste do web**: `node testes/web/teste-fumaca.js` (precisa do Playwright). Sem internet, passe uma pasta com as
  bibliotecas das CDNs: `node testes/web/teste-fumaca.js caminho/das/libs`. O `teste-relatorios.js` usa o mesmo formato.
