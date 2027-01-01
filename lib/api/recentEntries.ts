import { withNormalizedCategory } from '@/lib/api/normalize';
import type { EntryRow, RawEntryRow } from '@/lib/api/types';
import { supabase } from '@/lib/supabaseClient';

/** 期間内の全部の記録 */
export function fetchEntriesInPeriod(userId: string, start: string, end: string): Promise<EntryRow[]> {
  return fetchAllEntries(userId, { start, end });
}

/** 「毎月くり返す」で作った、start 以降の記録。これからの月の分も含む */
export function fetchRepeatEntriesFrom(userId: string, start: string): Promise<EntryRow[]> {
  return fetchAllEntries(userId, { start, repeatOnly: true });
}

type Range = { start?: string; end?: string; repeatOnly?: boolean };

/**
 * 条件に合う全部の記録。条件がなければ、本人の全部の記録。並び順は決めていない。
 * 1回の返事の件数には上限（Supabase の初期値は1000件）があるので、残りがなくなるまで続きを取る
 */
export async function fetchAllEntries(userId: string, { start, end, repeatOnly }: Range = {}): Promise<EntryRow[]> {
  const rows: EntryRow[] = [];
  for (;;) {
    let query = supabase
      .from('entries')
      .select('id, type, amount, happened_on, note, category_id, repeat_id, categories(name, parent_id)', { count: 'exact' })
      .eq('user_id', userId)
      .is('household_id', null)
      .order('id');
    if (start) query = query.gte('happened_on', start);
    if (end) query = query.lte('happened_on', end);
    if (repeatOnly) query = query.not('repeat_id', 'is', null);
    if (rows.length > 0) query = query.gt('id', rows[rows.length - 1].id);
    const { data, error, count } = await query;
    if (error) throw error;
    rows.push(...data.map((row) => withNormalizedCategory(row as unknown as RawEntryRow) as EntryRow));
    // count は、まだ取っていなかった記録の数
    if (data.length === 0 || data.length === count) return rows;
  }
}
