import type { QueryClient } from '@tanstack/react-query';

export const queryKeys = {
  categories: (userId?: string) => ['categories', userId] as const,
  categoryTotals: (userId?: string) => ['categoryTotals', userId] as const,
  entries: (userId?: string, filterType?: string, start?: string) =>
    ['entries', userId, filterType, start] as const,
  dashboardEntries: (userId?: string, year?: number, month?: number) =>
    ['entries', 'dashboard', userId, year, month] as const,
  categoryMonthlyData: (userId?: string, categoryId?: string | null) =>
    ['categoryMonthlyData', userId, categoryId] as const,
};

/** 記録やカテゴリを変えたあとに呼ぶ。一覧・ホーム・累計・推移グラフを取り直す */
export function invalidateEntryData(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: ['entries'] });
  queryClient.invalidateQueries({ queryKey: ['categoryTotals'] });
  queryClient.invalidateQueries({ queryKey: ['categoryMonthlyData'] });
}
