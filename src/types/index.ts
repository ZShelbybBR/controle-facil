export interface User {
  id: string;
  email: string;
  name?: string;
  avatar_url?: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  category_id: string | null;
  description: string | null;
  amount: number;
  type: 'income' | 'expense';
  date: string;
  created_at: string;
  is_recurring?: boolean;
  recurring_type?: 'monthly' | 'weekly' | 'yearly' | null;
  category?: Category;
  wallet_id?: string | null;
  wallet?: Wallet;
  receipt_url?: string | null;
  // Cartão de crédito: vencimento da fatura (separado do saldo bancário)
  bill_due_date?: string | null;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string;
  type: 'income' | 'expense';
  monthly_budget?: number | null;
  is_fixed_expense?: boolean;
  fixed_due_day?: number | null;
  created_at: string;
}

export interface Notification {
  id: string;
  type: 'goal_progress' | 'fixed_expense_due' | 'budget_exceeded';
  title: string;
  message: string;
  category_id?: string;
  read: boolean;
  created_at: string;
}

export interface Wallet {
  id: string;
  user_id: string;
  name: string;
  type: 'credit_card' | 'debit_card' | 'checking' | 'savings' | 'investment' | 'cash' | 'other';
  balance: number;
  color: string;
  icon: string;
  is_active: boolean;
  // Cartão de crédito: limite e dia de vencimento da fatura
  credit_limit?: number | null;
  due_day?: number | null;
  created_at: string;
  updated_at: string;
}

export type WalletType = Wallet['type'];

export type TransactionType = 'income' | 'expense';

export interface TransactionFilters {
  type?: TransactionType;
  category_id?: string;
  dateFrom?: string;
  dateTo?: string;
  period?: 'week' | 'month' | 'year';
}

export interface TransactionStats {
  total_income: number;
  total_expense: number;
  balance: number;
}

export interface Account {
  id: string;
  user_id: string;
  name: string;
  balance: number;
  type: 'checking' | 'savings' | 'cash' | 'credit';
  created_at: string;
}

export interface MonthlyStats {
  month: string;
  income: number;
  expense: number;
  balance: number;
}

export interface WeeklyDayStats {
  day: string;
  income: number;
  expense: number;
}

export interface CategoryBreakdown {
  category_id: string;
  category_name: string;
  category_icon: string;
  category_color: string;
  total: number;
  percentage: number;
}

export interface Goal {
  id: string;
  user_id: string;
  title: string;
  target_amount: number;
  wallet_id: string | null;
  wallet?: { name: string; color: string; icon: string } | null;
  month: number;
  year: number;
  created_at: string;
  updated_at: string;
}

export interface DashboardData {
  monthlyStats: TransactionStats;
  weeklyStats: WeeklyDayStats[];
  annualStats: MonthlyStats[];
  categoryBreakdown: CategoryBreakdown[];
  recentTransactions: Transaction[];
  /** All transactions dated in the current month */
  monthTransactions: Transaction[];
  /** Rolling last 6 months, oldest first */
  last6Months: MonthlyStats[];
  fixedVsVariable: {
    fixed: number;
    variable: number;
    fixedPercentage: number;
    variablePercentage: number;
  };
}

// ── Agendamentos ──────────────────────────────────────────
export type PaymentMethod = 'cash' | 'credit_card' | 'debit_card' | 'pix' | 'transfer' | 'boleto' | 'other';
export type ReminderType = 'specific_time' | 'all_day' | 'range';
export type ScheduleStatus = 'pending' | 'confirmed' | 'cancelled' | 'overdue';

export interface ScheduledTransaction {
  id: string;
  user_id: string;
  type: 'income' | 'expense';
  amount: number;
  description: string | null;
  category_id: string | null;
  wallet_id: string | null;
  due_date: string;
  due_time: string | null;
  is_recurring?: boolean;
  reminder_type: ReminderType;
  reminder_time: string | null;
  reminder_start_date: string | null;
  reminder_end_date: string | null;
  payment_method: PaymentMethod;
  installment_total: number;
  installment_number: number;
  total_amount: number | null;
  status: ScheduleStatus;
  confirmed_at: string | null;
  notes: string | null;
  receipt_url: string | null;
  created_at: string;
  updated_at: string;
  category?: Category | null;
  wallet?: Wallet | null;
}

export interface SchedulePayment {
  id: string;
  schedule_id: string;
  user_id: string;
  month: number;
  year: number;
  amount_paid: number;
  total_due: number | null;
  wallet_id: string | null;
  wallet?: Wallet | null;
  is_full_payment: boolean;
  paid_at: string;
  created_at: string;
}

export interface PushSubscription {
  id: string;
  user_id: string;
  subscription: any;
  created_at: string;
}

export interface FixedExpensePayment {
  id: string;
  category_id: string;
  user_id: string;
  month: number;
  year: number;
  amount_paid: number;
  total_due: number | null;
  wallet_id: string | null;
  receipt_url: string | null;
  notes: string | null;
  is_full_payment: boolean;
  paid_at: string;
  category?: Category | null;
  wallet?: Wallet | null;
}

export type PlanType = 'free' | 'pro' | 'premium';

export interface AdminUser {
  id: string;
  email: string | null;
  full_name: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  email_confirmed_at: string | null;
  is_admin: boolean;
  is_blocked: boolean;
  blocked_at: string | null;
  plan_type: PlanType;
  plan_expires_at: string | null;
  admin_notes: string | null;
  transactions_count: number;
  transactions_this_month: number;
  wallets_count: number;
  last_transaction_at: string | null;
}
