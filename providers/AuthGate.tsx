import { useEffect, useRef } from 'react';
import { usePathname, useRouter, useSegments } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { LoadingState } from '@/components/ui';
import { colors } from '@/constants/theme';
import { isFreshVisit } from '@/lib/navigation';
import { useAuth } from '@/providers/AuthProvider';

export function AuthGate() {
  const { loading, session, passwordRecovery } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const pathname = usePathname();
  const opened = useRef(false);

  useEffect(() => {
    if (loading) return;
    const opening = !opened.current;
    opened.current = true;

    const root = segments[0];
    const onSignIn = root === 'sign-in';
    const onReset = root === 'reset-password';

    if (passwordRecovery) {
      if (!onReset) router.replace('/reset-password');
      return;
    }

    if (!session) {
      if (!onSignIn && !onReset) router.replace('/sign-in');
      return;
    }

    // 開いたときの最初の画面は「追加」。ホームの URL も / なので、再読み込みとは分けて扱う
    if (onSignIn || (opening && pathname === '/' && isFreshVisit())) {
      router.replace('/(tabs)/add');
    }
  }, [loading, session, passwordRecovery, segments, pathname, router]);

  if (!loading) return null;

  return (
    <View style={styles.boot} pointerEvents="auto">
      <LoadingState message="認証を確認中..." />
    </View>
  );
}

const styles = StyleSheet.create({
  boot: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.canvas,
    justifyContent: 'center',
    zIndex: 100,
  },
});
