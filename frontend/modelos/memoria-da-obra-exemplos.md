---
titulo: Visão geral da obra
pasta: Obra
---
#obra #exemplo

> [!info] Nota de exemplo
> Esta nota e as outras 15 são **exemplos** para mostrar como a Memória da Obra funciona. Troque os dados pelos reais da sua obra.

## Frentes de serviço (ordem da Programação)
1. [[HH - Novo escopo]]
2. [[Estruturas metálicas]]
3. [[Caldeiraria]]
4. [[Equipamentos - Prédio e CTs]]
5. [[TR-1310KN-126 - Montagem do transportador]]
6. [[Tubulação]]
7. [[Elétrica]]
8. [[Tapamento e cobertura]]

## Onde procurar
- Quem é quem: [[Equipe da obra]]
- Como medimos o resultado da semana: [[DT-001 PPC sem HH, andaime e extra]]
- Reunião de toda semana: [[Ata - Reunião de programação semanal]]
- Antes de qualquer içamento: [[Plano de içamento com guindaste]]

## Lições aprendidas
- [[LA-001 Sensores instalados antes do alinhamento da correia]]
- [[LA-002 Chuva parou o tapamento]]
- [[LA-003 Material de tubulação chegou sem rastreabilidade]]

---
titulo: Equipe da obra
pasta: Contatos
---
#contato #equipe #exemplo

| Função | Nome | Frente |
| --- | --- | --- |
| Supervisor de montagem | Romerio Farias Xavier | Todas as frentes |
| Encarregado | José Paulo | [[Estruturas metálicas]] e [[TR-1310KN-126 - Montagem do transportador]] |
| Técnico de planejamento | Renildo | [[HH - Novo escopo]] |
| Técnico de planejamento | Ray | [[Tubulação]] e [[Caldeiraria]] |
| Técnica de planejamento | Carla | [[Elétrica]] |

> [!dica] Contatos de fornecedores
> Crie uma nota por fornecedor na pasta **Contatos** e ligue aqui com [[ ]].

Reunião fixa: [[Ata - Reunião de programação semanal]]

---
titulo: Estruturas metálicas
pasta: Disciplinas
---
#disciplina #estrutura #exemplo

**Código na Programação:** EST-
**Encarregado:** José Paulo (ver [[Equipe da obra]])

## Escopo
- Montagem de pilares, vigas e contraventamentos do prédio
- Plataformas e escadas de acesso aos [[Equipamentos - Prédio e CTs]]
- Suportes da galeria do [[TR-1310KN-126 - Montagem do transportador]]

## Pontos de atenção
- Peças pesadas só com [[Plano de içamento com guindaste]] aprovado
- Torque dos parafusos conferido antes de liberar para [[Tapamento e cobertura]]

## Pendências frequentes
- [ ] Peça com furação divergente do desenho, devolver para a fábrica
- [ ] Conferir chumbadores antes da montagem

---
titulo: Caldeiraria
pasta: Disciplinas
---
#disciplina #caldeiraria #exemplo


## Escopo
- Chutes, silos e moegas ligados ao [[TR-1310KN-126 - Montagem do transportador]]
- Revestimento antidesgaste

## Interfaces
- Depende das plataformas de [[Estruturas metálicas]]
- Bocais e flanges conversam com [[Tubulação]]

> [!aviso] Solda
> Só soldar com o procedimento de solda e o soldador qualificado registrados.

---
titulo: Equipamentos - Prédio e CTs
pasta: Disciplinas
---
#disciplina #equipamentos #exemplo

**Código na Programação:** EQP1-

## Escopo
- Equipamentos do prédio e das casas de transferência (CTs)
- Nivelamento, grauteamento e alinhamento

## Sequência que funcionou
1. Base liberada pela topografia
2. Içamento ([[Plano de içamento com guindaste]])
3. Nivelamento e graute
4. Alinhamento e liberação para [[Elétrica]]

Ligado a: [[Estruturas metálicas]], [[Caldeiraria]]

