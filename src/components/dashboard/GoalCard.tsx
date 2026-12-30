import { Target, Pencil, Trash2, PartyPopper, Wallet } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { Goal } from '@/types';

interface GoalCardProps {
  goal: Goal;
  currentAmount: number;
  onEdit: (goal: Goal) => void;
  onDelete: (goal: Goal) => void;
}

export function GoalCard({ goal, currentAmount, onEdit, onDelete }: GoalCardProps) {
  const progress = goal.target_amount > 0
    ? Math.min((currentAmount / Number(goal.target_amount)) * 100, 100)
    : 0;
  const isGoalMet = currentAmount >= Number(goal.target_amount) && goal.target_amount > 0;

  const walletName = (goal.wallet as any)?.name || null;

  return (
    <Card className="relative group">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <Target className="h-5 w-5 text-indigo-600" />
          {goal.title}
        </CardTitle>
        <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity opacity-100">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEdit(goal)}
            className="h-8 px-2"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(goal)}
            className="h-8 px-2 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {/* Wallet info */}
        {walletName && (
          <div className="flex items-center gap-1.5 mb-3 text-xs text-muted-foreground">
            <Wallet className="h-3.5 w-3.5" />
            <span>{walletName}</span>
          </div>
        )}

        {/* Target amount */}
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm text-muted-foreground">Meta</span>
          <span className="font-bold text-lg text-indigo-600">
            {formatCurrency(Number(goal.target_amount))}
          </span>
        </div>

        {/* Progress */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Progresso</span>
            <span className={`font-semibold ${currentAmount >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {formatCurrency(currentAmount)}
            </span>
          </div>

          {/* Progress bar */}
          <div className="h-3 w-full rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isGoalMet
                  ? 'bg-green-500'
                  : progress >= 70
                  ? 'bg-indigo-500'
                  : progress >= 40
                  ? 'bg-yellow-500'
                  : 'bg-orange-500'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{progress.toFixed(0)}% concluído</span>
            <span>{formatCurrency(currentAmount)} de {formatCurrency(Number(goal.target_amount))}</span>
          </div>
        </div>

        {/* Celebration */}
        {isGoalMet && (
          <div className="mt-3 p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
            <div className="flex items-center gap-2">
              <PartyPopper className="h-4 w-4 text-green-600" />
              <p className="text-xs font-semibold text-green-700 dark:text-green-400">
                🎉 Meta atingida!
              </p>
            </div>
          </div>
        )}

        {/* Remaining */}
        {!isGoalMet && (
          <div className="mt-3 pt-3 border-t">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Faltam</span>
              <span className="font-medium text-muted-foreground">
                {formatCurrency(Math.max(Number(goal.target_amount) - currentAmount, 0))}
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
