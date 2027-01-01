import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Group, GroupBody, Icon, Tap, categoryLook, rowDivider } from '@/components/ui';
import { colors, radius, spacing } from '@/constants/theme';
import { useIsWide } from '@/hooks/useIsCompact';
import type { EntryRow } from '@/lib/api/types';
import { formatCurrency, formatDay, formatDayAmount, formatSigned, toISODate } from '@/lib/format';
import { UNCATEGORIZED, categoryResolver, moneyKind, moneyTotals } from '@/lib/summary';

const HIGH_SPEND = 10000;
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

type Props = {
  month: Date;
  entries: EntryRow[];
  categories: Parameters<typeof categoryResolver>[0];
};

/** 月を変えたら選んだ日を戻すため、使う側で key に月を渡す */
export function Calendar({ month, entries, categories }: Props) {
  const wide = useIsWide();
  const resolve = categoryResolver(categories);
  const byDay = new Map<string, EntryRow[]>();
  entries.forEach((e) => byDay.set(e.happened_on, [...(byDay.get(e.happened_on) ?? []), e]));

  // はじめは、今日までで記録のある最後の日を開く。先の月なら、その月で最後の日
  const recorded = [...byDay.keys()].sort();
  const today = toISODate(new Date());
  const latest = recorded.filter((d) => d <= today).pop() ?? recorded[recorded.length - 1];
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked && byDay.has(picked) ? picked : latest;

  const year = month.getFullYear();
  const leading = new Date(year, month.getMonth(), 1).getDay();
  const dayCount = new Date(year, month.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array<null>(leading).fill(null),
    ...Array.from({ length: dayCount }, (_, i) => toISODate(new Date(year, month.getMonth(), i + 1))),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  const renderDay = (iso: string | null, index: number) => {
    if (!iso) return <View key={`blank${index}`} style={styles.blank} />;
    const rows = byDay.get(iso) ?? [];
    const { income, spending, investment } = moneyTotals(rows, resolve);
    const net = income - spending;
    // 投資だけの日は、使ったお金がないので金額の代わりに「投資」と出す
    const onlyInvestment = investment > 0 && !income && !spending;
    const on = iso === selected;
    const spoken = [
      income ? `収入${formatCurrency(income)}` : '',
      spending ? `支出${formatCurrency(spending)}` : '',
      investment ? `投資${formatCurrency(investment)}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    return (
      <Tap
        key={iso}
        label={`${formatDay(iso)} ${spoken || '記録なし'}`}
        selected={on}
        disabled={rows.length === 0}
        onPress={() => setPicked(iso)}
        style={[
          styles.cell,
          wide && { height: 60 },
          rows.length > 0 && { borderColor: colors.line },
          spending >= HIGH_SPEND && { backgroundColor: colors.highSpendDay },
          on && styles.cellSelected,
        ]}>
        <AppText variant="label" color={rows.length ? 'ink' : 'muted'} style={styles.day}>
          {Number(iso.slice(8))}
        </AppText>
        <AppText color={net > 0 ? 'income' : 'expense'} numberOfLines={1} style={[styles.amount, wide && { fontSize: 12 }]}>
          {onlyInvestment ? '投資' : rows.length ? formatDayAmount(net, !wide) : ''}
        </AppText>
      </Tap>
    );
  };

  return (
    <View style={wide ? styles.wide : { gap: spacing.sm }}>
      <View style={[{ gap: spacing.xs }, wide && styles.main]}>
        <View style={styles.header}>
          <AppText variant="section" heading={2}>
            カレンダー
          </AppText>
          <View style={styles.legend}>
            <View style={styles.legendMark} />
            <AppText variant="caption" color="body">
              支出1万円以上
            </AppText>
          </View>
        </View>
        <View style={{ gap: 4 }}>
          <View aria-hidden style={styles.week}>
            {WEEKDAYS.map((d) => (
              <AppText key={d} variant="caption" color="muted" style={styles.weekday}>
                {d}
              </AppText>
            ))}
          </View>
          {weeks.map((week, i) => (
            <View key={i} style={styles.week}>
              {week.map(renderDay)}
            </View>
          ))}
        </View>
      </View>
      {selected ? (
        <View aria-live="polite" style={wide && styles.side}>
          <DayDetail day={selected} rows={byDay.get(selected) ?? []} categories={categories} />
        </View>
      ) : null}
    </View>
  );
}

function DayDetail({ day, rows, categories }: { day: string; rows: EntryRow[]; categories: Props['categories'] }) {
  const resolve = categoryResolver(categories);
  const { income, spending } = moneyTotals(rows, resolve);
  return (
    <Group
      header={
        <>
          <AppText variant="label" strong heading={3}>
            {formatDay(day)}
          </AppText>
          <AppText variant="label" strong>
            {formatSigned(income - spending)}
          </AppText>
        </>
      }>
      <GroupBody>
        {rows.map((entry, index) => {
          const { category, parent } = resolve(entry);
          const name = category?.name ?? UNCATEGORIZED;
          const note = [moneyKind(entry, resolve) === 'investment' ? '支出に含みません' : '', entry.note]
            .filter(Boolean)
            .join(' ');
          const amount = formatSigned(entry.type === 'income' ? entry.amount : -entry.amount);
          return (
            <Tap
              key={entry.id}
              label={`${name} ${amount} を編集`}
              onPress={() => router.navigate({ pathname: '/(tabs)/edit', params: { id: entry.id } })}
              style={[styles.entry, rowDivider(index)]}>
              <Icon name={categoryLook(parent?.name).icon} size={18} color={colors.muted} />
              <AppText variant="body" numberOfLines={1} style={{ flexShrink: 1 }}>
                {name}
              </AppText>
              <AppText variant="caption" color="muted" numberOfLines={2} style={{ flex: 1, minWidth: 0 }}>
                {note}
              </AppText>
              <AppText variant="item" color={entry.type} style={{ flexShrink: 0 }}>
                {amount}
              </AppText>
              <Icon name="chevronRight" size={14} color={colors.muted} />
            </Tap>
          );
        })}
      </GroupBody>
    </Group>
  );
}

const styles = StyleSheet.create({
  wide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: spacing.lg,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  main: { flexGrow: 999, flexShrink: 1, flexBasis: 460, minWidth: 0 },
  side: { flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 12 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendMark: { width: 12, height: 12, borderRadius: 4, backgroundColor: colors.highSpendDay },
  week: { flexDirection: 'row', gap: 4 },
  weekday: { flex: 1, textAlign: 'center' },
  // 日付のマスと同じ幅になるよう、見えない枠を付ける
  blank: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: 'transparent' },
  cell: {
    flex: 1,
    minWidth: 0,
    height: 52,
    borderWidth: 1,
    borderColor: colors.emptyDayLine,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  cellSelected: { borderColor: colors.ink, boxShadow: `inset 0 0 0 1px ${colors.ink}` },
  day: { lineHeight: 18 },
  amount: { fontSize: 11, lineHeight: 14, letterSpacing: -0.3 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 44 },
});
