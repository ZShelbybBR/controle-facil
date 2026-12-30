-- ═══════════════════════════════════════════════════════════
-- MIGRAÇÃO #10 — Cartão de Crédito: fatura separada
-- ═══════════════════════════════════════════════════════════
-- Regra: gasto no cartão NÃO debita conta bancária; só debita
-- quando a fatura é paga (usuário escolhe a conta na hora).

-- 1) Campos novos na tabela wallets (cartões)
ALTER TABLE public.wallets
  ADD COLUMN IF NOT EXISTS credit_limit NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS due_day INTEGER DEFAULT 10;  -- dia padrão do vencimento

-- 2) Campo de vencimento da fatura na transação (usado quando wallet é cartão)
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS bill_due_date DATE;

-- 3) Índice para consultas por vencimento
CREATE INDEX IF NOT EXISTS idx_transactions_bill_due_date
  ON public.transactions(bill_due_date) WHERE bill_due_date IS NOT NULL;
