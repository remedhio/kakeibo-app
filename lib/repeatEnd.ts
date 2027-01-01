import type { EntryRow } from '@/lib/api/types';
import { addMonths, parseMonthValue, toMonthValue } from '@/lib/format';

/** 「終える」を選んだくり返し。last_on は、そのときの最後の記録の日付 */
export type FinishedRepeat = { repeat_id: string; last_on: string };

/** 続きを一度に登録できる長さ */
export const MAX_EXTEND_MONTHS = 60;

/** 終わりを調べるために取る記録の、最初の月 */
export const repeatWatchStart = (today: string): string =>
  `${toMonthValue(addMonths(parseMonthValue(today.slice(0, 7)), -2))}-01`;

/**
 * 今月か先月で終わる「毎月くり返す」の、最後の記録。終わりの早い順
 * @param rows repeatWatchStart の月よりあとの、くり返しの記録すべて。これからの月の分も含む
 */
export function endingRepeats(rows: EntryRow[], finished: FinishedRepeat[], today: string): EntryRow[] {
  const thisMonth = today.slice(0, 7);
  const lastMonth = toMonthValue(addMonths(parseMonthValue(thisMonth), -1));

  const repeats = new Map<string, { last: EntryRow; count: number }>();
  rows.forEach((row) => {
    if (!row.repeat_id) return;
    const repeat = repeats.get(row.repeat_id) ?? { last: row, count: 0 };
    repeat.count += 1;
    if (row.happened_on > repeat.last.happened_on) repeat.last = row;
    repeats.set(row.repeat_id, repeat);
  });
  const all = [...repeats.values()];
  const sameItem = (a: EntryRow, b: EntryRow) =>
    a.type === b.type && a.category_id === b.category_id && (a.note ?? '').trim() === (b.note ?? '').trim();

  return all
    .filter(({ last, count }) => {
      const month = last.happened_on.slice(0, 7);
      if (month !== thisMonth && month !== lastMonth) return false;
      // 1か月分だけの登録は、終わりを知らせるまでもない
      if (count < 2) return false;
      if (finished.some((f) => f.repeat_id === last.repeat_id && f.last_on >= last.happened_on)) return false;
      // 追加画面から、続きを新しく登録し直している
      return !all.some((r) => r.last.happened_on > last.happened_on && sameItem(r.last, last));
    })
    .map(({ last }) => last)
    .sort((a, b) => a.happened_on.localeCompare(b.happened_on) || b.amount - a.amount);
}
