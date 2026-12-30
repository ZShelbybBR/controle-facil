import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, setRememberMe } from '@/lib/supabase';

export { supabase };

export const BLOCKED_MESSAGE =
  'Sua conta está bloqueada. Entre em contato com o suporte para mais informações.';


interface AuthContextType {
  session: Session | null;
  user: { id: string; email: string; name?: string; avatar_url?: string } | null;
  loading: boolean;
  /** Admin flag from profiles.is_admin (set by migration 012) */
  isAdmin: boolean;
  signIn: (email: string, password: string, remember?: boolean) => Promise<{ error?: string }>;
  signUp: (email: string, password: string) => Promise<{ error?: string }>;
  signInWithGoogle: (remember?: boolean) => Promise<{ error?: string }>;
  signInWithDrive: () => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  // id of the user whose profile flags were loaded (avoids a flash of content)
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

  const loadProfileFlags = useCallback(async (id: string) => {
    // select('*') so it still works before migration 012 adds the columns
    const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    if (error) console.error('[useAuth] profile flags error:', error);
    if (data?.is_blocked === true) {
      sessionStorage.setItem('cf-auth-message', BLOCKED_MESSAGE);
      setIsAdmin(false);
      await supabase.auth.signOut();
      return;
    }
    setIsAdmin(data?.is_admin === true);
    setProfileFor(id);
  }, []);

  useEffect(() => {
    if (!userId) {
      setIsAdmin(false);
      setProfileFor(null);
      return;
    }
    loadProfileFlags(userId).catch((err) => {
      console.error('[useAuth] profile flags failed:', err);
      setProfileFor(userId); // carry on as a regular user
    });
  }, [userId, loadProfileFlags]);

  const profileLoading = !!userId && profileFor !== userId;

  const user = session?.user
    ? {
        id: session.user.id,
        email: session.user.email || '',
        name: session.user.user_metadata?.name || session.user.email?.split('@')[0] || '',
        avatar_url: session.user.user_metadata?.avatar_url,
      }
    : null;

  const signIn = async (email: string, password: string, remember = true) => {
    setRememberMe(remember);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error && /banned/i.test(error.message)) return { error: BLOCKED_MESSAGE };
    return { error: error?.message };
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password });
    return { error: error?.message };
  };

  const signInWithGoogle = async (remember = true) => {
    setRememberMe(remember);
    const origin = window.location.origin;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${origin}/dashboard`,
      },
    });
    return { error: error?.message };
  };

  const signInWithDrive = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/settings`,
        scopes: 'https://www.googleapis.com/auth/drive.file',
      },
    });
    return { error: error?.message };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ session, user, loading: loading || profileLoading, isAdmin, signIn, signUp, signInWithGoogle, signInWithDrive, signOut }}>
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
