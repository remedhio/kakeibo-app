import type { ParentTotal } from '@/lib/summary';
import { addMonths, toISODate } from '@/lib/format';

/** ある月から使う予算。null は、予算に入れない */
export type BudgetRow = {
  /** 使い始める月の1日 */
  start_month: string;
  variable_amount: number | null;
  special_amount: number | null;
};

export type BudgetKey = 'variable_amount' | 'special_amount';

/** 予算を決められる親カテゴリ。固定費は毎月ほぼ決まった額で、投資は支出と分けて数えるので入れない */
export const BUDGET_ITEMS: { key: BudgetKey; name: string }[] = [
  { key: 'variable_amount', name: '変動費' },
  { key: 'special_amount', name: '特別費' },
];

const firstDay = (month: Date) => toISODate(addMonths(month, 0));

/** その月に使う予算。予算を決める前の月と、両方とも空欄にした後の月は null */
export function budgetFor(rows: BudgetRow[], month: Date): BudgetRow | null {
  const start = firstDay(month);
  const row = rows
    .filter((r) => r.start_month <= start)
    .reduce<BudgetRow | null>((found, r) => (found && found.start_month > r.start_month ? found : r), null);
  return row && BUDGET_ITEMS.some(({ key }) => row[key] !== null) ? row : null;
}

export type BudgetStatus = {
  timing: 'past' | 'current' | 'future';
  total: number;
  spent: number;
  /** マイナスなら、その分だけ超えている */
  left: number;
  items: { name: string; budget: number; spent: number; left: number }[];
  /** 今日を入れた、月末までの日数。今月だけ */
  daysLeft: number;
  /** 残りを日数で割った、1日の目安。今月だけで、超えたあとは0 */
  perDay: number;
  /** 今日までに使ってよい割合（0〜1）。今月だけ */
  elapsed: number;
  /** 日割りの目安より、使った額がどれだけ少ないか。多ければマイナス。今月だけ */
  ahead: number;
};

/** @param today YYYY-MM-DD */
export function budgetStatus(
  budget: BudgetRow,
  expenseGroups: ParentTotal[],
  month: Date,
  today: string,
): BudgetStatus {
  const items = BUDGET_ITEMS.flatMap(({ key, name }) => {
    const amount = budget[key];
    if (amount === null) return [];
    const spent = expenseGroups.reduce((sum, g) => (g.name === name ? sum + g.total : sum), 0);
    return [{ name, budget: amount, spent, left: amount - spent }];
  });
  const total = items.reduce((sum, i) => sum + i.budget, 0);
  const spent = items.reduce((sum, i) => sum + i.spent, 0);
  const left = total - spent;

  const start = firstDay(month);
  const thisMonth = `${today.slice(0, 7)}-01`;
  if (start !== thisMonth) {
    const timing = start < thisMonth ? 'past' : 'future';
    return { timing, total, spent, left, items, daysLeft: 0, perDay: 0, elapsed: 0, ahead: 0 };
  }
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const day = Number(today.slice(8));
  const daysLeft = days - day + 1;
  const daily = Math.max(0, left) / daysLeft;
  // 切りのよい額にする。多めに言わないように切り捨てる
  const unit = daily >= 1000 ? 100 : 10;
  return {
    timing: 'current',
    total,
    spent,
    left,
    items,
    daysLeft,
    perDay: Math.floor(daily / unit) * unit,
    elapsed: day / days,
    ahead: Math.round((total * day) / days) - spent,
  };
}

/** 1か月あたりの平均。記録のない月は入れない */
export function monthlyAverage(groups: ParentTotal[], name: string, months: number): number {
  const total = groups.reduce((sum, g) => (g.name === name ? sum + g.total : sum), 0);
  return months ? Math.round(total / months) : 0;
}
