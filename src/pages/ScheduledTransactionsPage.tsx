import { usePrivacy } from '@/hooks/usePrivacy';
import { useState, useEffect, useMemo } from 'react';
import { useScheduledTransactions } from '@/hooks/useScheduledTransactions';
import { useTransactions } from '@/hooks/useTransactions';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { ScheduleForm } from '@/components/scheduled/ScheduleForm';
import type { ScheduleFormData } from '@/components/scheduled/ScheduleForm';
import { ScheduleCard } from '@/components/scheduled/ScheduleCard';
import { PayScheduleDialog } from '@/components/scheduled/PayScheduleDialog';
import { ScheduleDetailDialog } from '@/components/scheduled/ScheduleDetailDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { PlanBanner } from '@/components/PlanBanner';
import { formatCurrency } from '@/lib/utils';
import type { ScheduledTransaction } from '@/types';

type FilterTab = 'all' | 'pending' | 'paid' | 'recurring' | 'single';

export default function ScheduledTransactionsPage() {
  usePrivacy(); // re-render when the eye button hides/shows values
  const {
    schedules, payments, loading, refreshAll, createSchedule, updateSchedule,
    paySchedule, deleteSchedule, getPaymentStatus,
  } = useScheduledTransactions();
  const { transactions, fetchTransactions } = useTransactions();
  const { subscribed, subscribe, unsubscribe, loading: pushLoading } = usePushNotifications();

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const [tab, setTab] = useState<FilterTab>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduledTransaction | null>(null);
  const [paying, setPaying] = useState<ScheduledTransaction | null>(null);
  const [details, setDetails] = useState<ScheduledTransaction | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pushGuideOpen, setPushGuideOpen] = useState(false);

  useEffect(() => {
    refreshAll();
    fetchTransactions();
  }, []);

  // Status de pagamento do mês atual por agendamento
  const paidMap = useMemo(() => {
    const m: Record<string, { totalPaid: number; isFullPaid: boolean; isPartialPaid: boolean }> = {};
    for (const s of schedules) {
      m[s.id] = getPaymentStatus(s.id, currentMonth, currentYear);
    }
    return m;
  }, [schedules, currentMonth, currentYear, getPaymentStatus]);

  const totals = useMemo(() => {
    let total = 0;
    let paid = 0;
    for (const s of schedules) {
      if (s.type !== 'expense') continue;
      total += Number(s.amount);
      paid += paidMap[s.id]?.totalPaid || 0;
    }
    return { total, paid, remaining: Math.max(total - paid, 0) };
  }, [schedules, paidMap]);

  const filtered = schedules.filter((s) => {
    const info = paidMap[s.id];
    if (tab === 'pending') return !info?.isFullPaid;
    if (tab === 'paid') return info?.isFullPaid;
    if (tab === 'recurring') return s.is_recurring;
    if (tab === 'single') return !s.is_recurring;
    return true;
  });

  const pendingCount = schedules.filter((s) => s.type === 'expense' && !paidMap[s.id]?.isFullPaid).length;

  const handleCreate = async (data: ScheduleFormData) => {
    setSaving(true);
    setSubmitError(null);
    try {
      await createSchedule(data);
      setCreateOpen(false);
    } catch (err: any) {
      setSubmitError(err?.message || 'Erro ao criar despesa');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async (data: ScheduleFormData) => {
    if (!editing) return;
    setSaving(true);
    setSubmitError(null);
    try {
      await updateSchedule(editing.id, data);
      setEditing(null);
    } catch (err: any) {
      setSubmitError(err?.message || 'Erro ao editar');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const s = schedules.find((x) => x.id === id);
    if (!window.confirm(`Apagar "${s?.description || 'esta despesa'}"? Essa ação não pode ser desfeita.`)) return;
    try {
      await deleteSchedule(id);
    } catch (err: any) {
      alert(err?.message || 'Erro ao apagar');
    }
  };

  const handlePay = async (scheduleId: string, amount: number, walletId: string, receiptUrl?: string | null) => {
    setSubmitError(null);
    await paySchedule(scheduleId, amount, walletId, receiptUrl);
  };

  const tabs: { key: FilterTab; label: string }[] = [
    { key: 'all', label: 'Todas' },
    { key: 'pending', label: `Pendentes${pendingCount > 0 ? ` (${pendingCount})` : ''}` },
    { key: 'paid', label: 'Pagas' },
    { key: 'recurring', label: 'Recorrentes' },
    { key: 'single', label: 'Únicas' },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <PlanBanner />

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">🔁 Despesas Fixas</h1>
          <p className="text-sm text-muted-foreground">
            Despesas únicas e recorrentes com pagamento por conta
          </p>
        </div>
        <div className="flex gap-2">
          {!subscribed ? (
            <Button variant="outline" size="sm" onClick={() => setPushGuideOpen(true)} disabled={pushLoading}>
              🔔 Ativar Notificações
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={unsubscribe} disabled={pushLoading}>
              🔕 Desativar Notificações
            </Button>
          )}
          <Button onClick={() => setCreateOpen(true)} className="bg-indigo-600 hover:bg-indigo-700">
            ＋ Nova Despesa
          </Button>
        </div>
      </div>

      {/* Resumo do mês */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border bg-white p-4 dark:bg-gray-900">
          <p className="text-xs text-muted-foreground">Total do mês</p>
          <p className="text-lg font-bold">{formatCurrency(totals.total)}</p>
        </div>
        <div className="rounded-xl border bg-green-50 p-4 dark:bg-green-950/30">
          <p className="text-xs text-green-700 dark:text-green-400">Pago</p>
          <p className="text-lg font-bold text-green-600">{formatCurrency(totals.paid)}</p>
        </div>
        <div className="rounded-xl border bg-red-50 p-4 dark:bg-red-950/30">
          <p className="text-xs text-red-700 dark:text-red-400">Restante</p>
          <p className="text-lg font-bold text-red-600">{formatCurrency(totals.remaining)}</p>
        </div>
      </div>
      {totals.total > 0 && (
        <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
          <div className="h-full rounded-full transition-all duration-500" style={{
            width: `${Math.min((totals.paid / totals.total) * 100, 100)}%`,
            backgroundColor: totals.paid >= totals.total ? '#22c55e' : totals.paid > 0 ? '#eab308' : '#94a3b8',
          }} />
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b pb-2 overflow-x-auto">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`whitespace-nowrap px-4 py-2 text-sm font-medium rounded-t-lg transition-all ${
              tab === t.key
                ? 'border-b-2 border-indigo-500 text-indigo-600 bg-indigo-50 dark:bg-indigo-950'
                : 'text-gray-500 hover:text-gray-700'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Lista */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando despesas...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-4xl mb-3">🔁</p>
          <p className="text-muted-foreground">Nenhuma despesa encontrada</p>
          <Button variant="outline" className="mt-4" onClick={() => setCreateOpen(true)}>
            Criar primeira despesa
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((s) => (
            <ScheduleCard
              key={s.id}
              schedule={s}
              paidInfo={paidMap[s.id] || { totalPaid: 0, isFullPaid: false, isPartialPaid: false }}
              onPay={setPaying}
              onEdit={setEditing}
              onDelete={handleDelete}
              onDetails={setDetails}
              loading={saving}
            />
          ))}
        </div>
      )}

      {/* Criar */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>🔁 Nova Despesa</DialogTitle>
          </DialogHeader>
          {submitError && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950 p-3 text-sm text-red-700 dark:text-red-400 border border-red-200">
              ❌ {submitError}
            </div>
          )}
          <ScheduleForm onSubmit={handleCreate} isLoading={saving} />
        </DialogContent>
      </Dialog>

      {/* Editar */}
      <Dialog open={!!editing} onOpenChange={(o) => { if (!o) { setEditing(null); setSubmitError(null); } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>✏️ Editar {editing?.is_recurring ? 'despesa recorrente' : 'despesa'}</DialogTitle>
          </DialogHeader>
          {editing?.is_recurring && (
            <div className="rounded-lg bg-indigo-50 dark:bg-indigo-950 p-3 text-sm text-indigo-700 dark:text-indigo-400 border border-indigo-200">
              🔁 Despesa recorrente — ao salvar, o novo valor vale para o mês atual e os próximos.
              Para pagar só o mês atual com valor diferente, use o botão <strong>Pagar</strong> e digite o valor parcial.
            </div>
          )}
          {submitError && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950 p-3 text-sm text-red-700 dark:text-red-400 border border-red-200">
              ❌ {submitError}
            </div>
          )}
          {editing && (
            <ScheduleForm
              onSubmit={handleEdit}
              initialData={editing as any}
              isLoading={saving}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Pagar */}
      {paying && (
        <PayScheduleDialog
          open={!!paying}
          onOpenChange={(o) => { if (!o) setPaying(null); }}
          schedule={paying}
          onPay={handlePay}
        />
      )}

      {/* Ver informações */}
      <ScheduleDetailDialog
        open={!!details}
        onOpenChange={(o) => { if (!o) setDetails(null); }}
        schedule={details}
        payments={payments}
        transactions={transactions}
      />

      {/* Push Guide */}
      <Dialog open={pushGuideOpen} onOpenChange={setPushGuideOpen}>
        <DialogContent className="max-w-sm text-center">
          <DialogHeader>
            <DialogTitle>🔔 Ativar Notificações</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <p className="text-sm text-muted-foreground">
              Quando o navegador perguntar <strong>"Permitir notificações?"</strong>,
              clique em <strong className="text-indigo-600">Permitir</strong> no topo da tela.
            </p>
            <Button onClick={async () => {
              setPushGuideOpen(false);
              try { await subscribe(); } catch { /* denied */ }
            }} className="w-full bg-indigo-600 hover:bg-indigo-700">
              👍 Entendi, continuar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}