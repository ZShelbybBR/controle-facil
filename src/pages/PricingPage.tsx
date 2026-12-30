import { useState } from 'react';
import { Check, Star, Crown, Zap } from 'lucide-react';

interface Plan {
  id: string;
  name: string;
  price: string;
  period: string;
  annual?: string;
  description: string;
  features: string[];
  highlighted?: boolean;
  badge?: string;
  ctaText: string;
  ctaLink: string;
}

const plans: Plan[] = [
  {
    id: 'free',
    name: 'FREE',
    price: 'R$0',
    period: '',
    description: 'Perfeito para começar a organizar suas finanças.',
    features: [
      '1 conta/banco',
      '10 transações por mês',
      'Dashboard básico',
      'Categorias padrão',
    ],
    ctaText: 'Começar grátis',
    ctaLink: 'https://conrolefacil.sbs/signup',
  },
  {
    id: 'pro',
    name: 'PRO',
    price: 'R$9,90',
    period: '/mês',
    annual: 'R$79,90/ano',
    description: 'Para quem quer controle total sem limites.',
    features: [
      'Contas ilimitadas',
      'Transações ilimitadas',
      'Até 3 metas mensais',
      'Anexar comprovantes',
      'Backup e restauração',
      'Relatórios avançados',
      'Exportar em PDF',
      'Até 50 transações por mês',
    ],
    highlighted: true,
    badge: 'MAIS POPULAR',
    ctaText: 'Assinar PRO',
    ctaLink: 'https://lastlink.com/p/CA89C4B11/checkout-payment',
  },
  {
    id: 'premium',
    name: 'PREMIUM',
    price: 'R$19,90',
    period: '/mês',
    annual: 'R$159,90/ano',
    description: 'Recursos completos para famílias e empresas.',
    features: [
      'Exportar em PDF e CSV',
      'Metas ilimitadas',
      'Múltiplos usuários',
      'Suporte prioritário no Telegram',
      'Acesso antecipado a novidades',
    ],
    ctaText: 'Assinar PREMIUM',
    ctaLink: 'https://lastlink.com/p/C9676CB2E/checkout-payment',
  },
];

const benefits = [
  {
    icon: '✨',
    title: 'Fácil de usar',
    text: 'Interface limpa e intuitiva. Comece em menos de 1 minuto.',
  },
  {
    icon: '🔒',
    title: 'Seguro',
    text: 'Seus dados são criptografados e protegidos por padrões bancários.',
  },
  {
    icon: '📱',
    title: 'Multiplataforma',
    text: 'Acesse do celular, tablet ou computador. Instale como app.',
  },
  {
    icon: '📊',
    title: 'Relatórios inteligentes',
    text: 'Veja para onde vai seu dinheiro com gráficos claros.',
  },
];

const faq = [
  {
    q: 'Posso cancelar quando quiser?',
    a: 'Sim! Não há fidelidade. Você pode cancelar a qualquer momento na página de configurações.',
  },
  {
    q: 'Como funciona o plano anual?',
    a: 'Pagando o valor anual, você economiza 33% em relação ao mensal (equivale a 8 meses).',
  },
  {
    q: 'Meus dados estão seguros?',
    a: 'Sim. Usamos criptografia de ponta a ponta e nunca compartilhamos seus dados com terceiros.',
  },
  {
    q: 'Tenho suporte se precisar?',
    a: 'Usuários PRO têm suporte por e-mail. PREMIUM tem suporte prioritário e mais rápido.',
  },
];

