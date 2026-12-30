import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';
import type { ScheduledTransaction } from '@/types';

interface Props {
  schedule: ScheduledTransaction;
  paidInfo: { totalPaid: number; isFullPaid: boolean; isPartialPaid: boolean };
  onPay: (schedule: ScheduledTransaction) => void;
  onEdit: (schedule: ScheduledTransaction) => void;
  onDelete: (id: string) => void;
  onDetails: (schedule: ScheduledTransaction) => void;
  loading?: boolean;
}

const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Dinheiro', pix: 'PIX', credit_card: 'Cartão Crédito',
  debit_card: 'Cartão Débito', transfer: 'Transferência', boleto: 'Boleto', other: 'Outro',
};

export function ScheduleCard({ schedule, paidInfo, onPay, onEdit, onDelete, onDetails, loading }: Props) {
  const isExpense = schedule.type === 'expense';
  const isOverdue = schedule.status === 'pending' && parseISO(schedule.due_date) < new Date();
  const paidThisMonth = paidInfo.totalPaid > 0;
  const showRemaining = paidInfo.isPartialPaid;
  const remaining = Math.max(Number(schedule.amount) - paidInfo.totalPaid, 0);

  const statusBadge = paidInfo.isFullPaid ? (
    <Badge className="bg-green-100 text-green-800">✅ Paga</Badge>
  ) : paidInfo.isPartialPaid ? (
    <Badge className="bg-amber-100 text-amber-800">⏳ Parcial</Badge>
  ) : isOverdue ? (
    <Badge className="bg-red-100 text-red-800">🔴 Vencida</Badge>
  ) : (
    <Badge className="bg-yellow-100 text-yellow-800">⏳ Pendente</Badge>
  );

  return (
    <div className={`rounded-xl border p-4 transition-all ${
      isOverdue ? 'border-red-300 bg-red-50/50' : 'bg-white dark:bg-gray-900'
    }`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            {statusBadge}
            <Badge variant="outline" className="text-xs">
              {isExpense ? '💸 Despesa' : '💰 Receita'}
            </Badge>
            <Badge variant="outline" className="text-xs">
              {schedule.is_recurring ? '🔁 Recorrente' : '↪️ Única'}
            </Badge>
            {schedule.category && (
              <span className="text-xs text-muted-foreground">
                {schedule.category.icon} {schedule.category.name}
              </span>
            )}
          </div>

          {/* Valor + Descrição */}
          <h3 className={`text-lg font-bold ${isExpense ? 'text-red-600' : 'text-green-600'}`}>
            {isExpense ? '-' : '+'}{formatCurrency(schedule.amount)}
          </h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            {schedule.description || 'Sem descrição'}
          </p>

          {/* Info Grid */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-3 text-sm">
            <div>
              <span className="text-muted-foreground">📅 Vencimento:</span>{' '}
              <span className="font-medium">{format(parseISO(schedule.due_date), "dd 'de' MMM", { locale: ptBR })}</span>
            </div>
            <div>
              <span className="text-muted-foreground">💳 Forma:</span>{' '}
              <span className="font-medium">{PAYMENT_LABELS[schedule.payment_method] || schedule.payment_method}</span>
            </div>
            {paidThisMonth && (
              <div className="col-span-2">
                <span className="text-muted-foreground">💰 Pago este mês:</span>{' '}
                <span className="font-medium text-green-600">{formatCurrency(paidInfo.totalPaid)}</span>
                {showRemaining && (
                  <span className="text-amber-600"> · Resta {formatCurrency(remaining)}</span>
                )}
              </div>
            )}
            {schedule.wallet && !paidThisMonth && (
              <div className="col-span-2">
                <span className="text-muted-foreground">🏦 Conta vinculada:</span>{' '}
                <span>{schedule.wallet.icon} {schedule.wallet.name}</span>
              </div>
            )}
          </div>

          {/* Ações: Pagar / Editar / Apagar */}
          <div className="flex gap-2 mt-4 flex-wrap">
            {!paidInfo.isFullPaid && (
              <Button size="sm" onClick={() => onPay(schedule)} disabled={loading}
                className="bg-green-600 hover:bg-green-700 text-white">
                💳 Pagar
              </Button>
            )}
            {paidInfo.isFullPaid && (
              <span className="inline-flex items-center text-xs text-green-600 font-medium">
                ✅ Paga {schedule.status === 'confirmed' ? '' : 'este mês'}
              </span>
            )}
            <Button size="sm" variant="outline" onClick={() => onEdit(schedule)} disabled={loading}>
              ✏️ Editar
            </Button>
            <Button size="sm" variant="outline" onClick={() => onDetails(schedule)} disabled={loading}>
              🗂️ Detalhes
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onDelete(schedule.id)} disabled={loading}
              className="text-red-500 hover:text-red-700">
              🗑️ Apagar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}