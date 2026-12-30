-- ============================================
-- CORREÇÃO: Garantir que wallet_id existe na tabela transactions
-- Execute este script no SQL Editor do Supabase se o saldo não atualizar
-- ============================================

-- 1. Adicionar coluna wallet_id se não existir
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'transactions' AND column_name = 'wallet_id'
  ) THEN
    ALTER TABLE public.transactions
      ADD COLUMN wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL;
    
    CREATE INDEX IF NOT EXISTS idx_transactions_wallet_id ON public.transactions(wallet_id);
    
    RAISE NOTICE 'Coluna wallet_id adicionada com sucesso!';
  ELSE
    RAISE NOTICE 'Coluna wallet_id já existe.';
  END IF;
END $$;

-- 2. Verificar se há transações sem wallet_id que deveriam ter
-- (isto é apenas informativo)
SELECT 
  t.id,
  t.description,
  t.amount,
  t.type,
  t.wallet_id,
  w.name as wallet_name
FROM public.transactions t
LEFT JOIN public.wallets w ON t.wallet_id = w.id
WHERE t.wallet_id IS NULL
LIMIT 10;
