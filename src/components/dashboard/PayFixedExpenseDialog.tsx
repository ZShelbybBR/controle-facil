import { useState, useRef, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { useUploadReceipt } from '@/hooks/useUploadReceipt';
import { useWallets } from '@/hooks/useWallets';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Loader2,
  CheckCircle,
  AlertCircle,
  FileText,
  X,
} from 'lucide-react';

interface PayFixedExpenseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: {
    id: string;
    name: string;
    icon: string;
    color: string;
  };
  totalDue: number;
  onPaid: () => void;
}

export function PayFixedExpenseDialog({
  open,
  onOpenChange,
  category,
  totalDue,
  onPaid,
}: PayFixedExpenseDialogProps) {
  const { user } = useAuth();
  const { wallets, fetchWallets } = useWallets();
  const { upload } = useUploadReceipt();
  const fileRef = useRef<HTMLInputElement>(null);

  const [payFull, setPayFull] = useState(true);
  const [amount, setAmount] = useState(totalDue.toString());
  const [walletId, setWalletId] = useState('');
  const [receiptSupabaseUrl, setReceiptSupabaseUrl] = useState<string | null>(null);
  const [receiptDriveUrl, setReceiptDriveUrl] = useState<string | null>(null);
  const [uploadingSupabase, setUploadingSupabase] = useState(false);
  const [uploadingDrive, setUploadingDrive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!open) {
      const timer = setTimeout(() => {
        setPayFull(true);
        setAmount(totalDue.toString());
        setWalletId('');
        setReceiptSupabaseUrl(null);
        setReceiptDriveUrl(null);
        setError('');
        setSuccessMsg('');
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [open, totalDue]);

  useEffect(() => {
    if (open && wallets.length === 0) fetchWallets();
  }, [open, wallets.length, fetchWallets]);

  const amountNum = payFull ? totalDue : parseFloat(amount) || 0;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setError('');
    setSuccessMsg('');
    setUploadingSupabase(true);
    setUploadingDrive(true);

    try {
      const result = await upload(file, user.id, 'receipts/fixed_expenses');
      setReceiptSupabaseUrl(result.supabaseUrl);
      setReceiptDriveUrl(result.driveUrl);
      if (result.driveUrl) {
        setSuccessMsg('Comprovante enviado para o Google Drive!');
      } else if (!result.supabaseUrl) {
        setError('Falha ao enviar no Supabase Storage.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar comprovante');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
      setUploadingSupabase(false);
      setUploadingDrive(false);
    }
  };

  const handleRemoveReceipt = () => {
    setReceiptSupabaseUrl(null);
    setReceiptDriveUrl(null);
    setSuccessMsg('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setPayFull(true);
      setAmount(totalDue.toString());
      setWalletId('');
      setReceiptSupabaseUrl(null);
      setReceiptDriveUrl(null);
      setError('');
      setSuccessMsg('');
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async () => {
    if (amountNum <= 0) {
      setError('Informe um valor válido');
      return;
    }

    setSaving(true);
    setError('');

    try {
      // 1. Criar a transação real na tabela transactions
      const today = new Date().toISOString().split('T')[0];
      const { error: txErr } = await supabase
        .from('transactions')
        .insert({
          user_id: user!.id,
          category_id: category.id,
          type: 'expense',
          amount: amountNum,
          description: `${category.name} (pagamento mensal)`,
          date: today,
          wallet_id: walletId || null,
          receipt_url: receiptSupabaseUrl || null,
          is_recurring: false,
        });

      if (txErr) throw txErr;

      // 2. Atualizar saldo da carteira (se selecionada)
      if (walletId) {
        const balanceChange = -amountNum;

        const { data: wallet, error: fetchErr } = await supabase
          .from('wallets')
          .select('balance')
          .eq('id', walletId)
          .single();

        if (fetchErr) throw fetchErr;
        if (!wallet) throw new Error('Conta não encontrada');

        const newBalance = (wallet.balance || 0) + balanceChange;

        const { error: updateErr } = await supabase
          .from('wallets')
          .update({ balance: newBalance })
          .eq('id', walletId);

        if (updateErr) throw updateErr;
      }

      // 3. Registrar o pagamento fixo
      const now = new Date();
      const currentMonth = now.getMonth() + 1;
      const currentYear = now.getFullYear();

      const { error: insertErr } = await supabase
        .from('fixed_expense_payments')
        .insert({
          category_id: category.id,
          user_id: user!.id,
          month: currentMonth,
          year: currentYear,
          amount_paid: amountNum,
          total_due: totalDue,
          wallet_id: walletId || null,
          receipt_url: receiptSupabaseUrl || null,
          is_full_payment: payFull || amountNum >= totalDue,
        });

      if (insertErr) throw insertErr;

      onPaid();
      handleOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao registrar pagamento.';
      console.error('[PayFixedExpenseDialog] handleSubmit error:', err);
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const anyUploading = uploadingSupabase || uploadingDrive;
  const hasReceipt = receiptSupabaseUrl || receiptDriveUrl;
  const primaryReceiptUrl = (receiptDriveUrl ?? receiptSupabaseUrl) || undefined;

  const categoryIcon =
    category.icon === 'home'
      ? '🏠'
      : category.icon === 'zap'
        ? '⚡'
        : category.icon === 'coffee'
          ? '☕'
          : category.icon === 'car'
            ? '🚗'
            : category.icon === 'heart'
              ? '❤️'
              : category.icon === 'shopping-cart'
                ? '🛒'
                : category.icon === 'book'
                  ? '📚'
                  : '💰';

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span
              className="h-6 w-6 rounded-full flex items-center justify-center text-xs"
              style={{
                backgroundColor: `${category.color}20`,
                color: category.color,
              }}
            >
              {categoryIcon}
            </span>
            Pagar {category.name}
          </DialogTitle>
          <DialogDescription>
            Valor devido este mês: <strong>{formatCurrency(totalDue)}</strong>
            {!payFull && (
              <span className="block text-xs text-muted-foreground mt-1">
                Restante: {formatCurrency(totalDue - amountNum)}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Amount */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Valor do pagamento</label>
            <div className="flex items-center gap-3">
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={payFull ? totalDue : amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={payFull}
                className="flex-1"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={payFull}
                onChange={(e) => {
                  setPayFull(e.target.checked);
                  if (e.target.checked) setAmount(totalDue.toString());
                }}
                className="rounded border-gray-300"
              />
              Pagar valor integral
            </label>
          </div>

          {/* Wallet */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Cartão / Conta (opcional)</label>
            <select
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              onFocus={() => wallets.length === 0 && fetchWallets()}
            >
              <option value="">Nenhum</option>
              {wallets
                .filter((w) => w.is_active)
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.icon} {w.name} ({formatCurrency(w.balance || 0)})
                  </option>
                ))}
            </select>
          </div>

          {/* Receipt */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Comprovante (opcional)</label>
            <div className="flex items-center gap-2">
              <Input
                ref={fileRef}
                type="file"
                accept="image/*,.pdf"
                onChange={handleFileUpload}
                disabled={anyUploading}
                className="file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 w-full"
              />
            </div>

            {(uploadingSupabase || uploadingDrive) && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {uploadingSupabase
                  ? 'Enviando pro Supabase...'
                  : 'Enviando pro Google Drive...'}
              </p>
            )}

            {hasReceipt && (
              <div className="flex items-center justify-between rounded-md border border-green-200 bg-green-50 dark:bg-green-950/30 px-3 py-2">
                <a
                  href={primaryReceiptUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-green-700 dark:text-green-400 flex items-center gap-2 truncate"
                >
                  <FileText className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    {receiptDriveUrl ? 'Comprovante no Google Drive ✓' : 'Comprovante anexado ✓'}
                  </span>
                </a>
                <button
                  onClick={handleRemoveReceipt}
                  className="text-green-700 hover:text-green-900"
                  title="Remover"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {receiptDriveUrl &&
              receiptSupabaseUrl &&
              receiptDriveUrl !== receiptSupabaseUrl && (
                <a
                  href={receiptSupabaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  (também salvo no Supabase)
                </a>
              )}

            <p className="text-xs text-muted-foreground">Formatos: PNG, JPG, PDF</p>
          </div>

          {error && (
            <p className="text-sm text-red-500 flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4" /> {error}
            </p>
          )}

          {successMsg && (
            <p className="text-sm text-green-600 flex items-center gap-1.5">
              <CheckCircle className="h-4 w-4" /> {successMsg}
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => handleOpenChange(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={saving}
              className="flex-1 bg-green-600 hover:bg-green-700"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <CheckCircle className="h-4 w-4 mr-2" />
              )}
              {saving
                ? 'Registrando...'
                : `Pagar ${formatCurrency(amountNum)}`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
