// Design preview of the redesigned dashboard (sample data only, not routed in production)
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  CreditCard,
  Eye,
  Landmark,
  Minus,
  Plus,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

/** Validated pair (aqua / orange); light mode needs visible labels → values shown in the header */
const C = { income: '#00b894', expense: '#f47230' };

const months = [
  { m: 'jul', income: 5200, expense: 3120 },
  { m: 'ago', income: 6280, expense: 3290 },
  { m: 'set', income: 5200, expense: 2980 },
  { m: 'out', income: 6360, expense: 3350 },
  { m: 'nov', income: 5200, expense: 3010 },
  { m: 'dez', income: 6440, expense: 3034 },
];

const cats = [
  { icon: '🏠', name: 'Moradia', value: 1500, color: '#8b5cf6' },
  { icon: '🍔', name: 'Alimentação', value: 963.5, color: '#22c55e', budget: 1200 },
  { icon: '🚗', name: 'Transporte', value: 255.5, color: '#3b82f6', budget: 400 },
  { icon: '🎮', name: 'Lazer', value: 225, color: '#f97316', budget: 350 },
  { icon: '📚', name: 'Educação', value: 89.9, color: '#eab308' },
];

const bills = [
  { name: 'Plano de saúde', icon: '💊', value: 389, due: 'venceu dia 28/12', overdue: true },
  { name: 'Academia', icon: '💊', value: 99.9, due: 'vence 05/01' },
  { name: 'Conta de luz', icon: '🏠', value: 187.4, due: 'vence 08/01' },
  { name: 'IPVA (2/3)', icon: '🚗', value: 412, due: 'vence 15/01' },
];

const recent = [
  { day: 'Sábado, 26 de dezembro', items: [{ icon: '🍔', name: 'Atacadão', cat: 'Alimentação', wallet: 'Nubank Conta', value: -233.04 }] },
  { day: 'Quarta, 23 de dezembro', items: [{ icon: '🎮', name: 'Streaming', cat: 'Lazer', wallet: 'Cartão Nubank', value: -225 }] },
  {
    day: 'Segunda, 21 de dezembro',
    items: [{ icon: '🚗', name: 'Uber', cat: 'Transporte', wallet: 'Cartão Nubank', value: -42.5 }],
  },
  {
    day: 'Quinta, 17 de dezembro',
    items: [{ icon: '💻', name: 'Projeto freelance', cat: 'Freelance', wallet: 'Itaú', value: 1240 }],
  },
];

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function Stat({
  icon: Icon,
  label,
  value,
  sub,
  tone,
  valueClass = '',
  action,
}: {
  icon: typeof Landmark;
  label: string;
  value: string;
  sub: React.ReactNode;
  tone: string;
  valueClass?: string;
  action?: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className={`h-8 w-8 rounded-lg flex items-center justify-center ${tone}`}>
            <Icon className="h-4 w-4" />
          </span>
          {label}
        </div>
        <p className={`mt-3 text-2xl font-bold tracking-tight ${valueClass}`}>{value}</p>
        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{sub}</span>
          {action}
        </div>
      </CardContent>
    </Card>
  );
}

function MonthTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; dataKey: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-medium mb-1 capitalize">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-sm" style={{ background: C[p.dataKey as keyof typeof C] }} />
          {p.dataKey === 'income' ? 'Receitas' : 'Despesas'}: <b>{brl(p.value)}</b>
        </p>
      ))}
    </div>
  );
}

