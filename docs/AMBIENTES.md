# Ambientes do VÉRTICE

| Ambiente | Endereço | Banco |
|---|---|---|
| **Produção** (uso real) | https://vertice-obras.netlify.app e o VERTICE-Sistema.html | Supabase atual (`mfjfitzmjfvqwqsiglmw`) |
| **Desenvolvimento** (testes) | `dev--vertice-obras.netlify.app` (branch `dev`) e as prévias dos PRs | 2º projeto Supabase (grátis) |
| **Demonstração** (empresas interessadas) | https://vertice-obras.netlify.app/?demo | nenhum: dados fictícios, nada é gravado |

O sistema escolhe o banco pelo endereço (`frontend/nucleo/tema-e-base.js`, constante `AMBIENTES`).
Enquanto `AMBIENTES.desenvolvimento` estiver vazio, tudo continua no banco da Produção, como antes.
No Desenvolvimento aparece a faixa rosa "DESENVOLVIMENTO · banco de testes" e o título da aba começa com [DEV].

## Demonstração
- Link para mandar: `https://vertice-obras.netlify.app/?demo` (entra como administrador).
- Outros papéis: `?demo=cliente`, `?demo=tecnico`, `?demo=producao`, `?demo=qualidade`, `?demo=medicao`.
- Os dados são de exemplo e somem ao fechar a aba. A Produção nunca é tocada.

## Montar o Desenvolvimento (uma vez só)
1. **Supabase**: New project (região São Paulo, plano Free). O plano grátis permite 2 projetos; um projeto parado 7 dias é pausado (é só reativar no painel).
2. No projeto novo: SQL Editor > New query > colar `backend/ambientes/banco-completo.sql` inteiro > Run.
3. Project Settings > API Keys: copiar a **URL** e a chave **publishable** (nunca a secret) e colar em `AMBIENTES.desenvolvimento` no `tema-e-base.js`.
4. Authentication > URL Configuration > Site URL: `https://dev--vertice-obras.netlify.app`.
5. **Netlify**: Site configuration > Build & deploy > Branches and deploy contexts > Branch deploys: "Let me add individual branches" > `dev`.
6. **GitHub**: criar o branch `dev` a partir da `main`.
7. No site de Desenvolvimento, criar a primeira conta (ela vira administradora).

## Rotina
- Testar no Desenvolvimento (branch `dev` ou prévia do PR) > se estiver certo, merge na `main` > Produção atualiza sozinha.
- SQL novo: rodar primeiro no banco de Desenvolvimento, depois no da Produção.
- Ao criar um `.sql` novo em `backend/supabase/`, pôr o nome em `ferramentas/montar-banco-completo.py` e rodar `python3 ferramentas/montar-banco-completo.py`.
- O APK do tablet continua só na Produção.
