-- ═══════════════════════════════════════════════════════════
-- MIGRAÇÃO #13 — Correções de segurança + webhook da Lastlink
-- Execute no SQL Editor do Supabase. Pode rodar mais de uma vez.
-- ═══════════════════════════════════════════════════════════

-- 1) FALHA: admin_update_user_plan podia ser chamada por qualquer pessoa
--    (até sem login) e trocar o plano de qualquer e-mail. Agora só o
--    SQL Editor / service role consegue. O webhook usa a função nova abaixo.
DO $$
BEGIN
  IF to_regprocedure('public.admin_update_user_plan(text, text, timestamptz)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.admin_update_user_plan(TEXT, TEXT, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
  END IF;
END $$;

-- 2) FALHA: as funções de plano mostravam plano e contagem de transações
--    de QUALQUER usuário. Agora cada um só vê os próprios dados (ou admin).
CREATE OR REPLACE FUNCTION public.get_monthly_transaction_count(p_user_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_user_id IS DISTINCT FROM auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  RETURN (
    SELECT COUNT(*)::INTEGER FROM public.transactions
    WHERE user_id = p_user_id
      AND date >= date_trunc('month', CURRENT_DATE)
      AND date < date_trunc('month', CURRENT_DATE) + INTERVAL '1 month'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.can_create_transaction(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_plan TEXT;
  v_expires TIMESTAMPTZ;
  v_count INTEGER;
BEGIN
  IF p_user_id IS DISTINCT FROM auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  SELECT plan_type, plan_expires_at INTO v_plan, v_expires FROM public.profiles WHERE id = p_user_id;
  IF v_plan IS NOT NULL AND v_plan <> 'free' AND v_expires IS NOT NULL AND v_expires < NOW() THEN
    v_plan := 'free';
  END IF;
  v_count := public.get_monthly_transaction_count(p_user_id);
  IF v_plan = 'premium' THEN RETURN TRUE; END IF;
  IF v_plan = 'pro' THEN RETURN v_count < 50; END IF;
  RETURN v_count < 10;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_user_plan(p_user_id UUID)
RETURNS TABLE(plan_type TEXT, plan_expires_at TIMESTAMPTZ, transaction_count INTEGER, transaction_limit INTEGER)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_user_id IS DISTINCT FROM auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  RETURN QUERY
  SELECT p.plan_type, p.plan_expires_at,
    public.get_monthly_transaction_count(p_user_id),
    CASE COALESCE(p.plan_type, 'free') WHEN 'premium' THEN -1 WHEN 'pro' THEN 50 ELSE 10 END
  FROM public.profiles p WHERE p.id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_monthly_transaction_count(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_create_transaction(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_user_plan(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_monthly_transaction_count(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_create_transaction(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_plan(UUID) TO authenticated;

-- 3) Histórico dos avisos da Lastlink (só admin vê no banco)
CREATE TABLE IF NOT EXISTS public.lastlink_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event TEXT,
  email TEXT,
  plan_type TEXT,
  action TEXT,
  result JSONB,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.lastlink_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins can view lastlink events" ON public.lastlink_events;
CREATE POLICY "Admins can view lastlink events" ON public.lastlink_events
  FOR SELECT USING (public.is_admin());

-- 4) Função chamada pelo site (/api/lastlink) quando a Lastlink avisa
--    um pagamento/cancelamento. Só funciona com a senha secreta do
--    webhook (aqui fica apenas a "impressão digital" dela, não a senha).
CREATE OR REPLACE FUNCTION public.lastlink_apply_plan(
  p_secret TEXT,
  p_event TEXT,
  p_email TEXT,
  p_action TEXT,        -- 'activate' | 'cancel' | 'ignore'
  p_plan_type TEXT,     -- 'pro' | 'premium' (para activate)
  p_expires_at TIMESTAMPTZ,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user UUID;
  v_old TEXT;
  v_result JSONB;
BEGIN
  IF p_secret IS NULL
     OR encode(sha256(convert_to(p_secret, 'UTF8')), 'hex') <> '2cd2d7f62d51e02d5cc03c380ddff9b3144d1b5b255676cf66e9aead12613788' THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  SELECT id, plan_type INTO v_user, v_old
  FROM public.profiles WHERE lower(email) = lower(trim(p_email)) LIMIT 1;

  IF p_action = 'ignore' THEN
    v_result := jsonb_build_object('success', true, 'action', 'ignore');
  ELSIF v_user IS NULL THEN
    v_result := jsonb_build_object('success', false, 'error', 'Usuário não encontrado');
  ELSIF p_action = 'activate' THEN
    IF p_plan_type NOT IN ('pro', 'premium') THEN
      RAISE EXCEPTION 'Plano inválido: %', p_plan_type;
    END IF;
    UPDATE public.profiles
    SET plan_type = p_plan_type, plan_expires_at = p_expires_at, updated_at = NOW()
    WHERE id = v_user;
    v_result := jsonb_build_object('success', true, 'action', 'activate', 'old_plan', v_old, 'new_plan', p_plan_type);
  ELSIF p_action = 'cancel' THEN
    -- só rebaixa se o cancelamento é do plano que a pessoa tem
    IF p_plan_type IS NULL OR p_plan_type = v_old THEN
      UPDATE public.profiles SET plan_type = 'free', plan_expires_at = NULL, updated_at = NOW() WHERE id = v_user;
      v_result := jsonb_build_object('success', true, 'action', 'cancel', 'old_plan', v_old);
    ELSE
      v_result := jsonb_build_object('success', true, 'action', 'ignore', 'reason', 'plano diferente do atual');
    END IF;
  ELSE
    RAISE EXCEPTION 'Ação inválida: %', p_action;
  END IF;

  INSERT INTO public.lastlink_events (event, email, plan_type, action, result, payload)
  VALUES (p_event, p_email, p_plan_type, p_action, v_result, p_payload);

  DELETE FROM public.lastlink_events WHERE created_at < NOW() - INTERVAL '180 days';
  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.lastlink_apply_plan(TEXT, TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lastlink_apply_plan(TEXT, TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ, JSONB) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
