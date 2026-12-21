# VÉRTICE SaaS — Fase 1: dados separados por empresa e por obra

O mesmo banco passa a atender várias construtoras. Cada empresa tem suas obras e só enxerga o que é dela.
A obra que já roda hoje continua exatamente igual: tudo o que existe vai para a **Empresa principal / Obra principal**.

## Como funciona

| Parte | O que muda |
|---|---|
| **Banco** | Tabelas `empresas` e `obras`. Toda tabela de dados ganha `empresa_id` e `obra_id`, preenchidas sozinhas pelo banco. |
| **Acesso (RLS)** | Uma regra a mais em cada tabela: a conta só lê e grava a obra aberta, e só obras da própria empresa. As regras de antes (dono, disciplina, permissões) continuam valendo. |
| **Contas** | Cada conta é de uma empresa. Contas, convites e permissões (tipos de conta e setores) são de cada empresa. Ninguém edita nem exclui conta de outra empresa. |
| **Arquivos** | PDFs, fotos e anexos (todos os buckets) só abrem para contas da empresa de quem enviou. Os caminhos não mudam. |
| **Sistema web** | Seletor de obra no topo (para o administrador, ou quando há mais de uma obra). Trocar de obra recarrega a página e o banco passa a devolver só os dados dela. Cada aba do navegador pode ficar numa obra. |
| **Tablet** | Usa a **obra padrão** da conta (o administrador escolhe em Gerenciar obras). O APK antigo continua funcionando no passo 1. |

O administrador da empresa, no seletor do topo › **Gerenciar obras…**: renomeia a empresa, renomeia e cria obras, e
escolhe a obra padrão de cada conta. Convite feito com uma obra aberta já cria a conta nessa obra.

## Ordem para colocar no ar

Desligue a tradução automática do navegador antes de colar SQL no Supabase.

1. **Merge do PR** (o web novo funciona com o banco antigo: sem o SQL, o seletor simplesmente não aparece).
2. Supabase › SQL Editor › colar `backend/supabase/multi-empresa.sql` inteiro › **Run**.
   Embaixo aparece a conferência: "Empresa principal · Obra principal · N contas · N semanas".
3. Abrir o sistema web e conferir que tudo está igual. Clicar no seletor do topo › Gerenciar obras… e trocar
   "Empresa principal" e "Obra principal" pelos nomes de verdade.
4. Gerar o APK novo no Codemagic e instalar em **todos** os tablets.
5. Só depois: rodar `backend/supabase/multi-empresa-passo2.sql` (primeiro no banco de Desenvolvimento, se já existir).

### Por que tem um passo 2

Várias tabelas usam um id que se repete de obra para obra: a semana da Programação (data da segunda-feira),
a configuração do 6WLA (`config`), os tipos de conta das Permissões (`papel:tecnico`), a numeração de Suprimentos.
No passo 1 a chave dessas tabelas ainda é só o id, então a 2ª obra não consegue gravar um id que a 1ª já usa
(ela recebe um erro, nada se mistura). O passo 2 troca a chave para (obra, id). O APK antigo grava "pelo id" e pararia
de sincronizar, por isso o passo 2 só roda com o APK novo em todos os tablets.

**Até o passo 2, não crie a 2ª obra nem a 2ª empresa com dados de verdade.**

Rodou o passo 2 antes do APK novo? Rode `backend/supabase/multi-empresa-passo2-desfazer.sql`: a chave volta a ser
só o id (nada é apagado) e os tablets antigos voltam a sincronizar. Depois, com o APK novo, rode o passo 2 de novo.

## Gestão SaaS (super administrador do VÉRTICE)

Arquivo `backend/supabase/saas-gestao.sql`. Não muda nenhum dado nem nenhuma conta: a empresa que já existe recebe o
plano **Interno**, sem vencimento, sem limite e com todos os módulos.

