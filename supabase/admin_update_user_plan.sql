-- Funcao segura para webhook atualizar planos (SECURITY DEFINER = bypass RLS)
CREATE OR REPLACE FUNCTION public.admin_update_user_plan(
  p_email TEXT,
  p_plan_type TEXT,
  p_expires_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_old_plan TEXT;
BEGIN
  SELECT id, plan_type INTO v_user_id, v_old_plan
  FROM public.profiles
  WHERE email = p_email;

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'User not found',
      'email', p_email
    );
  END IF;

  UPDATE public.profiles
  SET
    plan_type = p_plan_type,
    plan_expires_at = COALESCE(p_expires_at, plan_expires_at)
  WHERE id = v_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'user_id', v_user_id,
    'email', p_email,
    'old_plan', v_old_plan,
    'new_plan', p_plan_type,
    'expires_at', p_expires_at
  );
END;
$$;
