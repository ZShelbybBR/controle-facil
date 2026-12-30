-- ═══════════════════════════════════════════════════════════
-- 003: Agendamentos + Push Subscriptions
-- ═══════════════════════════════════════════════════════════

-- ── Push Subscriptions ────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subscription JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own push subscription"
  ON public.push_subscriptions
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ── Scheduled Transactions ────────────────────────────────
DO $$ BEGIN
  CREATE TYPE payment_method_type AS ENUM (
    'cash', 'credit_card', 'debit_card', 'pix', 'transfer', 'boleto', 'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE scheduled_status_type AS ENUM (
    'pending', 'confirmed', 'cancelled', 'overdue'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE reminder_type_enum AS ENUM (
    'specific_time', 'all_day', 'range'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE tx_type AS ENUM ('income', 'expense');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.scheduled_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type tx_type NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  description TEXT,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL,

  -- Agendamento
  due_date DATE NOT NULL,
  due_time TIME,
  reminder_type reminder_type_enum NOT NULL DEFAULT 'all_day',
  reminder_time TIME,
  reminder_start_date DATE,
  reminder_end_date DATE,

  -- Forma de pagamento/recebimento
  payment_method payment_method_type DEFAULT 'other',
  installment_total INT DEFAULT 1 CHECK (installment_total >= 1),
  installment_number INT DEFAULT 1 CHECK (installment_number >= 1),
  total_amount DECIMAL(12,2),

  -- Status
  status scheduled_status_type NOT NULL DEFAULT 'pending',
  confirmed_at TIMESTAMPTZ,

  -- Extras
  notes TEXT,
  receipt_url TEXT,

  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),

  CONSTRAINT valid_range_dates CHECK (
    reminder_type != 'range' OR
    (reminder_start_date IS NOT NULL AND reminder_end_date IS NOT NULL)
  ),
  CONSTRAINT valid_installment CHECK (
    installment_number <= installment_total
  )
);

ALTER TABLE public.scheduled_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own schedules"
  ON public.scheduled_transactions
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ── Indexes ───────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_scheduled_due_date ON public.scheduled_transactions(due_date);
CREATE INDEX IF NOT EXISTS idx_scheduled_status ON public.scheduled_transactions(status);
CREATE INDEX IF NOT EXISTS idx_scheduled_user_status ON public.scheduled_transactions(user_id, status);
