import { withNormalizedCategory } from '@/lib/api/normalize';
import type { CategoryAmountRow, EntryRow, EntryType, RawEntryRow } from '@/lib/api/types';
import { supabase } from '@/lib/supabaseClient';

export function sumAmountsByCategory(rows: CategoryAmountRow[]): Map<string, number> {
  const map = new Map<string, number>();
  rows.forEach((row) => {
    if (!row.category_id) return;
    map.set(row.category_id, (map.get(row.category_id) || 0) + row.amount);
  });
  return map;
}

export async function fetchEntriesForMonth(
  userId: string,
  start: string,
  end: string
): Promise<EntryRow[]> {
  const { data, error } = await supabase
    .from('entries')
    .select('*, categories(name, parent_id)')
    .eq('user_id', userId)
    .is('household_id', null)
    .gte('happened_on', start)
    .lte('happened_on', end)
    .order('happened_on', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => withNormalizedCategory(row as RawEntryRow) as EntryRow);
}

export async function fetchEntry(userId: string, id: string): Promise<EntryRow | null> {
  const { data, error } = await supabase
    .from('entries')
    .select('*, categories(name, parent_id)')
    .eq('user_id', userId)
    .is('household_id', null)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? (withNormalizedCategory(data as RawEntryRow) as EntryRow) : null;
}

/** 1つのカテゴリの、期間内の記録（新しい順） */
export async function fetchCategoryEntries(
  userId: string,
  categoryId: string,
  start: string,
  end: string
): Promise<EntryRow[]> {
  const { data, error } = await supabase
    .from('entries')
    .select('id, type, amount, happened_on, note, category_id')
    .eq('user_id', userId)
    .is('household_id', null)
    .eq('category_id', categoryId)
    .gte('happened_on', start)
    .lte('happened_on', end)
    .order('happened_on', { ascending: false });
  if (error) throw error;
  return (data ?? []) as EntryRow[];
}

export type CategoryTotals = {
  byCategory: Map<string, number>;
  /** カテゴリが削除された記録の合計 */
  uncategorized: Record<EntryType, number>;
};

/** カテゴリ管理に出す累計 */
export async function fetchCategoryAmountTotals(userId: string): Promise<CategoryTotals> {
  const { data, error } = await supabase
    .from('entries')
    .select('category_id, amount, type')
    .eq('user_id', userId)
    .is('household_id', null);
  if (error) throw error;
  const rows = (data ?? []) as (CategoryAmountRow & { type: EntryType })[];
  const uncategorized = { income: 0, expense: 0 };
  rows.forEach((row) => {
    if (!row.category_id) uncategorized[row.type] += row.amount;
  });
  return { byCategory: sumAmountsByCategory(rows), uncategorized };
}

/** @returns 保存した記録のid */
export async function insertEntry(entry: Record<string, unknown>): Promise<string> {
  const { data, error } = await supabase.from('entries').insert(entry).select('id').single();
  if (error) throw error;
  return data.id;
}

export async function updateEntry(
  userId: string,
  id: string,
  patch: Record<string, unknown>
): Promise<void> {
  const { error } = await supabase
    .from('entries')
    .update(patch)
    .eq('id', id)
    .eq('user_id', userId)
    .is('household_id', null);
  if (error) throw error;
}

export async function deleteEntry(userId: string, id: string): Promise<void> {
  const { error } = await supabase
    .from('entries')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .is('household_id', null);
  if (error) throw error;
}

export async function createFixedExpenseEntries(params: {
  userId: string;
  type: EntryType;
  amount: number;
  categoryId: string;
  note: string;
  dates: string[];
}): Promise<number> {
  const { data, error } = await supabase.rpc('create_fixed_expense_entries', {
    p_type: params.type,
    p_amount: params.amount,
    p_category_id: params.categoryId,
    p_note: params.note,
    p_happened_on_dates: params.dates,
  });
  if (!error && typeof data === 'number') return data;

  for (const happened_on of params.dates) {
    const { error: insertError } = await supabase.from('entries').insert({
      type: params.type,
      amount: params.amount,
      happened_on,
      category_id: params.categoryId,
      note: params.note,
      user_id: params.userId,
    });
    if (insertError) throw insertError;
  }
  return params.dates.length;
}
