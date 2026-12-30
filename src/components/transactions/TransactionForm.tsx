import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ReceiptUpload } from '@/components/ui/ReceiptUpload';
import { useAuth } from '@/hooks/useAuth';
import { useCategories } from '@/hooks/useCategories';
import { useWallets } from '@/hooks/useWallets';
import { creditCardInfo, isCreditCard } from '@/lib/wallets';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { supabase } from '@/lib/supabase';
import { RECURRING_TYPES } from '@/lib/constants';
import { formatCurrency } from '@/lib/utils';
import type { Category, Transaction } from '@/types';

export interface TransactionFormData {
  type: 'income' | 'expense';
  amount: number;
  description: string | null;
  category_id: string | null;
  date: string;
  is_recurring: boolean;
  recurring_type: 'monthly' | 'weekly' | 'yearly' | null;
  wallet_id?: string | null;
  receipt_url?: string | null;
  bill_due_date?: string | null;
}

interface TransactionFormProps {
  onSubmit: (data: TransactionFormData) => void;
  initialData?: Partial<Transaction>;
  isLoading?: boolean;
}

const getTodayDate = (): string => {
  const today = new Date();
  return today.toISOString().split('T')[0];
};

export function TransactionForm({
  onSubmit,
  initialData,
  isLoading = false,
}: TransactionFormProps) {
  const { categories, loading: categoriesLoading, fetchCategories } = useCategories();
  const { wallets, loading: walletsLoading, fetchWallets } = useWallets();

  const [type, setType] = useState<'income' | 'expense'>(initialData?.type ?? 'expense');
  const [amount, setAmount] = useState<string>(initialData?.amount?.toString() ?? '');
  const [description, setDescription] = useState<string>(initialData?.description ?? '');
  const [categoryId, setCategoryId] = useState<string>(initialData?.category_id ?? '');
  const [date, setDate] = useState<string>(initialData?.date?.split('T')[0] ?? getTodayDate());
  const [isRecurring, setIsRecurring] = useState<boolean>(false);
  const [recurringType, setRecurringType] = useState<'monthly' | 'weekly' | 'yearly'>('monthly');
  const [walletId, setWalletId] = useState<string | null>(initialData?.wallet_id ?? null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(initialData?.receipt_url ?? null);
  // Vencimento da fatura do cartão (só aparece quando a carteira é cartão)
  const [billDueDate, setBillDueDate] = useState<string | null>(initialData?.bill_due_date ?? null);

  // Voice input for description
  const handleVoiceResult = useCallback((text: string) => {
    setDescription((prev) => prev ? prev + ' ' + text : text);
  }, []);

  const voiceDescription = useVoiceInput({ 
    lang: 'pt-BR', 
    onResult: handleVoiceResult
  });

  // State para criar nova categoria inline
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('📁');
  const [creatingCategory, setCreatingCategory] = useState(false);

  const { user } = useAuth();

  const [errors, setErrors] = useState<{
    amount?: string;
  }>({});

  useEffect(() => {
    fetchCategories();
    fetchWallets();
  }, [fetchCategories, fetchWallets]);

  // Filter categories based on selected type
  const filteredCategories = categories.filter((cat) => cat.type === type);

  // Reset category when type changes (but NOT on initial mount)
  const initialTypeRef = useRef(type);
  useEffect(() => {
    if (type !== initialTypeRef.current) {
      setCategoryId('');
    }
  }, [type]);

  const validate = useCallback((): boolean => {
    const newErrors: typeof errors = {};

    const amountNum = parseFloat(amount.replace(',', '.'));
    if (!amount || isNaN(amountNum) || amountNum <= 0) {
      newErrors.amount = 'Valor deve ser maior que zero';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [amount]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    const amountNum = parseFloat(amount.replace(',', '.'));

    onSubmit({
      type,
      amount: amountNum,
      description: description.trim() || 'Sem descrição',
      category_id: categoryId || null,
      date,
      is_recurring: isRecurring,
      recurring_type: isRecurring ? recurringType : null,
      wallet_id: walletId,
      receipt_url: receiptUrl,
      bill_due_date: billDueDate || null,
    });
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Allow only numbers and comma/dot
    if (value === '' || /^[0-9]*[.,]?[0-9]*$/.test(value)) {
      setAmount(value);
      if (errors.amount) {
        setErrors((prev) => ({ ...prev, amount: undefined }));
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Type Toggle */}
      <div className="space-y-2">
        <Label>Tipo</Label>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setType('expense')}
            className={`flex items-center justify-center gap-2 rounded-lg border-2 px-4 py-3 text-base font-semibold transition-all ${
              type === 'expense'
                ? 'border-red-500 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:border-gray-600'
            }`}
          >
            Saída 💸
          </button>
          <button
            type="button"
            onClick={() => setType('income')}
            className={`flex items-center justify-center gap-2 rounded-lg border-2 px-4 py-3 text-base font-semibold transition-all ${
              type === 'income'
                ? 'border-green-500 bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-400'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:border-gray-600'
            }`}
          >
            Entrada 💰
          </button>
        </div>
      </div>

      {/* Amount Input */}
      <div className="space-y-2">
        <Label htmlFor="amount">Valor</Label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
            R$
          </span>
          <Input
            id="amount"
            type="text"
            inputMode="decimal"
            placeholder="0,00"
            value={amount}
            onChange={handleAmountChange}
            className={`pl-10 ${errors.amount ? 'border-red-500' : ''}`}
          />
        </div>
        {errors.amount && (
          <p className="text-sm text-red-500">{errors.amount}</p>
        )}
      </div>

      {/* Description Input */}
      <div className="space-y-2">
        <Label htmlFor="description">Descrição</Label>
        <div className="flex gap-2">
          <Input
            id="description"
            type="text"
            placeholder="Ex: Supermercado, Aluguel, Salário..."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
            }}
            className="flex-1"
          />
          {voiceDescription.isSupported && (
            <Button
              type="button"
              variant={voiceDescription.isListening ? 'destructive' : 'outline'}
              size="icon"
              onClick={voiceDescription.isListening ? voiceDescription.stopListening : voiceDescription.startListening}
              className="shrink-0 h-10 w-10"
              title={voiceDescription.isListening ? 'Parar gravação' : ' Digitar por voz'}
            >
              {voiceDescription.isListening ? (
                <span className="animate-pulse text-lg">🔴</span>
              ) : (
                <span className="text-lg">🎤</span>
              )}
            </Button>
          )}
        </div>
        {voiceDescription.error && (
          <p className="text-sm text-red-500">{voiceDescription.error}</p>
        )}
        {voiceDescription.isListening && (
          <p className="text-xs text-indigo-500 animate-pulse">
            🎙️ Ouvindo... fale agora!
          </p>
        )}
      </div>

      {/* Category Select */}
      <div className="space-y-2">
        <Label>Categoria <span className="text-xs text-muted-foreground">(opcional)</span></Label>
        {!showNewCategory ? (
          <>
            <select
              value={categoryId || ''}
              onChange={(e) => {
                if (e.target.value === '__new__') {
                  setShowNewCategory(true);
                  setCategoryId('');
                } else {
                  setCategoryId(e.target.value || '');
                }
              }}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
            >
              <option value="">Nenhuma</option>
              {categoriesLoading ? (
                <option value="" disabled>Carregando categorias...</option>
              ) : filteredCategories.length === 0 ? (
                <option value="" disabled>Nenhuma categoria encontrada</option>
              ) : (
                filteredCategories.map((category: Category) => (
                  <option key={category.id} value={category.id}>
                    {category.icon} {category.name}
                  </option>
                ))
              )}
              <option value="__new__" style={{color: '#6366f1', fontWeight: 600}}>➕ Nova Categoria...</option>
            </select>
          </>
        ) : (
          <div className="space-y-3 rounded-lg border p-4 bg-muted/30">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Nova Categoria</span>
              <button
                type="button"
                onClick={() => {
                  setShowNewCategory(false);
                  setNewCatName('');
                  setNewCatIcon('📁');
                }}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                ✕ Cancelar
              </button>
            </div>
            <div className="flex gap-2">
              <select
                value={newCatIcon}
                onChange={(e) => setNewCatIcon(e.target.value)}
                className="w-16 rounded-md border border-input bg-background px-2 py-2 text-sm"
              >
                {['📁', '💰', '🏠', '🍕', '🚗', '✈️', '🎮', '👕', '📱', '💊', '📚', '🎓', '🏋️', '🐾', '🎁', '🏦', '💼', '🛒', '⚡', '💡', '📡', '🎵', '🎬', '☕', '🍺', '🏥', '🔧', '📦', '🎯', '💎'].map((icon) => (
                  <option key={icon} value={icon}>{icon}</option>
                ))}
              </select>
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Nome da categoria"
                className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                type="button"
                disabled={!newCatName.trim() || creatingCategory}
                onClick={async () => {
                  if (!newCatName.trim()) return;
                  setCreatingCategory(true);
                  try {
                    const { data: { user } } = await supabase.auth.getUser();
                    if (!user) return;
                    const { data: newCat, error } = await supabase
                      .from('categories')
                      .insert({ name: newCatName.trim(), icon: newCatIcon, type, user_id: user.id })
                      .select('*')
                      .single();
                    if (error) throw error;
                    await fetchCategories();
                    setCategoryId(newCat.id);
                    setShowNewCategory(false);
                    setNewCatName('');
                  } catch (err) {
                    console.error('Erro ao criar categoria:', err);
                  } finally {
                    setCreatingCategory(false);
                  }
                }}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {creatingCategory ? '...' : 'Criar'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Wallet Select */}
      <div className="space-y-2">
        <Label>Cartão / Conta (opcional)</Label>
        <select
          value={walletId || ''}
          onChange={(e) => setWalletId(e.target.value || null)}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
          <option value="">Nenhum</option>
          {walletsLoading ? (
            <option value="" disabled>Carregando...</option>
          ) : wallets.filter((w) => w.is_active).length === 0 ? (
            <option value="" disabled>Cadastre cartões/contas em Cartões e Bancos</option>
          ) : (
            wallets
              .filter((w) => w.is_active)
              .map((wallet) => (
                <option key={wallet.id} value={wallet.id}>
                  {wallet.icon} {wallet.name} (
                  {isCreditCard(wallet)
                    ? `crédito · disponível ${formatCurrency(creditCardInfo(wallet).available)}`
                    : formatCurrency(wallet.balance || 0)}
                  )
                </option>
              ))
          )}
        </select>
        {wallets.filter((w) => w.is_active).length === 0 && !walletsLoading && (
          <p className="text-xs text-muted-foreground">
            Cadastre cartões/contas em{' '}
            <a href="/wallets" className="text-indigo-500 hover:underline">
              Cartões e Bancos
            </a>
          </p>
        )}
      </div>

      {/* Vencimento da fatura — só para cartão de crédito */}
      {walletId && wallets.find((w) => w.id === walletId)?.type === 'credit_card' && (
        <div className="space-y-2">
          {(() => {
            const card = creditCardInfo(wallets.find((w) => w.id === walletId)!);
            const value = parseFloat(amount.replace(',', '.')) || 0;
            // When editing, the original amount is already counted in the bill
            const alreadyCounted =
              initialData?.wallet_id === walletId && initialData?.type === 'expense' ? Number(initialData.amount || 0) : 0;
            const after = card.available + alreadyCounted - (type === 'expense' ? value : -value);
            return (
              <div className="rounded-lg bg-muted/60 px-3 py-2 text-xs space-y-0.5">
                <p>
                  Fatura atual: <strong className="text-red-600">{formatCurrency(card.bill)}</strong>
                  {card.limit > 0 && <> · Limite disponível: <strong className="text-green-600">{formatCurrency(card.available)}</strong></>}
                </p>
                {card.limit > 0 && value > 0 && (
                  <p className={after < 0 ? 'text-red-600 font-medium' : 'text-muted-foreground'}>
                    {after < 0
                      ? `Atenção: este valor passa do limite em ${formatCurrency(-after)}.`
                      : `Depois deste lançamento sobram ${formatCurrency(after)} de limite.`}
                  </p>
                )}
              </div>
            );
          })()}
          <Label htmlFor="bill_due_date">Vencimento da Fatura</Label>
          <Input
            id="bill_due_date"
            type="date"
            value={billDueDate || ''}
            onChange={(e) => setBillDueDate(e.target.value || null)}
          />
          <p className="text-xs text-muted-foreground">A fatura acumula separadamente; só o pagamento debita da conta escolhida.</p>
        </div>
      )}

      {/* Date Input */}
      <div className="space-y-2">
        <Label htmlFor="date">Data</Label>
        <Input
          id="date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      {/* Receipt Upload - for both income and expenses */}
      {user && (
        <ReceiptUpload
          userId={user.id}
          transactionId={initialData?.id}
          value={receiptUrl}
          onChange={setReceiptUrl}
          disabled={isLoading}
        />
      )}

      {/* Recurring Toggle */}
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            id="is_recurring"
            checked={isRecurring}
            onChange={(e) => setIsRecurring(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
          />
          <Label htmlFor="is_recurring" className="cursor-pointer">
            Transação recorrente
          </Label>
        </div>

        {isRecurring && (
          <div className="space-y-2">
            <Label>Frequência</Label>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(RECURRING_TYPES).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRecurringType(key as 'monthly' | 'weekly' | 'yearly')}
                  className={`rounded-lg border-2 px-3 py-2 text-sm font-medium transition-all ${
                    recurringType === key
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-400'
                      : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:border-gray-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Submit Button */}
      <Button
        type="submit"
        disabled={isLoading}
        className="w-full bg-indigo-600 hover:bg-indigo-700"
      >
        {isLoading ? (
          <span className="flex items-center gap-2">
            <svg
              className="h-4 w-4 animate-spin"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            Salvando...
          </span>
        ) : (
          'Salvar'
        )}
      </Button>
    </form>
  );
}
