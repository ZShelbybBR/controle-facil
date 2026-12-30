-- ============================================================
-- FIX: "new row violates row-level security policy" ao PAGAR
-- agendamento (despesa fixa). A tabela schedule_payments tinha
-- RLS habilitado mas faltava a política de INSERT (e update/delete).
-- Rodar uma única vez no SQL Editor do Supabase.
-- ============================================================

ALTER TABLE public.schedule_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "schedule_payments_select" ON public.schedule_payments;
DROP POLICY IF EXISTS "schedule_payments_insert" ON public.schedule_payments;
DROP POLICY IF EXISTS "schedule_payments_update" ON public.schedule_payments;
DROP POLICY IF EXISTS "schedule_payments_delete" ON public.schedule_payments;
DROP POLICY IF EXISTS "schedule_payments_owner" ON public.schedule_payments;

CREATE POLICY "schedule_payments_select" ON public.schedule_payments
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "schedule_payments_insert" ON public.schedule_payments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "schedule_payments_update" ON public.schedule_payments
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "schedule_payments_delete" ON public.schedule_payments
  FOR DELETE USING (auth.uid() = user_id);