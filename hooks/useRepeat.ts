import { useQuery } from '@tanstack/react-query';
import { fetchRepeatEntries } from '@/lib/api/entries';
import { queryKeys } from '@/lib/api/keys';
import type { EntryRow } from '@/lib/api/types';
import { repeatRange, repeatScope } from '@/lib/repeat';
import { useAuth } from '@/providers/AuthProvider';

/** 開いている記録と同じくり返しの記録。くり返しでない記録では、何も取りに行かない */
export function useRepeat(entry: EntryRow | null | undefined) {
  const userId = useAuth().session?.user?.id;
  const repeatId = entry?.repeat_id;
  const query = useQuery({
    queryKey: queryKeys.repeatEntries(userId, repeatId),
    queryFn: () => fetchRepeatEntries(userId!, repeatId!),
    enabled: !!userId && !!repeatId,
  });
  const rows = repeatId ? query.data : undefined;
  return {
    /** 件数が分かるまでは、更新も削除もさせない */
    ready: !repeatId || !!rows,
    isError: query.isError,
    refetch: query.refetch,
    range: rows ? repeatRange(rows) : null,
    scope: entry && rows ? repeatScope(rows, entry.happened_on) : null,
  };
}
