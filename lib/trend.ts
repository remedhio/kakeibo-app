import { addMonths, generateMonthlyDates, parseMonthValue, toMonthValue } from '@/lib/format';

export const TREND_MONTHS = 12;

/**
 * 推移グラフの最後の月。ふだんは今月まで出し、それで選んだ月が入らないときだけ、
 * 選んだ月を右端にする
 */
export function trendEndMonth(selected: Date, today: Date): Date {
  const thisMonth = addMonths(today, 0);
  const month = addMonths(selected, 0);
  const first = addMonths(thisMonth, 1 - TREND_MONTHS);
  return month >= first && month <= thisMonth ? thisMonth : month;
}

/** end までの12か月を 'YYYY-MM' の古い順に並べる */
export function trendMonths(end: string): string[] {
  const last = parseMonthValue(end);
  return generateMonthlyDates(addMonths(last, 1 - TREND_MONTHS), last).map((d) => d.slice(0, 7));
}

export function trendParams(categoryId: string, month: Date, today = new Date()) {
  return {
    category: categoryId,
    month: toMonthValue(month),
    end: toMonthValue(trendEndMonth(month, today)),
  };
}

/** 0から始まる目盛り。1・2・5 の切りのよい間隔で、多くても4段 */
export function axisTicks(max: number): number[] {
  if (max <= 0) return [0];
  let step = 1;
  for (let unit = 1; ; unit *= 10) {
    const found = [1, 2, 5].find((n) => max / (n * unit) <= 4);
    if (found) {
      step = found * unit;
      break;
    }
  }
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

export function formatAxis(amount: number): string {
  if (amount < 10000) return amount.toLocaleString('ja-JP');
  return `${(amount / 10000).toLocaleString('ja-JP')}万`;
}
