export interface User {
  id: string;
  email: string;
  name?: string;
  avatar_url?: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  category_id: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  date: string;
  created_at: string;
  recurrence?: 'none' | 'monthly' | 'weekly' | 'yearly';
  category?: Category;
  wallet_id?: string | null;
  wallet?: Wallet;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string;
  type: 'income' | 'expense';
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

export interface DashboardData {
  monthlyStats: TransactionStats;
  weeklyStats: WeeklyDayStats[];
  annualStats: MonthlyStats[];
  categoryBreakdown: CategoryBreakdown[];
  recentTransactions: Transaction[];
  fixedVsVariable: {
    fixed: number;
    variable: number;
    fixedPercentage: number;
    variablePercentage: number;
  };
}

export type UserPlan = 'free' | 'premium';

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
  plan: UserPlan;
  plan_expires_at: string | null;
  admin_notes: string | null;
  transactions_count: number;
  wallets_count: number;
  last_transaction_at: string | null;
}
