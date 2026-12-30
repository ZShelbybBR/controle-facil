import { usePrivacy } from '@/hooks/usePrivacy';
import { Link } from 'react-router-dom';
import { useState, useMemo, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Activity,
  ArrowRight,
  Recycle,
  Wallet,
  CalendarDays,
  ShoppingCart,
  CreditCard,
  Home,
  Zap,
  Coffee,
  Gift,
  Car,
  Heart,
  Film,
  BookOpen,
  Plus,
  Minus,
  Target,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useDashboard } from '@/hooks/useDashboard';
import { useTransactions } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { useWallets } from '@/hooks/useWallets';
import { useGoals } from '@/hooks/useGoals';
import { usePlan } from '@/hooks/usePlan';
import { PlanBanner } from '@/components/PlanBanner';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { GoalCard } from '@/components/dashboard/GoalCard';
import { GoalForm } from '@/components/dashboard/GoalForm';
import { TransactionForm } from '@/components/transactions/TransactionForm';
import type { TransactionFormData } from '@/components/transactions/TransactionForm';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useScheduledTransactions } from '@/hooks/useScheduledTransactions';
import { walletTotals } from '@/lib/wallets';
import { PayCreditBillDialog } from '@/components/wallets/PayCreditBillDialog';
import { PrivacyToggle } from '@/components/layout/PrivacyToggle';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const PIE_COLORS = [
  '#22c55e',
  '#3b82f6',
  '#8b5555',
  '#ef4444',
  '#eab308',
  '#f97316',
  '#06b6d4',
  '#10b981',
  '#6366f1',
  '#6b7280',
];

const ICON_MAP: Record<string, React.ReactNode> = {
  'shopping-cart': <ShoppingCart className="h-4 w-4" />,
  'credit-card': <CreditCard className="h-4 w-4" />,
  home: <Home className="h-4 w-4" />,
  zap: <Zap className="h-4 w-4" />,
  coffee: <Coffee className="h-4 w-4" />,
  gift: <Gift className="h-4 w-4" />,
  car: <Car className="h-4 w-4" />,
  heart: <Heart className="h-4 w-4" />,
  film: <Film className="h-4 w-4" />,
  book: <BookOpen className="h-4 w-4" />,
  dollar: <DollarSign className="h-4 w-4" />,
  wallet: <Wallet className="h-4 w-4" />,
};

function getIcon(iconName: string) {
  return ICON_MAP[iconName] || <Wallet className="h-4 w-4" />;
}

function SkeletonCard() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="h-4 w-24 rounded bg-muted animate-pulse" />
      </CardHeader>
      <CardContent>
        <div className="h-8 w-32 rounded bg-muted animate-pulse" />
      </CardContent>
    </Card>
  );
}

function SkeletonChart() {
  return (
    <Card>
      <CardHeader>
        <div className="h-5 w-40 rounded bg-muted animate-pulse" />
      </CardHeader>
      <CardContent>
        <div className="h-64 rounded bg-muted animate-pulse" />
      </CardContent>
    </Card>
  );
}

