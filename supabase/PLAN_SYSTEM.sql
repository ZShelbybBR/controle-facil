-- ============================================================
-- CONTROLEFACIL - SISTEMA DE PLANOS
-- Execute no SQL Editor do Supabase
-- ============================================================

-- 1) Adicionar coluna plan_type na tabela profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan_type TEXT DEFAULT 'free'
  CHECK (plan_type IN ('free', 'pro', 'premium'));

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ;

-- 2) Funcao para contar transacoes do mes atual
CREATE OR REPLACE FUNCTION public.get_monthly_transaction_count(p_user_id UUID)
RETURNS INTEGER AS $$
  SELECT COUNT(*)::INTEGER
  FROM public.transactions
  WHERE user_id = p_user_id
    AND date >= date_trunc('month', CURRENT_DATE)
    AND date < date_trunc('month', CURRENT_DATE) + INTERVAL '1 month';
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- 3) Funcao para verificar se pode criar transacao
CREATE OR REPLACE FUNCTION public.can_create_transaction(p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_plan TEXT;
  v_count INTEGER;
BEGIN
  SELECT plan_type INTO v_plan FROM public.profiles WHERE id = p_user_id;
  IF v_plan IS NULL OR v_plan = 'free' THEN
    v_count := public.get_monthly_transaction_count(p_user_id);
    RETURN v_count < 10;
  END IF;
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4) Funcao para obter plano do usuario
CREATE OR REPLACE FUNCTION public.get_user_plan(p_user_id UUID)
RETURNS TABLE(plan_type TEXT, plan_expires_at TIMESTAMPTZ, transaction_count INTEGER, transaction_limit INTEGER) AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.plan_type,
    p.plan_expires_at,
    public.get_monthly_transaction_count(p_user_id),
    CASE
      WHEN p.plan_type = 'free' OR p.plan_type IS NULL THEN 10
      ELSE -1  -- -1 = ilimitado
    END
  FROM public.profiles p
  WHERE p.id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5) Index para performance na busca de transacoes
CREATE INDEX IF NOT EXISTS idx_transactions_user_date
  ON public.transactions(user_id, date);
