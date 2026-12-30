import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { ScheduledTransaction, PaymentMethod, ReminderType, ScheduleStatus, SchedulePayment } from '@/types';

interface ScheduleFormData {
  type: 'income' | 'expense';
  amount: number;
  description?: string;
  category_id?: string | null;
  wallet_id?: string | null;
  due_date: string;
  due_time?: string | null;
  is_recurring?: boolean;
  reminder_type: ReminderType;
  reminder_time?: string | null;
  reminder_start_date?: string | null;
  reminder_end_date?: string | null;
  payment_method: PaymentMethod;
  installment_total: number;
  installment_number: number;
  total_amount: number;
  notes: string;
  receipt_url?: string;
  [key: string]: any;
}

export function useScheduledTransactions() {
  const [schedules, setSchedules] = useState<ScheduledTransaction[]>([]);
  const [payments, setPayments] = useState<SchedulePayment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSchedules = useCallback(async (filters?: { status?: ScheduleStatus; type?: 'income' | 'expense' }) => {
    setLoading(true);
    setError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      let query = supabase
        .from('scheduled_transactions')
        .select('*, category:categories(*), wallet:wallets(*)')
        .eq('user_id', user.id)
        .order('due_date', { ascending: true });
      if (filters?.status) query = query.eq('status', filters.status);
      if (filters?.type) query = query.eq('type', filters.type);
      const { data, error: err } = await query;
      if (err) throw err;
      setSchedules((data ?? []) as ScheduledTransaction[]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPayments = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error: err } = await supabase
        .from('schedule_payments')
        .select('*, wallet:wallets(*)')
        .eq('user_id', user.id)
        .order('paid_at', { ascending: false });
      if (err) throw err;
      setPayments((data ?? []) as SchedulePayment[]);
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchSchedules(), fetchPayments()]);
  }, [fetchSchedules, fetchPayments]);

  const createSchedule = useCallback(async (data: ScheduleFormData) => {
    setLoading(true);
    setError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { data: created, error: err } = await supabase
        .from('scheduled_transactions')
        .insert({
          ...data,
          user_id: user.id,
          status: 'pending',
          description: data.description || 'Sem descrição',
        })
        .select('*, category:categories(*), wallet:wallets(*)')
        .single();
      if (err) throw err;
      setSchedules((prev) => [...prev, created as ScheduledTransaction]);
      return created as ScheduledTransaction;
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateSchedule = useCallback(async (id: string, data: Partial<ScheduleFormData & { status: ScheduleStatus }>) => {
    try {
      const { data: updated, error: err } = await supabase
        .from('scheduled_transactions')
        .update({
          ...data,
          description: data.description || 'Sem descrição',
        })
        .eq('id', id)
        .select('*, category:categories(*), wallet:wallets(*)')
        .single();
      if (err) throw err;
      setSchedules((prev) => prev.map((s) => (s.id === id ? (updated as ScheduledTransaction) : s)));
      return updated as ScheduledTransaction;
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  }, []);

  const updateWalletBalance = async (walletId: string, amountChange: number) => {
    // Fetch + update direto (mesmo padrão do useTransactions) — sem RPC que pode travar
    const { data: wallet } = await supabase
      .from('wallets')
      .select('balance')
      .eq('id', walletId)
      .single();
    if (wallet) {
      const newBalance = (wallet.balance || 0) + amountChange;
      const { error: upErr } = await supabase
        .from('wallets')
        .update({ balance: newBalance })
        .eq('id', walletId);
      if (upErr) throw upErr;
    }
  };

  /**
   * Paga um agendamento com a carteira ESCOLHIDA na hora.
   * Fluxo seguro (PITFALL #7):
   * 1. Cria transação real (category_id + wallet_id da carteira escolhida)
   * 2. Debita EXATAMENTE dessa carteira (fetch balance + update)
   * 3. Registra pagamento em schedule_payments (month/year)
   */
  const paySchedule = useCallback(async (id: string, amount: number, walletId: string, receiptUrl?: string | null) => {
    if (!walletId) throw new Error('Selecione a conta para pagar');
    if (!amount || amount <= 0) throw new Error('Informe um valor válido');

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Usuário não autenticado');

    // 0. Busca agendamento completo
    const { data: schedule, error: fetchErr } = await supabase
      .from('scheduled_transactions')
      .select('*')
      .eq('id', id)
      .single();
    if (fetchErr || !schedule) throw fetchErr || new Error('Agendamento não encontrado');

    const amountNum = Number(amount);
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();
    const isFullPayment = amountNum >= Number(schedule.amount);
    const description = `${schedule.description || 'Pagamento'} (agendamento${schedule.is_recurring ? ' recorrente' : ''})`;

    try {
      // 1. Cria transação real (com comprovante se anexado)
      const { error: txErr } = await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
          type: schedule.type,
          amount: amountNum,
          category_id: schedule.category_id,
          wallet_id: walletId,
          description,
          date: new Date().toISOString().split('T')[0],
          is_recurring: !!schedule.is_recurring,
          receipt_url: receiptUrl || null,
        });
      if (txErr) {
        console.error('[paySchedule] Erro ao criar transação:', txErr);
        throw txErr;
      }

      // 2. Debita da carteira ESCOLHIDA
      const balanceChange = schedule.type === 'income' ? amountNum : -amountNum;
      await updateWalletBalance(walletId, balanceChange);

      // 3. Registra pagamento mensal
      const { error: payErr } = await supabase
        .from('schedule_payments')
        .insert({
          schedule_id: id,
          user_id: user.id,
          month,
          year,
          amount_paid: amountNum,
          total_due: schedule.amount,
          wallet_id: walletId,
          is_full_payment: isFullPayment,
        });
      if (payErr) {
        console.error('[paySchedule] Erro ao registrar pagamento:', payErr);
        throw payErr;
      }

      // 4. Se é única e pagou tudo → status confirmed
      if (!schedule.is_recurring && isFullPayment) {
        const { error: stErr } = await supabase
          .from('scheduled_transactions')
          .update({ status: 'confirmed', confirmed_at: new Date().toISOString() })
          .eq('id', id);
        if (stErr) {
          console.error('[paySchedule] Erro ao atualizar status:', stErr);
          throw stErr;
        }
      }

      // 5. Guarda o último comprovante no agendamento (pra "Ver informações")
      if (receiptUrl) {
        const { error: recErr } = await supabase
          .from('scheduled_transactions')
          .update({ receipt_url: receiptUrl })
          .eq('id', id);
        if (recErr) console.error('[paySchedule] Erro ao salvar comprovante no agendamento:', recErr);
      }

      await refreshAll();
      return { isFullPayment, amountPaid: amountNum };
    } catch (err: any) {
      console.error('[paySchedule] Erro no pagamento:', err);
      throw err;
    }
  }, [refreshAll]);

  const confirmSchedule = useCallback(async (id: string) => {
    // Mantido para compatibilidade — paga com a carteira do agendamento
    const { data: schedule, error: fetchErr } = await supabase
      .from('scheduled_transactions')
      .select('*')
      .eq('id', id)
      .single();
    if (fetchErr || !schedule) throw fetchErr || new Error('Schedule not found');
    if (!schedule.wallet_id) throw new Error('Defina uma conta no agendamento ou use Pagar');

    return paySchedule(id, Number(schedule.amount), schedule.wallet_id);
  }, [paySchedule]);

  const cancelSchedule = useCallback(async (id: string) => {
    try {
      const { data: updated, error: err } = await supabase
        .from('scheduled_transactions')
        .update({ status: 'cancelled' })
        .eq('id', id)
        .select('*, category:categories(*)')
        .single();
      if (err) throw err;
      setSchedules((prev) => prev.map((s) => (s.id === id ? (updated as ScheduledTransaction) : s)));
      return updated as ScheduledTransaction;
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  }, []);

  const deleteSchedule = useCallback(async (id: string) => {
    try {
      await supabase.from('scheduled_transactions').delete().eq('id', id);
      setSchedules((prev) => prev.filter((s) => s.id !== id));
      setPayments((prev) => prev.filter((p) => p.schedule_id !== id));
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  }, []);

  /** Status de pagamento de um agendamento no mês/ano informado */
  const getPaymentStatus = useCallback(
    (scheduleId: string, month: number, year: number) => {
      const monthPayments = payments.filter(
        (p) => p.schedule_id === scheduleId && p.month === month && p.year === year,
      );
      const totalPaid = monthPayments.reduce((sum, p) => sum + Number(p.amount_paid), 0);
      const hasFull = monthPayments.some((p) => p.is_full_payment);
      return {
        totalPaid,
        isFullPaid: hasFull,
        isPartialPaid: !hasFull && totalPaid > 0,
        lastPayment: monthPayments.length > 0 ? monthPayments[0] : null,
        payments: monthPayments,
      };
    },
    [payments],
  );

  return {
    schedules, payments, loading, error,
    fetchSchedules, fetchPayments, refreshAll, createSchedule, updateSchedule,
    paySchedule, confirmSchedule, cancelSchedule, deleteSchedule, getPaymentStatus,
  };
}