-- ADICIONAR COLUNAS FALTANTES NA TABELA categories
-- Execute no SQL Editor do Supabase

-- Coluna type (income/expense)
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'expense'
  CHECK (type IN ('income', 'expense'));

-- Coluna monthly_budget
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS monthly_budget NUMERIC(10,2);

-- Atualizar categorias existentes
UPDATE public.categories SET type = 'expense' WHERE type IS NULL;
