import { usePrivacy } from '@/hooks/usePrivacy';
import { useState, useEffect, useCallback } from 'react';
import { useDashboard } from '@/hooks/useDashboard';
import { useCategories } from '@/hooks/useCategories';
import { useGoals } from '@/hooks/useGoals';
import { formatCurrency } from '@/lib/utils';
import type { Notification } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Bell, Target, AlertTriangle, TrendingDown } from 'lucide-react';

const NOTIFICATIONS_KEY = 'notifications';

function loadNotifications(): Notification[] {
  try {
    const data = localStorage.getItem(NOTIFICATIONS_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function saveNotifications(notifications: Notification[]) {
  localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(notifications));
}

function generateId(): string {
  return `notif_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function NotificationBell() {
  usePrivacy(); // re-render when the eye button hides/shows values
  const { categoryBreakdown, loading: dashboardLoading } = useDashboard();
  const { categories, fetchCategories } = useCategories();
  const { goals, fetchGoals } = useGoals();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [generating, setGenerating] = useState(false);

  // Load notifications from localStorage
  useEffect(() => {
    setNotifications(loadNotifications());
  }, []);

  // Fetch data for generating notifications
  useEffect(() => {
    fetchCategories();
    const now = new Date();
    fetchGoals(now.getMonth() + 1, now.getFullYear());
  }, [fetchCategories, fetchGoals]);

  // Generate notifications when data is loaded
  const generateNotifications = useCallback(() => {
    if (dashboardLoading || generating) return;
    setGenerating(true);

    const existing = loadNotifications();
    const newNotifs: Notification[] = [];

    // 1. Goal progress notifications
    // Goal progress tracking - would need wallet-specific transaction data
    // This feature can be expanded when wallet transaction tracking is added

    // 2. Category budget exceeded (> 80%)
    const expenseCategories = categories.filter((c) => c.type === 'expense' && c.monthly_budget && c.monthly_budget > 0);
    for (const cat of expenseCategories) {
      const breakdown = categoryBreakdown.find((b) => b.category_id === cat.id);
      if (breakdown && cat.monthly_budget) {
        const pct = (breakdown.total / cat.monthly_budget) * 100;
        if (pct >= 80) {
          const existingNotif = existing.find(
            (n) => n.category_id === cat.id && n.type === 'budget_exceeded' && !n.read
          );
          if (!existingNotif) {
            newNotifs.push({
              id: generateId(),
              type: 'budget_exceeded',
              title: `Orçamento ${pct >= 100 ? 'ultrapassado' : 'próximo do limite'}`,
              message: `${cat.icon} ${cat.name}: ${formatCurrency(breakdown.total)} / ${formatCurrency(cat.monthly_budget)} (${pct.toFixed(0)}%)`,
              category_id: cat.id,
              read: false,
              created_at: new Date().toISOString(),
            });
          }
        }
      }
    }

    // 3. Goal progress notifications
    for (const goal of goals) {
      // Check if there's a goal notification already
      const existingGoalNotif = existing.find(
        (n) => n.type === 'goal_progress' && n.title.includes(goal.title) && !n.read
      );
      if (!existingGoalNotif && goal.wallet_id) {
        // Goal progress tracking - would need wallet-specific transaction data
      }
    }

    if (newNotifs.length > 0) {
      const merged = [...newNotifs, ...existing];
      saveNotifications(merged);
      setNotifications(merged);
    }

    setGenerating(false);
  }, [dashboardLoading, generating, categories, categoryBreakdown, goals]);

  useEffect(() => {
    if (!dashboardLoading && categories.length > 0) {
      generateNotifications();
    }
  }, [dashboardLoading, categories, generateNotifications]);

  function markAsRead(id: string) {
    const updated = notifications.map((n) =>
      n.id === id ? { ...n, read: true } : n
    );
    saveNotifications(updated);
    setNotifications(updated);
  }

  function markAllAsRead() {
    const updated = notifications.map((n) => ({ ...n, read: true }));
    saveNotifications(updated);
    setNotifications(updated);
  }

  function clearAll() {
    saveNotifications([]);
    setNotifications([]);
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  function getNotifIcon(type: Notification['type']) {
    switch (type) {
      case 'goal_progress':
        return <Target className="h-4 w-4 text-indigo-500" />;
      case 'budget_exceeded':
        return <TrendingDown className="h-4 w-4 text-red-500" />;
      case 'fixed_expense_due':
        return <AlertTriangle className="h-4 w-4 text-amber-500" />;
      default:
        return <Bell className="h-4 w-4" />;
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" className="relative h-9 w-9">
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <Badge
                variant="destructive"
                className="absolute -top-1 -right-1 h-5 min-w-[20px] flex items-center justify-center text-[10px] px-1"
              >
                {unreadCount}
              </Badge>
            )}
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-80">
        <div className="flex items-center justify-between px-2 py-1.5">
          <span className="text-sm font-semibold">Notificações</span>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={markAllAsRead}
              className="h-7 text-xs"
            >
              Marcar todas como lidas
            </Button>
          )}
        </div>
        <DropdownMenuSeparator />

        {notifications.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            <Bell className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p>Nenhuma notificação</p>
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto">
            {notifications.slice(0, 10).map((notif) => (
              <DropdownMenuItem
                key={notif.id}
                className={`flex items-start gap-3 px-3 py-2.5 cursor-pointer ${
                  !notif.read ? 'bg-indigo-50 dark:bg-indigo-950/30' : ''
                }`}
                onClick={() => markAsRead(notif.id)}
              >
                <div className="mt-0.5 shrink-0">
                  {getNotifIcon(notif.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-tight">{notif.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{notif.message}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {new Date(notif.created_at).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
                {!notif.read && (
                  <div className="shrink-0 mt-0.5">
                    <div className="w-2 h-2 rounded-full bg-indigo-500" />
                  </div>
                )}
              </DropdownMenuItem>
            ))}
          </div>
        )}

        {notifications.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <div className="px-2 py-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAll}
                className="w-full h-7 text-xs text-muted-foreground"
              >
                Limpar todas
              </Button>
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