function SkeletonTransactionList() {
  return (
    <Card>
      <CardHeader>
        <div className="h-5 w-48 rounded bg-muted animate-pulse" />
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="h-10 w-10 rounded-full bg-muted animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-32 rounded bg-muted animate-pulse" />
                <div className="h-3 w-20 rounded bg-muted animate-pulse" />
              </div>
              <div className="h-4 w-24 rounded bg-muted animate-pulse" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  usePrivacy(); // re-render when the eye button hides/shows values
  const { user } = useAuth();
  const {
    monthlyStats,
    annualStats,
    categoryBreakdown,
    recentTransactions,
    monthTransactions,
    loading,
    refresh: fetchDashboard,
  } = useDashboard();

  const { createTransaction } = useTransactions();
  const { categories, fetchCategories } = useCategories();
  const { wallets, fetchWallets } = useWallets();
  const { goals, fetchGoals, createGoal, updateGoal, deleteGoal } = useGoals();
  const { schedules, fetchSchedules } = useScheduledTransactions();
  const { canCreateTransaction, refresh: refreshPlan } = usePlan(user?.id);

  // Quick-add dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState<'income' | 'expense'>('expense');
  const [saving, setSaving] = useState(false);

  // Goal form state
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<any>(null);
  const [goalSaving, setGoalSaving] = useState(false);

  // Delete confirmation state
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingGoal, setDeletingGoal] = useState<any>(null);

  // Current month/year
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  // Fetch goals, wallets and categories on mount
  useEffect(() => {
    fetchGoals(currentMonth, currentYear);
    fetchWallets();
    fetchCategories();
    fetchSchedules();
  }, [fetchGoals, fetchWallets, fetchCategories, fetchSchedules, currentMonth, currentYear]);

  // Calculate per-wallet progress for goals
  const walletProgress = useMemo(() => {
    const progress: Record<string, number> = {};
    for (const t of recentTransactions) {
      if (t.wallet_id) {
        if (!progress[t.wallet_id]) progress[t.wallet_id] = 0;
        progress[t.wallet_id] += t.type === 'income' ? t.amount : -t.amount;
      }
    }
    return progress;
  }, [recentTransactions]);

  // Accounts (incl. debit card) vs credit cards (bill + available limit)
  const totals = useMemo(() => walletTotals(wallets), [wallets]);
  const bankBalance = totals.accountsBalance;
  const [payBillOpen, setPayBillOpen] = useState(false);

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
      // Recarregar dados do dashboard e saldos das carteiras
      await Promise.all([fetchDashboard(), fetchWallets(), refreshPlan()]);
    } catch (err) {
      console.error('DashboardPage handleQuickAdd error:', err);
      // error handled in hook
    } finally {
      setSaving(false);
    }
  }

  async function handleGoalSubmit(data: { title: string; target_amount: number; wallet_id: string | null; month: number; year: number }) {
    setGoalSaving(true);
    try {
      if (editingGoal) {
        await updateGoal(editingGoal.id, data);
      } else {
        await createGoal(data);
      }
      setGoalFormOpen(false);
      setEditingGoal(null);
    } catch {
      // error handled in hook
    } finally {
      setGoalSaving(false);
    }
  }

  function handleEditGoal(goal: any) {
    setEditingGoal(goal);
    setGoalFormOpen(true);
  }

  function handleDeleteClick(goal: any) {
    setDeletingGoal(goal);
    setDeleteConfirmOpen(true);
  }

  async function confirmDeleteGoal() {
    if (deletingGoal) {
      await deleteGoal(deletingGoal.id);
      setDeleteConfirmOpen(false);
      setDeletingGoal(null);
    }
  }

  function openNewGoal() {
    setEditingGoal(null);
    setGoalFormOpen(true);
  }

  const userName = user?.name?.split(' ')[0] || user?.email?.split('@')[0] || 'Usuário';
  const today = format(new Date(), "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR });

  // Prepare bar chart data (last 6 months)
  const last6Months = annualStats.slice(-6).map((s) => ({
    name: s.month,
    Receitas: s.income,
    Despesas: s.expense,
  }));

  // Prepare pie chart data
  const pieData = categoryBreakdown.map((c) => ({
    name: c.category_name,
    value: c.total,
    color: c.category_color,
  }));

  // Number of transactions in the current month
  const transactionCount = monthTransactions.length;

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        {/* Loading skeletons */}
        <div className="space-y-2">
          <div className="h-8 w-64 rounded-xl bg-muted animate-pulse-glow" />
          <div className="h-4 w-96 rounded-xl bg-muted animate-pulse-glow" style={{ animationDelay: '0.1s' }} />
        </div>

        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>

        <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
          <SkeletonChart />
          <SkeletonChart />
        </div>

        <SkeletonTransactionList />
      </div>
    );
  }

  // Empty state
  const isEmpty = recentTransactions.length === 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Plan Banner */}
      <PlanBanner />

      {/* Welcome header */}
      <div className="animate-slide-up" style={{ animationDelay: '0.05s' }}>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">
            Olá, {userName}! 👋
          </h1>
          <PrivacyToggle className="text-muted-foreground hover:bg-accent hover:text-foreground" />
        </div>
        <p className="text-muted-foreground flex items-center gap-1.5 mt-1">
          <CalendarDays className="h-4 w-4" />
          {today}
        </p>
      </div>

      {/* Quick-add buttons */}
      <div className="flex flex-wrap gap-3 animate-slide-up" style={{ animationDelay: '0.08s' }}>
        <Button
          onClick={() => openQuickAdd('income')}
          className="flex-1 sm:flex-none bg-green-600 hover:bg-green-700 text-white gap-2 h-11 px-6"
        >
          <Plus className="h-4 w-4" />
          Nova Receita
        </Button>
        <Button
          onClick={() => openQuickAdd('expense')}
          className="flex-1 sm:flex-none bg-red-600 hover:bg-red-700 text-white gap-2 h-11 px-6"
        >
          <Minus className="h-4 w-4" />
          Nova Despesa
        </Button>
        <Link to="/scheduled" className="w-full sm:w-auto">
          <Button variant="outline" className="w-full sm:w-auto gap-2 h-11 px-6 border-indigo-300 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-700 dark:text-indigo-400 dark:hover:bg-indigo-950">
            <CalendarDays className="h-4 w-4" />
            Agendamentos
          </Button>
        </Link>
      </div>

      {/* Empty state */}
      {isEmpty && (
        <Card>
          <CardContent className="py-12">
            <div className="text-center space-y-4">
              <div className="text-5xl">📊</div>
              <div className="space-y-2">
                <h3 className="text-lg font-semibold">Nenhuma transação encontrada</h3>
                <p className="text-muted-foreground max-w-md mx-auto">
                  Comece cadastrando sua primeira transação para ver seus dados financeiros aqui!
                </p>
              </div>
              <Link
                to="/transactions"
                className="inline-flex items-center gap-2 text-primary hover:underline font-medium"
              >
                Adicionar transação <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {!isEmpty && (
        <>
          {/* Stats Cards */}
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {/* Saldo Total (soma das contas) */}
            <Card className="group hover:shadow-lg hover:shadow-indigo-500/5 hover:-translate-y-0.5 transition-all duration-300 animate-slide-up" style={{ animationDelay: '0.1s' }}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-muted-foreground">Saldo Total</p>
                    <p className="text-2xl font-bold text-indigo-600 number-transition">
                      {formatCurrency(bankBalance)}
                    </p>
                  </div>
                  <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/25 group-hover:scale-110 transition-transform duration-300">
                    <Wallet className="h-6 w-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Cartões de crédito: fatura atual + limite disponível (separado do saldo das contas) */}
            <Card className="group hover:shadow-lg hover:shadow-red-500/5 hover:-translate-y-0.5 transition-all duration-300 animate-slide-up" style={{ animationDelay: '0.12s' }}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-medium text-muted-foreground">Fatura dos Cartões</p>
                    <p className={`text-2xl font-bold number-transition ${totals.cardsBill > 0 ? 'text-red-600' : 'text-green-600'}`}>
                      {formatCurrency(totals.cardsBill)}
                    </p>
                  </div>
                  <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center shadow-lg shadow-red-500/25 group-hover:scale-110 transition-transform duration-300 shrink-0">
                    <CreditCard className="h-6 w-6 text-white" />
                  </div>
                </div>
                {totals.cardsCount === 0 ? (
                  <Link to="/wallets" className="block mt-2 text-xs text-indigo-500 hover:underline">
                    Cadastrar cartão de crédito
                  </Link>
                ) : (
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      {totals.cardsLimit > 0 ? (
                        <>Limite disponível: <strong className={totals.cardsAvailable < 0 ? 'text-red-600' : 'text-green-600'}>{formatCurrency(totals.cardsAvailable)}</strong></>
                      ) : (
                        'Não desconta das contas até pagar'
                      )}
                    </span>
                    {totals.cardsBill > 0 && (
                      <button
                        type="button"
                        onClick={() => setPayBillOpen(true)}
                        className="text-xs font-semibold text-amber-600 hover:text-amber-700 hover:underline shrink-0"
                      >
                        Pagar fatura
                      </button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Receitas do Mês */}
            <Card className="group hover:shadow-lg hover:shadow-green-500/5 hover:-translate-y-0.5 transition-all duration-300 animate-slide-up" style={{ animationDelay: '0.15s' }}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-muted-foreground">Receitas do Mês</p>
                    <p className="text-2xl font-bold text-green-600 number-transition">
                      {formatCurrency(monthlyStats.total_income)}
                    </p>
                  </div>
                  <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-green-500/25 group-hover:scale-110 transition-transform duration-300">
                    <TrendingUp className="h-6 w-6 text-white" />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  <TrendingUp className="h-3 w-3 text-green-500" />
                  <span className="text-xs text-green-600">↑ Receitas</span>
                </div>
              </CardContent>
            </Card>

            {/* Despesas do Mês */}
            <Card className="group hover:shadow-lg hover:shadow-red-500/5 hover:-translate-y-0.5 transition-all duration-300 animate-slide-up" style={{ animationDelay: '0.2s' }}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-muted-foreground">Despesas do Mês</p>
                    <p className="text-2xl font-bold text-red-600 number-transition">
                      {formatCurrency(monthlyStats.total_expense)}
                    </p>
                  </div>
                  <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center shadow-lg shadow-red-500/25 group-hover:scale-110 transition-transform duration-300">
                    <TrendingDown className="h-6 w-6 text-white" />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  <TrendingDown className="h-3 w-3 text-red-500" />
                  <span className="text-xs text-red-600">↓ Despesas</span>
                </div>
              </CardContent>
            </Card>

            {/* Total Transações */}
            <Card className="group hover:shadow-lg hover:shadow-blue-500/5 hover:-translate-y-0.5 transition-all duration-300 animate-slide-up" style={{ animationDelay: '0.25s' }}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-muted-foreground">Total Transações</p>
                    <p className="text-2xl font-bold text-blue-600 number-transition">
                      {transactionCount}
                    </p>
                  </div>
                  <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/25 group-hover:scale-110 transition-transform duration-300">
                    <Activity className="h-6 w-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Fixed Expenses — atalho para a página de Despesas Fixas */}
          <Card className="animate-slide-up shadow-sm hover:shadow-md transition-shadow duration-300" style={{ animationDelay: '0.3s' }}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Recycle className="h-5 w-5 text-indigo-600" />
                Despesas Fixas
              </CardTitle>
              <Link to="/scheduled">
                <Button variant="outline" size="sm" className="h-8 gap-1.5">
                  Gerenciar <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Cadastre e pague despesas únicas e recorrentes na aba Despesas Fixas.
                Na hora de pagar, escolha de qual conta o saldo vai sair.
              </p>
            </CardContent>
          </Card>

            {/* Goals Section */}
            <Card className="animate-slide-up" style={{ animationDelay: '0.32s' }}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Target className="h-5 w-5 text-indigo-600" />
                  Metas do Mês ({goals.length}/3)
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openNewGoal}
                  disabled={goals.length >= 3}
                  className="h-8 gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nova Meta
                </Button>
              </CardHeader>
              <CardContent>
                {goals.length === 0 ? (
                  <div className="text-center py-6 text-muted-foreground text-sm">
                    <p>Nenhuma meta definida para este mês</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={openNewGoal}
                      className="mt-3"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Criar Primeira Meta
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {goals.map((goal) => (
                      <GoalCard
                        key={goal.id}
                        goal={goal}
                        currentAmount={goal.wallet_id ? (walletProgress[goal.wallet_id] || 0) : 0}
                        onEdit={handleEditGoal}
                        onDelete={handleDeleteClick}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

          {/* Próximos Agendamentos */}
          {schedules.filter(s => s.status === 'pending').length > 0 && (
            <Card className="animate-slide-up border-amber-200 dark:border-amber-800/30" style={{ animationDelay: '0.33s' }}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <CalendarDays className="h-5 w-5 text-amber-500" />
                  Próximos Agendamentos
                </CardTitle>
                <Link to="/scheduled">
                  <Button variant="ghost" size="sm" className="gap-1 text-xs">
                    Ver todos <ArrowRight className="h-3 w-3" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {schedules.filter(s => s.status === 'pending').slice(0, 5).map((s) => {
                    const isOverdue = new Date(s.due_date) < new Date();
                    return (
                      <div key={s.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`h-8 w-8 rounded-full flex items-center justify-center text-sm shrink-0
                            ${s.type === 'income'
                              ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400'
                              : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400'
                            }`}>
                            {s.type === 'income' ? '💰' : '💸'}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{s.description || (s.type === 'income' ? 'Recebimento' : 'Pagamento')}</p>
                            <p className="text-xs text-muted-foreground">
                              {format(new Date(s.due_date), "dd/MM", { locale: ptBR })}
                              {isOverdue && <span className="text-red-500 ml-1 font-medium">⚠ Vencido</span>}
                            </p>
                          </div>
                        </div>
                        <div className={`text-sm font-semibold text-right shrink-0 ml-3
                          ${s.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                          {s.type === 'income' ? '+' : '-'}{formatCurrency(s.amount)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Charts Section */}
          <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
            {/* Bar Chart - Receitas vs Despesas */}
            <Card className="animate-slide-up shadow-sm hover:shadow-md transition-shadow duration-300" style={{ animationDelay: '0.35s' }}>
              <CardHeader>
                <CardTitle>Receitas vs Despesas</CardTitle>
              </CardHeader>
              <CardContent>
                {last6Months.every((m) => m.Receitas === 0 && m.Despesas === 0) ? (
                  <div className="h-64 flex items-center justify-center text-muted-foreground">
                    Sem dados para exibir
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={last6Months} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="name" className="text-xs" />
                      <YAxis className="text-xs" />
                      <Tooltip
                        formatter={(value: any) => formatCurrency(Number(value))}
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid hsl(var(--border))',
                          background: 'hsl(var(--background))',
                        }}
                      />
                      <Legend />
                      <Bar dataKey="Receitas" fill="#22c55e" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Despesas" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Pie Chart - Gastos por Categoria */}
            <Card className="animate-slide-up shadow-sm hover:shadow-md transition-shadow duration-300" style={{ animationDelay: '0.4s' }}>
              <CardHeader>
                <CardTitle>Gastos por Categoria</CardTitle>
              </CardHeader>
              <CardContent>
                {pieData.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-muted-foreground">
                    Sem dados para exibir
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={2}
                        dataKey="value"
                        label={({ name, percent }) =>
                          `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                        }
                      >
                        {pieData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={entry.color || PIE_COLORS[index % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: any) => formatCurrency(Number(value))}
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid hsl(var(--border))',
                          background: 'hsl(var(--background))',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Category Budget Progress */}
          {(() => {
            const expenseCatsWithBudget = categories.filter(
              (c) => c.type === 'expense' && c.monthly_budget && c.monthly_budget > 0
            );
            if (expenseCatsWithBudget.length === 0) return null;
            
            // Calculate spent per category (exclui transações de pagamento)
            const spentMap: Record<string, number> = {};
            for (const tx of monthTransactions) {
              if (tx.type === 'expense' && tx.category_id && !tx.description?.includes('(pagamento mensal)')) {
                spentMap[tx.category_id] = (spentMap[tx.category_id] || 0) + tx.amount;
              }
            }

            return (
              <Card className="animate-slide-up shadow-sm hover:shadow-md transition-shadow duration-300" style={{ animationDelay: '0.42s' }}>
                <CardHeader>
                  <CardTitle>📊 Orçamento por Categoria</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {expenseCatsWithBudget.map((cat) => {
                      const spent = spentMap[cat.id] || 0;
                      const budget = cat.monthly_budget!;
                      const pct = (spent / budget) * 100;
                      const barPct = Math.min(pct, 100);
                      const barColor =
                        pct > 100 ? '#ef4444'     // vermelho — passou
                        : pct === 100 ? '#3b82f6'  // azul — exatamente no limite
                        : pct >= 70 ? '#eab308'    // laranja — perto do limite
                        : '#22c55e';               // verde — longe do limite
                      
                      return (
                        <div key={cat.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <div className="flex items-center gap-2">
                              <span>{cat.icon}</span>
                              <span className="font-medium">{cat.name}</span>
                            </div>
                            <span className="text-muted-foreground">
                              {formatCurrency(spent)} / {formatCurrency(budget)}
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${barPct}%`, backgroundColor: barColor }}
                            />
                          </div>
                          <div className="text-right text-xs" style={{ color: barColor }}>
                            {pct.toFixed(0)}%
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* Recent Transactions */}
          <Card className="animate-slide-up shadow-sm hover:shadow-md transition-shadow duration-300" style={{ animationDelay: '0.45s' }}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Transações Recentes</CardTitle>
              <Link
                to="/transactions"
                className="text-sm text-primary hover:underline flex items-center gap-1"
              >
                Ver todas as transações <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent>
              <div className="space-y-1">
                {recentTransactions.slice(0, 5).map((transaction) => (
                  <div
                    key={transaction.id}
                    className="flex items-center gap-4 py-3 px-2 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    {/* Category icon */}
                    <div
                      className="h-10 w-10 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: transaction.category?.color
                          ? `${transaction.category.color}20`
                          : 'hsl(var(--muted))',
                        color: transaction.category?.color || 'hsl(var(--muted-foreground))',
                      }}
                    >
                      {getIcon(transaction.category?.icon || 'wallet')}
                    </div>

                    {/* Description & category */}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{transaction.description}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="secondary" className="text-xs">
                          {transaction.category?.name || 'Sem categoria'}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {formatDate(transaction.date)}
                        </span>
                      </div>
                    </div>

                    {/* Amount */}
                    <p
                      className={`font-semibold shrink-0 ${
                        transaction.type === 'income' ? 'text-green-600' : 'text-red-600'
                      }`}
                    >
                      {transaction.type === 'income' ? '+' : '-'}
                      {formatCurrency(transaction.amount)}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Quick-add Dialog */}
      <PayCreditBillDialog
        open={payBillOpen}
        onOpenChange={setPayBillOpen}
        wallets={wallets}
        onPaid={async () => {
          await Promise.all([fetchWallets(), fetchDashboard()]);
        }}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {dialogType === 'income' ? '💰 Nova Receita' : '💸 Nova Despesa'}
            </DialogTitle>
          </DialogHeader>
          <TransactionForm
            onSubmit={handleQuickAdd}
            initialData={{ type: dialogType }}
            isLoading={saving}
          />
        </DialogContent>
      </Dialog>

      {/* Goal Form Dialog */}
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

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>🗑️ Excluir Meta</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Tem certeza que deseja excluir a meta <strong>{deletingGoal?.title}</strong>?
            Esta ação não pode ser desfeita.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDeleteGoal}
            >
              Excluir
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
