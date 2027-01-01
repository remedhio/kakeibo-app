import type { RepeatRow } from '@/lib/api/types';
import type { EntryDraft } from '@/lib/entryForm';
import { formatCurrency } from '@/lib/format';
import { UNCATEGORIZED } from '@/lib/summary';

const monthOf = (iso: string) => iso.slice(0, 7);

/** '2027-04-01' → '2027年4月'。base と同じ年なら '4月' */
function monthText(iso: string, base?: string): string {
  const [year, month] = iso.split('-').map(Number);
  return base?.startsWith(`${year}-`) ? `${month}月` : `${year}年${month}月`;
}

const datesOf = (rows: RepeatRow[]) => rows.map((r) => r.happened_on).sort();

/** 今残っている記録の期間と件数。'2026年12月〜2027年11月の12件' */
export function repeatRange(rows: RepeatRow[]): string {
  const dates = datesOf(rows);
  if (!dates.length) return '';
  const [first, last] = [dates[0], dates[dates.length - 1]];
  const period = monthOf(first) === monthOf(last) ? monthText(first) : `${monthText(first)}〜${monthText(last)}`;
  return `${period}の${rows.length}件`;
}

export type RepeatScope = {
  /** この日付以降の件数。開いている記録を含む */
  count: number;
  /** '2027年4月' */
  month: string;
  /** '4月' */
  shortMonth: string;
  /** '11月まで' */
  until: string;
  /** 変わらない記録の説明。前の記録がなければ null */
  unchanged: string | null;
};

/** @param happenedOn 開いている記録の、変更前の日付 */
export function repeatScope(rows: RepeatRow[], happenedOn: string): RepeatScope {
  const dates = datesOf(rows);
  const targets = dates.filter((d) => d >= happenedOn);
  const before = dates.filter((d) => d < happenedOn).pop();
  return {
    count: targets.length,
    month: monthText(happenedOn),
    shortMonth: `${Number(happenedOn.slice(5, 7))}月`,
    until: `${monthText(targets[targets.length - 1] ?? happenedOn, happenedOn)}まで`,
    unchanged: !before
      ? null
      : monthOf(before) === monthOf(happenedOn)
        ? // 日付を直して、同じ月に2件あるとき
          `${Number(happenedOn.slice(5, 7))}月${Number(happenedOn.slice(8))}日より前の記録は変わりません。`
        : `${monthText(before, happenedOn)}までの記録は変わりません。`,
  };
}

/** 範囲を選ぶ画面に出す、直す内容。'家賃　¥92,000 → ¥95,000' */
export function repeatSummary(categories: { id: string; name: string }[], before: EntryDraft, after: EntryDraft): string {
  const name = categories.find((c) => c.id === after.categoryId)?.name ?? UNCATEGORIZED;
  const was = formatCurrency(Number(before.amount));
  const now = formatCurrency(Number(after.amount));
  return `${name}　${was === now ? was : `${was} → ${now}`}`;
}

/** 範囲を選んで更新・削除したあとのお知らせ */
export function repeatMessage(scope: RepeatScope, action: 'update' | 'delete', all: boolean, count: number): string {
  if (action === 'delete') return `${count}件を削除しました`;
  return all ? `${scope.shortMonth}以降の${count}件を更新しました` : `${scope.month}の1件を更新しました`;
}
