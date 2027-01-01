import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchFinishedRepeats, finishRepeat, unfinishRepeat } from '@/lib/api/finishedRepeats';
import { queryKeys } from '@/lib/api/keys';
import { fetchRepeatEntriesFrom } from '@/lib/api/recentEntries';
import type { EntryRow } from '@/lib/api/types';
import { endingRepeats, repeatWatchStart } from '@/lib/repeatEnd';
import { useAuth } from '@/providers/AuthProvider';
import { useToday } from './useToday';

/** 今月か先月で終わる「毎月くり返す」の、最後の記録。読み込めなければ空 */
export function useEndingRepeats() {
  const userId = useAuth().session?.user?.id;
  const queryClient = useQueryClient();
  const today = useToday();
  const start = repeatWatchStart(today);
  const rows = useQuery({
    queryKey: queryKeys.repeats(userId, start),
    queryFn: () => fetchRepeatEntriesFrom(userId!, start),
    enabled: !!userId,
  });
  const finished = useQuery({
    queryKey: queryKeys.finishedRepeats(userId),
    queryFn: () => fetchFinishedRepeats(userId!),
    enabled: !!userId,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.finishedRepeats(userId) });
  const finish = useMutation({
    mutationFn: (last: EntryRow) => finishRepeat(userId!, { repeat_id: last.repeat_id!, last_on: last.happened_on }),
    onSettled: refresh,
  });
  const undo = useMutation({
    mutationFn: (last: EntryRow) => unfinishRepeat(userId!, last.repeat_id!),
    onSettled: refresh,
  });
  // 「終える」を選んだものが分からないときは、全部を知らせる
  const ready = rows.data && (finished.data || finished.isError);
  return { ending: ready ? endingRepeats(rows.data, finished.data ?? [], today) : [], finish, undo };
}
