import type { EntryRow } from '@/lib/api/types';
import { addMonths, monthRange } from '@/lib/format';
import { categoryResolver, groupByParent } from '@/lib/summary';

/** 平均をとる月の数 */
export const AVERAGE_MONTHS = 12;
/** 見直す支出として並べるカテゴリの数 */
const MAX_CATEGORIES = 8;

export type RecordAverages = {
  /** 記録のあった月の数。0なら、平均はすべて0 */
  months: number;
  /** 収入から支出（投資を含む）を引いた額。マイナスもある */
  saving: number;
  /** 親カテゴリ「投資」の支出 */
  investment: number;
  /** 投資を除く支出 */
  spending: number;
  /** 見直す候補になる支出。投資と未分類は除く */
  categories: { id: string; name: string; average: number }[];
};

/** 今月を除く、直近12か月の期間 */
export function averagePeriod(today: Date): { start: string; end: string } {
  return {
    start: monthRange(addMonths(today, -AVERAGE_MONTHS)).start,
    end: monthRange(addMonths(today, -1)).end,
  };
}

/** 1か月あたりの平均。記録のない月は、平均に入れない */
export function averageRecords(
  entries: EntryRow[],
  categories: Parameters<typeof categoryResolver>[0],
): RecordAverages {
  const months = new Set(entries.map((e) => e.happened_on.slice(0, 7))).size;
  const average = (total: number) => (months ? Math.round(total / months) : 0);
  const sum = (groups: { total: number }[]) => groups.reduce((total, g) => total + g.total, 0);

  const expenses = groupByParent(entries, categories, 'expense');
  // 収入の「貯金」は口座からの引き出しなので、収入に数えない
  const incomes = groupByParent(entries, categories, 'income').filter((g) => g.name !== '貯金');

  const candidates = expenses
    .filter((g) => g.name !== '投資')
    .flatMap((g) => g.children.map((c) => ({ ...c, variable: g.name === '変動費' })))
    .flatMap(({ id, name, total, variable }) => (id ? [{ id, name, variable, average: average(total) }] : []))
    .filter((c) => c.average >= 100)
    // 見直しやすい変動費を先にする
    .sort((a, b) => Number(b.variable) - Number(a.variable) || b.average - a.average);

  return {
    months,
    saving: average(sum(incomes) - sum(expenses)),
    investment: average(sum(expenses.filter((g) => g.name === '投資'))),
    spending: average(sum(expenses.filter((g) => g.name !== '投資'))),
    categories: candidates.slice(0, MAX_CATEGORIES).map(({ variable: _variable, ...c }) => c),
  };
}

/** 減らす額のつまみの、刻みと上限と、カテゴリを選んだときの最初の額 */
export function cutRange(average: number): { step: number; max: number; initial: number } {
  const step = average < 5000 ? 100 : 1000;
  const max = Math.floor(average / step) * step;
  return { step, max, initial: Math.min(max, average < 5000 ? 1000 : 5000) };
}
