import type { EntryRow } from '@/lib/api/types';
import { categoryResolver } from '@/lib/summary';

export type QuickPick = { categoryId: string; name: string; parentName: string; note: string };

/** これより少ない組み合わせは、よく使うとは言えないので出さない */
const MIN_COUNT = 2;
const MAX_PICKS = 6;

/**
 * 最近の支出から、よく使うカテゴリとメモの組み合わせを多い順に選ぶ。
 * 同じメモをくり返していない記録は、カテゴリだけで数える
 */
export function quickPicks(
  entries: EntryRow[],
  categories: Parameters<typeof categoryResolver>[0],
  today: string,
): QuickPick[] {
  const resolve = categoryResolver(categories);
  const rows = entries.flatMap((entry) => {
    // 「毎月くり返す」の記録は、もう登録してあるので数えない
    if (entry.type !== 'expense' || entry.repeat_id || entry.happened_on > today) return [];
    const { category, parent } = resolve(entry);
    if (!category || !parent || category.id === parent.id) return [];
    return [{ categoryId: category.id, name: category.name, parentName: parent.name, note: entry.note?.trim() ?? '', day: entry.happened_on }];
  });
  const keyOf = (categoryId: string, note: string) => JSON.stringify([categoryId, note]);

  const noteCounts = new Map<string, number>();
  rows.forEach((r) => noteCounts.set(keyOf(r.categoryId, r.note), (noteCounts.get(keyOf(r.categoryId, r.note)) ?? 0) + 1));

  const picks = new Map<string, QuickPick & { count: number; last: string }>();
  rows.forEach(({ day, ...row }) => {
    const note = noteCounts.get(keyOf(row.categoryId, row.note))! >= MIN_COUNT ? row.note : '';
    const key = keyOf(row.categoryId, note);
    const pick = picks.get(key) ?? { ...row, note, count: 0, last: '' };
    pick.count += 1;
    if (day > pick.last) pick.last = day;
    picks.set(key, pick);
  });

  return [...picks.values()]
    .filter((p) => p.count >= MIN_COUNT)
    .sort((a, b) => b.count - a.count || b.last.localeCompare(a.last) || a.name.localeCompare(b.name, 'ja'))
    .slice(0, MAX_PICKS)
    .map(({ count: _count, last: _last, ...pick }) => pick);
}