export function DashboardPreviewPage() {
  const income = 6440;
  const expense = 3033.9;
  const left = income - expense;
  const catTotal = cats.reduce((s, c) => s + c.value, 0);
  const billsLeft = bills.reduce((s, b) => s + b.value, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            Olá, Diego! 👋
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Ocultar valores">
              <Eye className="h-4 w-4" />
            </Button>
          </h1>
          <p className="text-muted-foreground">Quarta-feira, 30 de dezembro</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:flex">
          <Button className="h-10 gap-2 bg-emerald-600 hover:bg-emerald-700 text-white">
            <Plus className="h-4 w-4" /> Receita
          </Button>
          <Button className="h-10 gap-2 bg-red-600 hover:bg-red-700 text-white">
            <Minus className="h-4 w-4" /> Despesa
          </Button>
        </div>
      </div>

      {/* Month summary banner */}
      <Card className="overflow-hidden border-0 bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
        <CardContent className="p-5 sm:p-6">
          <div className="grid gap-5 md:grid-cols-[1.2fr_1fr_1fr_1fr] md:items-center">
            <div>
              <p className="text-sm text-white/75">Saldo em contas</p>
              <p className="text-3xl sm:text-4xl font-bold tracking-tight">{brl(18260.47)}</p>
              <p className="text-xs text-white/70 mt-1">Sem contar cartões de crédito</p>
            </div>
            <div className="grid grid-cols-3 gap-3 md:contents">
              <div className="rounded-xl bg-white/10 p-3">
                <p className="text-xs text-white/75 flex items-center gap-1">
                  <ArrowUpRight className="h-3.5 w-3.5" /> Entrou
                </p>
                <p className="font-semibold sm:text-lg">{brl(income)}</p>
              </div>
              <div className="rounded-xl bg-white/10 p-3">
                <p className="text-xs text-white/75 flex items-center gap-1">
                  <ArrowDownRight className="h-3.5 w-3.5" /> Saiu
                </p>
                <p className="font-semibold sm:text-lg">{brl(expense)}</p>
              </div>
              <div className="rounded-xl bg-white/10 p-3">
                <p className="text-xs text-white/75">Sobrou</p>
                <p className="font-semibold sm:text-lg">{brl(left)}</p>
              </div>
            </div>
          </div>
          <div className="mt-5">
            <div className="flex justify-between text-xs text-white/75 mb-1.5">
              <span>Você gastou {Math.round((expense / income) * 100)}% do que entrou em dezembro</span>
              <span>12 lançamentos</span>
            </div>
            <div className="h-2 rounded-full bg-white/20 overflow-hidden">
              <div className="h-full rounded-full bg-white" style={{ width: `${(expense / income) * 100}%` }} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Cards row: credit card + bills + goal */}
      <div className="grid gap-4 md:grid-cols-3">
        <Stat
          icon={CreditCard}
          label="Fatura dos cartões"
          value={brl(1284.9)}
          valueClass="text-red-600"
          tone="bg-red-500/10 text-red-600"
          sub={<>Limite livre: <b className="text-foreground">{brl(3715.1)}</b></>}
          action={
            <Button size="sm" variant="outline" className="h-7 text-xs">
              Pagar fatura
            </Button>
          }
        />
        <Stat
          icon={CalendarClock}
          label="Contas a pagar"
          value={brl(billsLeft)}
          tone="bg-orange-500/10 text-orange-600"
          sub={<span className="text-red-600 font-medium">1 atrasada</span>}
          action={
            <Button size="sm" variant="outline" className="h-7 text-xs">
              Ver contas
            </Button>
          }
        />
        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="h-8 w-8 rounded-lg flex items-center justify-center bg-indigo-500/10 text-indigo-600">
                <Target className="h-4 w-4" />
              </span>
              Meta: Reserva de emergência
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight">
              {brl(12000)} <span className="text-sm font-normal text-muted-foreground">de {brl(20000)}</span>
            </p>
            <div className="mt-2 h-2 rounded-full bg-muted overflow-hidden">
              <div className="h-full rounded-full bg-indigo-500" style={{ width: '60%' }} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">60% · faltam {brl(8000)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Chart + categories */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardContent className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">Receitas x Despesas</p>
                <p className="text-xs text-muted-foreground">Últimos 6 meses</p>
              </div>
              <div className="flex gap-4 text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: C.income }} /> Receitas
                </span>
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: C.expense }} /> Despesas
                </span>
              </div>
            </div>
            <div className="h-60 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={months} barGap={2} margin={{ top: 4, right: 0, left: -12, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeOpacity={0.15} />
                  <XAxis dataKey="m" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} tickFormatter={(v) => `${v / 1000}k`} />
                  <Tooltip content={<MonthTooltip />} cursor={{ fill: 'currentColor', fillOpacity: 0.05 }} />
                  <Bar dataKey="income" fill={C.income} radius={[4, 4, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="expense" fill={C.expense} radius={[4, 4, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="font-semibold">Onde foi o dinheiro</p>
              <span className="text-xs text-muted-foreground">Dezembro</span>
            </div>
            <div className="mt-4 space-y-3.5">
              {cats.map((c) => {
                const pct = (c.value / catTotal) * 100;
                const over = c.budget ? c.value / c.budget : 0;
                return (
                  <div key={c.name}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <span>{c.icon}</span>
                        {c.name}
                      </span>
                      <span className="font-medium">
                        {brl(c.value)} <span className="text-xs text-muted-foreground font-normal">{Math.round(pct)}%</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: c.color }} />
                    </div>
                    {c.budget && (
                      <p className={`mt-1 text-xs ${over >= 0.8 ? 'text-orange-600' : 'text-muted-foreground'}`}>
                        {over >= 0.8 ? '⚠️ ' : ''}
                        {Math.round(over * 100)}% do orçamento de {brl(c.budget)}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bills + recent */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="font-semibold flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-orange-600" /> Próximas contas
              </p>
              <button className="text-xs text-indigo-600 flex items-center">
                Ver todas <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-3 divide-y">
              {bills.map((b) => (
                <div key={b.name} className="flex items-center gap-3 py-3">
                  <span className="h-9 w-9 shrink-0 rounded-full bg-muted flex items-center justify-center">{b.icon}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{b.name}</p>
                    <p className={`text-xs ${b.overdue ? 'text-red-600 font-medium' : 'text-muted-foreground'}`}>{b.due}</p>
                  </div>
                  <span className="text-sm font-semibold">{brl(b.value)}</span>
                  <Button size="sm" variant={b.overdue ? 'default' : 'outline'} className={`h-8 ${b.overdue ? 'bg-red-600 hover:bg-red-700 text-white' : ''}`}>
                    Pagar
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="font-semibold">Últimos lançamentos</p>
              <button className="text-xs text-indigo-600 flex items-center">
                Ver todos <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-2">
              {recent.map((g) => (
                <div key={g.day}>
                  <p className="pt-3 pb-1 text-xs font-medium text-muted-foreground">{g.day}</p>
                  {g.items.map((t) => (
                    <div key={t.name} className="flex items-center gap-3 py-2">
                      <span className="h-9 w-9 shrink-0 rounded-full bg-muted flex items-center justify-center">{t.icon}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{t.name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {t.cat} · {t.wallet}
                        </p>
                      </div>
                      <span className={`text-sm font-semibold flex items-center gap-1 ${t.value > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {t.value > 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                        {t.value > 0 ? '+' : '−'}
                        {brl(Math.abs(t.value))}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        <Badge variant="secondary">Prévia</Badge> dados de exemplo
      </p>
    </div>
  );
}
