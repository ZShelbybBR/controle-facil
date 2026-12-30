import { useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils';
import type { ScheduledTransaction, SchedulePayment, Transaction } from '@/types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule: ScheduledTransaction | null;
  payments: SchedulePayment[];
  transactions: Transaction[];
}

const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Dinheiro', pix: 'PIX', credit_card: 'Cartão Crédito',
  debit_card: 'Cartão Débito', transfer: 'Transferência', boleto: 'Boleto', other: 'Outro',
};

/** Acha o comprovante de um pagamento casando com a transação real (mesma carteira+valor+data) */
function findReceipt(payment: SchedulePayment, transactions: Transaction[]): string | null {
  if (!transactions?.length) return null;
  const paidDate = parseISO(payment.paid_at);
  const dateStr = format(paidDate, 'yyyy-MM-dd');
  const tx = transactions.find((t) =>
    t.wallet_id === payment.wallet_id &&
    t.receipt_url &&
    Math.abs(Number(t.amount) - Number(payment.amount_paid)) < 0.01 &&
    t.date === dateStr,
  );
  return tx?.receipt_url || null;
}

export function ScheduleDetailDialog({ open, onOpenChange, schedule, payments, transactions }: Props) {
  const history = useMemo(
    () => payments
      .filter((p) => p.schedule_id === schedule?.id)
      .sort((a, b) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime()),
    [payments, schedule],
  );

  const latestReceipt = schedule?.receipt_url || null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            🗂️ {schedule?.description || 'Informações'}
          </DialogTitle>
        </DialogHeader>

        {!schedule ? (
          <p className="text-sm text-muted-foreground">Nenhum agendamento selecionado.</p>
        ) : (
          <div className="space-y-5">
            {/* Dados da despesa */}
            <div className="rounded-xl border p-4 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className={`text-2xl font-bold ${schedule.type === 'expense' ? 'text-red-600' : 'text-green-600'}`}>
                  {schedule.type === 'expense' ? '-' : '+'}{formatCurrency(schedule.amount)}
                </span>
                <div className="flex gap-1.5">
                  <Badge variant="outline">{schedule.is_recurring ? '🔁 Recorrente' : '↪️ Única'}</Badge>
                  <Badge variant="outline">{schedule.type === 'expense' ? '💸 Despesa' : '💰 Receita'}</Badge>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                <div><span className="text-muted-foreground">📅 Vencimento:</span> <strong>{format(parseISO(schedule.due_date), "dd 'de' MMM 'de' yyyy", { locale: ptBR })}</strong></div>
                <div><span className="text-muted-foreground">💳 Forma:</span> <strong>{PAYMENT_LABELS[schedule.payment_method] || schedule.payment_method}</strong></div>
                {schedule.category && (
                  <div><span className="text-muted-foreground">🏷️ Categoria:</span> <strong>{schedule.category.icon} {schedule.category.name}</strong></div>
                )}
                {schedule.wallet && (
                  <div><span className="text-muted-foreground">🏦 Conta vinculada:</span> <strong>{schedule.wallet.icon} {schedule.wallet.name}</strong></div>
                )}
                {schedule.notes && (
                  <div className="col-span-2"><span className="text-muted-foreground">📝 Obs:</span> {schedule.notes}</div>
                )}
              </div>
            </div>

            {/* Último comprovante */}
            {latestReceipt && (
              <div className="rounded-xl border border-green-200 bg-green-50 dark:bg-green-950/30 p-4">
                <p className="text-sm font-medium text-green-700 dark:text-green-400 mb-1">
                  📎 Último comprovante
                </p>
                <a href={latestReceipt} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline break-all">
                  {latestReceipt}
                </a>
              </div>
            )}

            {/* Histórico de pagamentos */}
            <div>
              <h3 className="text-sm font-semibold mb-2">
                💰 Histórico de pagamentos ({history.length})
              </h3>
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground py-3 text-center">
                  Nenhum pagamento registrado ainda.
                </p>
              ) : (
                <div className="space-y-2">
                  {history.map((p) => {
                    const receipt = findReceipt(p, transactions);
                    return (
                      <div key={p.id} className="rounded-lg border p-3 flex items-center gap-3 flex-wrap">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">
                            {formatCurrency(p.amount_paid)}
                            {p.is_full_payment && (
                              <span className="ml-2 text-xs text-green-600 font-semibold">(integral)</span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {String(p.month).padStart(2, '0')}/{p.year}
                            {p.wallet && ` · ${p.wallet.icon} ${p.wallet.name}`}
                            {' · '}
                            {format(parseISO(p.paid_at), "dd/MM/yyyy 'às' HH:mm")}
                          </p>
                        </div>
                        {receipt ? (
                          <a href={receipt} target="_blank" rel="noopener noreferrer">
                            <Button size="sm" variant="outline">📎 Comprovante</Button>
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">sem anexo</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}