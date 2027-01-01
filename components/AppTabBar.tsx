import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { AppText, Icon, Notice, Tap } from '@/components/ui';
import type { IconName } from '@/components/ui/Icon';
import { gradientStyle, primaryButtonStyle } from '@/components/ui/primaryButtonStyle';
import { colors, layout, radius, spacing } from '@/constants/theme';
import { useIsWide } from '@/hooks/useIsCompact';
import { useIsTyping } from '@/hooks/useKeyboard';
import { useSignOut } from '@/hooks/useSignOut';

type Item = { route: string; label: string; icon: IconName };

const ITEMS: Item[] = [
  { route: 'index', label: 'ホーム', icon: 'home' },
  { route: 'entries', label: '収支', icon: 'list' },
  { route: 'categories', label: 'カテゴリ', icon: 'grid' },
];
const ADD: Item = { route: 'add', label: '追加', icon: 'plus' };
const HELP: Item = { route: 'help', label: '使い方', icon: 'help' };

/** ほかの画面から開く画面では、開いた元を選択中にする */
const OWNER: Record<string, string> = {
  trend: 'entries',
  edit: 'entries',
  search: 'entries',
  budget: 'index',
  extend: 'index',
  future: 'index',
  invest: 'index',
  life: 'index',
};

/** スマホでは下のタブ、PC版では左のメニュー */
export function AppTabBar({ state, navigation }: BottomTabBarProps) {
  const wide = useIsWide();
  const typing = useIsTyping();
  const current = state.routes[state.index].name;
  const active = OWNER[current] ?? current;

  const open = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    if (!route) return;
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (name !== current && !event.defaultPrevented) navigation.navigate(name);
  };

  if (wide) return <SideMenu active={active} open={open} />;
  // 編集画面では「更新」、入力中は「保存」を、画面のいちばん下に置く
  if (current === 'edit' || typing) return null;
  return <BottomBar active={active} open={open} />;
}

type BarProps = { active: string; open: (route: string) => void };

function BottomBar({ active, open }: BarProps) {
  const insets = useSafeAreaInsets();
  // 追加画面では、主ボタンを「保存」に譲る
  const onAdd = active === ADD.route;
  return (
    <View
      role="navigation"
      aria-label="メイン"
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, Platform.OS === 'web' ? 20 : 8) }]}>
      {ITEMS.map((item) => {
        const focused = item.route === active;
        return (
          <Tap
            key={item.route}
            label={item.label}
            aria-current={focused ? 'page' : undefined}
            onPress={() => open(item.route)}
            style={[styles.item, focused && styles.itemFocused]}>
            <Icon name={item.icon} color={focused ? colors.ink : colors.muted} />
            <AppText color={focused ? 'ink' : 'body'} style={styles.itemLabel}>
              {item.label}
            </AppText>
          </Tap>
        );
      })}
      <Tap
        label={ADD.label}
        aria-current={onAdd ? 'page' : undefined}
        onPress={() => open(ADD.route)}
        style={[styles.item, styles.add, onAdd ? styles.itemFocused : primaryButtonStyle]}>
        <Icon
          name={ADD.icon}
          size={18}
          color={onAdd ? colors.ink : colors.primaryButtonText}
          strokeWidth={onAdd ? 1.5 : 1.8}
        />
        <AppText variant="body" color={onAdd ? 'ink' : 'primaryButtonText'} style={{ fontWeight: '500' }}>
          {ADD.label}
        </AppText>
      </Tap>
    </View>
  );
}

function SideMenu({ active, open }: BarProps) {
  const { error, onSignOut } = useSignOut();
  const row = (item: Item, onPress: () => void) => {
    const focused = item.route === active;
    return (
      <Tap
        key={item.route}
        label={item.label}
        aria-current={focused ? 'page' : undefined}
        onPress={onPress}
        style={[styles.menuItem, focused && { backgroundColor: colors.menuActive }]}>
        <Icon name={item.icon} size={18} color={focused ? colors.ink : colors.muted} />
        <AppText variant="body" style={{ fontWeight: '500' }}>
          {item.label}
        </AppText>
      </Tap>
    );
  };
  return (
    <View role="navigation" aria-label="メイン" style={styles.menu}>
      <View style={styles.brand}>
        <View style={styles.brandMark}>
          <Icon name="wallet" size={14} color={colors.onInk} />
        </View>
        <AppText variant="item" style={{ fontSize: 16 }}>
          家計簿
        </AppText>
      </View>
      {ITEMS.map((item) => row(item, () => open(item.route)))}
      <View style={{ flex: 1 }} />
      <Notice message={error} />
      {row(HELP, () => open(HELP.route))}
      {row({ route: 'sign-out', label: 'ログアウト', icon: 'logout' }, onSignOut)}
    </View>
  );
}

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
  itemFocused: { backgroundColor: colors.tabActive },
  itemLabel: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  add: { flex: 1.35, flexDirection: 'row', gap: 6 },
  menu: {
    ...gradientStyle(colors.menuLeft, colors.menuRight, 90),
    width: layout.menuWidth,
    padding: 20,
    paddingTop: spacing.base,
    gap: 2,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    height: 28,
    marginBottom: 20,
    paddingHorizontal: spacing.xs,
  },
  brandMark: {
    ...gradientStyle(colors.brandMarkTop, colors.brandMarkBottom),
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    height: layout.smallControl,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.segment,
  },
});
