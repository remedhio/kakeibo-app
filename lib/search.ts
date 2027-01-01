import type { EntryRow } from '@/lib/api/types';
import { toISODate } from '@/lib/format';
import { UNCATEGORIZED, moneyKind, type CategoryLookup, type MoneyKind } from '@/lib/summary';

export type SearchPeriod = 'year' | 'thisYear' | 'all';
export type SearchRow = { entry: EntryRow; name: string; parentName?: string; kind: MoneyKind; text: string };
export type SearchTotals = Partial<Record<MoneyKind, number>>;
export type SearchMonth = { month: string; rows: SearchRow[]; totals: SearchTotals };
export type RecentNote = { note: string; parentName?: string };

/** 全角と半角、大文字と小文字の違いを無視する */
const normalize = (text: string) => text.normalize('NFKC').toLowerCase();
/** 空白で区切った言葉 */
export const searchWords = (query: string): string[] => normalize(query).split(/\s+/).filter(Boolean);

/** 探しやすい形にした記録。新しい順 */
export function searchRows(entries: EntryRow[], resolve: CategoryLookup): SearchRow[] {
  return entries
    .map((entry) => {
      const { category, parent } = resolve(entry);
      const name = category?.name ?? UNCATEGORIZED;
      return {
        entry,
        name,
        parentName: parent?.name,
        kind: moneyKind(entry, resolve),
        text: normalize([name, parent?.name, entry.note].filter(Boolean).join('\n')),
      };
    })
    .sort((a, b) => b.entry.happened_on.localeCompare(a.entry.happened_on) || a.entry.id.localeCompare(b.entry.id));
}

/** 全部の言葉が、カテゴリかメモに含まれるか、金額とちょうど同じ記録 */
export function matchRows(rows: SearchRow[], words: string[]): SearchRow[] {
  const tests = words.map((word) => ({
    word,
    amount: /^¥?\d[\d,]*円?$/.test(word) ? Number(word.replace(/\D/g, '')) : null,
  }));
  return rows.filter(({ text, entry }) => tests.every(({ word, amount }) => text.includes(word) || entry.amount === amount));
}

/** 期間と種類で絞る。「全部の期間」だけは、これからの記録も含む */
export function filterRows(rows: SearchRow[], period: SearchPeriod, kind: MoneyKind | 'all', today: string): SearchRow[] {
  const [year, month, day] = today.split('-').map(Number);
  const from = period === 'thisYear' ? `${year}-01-01` : toISODate(new Date(year - 1, month - 1, day + 1));
  return rows.filter(
    (r) =>
      (kind === 'all' || r.kind === kind) &&
      (period === 'all' || (r.entry.happened_on >= from && r.entry.happened_on <= today)),
  );
}

export function kindTotals(rows: SearchRow[]): SearchTotals {
  const totals: SearchTotals = {};
  rows.forEach(({ kind, entry }) => {
    totals[kind] = (totals[kind] ?? 0) + entry.amount;
  });
  return totals;
}

/**
 * 月ごとにまとめる。月の合計は、表示する件数にかかわらず全部の分
 * @param limit 表示する件数
 */
export function groupByMonth(rows: SearchRow[], limit: number): SearchMonth[] {
  const months = new Map<string, SearchRow[]>();
  rows.forEach((row) => {
    const month = row.entry.happened_on.slice(0, 7);
    const group = months.get(month);
    if (group) group.push(row);
    else months.set(month, [row]);
  });
  let left = limit;
  const result: SearchMonth[] = [];
  for (const [month, all] of months) {
    if (left <= 0) break;
    result.push({ month, rows: all.slice(0, left), totals: kindTotals(all) });
    left -= all.length;
  }
  return result;
}

/** 最近使ったメモを、新しい順に重複なく */
export function recentNotes(rows: SearchRow[], today: string, max = 8): RecentNote[] {
  const notes = new Map<string, RecentNote>();
  for (const { entry, parentName } of rows) {
    const note = entry.note?.trim();
    if (!note || entry.happened_on > today || notes.has(note)) continue;
    notes.set(note, { note, parentName });
    if (notes.size === max) break;
  }
  return [...notes.values()];
}
