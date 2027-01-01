import type { EntryRow, EntryType } from '@/lib/api/types';
import { sortParentCategories } from '@/lib/format';

export const UNCATEGORIZED = '未分類';
/** 支出として記録するが、使ったお金とは分けて数える親カテゴリ */
export const INVESTMENT = '投資';

type Category = {
  id: string;
  name: string;
  type: EntryType;
  parent_id: string | null;
  order: number | null;
};

export type ChildTotal = { id: string | null; name: string; total: number; count: number; lastDate: string };
export type ParentTotal = {
  /** 親カテゴリのid。未分類は null */
  id: string | null;
  name: string;
  type: EntryType;
  total: number;
  children: ChildTotal[];
};

export function sumAmounts(entries: EntryRow[], type: EntryType): number {
  return entries.reduce((sum, e) => (e.type === type ? sum + e.amount : sum), 0);
}

/** 収入 − 支出 */
export function netAmount(entries: EntryRow[]): number {
  return sumAmounts(entries, 'income') - sumAmounts(entries, 'expense');
}

/** 記録のカテゴリと親カテゴリを引く。カテゴリが削除された記録は、どちらも undefined（未分類） */
export function categoryResolver<T extends Category>(categories: T[]) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  return (entry: EntryRow): { category?: T; parent?: T } => {
    if (!entry.category_id) return {};
    const joined = entry.categories;
    const category =
      byId.get(entry.category_id) ??
      // 重複していて一覧から外れたカテゴリは、同じ名前のものとして扱う
      categories.find((c) => joined && c.type === entry.type && c.name.trim() === joined.name.trim());
    if (!category) return {};
    return { category, parent: category.parent_id ? byId.get(category.parent_id) : category };
  };
}

/** 画面で分けて見せる3つの種類 */
export type MoneyKind = 'income' | 'spending' | 'investment';

export const groupKind = (group: { type: EntryType; name: string }): MoneyKind =>
  group.type === 'income' ? 'income' : group.name === INVESTMENT ? 'investment' : 'spending';

/** 記録が収入、支出、投資のどれか。未分類の支出は、支出にする */
export function moneyKind(entry: EntryRow, resolve: CategoryLookup): MoneyKind {
  return groupKind({ type: entry.type, name: resolve(entry).parent?.name ?? UNCATEGORIZED });
}

export type MoneyTotals = Record<MoneyKind, number> & {
  /** 収入 − 支出 − 投資 */
  rest: number;
};

export function moneyTotals(entries: EntryRow[], resolve: CategoryLookup): MoneyTotals {
  const totals = { income: 0, spending: 0, investment: 0 };
  entries.forEach((entry) => {
    totals[moneyKind(entry, resolve)] += entry.amount;
  });
  return { ...totals, rest: totals.income - totals.spending - totals.investment };
}

export type CategoryLookup = (entry: EntryRow) => { category?: Category; parent?: Category };

export const byOrder = <T extends { order?: number | null; name: string }>(a: T, b: T) =>
  (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, 'ja');

/** 親カテゴリごと、子カテゴリごとの合計。記録のあるものだけを決まった順に並べ、未分類は最後に置く */
export function groupByParent(entries: EntryRow[], categories: Category[], type: EntryType): ParentTotal[] {
  const resolve = categoryResolver(categories);
  const groups = new Map<string | null, { parent?: Category; children: Map<string | null, ChildTotal & { order: number | null }> }>();

  entries.forEach((entry) => {
    if (entry.type !== type) return;
    const { category, parent } = resolve(entry);
    const known = category && parent;
    const parentId = known ? parent.id : null;
    const childId = known ? category.id : null;
    const group = groups.get(parentId) ?? { parent: known ? parent : undefined, children: new Map() };
    groups.set(parentId, group);
    const child = group.children.get(childId) ?? {
      id: childId,
      name: known ? category.name : UNCATEGORIZED,
      order: known ? category.order : null,
      total: 0,
      count: 0,
      lastDate: '',
    };
    child.total += entry.amount;
    child.count += 1;
    if (entry.happened_on > child.lastDate) child.lastDate = entry.happened_on;
    group.children.set(childId, child);
  });

  const toTotal = (id: string | null, name: string): ParentTotal => {
    const children = [...groups.get(id)!.children.values()].sort(byOrder).map(({ order: _order, ...child }) => child);
    return { id, name, type, children, total: children.reduce((sum, c) => sum + c.total, 0) };
  };
  const parents = [...groups.values()].flatMap((g) => (g.parent ? [g.parent] : []));
  const result = sortParentCategories(parents, type).map((p) => toTotal(p.id, p.name));
  if (groups.has(null)) result.push(toTotal(null, UNCATEGORIZED));
  return result;
}
