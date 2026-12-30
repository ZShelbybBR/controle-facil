# ControleFácil — Contexto do Projeto

## Visão Geral
App financeiro pessoal (React + Vite + Supabase + TypeScript).
Domínio: https://conrolefacil.sbs (Vercel)
Fallback: https://controle-facil-lilac.vercel.app

## Stack
- Frontend: React 18 + Vite + TypeScript + Tailwind + shadcn/ui
- Backend: Supabase (PostgreSQL + Auth + Storage + Edge Functions)
- Push: Service Worker + VAPID + Edge Function send-reminders
- Auth: Supabase Auth (email/senha)
- Deploy: Vercel

## Planos (hard-coded no frontend)
- Free: 10 transações/mês
- Pro: 50 transações/mês
- Premium: ilimitado

## Banco de Dados — Tabelas Principais

### transactions
- id (uuid PK), user_id (FK auth.users), type ('income'|'expense')
- amount (numeric), description (text), date (date)
- category_id (FK categories nullable), wallet_id (FK wallets nullable)
- is_recurring (boolean), recurring_type (enum: monthly/weekly/yearly/null)
- receipt_url (text nullable), created_at (timestamptz)

### categories
- id (uuid PK), user_id (FK), name (text), icon (text), color (text)
- is_fixed_expense (boolean) — se é despesa fixa
- fixed_due_day (int nullable) — dia de vencimento
- type ('expense'|'income' default)

### wallets
- id (uuid PK), user_id (FK), name (text), balance (numeric default 0)
- icon (text default 'wallet'), is_active (boolean default true)

### scheduled_transactions
- id (uuid PK), user_id (FK), category_id (FK nullable)
- amount (numeric), description (text)
- type ('income'|'expense'), wallet_id (FK nullable)
- start_date (date), end_date (date nullable)
- frequency ('monthly'|'weekly'|'yearly'|'business_days')
- is_confirmed (boolean default false)
- is_recurring (boolean default false) — despesa única↔recorrente
- next_occurrence (date)
- created_at (timestamptz)

### schedule_payments (pagamento mensal de agendamento/despesa fixa)
- id (uuid PK), schedule_id (FK scheduled_transactions, ON DELETE CASCADE)
- user_id (FK), month (int), year (int)
- amount_paid (numeric), total_due (numeric)
- wallet_id (FK wallets nullable), is_full_payment (boolean)
- paid_at (timestamptz), created_at (timestamptz)
- RLS: select/insert/update/delete com auth.uid() = user_id

### fixed_expense_payments
- id (uuid PK), user_id (FK), category_id (FK categories)
- month (int), year (int)
- paid_amount (numeric), is_fully_paid (boolean)
- wallet_id (FK wallets nullable), receipt_url (text nullable)
- paid_at (timestamptz), created_at (timestamptz)

### push_subscriptions
- id (uuid PK), user_id (FK), subscription (jsonb)
- created_at (timestamptz)

### app_settings
- user_id (PK FK), settings (jsonb)

## 🔴 BUGS JÁ CORRIGIDOS (NÃO REPETIR!)

### BUG #1 — Botão Salvar trava ao criar transação (recorrente!)
**Sintoma**: Clicar em "Salvar" no formulário de transação → spinner infinito.
**Causa raiz**: `category_id` é enviado como string vazia `""` em vez de `null`. PostgreSQL rejeita porque espera uuid ou null.
**Correção**: No `TransactionForm`, converter `categoryId || null` antes de enviar.
**Regra**: Sempre converter campos opcionais com `|| null`.
**Já corrigido em**: TransactionForm.tsx (várias vezes — o mesmo bug volta se novo formulário de transação for criado sem essa conversão).

