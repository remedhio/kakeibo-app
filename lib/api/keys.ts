import type { QueryClient } from '@tanstack/react-query';

export const queryKeys = {
  categories: (userId?: string) => ['categories', userId] as const,
  categoryTotals: (userId?: string) => ['categoryTotals', userId] as const,
  /** その月の全記録。ホームと収支で共有する */
  entries: (userId?: string, start?: string) => ['entries', userId, start] as const,
  entry: (userId?: string, id?: string) => ['entry', userId, id] as const,
  categoryEntries: (userId?: string, categoryId?: string, start?: string) =>
    ['categoryEntries', userId, categoryId, start] as const,
};

/** 記録やカテゴリを変えたあとに呼ぶ。一覧・ホーム・累計・推移グラフを取り直す */
export function invalidateEntryData(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: ['entries'] });
  queryClient.invalidateQueries({ queryKey: ['categoryTotals'] });
  queryClient.invalidateQueries({ queryKey: ['categoryEntries'] });
}
