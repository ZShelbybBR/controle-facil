import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { AdminUser, PlanType } from '@/types';

export interface AdminUserUpdate {
  full_name: string;
  plan_type: PlanType;
  plan_expires_at: string | null;
  admin_notes: string;
}

function friendlyError(message: string) {
  if (/admin_list_users|admin_update_user|admin_set_user_blocked|Could not find the function|does not exist/i.test(message)) {
    return 'O banco ainda não está preparado para o painel admin. Rode o arquivo supabase/migrations/012_admin_panel.sql no SQL Editor do Supabase.';
  }
  if (/Acesso negado/i.test(message)) {
    return 'Sua conta não é admin. Rode a última linha do 012_admin_panel.sql com o seu e-mail.';
  }
  return message;
}

export function useAdminUsers() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase.rpc('admin_list_users');
    if (error) {
      console.error('[useAdminUsers] fetch error:', error);
      setError(friendlyError(error.message));
    } else {
      setUsers(
        ((data ?? []) as AdminUser[]).map((u) => ({
          ...u,
          plan_type: (['free', 'pro', 'premium'].includes(u.plan_type) ? u.plan_type : 'free') as PlanType,
          transactions_count: Number(u.transactions_count ?? 0),
          transactions_this_month: Number(u.transactions_this_month ?? 0),
          wallets_count: Number(u.wallets_count ?? 0),
        }))
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const setBlocked = useCallback(async (userId: string, blocked: boolean) => {
    const { error } = await supabase.rpc('admin_set_user_blocked', { target_user: userId, blocked });
    if (error) {
      console.error('[useAdminUsers] block error:', error);
      throw new Error(friendlyError(error.message));
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId ? { ...u, is_blocked: blocked, blocked_at: blocked ? new Date().toISOString() : null } : u
      )
    );
  }, []);

  const updateUser = useCallback(async (userId: string, update: AdminUserUpdate) => {
    const expires = update.plan_type === 'free' ? null : update.plan_expires_at;
    const { error } = await supabase.rpc('admin_update_user', {
      target_user: userId,
      new_full_name: update.full_name.trim(),
      new_plan_type: update.plan_type,
      new_plan_expires_at: expires,
      new_admin_notes: update.admin_notes,
    });
    if (error) {
      console.error('[useAdminUsers] update error:', error);
      throw new Error(friendlyError(error.message));
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? {
              ...u,
              full_name: update.full_name.trim(),
              plan_type: update.plan_type,
              plan_expires_at: expires,
              admin_notes: update.admin_notes.trim() || null,
            }
          : u
      )
    );
  }, []);

  return { users, loading, error, fetchUsers, setBlocked, updateUser };
}
