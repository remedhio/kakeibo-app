import React from 'react';
import { Link, Redirect, Tabs } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Icon, type IconName } from '@/components/ui/Icon';
import { primaryButtonStyle } from '@/components/ui/primaryButtonStyle';
import { colors, fonts, layout, radius, typography } from '@/constants/theme';
import { useClientOnlyValue } from '@/components/useClientOnlyValue';
import { useAuth } from '@/providers/AuthProvider';

const TAB_META: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'ホーム', icon: 'home' },
  entries: { label: '収支', icon: 'list' },
  categories: { label: 'カテゴリ', icon: 'grid' },
  add: { label: '追加', icon: 'plus' },
};

function AppTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'web' ? 20 : 8);

  return (
    <View style={[styles.bar, { paddingBottom: bottomPad }]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const meta = TAB_META[route.name];
        if (!meta) return null;
        const isAdd = route.name === 'add';
        // 追加画面では、主ボタンを「保存」に譲る
        const isPrimary = isAdd && !focused;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
            accessibilityLabel={meta.label}
            onPress={onPress}
            style={[
              styles.item,
              isAdd && styles.addItem,
              focused && styles.itemFocused,
              isPrimary && primaryButtonStyle,
            ]}>
            <Icon
              name={meta.icon}
              size={isAdd ? 18 : 20}
              color={isPrimary ? colors.primaryButtonText : focused ? colors.ink : colors.muted}
              strokeWidth={isPrimary ? 1.8 : 1.5}
            />
            <Text
              style={[
                styles.label,
                isAdd && styles.addLabel,
                focused && { color: colors.ink },
                isPrimary && { color: colors.primaryButtonText },
              ]}>
              {meta.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabLayout() {
  const { session } = useAuth();
  const headerShown = useClientOnlyValue(false, true);

  if (!session) {
    return <Redirect href="/sign-in" />;
  }

  return (
    <Tabs
      initialRouteName="add"
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{
        headerShown,
        headerTintColor: colors.ink,
        headerStyle: { backgroundColor: colors.canvas },
        headerShadowVisible: false,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'ホーム',
          headerTitle: 'ダッシュボード',
          headerRight: () => (
            <Link href="/modal" asChild>
              <Pressable accessibilityRole="button" accessibilityLabel="使い方" style={styles.headerButton}>
                <Icon name="help" />
              </Pressable>
            </Link>
          ),
        }}
      />
      <Tabs.Screen name="entries" options={{ title: '収支' }} />
      <Tabs.Screen name="categories" options={{ title: 'カテゴリ' }} />
      <Tabs.Screen name="add" options={{ title: '追加' }} />
    </Tabs>
  );
}

export const unstable_settings = {
  initialRouteName: 'add',
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: colors.canvas,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 8,
    paddingHorizontal: 12,
  },
  item: {
    flex: 1,
    height: 48,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  addItem: { flex: 1.35, flexDirection: 'row', gap: 6 },
  itemFocused: { backgroundColor: colors.tabActive },
  label: {
    fontFamily: fonts.sans,
    fontSize: typography.caption.fontSize,
    lineHeight: 16,
    fontWeight: '500',
    color: colors.body,
  },
  addLabel: { fontSize: typography.buttonLarge.fontSize, lineHeight: 22 },
  headerButton: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    marginRight: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
