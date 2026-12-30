import { useMemo, useState } from 'react';
import { usePrivacy } from '@/hooks/usePrivacy';
import { formatCurrency } from '@/lib/utils';
import { differenceInCalendarDays, format, formatDistanceToNow, startOfMonth, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  Lock,
  LockOpen,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
  TrendingUp,
  UserX,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useAdminUsers, useLastlinkEvents, type AdminUserUpdate, type LastlinkEvent } from '@/hooks/useAdminUsers';
import { useAuth } from '@/hooks/useAuth';
import type { AdminUser, PlanType } from '@/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type Filter = 'all' | 'paying' | 'free' | 'expired' | 'blocked';
type PlanStatus = 'active' | 'expired' | 'free';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'paying', label: 'Assinantes' },
  { value: 'free', label: 'Grátis' },
  { value: 'expired', label: 'Vencidos' },
  { value: 'blocked', label: 'Bloqueados' },
];

const PLAN_LABEL: Record<PlanType, string> = { free: 'Grátis', pro: 'Pro', premium: 'Premium' };
/** Monthly prices shown on the pricing page (for the revenue estimate) */
const PLAN_PRICE: Record<PlanType, number> = { free: 0, pro: 9.9, premium: 19.9 };
const PLAN_LIMIT: Record<PlanType, number> = { free: 10, pro: 50, premium: -1 };
/** Categorical chart slots (validated palette): 1 = blue, 2 = orange */
const SERIES = { signups: '#257de0', paying: '#f47230' };
const EXPIRING_DAYS = 7;
const PAGE_SIZE = 20;
const REFUND_RE = /refund|chargeback|estorn|reembols/i;

function planStatus(u: AdminUser): PlanStatus {
  if (u.plan_type === 'free') return 'free';
  if (u.plan_expires_at && new Date(u.plan_expires_at) < new Date()) return 'expired';
  return 'active';
}

/** Days until the paid plan expires (null = free or no end date) */
function daysLeft(u: AdminUser): number | null {
  if (u.plan_type === 'free' || !u.plan_expires_at) return null;
  return differenceInCalendarDays(new Date(u.plan_expires_at), new Date());
}

function formatDate(value: string | null) {
  if (!value) return '—';
  return format(new Date(value), 'dd/MM/yyyy', { locale: ptBR });
}

function formatRelative(value: string | null) {
  if (!value) return 'Nunca';
  return formatDistanceToNow(new Date(value), { addSuffix: true, locale: ptBR });
}

function displayName(u: AdminUser) {
  return u.full_name?.trim() || u.email?.split('@')[0] || 'Sem nome';
}

function inDays(n: number) {
  if (n <= 0) return 'hoje';
  if (n === 1) return 'amanhã';
  return `em ${n} dias`;
}

