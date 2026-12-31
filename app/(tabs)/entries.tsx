import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import {
  AppText,
  EmptyState,
  ErrorState,
  Group,
  GroupBody,
  Icon,
  LoadingState,
  MonthStepper,
  Screen,
  Tap,
  categoryLook,
  rowDivider,
} from '@/components/ui';
import { colors, layout, radius, spacing } from '@/constants/theme';
import { useMonthEntries } from '@/hooks/useMonthEntries';
import type { EntryRow, EntryType } from '@/lib/api/types';
import { formatCurrency, formatDay, formatSigned, parseMonthValue, sortParentCategories } from '@/lib/format';
import { UNCATEGORIZED, categoryResolver, groupByParent, netAmount, sumAmounts } from '@/lib/summary';
import { trendParams } from '@/lib/trend';

type TypeFilter = 'all' | EntryType;
/** 親カテゴリのid。null は未分類、undefined は絞り込みなし */
type ParentFilter = string | null | undefined;

export default function EntriesScreen() {
  const [month, setMonth] = useState(new Date());
  const [type, setType] = useState<TypeFilter>('all');
  const [parentId, setParentId] = useState<ParentFilter>();
  const [view, setView] = useState<'day' | 'category'>('day');

  // ホームの「記録を見る」からは、見ていた月のまま開く
  const navigation = useNavigation<{ setParams: (params: { month?: string }) => void }>();
  const params = useLocalSearchParams<{ month?: string }>();
  useEffect(() => {
    if (!params.month) return;
    setMonth(parseMonthValue(params.month));
    navigation.setParams({ month: undefined });
  }, [params.month, navigation]);

  const { entries, categories, isLoading, isError, retry } = useMonthEntries(month);
  const ready = !isLoading && !isError;

  const resolve = categoryResolver(categories);
  const parentGroups = type === 'all' ? [] : groupByParent(entries, categories, type);
  const visible = entries.filter(
    (e) =>
      (type === 'all' || e.type === type) &&
      (parentId === undefined || (resolve(e).parent?.id ?? null) === parentId)
  );
  const categoryGroups = (['expense', 'income'] as const).flatMap((t) => groupByParent(visible, categories, t));
  const days = [...new Set(visible.map((e) => e.happened_on))].sort().reverse();

  const selectType = (next: TypeFilter) => {
    setType(next);
    setParentId(undefined);
  };
  const openTrend = (categoryId: string) =>
    router.navigate({ pathname: '/(tabs)/trend', params: trendParams(categoryId, month) });

  const segments: { value: TypeFilter; label: string; amount: number }[] = [
    { value: 'all', label: 'すべて（差額）', amount: netAmount(entries) },
    { value: 'expense', label: '支出', amount: sumAmounts(entries, 'expense') },
    { value: 'income', label: '収入', amount: sumAmounts(entries, 'income') },
  ];

  // 絞り込んだまま月を変えると、その親カテゴリの記録がないことがある。選択中のボタンは残す
  const parentChips = type === 'all' ? [] : [
    { id: undefined as ParentFilter, name: 'すべて', amount: sumAmounts(entries, type) },
    ...sortParentCategories(categories.filter((c) => c.type === type && c.parent_id === null), type)
      .map((c) => ({ id: c.id as ParentFilter, name: c.name, amount: parentGroups.find((g) => g.id === c.id)?.total ?? 0 })),
    ...(parentId === null || parentGroups.some((g) => g.id === null)
      ? [{ id: null as ParentFilter, name: UNCATEGORIZED, amount: parentGroups.find((g) => g.id === null)?.total ?? 0 }]
      : []),
  ];

  const renderEntry = (entry: EntryRow, index: number) => {
    const { category, parent } = resolve(entry);
    const name = category?.name ?? UNCATEGORIZED;
    const amount = formatSigned(entry.type === 'income' ? entry.amount : -entry.amount);
    return (
      <View key={entry.id} style={[styles.row, rowDivider(index)]}>
        {category ? (
          <Tap label={`${name}の推移を見る`} onPress={() => openTrend(category.id)} style={styles.name}>
            <Icon name={categoryLook(parent?.name).icon} size={18} color={colors.muted} />
            <AppText variant="body" numberOfLines={1} style={styles.link}>
              {name}
            </AppText>
          </Tap>
        ) : (
          <View style={styles.name}>
            <Icon name={categoryLook().icon} size={18} color={colors.muted} />
            <AppText variant="body">{name}</AppText>
          </View>
        )}
        <Tap
          label={`${name} ${amount} を編集`}
          onPress={() => router.navigate({ pathname: '/(tabs)/edit', params: { id: entry.id } })}
          style={styles.amount}>
          <AppText variant="caption" color="muted" numberOfLines={2} style={styles.note}>
            {entry.note}
          </AppText>
          <AppText variant="item" color={entry.type} style={styles.amountText}>
            {amount}
          </AppText>
          <Icon name="chevronRight" size={14} color={colors.muted} />
        </Tap>
      </View>
    );
  };

  return (
    <Screen title="収支記録" right={<MonthStepper value={month} onChange={setMonth} />}>
      <View style={styles.segments}>
        {segments.map((s) => {
          const selected = s.value === type;
          const amount = ready ? formatCurrency(s.amount) : '―';
          return (
            <Tap
              key={s.value}
              label={`${s.label} ${amount}`}
              selected={selected}
              onPress={() => selectType(s.value)}
              style={[styles.segment, selected && styles.selected]}>
              <AppText variant="caption" color="body" numberOfLines={1}>
                {s.label}
              </AppText>
              <AppText variant="item" numberOfLines={1} style={styles.segmentAmount}>
                {amount}
              </AppText>
            </Tap>
          );
        })}
      </View>

      {isLoading ? <LoadingState /> : null}
      {isError ? <ErrorState onRetry={retry} /> : null}

      {ready && type !== 'all' ? (
        <View style={styles.chips}>
          {parentChips.map((chip) => {
            const selected = chip.id === parentId;
            return (
              <Tap
                key={String(chip.id)}
                label={`${chip.name} ${formatCurrency(chip.amount)}`}
                selected={selected}
                onPress={() => setParentId(chip.id)}
                style={[styles.chip, selected && styles.chipSelected]}>
                <AppText variant="label" style={styles.chipName}>
                  {chip.name}
                </AppText>
                <AppText variant="caption" color="body">
                  {formatCurrency(chip.amount)}
                </AppText>
              </Tap>
            );
          })}
        </View>
      ) : null}

      {ready ? (
        <View style={styles.views}>
          {([['day', '日付順'], ['category', 'カテゴリ別合計']] as const).map(([value, label]) => (
            <Tap
              key={value}
              label={label}
              selected={view === value}
              onPress={() => setView(value)}
              style={[styles.view, view === value && styles.selected]}>
              <AppText variant="label">{label}</AppText>
            </Tap>
          ))}
        </View>
      ) : null}

      {ready && visible.length === 0 ? (
        <EmptyState title="この条件の記録はありません" message="追加タブから記録を作成できます。" />
      ) : null}

      {ready && view === 'day'
        ? days.map((day) => {
            const rows = visible.filter((e) => e.happened_on === day);
            return (
              <Group key={day} header={<GroupTitle title={formatDay(day)} total={rows.length > 1 ? netAmount(rows) : null} />}>
                <GroupBody>{rows.map(renderEntry)}</GroupBody>
              </Group>
            );
          })
        : null}

      {ready && view === 'category'
        ? categoryGroups.map((group) => {
            const sign = group.type === 'income' ? 1 : -1;
            return (
              <Group key={`${group.type}${group.id}`} header={<GroupTitle title={group.name} total={sign * group.total} />}>
                <GroupBody>
                  {group.children.map((child, index) => {
                    const amount = formatSigned(sign * child.total);
                    const content = (
                      <>
                        <Icon name={categoryLook(group.name).icon} size={18} color={colors.muted} />
                        <AppText variant="body" numberOfLines={1} style={child.id ? styles.link : undefined}>
                          {child.name}
                        </AppText>
                        <AppText variant="caption" color="muted" style={styles.count}>
                          {child.count}件
                        </AppText>
                        <AppText variant="item" color={group.type} style={styles.amountText}>
                          {amount}
                        </AppText>
                      </>
                    );
                    const { id } = child;
                    return id ? (
                      <Tap
                        key={id}
                        label={`${child.name} ${amount} の推移を見る`}
                        onPress={() => openTrend(id)}
                        style={[styles.row, styles.total, rowDivider(index)]}>
                        {content}
                        <Icon name="chevronRight" size={14} color={colors.muted} />
                      </Tap>
                    ) : (
                      <View key="none" style={[styles.row, styles.total, { paddingRight: 22 }]}>
                        {content}
                      </View>
                    );
                  })}
                </GroupBody>
              </Group>
            );
          })
        : null}
    </Screen>
  );
}

