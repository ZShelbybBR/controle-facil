import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

interface PlanInfo {
  planType: string;
  planExpiresAt: string | null;
  transactionCount: number;
  transactionLimit: number; // -1 = ilimitado
  loading: boolean;
  error: string | null;
}

const PLAN_LIMITS: Record<string, number> = {
  free: 10,
  pro: 50,
  premium: -1,
};

export function usePlan(userId: string | undefined) {
  const [plan, setPlan] = useState<PlanInfo>({
    planType: 'free',
    planExpiresAt: null,
    transactionCount: 0,
    transactionLimit: 10,
    loading: true,
    error: null,
  });

  const fetchPlan = useCallback(async () => {
    if (!userId) {
      setPlan((p) => ({ ...p, loading: false }));
      return;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('plan_type, plan_expires_at')
        .eq('id', userId)
        .single();

      if (error) throw error;

      // an expired paid plan falls back to free
      const expired = !!data?.plan_expires_at && new Date(data.plan_expires_at) < new Date();
      const planType = expired ? 'free' : data?.plan_type || 'free';
      const limit = PLAN_LIMITS[planType] ?? 10;

      // Contar transacoes do mes
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();

      const { count, error: countError } = await supabase
        .from('transactions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .gte('date', monthStart)
        .lt('date', monthEnd);

      if (countError) throw countError;

      setPlan({
        planType,
        planExpiresAt: data?.plan_expires_at || null,
        transactionCount: count || 0,
        transactionLimit: limit,
        loading: false,
        error: null,
      });
    } catch (err) {
      setPlan((p) => ({
        ...p,
        loading: false,
        error: err instanceof Error ? err.message : 'Erro ao carregar plano',
      }));
    }
  }, [userId]);

  useEffect(() => {
    fetchPlan();
  }, [fetchPlan]);

  const canCreateTransaction = plan.transactionLimit === -1 || plan.transactionCount < plan.transactionLimit;
  const remainingTransactions = plan.transactionLimit === -1 ? -1 : plan.transactionLimit - plan.transactionCount;
  const isFree = plan.planType === 'free' || plan.planType === null;

  const refresh = useCallback(() => {
    setPlan((p) => ({ ...p, loading: true }));
    fetchPlan();
  }, [fetchPlan]);

  return {
    ...plan,
    canCreateTransaction,
    remainingTransactions,
    isFree,
    refresh,
  };
}
