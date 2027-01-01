import type { BudgetRow } from '@/lib/budget';
import { supabase } from '@/lib/supabaseClient';

/** 本人の予算。変えた月ごとに1行で、新しい順 */
export async function fetchBudgets(userId: string): Promise<BudgetRow[]> {
  const { data, error } = await supabase
    .from('monthly_budgets')
    .select('start_month, variable_amount, special_amount')
    .eq('user_id', userId)
    .order('start_month', { ascending: false });
  if (error) throw error;
  return data;
}

/** その月から使う予算を保存する。同じ月にもう一度保存したら置き換える */
export async function saveBudget(userId: string, budget: BudgetRow): Promise<void> {
  const { error } = await supabase
    .from('monthly_budgets')
    .upsert({ user_id: userId, ...budget }, { onConflict: 'user_id,start_month' });
  if (error) throw error;
}
