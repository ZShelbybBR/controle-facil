import { usePrivacy } from '@/hooks/usePrivacy';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useTransactions } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { usePlan } from '@/hooks/usePlan';
import { useWallets } from '@/hooks/useWallets';
import { useAuth } from '@/hooks/useAuth';
import { PlanBanner } from '@/components/PlanBanner';
import { formatCurrency, cn } from '@/lib/utils';
import { exportTransactionsToCSV } from '@/lib/export';
import type { Transaction } from '@/types';
import { TransactionForm } from '@/components/transactions/TransactionForm';
import type { TransactionFormData } from '@/components/transactions/TransactionForm';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet as WalletIcon,
} from 'lucide-react';
import { format, isToday, isYesterday, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

/* ─── helpers ─── */

function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function monthToRange(month: string): { dateFrom: string; dateTo: string } {
  const [year, m] = month.split('-').map(Number);
  const dateFrom = `${year}-${String(m).padStart(2, '0')}-01`;
  const lastDay = new Date(year, m, 0).getDate();
  const dateTo = `${year}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { dateFrom, dateTo };
}

function formatMonthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  const date = new Date(year, m - 1);
  return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

function dayLabel(date: string): string {
  const d = parseISO(date);
  if (isToday(d)) return 'Hoje';
  if (isYesterday(d)) return 'Ontem';
  const label = format(d, "EEEE, d 'de' MMMM", { locale: ptBR });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/* ─── main component ─── */

export function TransactionsPage() {
  usePrivacy(); // re-render when the eye button hides/shows values
  const {
    transactions,
    loading,
    error,
    stats,
    fetchTransactions,
    createTransaction,
    updateTransaction,
    deleteTransaction,
  } = useTransactions();

  const { categories, fetchCategories } = useCategories();
  const { wallets, fetchWallets } = useWallets();
  const { user } = useAuth();
  const { canCreateTransaction, refresh: refreshPlan } = usePlan(user?.id);

  // filters
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [filterCategoryId, setFilterCategoryId] = useState<string>('');
  const [filterMonth, setFilterMonth] = useState<string>(getCurrentMonth());
  const [filterWalletId, setFilterWalletId] = useState<string>('');
  const [search, setSearch] = useState('');

  // dialogs
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [saving, setSaving] = useState(false);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);

  /* fetch categories on mount */
  useEffect(() => {
    fetchCategories();
    fetchWallets();
  }, [fetchCategories, fetchWallets]);

  /* build filters and fetch transactions */
  const applyFilters = useCallback(() => {
    const { dateFrom, dateTo } = monthToRange(filterMonth);
    const filters: Record<string, string> = { dateFrom, dateTo };

    if (filterType !== 'all') {
      filters.type = filterType;
    }
    if (filterCategoryId) {
      filters.category_id = filterCategoryId;
    }

    fetchTransactions(filters as any);
  }, [filterType, filterCategoryId, filterMonth, fetchTransactions]);

  useEffect(() => {
    applyFilters();
  }, [applyFilters]);

  /* helpers for month navigation */
  function changeMonth(delta: number) {
    const [year, m] = filterMonth.split('-').map(Number);
    const d = new Date(year, m - 1 + delta, 1);
    setFilterMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  /* dialog handlers */
  function openCreate() {
    setEditingTransaction(null);
    setDialogOpen(true);
  }

  function openEdit(tx: Transaction) {
    setEditingTransaction(tx);
    setDialogOpen(true);
  }

  async function handleFormSubmit(data: TransactionFormData) {
    setSaving(true);
    try {
      const payload = {
        category_id: data.category_id || null,
        description: data.description?.trim() || 'Sem descrição',
        amount: data.amount,
        type: data.type as 'income' | 'expense',
        date: data.date,
        wallet_id: data.wallet_id || null,
        receipt_url: data.receipt_url ?? null,
        bill_due_date: data.bill_due_date ?? null,
      };

      if (editingTransaction) {
        await updateTransaction(editingTransaction.id, payload);
        await fetchWallets(); // atualiza saldo exibido das carteiras na hora
      } else {
        if (!canCreateTransaction) {
          alert('Limite de transações atingido! Atualize para PRO.');
          return;
        }
        await createTransaction({ ...payload, user_id: '' });
        refreshPlan();
      }
      setDialogOpen(false);
      setEditingTransaction(null);
      applyFilters();
    } catch (err) {
      console.error('TransactionsPage handleFormSubmit error:', err);
      // error handled in hook
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await deleteTransaction(deleteTarget.id);
      setDeleteTarget(null);
      applyFilters();
      await fetchWallets(); // atualiza saldo exibido das carteiras na hora
    } catch (err: any) {
      // mostra o erro real em vez de engolir — ajuda a diagnosticar
      console.error('[TransactionsPage] Erro ao excluir/reverter saldo:', err);
      alert(`Não foi possível excluir/reverter o saldo:\n${err?.message || err}`);
    } finally {
      setSaving(false);
    }
  }

  function getCategoryForTransaction(tx: Transaction) {
    if (tx.category) return tx.category;
    return categories.find((c) => c.id === tx.category_id) ?? null;
  }

  const walletById = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);

  // Wallet and text filters run on the already-loaded month
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filterWalletId && tx.wallet_id !== filterWalletId) return false;
      if (!q) return true;
      const cat = tx.category?.name ?? categories.find((c) => c.id === tx.category_id)?.name ?? '';
      return (tx.description ?? '').toLowerCase().includes(q) || cat.toLowerCase().includes(q);
    });
  }, [transactions, filterWalletId, search, categories]);

  const groups = useMemo(() => {
    const out: { date: string; net: number; items: Transaction[] }[] = [];
    for (const tx of visible) {
      const last = out[out.length - 1];
      const delta = tx.type === 'income' ? tx.amount : -tx.amount;
      if (last && last.date === tx.date) {
        last.items.push(tx);
        last.net += delta;
      } else {
        out.push({ date: tx.date, net: delta, items: [tx] });
      }
    }
    return out;
  }, [visible]);

  /* ─── render ─── */

  function handleExportCSV() {
    const { dateFrom, dateTo } = monthToRange(filterMonth);
    const filename = `transacoes-${filterMonth}`;
    exportTransactionsToCSV(transactions, filename, {
      dateFrom,
      dateTo,
      categoryId: filterCategoryId || undefined,
    });
  }

  return (
    <div className="space-y-5">
      <PlanBanner />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Transações</h1>
          <div className="mt-1 flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" onClick={() => changeMonth(-1)} aria-label="Mês anterior">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[130px] text-center text-sm font-medium first-letter:uppercase">
              {formatMonthLabel(filterMonth)}
            </span>
            <Button variant="ghost" size="icon-sm" onClick={() => changeMonth(1)} aria-label="Próximo mês">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExportCSV} className="gap-2">
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Exportar</span> CSV
          </Button>
          <Button onClick={openCreate} className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2">
            <Plus className="h-4 w-4" />
            Nova
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">{error}</div>
      )}

      {/* Month summary */}
      <Card>
        <CardContent className="grid grid-cols-3 divide-x p-0">
          <div className="p-3 sm:p-4 min-w-0">
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-600" /> Entradas
            </p>
            <p className="mt-0.5 text-sm sm:text-xl font-bold tracking-tight text-emerald-600 break-words">
              {formatCurrency(stats.total_income)}
            </p>
          </div>
          <div className="p-3 sm:p-4 min-w-0">
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <TrendingDown className="h-3.5 w-3.5 text-red-600" /> Saídas
            </p>
            <p className="mt-0.5 text-sm sm:text-xl font-bold tracking-tight text-red-600 break-words">
              {formatCurrency(stats.total_expense)}
            </p>
          </div>
          <div className="p-3 sm:p-4 min-w-0">
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <WalletIcon className="h-3.5 w-3.5 text-indigo-600" /> Resultado
            </p>
            <p
              className={cn(
                'mt-0.5 text-sm sm:text-xl font-bold tracking-tight break-words',
                stats.balance >= 0 ? 'text-foreground' : 'text-red-600',
              )}
            >
              {formatCurrency(stats.balance)}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative lg:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar lançamento..."
            className="pl-9"
          />
        </div>
        <div className="flex rounded-lg border bg-muted p-0.5 self-start">
          {(['all', 'income', 'expense'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-all',
                filterType === t ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t === 'all' ? 'Todas' : t === 'income' ? 'Entradas' : 'Saídas'}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 lg:flex">
          <Select value={filterCategoryId || '__all__'} onValueChange={(v) => setFilterCategoryId(v === '__all__' ? '' : (v ?? ''))}>
            <SelectTrigger className="w-full lg:w-52">
              <SelectValue>
                {(v: string) => {
                  const c = categories.find((x) => x.id === v);
                  return c ? `${c.icon} ${c.name}` : 'Todas as categorias';
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todas as categorias</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  <span className="flex items-center gap-2">
                    <span>{cat.icon}</span>
                    <span>{cat.name}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterWalletId || '__all__'} onValueChange={(v) => setFilterWalletId(v === '__all__' ? '' : (v ?? ''))}>
            <SelectTrigger className="w-full lg:w-52">
              <SelectValue>
                {(v: string) => wallets.find((w) => w.id === v)?.name ?? 'Todas as contas'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todas as contas</SelectItem>
              {wallets.map((w) => (
                <SelectItem key={w.id} value={w.id}>
                  {w.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading && transactions.length === 0 && (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      )}

      {!loading && transactions.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-4 text-5xl">🧾</div>
            <h3 className="text-lg font-semibold">Nenhum lançamento neste mês</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Registre uma receita ou despesa para ela aparecer aqui.
            </p>
            <Button onClick={openCreate} className="mt-4 bg-indigo-600 hover:bg-indigo-700 text-white gap-2">
              <Plus className="h-4 w-4" />
              Nova transação
            </Button>
          </CardContent>
        </Card>
      )}

      {transactions.length > 0 && visible.length === 0 && (
        <p className="py-10 text-center text-sm text-muted-foreground">
          Nenhum lançamento encontrado com esses filtros.
        </p>
      )}

      {/* Transactions grouped by day */}
      {groups.length > 0 && (
        <Card className="gap-0 overflow-hidden py-0">
          <CardContent className="p-0">
            {groups.map((g) => (
              <div key={g.date}>
                <div className="sticky top-0 z-[1] flex items-center justify-between gap-2 border-b bg-muted/60 px-4 py-2 text-xs backdrop-blur">
                  <span className="font-medium text-muted-foreground">{dayLabel(g.date)}</span>
                  <span className={cn('font-medium tabular-nums', g.net >= 0 ? 'text-emerald-600' : 'text-muted-foreground')}>
                    {g.net >= 0 ? '+' : '−'} {formatCurrency(Math.abs(g.net))}
                  </span>
                </div>
                <div className="divide-y">
                  {g.items.map((tx) => {
                    const cat = getCategoryForTransaction(tx);
                    const isIncome = tx.type === 'income';
                    const wallet = tx.wallet_id ? walletById.get(tx.wallet_id) : undefined;
                    return (
                      <div
                        key={tx.id}
                        className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
                      >
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg"
                          style={{ backgroundColor: (cat?.color ?? '#6b7280') + '22' }}
                        >
                          {cat?.icon ?? (isIncome ? '💰' : '💸')}
                        </div>

                        <button
                          type="button"
                          onClick={() => openEdit(tx)}
                          className="min-w-0 flex-1 text-left"
                          aria-label={`Editar ${tx.description}`}
                        >
                          <p className="truncate text-sm font-medium">{tx.description}</p>
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                            <span className="truncate">
                              {cat?.name ?? 'Sem categoria'}
                              {wallet ? ` · ${wallet.name}` : ''}
                            </span>
                            {wallet?.type === 'credit_card' && <CreditCard className="h-3 w-3 shrink-0" />}
                            {tx.bill_due_date && (
                              <span className="shrink-0 rounded bg-amber-100 px-1 text-[10px] text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                                vence {new Date(tx.bill_due_date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                              </span>
                            )}
                          </p>
                        </button>

                        {tx.receipt_url && (
                          <button
                            type="button"
                            onClick={() => setReceiptPreview(tx.receipt_url!)}
                            className="shrink-0 rounded-md p-1.5 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950"
                            aria-label="Ver comprovante"
                            title="Ver comprovante"
                          >
                            <Paperclip className="h-4 w-4" />
                          </button>
                        )}

                        <div className="flex shrink-0 flex-col items-end gap-0.5 md:flex-row md:items-center md:gap-2">
                          <span
                            className={cn(
                              'text-sm font-semibold tabular-nums',
                              isIncome ? 'text-emerald-600' : 'text-foreground',
                            )}
                          >
                            {isIncome ? '+' : '−'} {formatCurrency(tx.amount)}
                          </span>
                          <div className="flex gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
                            <Button variant="ghost" size="icon" className="h-7 w-7 md:h-8 md:w-8" onClick={() => openEdit(tx)} aria-label="Editar">
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 md:h-8 md:w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                              onClick={() => setDeleteTarget(tx)}
                              aria-label="Excluir"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingTransaction ? 'Editar Transação' : 'Nova Transação'}
            </DialogTitle>
          </DialogHeader>

          <TransactionForm
            onSubmit={handleFormSubmit}
            initialData={editingTransaction ?? undefined}
            isLoading={saving}
          />
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Excluir Transação</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">
            Tem certeza que deseja excluir a transação{' '}
            <strong>&quot;{deleteTarget?.description}&quot;</strong>?
            Esta ação não pode ser desfeita.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Receipt Preview Dialog */}
      <Dialog open={!!receiptPreview} onOpenChange={(open) => !open && setReceiptPreview(null)}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle>Comprovante</DialogTitle>
          </DialogHeader>
          <div className="p-4 pt-0">
            {receiptPreview?.toLowerCase().endsWith('.pdf') ? (
              <iframe
                src={receiptPreview}
                className="w-full h-[60vh] rounded-lg border"
                title="Comprovante PDF"
              />
            ) : (
              <img
                src={receiptPreview ?? ''}
                alt="Comprovante"
                className="w-full rounded-lg border object-contain max-h-[60vh]"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
