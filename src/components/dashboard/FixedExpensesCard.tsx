import { useState, useMemo, useCallback } from 'react';
import { useTransactions } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { useFixedExpensePayments } from '@/hooks/useFixedExpensePayments';
import { formatCurrency } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PayFixedExpenseDialog } from './PayFixedExpenseDialog';
import {
  CreditCard, Home, Zap, Coffee, ShoppingCart, Car, Heart, Film,
  BookOpen, DollarSign, Wallet, Recycle, CheckCircle2, Clock,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ReactNode> = {
  'shopping-cart': <ShoppingCart className="h-4 w-4" />,
  'credit-card': <CreditCard className="h-4 w-4" />,
  home: <Home className="h-4 w-4" />,
  zap: <Zap className="h-4 w-4" />,
  coffee: <Coffee className="h-4 w-4" />,
  gift: <DollarSign className="h-4 w-4" />,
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

function getNextDueDateFromDay(dueDay: number): string {
  const now = new Date();
  const currentDay = now.getDate();
  const dueDate =
    currentDay <= dueDay
      ? new Date(now.getFullYear(), now.getMonth(), dueDay)
      : new Date(now.getFullYear(), now.getMonth() + 1, dueDay);
  if (dueDate < now) {
    return new Date(now.getFullYear(), now.getMonth() + 1, dueDay)
      .toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
  }
  return dueDate.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
}

export function FixedExpensesCard() {
  const { transactions } = useTransactions();
  const { categories } = useCategories();
  const { getPaymentStatus, fetchPayments } = useFixedExpensePayments();

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const [payingCategory, setPayingCategory] = useState<{
    id: string;
    name: string;
    icon: string;
    color: string;
  } | null>(null);

  // Fixed categories
  const fixedCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense' && c.is_fixed_expense),
    [categories],
  );

  // Total spent per category THIS MONTH (exclui transações de pagamento)
  const spentByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    const monthStart = new Date(currentYear, currentMonth - 1, 1);
    const monthEnd = new Date(currentYear, currentMonth, 0, 23, 59, 59);
    for (const t of transactions) {
      const tDate = new Date(t.date);
      if (
        t.type === 'expense' &&
        t.category_id &&
        tDate >= monthStart &&
        tDate <= monthEnd &&
        !t.description?.includes('(pagamento mensal)')
      ) {
        map[t.category_id] = (map[t.category_id] || 0) + t.amount;
      }
    }
    return map;
  }, [transactions, currentMonth, currentYear]);

  // Build list with payment status
  const fixedExpenses = useMemo(() => {
    return fixedCategories
      .map((cat) => {
        const amount = spentByCategory[cat.id] || 0;
        const status = getPaymentStatus(cat.id, currentMonth, currentYear);
        return {
          id: cat.id,
          name: cat.name,
          icon: cat.icon,
          color: cat.color,
          dueDay: cat.fixed_due_day,
          amount,
          ...status,
          remaining: amount - status.totalPaid,
        };
      })
      .sort((a, b) => {
        // Unpaid first, then partial, then paid
        if (a.isFullPaid !== b.isFullPaid) return a.isFullPaid ? 1 : -1;
        if (a.isPartialPaid !== b.isPartialPaid) return a.isPartialPaid ? 1 : -1;
        return b.amount - a.amount;
      });
  }, [fixedCategories, spentByCategory, getPaymentStatus, currentMonth, currentYear]);

  const totalFixed = fixedExpenses.reduce((s, e) => s + e.amount, 0);
  const totalPaid = fixedExpenses.reduce((s, e) => s + e.totalPaid, 0);
  const paidCount = fixedExpenses.filter((e) => e.isFullPaid).length;

  const handlePaid = useCallback(() => {
    fetchPayments();
  }, [fetchPayments]);

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Recycle className="h-5 w-5 text-indigo-600" />
            Despesas Fixas
          </CardTitle>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <span className={`font-medium ${paidCount === fixedExpenses.length && fixedExpenses.length > 0 ? 'text-green-600' : ''}`}>
              {paidCount}/{fixedExpenses.length}
            </span>
            <span>pagas</span>
          </div>
        </CardHeader>
        <CardContent>
          {fixedExpenses.length === 0 ? (
            <div className="text-center py-4 text-muted-foreground text-sm">
              Nenhuma despesa fixa cadastrada
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {fixedExpenses.map((expense) => (
                  <div
                    key={expense.id}
                    className={`flex items-center gap-2 py-2 px-2 rounded-lg transition-colors ${
                      expense.isFullPaid
                        ? 'bg-green-50 dark:bg-green-950/20'
                        : expense.isPartialPaid
                        ? 'bg-amber-50 dark:bg-amber-950/20'
                        : 'hover:bg-muted/50'
                    }`}
                  >
                    {/* Status icon */}
                    <div
                      className="h-8 w-8 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: expense.isFullPaid
                          ? '#22c55e20'
                          : expense.isPartialPaid
                          ? '#eab30820'
                          : `${expense.color}20`,
                        color: expense.isFullPaid
                          ? '#22c55e'
                          : expense.isPartialPaid
                          ? '#eab308'
                          : expense.color,
                      }}
                    >
                      {expense.isFullPaid ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : expense.isPartialPaid ? (
                        <Clock className="h-4 w-4" />
                      ) : (
                        getIcon(expense.icon || 'wallet')
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate flex items-center gap-1.5">
                        {expense.name}
                        {expense.amount === 0 && !expense.isFullPaid && (
                          <span className="text-[10px] text-muted-foreground italic">(sem lançamento)</span>
                        )}
                        {expense.isFullPaid && (
                          <Badge variant="outline" className="text-[10px] h-4 px-1 text-green-600 border-green-300 bg-green-50 dark:bg-green-950/30">
                            Paga
                          </Badge>
                        )}
                        {expense.isPartialPaid && (
                          <Badge variant="outline" className="text-[10px] h-4 px-1 text-amber-600 border-amber-300 bg-amber-50 dark:bg-amber-950/30">
                            Parcial
                          </Badge>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {expense.dueDay
                          ? `Vence dia ${expense.dueDay} · próx: ${getNextDueDateFromDay(expense.dueDay)}`
                          : 'Vencimento não definido'}
                        {expense.isPartialPaid && (
                          <span className="text-amber-600 ml-1">
                            · Resta {formatCurrency(expense.remaining)}
                          </span>
                        )}
                        {expense.isFullPaid && expense.lastPayment?.wallet && (
                          <span className="text-green-600 ml-1">
                            · {expense.lastPayment.wallet.icon} {expense.lastPayment.wallet.name}
                          </span>
                        )}
                      </p>
                    </div>

                    {/* Amount + Pay button */}
                    <div className="flex items-center gap-2 shrink-0">
                      <p className={`font-semibold text-sm ${
                        expense.isFullPaid
                          ? 'text-green-600 line-through opacity-50'
                          : expense.isPartialPaid
                          ? 'text-amber-600'
                          : expense.amount > 0
                          ? 'text-red-600'
                          : 'text-muted-foreground'
                      }`}>
                        {expense.amount > 0
                          ? formatCurrency(expense.amount)
                          : '—'}
                      </p>
                      {!expense.isFullPaid && (
                        <Button
                          size="sm"
                          variant={expense.isPartialPaid ? 'secondary' : expense.amount > 0 ? 'default' : 'outline'}
                          className="h-7 text-xs px-2"
                          onClick={() =>
                            setPayingCategory({
                              id: expense.id,
                              name: expense.name,
                              icon: expense.icon,
                              color: expense.color,
                            })
                          }
                        >
                          {expense.isPartialPaid ? 'Complementar' : 'Pagar'}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Summary bar */}
              <div className="mt-4 pt-3 border-t space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Total do mês</span>
                  <span className="font-bold">{formatCurrency(totalFixed)}</span>
                </div>
                {totalPaid > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-green-600">Total pago</span>
                    <span className="font-bold text-green-600">{formatCurrency(totalPaid)}</span>
                  </div>
                )}
                {totalFixed - totalPaid > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-red-600">Restante</span>
                    <span className="font-bold text-red-600">
                      {formatCurrency(totalFixed - totalPaid)}
                    </span>
                  </div>
                )}
                {/* Progress bar */}
                {totalFixed > 0 && (
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min((totalPaid / totalFixed) * 100, 100)}%`,
                        backgroundColor:
                          totalPaid >= totalFixed
                            ? '#22c55e'
                            : totalPaid > 0
                            ? '#eab308'
                            : '#94a3b8',
                      }}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Pay Dialog */}
      {payingCategory && (
        <PayFixedExpenseDialog
          open={!!payingCategory}
          onOpenChange={(open) => {
            if (!open) setPayingCategory(null);
          }}
          category={payingCategory}
          totalDue={spentByCategory[payingCategory.id] || 0}
          onPaid={handlePaid}
        />
      )}
    </>
  );
}
