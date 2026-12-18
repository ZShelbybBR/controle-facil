import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export const BLOCKED_MESSAGE =
  'Sua conta está bloqueada. Entre em contato com o suporte para mais informações.';

interface ProfileFlags {
  is_admin: boolean;
  is_blocked: boolean;
  plan: 'free' | 'premium';
  plan_expires_at: string | null;
}

interface AuthContextType {
  session: Session | null;
  user: { id: string; email: string; name?: string; avatar_url?: string } | null;
  loading: boolean;
  isAdmin: boolean;
  profile: ProfileFlags | null;
  refreshProfile: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileFlags | null>(null);
  // id do usuário cujo perfil já foi carregado (evita "piscar" a tela)
  const [profileFor, setProfileFor] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;

  const loadProfile = useCallback(async (id: string) => {
    // select('*') para não quebrar se o script supabase-admin.sql ainda não foi rodado
    const { data } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    const flags: ProfileFlags = {
      is_admin: data?.is_admin === true,
      is_blocked: data?.is_blocked === true,
      plan: data?.plan === 'premium' ? 'premium' : 'free',
      plan_expires_at: data?.plan_expires_at ?? null,
    };
    if (flags.is_blocked) {
      sessionStorage.setItem('cf-auth-message', BLOCKED_MESSAGE);
      setProfile(null);
      await supabase.auth.signOut();
      return;
    }
    setProfile(flags);
    setProfileFor(id);
  }, []);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setProfileFor(null);
      return;
    }
    loadProfile(userId).catch(() => {
      // se falhar, segue como usuário comum
      setProfileFor(userId);
    });
  }, [userId, loadProfile]);

  const profileLoading = !!userId && profileFor !== userId;

  const refreshProfile = useCallback(async () => {
    if (userId) await loadProfile(userId);
  }, [userId, loadProfile]);

  const user = session?.user
    ? {
        id: session.user.id,
        email: session.user.email || '',
        name: session.user.user_metadata?.name || session.user.email?.split('@')[0] || '',
        avatar_url: session.user.user_metadata?.avatar_url,
      }
    : null;

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      // Conta banida pelo painel admin
      if (/banned/i.test(error.message)) return { error: BLOCKED_MESSAGE };
      return { error: error.message };
    }
    return {};
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password });
    return { error: error?.message };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{
        session,
        user,
        loading: loading || profileLoading,
        isAdmin: profile?.is_admin === true,
        profile,
        refreshProfile,
        signIn,
        signUp,
        signOut,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