### BUG #2 — Despesa Fixa não atualiza saldo
**Sintoma**: Clicar "Pagar" em despesa fixa → status fica como "Paga" mas saldo não diminui, transação não aparece no extrato.
**Causa raiz**: `PayFixedExpenseDialog.handleSubmit` só inseria em `fixed_expense_payments`, não criava transação real nem atualizava saldo.
**Correção**: Adicionar `supabase.from('transactions').insert(...)` + `updateWalletBalance(walletId, -amount)` antes de inserir o pagamento.
**Regra**: Toda ação que mexe em dinheiro precisa: (1) criar transação real, (2) atualizar saldo, (3) registrar auxiliar (se houver).

### BUG #6 — Pagamento de despesa fixa não registra (mas não trava)
**Sintoma**: Dialog de pagamento fica "Registrando..." infinito, nunca conclui.
**Causa raiz**: `PayFixedExpenseDialog` usava `rpc('update_wallet_balance')` que não existe + `.select().single()` no insert da transação desnecessário.
**Correção**: (1) Remover `.select().single()` do insert — não precisa dos dados de volta, só confirmar erro. (2) Trocar RPC por fetch+update direto na tabela `wallets` (mesmo padrão do `useTransactions`). (3) Adicionar `console.error` em todos os catch blocks.
**Regra**: Evitar `.select().single()` em inserts quando não for usar os dados retornados. Usar fetch+update direto em vez de RPC para operações simples.

### BUG #7 — Descrição nula trava criação de transação (RECORRENTE!)
**Sintoma**: Clicar "Salvar" → spinner infinito. Console: `null value in column "description" of relation "transactions" violates not-null constraint`
**Causa raiz**: `TransactionForm` envia `description: description.trim() || null` — quando o campo está vazio, vira `null`, mas a coluna é NOT NULL.
**Correção**: Trocar `|| null` por `|| 'Sem descrição'` no `TransactionForm.handleSubmit`.
**Regra**: A coluna `description` é NOT NULL. SEMPRE garantir fallback textual. `|| null` NUNCA é aceito nela.

### BUG #8 — PAGAR deve perguntar a conta e debitar EXATAMENTE dessa conta
**Regra (CRÍTICA)**: Toda vez que o usuário paga uma despesa/despesa fixa, o app DEVE
perguntar de qual carteira/banco o saldo vai sair. O débito tem que bater com a carteira
escolhida — se pagar com "Nubank conta A", o saldo sai de lá, nunca de outra.
`paySchedule(id, amount, walletId)` em `useScheduledTransactions` garante isso:
1. cria transação real com `wallet_id` = carteira escolhida
2. debita via `updateWalletBalance(walletId, -amount)` (fetch saldo + update — SEM RPC)
3. registra em `schedule_payments`
Causa raiz de bug: usar a carteira da CRIAÇÃO em vez de perguntar na hora de pagar.
Leia sempre os PITFALLS do hook `cross-check-logic` (transação real + saldo + registro auxiliar).

### BUG #9 — EXCLUIR transação não reverte saldo (RPC engole erro)
**Sintoma**: Receita aumenta o saldo da carteira certinha, mas ao EXCLUIR a transação o saldo não volta.
**Causa raiz**: `updateWalletBalance` tentava RPC `update_wallet_balance` primeiro; se o RPC retornava
erro SEM a palavra "function" na mensagem, o fallback direto NÃO rodava e o erro era engolido silenciosamente.
**Correção**: `updateWalletBalance` agora faz SEMPRE update direto (fetch balance → soma → salva) e
LANÇA erro se falhar — nunca engole. Mesmo padrão do `useScheduledTransactions`.
**Regra (cross-check)**: criar ≠ atualizar ≠ excluir. Toda operação que mexe em transação DEVE mexer no
saldo da carteira correspondente, nos dois sentidos (débito e reversão). Após criar/excluir, refazer
`fetchWallets()` pra UI mostrar o saldo persistido na hora.

