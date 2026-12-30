import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { Goal } from '@/types';

interface UseGoalsState {
  goals: Goal[];
  loading: boolean;
  error: string | null;
}

export function useGoals() {
  const [state, setState] = useState<UseGoalsState>({
    goals: [],
    loading: false,
    error: null,
  });

  const fetchGoals = useCallback(async (month?: number, year?: number) => {
    setState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const now = new Date();
      const targetMonth = month ?? now.getMonth() + 1;
      const targetYear = year ?? now.getFullYear();

      const { data, error } = await supabase
        .from('goals')
        .select('*, wallet:wallets(name, color, icon)')
        .eq('user_id', user.id)
        .eq('month', targetMonth)
        .eq('year', targetYear)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setState({ goals: (data ?? []) as Goal[], loading: false, error: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch goals';
      setState((prev) => ({ ...prev, loading: false, error: message }));
    }
  }, []);

  const createGoal = useCallback(
    async (data: Omit<Goal, 'id' | 'created_at' | 'updated_at' | 'wallet' | 'user_id'>) => {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('User not authenticated');

        // Check max 3 goals per month
        const { count, error: countError } = await supabase
          .from('goals')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .eq('month', data.month)
          .eq('year', data.year);

        if (countError) throw countError;
        if (count && count >= 3) {
          throw new Error('Você já atingiu o limite de 3 metas por mês');
        }

        const { data: newGoal, error } = await supabase
          .from('goals')
          .insert({ ...data, user_id: user.id })
          .select('*, wallet:wallets(name, color, icon)')
          .single();

        if (error) throw error;
        setState((prev) => ({
          goals: [...prev.goals, newGoal as Goal],
          loading: false,
          error: null,
        }));
        return newGoal as Goal;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create goal';
        setState((prev) => ({ ...prev, loading: false, error: message }));
        throw err;
      }
    },
    []
  );

  const updateGoal = useCallback(
    async (id: string, data: Partial<Omit<Goal, 'id' | 'created_at' | 'updated_at' | 'wallet'>>) => {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      try {
        const { data: updated, error } = await supabase
          .from('goals')
          .update({ ...data, updated_at: new Date().toISOString() })
          .eq('id', id)
          .select('*, wallet:wallets(name, color, icon)')
          .single();

        if (error) throw error;
        setState((prev) => ({
          goals: prev.goals.map((g) => (g.id === id ? (updated as Goal) : g)),
          loading: false,
          error: null,
        }));
        return updated as Goal;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update goal';
        setState((prev) => ({ ...prev, loading: false, error: message }));
        throw err;
      }
    },
    []
  );

  const deleteGoal = useCallback(async (id: string) => {
    setState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const { error } = await supabase.from('goals').delete().eq('id', id);
      if (error) throw error;
      setState((prev) => ({
        goals: prev.goals.filter((g) => g.id !== id),
        loading: false,
        error: null,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete goal';
      setState((prev) => ({ ...prev, loading: false, error: message }));
      throw err;
    }
  }, []);

  return {
    goals: state.goals,
    loading: state.loading,
    error: state.error,
    fetchGoals,
    createGoal,
    updateGoal,
    deleteGoal,
  };
}