| Parte | Como funciona |
|---|---|
| **Super administrador** | Tabela `super_admins` (e-mail de login). Só ele abre Configurações › **Gestão SaaS**. Não lê os dados das obras dos clientes: só cadastro, licença, quantidades e auditoria. |
| **Empresa** | Razão social, nome de exibição, CNPJ, contato. Situação: ativa, em teste, suspensa, cancelada, vencida. Nada é apagado ao suspender ou cancelar. |
| **Licença** | Plano, vencimento, dias só leitura depois de vencer (carência), limite de usuários (contas ativas + convites) e de obras. Cada mudança vai para o histórico (`licencas`). |
| **Bloqueio** | Suspensa/cancelada, ou vencida depois da carência: ninguém da empresa entra e o banco não devolve nada. Vencida na carência: só leitura. Regra no banco (RLS), não só na tela. |
| **Módulos** | `empresa_modulos`: módulo fora do plano some do menu e o banco recusa ler e gravar nele, até para o administrador. |
| **Convite do administrador** | Na ficha da empresa: o sistema registra o convite e manda um link de primeiro acesso por e-mail (link temporário do Supabase). No primeiro acesso a pessoa cria a senha. |
| **Auto-cadastro** | "Criar conta" sem convite não entra em empresa nenhuma. Ninguém cria empresa sozinho. |
| **Auditoria** | Tabela `auditoria`: quem, quando, IP e navegador, o antes e o depois de empresas, obras, licenças, módulos, contas, convites, permissões e super admins. O admin da empresa vê a da empresa dele. |
| **Minha empresa** | Configurações › Minha empresa (administrador da empresa): plano, situação, limites e **Gerenciar obras**. O seletor do topo só aparece com 2 obras ou mais. |

### Colocar no ar

1. Supabase › SQL Editor › colar `backend/supabase/multi-empresa.sql` inteiro › **Run** (a versão nova).
2. Colar `backend/supabase/saas-gestao.sql` inteiro › **Run**. Embaixo: "Empresa principal · Interno · ativa · total · 14".
3. Definir o super administrador (o e-mail de login de quem vai cuidar do VÉRTICE), uma vez só:
   `insert into public.super_admins (email) values ('seu-email-de-login') on conflict do nothing;`
4. Sair e entrar de novo no sistema web: aparece Configurações › Gestão SaaS.
5. Para o e-mail de convite sair com o nome VÉRTICE: Supabase › Authentication › Email Templates (Magic Link / Confirm
   signup). O plano grátis do Supabase manda poucos e-mails por hora; para muitos clientes, ligar um SMTP próprio.

## Cliente novo (empresa nova)

Pela tela: Configurações › Gestão SaaS › **Cadastrar empresa** (nasce em teste por 30 dias, 10 usuários, 1 obra) e
o e-mail do administrador. Ou no SQL Editor (só o dono do VÉRTICE):

```sql
select public.nova_empresa('Construtora X', 'Nome da obra', 'admin@construtorax.com.br', 'Nome do administrador');
```

A pessoa entra em **Criar conta** com esse e-mail e já nasce administradora da empresa nova, sem ver nada das outras.
Cadastro sem convite: fica sem empresa e o sistema avisa que precisa de convite (só a primeira conta de um banco
vazio vira administradora da Empresa principal).

## Regras para quem mexer no banco depois

- `multi-empresa.sql` é **sempre o último** a rodar (só o `saas-gestao.sql` vem depois dele). Rodou outro `.sql` (tabela nova, permissões de novo…)? Rode o
  `multi-empresa.sql` em seguida: ele pega todas as tabelas sozinho e não muda nenhuma linha.
- Função `security definer` não passa pelo RLS: se ela procura linha por id, filtre pela obra
  (`obra_id = public.obra_atual()`).
- Teste local: `testes/banco/testar-multi-empresa.sh` (PostgreSQL com o Supabase simulado). Ele monta um banco como o
  da Produção de hoje com dados de exemplo, roda os dois passos duas vezes cada e confere que nenhuma linha mudou e que
  a empresa B não vê nada da A (dados, contas, permissões, convites, arquivos), a matriz A×B em todas as tabelas
  (ler, alterar, apagar) e a Gestão SaaS (super admin, módulos, limite de usuários, suspensa, vencida, auditoria).

## Ainda falta para o SaaS (próximas fases)

- Regras da obra do MARLON que estão no código e precisam virar configuração de cada empresa: ordem fixa dos blocos N1
  e o que fica fora do PPC (HH, andaime, "FORA DA PROGRAMAÇÃO").
- Escolher quais contas entram em cada obra (hoje toda conta da empresa abre todas as obras da empresa).
- Cobrança automática (boleto/cartão) ligada ao vencimento da licença.
- Supabase Pro (backup diário) e chave de assinatura de produção do APK.
