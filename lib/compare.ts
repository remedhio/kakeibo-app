import type { EntryRow } from '@/lib/api/types';
import { toMonthValue } from '@/lib/format';
import { groupByParent, type categoryResolver } from '@/lib/summary';

/** 比べる親カテゴリ。固定費は引き落とし日、特別費は出来事の有無で、差が大きく出てしまうので入れない */
const COMPARED = '変動費';

type Amounts = { now: number; before: number };
export type CategoryDiff = Amounts & { id: string | null; name: string };
export type MonthComparison = Amounts & {
  /** 今月は、両方ともこの日まで。過去の月は null で、1か月分どうしを比べる */
  untilDay: number | null;
  /** 差の大きい順 */
  categories: CategoryDiff[];
};

/**
 * その月の変動費を、前の月と比べる
 * @returns これからの月や、前の月の記録がなくて比べられないときは null
 */
export function compareWithPrevious(
  entries: EntryRow[],
  previous: EntryRow[],
  categories: Parameters<typeof categoryResolver>[0],
  month: Date,
  today: string,
): MonthComparison | null {
  const key = toMonthValue(month);
  const thisMonth = today.slice(0, 7);
  const totalsOf = (rows: EntryRow[]) => groupByParent(rows, categories, 'expense').find((g) => g.name === COMPARED);
  if (key > thisMonth || !totalsOf(previous)) return null;

  const untilDay = key === thisMonth ? Number(today.slice(8)) : null;
  const upTo = (rows: EntryRow[]) =>
    untilDay === null ? rows : rows.filter((e) => Number(e.happened_on.slice(8)) <= untilDay);
  const now = totalsOf(upTo(entries));
  const before = totalsOf(upTo(previous));

  const diffs = new Map<string | null, CategoryDiff>();
  const add = (group: typeof now, side: keyof Amounts) =>
    group?.children.forEach(({ id, name, total }) => {
      const diff = diffs.get(id) ?? { id, name, now: 0, before: 0 };
      diff[side] = total;
      diffs.set(id, diff);
    });
  add(now, 'now');
  add(before, 'before');
  if (diffs.size === 0) return null;

  const gap = (d: Amounts) => Math.abs(d.now - d.before);
  return {
    untilDay,
    now: now?.total ?? 0,
    before: before?.total ?? 0,
    categories: [...diffs.values()].sort((a, b) => gap(b) - gap(a) || b.now - a.now),
  };
}
