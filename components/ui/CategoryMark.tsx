import { StyleSheet, View } from 'react-native';
import { categoryBarTextColors, categoryColors, colors } from '@/constants/theme';
import { UNCATEGORIZED } from '@/lib/summary';
import { Icon, type IconName } from './Icon';

const ICONS: Record<string, IconName> = {
  固定費: 'building',
  変動費: 'cart',
  特別費: 'gift',
  投資: 'trend',
  給料: 'wallet',
  貯金: 'bank',
};

/** 親カテゴリの色とアイコン。決まった親カテゴリ以外は、未分類と同じ灰色にする */
export function categoryLook(parentName = UNCATEGORIZED) {
  return {
    color: categoryColors[parentName] ?? categoryColors[UNCATEGORIZED],
    barText: categoryBarTextColors[parentName] ?? categoryBarTextColors[UNCATEGORIZED],
    icon: ICONS[parentName] ?? 'help',
  };
}

export function CategoryTile({ name }: { name?: string }) {
  const { color, icon } = categoryLook(name);
  return (
    <View style={[styles.tile, { backgroundColor: color }]}>
      <Icon name={icon} size={14} color={colors.onInk} />
    </View>
  );
}

/** 行の先頭に付ける、親カテゴリの色の小さな四角 */
export function CategoryDot({ name }: { name?: string }) {
  return <View style={[styles.dot, { backgroundColor: categoryLook(name).color }]} />;
}

const styles = StyleSheet.create({
  dot: { width: 8, height: 8, borderRadius: 2, flexShrink: 0 },
  tile: { width: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
});
