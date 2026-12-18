import { useMemo, useState } from 'react';
import { format, formatDistanceToNow, subDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Users,
  Crown,
  Ban,
  UserPlus,
  Search,
  Pencil,
  Lock,
  LockOpen,
  RefreshCw,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useAdminUsers, type AdminUserUpdate } from '@/hooks/useAdminUsers';
import { useAuth } from '@/hooks/useAuth';
import type { AdminUser, UserPlan } from '@/types';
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

type Filter = 'all' | 'premium' | 'free' | 'blocked';
type PlanStatus = 'premium' | 'expired' | 'free';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'premium', label: 'Assinantes' },
  { value: 'free', label: 'Gratuitos' },
  { value: 'blocked', label: 'Bloqueados' },
];

function planStatus(u: AdminUser): PlanStatus {
  if (u.plan !== 'premium') return 'free';
  if (u.plan_expires_at && new Date(u.plan_expires_at) < new Date()) return 'expired';
  return 'premium';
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

export function AdminPage() {
  const { user } = useAuth();
  const { users, loading, error, fetchUsers, setBlocked, updateUser } = useAdminUsers();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [blockTarget, setBlockTarget] = useState<AdminUser | null>(null);

  const stats = useMemo(() => {
    const monthAgo = subDays(new Date(), 30);
    return {
      total: users.length,
      premium: users.filter((u) => planStatus(u) === 'premium').length,
      blocked: users.filter((u) => u.is_blocked).length,
      newLast30: users.filter((u) => u.created_at && new Date(u.created_at) >= monthAgo).length,
    };
  }, [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === 'premium' && planStatus(u) !== 'premium') return false;
      if (filter === 'free' && planStatus(u) === 'premium') return false;
      if (filter === 'blocked' && !u.is_blocked) return false;
      if (!q) return true;
      return (
        u.email?.toLowerCase().includes(q) ||
        u.full_name?.toLowerCase().includes(q)
      );
    });
  }, [users, search, filter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-indigo-600" />
            Painel Admin
          </h1>
          <p className="text-muted-foreground">Gerencie usuários, assinaturas e acessos</p>
        </div>
        <Button variant="outline" onClick={fetchUsers} disabled={loading} className="gap-2 self-start sm:self-auto">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </Button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Usuários" value={stats.total} color="text-indigo-600 bg-indigo-500/10" />
        <StatCard icon={Crown} label="Assinantes ativos" value={stats.premium} color="text-amber-600 bg-amber-500/10" />
        <StatCard icon={UserPlus} label="Novos (30 dias)" value={stats.newLast30} color="text-emerald-600 bg-emerald-500/10" />
        <StatCard icon={Ban} label="Bloqueados" value={stats.blocked} color="text-red-600 bg-red-500/10" />
      </div>

      {/* Search + filters */}
      <div className="flex flex-col md:flex-row gap-3 md:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome ou e-mail"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 md:pb-0">
          {FILTERS.map((f) => (
            <Button
              key={f.value}
              size="sm"
              variant={filter === f.value ? 'default' : 'outline'}
              onClick={() => setFilter(f.value)}
              className={filter === f.value ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : ''}
            >
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      {/* List */}
      {loading && users.length === 0 ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : filtered.length === 0 ? (
        !error && (
          <p className="text-center text-muted-foreground py-12">
            {users.length === 0 ? 'Nenhum usuário cadastrado ainda.' : 'Nenhum usuário encontrado com esse filtro.'}
          </p>
        )
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {filtered.length} {filtered.length === 1 ? 'usuário' : 'usuários'}
          </p>
          {filtered.map((u) => (
            <UserRow
              key={u.id}
              u={u}
              isSelf={u.id === user?.id}
              onEdit={() => setEditing(u)}
              onToggleBlock={() => setBlockTarget(u)}
            />
          ))}
        </div>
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

/* ─── Summary card ─── */

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: typeof Users;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-2xl font-bold leading-tight">{value}</p>
          <p className="text-xs text-muted-foreground leading-tight">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Badges ─── */

function PlanBadge({ u }: { u: AdminUser }) {
  const status = planStatus(u);
  if (status === 'premium') {
    return (
      <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-0 gap-1">
        <Crown className="h-3 w-3" />
        Premium{u.plan_expires_at ? ` até ${formatDate(u.plan_expires_at)}` : ''}
      </Badge>
    );
  }
  if (status === 'expired') {
    return (
      <Badge variant="outline" className="text-orange-600 border-orange-300">
        Premium vencido em {formatDate(u.plan_expires_at)}
      </Badge>
    );
  }
  return <Badge variant="secondary">Gratuito</Badge>;
}

/* ─── User row ─── */

function UserRow({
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
  const name = displayName(u);

  return (
    <Card className={u.is_blocked ? 'opacity-75 border-red-200 dark:border-red-900' : ''}>
      <CardContent className="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
          {/* Identity */}
          <div className="flex items-center gap-3 min-w-0 lg:w-80 shrink-0">
            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center font-semibold shrink-0">
              {name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-semibold truncate flex items-center gap-2">
                {name}
                {isSelf && <span className="text-xs font-normal text-muted-foreground">(você)</span>}
              </p>
              <p className="text-sm text-muted-foreground truncate">{u.email ?? '—'}</p>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                <PlanBadge u={u} />
                {u.is_admin && (
                  <Badge className="bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-0">Admin</Badge>
                )}
                {u.is_blocked && <Badge variant="destructive">Bloqueado</Badge>}
                {!u.email_confirmed_at && (
                  <Badge variant="outline" className="text-muted-foreground">E-mail não confirmado</Badge>
                )}
              </div>
            </div>
          </div>

          {/* Details */}
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 text-sm flex-1">
            <div>
              <dt className="text-xs text-muted-foreground">Cadastro</dt>
              <dd className="font-medium">{formatDate(u.created_at)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Último acesso</dt>
              <dd className="font-medium">{formatRelative(u.last_sign_in_at)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Transações</dt>
              <dd className="font-medium">{u.transactions_count}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Cartões/contas</dt>
              <dd className="font-medium">{u.wallets_count}</dd>
            </div>
          </dl>

          {/* Actions */}
          <div className="flex gap-2 lg:justify-end shrink-0">
            <Button variant="outline" size="sm" onClick={onEdit} className="gap-1.5 flex-1 lg:flex-none">
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </Button>
            {!isSelf && (
              <Button
                variant="outline"
                size="sm"
                onClick={onToggleBlock}
                className={`gap-1.5 flex-1 lg:flex-none ${
                  u.is_blocked
                    ? 'text-emerald-700 hover:text-emerald-800 dark:text-emerald-400'
                    : 'text-red-600 hover:text-red-700'
                }`}
              >
                {u.is_blocked ? <LockOpen className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                {u.is_blocked ? 'Desbloquear' : 'Bloquear'}
              </Button>
            )}
          </div>
        </div>

        {u.admin_notes && (
          <p className="mt-3 text-sm text-muted-foreground bg-muted/50 rounded-lg px-3 py-2">
            📝 {u.admin_notes}
          </p>
        )}
      </CardContent>
    </Card>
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
  const [plan, setPlan] = useState<UserPlan>(user.plan);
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
    setPlan('premium');
    setExpires(format(base, 'yyyy-MM-dd'));
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      await onSave({
        full_name: fullName,
        plan,
        // fim do dia escolhido, no horário local
        plan_expires_at: plan === 'premium' && expires ? new Date(`${expires}T23:59:59`).toISOString() : null,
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
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={plan === 'free' ? 'default' : 'outline'}
              onClick={() => setPlan('free')}
              className={plan === 'free' ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : ''}
            >
              Gratuito
            </Button>
            <Button
              type="button"
              variant={plan === 'premium' ? 'default' : 'outline'}
              onClick={() => setPlan('premium')}
              className={`gap-1.5 ${plan === 'premium' ? 'bg-amber-500 hover:bg-amber-600 text-white' : ''}`}
            >
              <Crown className="h-4 w-4" />
              Premium
            </Button>
          </div>
        </div>

        {plan === 'premium' && (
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
              {expires ? `Premium até ${format(new Date(`${expires}T12:00:00`), 'dd/MM/yyyy')}.` : 'Premium sem data para acabar.'}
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
