---
name: controlefacil-credit-card
description: Separação de cartão de crédito (fatura acumulada, limite, vencimento, pagamento com conta escolhida, verificação downstream).
---

# Cartão de Crédito — Separação de Fatura

## Regra de negócio
- Gasto no cartão (`wallet.type = 'credit_card'`) NÃO debita conta bancária.
- A fatura acumula no `wallet.balance` do cartão (pode ficar negativo).
- Quando pagar, o usuário ESCOLHE a conta bancária (dialog obrigatório); o débito sai EXATAMENTE dessa conta.
- `wallets`: `credit_limit` (limite), `due_day` (dia vencimento).
- `transactions`: `bill_due_date` (vencimento da fatura, só aparece quando wallet é cartão).

## Fluxo de pagamento (PITFALL #14 corrigido)
1. Dialog exige `walletId` (seleção obrigatória, não pode ser vazio).
2. Cria transação real (`transactions.insert`) com `wallet_id` = conta escolhida.
3. Atualiza saldo da conta escolhida (`updateWalletBalance(walletId, -amount)`).
4. Registra pagamento auxiliar (`schedule_payments` ou `fixed_expense_payments`) se aplicável.

## Verificação downstream (cross-check)
- **Banco**: `wallets` (novas colunas), `transactions` (`bill_due_date`).
- **Types**: `Wallet` (`credit_limit?`, `due_day?`), `Transaction` (`bill_due_date?`).
- **Hook**: `useWallets` expõe `credit_limit`, `due_day`; `useTransactions` aceita `bill_due_date`.
- **Formulário**: `TransactionForm` mostra campo condicional quando `wallet.type === 'credit_card'`.
- **Dashboard**: separa `bankBalance` (contas bancárias) de `cardBillBalance` (fatura cartão); quando `cardBillBalance === 0`, mostra `totalCreditLimit` como "Limite Disponível".
- **Cartões/Bancos**: card mostra limite e vencimento quando tipo é cartão; formulário de criação/edição inclui `credit_limit` e `due_day`.
- **Relatório/Transações**: `bill_due_date` aparece como badge "Venc: DD/MM".

## Fallback de pagamento simplificado
Se a migração SQL ainda não pode ser executada (sem acesso ao SQL Editor), o `CreditBillSection` usa `updateWalletBalance` direto no cartão para reduzir a dívida. O pagamento real (com conta bancária) precisa ser implementado no `paySchedule` do `useScheduledTransactions` ou em um novo `payCreditBill`.
