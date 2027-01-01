import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Button, CategoryDot, Icon, Tap } from '@/components/ui';
import { colors, layout, radius, spacing } from '@/constants/theme';
import { useBudgets } from '@/hooks/useBudgets';
import { useIsWide } from '@/hooks/useIsCompact';
import { useToday } from '@/hooks/useToday';
import { budgetFor, budgetStatus, type BudgetStatus } from '@/lib/budget';
import { formatCurrency, toMonthValue } from '@/lib/format';
import type { ParentTotal } from '@/lib/summary';

const openBudget = () => router.navigate('/(tabs)/budget');

/** 予算の残り。読み込めなくても、ホームのほかの部分は見られるようにする */
export function BudgetCard({ month, expenseGroups }: { month: Date; expenseGroups: ParentTotal[] }) {
  const today = useToday();
  const { data, isError, refetch } = useBudgets();
  const isThisMonth = toMonthValue(month) === today.slice(0, 7);

  if (!data) {
    return (
      <Card title="予算">
        {isError ? (
          <>
            <AppText color="body">予算を読み込めませんでした。</AppText>
            <Button title="もう一度読み込む" variant="secondary" onPress={() => refetch()} style={{ marginTop: 14 }} />
          </>
        ) : (
          <AppText color="body">読み込んでいます…</AppText>
        )}
      </Card>
    );
  }

  const budget = budgetFor(data, month);
  if (!budget) {
    if (!isThisMonth) return null;
    return (
      <Card title="予算">
        <AppText variant="title" heading={3}>
          今月あといくら使える？
        </AppText>
        <AppText color="body" style={{ marginTop: 4, marginBottom: 14 }}>
          変動費と特別費の予算を決めると、残りと1日あたりの目安をここに出します。
        </AppText>
        <Button title="予算を決める" variant="secondary" onPress={openBudget} />
      </Card>
    );
  }

  const status = budgetStatus(budget, expenseGroups, month, today);
  const { timing, total, spent, left, items, elapsed } = status;
  const over = left < 0;
  return (
    <Card title={titleOf(status, month.getMonth() + 1)} action={isThisMonth}>
      <AppText variant="figure" color={over ? 'danger' : 'ink'} numberOfLines={1} adjustsFontSizeToFit>
        {formatCurrency(Math.abs(left))}
        {over ? ' 超過' : timing === 'past' ? ' 残り' : ''}
      </AppText>
      <AppText variant="body" style={styles.lead}>
        {leadOf(status)}
      </AppText>
      <View
        role="img"
        aria-label={`予算${formatCurrency(total)}のうち${formatCurrency(spent)}を使用`}
        style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${Math.min(100, (spent / total) * 100)}%` },
            over && { backgroundColor: colors.danger },
          ]}
        />
        {timing === 'current' ? <View style={[styles.marker, { left: `${elapsed * 100}%` }]} /> : null}
      </View>
      <AppText variant="caption" color="body" style={{ marginTop: spacing.xs }}>
        {paceOf(status)}
      </AppText>
      <View style={styles.items}>
        {items.map((item) => (
          <View key={item.name} style={styles.item}>
            <CategoryDot name={item.name} />
            <AppText>{item.name}</AppText>
            <AppText variant="caption" color="body" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>
              {formatCurrency(item.spent)} / {formatCurrency(item.budget)}
            </AppText>
            <AppText strong color={item.left < 0 ? 'danger' : 'ink'}>
              {item.left < 0 ? `${formatCurrency(-item.left)} 超過` : `あと${formatCurrency(item.left)}`}
            </AppText>
          </View>
        ))}
      </View>
    </Card>
  );
}

function titleOf({ timing, left }: BudgetStatus, month: number): string {
  if (timing === 'past') return left < 0 ? `${month}月は予算を超えました` : `${month}月は予算に収まりました`;
  const name = timing === 'current' ? '今月' : `${month}月`;
  return left < 0 ? '予算を超えています' : timing === 'current' ? '今月あと使えるお金' : `${name}に使えるお金`;
}

function leadOf({ timing, total, spent, left, daysLeft, perDay }: BudgetStatus): string {
  if (timing !== 'current') return `予算${formatCurrency(total)}のうち、${formatCurrency(spent)}を使${timing === 'past' ? 'いました' : 'う予定です'}`;
  if (left < 0) return `月末まであと${daysLeft}日です`;
  return `1日あたり約${perDay.toLocaleString('ja-JP')}円（今日を入れてあと${daysLeft}日）`;
}

function paceOf({ timing, total, spent, left, ahead }: BudgetStatus): string {
  if (timing !== 'current') return '固定費と投資は入れていません';
  const used = `${formatCurrency(total)}のうち${formatCurrency(spent)}を使用。縦の線は今日の目安`;
  if (left < 0) return `${used}です`;
  const gap = Math.round(Math.abs(ahead) / 1000) * 1000;
  if (gap === 0) return `${used}で、ほぼ目安どおりです`;
  return `${used}で、約${gap.toLocaleString('ja-JP')}円${ahead > 0 ? '少ない' : '多い'}ペースです`;
}

function Card({ title, action, children }: { title: string; action?: boolean; children: ReactNode }) {
  const wide = useIsWide();
  return (
    <View style={[styles.card, wide && styles.cardWide]}>
      <View style={styles.header}>
        <Icon name="wallet" size={15} color={colors.income} />
        <AppText color="body" heading={2} style={{ flex: 1, minWidth: 0 }}>
          {title}
        </AppText>
        {action ? (
          <Tap label="予算を変える" onPress={openBudget} style={styles.action}>
            <AppText variant="label">予算を変える</AppText>
            <Icon name="chevronRight" size={14} />
          </Tap>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    paddingTop: spacing.xs,
    paddingHorizontal: 20,
    paddingBottom: 18,
  },
  // 狭いPC画面では、金額が切れないように折り返す
  cardWide: { flexGrow: 1.3, flexShrink: 1, flexBasis: 0, minWidth: 340 },
  header: { minHeight: layout.touchTarget, flexDirection: 'row', alignItems: 'center', gap: 6 },
  action: { minHeight: layout.touchTarget, flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  lead: { marginTop: 4, fontWeight: '500' },
  track: { marginTop: 14, height: 15, borderRadius: 4, backgroundColor: colors.line },
  fill: { height: 15, borderRadius: 4, backgroundColor: colors.body },
  marker: {
    position: 'absolute',
    top: -4,
    marginLeft: -1,
    width: 2,
    height: 23,
    backgroundColor: colors.ink,
    boxShadow: `0 0 0 1px ${colors.canvas}`,
  },
  items: { marginTop: 12, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.line },
  item: { minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
