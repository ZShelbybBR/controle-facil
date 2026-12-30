import { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Tag,
  Wallet,
  Target,
  BarChart3,
  Smartphone,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

/* ─── PWA install prompt types ─── */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/* ─── Guide section data ─── */
const sections = [
  {
    icon: LayoutDashboard,
    title: 'Dashboard',
    description: 'Visão geral das suas finanças em um só lugar.',
    steps: [
      'Acesse a aba "Dashboard" no menu lateral.',
      'Veja o resumo do saldo, receitas e despesas do mês.',
      'Confira os gráficos de distribuição de gastos por categoria.',
      'Acompanhe as metas mensais e despesas fixas na parte inferior.',
    ],
  },
  {
    icon: ArrowLeftRight,
    title: 'Transações',
    description: 'Como adicionar receitas e despesas.',
    steps: [
      'Clique em "Transações" no menu lateral.',
      'Pressione o botão "+" para adicionar uma nova transação.',
      'Escolha o tipo: Receita ou Despesa.',
      'Preencha o valor, descrição, data e selecione a categoria.',
      'Escolha o cartão ou conta bancária associada.',
      'Salve a transação. Ela aparecerá automaticamente no Dashboard.',
    ],
  },
  {
    icon: Tag,
    title: 'Categorias',
    description: 'Organize seus gastos por tipo para melhor controle.',
    steps: [
      'Acesse "Categorias" no menu lateral.',
      'Veja a lista de categorias padrão (Alimentação, Transporte, etc.).',
      'Clique em "+" para criar uma categoria personalizada.',
      'Escolha um ícone e uma cor para identificá-la facilmente.',
      'Ao registrar transações, vincule cada uma à categoria correspondente.',
    ],
  },
  {
    icon: Wallet,
    title: 'Cartões e Bancos',
    description: 'Gerencie suas contas, cartões de crédito e débito.',
    steps: [
      'Acesse "Cartões e Bancos" no menu lateral.',
      'Adicione um novo cartão ou conta bancária clicando em "+".',
      'Informe o nome, tipo (crédito/débito/conta) e último dígito.',
      'Registre o limite e saldo disponível para controle.',
      'As transações vinculadas refletem o saldo de cada conta.',
    ],
  },
  {
    icon: Target,
    title: 'Metas Mensais',
    description: 'Defina objetivos de economia e acompanhe seu progresso.',
    steps: [
      'No Dashboard, localize a seção "Metas Mensais".',
      'Crie uma meta definindo o valor-alvo e o período.',
      'Escolha a categoria ou conta associada à meta.',
      'Acompanhe o progresso com a barra de progresso visual.',
      'Receba feedback ao longo do mês sobre quanto falta para bater a meta.',
    ],
  },
  {
    icon: BarChart3,
    title: 'Relatórios',
    description: 'Análise detalhada de padrões financeiros.',
    steps: [
      'Acesse "Relatórios" no menu lateral.',
      'Escolha o período desejado (semana, mês ou personalizado).',
      'Veja gráficos de receitas vs. despesas ao longo do tempo.',
      'Analise a distribuição de gastos por categoria com gráfico de pizza.',
      'Exporte ou compartilhe seus relatórios quando necessário.',
    ],
  },
];

/* ─── Component ─── */
export function GuidePage() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Already running as installed PWA
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
      return;
    }

    // iOS Safari — no beforeinstallprompt, show manual instructions
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isSafari = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
    if (isIOS && isSafari) {
      // Show button with iOS manual instructions (won't auto-install)
      setDeferredPrompt(null);
    }

    const handler = (e: BeforeInstallPromptEvent) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handler as EventListener);
    return () => window.removeEventListener('beforeinstallprompt', handler as EventListener);
  }, []);

  const handleInstall = useCallback(async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
  }, [deferredPrompt]);

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const isSafari = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
  const showInstallButton = !isInstalled && (deferredPrompt !== null || (isIOS && isSafari));

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Guia de Uso</h1>
        <p className="text-muted-foreground mt-1">
          Aprenda a usar todas as funcionalidades do ControleFácil.
        </p>
      </div>

      {/* ─── PWA Install Button ─── */}
      {showInstallButton && (
        <Card className="border-primary/30 bg-gradient-to-r from-primary/5 to-primary/10">
          <CardContent className="py-5">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="flex-shrink-0 w-14 h-14 bg-gradient-to-br from-primary to-primary/70 rounded-2xl flex items-center justify-center shadow-lg">
                <Smartphone className="h-7 w-7 text-primary-foreground" />
              </div>
              <div className="flex-1 text-center sm:text-left">
                <p className="font-semibold text-lg">Acesse o ControleFácil direto da tela inicial!</p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {isIOS
                    ? 'No Safari, toque no botão de compartilhar (□↑) e selecione "Adicionar à Tela de Início".'
                    : 'Instale o app no seu celular para acesso rápido, mesmo offline.'}
                </p>
              </div>
              {!isIOS && deferredPrompt && (
                <Button size="lg" className="gap-2 text-base shadow-md" onClick={handleInstall}>
                  <span className="text-xl">📱</span>
                  Instalar na Tela Inicial
                </Button>
              )}
              {isIOS && isSafari && (
                <div className="text-sm text-muted-foreground text-center sm:text-right max-w-[180px]">
                  <p className="font-medium text-foreground">iPhone / iPad</p>
                  <p className="text-xs mt-0.5">Compartilhar → Adicionar à Tela de Início</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ─── Guide Sections ─── */}
      <div className="space-y-4">
        {sections.map((section, idx) => (
          <Card key={idx} className="overflow-hidden">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-3 text-lg">
                <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
                  <section.icon className="h-5 w-5 text-primary" />
                </div>
                {section.title}
              </CardTitle>
              <p className="text-sm text-muted-foreground ml-12">
                {section.description}
              </p>
            </CardHeader>
            <CardContent className="pt-0 ml-12">
              <ol className="space-y-2">
                {section.steps.map((step, stepIdx) => (
                  <li key={stepIdx} className="flex items-start gap-3 text-sm">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-semibold flex items-center justify-center mt-0.5">
                      {stepIdx + 1}
                    </span>
                    <span className="text-muted-foreground">{step}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ─── Quick Tips Footer ─── */}
      <Card className="bg-muted/50">
        <CardContent className="py-5">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <span className="text-xl">💡</span>
            </div>
            <div>
              <p className="font-medium text-sm">Dica</p>
              <p className="text-sm text-muted-foreground mt-0.5">
                Registre suas transações todos os dias para manter seus dados atualizados.
                Quanto mais consistente, melhor será a análise dos seus relatórios.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