export function AdminPage() {
  usePrivacy(); // re-render when the eye button hides/shows values
  const { user } = useAuth();
  const { users, loading, error, fetchUsers, setBlocked, updateUser } = useAdminUsers();
  const { events, available: eventsAvailable, fetchEvents } = useLastlinkEvents();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [blockTarget, setBlockTarget] = useState<AdminUser | null>(null);
  const [visible, setVisible] = useState(PAGE_SIZE);

  const stats = useMemo(() => {
    const monthStart = startOfMonth(new Date());
    const active = users.filter((u) => planStatus(u) === 'active');
    const pro = active.filter((u) => u.plan_type === 'pro').length;
    const premium = active.filter((u) => u.plan_type === 'premium').length;
    const expiring = active
      .map((u) => ({ u, days: daysLeft(u) }))
      .filter((x): x is { u: AdminUser; days: number } => x.days !== null && x.days <= EXPIRING_DAYS)
      .sort((a, b) => a.days - b.days);
    return {
      total: users.length,
      newThisMonth: users.filter((u) => u.created_at && new Date(u.created_at) >= monthStart).length,
      paying: active.length,
      pro,
      premium,
      free: users.length - active.length,
      revenue: active.reduce((sum, u) => sum + PLAN_PRICE[u.plan_type], 0),
      expiring,
    };
  }, [users]);

  const growth = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, i) => startOfMonth(subMonths(new Date(), 5 - i)));
    const key = (d: Date) => format(d, 'yyyy-MM');
    const rows = months.map((m) => ({ key: key(m), m: format(m, 'MMM', { locale: ptBR }), signups: 0, paying: 0 }));
    const byKey = new Map(rows.map((r) => [r.key, r]));
    for (const u of users) {
      if (u.created_at) {
        const r = byKey.get(key(new Date(u.created_at)));
        if (r) r.signups++;
      }
    }
    for (const e of events) {
      const old = e.result?.old_plan;
      if (e.action === 'activate' && e.result?.success && (!old || old === 'free')) {
        const r = byKey.get(key(new Date(e.created_at)));
        if (r) r.paying++;
      }
    }
    return rows;
  }, [users, events]);

  const usersByEmail = useMemo(() => {
    const map = new Map<string, AdminUser>();
    for (const u of users) if (u.email) map.set(u.email.toLowerCase(), u);
    return map;
  }, [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const status = planStatus(u);
      if (filter === 'paying' && status !== 'active') return false;
      if (filter === 'free' && u.plan_type !== 'free') return false;
      if (filter === 'expired' && status !== 'expired') return false;
      if (filter === 'blocked' && !u.is_blocked) return false;
      if (!q) return true;
      return u.email?.toLowerCase().includes(q) || u.full_name?.toLowerCase().includes(q);
    });
  }, [users, search, filter]);

  const shown = filtered.slice(0, visible);

  const refresh = () => {
    fetchUsers();
    fetchEvents();
  };
  const conversion = stats.total ? (stats.paying / stats.total) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-indigo-600" />
            Painel Admin
          </h1>
          <p className="text-muted-foreground first-letter:uppercase">
            Visão geral do ControleFácil · {format(new Date(), 'MMMM yyyy', { locale: ptBR })}
          </p>
        </div>
        <Button variant="outline" onClick={refresh} disabled={loading} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </Button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300">
          {error}
        </div>
      )}

      {loading && users.length === 0 ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <Kpi
              icon={Users}
              label="Usuários"
              value={String(stats.total)}
              hint={`+${stats.newThisMonth} este mês`}
              up={stats.newThisMonth > 0}
              tone="bg-indigo-500/10 text-indigo-600"
            />
            <Kpi
              icon={Crown}
              label="Assinantes ativos"
              value={String(stats.paying)}
              hint={`${stats.pro} Pro · ${stats.premium} Premium`}
              tone="bg-amber-500/10 text-amber-600"
            />
            <Kpi
              icon={TrendingUp}
              label="Receita mensal"
              value={formatCurrency(stats.revenue)}
              hint="Estimativa pelos planos ativos"
              tone="bg-emerald-500/10 text-emerald-600"
            />
            <Kpi
              icon={Clock}
              label={`Vencem em ${EXPIRING_DAYS} dias`}
              value={String(stats.expiring.length)}
              hint={stats.expiring.length ? 'Lembre de renovar' : 'Nenhum vencimento próximo'}
              tone="bg-orange-500/10 text-orange-600"
            />
          </div>

          {/* Growth + plan split */}
          <div className="grid gap-4 lg:grid-cols-3">
            <GrowthCard data={growth} />
            <PlanSplitCard free={stats.free} pro={stats.pro} premium={stats.premium} conversion={conversion} />
          </div>

          {/* Expiring + payments */}
          <div className="grid gap-4 lg:grid-cols-2">
            <ExpiringCard items={stats.expiring} onEdit={setEditing} />
            <PaymentsCard events={events} available={eventsAvailable} usersByEmail={usersByEmail} />
          </div>

          {/* Users */}
          <Card>
            <CardContent className="p-0">
              <div className="p-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-b">
                <p className="font-semibold">
                  Usuários <span className="text-muted-foreground font-normal">· {filtered.length}</span>
                </p>
                <div className="flex flex-col gap-3 md:flex-row md:items-center">
                  <div className="relative md:w-64">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      className="pl-9"
                      placeholder="Buscar nome ou e-mail"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setVisible(PAGE_SIZE);
                      }}
                    />
                  </div>
                  <div className="flex gap-1 overflow-x-auto rounded-lg bg-muted p-1">
                    {FILTERS.map((f) => (
                      <button
                        key={f.value}
                        type="button"
                        onClick={() => {
                          setFilter(f.value);
                          setVisible(PAGE_SIZE);
                        }}
                        className={`whitespace-nowrap rounded-md px-3 py-1 text-sm transition-colors ${
                          filter === f.value ? 'bg-background shadow-sm font-medium' : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filtered.length === 0 ? (
                !error && (
                  <p className="text-center text-muted-foreground py-12">
                    {users.length === 0 ? 'Nenhum usuário cadastrado ainda.' : 'Nenhum usuário encontrado com esse filtro.'}
                  </p>
                )
              ) : (
                <>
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
                      {shown.map((u) => (
                        <tr
                          key={u.id}
                          className={`border-b last:border-0 hover:bg-muted/40 align-top ${u.is_blocked ? 'opacity-70' : ''}`}
                        >
                          <td className="px-5 py-3 max-w-72">
                            <UserIdentity u={u} isSelf={u.id === user?.id} />
                          </td>
                          <td className="px-3 py-3">
                            <UserBadges u={u} />
                          </td>
                          <td className="px-3 py-3">
                            <Usage u={u} />
                          </td>
                          <td className="px-3 py-3 text-muted-foreground">
                            {formatRelative(u.last_sign_in_at)}
                            <span className="block text-xs">desde {formatDate(u.created_at)}</span>
                          </td>
                          <td className="px-5 py-3">
                            <UserActions
                              u={u}
                              isSelf={u.id === user?.id}
                              onEdit={() => setEditing(u)}
                              onToggleBlock={() => setBlockTarget(u)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* mobile cards */}
                  <div className="md:hidden divide-y">
                    {shown.map((u) => (
                      <div key={u.id} className={`p-4 space-y-3 ${u.is_blocked ? 'opacity-70' : ''}`}>
                        <UserIdentity u={u} isSelf={u.id === user?.id} />
                        <UserBadges u={u} />
                        <Usage u={u} />
                        <p className="text-xs text-muted-foreground">
                          Último acesso {formatRelative(u.last_sign_in_at)} · desde {formatDate(u.created_at)}
                        </p>
                        <UserActions
                          u={u}
                          isSelf={u.id === user?.id}
                          onEdit={() => setEditing(u)}
                          onToggleBlock={() => setBlockTarget(u)}
                        />
                      </div>
                    ))}
                  </div>
                  {filtered.length > visible && (
                    <div className="border-t p-4 text-center">
                      <Button variant="outline" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                        Mostrar mais ({filtered.length - visible} restantes)
                      </Button>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <EditUserDialog
        user={editing}
        onClose={() => setEditing(null)}
        onSave={async (update) => {
          if (!editing) return;
          await updateUser(editing.id, update);
          setEditing(null);
        }}
      />

      <BlockUserDialog
        user={blockTarget}
        onClose={() => setBlockTarget(null)}
        onConfirm={async () => {
          if (!blockTarget) return;
          await setBlocked(blockTarget.id, !blockTarget.is_blocked);
          setBlockTarget(null);
        }}
      />
    </div>
  );
}

/* ─── KPI card ─── */

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  up,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  hint: string;
  up?: boolean;
  tone: string;
}) {
  return (
    <Card>
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm text-muted-foreground leading-tight">{label}</p>
          <div className={`h-9 w-9 shrink-0 rounded-xl flex items-center justify-center ${tone}`}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight truncate">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
          {up && <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
          {hint}
        </p>
      </CardContent>
    </Card>
  );
}

/* ─── Growth chart ─── */

type GrowthRow = { key: string; m: string; signups: number; paying: number };

function EndLabel(p: { index?: number; x?: number | string; y?: number | string; value?: unknown }, last: number) {
  if (p.index !== last) return <g />;
  return (
    <text x={Number(p.x) + 6} y={Number(p.y) + 4} fontSize={12} fill="currentColor">
      {String(p.value)}
    </text>
  );
}

function GrowthTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number; dataKey: string }[];
  label?: string;
}) {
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

function GrowthCard({ data }: { data: GrowthRow[] }) {
  const last = data.length - 1;
  return (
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
            <AreaChart data={data} margin={{ top: 8, right: 28, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="adminGSign" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={SERIES.signups} stopOpacity={0.18} />
                  <stop offset="100%" stopColor={SERIES.signups} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="adminGPay" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={SERIES.paying} stopOpacity={0.18} />
                  <stop offset="100%" stopColor={SERIES.paying} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeOpacity={0.15} />
              <XAxis dataKey="m" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} allowDecimals={false} />
              <Tooltip content={<GrowthTooltip />} cursor={{ strokeOpacity: 0.3 }} />
              <Area
                type="monotone"
                dataKey="signups"
                stroke={SERIES.signups}
                strokeWidth={2}
                fill="url(#adminGSign)"
                dot={false}
                activeDot={{ r: 5, strokeWidth: 2 }}
                label={(p) => EndLabel(p, last)}
              />
              <Area
                type="monotone"
                dataKey="paying"
                stroke={SERIES.paying}
                strokeWidth={2}
                fill="url(#adminGPay)"
                dot={false}
                activeDot={{ r: 5, strokeWidth: 2 }}
                label={(p) => EndLabel(p, last)}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Plan split ─── */

function PlanSplitCard({ free, pro, premium, conversion }: { free: number; pro: number; premium: number; conversion: number }) {
  const total = free + pro + premium;
  const parts = [
    { label: 'Grátis', n: free, cls: 'bg-muted-foreground/30' },
    { label: 'Pro', n: pro, cls: 'bg-blue-600' },
    { label: 'Premium', n: premium, cls: 'bg-amber-500' },
  ];
  return (
    <Card>
      <CardContent className="p-5 space-y-4">
        <div>
          <p className="font-semibold">Divisão por plano</p>
          <p className="text-xs text-muted-foreground">
            {total} {total === 1 ? 'usuário' : 'usuários'}
          </p>
        </div>
        <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
          {parts
            .filter((p) => p.n > 0)
            .map((p) => (
              <div key={p.label} className={p.cls} style={{ width: `${(p.n / Math.max(total, 1)) * 100}%` }} />
            ))}
        </div>
        <div className="space-y-2.5">
          {parts.map((p) => (
            <div key={p.label} className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${p.cls}`} /> {p.label}
              </span>
              <span className="font-medium">
                {p.n}{' '}
                <span className="text-muted-foreground font-normal">
                  · {total ? Math.round((p.n / total) * 100) : 0}%
                </span>
              </span>
            </div>
          ))}
        </div>
        <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
          Conversão:{' '}
          <b className="text-foreground">{conversion.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</b> dos usuários
          assinam um plano.
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Expiring soon ─── */

function ExpiringCard({ items, onEdit }: { items: { u: AdminUser; days: number }[]; onEdit: (u: AdminUser) => void }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="font-semibold flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-orange-600" /> Vencendo em breve
        </p>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">
            Nenhuma assinatura vence nos próximos {EXPIRING_DAYS} dias.
          </p>
        ) : (
          <div className="mt-3 divide-y">
            {items.slice(0, 6).map(({ u, days }) => (
              <button
                key={u.id}
                type="button"
                onClick={() => onEdit(u)}
                className="flex w-full items-center gap-3 py-3 text-left hover:bg-muted/40 rounded-md -mx-1 px-1"
              >
                <Avatar name={displayName(u)} soft />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{displayName(u)}</p>
                  <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                </div>
                <PlanBadge plan={u.plan_type} />
                <span className="text-xs font-medium text-orange-600 w-16 text-right">{inDays(days)}</span>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ─── Lastlink payments ─── */

function paymentMeta(e: LastlinkEvent) {
  if (e.result?.success === false) {
    return { icon: UserX, cls: 'text-orange-600 bg-orange-500/10', label: 'E-mail não encontrado no app', sign: '' };
  }
  if (e.action === 'activate') {
    const old = e.result?.old_plan;
    return old && old === e.plan_type
      ? { icon: RefreshCw, cls: 'text-blue-600 bg-blue-500/10', label: 'Renovação', sign: '+' }
      : { icon: CheckCircle2, cls: 'text-emerald-600 bg-emerald-500/10', label: 'Nova assinatura', sign: '+' };
  }
  if (REFUND_RE.test(e.event ?? '')) {
    return { icon: RotateCcw, cls: 'text-red-600 bg-red-500/10', label: 'Reembolso', sign: '−' };
  }
  return { icon: XCircle, cls: 'text-muted-foreground bg-muted', label: 'Cancelamento', sign: '' };
}

function PaymentsCard({
  events,
  available,
  usersByEmail,
}: {
  events: LastlinkEvent[];
  available: boolean;
  usersByEmail: Map<string, AdminUser>;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="font-semibold flex items-center gap-2">
          <Wallet className="h-4 w-4 text-emerald-600" /> Últimos pagamentos (Lastlink)
        </p>
        {!available ? (
          <p className="text-sm text-muted-foreground py-8 text-center">
            Rode o SQL 013 no Supabase para ver os pagamentos aqui.
          </p>
        ) : events.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">
            Nenhum pagamento recebido ainda. Eles aparecem aqui assim que a Lastlink avisar.
          </p>
        ) : (
          <div className="mt-3 divide-y">
            {events.slice(0, 6).map((e) => {
              const meta = paymentMeta(e);
              const Icon = meta.icon;
              const u = e.email ? usersByEmail.get(e.email.toLowerCase()) : undefined;
              const plan = (e.plan_type ?? e.result?.old_plan ?? null) as PlanType | null;
              const value = plan && meta.sign ? PLAN_PRICE[plan] : 0;
              return (
                <div key={e.id} className="flex items-center gap-3 py-3">
                  <div className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center ${meta.cls}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{u ? displayName(u) : e.email || 'Sem e-mail'}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {meta.label}
                      {plan && plan !== 'free' ? ` · ${PLAN_LABEL[plan]}` : ''} ·{' '}
                      {format(new Date(e.created_at), "dd/MM, HH:mm", { locale: ptBR })}
                    </p>
                  </div>
                  {value > 0 && (
                    <span className={`text-sm font-semibold shrink-0 ${meta.sign === '−' ? 'text-red-600' : ''}`}>
                      {meta.sign}
                      {formatCurrency(value)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ─── User pieces ─── */

function Avatar({ name, soft }: { name: string; soft?: boolean }) {
  return (
    <div
      className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-sm font-semibold ${
        soft ? 'bg-indigo-500/15 text-indigo-600' : 'bg-gradient-to-br from-indigo-500 to-violet-500 text-white'
      }`}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

function PlanBadge({ plan, until }: { plan: PlanType; until?: string | null }) {
  const suffix = until ? ` · até ${formatDate(until)}` : '';
  if (plan === 'premium')
    return (
      <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-0 gap-1">
        <Crown className="h-3 w-3" /> Premium{suffix}
      </Badge>
    );
  if (plan === 'pro')
    return (
      <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border-0 gap-1">
        <Star className="h-3 w-3" /> Pro{suffix}
      </Badge>
    );
  return <Badge variant="secondary">Grátis</Badge>;
}

function UserIdentity({ u, isSelf }: { u: AdminUser; isSelf: boolean }) {
  const name = displayName(u);
  return (
    <div className="flex items-start gap-3 min-w-0">
      <Avatar name={name} />
      <div className="min-w-0 flex-1">
        <p className="font-medium truncate">
          {name}
          {isSelf && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(você)</span>}
        </p>
        <p className="text-xs text-muted-foreground truncate">{u.email ?? '—'}</p>
        {u.admin_notes && <p className="mt-1 text-xs text-muted-foreground line-clamp-2">📝 {u.admin_notes}</p>}
      </div>
    </div>
  );
}

function UserBadges({ u }: { u: AdminUser }) {
  const status = planStatus(u);
  const days = daysLeft(u);
  return (
    <div className="flex flex-wrap items-start gap-1.5 md:flex-col">
      <PlanBadge plan={u.plan_type} until={status === 'active' ? u.plan_expires_at : null} />
      {status === 'expired' && (
        <Badge variant="outline" className="text-red-600 border-red-300 gap-1">
          <AlertTriangle className="h-3 w-3" /> Vencido em {formatDate(u.plan_expires_at)}
        </Badge>
      )}
      {status === 'active' && days !== null && days <= EXPIRING_DAYS && (
        <Badge variant="outline" className="text-orange-600 border-orange-300 gap-1">
          <Clock className="h-3 w-3" /> Vence {inDays(days)}
        </Badge>
      )}
      {u.is_blocked && (
        <Badge className="bg-red-500/15 text-red-600 border-0 gap-1">
          <Ban className="h-3 w-3" /> Bloqueado
        </Badge>
      )}
      {u.is_admin && <Badge className="bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-0">Admin</Badge>}
      {!u.email_confirmed_at && (
        <Badge variant="outline" className="text-muted-foreground">
          E-mail não confirmado
        </Badge>
      )}
    </div>
  );
}

function Usage({ u }: { u: AdminUser }) {
  // an expired paid plan counts as free
  const limit = planStatus(u) === 'active' ? PLAN_LIMIT[u.plan_type] : PLAN_LIMIT.free;
  const tx = u.transactions_this_month;
  if (limit < 0) {
    return (
      <p className="text-xs text-muted-foreground">
        {tx} lançamentos · ilimitado
        <span className="block">{u.transactions_count} no total</span>
      </p>
    );
  }
  const pct = Math.min(100, (tx / limit) * 100);
  const full = tx >= limit;
  return (
    <div className="space-y-1">
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div
          className={`h-full rounded-full ${full ? 'bg-red-500' : pct > 80 ? 'bg-orange-500' : 'bg-indigo-500'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className={`text-xs ${full ? 'text-red-600 font-medium' : 'text-muted-foreground'}`}>
        {tx} de {limit} lançamentos{full ? ' · no limite' : ''}
      </p>
    </div>
  );
}

function UserActions({
  u,
  isSelf,
  onEdit,
  onToggleBlock,
}: {
  u: AdminUser;
  isSelf: boolean;
  onEdit: () => void;
  onToggleBlock: () => void;
}) {
  return (
    <div className="flex gap-2 md:justify-end">
      <Button variant="outline" size="sm" onClick={onEdit} className="gap-1.5 flex-1 md:flex-none">
        <Pencil className="h-3.5 w-3.5" />
        Editar
      </Button>
      {!isSelf && (
        <Button
          variant="outline"
          size="sm"
          onClick={onToggleBlock}
          aria-label={u.is_blocked ? 'Desbloquear' : 'Bloquear'}
          className={`gap-1.5 flex-1 md:flex-none ${
            u.is_blocked ? 'text-emerald-700 hover:text-emerald-800 dark:text-emerald-400' : 'text-red-600 hover:text-red-700'
          }`}
        >
          {u.is_blocked ? <LockOpen className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
          <span className="md:hidden lg:inline">{u.is_blocked ? 'Desbloquear' : 'Bloquear'}</span>
        </Button>
      )}
    </div>
  );
}

/* ─── Edit dialog ─── */

function EditUserDialog({
  user,
  onClose,
  onSave,
}: {
  user: AdminUser | null;
  onClose: () => void;
  onSave: (update: AdminUserUpdate) => Promise<void>;
}) {
  return (
    <Dialog open={!!user} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        {/* key força o formulário a recomeçar a cada usuário aberto */}
        {user && <EditUserForm key={user.id} user={user} onClose={onClose} onSave={onSave} />}
      </DialogContent>
    </Dialog>
  );
}

function EditUserForm({
  user,
  onClose,
  onSave,
}: {
  user: AdminUser;
  onClose: () => void;
  onSave: (update: AdminUserUpdate) => Promise<void>;
}) {
  const [fullName, setFullName] = useState(user.full_name ?? '');
  const [plan, setPlan] = useState<PlanType>(user.plan_type);
  const [expires, setExpires] = useState(
    user.plan_expires_at ? format(new Date(user.plan_expires_at), 'yyyy-MM-dd') : ''
  );
  const [notes, setNotes] = useState(user.admin_notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function addDays(days: number) {
    const base =
      expires && new Date(`${expires}T23:59:59`) > new Date() ? new Date(`${expires}T12:00:00`) : new Date();
    base.setDate(base.getDate() + days);
    if (plan === 'free') setPlan('pro');
    setExpires(format(base, 'yyyy-MM-dd'));
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      await onSave({
        full_name: fullName,
        plan_type: plan,
        // fim do dia escolhido, no horário local
        plan_expires_at: plan !== 'free' && expires ? new Date(`${expires}T23:59:59`).toISOString() : null,
        admin_notes: notes,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Editar usuário</DialogTitle>
        <DialogDescription>{user.email}</DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="admin-name">Nome</Label>
          <Input id="admin-name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nome do usuário" />
        </div>

        <div className="space-y-2">
          <Label>Plano</Label>
          <div className="grid grid-cols-3 gap-2">
            {(['free', 'pro', 'premium'] as PlanType[]).map((p) => {
              const active = plan === p;
              const activeClass =
                p === 'premium'
                  ? 'bg-amber-500 hover:bg-amber-600 text-white'
                  : p === 'pro'
                    ? 'bg-blue-600 hover:bg-blue-700 text-white'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white';
              return (
                <Button
                  key={p}
                  type="button"
                  variant={active ? 'default' : 'outline'}
                  onClick={() => setPlan(p)}
                  className={`gap-1.5 ${active ? activeClass : ''}`}
                >
                  {p === 'premium' && <Crown className="h-4 w-4" />}
                  {p === 'pro' && <Star className="h-4 w-4" />}
                  {PLAN_LABEL[p]}
                </Button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            {plan === 'free' ? 'Até 10 transações por mês.' : plan === 'pro' ? 'Até 50 transações por mês.' : 'Transações ilimitadas.'}
          </p>
        </div>

        {plan !== 'free' && (
          <div className="space-y-2">
            <Label htmlFor="admin-expires">Válido até</Label>
            <Input id="admin-expires" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => addDays(30)}>+30 dias</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => addDays(90)}>+90 dias</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => addDays(365)}>+1 ano</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setExpires('')}>Sem vencimento</Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {expires
                ? `${PLAN_LABEL[plan]} até ${format(new Date(`${expires}T12:00:00`), 'dd/MM/yyyy')}.`
                : `${PLAN_LABEL[plan]} sem data para acabar.`}
            </p>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="admin-notes">Anotações (só você vê)</Label>
          <textarea
            id="admin-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Ex.: pagou via Pix em 10/12"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 resize-none"
          />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
        <Button onClick={handleSave} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Salvar
        </Button>
      </DialogFooter>
    </>
  );
}

/* ─── Block dialog ─── */

function BlockUserDialog({
  user,
  onClose,
  onConfirm,
}: {
  user: AdminUser | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const blocking = user ? !user.is_blocked : true;

  async function handleConfirm() {
    setSaving(true);
    setError('');
    try {
      await onConfirm();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={!!user}
      onOpenChange={(open) => {
        if (!open) {
          setError('');
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{blocking ? 'Bloquear usuário?' : 'Desbloquear usuário?'}</DialogTitle>
          <DialogDescription>
            {blocking
              ? `${user ? displayName(user) : ''} não vai conseguir mais entrar no app. Os dados dele continuam guardados e você pode desbloquear quando quiser.`
              : `${user ? displayName(user) : ''} vai poder entrar no app de novo normalmente.`}
          </DialogDescription>
        </DialogHeader>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button
            onClick={handleConfirm}
            disabled={saving}
            className={`gap-2 text-white ${blocking ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {blocking ? 'Bloquear' : 'Desbloquear'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
