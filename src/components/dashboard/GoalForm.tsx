import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import type { Goal, Wallet } from '@/types';

interface GoalFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: { title: string; target_amount: number; wallet_id: string | null; month: number; year: number }) => Promise<void>;
  wallets: Wallet[];
  initialData?: Goal | null;
  isLoading?: boolean;
  currentMonth: number;
  currentYear: number;
}

export function GoalForm({
  open,
  onOpenChange,
  onSubmit,
  wallets,
  initialData,
  isLoading,
  currentMonth,
  currentYear,
}: GoalFormProps) {
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [walletId, setWalletId] = useState<string>('none');

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title);
      setTargetAmount(Number(initialData.target_amount).toString());
      setWalletId(initialData.wallet_id || 'none');
    } else {
      setTitle('');
      setTargetAmount('');
      setWalletId('none');
    }
  }, [initialData, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(targetAmount.replace(/[^\d.,]/g, '').replace(',', '.'));
    if (!title.trim() || isNaN(parsed) || parsed <= 0) return;

    await onSubmit({
      title: title.trim(),
      target_amount: parsed,
      wallet_id: walletId === 'none' ? null : walletId,
      month: currentMonth,
      year: currentYear,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {initialData ? '✏️ Editar Meta' : '🎯 Nova Meta'}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="goal-title">Título</Label>
            <Input
              id="goal-title"
              placeholder="Ex: Reserva de emergência"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="goal-amount">Valor da Meta (R$)</Label>
            <Input
              id="goal-amount"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0,00"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Carteira/Vinculo</Label>
            <Select value={walletId} onValueChange={(v) => setWalletId(v ?? 'none')}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Selecione uma carteira" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nenhuma</SelectItem>
                {wallets.map((wallet) => (
                  <SelectItem key={wallet.id} value={wallet.id}>
                    {wallet.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading || !title.trim() || !targetAmount}>
              {isLoading ? 'Salvando...' : initialData ? 'Salvar' : 'Criar Meta'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
