import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { AdminUser, UserPlan } from '@/types';

export interface AdminUserUpdate {
  full_name: string;
  plan: UserPlan;
  plan_expires_at: string | null;
  admin_notes: string;
}

function friendlyError(message: string) {
  if (/admin_list_users|function .* does not exist|Could not find the function/i.test(message)) {
    return 'O banco ainda não está preparado para o painel admin. Rode o arquivo supabase-admin.sql no SQL Editor do Supabase.';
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
      setError(friendlyError(error.message));
    } else {
      setUsers(
        ((data ?? []) as AdminUser[]).map((u) => ({
          ...u,
          transactions_count: Number(u.transactions_count ?? 0),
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
    const { error } = await supabase.rpc('admin_set_user_blocked', {
      target_user: userId,
      blocked,
    });
    if (error) throw new Error(friendlyError(error.message));
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? { ...u, is_blocked: blocked, blocked_at: blocked ? new Date().toISOString() : null }
          : u
      )
    );
  }, []);

  const updateUser = useCallback(async (userId: string, update: AdminUserUpdate) => {
    const { error } = await supabase.rpc('admin_update_user', {
      target_user: userId,
      new_full_name: update.full_name.trim(),
      new_plan: update.plan,
      new_plan_expires_at: update.plan === 'premium' ? update.plan_expires_at : null,
      new_admin_notes: update.admin_notes,
    });
    if (error) throw new Error(friendlyError(error.message));
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? {
              ...u,
              full_name: update.full_name.trim(),
              plan: update.plan,
              plan_expires_at: update.plan === 'premium' ? update.plan_expires_at : null,
              admin_notes: update.admin_notes.trim() || null,
            }
          : u
      )
    );
  }, []);

  return { users, loading, error, fetchUsers, setBlocked, updateUser };
}
