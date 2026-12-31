import { useState } from 'react';
import { useAuth } from '@/providers/AuthProvider';

export function useSignOut() {
  const { signOut } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const onSignOut = async () => {
    setError(null);
    try {
      await signOut();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return { error, onSignOut };
}
