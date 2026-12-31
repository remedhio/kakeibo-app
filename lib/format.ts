export function formatCurrency(amount: number): string {
  const yen = Math.round(amount);
  return `${yen < 0 ? '-' : ''}¥${Math.abs(yen).toLocaleString('ja-JP')}`;
}

/** 収入は +、支出は - を付ける */
export function formatSigned(amount: number): string {
  return `${Math.round(amount) > 0 ? '+' : ''}${formatCurrency(amount)}`;
}

/** カレンダーの1日分。狭い画面では、10万円以上を「13.0万」にする */
export function formatDayAmount(net: number, compact: boolean): string {
  const amount = Math.abs(Math.round(net));
  const text =
    compact && amount >= 100000 ? `${(amount / 10000).toFixed(1)}万` : amount.toLocaleString('ja-JP');
  return `${net > 0 ? '+' : ''}${text}`;
}

/** '2026-12-29' → '火' */
export function formatWeekday(iso: string): string {
  return '日月火水木金土'[new Date(`${iso}T00:00:00`).getDay()];
}

/** '2026-12-29' → '12月29日' */
export function formatMonthDay(iso: string): string {
  const [, month, day] = iso.split('-').map(Number);
  return `${month}月${day}日`;
}

/** '2026-12-29' → '12月29日（火）' */
export function formatDay(iso: string): string {
  return `${formatMonthDay(iso)}（${formatWeekday(iso)}）`;
}

export function addMonths(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + delta, 1);
}

export function formatMonth(date: Date): string {
  return `${date.getFullYear()}年${date.getMonth() + 1}月`;
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toMonthValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function parseMonthValue(value: string): Date {
  const [y, m] = value.split('-').map(Number);
  return new Date(y, (m || 1) - 1, 1);
}

export function monthRange(date: Date): { start: string; end: string } {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const end = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;
  return { start, end };
}

export function generateMonthlyDates(start: Date, end: Date): string[] {
  const dates: string[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const endMonth = new Date(end.getFullYear(), end.getMonth(), 1);
  while (cursor <= endMonth) {
    dates.push(toISODate(cursor));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return dates;
}

export const EXPENSE_PARENT_ORDER = ['固定費', '変動費', '特別費', '投資'] as const;
export const INCOME_PARENT_ORDER = ['給料', '貯金'] as const;

export function sortParentCategories<T extends { name: string; order?: number | null }>(
  parents: T[],
  type: 'income' | 'expense'
): T[] {
  const order = type === 'expense' ? EXPENSE_PARENT_ORDER : INCOME_PARENT_ORDER;
  return [...parents].sort((a, b) => {
    const indexA = (order as readonly string[]).indexOf(a.name);
    const indexB = (order as readonly string[]).indexOf(b.name);
    if (indexA === -1 && indexB === -1) return (a.order ?? 0) - (b.order ?? 0);
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;
    return indexA - indexB;
  });
}
