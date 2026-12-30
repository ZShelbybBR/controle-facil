-- ═══════════════════════════════════════════════════════════
-- MIGRAÇÃO #11 — Saldo seguro + pagamento de fatura do cartão
-- Execute no SQL Editor do Supabase. Pode rodar mais de uma vez.
-- ═══════════════════════════════════════════════════════════
-- Regra do cartão de crédito:
--   wallets.balance do cartão = -(fatura atual). Ex.: gastou R$ 100 → -100.
--   Limite disponível = credit_limit + balance  (ex.: 500 + (-100) = 400).
--   Pagar a fatura: sai da conta escolhida e volta para o cartão.

-- 0) Garante as colunas da migração #10 (caso ela não tenha sido rodada)
ALTER TABLE public.wallets
  ADD COLUMN IF NOT EXISTS credit_limit NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS due_day INTEGER DEFAULT 10;

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS bill_due_date DATE;

-- 1) Soma/subtrai do saldo numa única operação.
--    Antes o app lia o saldo, somava e gravava: dois lançamentos quase ao
--    mesmo tempo faziam um apagar o outro e o valor "não saía" da conta.
CREATE OR REPLACE FUNCTION public.adjust_wallet_balance(p_wallet_id UUID, p_delta NUMERIC)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_balance NUMERIC;
BEGIN
  UPDATE public.wallets
  SET balance = COALESCE(balance, 0) + p_delta,
      updated_at = NOW()
  WHERE id = p_wallet_id
    AND user_id = auth.uid()
  RETURNING balance INTO v_balance;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conta/cartão não encontrado';
  END IF;

  RETURN v_balance;
END;
$$;

-- 2) Histórico de pagamentos de fatura
--    (não é receita nem despesa: os gastos já foram contados quando
--    a compra foi feita no cartão; o pagamento só move dinheiro)
CREATE TABLE IF NOT EXISTS public.credit_card_payments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_wallet_id UUID NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  from_wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  paid_at DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_credit_card_payments_user ON public.credit_card_payments(user_id);
CREATE INDEX IF NOT EXISTS idx_credit_card_payments_card ON public.credit_card_payments(card_wallet_id);

ALTER TABLE public.credit_card_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own card payments" ON public.credit_card_payments;
CREATE POLICY "Users can view own card payments" ON public.credit_card_payments
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own card payments" ON public.credit_card_payments;
CREATE POLICY "Users can delete own card payments" ON public.credit_card_payments
  FOR DELETE USING (auth.uid() = user_id);
-- (inserção só pela função abaixo, que mexe nos dois saldos juntos)

-- 3) Pagar a fatura: tira da conta escolhida e devolve ao cartão,
--    tudo junto (se uma parte falhar, nada muda).
CREATE OR REPLACE FUNCTION public.pay_credit_card_bill(
  p_card_wallet_id UUID,
  p_from_wallet_id UUID,
  p_amount NUMERIC
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_card public.wallets%ROWTYPE;
  v_from public.wallets%ROWTYPE;
  v_payment_id UUID;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Informe um valor maior que zero';
  END IF;

  SELECT * INTO v_card FROM public.wallets
  WHERE id = p_card_wallet_id AND user_id = auth.uid()
  FOR UPDATE;
  IF NOT FOUND OR v_card.type <> 'credit_card' THEN
    RAISE EXCEPTION 'Cartão de crédito não encontrado';
  END IF;

  SELECT * INTO v_from FROM public.wallets
  WHERE id = p_from_wallet_id AND user_id = auth.uid()
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conta de pagamento não encontrada';
  END IF;
  IF v_from.type = 'credit_card' THEN
    RAISE EXCEPTION 'Escolha uma conta (não um cartão de crédito) para pagar a fatura';
  END IF;

  UPDATE public.wallets SET balance = COALESCE(balance, 0) - p_amount, updated_at = NOW()
  WHERE id = p_from_wallet_id;

  UPDATE public.wallets SET balance = COALESCE(balance, 0) + p_amount, updated_at = NOW()
  WHERE id = p_card_wallet_id;

  INSERT INTO public.credit_card_payments (user_id, card_wallet_id, from_wallet_id, amount)
  VALUES (auth.uid(), p_card_wallet_id, p_from_wallet_id, p_amount)
  RETURNING id INTO v_payment_id;

  RETURN v_payment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.adjust_wallet_balance(UUID, NUMERIC) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pay_credit_card_bill(UUID, UUID, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adjust_wallet_balance(UUID, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pay_credit_card_bill(UUID, UUID, NUMERIC) TO authenticated;

-- Atualiza o cache da API para as funções novas aparecerem na hora
NOTIFY pgrst, 'reload schema';
