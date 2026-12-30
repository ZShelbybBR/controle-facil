import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { Wallet } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { creditCardInfo, isCreditCard, payCreditCardBill } from '@/lib/wallets';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const selectClass =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

function parseAmount(value: string) {
  const v = value.trim();
  // "1.234,56" or "100,50" (pt-BR) — or "100.50"
  const normalized = v.includes(',') ? v.replace(/\./g, '').replace(',', '.') : v;
  return parseFloat(normalized) || 0;
}

function toInput(value: number) {
  return value.toFixed(2).replace('.', ',');
}

interface PayCreditBillDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wallets: Wallet[];
  /** Card to preselect */
  cardId?: string | null;
  /** Called after a successful payment (refresh balances) */
  onPaid: () => void | Promise<void>;
}

export function PayCreditBillDialog({ open, onOpenChange, wallets, cardId, onPaid }: PayCreditBillDialogProps) {
  const cards = useMemo(
    () => wallets.filter((w) => isCreditCard(w) && w.is_active !== false),
    [wallets],
  );
  const accounts = useMemo(
    () => wallets.filter((w) => !isCreditCard(w) && w.is_active !== false),
    [wallets],
  );

  const [selectedCard, setSelectedCard] = useState('');
  const [fromId, setFromId] = useState('');
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Reset the form every time it opens
  useEffect(() => {
    if (!open) return;
    const initial =
      cards.find((c) => c.id === cardId) ??
      cards.find((c) => creditCardInfo(c).bill > 0) ??
      cards[0];
    setSelectedCard(initial?.id ?? '');
    setAmount(initial ? toInput(creditCardInfo(initial).bill) : '');
    setFromId(accounts.length === 1 ? accounts[0].id : '');
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const card = cards.find((c) => c.id === selectedCard);
  const info = card ? creditCardInfo(card) : null;
  const from = accounts.find((a) => a.id === fromId);
  const amountNum = parseAmount(amount);
  const fromAfter = from ? Number(from.balance || 0) - amountNum : null;

  async function handlePay() {
    if (!card || !from || amountNum <= 0) return;
    setSaving(true);
    setError('');
    try {
      await payCreditCardBill(card.id, from.id, amountNum);
      await onPaid();
      onOpenChange(false);
    } catch (err) {
      console.error('[PayCreditBillDialog] erro ao pagar fatura:', err);
      setError(err instanceof Error ? err.message : 'Não foi possível pagar a fatura');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>💳 Pagar fatura do cartão</DialogTitle>
          <DialogDescription>
            O valor sai da conta que você escolher e volta como limite para o cartão.
          </DialogDescription>
        </DialogHeader>

        {cards.length === 0 ? (
          <p className="text-sm text-muted-foreground">Você ainda não tem cartão de crédito cadastrado.</p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="pay-card">Cartão</Label>
              <select
                id="pay-card"
                value={selectedCard}
                onChange={(e) => {
                  setSelectedCard(e.target.value);
                  const c = cards.find((x) => x.id === e.target.value);
                  setAmount(c ? toInput(creditCardInfo(c).bill) : '');
                }}
                className={selectClass}
              >
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — fatura {formatCurrency(creditCardInfo(c).bill)}
                  </option>
                ))}
              </select>
              {info && (
                <p className="text-xs text-muted-foreground">
                  Fatura atual: <strong className="text-red-600">{formatCurrency(info.bill)}</strong>
                  {info.limit > 0 && <> · Limite disponível: {formatCurrency(info.available)}</>}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="pay-from">Pagar com o saldo de qual conta?</Label>
              <select id="pay-from" value={fromId} onChange={(e) => setFromId(e.target.value)} className={selectClass}>
                <option value="">— Escolha a conta —</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.icon} {a.name} ({formatCurrency(Number(a.balance || 0))})
                  </option>
                ))}
              </select>
              {accounts.length === 0 && (
                <p className="text-xs text-amber-600">
                  Cadastre uma conta (corrente, poupança, dinheiro...) para pagar a fatura.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="pay-amount">Valor do pagamento</Label>
              <Input
                id="pay-amount"
                inputMode="decimal"
                placeholder="0,00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              {info && info.bill > 0 && (
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => setAmount(toInput(info.bill))}>
                    Valor total
                  </Button>
                </div>
              )}
            </div>

            {card && from && amountNum > 0 && info && (
              <div className="rounded-lg bg-muted/60 px-3 py-2 text-sm space-y-1">
                <p>
                  {from.name}: {formatCurrency(Number(from.balance || 0))} →{' '}
                  <strong className={fromAfter !== null && fromAfter < 0 ? 'text-red-600' : ''}>
                    {formatCurrency(fromAfter ?? 0)}
                  </strong>
                </p>
                <p>
                  Fatura de {card.name}: {formatCurrency(info.bill)} →{' '}
                  <strong>{formatCurrency(Math.max(0, info.bill - amountNum))}</strong>
                </p>
                {info.limit > 0 && (
                  <p>
                    Limite disponível: {formatCurrency(info.available)} →{' '}
                    <strong className="text-green-600">{formatCurrency(info.available + amountNum)}</strong>
                  </p>
                )}
                {amountNum > info.bill + 0.005 && (
                  <p className="text-amber-600 text-xs">
                    Valor maior que a fatura: a diferença fica como crédito no cartão.
                  </p>
                )}
                {fromAfter !== null && fromAfter < 0 && (
                  <p className="text-red-600 text-xs">A conta escolhida vai ficar com saldo negativo.</p>
                )}
              </div>
            )}

            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button
            onClick={handlePay}
            disabled={!card || !from || amountNum <= 0 || saving}
            className="bg-amber-600 hover:bg-amber-700 text-white gap-2"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Pagar {formatCurrency(amountNum)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
