// Design preview of the redesigned admin panel (sample data only, not routed in production)
import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Clock,
  Crown,
  MoreHorizontal,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

const SERIES = { signups: '#257de0', paying: '#f47230' };

const growth = [
  { m: 'jul', signups: 18, paying: 3 },
  { m: 'ago', signups: 24, paying: 5 },
  { m: 'set', signups: 21, paying: 6 },
  { m: 'out', signups: 35, paying: 9 },
  { m: 'nov', signups: 41, paying: 12 },
  { m: 'dez', signups: 52, paying: 15 },
];

const expiring = [
  { name: 'Maria Souza', email: 'maria@exemplo.com', plan: 'pro', days: 2 },
  { name: 'Carlos Pereira', email: 'carlos@exemplo.com', plan: 'premium', days: 4 },
  { name: 'Fernanda Dias', email: 'fe.dias@exemplo.com', plan: 'pro', days: 6 },
];

const payments = [
  { kind: 'buy', name: 'Lucas Martins', plan: 'premium', value: 19.9, when: 'hoje, 14:32' },
  { kind: 'renew', name: 'Juliana Rocha', plan: 'pro', value: 9.9, when: 'hoje, 09:10' },
  { kind: 'refund', name: 'Pedro Alves', plan: 'pro', value: 9.9, when: 'ontem, 18:45' },
  { kind: 'renew', name: 'Ana Lima', plan: 'premium', value: 19.9, when: 'ontem, 11:02' },
  { kind: 'buy', name: 'Rafael Costa', plan: 'pro', value: 9.9, when: '27/12, 20:15' },
];