---
titulo: TR-1310KN-126 - Montagem do transportador
pasta: Disciplinas
---
#disciplina #equipamentos #tr126 #exemplo

**Código na Programação:** EQP2-
**Bloco N1:** EQUIPAMENTOS - MONTAGEM DE EQUIPAMENTO | TR-1310KN-126

## Etapas
1. Galeria e suportes ([[Estruturas metálicas]])
2. Tambores de acionamento e retorno
3. Roletes de carga e retorno
4. Lançamento e emenda da correia
5. Chutes de transferência ([[Caldeiraria]])
6. Instrumentação e intertravamento ([[Elétrica]])

## Lição que vale para este equipamento
- [[LA-001 Sensores instalados antes do alinhamento da correia]]

> [!aviso] Emenda da correia
> A emenda depende de tempo seco e da equipe do fornecedor. Programar com pelo menos 1 semana de antecedência.

---
titulo: Tubulação
pasta: Disciplinas
---
#disciplina #tubulacao #exemplo

**Código na Programação:** TUB-
**Planejamento:** Ray (ver [[Equipe da obra]])

## Escopo
- Linhas de água, ar comprimido e drenagem
- Suportes de tubulação

## Rotina de qualidade
- Rastreabilidade do material na chegada ([[LA-003 Material de tubulação chegou sem rastreabilidade]])
- Teste hidrostático por linha antes do isolamento

Interfaces: [[Caldeiraria]], [[Equipamentos - Prédio e CTs]]

---
titulo: Elétrica
pasta: Disciplinas
---
#disciplina #eletrica #exemplo

**Código na Programação:** ELE-
**Planejamento:** Carla (ver [[Equipe da obra]])

## Escopo
- Leitos, eletrocalhas e cabos
- Caixas de bornes e instrumentos de campo
- Intertravamento do [[TR-1310KN-126 - Montagem do transportador]]

## Instrumentos do TR-126 (exemplo)
| TAG | O que é |
| --- | --- |
| ZSH-1310KN-0119 | Sensor de posição alta |
| ZSL-1310KN-0106 | Sensor de posição baixa |
| ZS-1310KN-0099 | Chave de ciclos |
| JB-TR1310KN123-01 | Caixa de bornes |

Ver também: [[LA-001 Sensores instalados antes do alinhamento da correia]]

---
titulo: Tapamento e cobertura
pasta: Disciplinas
---
#disciplina #tapamento #exemplo

**Código na Programação:** TAP-
**Bloco N1:** TAPAMENTO E COBERTURA (sempre o último bloco)

## Escopo
- Telhas de cobertura e tapamento lateral
- Rufos, calhas e acabamentos

## Atenção
- Só começa com a [[Estruturas metálicas]] liberada
- Muito sensível a chuva e vento: ver [[LA-002 Chuva parou o tapamento]]
- Trabalho em altura: conferir linha de vida antes de cada turno

---
titulo: HH - Novo escopo
pasta: Disciplinas
---
#disciplina #hh #exemplo

**Responsável:** Renildo (ver [[Equipe da obra]])
**Bloco N1:** HH - NOVO ESCOPO (sempre o primeiro bloco)

## Como funciona
- Serviços fora do contrato original, medidos por homem-hora
- Cada pedido do cliente vira uma linha na Programação com o HH previsto

> [!info] Não entra no PPC
> O HH conta só no IPC. Ver [[DT-001 PPC sem HH, andaime e extra]].

---
titulo: Plano de içamento com guindaste
pasta: Procedimentos
---
#procedimento #icamento #seguranca #exemplo

## Objetivo
Içar peças com segurança, sem improviso.

## Passo a passo
1. Peso da peça e raio de trabalho conferidos na tabela de carga do guindaste
2. Plano de rigging assinado pelo supervisor (Romerio, ver [[Equipe da obra]])
3. Vento medido: **máximo 35 km/h**
4. Área isolada e sinaleiro definido
5. Cabos-guia instalados antes de tirar a peça do chão