function GroupTitle({ title, total }: { title: string; total: number | null }) {
  return (
    <>
      <AppText heading={2} strong style={{ fontSize: 13 }}>
        {title}
      </AppText>
      {total === null ? null : (
        <AppText color="body" style={{ fontSize: 13 }}>
          {formatSigned(total)}
        </AppText>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  segments: {
    flexDirection: 'row',
    gap: 4,
    padding: 6,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
  },
  segment: {
    flex: 1,
    minWidth: 0,
    height: 56,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentAmount: { fontSize: 16 },
  selected: { backgroundColor: colors.selected },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    minHeight: layout.touchTarget,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.controlLine,
    borderRadius: radius.control,
  },
  chipSelected: { borderColor: colors.ink, backgroundColor: colors.selected },
  chipName: { fontSize: 13, lineHeight: 18 },
  views: { flexDirection: 'row', gap: 4 },
  view: {
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.segment,
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', minHeight: 48 },
  total: { alignItems: 'center', gap: spacing.xs },
  name: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingRight: spacing.xs,
    maxWidth: '55%',
  },
  link: {
    flexShrink: 1,
    textDecorationLine: 'underline',
    textDecorationColor: colors.linkUnderline,
  },
  amount: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
  note: { flex: 1, minWidth: 0 },
  count: { flexGrow: 1, flexShrink: 0 },
  amountText: { fontSize: 16, flexShrink: 0 },
});
