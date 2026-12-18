-- ============================================================
-- ControleFácil - Painel Admin
-- Execute este script no SQL Editor do Supabase (uma vez).
-- Pode rodar de novo sem problema: ele não apaga dados.
-- ============================================================

-- 1. Novos campos no perfil de cada usuário
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS blocked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS admin_notes TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_plan_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_plan_check CHECK (plan IN ('free', 'premium'));
  END IF;
END $$;

-- 2. Função que diz se o usuário logado é admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_admin FROM public.profiles WHERE id = auth.uid()),
    FALSE
  );
$$;

-- 3. Proteção: um usuário comum NÃO pode mudar os próprios campos de
--    admin, plano ou bloqueio (senão qualquer um viraria admin/premium).
--    Só um admin, ou você pelo SQL Editor, pode mudar esses campos.
CREATE OR REPLACE FUNCTION public.protect_profile_admin_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- auth.uid() é NULL no SQL Editor / service role: liberado
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.is_admin := FALSE;
    NEW.is_blocked := FALSE;
    NEW.blocked_at := NULL;
    NEW.plan := 'free';
    NEW.plan_expires_at := NULL;
    NEW.admin_notes := NULL;
  ELSE
    NEW.is_admin := OLD.is_admin;
    NEW.is_blocked := OLD.is_blocked;
    NEW.blocked_at := OLD.blocked_at;
    NEW.plan := OLD.plan;
    NEW.plan_expires_at := OLD.plan_expires_at;
    NEW.admin_notes := OLD.admin_notes;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_admin_fields ON public.profiles;
CREATE TRIGGER protect_profile_admin_fields
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_admin_fields();

-- 4. Admin pode ver e editar todos os perfis
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles" ON public.profiles
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
CREATE POLICY "Admins can update all profiles" ON public.profiles
  FOR UPDATE USING (public.is_admin());

-- 5. Lista de usuários para o painel (com último acesso e contagens)
DROP FUNCTION IF EXISTS public.admin_list_users();
CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE (
  id UUID,
  email TEXT,
  full_name TEXT,
  created_at TIMESTAMPTZ,
  last_sign_in_at TIMESTAMPTZ,
  email_confirmed_at TIMESTAMPTZ,
  is_admin BOOLEAN,
  is_blocked BOOLEAN,
  blocked_at TIMESTAMPTZ,
  plan TEXT,
  plan_expires_at TIMESTAMPTZ,
  admin_notes TEXT,
  transactions_count BIGINT,
  wallets_count BIGINT,
  last_transaction_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso negado: apenas administradores';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    COALESCE(p.email, u.email::TEXT),
    p.full_name,
    COALESCE(p.created_at, u.created_at),
    u.last_sign_in_at,
    u.email_confirmed_at,
    p.is_admin,
    p.is_blocked,
    p.blocked_at,
    p.plan,
    p.plan_expires_at,
    p.admin_notes,
    (SELECT COUNT(*) FROM public.transactions t WHERE t.user_id = p.id),
    (SELECT COUNT(*) FROM public.wallets w WHERE w.user_id = p.id),
    (SELECT MAX(t.created_at) FROM public.transactions t WHERE t.user_id = p.id)
  FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  ORDER BY COALESCE(p.created_at, u.created_at) DESC;
END;
$$;

-- 6. Bloquear / desbloquear usuário
--    Além de marcar no perfil, bane o login no Supabase Auth, então a
--    pessoa não consegue entrar de novo (nem renovar a sessão).
CREATE OR REPLACE FUNCTION public.admin_set_user_blocked(target_user UUID, blocked BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso negado: apenas administradores';
  END IF;

  IF target_user = auth.uid() THEN
    RAISE EXCEPTION 'Você não pode bloquear a própria conta';
  END IF;

  UPDATE public.profiles
  SET is_blocked = blocked,
      blocked_at = CASE WHEN blocked THEN NOW() ELSE NULL END,
      updated_at = NOW()
  WHERE id = target_user;

  UPDATE auth.users
  SET banned_until = CASE WHEN blocked THEN 'infinity'::TIMESTAMPTZ ELSE NULL END
  WHERE id = target_user;
END;
$$;

-- 7. Editar dados do usuário (nome, plano, validade, anotações)
CREATE OR REPLACE FUNCTION public.admin_update_user(
  target_user UUID,
  new_full_name TEXT,
  new_plan TEXT,
  new_plan_expires_at TIMESTAMPTZ,
  new_admin_notes TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso negado: apenas administradores';
  END IF;

  IF new_plan NOT IN ('free', 'premium') THEN
    RAISE EXCEPTION 'Plano inválido: %', new_plan;
  END IF;

  UPDATE public.profiles
  SET full_name = new_full_name,
      plan = new_plan,
      plan_expires_at = CASE WHEN new_plan = 'premium' THEN new_plan_expires_at ELSE NULL END,
      admin_notes = NULLIF(TRIM(new_admin_notes), ''),
      updated_at = NOW()
  WHERE id = target_user;
END;
$$;

-- Só usuários logados podem chamar (e as funções conferem se é admin)
REVOKE ALL ON FUNCTION public.admin_list_users() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_user_blocked(UUID, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_update_user(UUID, TEXT, TEXT, TIMESTAMPTZ, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_blocked(UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_user(UUID, TEXT, TEXT, TIMESTAMPTZ, TEXT) TO authenticated;

-- ============================================================
-- 8. ÚLTIMO PASSO: torne SUA conta admin.
--    Troque o e-mail abaixo pelo e-mail com que você entra no app
--    e rode só esta linha (ou o script inteiro).
-- ============================================================
UPDATE public.profiles SET is_admin = TRUE WHERE email = 'SEU_EMAIL_AQUI';

-- Para conferir:
-- SELECT email, is_admin FROM public.profiles WHERE is_admin;
