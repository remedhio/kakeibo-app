import { StyleSheet, View } from 'react-native';
import { AppText, CategoryDot, Tap } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { formatCurrency, formatSigned } from '@/lib/format';
import type { ParentTotal } from '@/lib/summary';

type Props = { groups: ParentTotal[]; onOpenTrend: (categoryId: string) => void };

/** PC版で、表の横に出すカテゴリ別合計 */
export function CategoryTotals({ groups, onOpenTrend }: Props) {
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="section" heading={2}>
        カテゴリ別合計
      </AppText>
      {groups.map((group) => (
        <View key={`${group.type}${group.id}`} style={styles.group}>
          <View style={styles.parent}>
            <CategoryDot name={group.name} />
            <AppText strong heading={3} style={{ flex: 1 }}>
              {group.name}
            </AppText>
            <AppText strong>{formatSigned(group.type === 'income' ? group.total : -group.total)}</AppText>
          </View>
          {group.children.map(({ id, name, total }) => {
            const amount = formatCurrency(total);
            // 未分類には、開く推移がない
            if (!id) return null;
            return (
              <Tap key={id} label={`${name} ${amount} の推移を見る`} onPress={() => onOpenTrend(id)} style={styles.child}>
                <AppText color="body" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>
                  {name}
                </AppText>
                <AppText color="body">{amount}</AppText>
              </Tap>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing.xs },
  parent: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  child: { minHeight: 30, paddingLeft: spacing.base, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
