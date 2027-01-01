import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/keys';
import { fetchEntriesInPeriod } from '@/lib/api/recentEntries';
import { addMonths, monthRange, parseMonthValue } from '@/lib/format';
import { useAuth } from '@/providers/AuthProvider';
import { useToday } from './useToday';

/** 3か月前の月から今月までの記録。予算の目安と、よく使う組み合わせに使う */
export function useRecentRecords() {
  const userId = useAuth().session?.user?.id;
  const month = parseMonthValue(useToday().slice(0, 7));
  const { start } = monthRange(addMonths(month, -3));
  const { end } = monthRange(month);
  return useQuery({
    queryKey: queryKeys.recentEntries(userId, start),
    queryFn: () => fetchEntriesInPeriod(userId!, start, end),
    enabled: !!userId,
  });
}