### BUG #10 — EDITAR transação não ajustava o saldo
**Sintoma**: Editar valor/conta/type de uma transação → transação mudava mas o saldo da carteira ficava errado (ou não mudava).
**Causa raiz**: `updateTransaction` rodava o `update()` ANTES de buscar os valores antigos — o fetch posterior retornava os valores NOVOS, então o "revert" desfazia o novo e o "apply" aplicava o novo (net zero).
**Correção**: Buscar `oldTx` (wallet_id, amount, type) ANTES do update; depois reverter o efeito antigo na carteira antiga e aplicar o efeito novo na carteira nova (podem ser a mesma). Só mexe no saldo se `financeChanged` (wallet/amount/type mudou).
**Regra (cross-check)**: editar = reverter efeito antigo + aplicar efeito novo. NUNCA buscar valores antigos DEPOIS do update. Após editar, chamar `fetchWallets()` na página.
**Já corrigido em**: useTransactions.ts (updateTransaction) + TransactionsPage (fetchWallets após salvar).

### BUG #3 — Botão Pagar invisível sem transações
**Sintoma**: Categoria fixa criada mas sem transação no mês → botão "Pagar" não aparece.
**Causa raiz**: Condição `{!isFullPaid && amount > 0}` escondia o botão quando amount=0.
**Correção**: Mudar para `{!isFullPaid && <Button variant={amount>0?'default':'outline'}>Pagar</Button>}`.
**Regra**: Botão de ação principal nunca deve sumir por falta de dados — mostrar sempre (variação visual secundária se não houver dados).

### BUG #4 — Despesa Fixa marcando "Saudável" mesmo com categorias fixas
**Sintoma**: Card "Fixas vs Variáveis" no dashboard (removido depois) considerava despesas fixas como "saudável".
**Causa raiz**: `computeFixedVsVariable()` não consultava `category.is_fixed_expense`, só olhava `t.is_recurring`.
**Correção**: Fazer JOIN com categories e filtrar por `is_fixed_expense=true`.

### BUG #5 — Agendamento não afeta saldo ao confirmar (corrigido em sessão anterior)
**Sintoma**: Confirmar agendamento → transação criada mas saldo não muda.
**Causa raiz**: `confirmSchedule` não chamava `updateWalletBalance`.
**Correção**: Adicionar `updateWalletBalance` após criar transação.

