import { useState, useEffect } from 'react';
import { useCategories } from '@/hooks/useCategories';
import { useWallets } from '@/hooks/useWallets';
import { useTransactions } from '@/hooks/useTransactions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, ChevronRight, ChevronLeft, Smartphone, Check } from 'lucide-react';

const ONBOARDING_KEY = 'onboarding_completed';

const WALLET_EMOJI_OPTIONS = ['💳', '🏦', '💵', '📈', '🐷', '💰'];
const WALLET_COLOR_OPTIONS = ['#6366f1', '#22c55e', '#ef4444', '#3b82f6', '#f97316', '#8b5cf6'];

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
}

export function OnboardingModal({ open, onClose }: OnboardingModalProps) {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  // Step 1: Category
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState('📌');
  const [catColor, setCatColor] = useState('#6b7280');
  const [catType, setCatType] = useState<'expense' | 'income'>('expense');
  const { createCategory } = useCategories();

  // Step 2: Wallet
  const [walletName, setWalletName] = useState('');
  const [walletType, setWalletType] = useState<string>('debit_card');
  const [walletBalance, setWalletBalance] = useState('');
  const [walletIcon, setWalletIcon] = useState('💳');
  const [walletColor, setWalletColor] = useState('#6366f1');
  const { createWallet } = useWallets();

  // Step 3: Transaction
  const [txDescription, setTxDescription] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txCategoryId, setTxCategoryId] = useState('');
  const [txWalletId, setTxWalletId] = useState('');
  const { createTransaction } = useTransactions();
  const { categories, fetchCategories } = useCategories();
  const { wallets, fetchWallets } = useWallets();

  // Load categories and wallets when reaching step 3
  useEffect(() => {
    if (step === 2) {
      fetchCategories();
      fetchWallets();
    }
  }, [step, fetchCategories, fetchWallets]);

  // Step 4: PWA install
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const isAndroid = /Android/.test(navigator.userAgent);

  const steps = [
    'Criar Categoria',
    'Criar Cartão/Conta',
    'Registrar Transação',
    'Instalar App',
  ];

  function isStepValid() {
    switch (step) {
      case 0:
        return catName.trim().length > 0;
      case 1:
        return walletName.trim().length > 0;
      case 2:
        return txDescription.trim().length > 0 && txAmount && parseFloat(txAmount) > 0 && txCategoryId;
      case 3:
        return true;
      default:
        return false;
    }
  }

  async function handleNext() {
    if (step === 3) {
      // Complete onboarding
      localStorage.setItem(ONBOARDING_KEY, 'true');
      onClose();
      return;
    }

    setSaving(true);
    try {
      if (step === 0) {
        // Create category
        await createCategory({
          user_id: '',
          name: catName.trim(),
          icon: catIcon,
          color: catColor,
          type: catType,
        });
      } else if (step === 1) {
        // Create wallet
        await createWallet({
          name: walletName.trim(),
          type: walletType as any,
          balance: walletBalance ? parseFloat(walletBalance) : 0,
          icon: walletIcon,
          color: walletColor,
          is_active: true,
        });
      } else if (step === 2) {
        // Create transaction
        const today = new Date().toISOString().split('T')[0];
        await createTransaction({
          user_id: '',
          category_id: txCategoryId,
          description: txDescription.trim(),
          amount: parseFloat(txAmount),
          type: txType,
          date: today,
          wallet_id: txWalletId || null,
        });
      }
      setStep((s) => s + 1);
    } catch {
      // Error handled in hooks
    } finally {
      setSaving(false);
    }
  }

  function handleBack() {
    setStep((s) => Math.max(0, s - 1));
  }

  function handleSkip() {
    localStorage.setItem(ONBOARDING_KEY, 'true');
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleSkip()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {step < 3 ? (
              <span className="text-2xl">👋</span>
            ) : (
              <Smartphone className="h-6 w-6 text-indigo-600" />
            )}
            {step === 0 && 'Bem-vindo ao ControleFácil!'}
            {step === 1 && 'Adicione seu Cartão ou Conta'}
            {step === 2 && 'Registre sua Primeira Transação'}
            {step === 3 && (isMobile ? 'Instale o App' : 'Tudo Pronto! 🎉')}
          </DialogTitle>
        </DialogHeader>

        {/* Step Indicator */}
        <div className="flex items-center justify-center gap-2 mb-4">
          {steps.map((_, i) => (
            <div key={i} className="flex items-center gap-2">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  i < step
                    ? 'bg-green-500 text-white'
                    : i === step
                    ? 'bg-indigo-600 text-white'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {i < step ? <Check className="h-4 w-4" /> : i + 1}
              </div>
              {i < steps.length - 1 && (
                <div className={`w-8 h-0.5 ${i < step ? 'bg-green-500' : 'bg-muted'}`} />
              )}
            </div>
          ))}
        </div>

        {/* Step Content */}
        <div className="space-y-4 py-2">
          {/* Step 1: Create Category */}
          {step === 0 && (
            <>
              <p className="text-sm text-muted-foreground text-center">
                Comece criando uma categoria para organizar seus gastos.
              </p>
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label>Nome da Categoria</Label>
                  <Input
                    placeholder="Ex: Alimentação"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Tipo</Label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={catType === 'expense' ? 'default' : 'outline'}
                      onClick={() => setCatType('expense')}
                      className={catType === 'expense' ? 'bg-red-500 hover:bg-red-600' : ''}
                    >
                      💸 Despesa
                    </Button>
                    <Button
                      type="button"
                      variant={catType === 'income' ? 'default' : 'outline'}
                      onClick={() => setCatType('income')}
                      className={catType === 'income' ? 'bg-green-500 hover:bg-green-600' : ''}
                    >
                      💰 Receita
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Ícone</Label>
                  <div className="flex flex-wrap gap-1">
                    {['🍔', '🚗', '🏠', '💊', '📚', '🎮', '💰', '💻', '📌', '🛒', '🎬', '💳'].map((e) => (
                      <button
                        key={e}
                        type="button"
                        onClick={() => setCatIcon(e)}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-lg hover:bg-muted transition-colors ${
                          catIcon === e ? 'bg-indigo-100 ring-2 ring-indigo-500' : ''
                        }`}
                      >
                        {e}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Cor</Label>
                  <div className="flex gap-2">
                    {['#22c55e', '#3b82f6', '#8b5cf6', '#ef4444', '#eab308', '#f97316'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCatColor(c)}
                        className={`w-8 h-8 rounded-full transition-all hover:scale-110 ${
                          catColor === c ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110' : ''
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Step 2: Create Wallet */}
          {step === 1 && (
            <>
              <p className="text-sm text-muted-foreground text-center">
                Adicione um cartão ou conta para acompanhar seus saldos.
              </p>
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label>Nome</Label>
                  <Input
                    placeholder="Ex: Nubank, Bradesco"
                    value={walletName}
                    onChange={(e) => setWalletName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Tipo</Label>
                  <Select value={walletType} onValueChange={(v) => v && setWalletType(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="debit_card">💳 Cartão de Débito</SelectItem>
                      <SelectItem value="credit_card">💳 Cartão de Crédito</SelectItem>
                      <SelectItem value="checking">🏦 Conta Corrente</SelectItem>
                      <SelectItem value="savings">🐷 Poupança</SelectItem>
                      <SelectItem value="investment">📈 Investimento</SelectItem>
                      <SelectItem value="cash">💵 Dinheiro</SelectItem>
                      <SelectItem value="other">💰 Outro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Saldo Inicial</Label>
                  <Input
                    type="number"
                    placeholder="0.00"
                    value={walletBalance}
                    onChange={(e) => setWalletBalance(e.target.value)}
                    min="0"
                    step="0.01"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Ícone e Cor</Label>
                  <div className="flex items-center gap-3">
                    <div className="flex gap-1">
                      {WALLET_EMOJI_OPTIONS.map((e) => (
                        <button
                          key={e}
                          type="button"
                          onClick={() => setWalletIcon(e)}
                          className={`w-8 h-8 rounded-lg flex items-center justify-center text-lg hover:bg-muted transition-colors ${
                            walletIcon === e ? 'bg-indigo-100 ring-2 ring-indigo-500' : ''
                          }`}
                        >
                          {e}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-1">
                      {WALLET_COLOR_OPTIONS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setWalletColor(c)}
                          className={`w-6 h-6 rounded-full transition-all hover:scale-110 ${
                            walletColor === c ? 'ring-2 ring-offset-1 ring-indigo-500 scale-110' : ''
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Step 3: Record Transaction */}
          {step === 2 && (
            <>
              <p className="text-sm text-muted-foreground text-center">
                Registre sua primeira transação para começar a usar!
              </p>
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label>Descrição</Label>
                  <Input
                    placeholder="Ex: Almoço no restaurante"
                    value={txDescription}
                    onChange={(e) => setTxDescription(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Valor</Label>
                  <Input
                    type="number"
                    placeholder="0.00"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    min="0"
                    step="0.01"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Tipo</Label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={txType === 'expense' ? 'default' : 'outline'}
                      onClick={() => setTxType('expense')}
                      className={txType === 'expense' ? 'bg-red-500 hover:bg-red-600' : ''}
                    >
                      💸 Despesa
                    </Button>
                    <Button
                      type="button"
                      variant={txType === 'income' ? 'default' : 'outline'}
                      onClick={() => setTxType('income')}
                      className={txType === 'income' ? 'bg-green-500 hover:bg-green-600' : ''}
                    >
                      💰 Receita
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Categoria</Label>
                  <Select value={txCategoryId} onValueChange={(v) => v && setTxCategoryId(v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categories
                        .filter((c) => c.type === txType)
                        .map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.icon} {cat.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                {wallets.length > 0 && (
                  <div className="space-y-2">
                    <Label>Cartão/Conta (opcional)</Label>
                    <Select value={txWalletId} onValueChange={(v) => setTxWalletId(v || '')}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Nenhum</SelectItem>
                        {wallets.map((w) => (
                          <SelectItem key={w.id} value={w.id}>
                            {w.icon} {w.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Step 4: PWA Install Guide */}
          {step === 3 && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground text-center">
                {isMobile
                  ? 'Siga as instruções abaixo para adicionar o app à sua tela inicial.'
                  : 'Parabéns! Você pode acessar o ControleFácil pelo navegador.'}
              </p>

              {isMobile && isAndroid && (
                <div className="rounded-lg bg-blue-50 dark:bg-blue-950 p-4 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-blue-800 dark:text-blue-200">
                    📱 Chrome Android
                  </div>
                  <ol className="text-sm text-blue-700 dark:text-blue-300 space-y-1 list-decimal list-inside">
                    <li>Toque nos <strong>3 pontos</strong> no canto superior direito</li>
                    <li>Toque em <strong>Adicionar à tela inicial</strong></li>
                    <li>Confirme tocando em <strong>Adicionar</strong></li>
                  </ol>
                </div>
              )}

              {isMobile && isIOS && (
                <div className="rounded-lg bg-purple-50 dark:bg-purple-950 p-4 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-purple-800 dark:text-purple-200">
                    📱 Safari iOS
                  </div>
                  <ol className="text-sm text-purple-700 dark:text-purple-300 space-y-1 list-decimal list-inside">
                    <li>Toque no botão <strong>Compartilhar</strong> (ícone de quadrado com seta)</li>
                    <li>Role para baixo e toque em <strong>Adicionar à Tela de Início</strong></li>
                    <li>Toque em <strong>Adicionar</strong> no canto superior direito</li>
                  </ol>
                </div>
              )}

              {!isMobile && (
                <div className="rounded-lg bg-green-50 dark:bg-green-950 p-4 text-center">
                  <div className="text-4xl mb-2">🎉</div>
                  <p className="text-sm text-green-700 dark:text-green-300">
                    Você pode acessar o ControleFácil pelo navegador a qualquer momento!
                  </p>
                </div>
              )}

              <div className="text-center space-y-2">
                <div className="text-4xl">🚀</div>
                <p className="font-semibold">Tudo pronto!</p>
                <p className="text-sm text-muted-foreground">
                  Explore o dashboard e comece a controlar suas finanças.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between pt-2">
          <div>
            {step > 0 && step < 3 && (
              <Button variant="ghost" onClick={handleBack} className="gap-1">
                <ChevronLeft className="h-4 w-4" />
                Voltar
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            {step < 3 && (
              <Button variant="ghost" onClick={handleSkip}>
                Pular
              </Button>
            )}
            <Button
              onClick={handleNext}
              disabled={!isStepValid() || saving}
              className="bg-indigo-600 hover:bg-indigo-700 gap-1"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {step === 3 ? 'Concluir' : 'Próximo'}
              {step < 3 && !saving && <ChevronRight className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function isOnboardingCompleted(): boolean {
  return localStorage.getItem(ONBOARDING_KEY) === 'true';
}

export function resetOnboarding(): void {
  localStorage.removeItem(ONBOARDING_KEY);
}