> [!aviso] Atenção
> Nunca içar com chuva ou com raio na região.

Usado em: [[Estruturas metálicas]], [[Equipamentos - Prédio e CTs]], [[TR-1310KN-126 - Montagem do transportador]]

---
titulo: LA-001 Sensores instalados antes do alinhamento da correia
pasta: Lições aprendidas
---
#licao-aprendida #eletrica #tr126 #exemplo

**Disciplina:** [[Elétrica]]
**Equipamento:** [[TR-1310KN-126 - Montagem do transportador]]

## O que aconteceu
Os sensores ZSH-1310KN-0119 e ZSL-1310KN-0106 foram instalados antes do alinhamento final da correia. No alinhamento os suportes saíram do lugar e foi preciso refazer a montagem.

## Causa
A frente de [[Elétrica]] entrou antes da mecânica liberar o equipamento.

## O que aprendemos
Instrumento de campo só entra depois do alinhamento liberado por escrito.

## Como evitar da próxima vez
- [x] Incluir "alinhamento liberado" como predecessora na Programação
- [ ] Levar o tema para a [[Ata - Reunião de programação semanal]]

---
titulo: LA-002 Chuva parou o tapamento
pasta: Lições aprendidas
---
#licao-aprendida #tapamento #clima #exemplo

**Disciplina:** [[Tapamento e cobertura]]

## O que aconteceu
Três dias de chuva parados no tapamento, com a equipe sem frente alternativa. O PPC da semana caiu.

## Causa
A semana foi programada só com serviço em altura e a céu aberto.

## O que aprendemos
Toda semana com previsão de chuva precisa de uma frente coberta de reserva.

## Como evitar da próxima vez
- [ ] Consultar a previsão do tempo na [[Ata - Reunião de programação semanal]]
- [ ] Deixar pronta uma frente de pré-montagem no chão

Ver regra do indicador: [[DT-001 PPC sem HH, andaime e extra]]

---
titulo: LA-003 Material de tubulação chegou sem rastreabilidade
pasta: Lições aprendidas
---
#licao-aprendida #tubulacao #suprimentos #exemplo

**Disciplina:** [[Tubulação]]

## O que aconteceu
Um lote de tubos chegou sem o certificado do material. A montagem esperou 4 dias pelo documento.

## O que aprendemos
Conferir o certificado no recebimento, antes de mandar o material para o campo.

## Como evitar da próxima vez
- [ ] Pedir o certificado junto com a solicitação de compra
- [ ] Separar material sem certificado em área identificada

---
titulo: DT-001 PPC sem HH, andaime e extra
pasta: Decisões técnicas
---
#decisao #indicadores #exemplo

**Quem decidiu:** planejamento da obra

## Situação
O PPC estava distorcido por serviços que não dependem do planejamento da semana.

## Decisão
O PPC **não conta**:
- [[HH - Novo escopo]]
- Andaime
- FORA DA PROGRAMAÇÃO (EXTRA)

Esses serviços contam só no **IPC**.

## Impacto
O PPC passou a mostrar só a confiabilidade do que foi programado. Exemplo de semana afetada: [[LA-002 Chuva parou o tapamento]].

---
titulo: Ata - Reunião de programação semanal
pasta: Reuniões
---
#reuniao #programacao #exemplo

**Participantes:** ver [[Equipe da obra]]
**Quando:** toda sexta-feira, antes de fechar a programação da semana seguinte

## Pauta fixa
- PPC e IPC da semana ([[DT-001 PPC sem HH, andaime e extra]])
- Pendências e causas de cada frente
- Previsão do tempo ([[LA-002 Chuva parou o tapamento]])
- Içamentos da próxima semana ([[Plano de içamento com guindaste]])

## Ações
| O quê | Quem | Prazo |
| --- | --- | --- |
| Liberar alinhamento do TR-126 para a elétrica | José Paulo | Próxima semana |
| Revisar predecessoras da [[Elétrica]] | Carla | Próxima semana |
| Pedir certificados dos tubos pendentes | Ray | 2 dias |
