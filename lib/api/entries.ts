import { withNormalizedCategory } from '@/lib/api/normalize';
import type { CategoryAmountRow, EntryRow, EntryType, RawEntryRow, RepeatRow } from '@/lib/api/types';
import type { EntryFields } from '@/lib/entryForm';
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

type TotalRow = CategoryAmountRow & { id: string; type: EntryType };

/** 全部の記録。1回の返事の件数には上限（Supabase の初期値は1000件）があるので、残りがなくなるまで続きを取る */
async function fetchAllAmounts(userId: string): Promise<TotalRow[]> {
  const rows: TotalRow[] = [];
  for (;;) {
    let query = supabase
      .from('entries')
      .select('id, category_id, amount, type', { count: 'exact' })
      .eq('user_id', userId)
      .is('household_id', null)
      .order('id');
    if (rows.length > 0) query = query.gt('id', rows[rows.length - 1].id);
    const { data, error, count } = await query;
    if (error) throw error;
    rows.push(...(data as TotalRow[]));
    // count は、まだ取っていなかった記録の数
    if (data.length === 0 || data.length === count) return rows;
  }
}

/** カテゴリ管理に出す累計 */
export async function fetchCategoryAmountTotals(userId: string): Promise<CategoryTotals> {
  const rows = await fetchAllAmounts(userId);
  const uncategorized = { income: 0, expense: 0 };
  rows.forEach((row) => {
    if (!row.category_id) uncategorized[row.type] += row.amount;
  });
  return { byCategory: sumAmountsByCategory(rows), uncategorized };
}

/** 同じidの記録がすでにあるときの、PostgreSQL のコード */
const UNIQUE_VIOLATION = '23505';

/** @param entry 保存をやり直すときは同じidを渡す。前の保存が届いていれば、二重に登録しない */
export async function insertEntry(entry: { id: string } & Record<string, unknown>): Promise<void> {
  const { error } = await supabase.from('entries').insert(entry);
  if (error && error.code !== UNIQUE_VIOLATION) throw error;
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

/** 同じくり返しの記録（古い順） */
export async function fetchRepeatEntries(userId: string, repeatId: string): Promise<RepeatRow[]> {
  const { data, error } = await supabase
    .from('entries')
    .select('id, happened_on')
    .eq('user_id', userId)
    .is('household_id', null)
    .eq('repeat_id', repeatId)
    .order('happened_on');
  if (error) throw error;
  return data ?? [];
}

/**
 * 開いている記録と、同じくり返しのそれより後の記録を、1回の処理で直す
 * @param changes 変えた項目だけ。日付は、開いている1件だけに反映される
 * @returns 直した件数
 */
export async function updateRepeatEntries(entryId: string, changes: Partial<EntryFields>): Promise<number> {
  const { data, error } = await supabase.rpc('update_repeat_entries', {
    p_entry_id: entryId,
    p_changes: changes,
  });
  if (error) throw error;
  return data;
}

/**
 * 同じくり返しの記録を、まとめて削除する
 * @param from この日付以降だけを削除する。省略すると全部
 * @returns 削除した件数
 */
export async function deleteRepeatEntries(userId: string, repeatId: string, from?: string): Promise<number> {
  let query = supabase
    .from('entries')
    .delete()
    .eq('user_id', userId)
    .is('household_id', null)
    .eq('repeat_id', repeatId);
  if (from) query = query.gte('happened_on', from);
  const { data, error } = await query.select('id');
  if (error) throw error;
  return data.length;
}

/** PostgREST が、呼ばれた関数を見つけられないときのコード。関数は実行されていない */
const FUNCTION_NOT_FOUND = 'PGRST202';

/**
 * 「毎月くり返す」の記録を、全部の月まとめて登録する。全件が成功するか、1件も残らないかのどちらか
 * @param params.repeatId 保存をやり直すときは同じidを渡す。前の保存が届いていれば、二重に登録しない
 * @param params.after 登録済みのくり返しに続きを足すときの、今の最後の日付
 * @returns 登録した件数
 */
export async function createFixedExpenseEntries(params: {
  userId: string;
  type: EntryType;
  amount: number;
  categoryId: string | null;
  note: string;
  dates: string[];
  repeatId: string;
  after?: string;
}): Promise<number> {
  const { after } = params;
  const registered = (await fetchRepeatEntries(params.userId, params.repeatId)).filter((r) => !after || r.happened_on > after);
  if (registered.length > 0) return registered.length;

  const { data, error } = await supabase.rpc('create_fixed_expense_entries', {
    p_type: params.type,
    p_amount: params.amount,
    p_category_id: params.categoryId,
    p_note: params.note,
    p_happened_on_dates: params.dates,
    p_repeat_id: params.repeatId,
  });
  if (!error) return data;
  // ほかの失敗では、登録は済んでいて返事だけ届かなかったことがある。続けて登録すると二重になる
  if (error.code !== FUNCTION_NOT_FOUND) throw error;

  // 1回の追加なので、途中までの登録は残らない
  const { error: insertError } = await supabase.from('entries').insert(
    params.dates.map((happened_on) => ({
      type: params.type,
      amount: params.amount,
      happened_on,
      category_id: params.categoryId,
      note: params.note,
      user_id: params.userId,
      repeat_id: params.repeatId,
    }))
  );
  if (insertError) throw insertError;
  return params.dates.length;
}
