import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import type { FixedExpensePayment } from '@/types';

interface UseFixedExpensePaymentsReturn {
  payments: FixedExpensePayment[];
  loading: boolean;
  error: string | null;
  getPaymentStatus: (categoryId: string, month: number, year: number) => {
    totalPaid: number;
    isFullPaid: boolean;
    isPartialPaid: boolean;
    lastPayment: FixedExpensePayment | null;
    payments: FixedExpensePayment[];
  };
  payExpense: (data: {
    category_id: string;
    month: number;
    year: number;
    amount_paid: number;
    total_due: number | null;
    wallet_id: string | null;
    receipt_url?: string | null;
    notes?: string | null;
    is_full_payment?: boolean;
  }) => Promise<void>;
  fetchPayments: () => Promise<void>;
}

export function useFixedExpensePayments(_month?: number, _year?: number): UseFixedExpensePaymentsReturn {
  const { user } = useAuth();

  const [payments, setPayments] = useState<FixedExpensePayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPayments = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error: err } = await supabase
        .from('fixed_expense_payments')
        .select('*, category:categories(*), wallet:wallets(*)')
        .eq('user_id', user.id)
        .order('paid_at', { ascending: false });

      if (err) throw err;
      setPayments(data as FixedExpensePayment[]);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar pagamentos');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const getPaymentStatus = useCallback(
    (categoryId: string, month: number, year: number) => {
      const catPayments = payments.filter(
        (p) => p.category_id === categoryId && p.month === month && p.year === year,
      );
      const totalPaid = catPayments.reduce((sum, p) => sum + Number(p.amount_paid), 0);
      const hasFullPayment = catPayments.some((p) => p.is_full_payment);
      return {
        totalPaid,
        isFullPaid: hasFullPayment,
        isPartialPaid: !hasFullPayment && totalPaid > 0,
        lastPayment: catPayments.length > 0 ? catPayments[0] : null,
        payments: catPayments,
      };
    },
    [payments],
  );

  const payExpense = useCallback(
    async (data: {
      category_id: string;
      month: number;
      year: number;
      amount_paid: number;
      total_due: number | null;
      wallet_id: string | null;
      receipt_url?: string | null;
      notes?: string | null;
      is_full_payment?: boolean;
    }) => {
      if (!user) throw new Error('Usuário não autenticado');

      const { error: err } = await supabase.from('fixed_expense_payments').insert({
        category_id: data.category_id,
        user_id: user.id,
        month: data.month,
        year: data.year,
        amount_paid: data.amount_paid,
        total_due: data.total_due,
        wallet_id: data.wallet_id,
        receipt_url: data.receipt_url || null,
        notes: data.notes || null,
        is_full_payment: data.is_full_payment || false,
      });

      if (err) throw err;
      await fetchPayments();
    },
    [user, fetchPayments],
  );

  return {
    payments,
    loading,
    error,
    getPaymentStatus,
    payExpense,
    fetchPayments,
  };
}
