import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useWallets } from '@/hooks/useWallets';
import { useCategories } from '@/hooks/useCategories';
import type { PaymentMethod, ReminderType } from '@/types';

export interface ScheduleFormData {
  type: 'income' | 'expense';
  amount: number;
  description: string;
  category_id: string | null;
  wallet_id: string | null;
  due_date: string;
  due_time: string | null;
  is_recurring?: boolean;
  reminder_type: ReminderType;
  reminder_time: string | null;
  reminder_start_date: string | null;
  reminder_end_date: string | null;
  payment_method: PaymentMethod;
  installment_total: number;
  installment_number: number;
  total_amount: number;
  notes: string;
  receipt_url: string;
}

interface Props {
  onSubmit: (data: ScheduleFormData) => void;
  initialData?: Partial<ScheduleFormData>;
  isLoading?: boolean;
}

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Dinheiro' },
  { value: 'pix', label: 'PIX' },
  { value: 'credit_card', label: 'Cartão de Crédito' },
  { value: 'debit_card', label: 'Cartão de Débito' },
  { value: 'transfer', label: 'Transferência' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'other', label: 'Outro' },
];

export function ScheduleForm({ onSubmit, initialData, isLoading }: Props) {
  const { wallets, fetchWallets } = useWallets();
  const { categories, fetchCategories } = useCategories();

  const [type, setType] = useState<'income' | 'expense'>(initialData?.type ?? 'expense');
  const [isRecurring, setIsRecurring] = useState<boolean>(initialData?.is_recurring ?? false);
  const [amount, setAmount] = useState(initialData?.amount?.toString() ?? '');
  const [description, setDescription] = useState(initialData?.description ?? '');
  const [categoryId, setCategoryId] = useState<string | null>(initialData?.category_id ?? null);
  const [walletId, setWalletId] = useState<string | null>(initialData?.wallet_id ?? null);
  const [dueDate, setDueDate] = useState(initialData?.due_date ?? '');
  const [dueTime, setDueTime] = useState(initialData?.due_time ?? '');
  const [reminderType, setReminderType] = useState<ReminderType>(initialData?.reminder_type ?? 'all_day');
  const [reminderTime, setReminderTime] = useState(initialData?.reminder_time ?? '08:00');
  const [reminderStartDate, setReminderStartDate] = useState(initialData?.reminder_start_date ?? '');
  const [reminderEndDate, setReminderEndDate] = useState(initialData?.reminder_end_date ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(initialData?.payment_method ?? 'other');
  const [isInstallment, setIsInstallment] = useState(false);
  const [installmentTotal, setInstallmentTotal] = useState(initialData?.installment_total ?? 1);
  const [installmentNumber, setInstallmentNumber] = useState(initialData?.installment_number ?? 1);
  const [totalAmount, setTotalAmount] = useState(initialData?.total_amount?.toString() ?? '');
  const [notes, setNotes] = useState(initialData?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => { fetchWallets(); fetchCategories(); }, []);

  const filteredCategories = categories.filter((c) => c.type === type);

  const validate = () => {
    const errs: Record<string, string> = {};
    const amt = parseFloat(amount.replace(',', '.'));
    if (!amount || isNaN(amt) || amt <= 0) errs.amount = 'Valor inválido';
    if (!dueDate) errs.dueDate = 'Data é obrigatória';
    if (reminderType === 'range' && (!reminderStartDate || !reminderEndDate)) {
      errs.reminderRange = 'Período de lembrete incompleto';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      type,
      amount: parseFloat(amount.replace(',', '.')),
      is_recurring: isRecurring,
      description,
      category_id: categoryId || null,
      wallet_id: walletId || null,
      due_date: dueDate,
      due_time: dueTime || null,
      reminder_type: reminderType,
      reminder_time: reminderType === 'specific_time' ? (reminderTime || null) : null,
      reminder_start_date: reminderType === 'range' ? (reminderStartDate || null) : null,
      reminder_end_date: reminderType === 'range' ? (reminderEndDate || null) : null,
      payment_method: paymentMethod,
      installment_total: isInstallment ? installmentTotal : 1,
      installment_number: isInstallment ? installmentNumber : 1,
      total_amount: isInstallment && totalAmount ? parseFloat(totalAmount.replace(',', '.')) : 0,
      notes,
      receipt_url: '',
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Tipo */}
      <div className="space-y-2">
        <Label>Tipo</Label>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setType('expense')}
            className={`rounded-lg border-2 px-4 py-3 text-base font-semibold ${type === 'expense' ? 'border-red-500 bg-red-50 text-red-700' : 'border-gray-200 text-gray-600'}`}>
            💸 Pagamento
          </button>
          <button type="button" onClick={() => setType('income')}
            className={`rounded-lg border-2 px-4 py-3 text-base font-semibold ${type === 'income' ? 'border-green-500 bg-green-50 text-green-700' : 'border-gray-200 text-gray-600'}`}>
            💰 Recebimento
          </button>
        </div>
      </div>

      {/* Recorrência */}
      <div className="space-y-2">
        <Label>Recorrência</Label>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setIsRecurring(false)}
            className={`rounded-lg border-2 px-4 py-3 text-base font-semibold ${
              !isRecurring ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-gray-200 text-gray-600'
            }`}>
            ↪️ Única
          </button>
          <button type="button" onClick={() => setIsRecurring(true)}
            className={`rounded-lg border-2 px-4 py-3 text-base font-semibold ${
              isRecurring ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-gray-200 text-gray-600'
            }`}>
            🔁 Recorrente
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          {isRecurring
            ? 'Repete todo mês. Ao pagar, registra o pagamento do mês atual e continua valendo pros próximos.'
            : 'Paga uma única vez. Ao pagar, a despesa é marcada como paga.'}
        </p>
      </div>

      {/* Valor */}
      <div className="space-y-2">
        <Label>Valor *</Label>
        <Input type="text" inputMode="decimal" placeholder="0,00"
          value={amount} onChange={(e) => setAmount(e.target.value)}
          className={errors.amount ? 'border-red-500' : ''} />
        {errors.amount && <p className="text-sm text-red-500">{errors.amount}</p>}
      </div>

      {/* Descrição */}
      <div className="space-y-2">
        <Label>Descrição</Label>
        <Input placeholder="Ex: Aluguel, Salário do João..."
          value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>

      {/* Categoria */}
      <div className="space-y-2">
        <Label>Categoria</Label>
        <select value={categoryId || ''} onChange={(e) => setCategoryId(e.target.value || null)}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
          <option value="">Nenhuma</option>
          {filteredCategories.map((cat) => (
            <option key={cat.id} value={cat.id}>{cat.icon} {cat.name}</option>
          ))}
        </select>
      </div>

      {/* Forma de Pagamento */}
      <div className="space-y-2">
        <Label>Forma de Pagamento</Label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PAYMENT_METHODS.map((pm) => (
            <button key={pm.value} type="button" onClick={() => setPaymentMethod(pm.value)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium transition-all ${
                paymentMethod === pm.value
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                  : 'border-gray-200 text-gray-600 hover:border-gray-300'
              }`}>
              {pm.label}
            </button>
          ))}
        </div>
      </div>

      {/* Parcelamento */}
      <div className="flex items-center gap-3">
        <input type="checkbox" id="installment" checked={isInstallment}
          onChange={(e) => setIsInstallment(e.target.checked)}
          className="h-4 w-4 rounded border-gray-300 text-indigo-600" />
        <Label htmlFor="installment" className="cursor-pointer">Parcelado</Label>
      </div>
      {isInstallment && (
        <div className="grid grid-cols-3 gap-3 pl-7">
          <div>
            <Label>Parcela nº</Label>
            <Input type="number" min={1} value={installmentNumber}
              onChange={(e) => setInstallmentNumber(Number(e.target.value))} />
          </div>
          <div>
            <Label>Total de</Label>
            <Input type="number" min={1} value={installmentTotal}
              onChange={(e) => setInstallmentTotal(Number(e.target.value))} />
          </div>
          <div>
            <Label>Valor total</Label>
            <Input type="text" inputMode="decimal" placeholder="0,00"
              value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} />
          </div>
        </div>
      )}

      {/* Data de Vencimento */}
      <div className="space-y-2">
        <Label>Data de Vencimento *</Label>
        <Input type="date" value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className={errors.dueDate ? 'border-red-500' : ''} />
        {errors.dueDate && <p className="text-sm text-red-500">{errors.dueDate}</p>}
      </div>

      {/* Horário */}
      <div className="space-y-2">
        <Label>Horário (opcional)</Label>
        <Input type="time" value={dueTime}
          onChange={(e) => setDueTime(e.target.value)} />
      </div>

      {/* Lembrete */}
      <div className="space-y-3 rounded-lg border p-4 bg-muted/30">
        <Label className="font-semibold">🔔 Lembrete</Label>
        <div className="flex gap-3">
          {([
            { value: 'all_day', label: 'Dia todo' },
            { value: 'specific_time', label: 'Horário específico' },
            { value: 'range', label: 'Período' },
          ] as const).map((opt) => (
            <button key={opt.value} type="button" onClick={() => setReminderType(opt.value)}
              className={`flex-1 rounded-lg border-2 px-3 py-2 text-sm font-medium ${
                reminderType === opt.value
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                  : 'border-gray-200 text-gray-600'
              }`}>
              {opt.label}
            </button>
          ))}
        </div>
        {reminderType === 'specific_time' && (
          <div>
            <Label>Notificar às</Label>
            <Input type="time" value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)} />
          </div>
        )}
        {reminderType === 'range' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>De</Label>
              <Input type="date" value={reminderStartDate}
                onChange={(e) => setReminderStartDate(e.target.value)} />
            </div>
            <div>
              <Label>Até</Label>
              <Input type="date" value={reminderEndDate}
                onChange={(e) => setReminderEndDate(e.target.value)} />
            </div>
            {errors.reminderRange && <p className="text-sm text-red-500 col-span-2">{errors.reminderRange}</p>}
          </div>
        )}
      </div>

      {/* Carteira */}
      <div className="space-y-2">
        <Label>Cartão / Conta (opcional)</Label>
        <select value={walletId || ''} onChange={(e) => setWalletId(e.target.value || null)}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
          <option value="">Nenhum</option>
          {wallets.filter((w) => w.is_active).map((w) => (
            <option key={w.id} value={w.id}>{w.icon} {w.name}</option>
          ))}
        </select>
      </div>

      {/* Observação */}
      <div className="space-y-2">
        <Label>📝 Observação</Label>
        <textarea rows={3}
          placeholder="Ex: Referente ao que João me deve, paguei a 1ª parcela da TV..."
          value={notes} onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring" />
      </div>

      {/* Submit */}
      <Button type="submit" disabled={isLoading} className="w-full bg-indigo-600 hover:bg-indigo-700">
        {isLoading ? 'Salvando...' : `Agendar ${type === 'expense' ? 'Pagamento' : 'Recebimento'}`}
      </Button>
    </form>
  );
}