export function PricingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <a href="/dashboard" className="flex items-center gap-2 text-lg font-bold text-slate-800">
            <span className="text-2xl">💰</span>
            ControleFácil
          </a>
          <nav className="hidden gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="/guide" className="hover:text-blue-600">Guia</a>
            <a href="#planos" className="hover:text-blue-600">Planos</a>
            <a href="#beneficios" className="hover:text-blue-600">Benefícios</a>
            <a href="#faq" className="hover:text-blue-600">FAQ</a>
          </nav>
          <a
            href="https://conrolefacil.sbs/login"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            Entrar
          </a>
        </div>
      </header>

      {/* Hero */}
      <section className="px-4 py-16 text-center md:py-24">
        <div className="mx-auto max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-green-100 px-4 py-1 text-sm font-medium text-green-700">
            ✅ Sem cartão de crédito para o plano grátis
          </div>
          <h1 className="mb-4 text-4xl font-bold tracking-tight text-slate-900 md:text-6xl">
            Escolha seu <span className="text-blue-600">plano</span>
          </h1>
          <p className="mb-8 text-lg text-slate-600 md:text-xl">
            Organize suas finanças sem complicação. Comece grátis e evolua quando precisar.
          </p>
          <a
            href="#planos"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-8 py-4 text-lg font-semibold text-white shadow-lg transition hover:bg-blue-700 hover:shadow-xl"
          >
            Ver planos
            <span>→</span>
          </a>
        </div>
      </section>

      {/* Pricing */}
      <section id="planos" className="px-4 py-16">
        <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`relative flex flex-col rounded-2xl border-2 bg-white p-6 shadow-sm transition ${
                plan.highlighted
                  ? 'border-blue-500 shadow-xl ring-4 ring-blue-100'
                  : 'border-slate-200 hover:shadow-md'
              }`}
            >
              {plan.badge && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-blue-600 px-4 py-1 text-xs font-bold text-white shadow">
                  ⭐ {plan.badge}
                </div>
              )}

              <div className="mb-4 flex items-center gap-2">
                {plan.id === 'free' && <Zap className="h-5 w-5 text-slate-500" />}
                {plan.id === 'pro' && <Star className="h-5 w-5 text-blue-600" />}
                {plan.id === 'premium' && <Crown className="h-5 w-5 text-amber-500" />}
                <h3 className="text-xl font-bold text-slate-900">{plan.name}</h3>
              </div>

              <div className="mb-1 flex items-baseline gap-1">
                <span className="text-4xl font-bold text-slate-900">{plan.price}</span>
                {plan.period && <span className="text-sm text-slate-500">{plan.period}</span>}
              </div>
              {plan.annual && (
                <p className="mb-4 text-xs text-green-600 font-medium">{plan.annual} · economize 33%</p>
              )}
              {!plan.annual && <div className="mb-4 h-4" />}

              <p className="mb-6 text-sm text-slate-600">{plan.description}</p>

              <ul className="mb-6 flex-1 space-y-3">
                {plan.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                    {f}
                  </li>
                ))}
              </ul>

              <a
                href={plan.ctaLink}
                className={`block rounded-xl px-4 py-3 text-center text-sm font-semibold transition ${
                  plan.highlighted
                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                    : 'bg-slate-100 text-slate-900 hover:bg-slate-200'
                }`}
              >
                {plan.ctaText}
              </a>
            </div>
          ))}
        </div>

        <p className="mt-8 text-center text-sm text-slate-500">
          💳 Pagamento seguro via LastLink · 🔄 Garantia de 7 dias ou seu dinheiro de volta
        </p>
      </section>

      {/* Benefits */}
      <section id="beneficios" className="bg-white px-4 py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="mb-12 text-center text-3xl font-bold text-slate-900">
            Por que o <span className="text-blue-600">ControleFácil</span>?
          </h2>
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {benefits.map((b, i) => (
              <div key={i} className="text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl">
                  {b.icon}
                </div>
                <h3 className="mb-2 text-lg font-semibold text-slate-900">{b.title}</h3>
                <p className="text-sm text-slate-600">{b.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="px-4 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-12 text-center text-3xl font-bold text-slate-900">
            Perguntas frequentes
          </h2>
          <div className="space-y-4">
            {faq.map((item, i) => (
              <div key={i} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="flex w-full items-center justify-between px-6 py-4 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50"
                >
                  {item.q}
                  <span className="text-blue-600">{openFaq === i ? '−' : '+'}</span>
                </button>
                {openFaq === i && (
                  <div className="px-6 pb-4 text-sm text-slate-600">{item.a}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gradient-to-r from-blue-600 to-green-600 px-4 py-16 text-center">
        <div className="mx-auto max-w-2xl">
          <h2 className="mb-4 text-3xl font-bold text-white">
            Pronto para economizar?
          </h2>
          <p className="mb-8 text-lg text-blue-50">
            Junte-se a quem já controla melhor o dinheiro. Comece grátis agora.
          </p>
          <a
            href="https://conrolefacil.sbs/signup"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-8 py-4 text-lg font-semibold text-blue-600 shadow-lg transition hover:shadow-xl"
          >
            Criar conta grátis
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 px-4 py-12 text-center text-sm text-slate-400">
        <div className="mb-4 flex items-center justify-center gap-2 text-lg font-bold text-white">
          <span className="text-2xl">💰</span>
          ControleFácil
        </div>
        <div className="mb-4 flex items-center justify-center gap-6">
          <a href="/guide" className="hover:text-white">Guia</a>
          <a href="#planos" className="hover:text-white">Planos</a>
          <a href="#faq" className="hover:text-white">FAQ</a>
          <a href="/terms" className="hover:text-white">Termos</a>
          <a
            href="https://wa.me/5531983311367"
            target="_blank"
            rel="noopener"
            className="hover:text-white"
          >
            Suporte
          </a>
        </div>
        <p>© {new Date().getFullYear()} ControleFácil. Todos os direitos reservados.</p>
      </footer>
    </div>
  );
}