### REGRA #11 — Saldo SEMPRE via `adjustWalletBalance` (src/lib/wallets.ts)
Toda mudança de saldo usa `adjustWalletBalance(walletId, delta)`. Ele chama o RPC atômico
`adjust_wallet_balance` (migração 011) e só cai no fetch+update se o RPC NÃO EXISTIR
(códigos PGRST202/42883). Qualquer outro erro é LANÇADO — nunca engolido (lição do BUG #9).
NÃO voltar para fetch+update direto: dois lançamentos seguidos sobrescreviam um ao outro.
- Criar transação: se o saldo falhar, a transação é apagada (rollback).
- Excluir: reverte o saldo ANTES de apagar; se apagar falhar, reaplica.
- Editar: trocar a conta para "Nenhum" (null) também devolve o saldo.

### REGRA #12 — Cartão de crédito
- `wallets.balance` do cartão = −(fatura). Gastou R$100 → −100. Limite disponível = `credit_limit + balance`.
- No cadastro do cartão o campo é "Fatura atual" (positivo, salvo negativo). O limite vai em `credit_limit`.
- Pagar fatura: `payCreditCardBill(card, conta, valor)` → RPC `pay_credit_card_bill` (migração 011):
  tira da conta escolhida e devolve ao cartão numa operação só, registra em `credit_card_payments`.
  Pagamento de fatura NÃO é receita nem despesa (as compras já contaram como despesa).
- Saldo Total / "Saldo em contas" = todas as carteiras menos cartão de crédito (débito conta).
- Helpers: `creditCardInfo`, `walletTotals` em src/lib/wallets.ts.

### REGRA #13 — Painel admin e planos (migração 012)
- `profiles.is_admin / is_blocked / admin_notes`; planos em `plan_type` ('free'|'pro'|'premium') + `plan_expires_at`.
- Trigger `protect_profile_admin_fields`: usuário comum NÃO altera plano/admin/bloqueio do próprio perfil.
  Liberado para admin, SQL Editor/service role e chamadas sem login (webhook Lastlink → `admin_update_user_plan`).
- Painel em `/admin` (AdminPage) usa os RPCs `admin_list_users`, `admin_update_user`, `admin_set_user_blocked`.
- Bloquear também bane o login no Supabase Auth (`banned_until`).
- Lastlink → `POST /api/lastlink?key=<segredo>` (api/lastlink.js, função da Vercel) → RPC `lastlink_apply_plan`
  (migração 013), que confere o sha256 do segredo. Compra/renovação = plano por 35 dias; reembolso/cancelamento = free.
  Produtos: CA89C4B11 = pro, C9676CB2E = premium. Histórico em `lastlink_events` (só admin lê).
- `admin_update_user_plan` NÃO pode ser chamada por anon/authenticated (falha corrigida na 013).
- Plano vencido (`plan_expires_at` no passado) conta como free (usePlan / can_create_transaction).

### Outras convenções novas
- Valores em tela sempre com `formatCurrency` (respeita o botão de olho/ocultar valores).
  Componentes que mostram valores chamam `usePrivacy()` para re-renderizar ao alternar.
- Login: "Continuar conectado" (src/lib/supabase.ts → `setRememberMe`). Use sempre o cliente de `@/lib/supabase`.
- Nunca coloque chaves/tokens no código (o repositório é público). Use variáveis de ambiente.

## Arquitetura de Componentes

### Páginas
- `DashboardPage` → useDashboard + FixedExpensesCard + TransactionForm (quick add)
- `TransactionsPage` → TransactionForm (completo) + lista de transações
- `ReportsPage` → abas: Mensal/Semanal/Anual/Fixas
- `CategoriesPage` → CRUD de categorias + toggle fixed expense
- `CartoesBancosPage` (/wallets) → CRUD de carteiras + fatura/limite/pagar fatura dos cartões
- `AdminPage` (/admin) → painel admin (só is_admin)
- `ScheduledPage` → CRUD de agendamentos (UNIFICADO: é agora a página oficial de Despesas Fixas — únicas e recorrentes, com Pagar/Editar/Apagar)
- `SettingsPage` → configurações, push, plano
- `ProfilePage` → dados do perfil

### Hooks
- `useTransactions` → CRUD transações + updateWalletBalance
- `useDashboard` → monthlyStats, annualStats, categoryBreakdown, recentTransactions
- `useCategories` → CRUD categorias (auto-fetch no useEffect)
- `useWallets` → CRUD carteiras (auto-fetch no useEffect)
- `useScheduledTransactions` → CRUD + confirmSchedule
- `useFixedExpensePayments` → CRUD pagamentos fixos
- `usePlans` → verificação de limites Free/Pro/Premium

## Convenções
- UI em português (pt-BR)
- Código (variáveis, funções, comentários) em inglês
- Datas: locale pt-BR, formato "MMMM yyyy"
- Moeda: R$ (BRL)
- Nomes de arquivo: PascalCase para componentes, camelCase para hooks/libs
- Toast de sucesso/erro em toda ação CRUD

## Edge Functions
- `send-reminders` → verifica agendamentos vencidos e envia push notifications
- Cron: a cada 15 min via Supabase cron
- Edge Function + Service Worker para push no PWA

## Testes
- Smoke test: `scripts/smoke-test.py` — HTTP + SQL (cron a cada 6h)
- Teste crítico: criar transação real via SQL e verificar carteiras
- Usuário testa visualmente após deploy (Ctrl+F5 obrigatório!)

## Deploy
```bash
npm run build && npx vercel --prod --yes
```
Sempre verificar build antes de deploy.
Em caso de erro no build, ler TODO o log — não só o final.