const users = [
  { name: 'Lucas Martins', email: 'lucas@exemplo.com', plan: 'premium', until: '29/01/2027', tx: 34, limit: -1, last: 'há 2 horas', status: 'ok' },
  { name: 'Maria Souza', email: 'maria@exemplo.com', plan: 'pro', until: '01/01/2027', tx: 47, limit: 50, last: 'há 1 dia', status: 'expiring' },
  { name: 'Ana Lima', email: 'ana@exemplo.com', plan: 'free', until: null, tx: 10, limit: 10, last: 'há 3 dias', status: 'ok' },
  { name: 'João Ribeiro', email: 'joao@exemplo.com', plan: 'premium', until: '27/12/2026', tx: 2, limit: -1, last: 'há 15 dias', status: 'expired' },
  { name: 'Conta Suspeita', email: 'spam@exemplo.com', plan: 'free', until: null, tx: 0, limit: 10, last: 'há 4 dias', status: 'blocked' },
];

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function PlanBadge({ plan, until }: { plan: string; until?: string | null }) {
  if (plan === 'premium')
    return (
      <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-0 gap-1">
        <Crown className="h-3 w-3" /> Premium{until ? ` · até ${until}` : ''}
      </Badge>
    );
  if (plan === 'pro')
    return (
      <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border-0 gap-1">
        <Star className="h-3 w-3" /> Pro{until ? ` · até ${until}` : ''}
      </Badge>
    );
  return <Badge variant="secondary">Grátis</Badge>;
}

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  trend,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  hint: string;
  trend?: 'up' | 'down';
  tone: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{label}</p>
          <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${tone}`}>
            <Icon className="h-4.5 w-4.5" />
          </div>
        </div>
        <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
          {trend === 'up' && <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" />}
          {trend === 'down' && <ArrowDownRight className="h-3.5 w-3.5 text-red-600" />}
          {hint}
        </p>
      </CardContent>
    </Card>
  );
}

function EndLabel(p: { index?: number; x?: number | string; y?: number | string; value?: unknown }) {
  if (p.index !== growth.length - 1) return <g />;
  return (
    <text x={Number(p.x) + 6} y={Number(p.y) + 4} fontSize={12} fill="currentColor">
      {String(p.value)}
    </text>
  );
}

function GrowthTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; dataKey: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-medium mb-1 capitalize">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: SERIES[p.dataKey as keyof typeof SERIES] }} />
          {p.dataKey === 'signups' ? 'Novos cadastros' : 'Novos assinantes'}: <b>{p.value}</b>
        </p>
      ))}
    </div>
  );
}

export function AdminPreviewPage() {
  const [filter, setFilter] = useState('Todos');
  const planSplit = [
    { label: 'Grátis', n: 172, cls: 'bg-muted-foreground/30' },
    { label: 'Pro', n: 31, cls: 'bg-blue-600' },
    { label: 'Premium', n: 19, cls: 'bg-amber-500' },
  ];
  const total = planSplit.reduce((s, p) => s + p.n, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-indigo-600" /> Painel Admin
          </h1>
          <p className="text-muted-foreground">Visão geral do ControleFácil · dezembro de 2026</p>
        </div>
        <Button variant="outline" className="gap-2">
          <RefreshCw className="h-4 w-4" /> Atualizar
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Kpi icon={Users} label="Usuários" value="222" hint="+52 este mês" trend="up" tone="bg-indigo-500/10 text-indigo-600" />
        <Kpi icon={Crown} label="Assinantes ativos" value="50" hint="31 Pro · 19 Premium" tone="bg-amber-500/10 text-amber-600" />
        <Kpi icon={TrendingUp} label="Receita mensal" value={brl(685)} hint="+18% vs novembro" trend="up" tone="bg-emerald-500/10 text-emerald-600" />
        <Kpi icon={Clock} label="Vencem em 7 dias" value="3" hint="Lembre de renovar" tone="bg-orange-500/10 text-orange-600" />
      </div>

      {/* Growth chart + plan split */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold">Crescimento</p>
                <p className="text-xs text-muted-foreground">Últimos 6 meses</p>
              </div>
              <div className="flex gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: SERIES.signups }} /> Novos cadastros
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: SERIES.paying }} /> Novos assinantes
                </span>
              </div>
            </div>
            <div className="h-56 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={growth} margin={{ top: 8, right: 28, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gSign" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={SERIES.signups} stopOpacity={0.18} />
                      <stop offset="100%" stopColor={SERIES.signups} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gPay" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={SERIES.paying} stopOpacity={0.18} />
                      <stop offset="100%" stopColor={SERIES.paying} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeOpacity={0.15} />
                  <XAxis dataKey="m" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} allowDecimals={false} />
                  <Tooltip content={<GrowthTooltip />} cursor={{ strokeOpacity: 0.3 }} />
                  <Area type="monotone" dataKey="signups" stroke={SERIES.signups} strokeWidth={2} fill="url(#gSign)" dot={false} activeDot={{ r: 5, strokeWidth: 2 }} label={EndLabel} />
                  <Area type="monotone" dataKey="paying" stroke={SERIES.paying} strokeWidth={2} fill="url(#gPay)" dot={false} activeDot={{ r: 5, strokeWidth: 2 }} label={EndLabel} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-4">
            <div>
              <p className="font-semibold">Divisão por plano</p>
              <p className="text-xs text-muted-foreground">{total} usuários</p>
            </div>
            <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full">
              {planSplit.map((p) => (
                <div key={p.label} className={p.cls} style={{ width: `${(p.n / total) * 100}%` }} />
              ))}
            </div>
            <div className="space-y-2.5">
              {planSplit.map((p) => (
                <div key={p.label} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${p.cls}`} /> {p.label}
                  </span>
                  <span className="font-medium">
                    {p.n} <span className="text-muted-foreground font-normal">· {Math.round((p.n / total) * 100)}%</span>
                  </span>
                </div>
              ))}
            </div>
            <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
              Conversão: <b className="text-foreground">22,5%</b> dos usuários assinam um plano.
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Expiring + Lastlink feed */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <p className="font-semibold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-orange-600" /> Vencendo em breve
            </p>
            <div className="mt-3 divide-y">
              {expiring.map((u) => (
                <div key={u.email} className="flex items-center gap-3 py-3">
                  <div className="h-9 w-9 rounded-full bg-indigo-500/15 text-indigo-600 flex items-center justify-center text-sm font-semibold">
                    {u.name[0]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{u.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                  </div>
                  <PlanBadge plan={u.plan} />
                  <span className="text-xs font-medium text-orange-600 w-16 text-right">em {u.days} dias</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="font-semibold flex items-center gap-2">
              <Wallet className="h-4 w-4 text-emerald-600" /> Últimos pagamentos (Lastlink)
            </p>
            <div className="mt-3 divide-y">
              {payments.map((p, i) => {
                const meta =
                  p.kind === 'buy'
                    ? { icon: CheckCircle2, cls: 'text-emerald-600 bg-emerald-500/10', label: 'Nova assinatura' }
                    : p.kind === 'renew'
                      ? { icon: RefreshCw, cls: 'text-blue-600 bg-blue-500/10', label: 'Renovação' }
                      : { icon: RotateCcw, cls: 'text-red-600 bg-red-500/10', label: 'Reembolso' };
                const Icon = meta.icon;
                return (
                  <div key={i} className="flex items-center gap-3 py-3">
                    <div className={`h-9 w-9 rounded-full flex items-center justify-center ${meta.cls}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {meta.label} · {p.plan === 'pro' ? 'Pro' : 'Premium'} · {p.when}
                      </p>
                    </div>
                    <span className={`text-sm font-semibold ${p.kind === 'refund' ? 'text-red-600' : ''}`}>
                      {p.kind === 'refund' ? '−' : '+'}
                      {brl(p.value)}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Users */}
      <Card>
        <CardContent className="p-0">
          <div className="p-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-b">
            <p className="font-semibold">Usuários</p>
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="relative md:w-64">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input className="pl-9" placeholder="Buscar nome ou e-mail" />
              </div>
              <div className="flex gap-1 overflow-x-auto rounded-lg bg-muted p-1">
                {['Todos', 'Assinantes', 'Grátis', 'Vencidos', 'Bloqueados'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`whitespace-nowrap rounded-md px-3 py-1 text-sm ${filter === f ? 'bg-background shadow-sm font-medium' : 'text-muted-foreground'}`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* desktop table */}
          <table className="hidden md:table w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="text-left font-medium px-5 py-3">Usuário</th>
                <th className="text-left font-medium px-3 py-3">Plano</th>
                <th className="text-left font-medium px-3 py-3 w-48">Uso no mês</th>
                <th className="text-left font-medium px-3 py-3">Último acesso</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <UserRow key={u.email} u={u} />
              ))}
            </tbody>
          </table>

          {/* mobile cards */}
          <div className="md:hidden divide-y">
            {users.map((u) => (
              <div key={u.email} className="p-4 space-y-3">
                <UserIdentity u={u} />
                <div className="flex flex-wrap gap-1.5">
                  <PlanBadge plan={u.plan} until={u.until} />
                  <StatusBadge status={u.status} />
                </div>
                <Usage tx={u.tx} limit={u.limit} />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

type PreviewUser = (typeof users)[number];

function UserIdentity({ u }: { u: PreviewUser }) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div className="h-9 w-9 shrink-0 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white flex items-center justify-center text-sm font-semibold">
        {u.name[0]}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium truncate">{u.name}</p>
        <p className="text-xs text-muted-foreground truncate">{u.email}</p>
      </div>
      <Button variant="ghost" size="icon" className="md:hidden" aria-label="Ações">
        <MoreHorizontal className="h-4 w-4" />
      </Button>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'expiring')
    return (
      <Badge variant="outline" className="text-orange-600 border-orange-300 gap-1">
        <Clock className="h-3 w-3" /> Vence em 2 dias
      </Badge>
    );
  if (status === 'expired')
    return (
      <Badge variant="outline" className="text-red-600 border-red-300 gap-1">
        <AlertTriangle className="h-3 w-3" /> Vencido
      </Badge>
    );
  if (status === 'blocked')
    return (
      <Badge className="bg-red-500/15 text-red-600 border-0 gap-1">
        <Ban className="h-3 w-3" /> Bloqueado
      </Badge>
    );
  return null;
}

function Usage({ tx, limit }: { tx: number; limit: number }) {
  if (limit < 0) return <p className="text-xs text-muted-foreground">{tx} lançamentos · ilimitado</p>;
  const pct = Math.min(100, (tx / limit) * 100);
  const full = tx >= limit;
  return (
    <div className="space-y-1">
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={`h-full rounded-full ${full ? 'bg-red-500' : pct > 80 ? 'bg-orange-500' : 'bg-indigo-500'}`} style={{ width: `${pct}%` }} />
      </div>
      <p className={`text-xs ${full ? 'text-red-600 font-medium' : 'text-muted-foreground'}`}>
        {tx} de {limit} lançamentos{full ? ' · no limite' : ''}
      </p>
    </div>
  );
}

function UserRow({ u }: { u: PreviewUser }) {
  return (
    <tr className="border-b last:border-0 hover:bg-muted/40">
      <td className="px-5 py-3 max-w-64">
        <UserIdentity u={u} />
      </td>
      <td className="px-3 py-3">
        <div className="flex flex-col items-start gap-1">
          <PlanBadge plan={u.plan} until={u.until} />
          <StatusBadge status={u.status} />
        </div>
      </td>
      <td className="px-3 py-3">
        <Usage tx={u.tx} limit={u.limit} />
      </td>
      <td className="px-3 py-3 text-muted-foreground">{u.last}</td>
      <td className="px-5 py-3 text-right">
        <Button variant="outline" size="sm">Editar</Button>
      </td>
    </tr>
  );
}
