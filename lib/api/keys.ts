import type { QueryClient } from '@tanstack/react-query';

export const queryKeys = {
  categories: (userId?: string) => ['categories', userId] as const,
  categoryTotals: (userId?: string) => ['categoryTotals', userId] as const,
  /** その月の全記録。ホームと収支で共有する */
  entries: (userId?: string, start?: string) => ['entries', userId, start] as const,
  /** start の月から今月ごろまでの全記録。平均や、よく使う組み合わせに使う */
  recentEntries: (userId?: string, start?: string) => ['entries', userId, 'recent', start] as const,
  /** 全部の期間の記録。探す画面に使う */
  allEntries: (userId?: string) => ['entries', userId, 'all'] as const,
  /** start の月からあとの、くり返しの記録 */
  repeats: (userId?: string, start?: string) => ['entries', userId, 'repeats', start] as const,
  finishedRepeats: (userId?: string) => ['finishedRepeats', userId] as const,
  budgets: (userId?: string) => ['budgets', userId] as const,
  entry: (userId?: string, id?: string) => ['entry', userId, id] as const,
  categoryEntries: (userId?: string, categoryId?: string, start?: string) =>
    ['categoryEntries', userId, categoryId, start] as const,
  repeatEntries: (userId?: string, repeatId?: string | null) => ['repeatEntries', userId, repeatId] as const,
};

/**
 * 記録やカテゴリを変えたあとに呼ぶ。一覧・ホーム・累計・推移グラフを取り直す
 * @returns 開いている画面の一覧を取り直すまで待てる Promise
 */
export function invalidateEntryData(queryClient: QueryClient): Promise<void> {
  queryClient.invalidateQueries({ queryKey: ['categoryTotals'] });
  queryClient.invalidateQueries({ queryKey: ['categoryEntries'] });
  queryClient.invalidateQueries({ queryKey: ['repeatEntries'] });
  return queryClient.invalidateQueries({ queryKey: ['entries'] });
}
