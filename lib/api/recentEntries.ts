import { withNormalizedCategory } from '@/lib/api/normalize';
import type { EntryRow, RawEntryRow } from '@/lib/api/types';
import { supabase } from '@/lib/supabaseClient';

/**
 * 期間内の全部の記録。並び順は決めていない。
 * 1回の返事の件数には上限（Supabase の初期値は1000件）があるので、残りがなくなるまで続きを取る
 */
export async function fetchEntriesInPeriod(userId: string, start: string, end: string): Promise<EntryRow[]> {
  const rows: EntryRow[] = [];
  for (;;) {
    let query = supabase
      .from('entries')
      .select('id, type, amount, happened_on, note, category_id, repeat_id, categories(name, parent_id)', { count: 'exact' })
      .eq('user_id', userId)
      .is('household_id', null)
      .gte('happened_on', start)
      .lte('happened_on', end)
      .order('id');
    if (rows.length > 0) query = query.gt('id', rows[rows.length - 1].id);
    const { data, error, count } = await query;
    if (error) throw error;
    rows.push(...data.map((row) => withNormalizedCategory(row as unknown as RawEntryRow) as EntryRow));
    // count は、まだ取っていなかった記録の数
    if (data.length === 0 || data.length === count) return rows;
  }
}
