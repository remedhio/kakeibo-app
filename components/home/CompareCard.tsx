import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Icon, Tap, categoryLook } from '@/components/ui';
import { colors, layout, radius, spacing } from '@/constants/theme';
import { useIsWide } from '@/hooks/useIsCompact';
import { useMonthEntries } from '@/hooks/useMonthEntries';
import { useToday } from '@/hooks/useToday';
import type { EntryRow } from '@/lib/api/types';
import { compareWithPrevious } from '@/lib/compare';
import { addMonths, formatCurrency } from '@/lib/format';
import { trendParams } from '@/lib/trend';

const SHOWN = 3;

const diffText = (amount: number) =>
  amount === 0 ? '同じ' : `${formatCurrency(Math.abs(amount))} ${amount < 0 ? '少ない' : '多い'}`;

/** 変動費を前の月と比べる。比べられないときと、前の月を読み込めないときは出さない */
export function CompareCard({ month, entries }: { month: Date; entries: EntryRow[] }) {
  const wide = useIsWide();
  const today = useToday();
  const [open, setOpen] = useState(false);
  const previous = useMonthEntries(addMonths(month, -1));
  if (previous.isLoading || previous.isError) return null;
  const result = compareWithPrevious(entries, previous.entries, previous.categories, month, today);
  if (!result) return null;

  const { now, before, untilDay, categories } = result;
  const thisName = untilDay ? '今月' : `${month.getMonth() + 1}月`;
  const beforeName = untilDay ? '先月' : `${addMonths(month, -1).getMonth() + 1}月`;
  const max = Math.max(now, before);
  const bars = [
    { name: thisName, amount: now, color: categoryLook('変動費').color },
    { name: beforeName, amount: before, color: colors.chartMonth },
  ];
  const shown = open ? categories : categories.slice(0, SHOWN);

  return (
    <View style={styles.card}>
      <AppText color="body" heading={2}>
        {untilDay ? '変動費を、先月の同じ日までと比べると' : `${thisName}の変動費を、${beforeName}と比べると`}
      </AppText>
      <View style={wide && styles.columns}>
        <View style={wide && styles.column}>
          <AppText variant="subFigure" style={{ marginTop: 4 }}>
            {diffText(now - before)}
          </AppText>
          <View
            role="img"
            aria-label={`${thisName}${formatCurrency(now)}、${beforeName}${formatCurrency(before)}`}
            style={{ marginTop: spacing.xs }}>
            {bars.map(({ name, amount, color }) => (
              <View key={name} style={styles.bar}>
                <AppText variant="caption" color="body" style={{ width: 32 }}>
                  {name}
                </AppText>
                <View style={{ flex: 1 }}>
                  <View style={[styles.fill, { width: `${(amount / max) * 100}%`, backgroundColor: color }]} />
                </View>
                <AppText variant="label" style={styles.barAmount}>
                  {formatCurrency(amount)}
                </AppText>
              </View>
            ))}
          </View>
          <AppText variant="caption" color="body" style={{ marginTop: 6 }}>
            {untilDay ? `どちらも${untilDay}日まで` : 'どちらも1か月分'}。固定費と特別費を除く
          </AppText>
        </View>
        <View style={wide ? styles.column : { marginTop: spacing.xs }}>
          {shown.map(({ id, name, now: amount, before: past }, index) => {
            const diff = diffText(amount - past);
            const row = [styles.row, index > 0 && styles.divider];
            const content = (
              <>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AppText variant="body" numberOfLines={1}>
                    {name}
                  </AppText>
                  <AppText variant="caption" color="body" numberOfLines={1}>
                    {formatCurrency(amount)}（{beforeName} {formatCurrency(past)}）
                  </AppText>
                </View>
                <AppText strong>{diff}</AppText>
              </>
            );
            if (!id) {
              return (
                <View key="none" style={row}>
                  {content}
                </View>
              );
            }
            return (
              <Tap
                key={id}
                label={`${name} ${beforeName}と比べて${diff} の推移を見る`}
                onPress={() => router.navigate({ pathname: '/(tabs)/trend', params: trendParams(id, month) })}
                style={row}>
                {content}
                <Icon name="chevronRight" size={14} color={colors.muted} />
              </Tap>
            );
          })}
          {categories.length > SHOWN ? (
            <Tap expanded={open} onPress={() => setOpen(!open)} style={[styles.more, styles.divider]}>
              <AppText variant="label">{open ? '閉じる' : `ほか${categories.length - SHOWN}件を見る`}</AppText>
            </Tap>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    paddingTop: 14,
    paddingHorizontal: 20,
    paddingBottom: spacing.xs,
  },
  columns: { flexDirection: 'row', gap: 40 },
  column: { flex: 1, minWidth: 0 },
  bar: { minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: 10 },
  fill: { height: 12, borderRadius: 4 },
  barAmount: { minWidth: 64, textAlign: 'right', fontSize: 13 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  divider: { borderTopWidth: 1, borderTopColor: colors.rowLine },
  more: { minHeight: layout.touchTarget, justifyContent: 'center' },
});
