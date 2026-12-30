import { supabase } from '@/lib/supabase';
import type { Wallet } from '@/types';

/** The SQL function is missing (migration 011 not run yet). Any other error is real. */
function isMissingFunction(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    /Could not find the function/i.test(error.message ?? '')
  );
}

/**
 * Adds `delta` to a wallet balance (negative to subtract).
 * Uses the atomic SQL function when available, so two quick entries can't
 * overwrite each other. Always throws on failure — never swallows errors.
 */
export async function adjustWalletBalance(walletId: string, delta: number): Promise<void> {
  if (!walletId || !delta) return;

  const { error } = await supabase.rpc('adjust_wallet_balance', {
    p_wallet_id: walletId,
    p_delta: delta,
  });
  if (!error) return;
  if (!isMissingFunction(error)) throw error;

  // Fallback (migration 011 not run yet): fetch + update
  const { data: wallet, error: fetchError } = await supabase
    .from('wallets')
    .select('balance')
    .eq('id', walletId)
    .single();
  if (fetchError) throw fetchError;
  if (!wallet) throw new Error('Conta/cartão não encontrado');

  const { error: updateError } = await supabase
    .from('wallets')
    .update({ balance: Number(wallet.balance || 0) + delta })
    .eq('id', walletId);
  if (updateError) throw updateError;
}

/**
 * Pays a credit card bill: takes `amount` from `fromWalletId` and gives it
 * back to the card (restoring its limit). Not an income/expense: the purchases
 * were already counted when they were made on the card.
 */
export async function payCreditCardBill(cardWalletId: string, fromWalletId: string, amount: number) {
  if (!(amount > 0)) throw new Error('Informe um valor maior que zero');

  const { error } = await supabase.rpc('pay_credit_card_bill', {
    p_card_wallet_id: cardWalletId,
    p_from_wallet_id: fromWalletId,
    p_amount: amount,
  });
  if (!error) return;
  if (!isMissingFunction(error)) throw error;

  // Fallback (migration 011 not run yet): two separate adjustments, no history
  await adjustWalletBalance(fromWalletId, -amount);
  try {
    await adjustWalletBalance(cardWalletId, amount);
  } catch (err) {
    // put the money back so it doesn't vanish
    await adjustWalletBalance(fromWalletId, amount).catch(() => {});
    throw err;
  }
}

export const isCreditCard = (w: Pick<Wallet, 'type'>) => w.type === 'credit_card';

export interface CreditCardInfo {
  /** Amount owed on the card (current bill), never negative */
  bill: number;
  /** Credit in the user's favor (paid more than owed) */
  credit: number;
  limit: number;
  /** limit − bill (+ credit) */
  available: number;
  /** 0–100, share of the limit in use */
  usedPercent: number;
}

/** Credit card balance = −(bill). E.g. spent R$ 100 → balance −100. */
export function creditCardInfo(w: Pick<Wallet, 'balance' | 'credit_limit'>): CreditCardInfo {
  const balance = Number(w.balance || 0);
  const limit = Number(w.credit_limit || 0);
  const bill = balance < 0 ? -balance : 0;
  const credit = balance > 0 ? balance : 0;
  const available = limit + balance;
  const usedPercent = limit > 0 ? Math.min(100, Math.max(0, (bill / limit) * 100)) : 0;
  return { bill, credit, limit, available, usedPercent };
}

/** Totals for the dashboard: money in accounts vs. credit cards. */
export function walletTotals(wallets: Wallet[]) {
  const active = wallets.filter((w) => w.is_active !== false);
  const accounts = active.filter((w) => !isCreditCard(w));
  const cards = active.filter(isCreditCard);
  const cardInfos = cards.map(creditCardInfo);
  return {
    accountsBalance: accounts.reduce((sum, w) => sum + Number(w.balance || 0), 0),
    cardsCount: cards.length,
    cardsBill: cardInfos.reduce((sum, c) => sum + c.bill, 0),
    cardsLimit: cardInfos.reduce((sum, c) => sum + c.limit, 0),
    // only cards with a limit set count toward the available limit
    cardsAvailable: cardInfos.filter((c) => c.limit > 0).reduce((sum, c) => sum + c.available, 0),
  };
}
