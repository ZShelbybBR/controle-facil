import { usePrivacy } from '@/hooks/usePrivacy';
import { Link } from 'react-router-dom';
import { useState, useMemo, useEffect } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  CreditCard,
  Minus,
  Pencil,
  Plus,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useDashboard } from '@/hooks/useDashboard';
import { useTransactions } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { useWallets } from '@/hooks/useWallets';
import { useGoals } from '@/hooks/useGoals';
import { usePlan } from '@/hooks/usePlan';
import { PlanBanner } from '@/components/PlanBanner';
import { formatCurrency } from '@/lib/utils';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { GoalForm } from '@/components/dashboard/GoalForm';
import { TransactionForm } from '@/components/transactions/TransactionForm';
import type { TransactionFormData } from '@/components/transactions/TransactionForm';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useScheduledTransactions } from '@/hooks/useScheduledTransactions';
import { walletTotals } from '@/lib/wallets';
import { PayCreditBillDialog } from '@/components/wallets/PayCreditBillDialog';
import { PayScheduleDialog } from '@/components/scheduled/PayScheduleDialog';
import { PrivacyToggle } from '@/components/layout/PrivacyToggle';
import { format, isToday, isYesterday, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Goal, ScheduledTransaction, Transaction } from '@/types';

/** Validated categorical pair (aqua / orange); values are also shown as text */
const CHART = { income: '#00b894', expense: '#f47230' };

function SkeletonBlock({ className }: { className: string }) {
  return <div className={`rounded-xl bg-muted animate-pulse ${className}`} />;
}

