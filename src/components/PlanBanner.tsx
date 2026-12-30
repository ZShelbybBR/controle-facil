import { usePlan } from '@/hooks/usePlan';
import { useAuth } from '@/hooks/useAuth';
import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';

export function PlanBanner() {
  const { user } = useAuth();
  const { planType, transactionCount, transactionLimit, remainingTransactions, loading } = usePlan(user?.id);

  if (loading) return null;

  // Only show for free users
  if (planType !== 'free') return null;

  // Show warning when 3 or fewer transactions remaining
  if (remainingTransactions > 3) return null;

  const isLimit = remainingTransactions <= 0;

  return (
    <div className={`rounded-xl border p-4 mb-6 ${
      isLimit
        ? 'bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800'
        : 'bg-amber-50 border-amber-200 dark:bg-amber-950 dark:border-amber-800'
    }`}>
      <div className="flex items-start gap-3">
        <AlertTriangle className={`h-5 w-5 mt-0.5 shrink-0 ${
          isLimit ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'
        }`} />
        <div className="flex-1">
          <p className={`text-sm font-semibold ${
            isLimit ? 'text-red-800 dark:text-red-200' : 'text-amber-800 dark:text-amber-200'
          }`}>
            {isLimit
              ? 'Limite de transacoes atingido!'
              : `Faltam apenas ${remainingTransactions} transacoes este mes`}
          </p>
          <p className={`text-xs mt-1 ${
            isLimit ? 'text-red-600 dark:text-red-300' : 'text-amber-600 dark:text-amber-300'
          }`}>
            Plano FREE: {transactionCount}/{transactionLimit} transacoes utilizadas
            {isLimit && ' - Atualize para PRO para transacoes ilimitadas!'}
          </p>
          {isLimit && (
            <Link
              to="/pricing"
              className="mt-3 inline-flex items-center justify-center rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
            >
              Ver planos PRO
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
