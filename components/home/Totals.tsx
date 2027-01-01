import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Icon, Tap, categoryLook } from '@/components/ui';
import { colors, radius, spacing } from '@/constants/theme';
import { useIsWide } from '@/hooks/useIsCompact';
import { formatCurrency, formatSigned } from '@/lib/format';
import type { MoneyTotals, ParentTotal } from '@/lib/summary';

/** 月の収入、支出、投資と、残ったお金 */
export function MoneyCard({ totals, month }: { totals: MoneyTotals; month: Date }) {
  const wide = useIsWide();
  const rows = [
    { name: '収入', note: '', amount: formatSigned(totals.income), color: 'income' },
    { name: '支出', note: '投資は含みません', amount: formatSigned(-totals.spending), color: 'ink' },
    { name: '投資', note: '積み立てた分', amount: formatSigned(-totals.investment), color: 'ink' },
  ] as const;
  return (
    <View style={[styles.money, wide && styles.moneyWide]}>
      <AppText color="body" heading={2} style={{ marginBottom: 4 }}>
        {month.getMonth() + 1}月のお金
      </AppText>
      {rows.map(({ name, note, amount, color }, index) => (
        <View key={name} style={[styles.moneyRow, index > 0 && styles.moneyDivider]}>
          <AppText variant="body">{name}</AppText>
          <AppText variant="caption" color="body" style={styles.moneyNote}>
            {note}
          </AppText>
          <AppText variant="item" color={color} style={{ fontSize: 16 }}>
            {amount}
          </AppText>
        </View>
      ))}
      <View style={[styles.moneyRow, styles.moneyTotal]}>
        <AppText variant="item" style={styles.moneyNote}>
          残ったお金
        </AppText>
        <AppText variant="item" style={{ fontSize: 20, lineHeight: 28 }}>
          {formatCurrency(totals.rest)}
        </AppText>
      </View>
    </View>
  );
}

export function FutureLink() {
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

const percentOf = (amount: number, total: number) => Math.round((amount / total) * 100);

/** 支出に占める親カテゴリの割合 */
export function ShareBar({ groups, total }: { groups: ParentTotal[]; total: number }) {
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
    </>
  );
}

const styles = StyleSheet.create({
  money: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    paddingTop: 14,
    paddingHorizontal: 20,
    paddingBottom: spacing.xs,
  },
  moneyWide: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 300 },
  moneyRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  moneyDivider: { borderTopWidth: 1, borderTopColor: colors.rowLine },
  moneyTotal: { borderTopWidth: 1, borderTopColor: colors.inputLine },
  moneyNote: { flex: 1, minWidth: 0 },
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
  share: { flexDirection: 'row', gap: 2, height: 28 },
  segment: { flexBasis: 0, minWidth: 0, paddingLeft: 7, borderRadius: 4, justifyContent: 'center', overflow: 'hidden' },
});
