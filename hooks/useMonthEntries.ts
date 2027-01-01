import { useQuery } from '@tanstack/react-query';
import { fetchEntriesForMonth } from '@/lib/api/entries';
import { queryKeys } from '@/lib/api/keys';
import { monthRange } from '@/lib/format';
import { useAuth } from '@/providers/AuthProvider';
import { useCategories } from './useCategories';

/** その月の記録とカテゴリ。どちらかが取れなければ、まとめてエラーにする */
export function useMonthEntries(month: Date) {
  const userId = useAuth().session?.user?.id;
  const { start, end } = monthRange(month);
  const entries = useQuery({
    queryKey: queryKeys.entries(userId, start),
    queryFn: () => fetchEntriesForMonth(userId!, start, end),
    enabled: !!userId,
  });
  const categories = useCategories();
  return {
    entries: entries.data ?? [],
    categories: categories.data ?? [],
    isLoading: entries.isLoading || categories.isLoading,
    /** 保存のあとなどに、取り直している間 */
    isFetching: entries.isFetching || categories.isFetching,
    isError: entries.isError || categories.isError,
    retry: () => {
      if (entries.isError) entries.refetch();
      if (categories.isError) categories.refetch();
    },
  };
}