function dayLabel(date: string) {
  const d = parseISO(date);
  if (isToday(d)) return 'Hoje';
  if (isYesterday(d)) return 'Ontem';
  const label = format(d, "EEEE, d 'de' MMMM", { locale: ptBR });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function MonthTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number; dataKey: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-medium mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-sm" style={{ background: CHART[p.dataKey as keyof typeof CHART] }} />
          {p.dataKey === 'income' ? 'Receitas' : 'Despesas'}: <b>{formatCurrency(p.value)}</b>
        </p>
      ))}
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  tone,
  children,
}: {
  icon: typeof CreditCard;
  label: string;
  tone: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className={`h-8 w-8 shrink-0 rounded-lg flex items-center justify-center ${tone}`}>
            <Icon className="h-4 w-4" />
          </span>
          <span className="truncate">{label}</span>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  usePrivacy(); // re-render when the eye button hides/shows values
  const { user } = useAuth();
  const {
    monthlyStats,
    categoryBreakdown,
    recentTransactions,
    monthTransactions,
    last6Months,
    loading,
    refresh: fetchDashboard,
  } = useDashboard();

  const { createTransaction } = useTransactions();
  const { categories, fetchCategories } = useCategories();
  const { wallets, fetchWallets } = useWallets();
  const { goals, fetchGoals, createGoal, updateGoal, deleteGoal } = useGoals();
  const { schedules, refreshAll: refreshSchedules, paySchedule, getPaymentStatus } = useScheduledTransactions();
  const { canCreateTransaction, refresh: refreshPlan } = usePlan(user?.id);

  // Quick-add dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState<'income' | 'expense'>('expense');
  const [saving, setSaving] = useState(false);

  // Goal form state
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [goalSaving, setGoalSaving] = useState(false);
  const [deletingGoal, setDeletingGoal] = useState<Goal | null>(null);

  // Payments
  const [payBillOpen, setPayBillOpen] = useState(false);
  const [paying, setPaying] = useState<ScheduledTransaction | null>(null);

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const todayKey = format(now, 'yyyy-MM-dd');

  useEffect(() => {
    fetchGoals(currentMonth, currentYear);
    fetchWallets();
    fetchCategories();
    refreshSchedules();
  }, [fetchGoals, fetchWallets, fetchCategories, refreshSchedules, currentMonth, currentYear]);

  // Goal progress = net money that went into the goal's wallet this month
  const walletProgress = useMemo(() => {
    const progress: Record<string, number> = {};
    for (const t of monthTransactions) {
      if (!t.wallet_id) continue;
      progress[t.wallet_id] = (progress[t.wallet_id] || 0) + (t.type === 'income' ? t.amount : -t.amount);
    }
    return progress;
  }, [monthTransactions]);

  const totals = useMemo(() => walletTotals(wallets), [wallets]);
  const walletName = useMemo(() => new Map(wallets.map((w) => [w.id, w.name])), [wallets]);
  const budgetById = useMemo(
    () => new Map(categories.filter((c) => c.monthly_budget && c.monthly_budget > 0).map((c) => [c.id, c.monthly_budget!])),
    [categories],
  );

  // Expenses still to pay this month (not fully paid), soonest first
  const bills = useMemo(() => {
    return schedules
      .filter((s) => s.type === 'expense' && s.status !== 'cancelled')
      .map((s) => {
        const status = getPaymentStatus(s.id, currentMonth, currentYear);
        return { s, remaining: Math.max(Number(s.amount) - status.totalPaid, 0), isFullPaid: status.isFullPaid };
      })
      .filter((b) => !b.isFullPaid && b.remaining > 0)
      .sort((a, b) => a.s.due_date.localeCompare(b.s.due_date));
  }, [schedules, getPaymentStatus, currentMonth, currentYear]);
  const billsTotal = bills.reduce((sum, b) => sum + b.remaining, 0);
  const overdueCount = bills.filter((b) => b.s.due_date < todayKey).length;

  // Recent transactions grouped by day
  const recentGroups = useMemo(() => {
    const groups: { label: string; items: Transaction[] }[] = [];
    for (const t of recentTransactions.slice(0, 6)) {
      const label = dayLabel(t.date);
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.items.push(t);
      else groups.push({ label, items: [t] });
    }
    return groups;
  }, [recentTransactions]);

  function openQuickAdd(type: 'income' | 'expense') {
    if (!canCreateTransaction) return;
    setDialogType(type);
    setDialogOpen(true);
  }

  async function handleQuickAdd(data: TransactionFormData) {
    setSaving(true);
    try {
      await createTransaction({ ...data, type: dialogType, user_id: '' });
      setDialogOpen(false);
      await Promise.all([fetchDashboard(), fetchWallets(), refreshPlan()]);
    } catch (err) {
      console.error('DashboardPage handleQuickAdd error:', err);
    } finally {
      setSaving(false);
    }
  }

  async function handlePaySchedule(scheduleId: string, amount: number, walletId: string, receiptUrl?: string | null) {
    await paySchedule(scheduleId, amount, walletId, receiptUrl);
    await Promise.all([refreshSchedules(), fetchWallets(), fetchDashboard()]);
  }

  async function handleGoalSubmit(data: { title: string; target_amount: number; wallet_id: string | null; month: number; year: number }) {
    setGoalSaving(true);
    try {
      if (editingGoal) await updateGoal(editingGoal.id, data);
      else await createGoal(data);
      setGoalFormOpen(false);
      setEditingGoal(null);
    } catch {
      // error handled in hook
    } finally {
      setGoalSaving(false);
    }
  }

  function openGoalForm(goal: Goal | null) {
    setEditingGoal(goal);
    setGoalFormOpen(true);
  }

  async function confirmDeleteGoal() {
    if (!deletingGoal) return;
    await deleteGoal(deletingGoal.id);
    setDeletingGoal(null);
  }

  const userName = user?.name?.split(' ')[0] || user?.email?.split('@')[0] || 'Usuário';
  const todayLabel = format(now, "EEEE, d 'de' MMMM", { locale: ptBR });
  const monthName = format(now, 'MMMM', { locale: ptBR });

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <SkeletonBlock className="h-8 w-64" />
        <SkeletonBlock className="h-44 w-full" />
        <div className="grid gap-4 md:grid-cols-3">
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
        </div>
        <div className="grid gap-4 lg:grid-cols-5">
          <SkeletonBlock className="h-72 lg:col-span-3" />
          <SkeletonBlock className="h-72 lg:col-span-2" />
        </div>
      </div>
    );
  }

  const isEmpty = recentTransactions.length === 0;
  const income = monthlyStats.total_income;
  const expense = monthlyStats.total_expense;
  const spentPct = income > 0 ? (expense / income) * 100 : expense > 0 ? 100 : 0;
  const catTotal = categoryBreakdown.reduce((sum, c) => sum + c.total, 0);
  const chartEmpty = last6Months.every((m) => m.income === 0 && m.expense === 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <PlanBanner />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Olá, {userName}! 👋</h1>
            <PrivacyToggle />
          </div>
          <p className="text-muted-foreground first-letter:uppercase">{todayLabel}</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <Button
            onClick={() => openQuickAdd('income')}
            disabled={!canCreateTransaction}
            className="h-10 gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <Plus className="h-4 w-4" /> Receita
          </Button>
          <Button
            onClick={() => openQuickAdd('expense')}
            disabled={!canCreateTransaction}
            className="h-10 gap-2 bg-red-600 hover:bg-red-700 text-white"
          >
            <Minus className="h-4 w-4" /> Despesa
          </Button>
        </div>
      </div>

      {/* Month summary banner */}
      <Card className="overflow-hidden border-0 bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/20">
        <CardContent className="p-5 sm:p-6">
          <div className="grid gap-5 md:grid-cols-[1.2fr_1fr_1fr_1fr] md:items-center">
            <div>
              <p className="text-sm text-white/75">Saldo em contas</p>
              <p className="text-3xl sm:text-4xl font-bold tracking-tight">{formatCurrency(totals.accountsBalance)}</p>
              <p className="text-xs text-white/70 mt-1">Sem contar cartões de crédito</p>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-3 md:contents">
              <div className="rounded-xl bg-white/10 px-2 py-2.5 sm:p-3 min-w-0">
                <p className="text-xs text-white/75 flex items-center gap-1">
                  <ArrowUpRight className="h-3.5 w-3.5" /> Entrou
                </p>
                <p className="font-semibold text-[13px] leading-tight tracking-tight sm:text-lg break-words">{formatCurrency(income)}</p>
              </div>
              <div className="rounded-xl bg-white/10 px-2 py-2.5 sm:p-3 min-w-0">
                <p className="text-xs text-white/75 flex items-center gap-1">
                  <ArrowDownRight className="h-3.5 w-3.5" /> Saiu
                </p>
                <p className="font-semibold text-[13px] leading-tight tracking-tight sm:text-lg break-words">{formatCurrency(expense)}</p>
              </div>
              <div className="rounded-xl bg-white/10 px-2 py-2.5 sm:p-3 min-w-0">
                <p className="text-xs text-white/75">{income - expense < 0 ? 'Faltou' : 'Sobrou'}</p>
                <p className="font-semibold text-[13px] leading-tight tracking-tight sm:text-lg break-words">{formatCurrency(Math.abs(income - expense))}</p>
              </div>
            </div>
          </div>
          <div className="mt-5">
            <div className="flex justify-between gap-3 text-xs text-white/75 mb-1.5">
              <span>
                {income > 0
                  ? `Você gastou ${Math.round(spentPct)}% do que entrou em ${monthName}`
                  : `Nenhuma receita lançada em ${monthName}`}
              </span>
              <span className="shrink-0">
                {monthTransactions.length} {monthTransactions.length === 1 ? 'lançamento' : 'lançamentos'}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/20 overflow-hidden">
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.min(spentPct, 100)}%` }} />
            </div>
          </div>
        </CardContent>
      </Card>

      {isEmpty && (
        <Card>
          <CardContent className="py-10 text-center space-y-3">
            <div className="text-5xl">📊</div>
            <h3 className="text-lg font-semibold">Nenhuma transação ainda</h3>
            <p className="text-muted-foreground max-w-md mx-auto">
              Lance sua primeira receita ou despesa nos botões acima para ver seus números aqui.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Credit card + bills + goals */}
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard icon={CreditCard} label="Fatura dos cartões" tone="bg-red-500/10 text-red-600">
          {totals.cardsCount > 0 ? (
            <>
              <p className="mt-3 text-2xl font-bold tracking-tight text-red-600">{formatCurrency(totals.cardsBill)}</p>
              <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {totals.cardsLimit > 0 ? (
                    <>
                      Limite livre: <b className="text-foreground">{formatCurrency(totals.cardsAvailable)}</b>
                    </>
                  ) : (
                    'Sem limite cadastrado'
                  )}
                </span>
                {totals.cardsBill > 0 && (
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setPayBillOpen(true)}>
                    Pagar fatura
                  </Button>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="mt-3 text-sm text-muted-foreground">Nenhum cartão de crédito cadastrado.</p>
              <Link to="/wallets" className="mt-1 inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline">
                Cadastrar cartão <ArrowRight className="h-3 w-3" />
              </Link>
            </>
          )}
        </StatCard>

        <StatCard icon={CalendarClock} label="Contas a pagar" tone="bg-orange-500/10 text-orange-600">
          <p className="mt-3 text-2xl font-bold tracking-tight">{formatCurrency(billsTotal)}</p>
          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {overdueCount > 0 ? (
                <span className="text-red-600 font-medium">
                  {overdueCount} {overdueCount === 1 ? 'atrasada' : 'atrasadas'}
                </span>
              ) : bills.length > 0 ? (
                `${bills.length} ${bills.length === 1 ? 'conta' : 'contas'} em aberto`
              ) : (
                'Tudo pago este mês 🎉'
              )}
            </span>
            <Link to="/scheduled">
              <Button size="sm" variant="outline" className="h-7 text-xs">
                Ver contas
              </Button>
            </Link>
          </div>
        </StatCard>

        <StatCard icon={Target} label={`Metas de ${monthName}`} tone="bg-indigo-500/10 text-indigo-600">
          {goals.length === 0 ? (
            <>
              <p className="mt-3 text-sm text-muted-foreground">Defina quanto quer guardar este mês.</p>
              <Button size="sm" variant="outline" className="mt-2 h-7 text-xs gap-1" onClick={() => openGoalForm(null)}>
                <Plus className="h-3 w-3" /> Criar meta
              </Button>
            </>
          ) : (
            <div className="mt-3 space-y-3">
              {goals.map((goal) => {
                const current = goal.wallet_id ? walletProgress[goal.wallet_id] || 0 : 0;
                const target = Number(goal.target_amount);
                const pct = target > 0 ? Math.max(0, Math.min((current / target) * 100, 100)) : 0;
                return (
                  <div key={goal.id} className="group">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium truncate">{goal.title}</span>
                      <span className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openGoalForm(goal)}
                          className="p-1 text-muted-foreground hover:text-foreground md:opacity-0 md:group-hover:opacity-100"
                          aria-label="Editar meta"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingGoal(goal)}
                          className="p-1 text-muted-foreground hover:text-red-600 md:opacity-0 md:group-hover:opacity-100"
                          aria-label="Excluir meta"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full bg-indigo-500" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatCurrency(Math.max(current, 0))} de {formatCurrency(target)} · {Math.round(pct)}%
                    </p>
                  </div>
                );
              })}
              {goals.length < 3 && (
                <button
                  type="button"
                  onClick={() => openGoalForm(null)}
                  className="text-xs text-indigo-600 hover:underline inline-flex items-center gap-1"
                >
                  <Plus className="h-3 w-3" /> Nova meta
                </button>
              )}
            </div>
          )}
        </StatCard>
      </div>

      {!isEmpty && (
        <>
          {/* Chart + categories */}
          <div className="grid gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardContent className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">Receitas x Despesas</p>
                    <p className="text-xs text-muted-foreground">Últimos 6 meses</p>
                  </div>
                  <div className="flex gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART.income }} /> Receitas
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART.expense }} /> Despesas
                    </span>
                  </div>
                </div>
                {chartEmpty ? (
                  <div className="h-60 flex items-center justify-center text-sm text-muted-foreground">Sem dados para exibir</div>
                ) : (
                  <div className="h-60 mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={last6Months} barGap={2} margin={{ top: 4, right: 0, left: -8, bottom: 0 }}>
                        <CartesianGrid vertical={false} strokeOpacity={0.15} />
                        <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                        <YAxis
                          tickLine={false}
                          axisLine={false}
                          fontSize={12}
                          tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v))}
                        />
                        <Tooltip content={<MonthTooltip />} cursor={{ fill: 'currentColor', fillOpacity: 0.05 }} />
                        <Bar dataKey="income" fill={CHART.income} radius={[4, 4, 0, 0]} maxBarSize={18} />
                        <Bar dataKey="expense" fill={CHART.expense} radius={[4, 4, 0, 0]} maxBarSize={18} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">Onde foi o dinheiro</p>
                  <span className="text-xs text-muted-foreground first-letter:uppercase">{monthName}</span>
                </div>
                {categoryBreakdown.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma despesa este mês.</p>
                ) : (
                  <div className="mt-4 space-y-3.5">
                    {categoryBreakdown.slice(0, 6).map((c) => {
                      const pct = catTotal > 0 ? (c.total / catTotal) * 100 : 0;
                      const budget = budgetById.get(c.category_id);
                      const used = budget ? c.total / budget : 0;
                      return (
                        <div key={c.category_id}>
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <span className="flex items-center gap-2 min-w-0">
                              <span>{c.category_icon}</span>
                              <span className="truncate">{c.category_name}</span>
                            </span>
                            <span className="font-medium shrink-0">
                              {formatCurrency(c.total)}{' '}
                              <span className="text-xs text-muted-foreground font-normal">{Math.round(pct)}%</span>
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 rounded-full bg-muted overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: c.category_color }} />
                          </div>
                          {budget && (
                            <p
                              className={`mt-1 text-xs ${
                                used > 1 ? 'text-red-600 font-medium' : used >= 0.8 ? 'text-orange-600' : 'text-muted-foreground'
                              }`}
                            >
                              {used > 1 ? '🚨 ' : used >= 0.8 ? '⚠️ ' : ''}
                              {Math.round(used * 100)}% do orçamento de {formatCurrency(budget)}
                            </p>
                          )}
                        </div>
                      );
                    })}
                    {categoryBreakdown.length > 6 && (
                      <Link to="/reports" className="text-xs text-indigo-600 hover:underline inline-flex items-center gap-1">
                        Ver todas as categorias <ChevronRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Bills + recent */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between p-5 pb-0">
            <p className="font-semibold flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-orange-600" /> Próximas contas
            </p>
            <Link to="/scheduled" className="text-xs text-indigo-600 hover:underline flex items-center">
              Ver todas <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-5 pt-2">
            {bills.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                <p>Nenhuma conta em aberto este mês.</p>
                <Link to="/scheduled" className="mt-2 inline-flex items-center gap-1 text-indigo-600 hover:underline">
                  Cadastrar conta fixa <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <div className="divide-y">
                {bills.slice(0, 5).map(({ s, remaining }) => {
                  const overdue = s.due_date < todayKey;
                  const due = format(parseISO(s.due_date), 'dd/MM');
                  return (
                    <div key={s.id} className="flex items-center gap-3 py-3">
                      <span className="h-9 w-9 shrink-0 rounded-full bg-muted flex items-center justify-center">
                        {s.category?.icon || '💸'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{s.description || 'Conta'}</p>
                        <p className={`text-xs ${overdue ? 'text-red-600 font-medium' : 'text-muted-foreground'}`}>
                          {overdue ? `venceu dia ${due}` : `vence ${due}`}
                        </p>
                      </div>
                      <span className="text-sm font-semibold shrink-0">{formatCurrency(remaining)}</span>
                      <Button
                        size="sm"
                        variant={overdue ? 'default' : 'outline'}
                        onClick={() => setPaying(s)}
                        className={`h-8 shrink-0 ${overdue ? 'bg-red-600 hover:bg-red-700 text-white' : ''}`}
                      >
                        Pagar
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between p-5 pb-0">
            <p className="font-semibold">Últimos lançamentos</p>
            <Link to="/transactions" className="text-xs text-indigo-600 hover:underline flex items-center">
              Ver todos <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            {recentGroups.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Nenhum lançamento ainda.</p>
            ) : (
              recentGroups.map((g) => (
                <div key={g.label}>
                  <p className="pt-3 pb-1 text-xs font-medium text-muted-foreground">{g.label}</p>
                  {g.items.map((t) => {
                    const isIncome = t.type === 'income';
                    const wallet = t.wallet_id ? walletName.get(t.wallet_id) : undefined;
                    return (
                      <div key={t.id} className="flex items-center gap-3 py-2">
                        <span
                          className="h-9 w-9 shrink-0 rounded-full flex items-center justify-center"
                          style={{ backgroundColor: t.category?.color ? `${t.category.color}20` : undefined }}
                        >
                          {t.category?.icon || (isIncome ? '💰' : '💸')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{t.description}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            {t.category?.name || 'Sem categoria'}
                            {wallet ? ` · ${wallet}` : ''}
                          </p>
                        </div>
                        <span
                          className={`text-sm font-semibold flex items-center gap-1 shrink-0 ${
                            isIncome ? 'text-emerald-600' : 'text-red-600'
                          }`}
                        >
                          {isIncome ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                          {isIncome ? '+' : '−'}
                          {formatCurrency(t.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Dialogs */}
      <PayCreditBillDialog
        open={payBillOpen}
        onOpenChange={setPayBillOpen}
        wallets={wallets}
        onPaid={async () => {
          await Promise.all([fetchWallets(), fetchDashboard()]);
        }}
      />

      {paying && (
        <PayScheduleDialog
          open={!!paying}
          onOpenChange={(o) => {
            if (!o) setPaying(null);
          }}
          schedule={paying}
          onPay={handlePaySchedule}
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{dialogType === 'income' ? '💰 Nova Receita' : '💸 Nova Despesa'}</DialogTitle>
          </DialogHeader>
          <TransactionForm onSubmit={handleQuickAdd} initialData={{ type: dialogType }} isLoading={saving} />
        </DialogContent>
      </Dialog>

      <GoalForm
        open={goalFormOpen}
        onOpenChange={setGoalFormOpen}
        onSubmit={handleGoalSubmit}
        wallets={wallets}
        initialData={editingGoal}
        isLoading={goalSaving}
        currentMonth={currentMonth}
        currentYear={currentYear}
      />

      <Dialog open={!!deletingGoal} onOpenChange={(o) => !o && setDeletingGoal(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>🗑️ Excluir Meta</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Tem certeza que deseja excluir a meta <strong>{deletingGoal?.title}</strong>? Esta ação não pode ser desfeita.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeletingGoal(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={confirmDeleteGoal}>
              Excluir
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
