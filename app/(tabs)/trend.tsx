import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import {
  AppText,
  BackButton,
  EmptyState,
  ErrorState,
  Group,
  GroupBody,
  Icon,
  LoadingState,
  Notice,
  Screen,
  Tap,
  categoryLook,
  rowDivider,
} from '@/components/ui';
import { MonthlyBars } from '@/components/MonthlyBars';
import { colors, layout, radius, spacing } from '@/constants/theme';
import { useCategories } from '@/hooks/useCategories';
import { useFlash } from '@/hooks/useFlash';
import { fetchCategoryEntries } from '@/lib/api/entries';
import { queryKeys } from '@/lib/api/keys';
import { formatCurrency, formatDay, formatMonth, formatSigned, monthRange, parseMonthValue } from '@/lib/format';
import { trendMonths } from '@/lib/trend';
import { useAuth } from '@/providers/AuthProvider';

type Params = { category?: string; month?: string; end?: string };

export default function TrendScreen() {
  const { category: categoryId, month, end } = useLocalSearchParams<Params>();
  const navigation = useNavigation<{ setParams: (params: Params) => void }>();
  const [tableOpen, setTableOpen] = useState(false);
  const flash = useFlash();

  const userId = useAuth().session?.user?.id;
  const categories = useCategories();
  const category = categories.data?.find((c) => c.id === categoryId);
  const parent = categories.data?.find((c) => c.id === category?.parent_id);

  const months = end ? trendMonths(end) : [];
  const start = months.length ? `${months[0]}-01` : '';
  const query = useQuery({
    queryKey: [...queryKeys.categoryEntries(userId, categoryId, start), end],
    queryFn: () => fetchCategoryEntries(userId!, categoryId!, start, monthRange(parseMonthValue(end!)).end),
    enabled: !!userId && !!categoryId && !!end,
  });

  if (!category || !month || !query.data) {
    const failed = query.isError || categories.isError;
    return (
      <Screen title={category?.name ?? 'カテゴリの推移'} titleNote={parent?.name} left={<BackButton />}>
        {failed ? (
          <ErrorState
            onRetry={() => {
              if (query.isError) query.refetch();
              if (categories.isError) categories.refetch();
            }}
          />
        ) : categories.data && !category ? (
          <EmptyState title="このカテゴリは見つかりません" actionLabel="収支を見る" actionHref="/(tabs)/entries" />
        ) : (
          <LoadingState />
        )}
      </Screen>
    );
  }

  const inMonth = (m: string) => query.data.filter((e) => e.happened_on.startsWith(m));
  const totals = months.map((m) => ({ month: m, amount: inMonth(m).reduce((sum, e) => sum + e.amount, 0) }));
  const records = inMonth(month);
  const monthLabel = formatMonth(parseMonthValue(month));
  const look = categoryLook(parent?.name ?? category.name);

  return (
    <Screen title={category.name} titleNote={parent?.name} left={<BackButton />}>
      <Notice tone="success" message={flash} />
      <View style={styles.card}>
        <View style={styles.cardLabel}>
          <Icon name={look.icon} size={15} color={look.color} />
          <AppText color="body">{monthLabel}の合計</AppText>
        </View>
        <AppText variant="figure" style={{ marginTop: spacing.xs }}>
          {formatCurrency(totals.find((t) => t.month === month)?.amount ?? 0)}
        </AppText>
        <AppText color="body" aria-live="polite" style={{ marginTop: 4 }}>
          {records.length}件の記録
        </AppText>
      </View>

      <View style={[styles.card, styles.chart]}>
        <View style={styles.chartHeader}>
          <AppText variant="section" heading={2}>
            月次推移
          </AppText>
          <AppText variant="caption" color="muted">
            棒を押すと月を切り替え
          </AppText>
        </View>
        <MonthlyBars data={totals} selected={month} onSelect={(m) => navigation.setParams({ month: m })} />
        <Tap
          label="月ごとの金額"
          expanded={tableOpen}
          onPress={() => setTableOpen(!tableOpen)}
          style={styles.disclosure}>
          <Icon name={tableOpen ? 'chevronDown' : 'chevronRight'} size={14} />
          <AppText variant="label">月ごとの金額</AppText>
        </Tap>
        {tableOpen
          ? [...totals].reverse().map((t) => (
              <View key={t.month} style={styles.tableRow}>
                <AppText>{formatMonth(parseMonthValue(t.month))}</AppText>
                <AppText variant="label">{formatCurrency(t.amount)}</AppText>
              </View>
            ))
          : null}
      </View>

      <Group
        header={
          <AppText variant="label" strong heading={2}>
            {monthLabel}の記録
          </AppText>
        }>
        <GroupBody>
          {records.length === 0 ? (
            <AppText color="body" style={{ paddingVertical: 14 }}>
              この月の記録はありません
            </AppText>
          ) : null}
          {records.map((entry, index) => {
            const day = formatDay(entry.happened_on);
            const amount = formatSigned(entry.type === 'income' ? entry.amount : -entry.amount);
            return (
              <Tap
                key={entry.id}
                label={`${day} ${amount} を編集`}
                onPress={() => router.navigate({ pathname: '/(tabs)/edit', params: { id: entry.id } })}
                style={[styles.record, rowDivider(index)]}>
                <AppText style={{ minWidth: 104 }}>{day}</AppText>
                <AppText variant="caption" color="muted" numberOfLines={2} style={{ flex: 1, minWidth: 0 }}>
                  {entry.note}
                </AppText>
                <AppText variant="item" color={entry.type} style={{ fontSize: 16, flexShrink: 0 }}>
                  {amount}
                </AppText>
                <Icon name="chevronRight" size={14} color={colors.muted} />
              </Tap>
            );
          })}
        </GroupBody>
      </Group>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    paddingTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  cardLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chart: { paddingHorizontal: 16, paddingBottom: 4 },
  chartHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  disclosure: {
    minHeight: layout.touchTarget,
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  record: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
