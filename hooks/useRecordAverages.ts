import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/keys';
import { fetchEntriesInPeriod } from '@/lib/api/recentEntries';
import { averagePeriod, averageRecords } from '@/lib/simulation/records';
import { useAuth } from '@/providers/AuthProvider';
import { useCategories } from './useCategories';

/** 今月を除く、直近12か月の記録の平均 */
export function useRecordAverages() {
  const userId = useAuth().session?.user?.id;
  const { start, end } = averagePeriod(new Date());
  const entries = useQuery({
    queryKey: queryKeys.recentEntries(userId, start),
    queryFn: () => fetchEntriesInPeriod(userId!, start, end),
    enabled: !!userId,
  });
  const categories = useCategories();
  const data = useMemo(
    () => (entries.data && categories.data ? averageRecords(entries.data, categories.data) : undefined),
    [entries.data, categories.data],
  );
  return {
    data,
    isError: !data && (entries.isError || categories.isError),
    retry: () => {
      if (entries.isError) entries.refetch();
      if (categories.isError) categories.refetch();
    },
  };
}
