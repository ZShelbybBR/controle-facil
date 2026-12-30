import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useUploadReceipt } from '@/hooks/useUploadReceipt';
import { useWallets } from '@/hooks/useWallets';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Loader2,
  Wallet,
  CheckCircle,
  AlertCircle,
  X,
  FileText,
} from 'lucide-react';

interface PayScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule: {
    id: string;
    description: string | null;
    amount: number;
    type: 'income' | 'expense';
    category?: { icon?: string; name?: string } | null;
  };
  onPay: (scheduleId: string, amount: number, walletId: string, receiptUrl?: string | null) => Promise<void>;
}

export function PayScheduleDialog({ open, onOpenChange, schedule, onPay }: PayScheduleDialogProps) {
  const { user } = useAuth();
  const { wallets, fetchWallets } = useWallets();
  const { upload } = useUploadReceipt();
  const fileRef = useRef<HTMLInputElement>(null);

  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState('');
  const [receiptSupabaseUrl, setReceiptSupabaseUrl] = useState<string | null>(null);
  const [receiptDriveUrl, setReceiptDriveUrl] = useState<string | null>(null);
  const [uploadingSupabase, setUploadingSupabase] = useState(false);
  const [uploadingDrive, setUploadingDrive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (open) {
      setAmount(schedule.amount?.toString() ?? '');
      setWalletId('');
      setReceiptSupabaseUrl(null);
      setReceiptDriveUrl(null);
      setError('');
      setSuccessMsg('');
      if (wallets.length === 0) fetchWallets();
    }
  }, [open, schedule.amount, wallets.length, fetchWallets]);

  const amountNum = parseFloat(amount.replace(',', '.')) || 0;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setError('');
    setSuccessMsg('');
    setUploadingSupabase(true);
    setUploadingDrive(true);

    try {
      const result = await upload(file, user.id, 'receipts/scheduled');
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

  const handleSubmit = async () => {
    if (amountNum <= 0) {
      setError('Informe um valor válido');
      return;
    }
    if (!walletId) {
      setError('Selecione a conta de onde o saldo vai sair');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onPay(schedule.id, amountNum, walletId, receiptSupabaseUrl || null);
      onOpenChange(false);
    } catch (e) {
      setError((e as Error).message || 'Erro ao pagar. Verifique o console (F12).');
      setSaving(false);
    }
  };

  const anyUploading = uploadingSupabase || uploadingDrive;
  const hasReceipt = receiptSupabaseUrl || receiptDriveUrl;
  const primaryReceiptUrl = (receiptDriveUrl ?? receiptSupabaseUrl) || undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-indigo-600" />
            Pagar {schedule.description || 'despesa'}
          </DialogTitle>
          <DialogDescription>
            Valor devido: <strong>{formatCurrency(schedule.amount)}</strong>
            <span className="block text-xs text-muted-foreground mt-1">
              Escolha de qual conta o dinheiro vai sair.
            </span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Valor */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Valor do pagamento</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {/* Conta (OBRIGATÓRIA) */}
          <div className="space-y-2">
            <label className="text-sm font-medium">
              Pagar com saldo de qual conta? <span className="text-red-500">*</span>
            </label>
            <select
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">— Selecione a conta —</option>
              {wallets
                .filter((w) => w.is_active)
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.icon} {w.name} (saldo: {formatCurrency(w.balance || 0)})
                  </option>
                ))}
            </select>
            {wallets.filter((w) => w.is_active).length === 0 && (
              <p className="text-xs text-amber-600">
                Nenhuma conta ativa. Crie uma conta em Cartões/Bancos antes de pagar.
              </p>
            )}
          </div>

          {/* Comprovante (na hora de pagar) */}
          <div className="space-y-2">
            <label className="text-sm font-medium">📎 Comprovante (opcional)</label>
            <div className="flex items-center gap-2">
              <Input
                ref={fileRef as any}
                type="file"
                accept="image/*,.pdf"
                onChange={handleFileUpload}
                disabled={anyUploading}
                className="file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
              />
            </div>

            {(uploadingSupabase || uploadingDrive) && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {uploadingSupabase
                  ? 'Enviando pro Supabase...'
                  : uploadingDrive
                    ? 'Enviando pro Google Drive...'
                    : ''}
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
                <button onClick={handleRemoveReceipt} className="text-green-700 hover:text-green-900" title="Remover">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {receiptDriveUrl && receiptSupabaseUrl && receiptDriveUrl !== receiptSupabaseUrl && (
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
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={saving || !walletId || amountNum <= 0}
              className="flex-1 bg-green-600 hover:bg-green-700"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle className="h-4 w-4 mr-2" />}
              {saving ? 'Pagando...' : `Pagar ${formatCurrency(amountNum)}`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}