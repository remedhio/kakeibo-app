import { Redirect, Tabs } from 'expo-router';
import { AppTabBar } from '@/components/AppTabBar';
import { useIsWide } from '@/hooks/useIsCompact';
import { useAuth } from '@/providers/AuthProvider';

export default function TabLayout() {
  const { loading, session } = useAuth();
  const wide = useIsWide();

  // ログインを確かめる前にサインインへ移すと、再読み込みのたびに開いていた画面を失う
  if (loading) return null;
  if (!session) {
    return <Redirect href="/sign-in" />;
  }

  return (
    <Tabs
      initialRouteName="add"
      backBehavior="history"
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{ headerShown: false, tabBarPosition: wide ? 'left' : 'bottom' }}>
      <Tabs.Screen name="index" options={{ title: 'ホーム' }} />
      <Tabs.Screen name="entries" options={{ title: '収支' }} />
      <Tabs.Screen name="categories" options={{ title: 'カテゴリ' }} />
      <Tabs.Screen name="add" options={{ title: '追加' }} />
      <Tabs.Screen name="trend" options={{ title: 'カテゴリの推移', href: null }} />
      <Tabs.Screen name="edit" options={{ title: '記録を編集', href: null }} />
      <Tabs.Screen name="help" options={{ title: '使い方', href: null }} />
    </Tabs>
  );
}

export const unstable_settings = {
  initialRouteName: 'add',
};
