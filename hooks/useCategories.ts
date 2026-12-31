import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/keys';
import { loadUserCategories } from '@/lib/categories';
import { useAuth } from '@/providers/AuthProvider';

export function useCategories() {
  const userId = useAuth().session?.user?.id;
  return useQuery({
    queryKey: queryKeys.categories(userId),
    queryFn: () => loadUserCategories(userId!),
    enabled: !!userId,
  });
}
