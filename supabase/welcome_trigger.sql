-- Trigger para enviar email de boas-vindas ao criar perfil
-- Usa pg_net (ja disponivel no Supabase)
CREATE OR REPLACE FUNCTION public.on_profile_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM
    net.http_post(
      url := 'https://controle-facil-lilac.vercel.app/api/welcome',
      headers := jsonb_build_object(
        'Content-Type', 'application/json'
      ),
      body := jsonb_build_object(
        'email', NEW.email,
        'name', COALESCE(NEW.full_name, split_part(NEW.email, '@', 1))
      )::text
    );
  RETURN NEW;
END;
$$;

-- Recriar trigger (se ja existir, substitui)
DROP TRIGGER IF EXISTS on_profile_created ON public.profiles;
CREATE TRIGGER on_profile_created
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.on_profile_created();
