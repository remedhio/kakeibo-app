import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Icon, Tap, categoryLook } from '@/components/ui';
import type { IconName } from '@/components/ui/Icon';
import { colors, radius, spacing } from '@/constants/theme';
import { useIsWide } from '@/hooks/useIsCompact';
import { formatCurrency } from '@/lib/format';
import type { ParentTotal } from '@/lib/summary';

type Props = { income: number; expense: number; expenseGroups: ParentTotal[]; incomeGroups: ParentTotal[]; monthNumber: number };

export function Totals({ income, expense, expenseGroups, incomeGroups, monthNumber }: Props) {
  const wide = useIsWide();
  const monthTotal = `${monthNumber}月の合計`;
  const incomeTop = topTwo(incomeGroups.flatMap((g) => g.children));

  const balance = (
    <Card icon="wallet" iconColor={colors.income} label="差額" amount={income - expense} large wide={wide}>
      <AppText color="body">収入 − 支出（投資も支出に含みます）</AppText>
      <View style={wide ? styles.bottom : { marginTop: 14 }}>
        <Ratio income={income} expense={expense} />
      </View>
    </Card>
  );

  if (wide) {
    return (
      <>
        <View style={[styles.row, styles.rowWide]}>
          {balance}
          <Card icon="cart" iconColor={colors.expenseIcon} label="支出" amount={expense} large wide>
            <AppText color="body">{monthTotal}</AppText>
            <View style={styles.bottom}>
              <ShareBar groups={expenseGroups} total={expense} legend />
            </View>
          </Card>
          <Card icon="wallet" iconColor={colors.income} label="収入" amount={income} large wide>
            <AppText color="body">{monthTotal}</AppText>
            <View style={styles.bottom}>
              <Lines items={incomeTop} />
            </View>
          </Card>
        </View>
        <FutureLink />
      </>
    );
  }
  return (
    <>
      {balance}
      <FutureLink />
      <View style={styles.row}>
        <Card icon="cart" iconColor={colors.expenseIcon} label="支出" amount={expense}>
          <Lines items={topTwo(expenseGroups)} />
        </Card>
        <Card icon="wallet" iconColor={colors.income} label="収入" amount={income}>
          <Lines items={incomeTop} />
        </Card>
      </View>
    </>
  );
}

function FutureLink() {
  return (
    <Tap label="将来の見通し" onPress={() => router.navigate('/(tabs)/future')} style={styles.future}>
      <Icon name="trend" size={18} color={colors.body} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="body" style={{ fontWeight: '500' }}>
          将来の見通し
        </AppText>
        <AppText variant="caption" color="body">
          このまま続けたときの資産の目安
        </AppText>
      </View>
      <Icon name="chevronRight" size={14} color={colors.muted} />
    </Tap>
  );
}

const topTwo = <T extends { total: number }>(items: T[]) => [...items].sort((a, b) => b.total - a.total).slice(0, 2);

type CardProps = {
  icon: IconName;
  iconColor: string;
  label: string;
  amount: number;
  large?: boolean;
  wide?: boolean;
  children: ReactNode;
};

function Card({ icon, iconColor, label, amount, large, wide, children }: CardProps) {
  return (
    <View style={[styles.card, large && styles.cardLarge, (wide || !large) && styles.cardShare, wide && styles.cardWide]}>
      <View style={styles.label}>
        <Icon name={icon} size={15} color={iconColor} />
        <AppText color="body">{label}</AppText>
      </View>
      <AppText
        variant={large ? 'figure' : 'subFigure'}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ marginTop: large ? spacing.xs : 6, marginBottom: large ? 4 : 8 }}>
        {formatCurrency(amount)}
      </AppText>
      {children}
    </View>
  );
}

function Lines({ items }: { items: { id: string | null; name: string; total: number }[] }) {
  return items.map((item) => (
    <View key={String(item.id)} style={styles.line}>
      <AppText variant="caption" color="body" numberOfLines={1} style={{ flexShrink: 1 }}>
        {item.name}
      </AppText>
      <AppText variant="caption" color="body">
        {formatCurrency(item.total)}
      </AppText>
    </View>
  ));
}

function Ratio({ income, expense }: { income: number; expense: number }) {
  if (income <= 0) {
    return (
      <AppText variant="caption" color="body">
        この月の収入はまだありません
      </AppText>
    );
  }
  const percent = Math.round((expense / income) * 100);
  return (
    <>
      <AppText variant="caption" color="body" style={{ marginBottom: 6 }}>
        支出は収入の{percent}%
      </AppText>
      <View aria-hidden style={styles.track}>
        <View style={[styles.fill, { width: `${Math.min(100, percent)}%` }]} />
      </View>
    </>
  );
}

const percentOf = (amount: number, total: number) => Math.round((amount / total) * 100);

/** 支出に占める親カテゴリの割合 */
export function ShareBar({ groups, total, legend }: { groups: ParentTotal[]; total: number; legend?: boolean }) {
  if (total <= 0) return null;
  const summary = groups.map((g) => `${g.name}${percentOf(g.total, total)}パーセント`).join('、');
  return (
    <>
      <View role="img" aria-label={`支出の内訳。${summary}`} style={styles.share}>
        {groups.map((g) => {
          const { color, barText } = categoryLook(g.name);
          const percent = percentOf(g.total, total);
          return (
            <View key={String(g.id)} style={[styles.segment, { flexGrow: g.total, backgroundColor: color }]}>
              {/* 細くて文字が入らない分は、下の一覧の割合で読む */}
              {percent >= 12 ? (
                <AppText variant="caption" strong numberOfLines={1} style={{ color: barText }}>
                  {percent}%
                </AppText>
              ) : null}
            </View>
          );
        })}
      </View>
      {legend ? (
        <View style={styles.legend}>
          {groups.map((g) => (
            <View key={String(g.id)} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: categoryLook(g.name).color }]} />
              <AppText variant="caption" color="body">
                {g.name}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  // 狭いPC画面では、金額が切れないように折り返す
  rowWide: { flexWrap: 'wrap' },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, padding: 16 },
  cardLarge: { paddingHorizontal: 20, paddingBottom: 20 },
  cardShare: { flex: 1, minWidth: 0 },
  cardWide: { flexGrow: 1, flexShrink: 1, flexBasis: 260, minHeight: 182, paddingBottom: 16 },
  future: {
    minHeight: 56,
    paddingVertical: spacing.xs,
    paddingLeft: 20,
    paddingRight: 16,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  label: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bottom: { marginTop: 'auto', paddingTop: spacing.xs },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  track: { height: 15, borderRadius: 4, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: 15, backgroundColor: colors.body },
  share: { flexDirection: 'row', gap: 2, height: 28 },
  segment: { flexBasis: 0, minWidth: 0, paddingLeft: 7, borderRadius: 4, justifyContent: 'center', overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2, marginTop: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 2 },
});
