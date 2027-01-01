import { useQuery } from '@tanstack/react-query';
import { fetchBudgets } from '@/lib/api/budgets';
import { queryKeys } from '@/lib/api/keys';
import { useAuth } from '@/providers/AuthProvider';

export function useBudgets() {
  const userId = useAuth().session?.user?.id;
  return useQuery({
    queryKey: queryKeys.budgets(userId),
    queryFn: () => fetchBudgets(userId!),
    enabled: !!userId,
  });
}
