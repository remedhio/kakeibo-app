import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { CategoryTotals } from '@/components/entries/CategoryTotals';
import { CategoryList, DayList } from '@/components/entries/EntryList';
import { EntryPanel } from '@/components/entries/EntryPanel';
import { EntryTable } from '@/components/entries/EntryTable';
import {
  AppText,
  DiscardDialog,
  EmptyState,
  ErrorState,
  Icon,
  LoadingState,
  MonthStepper,
  Notice,
  Screen,
  Tap,
} from '@/components/ui';
import { colors, layout, radius, spacing } from '@/constants/theme';
import { useEntryPanel } from '@/hooks/useEntryPanel';
import { useFlash } from '@/hooks/useFlash';
import { useIsCompact, useIsWide } from '@/hooks/useIsCompact';
import { useMonthEntries } from '@/hooks/useMonthEntries';
import type { EntryRow } from '@/lib/api/types';
import { formatCurrency, parseMonthValue, sortParentCategories, toMonthValue } from '@/lib/format';
import { UNCATEGORIZED, categoryResolver, groupByParent, groupKind, moneyKind, moneyTotals, type MoneyKind } from '@/lib/summary';
import { trendParams } from '@/lib/trend';

const TITLE = '収支記録';

type TypeFilter = 'all' | MoneyKind;
/** 親カテゴリのid。null は未分類、undefined は絞り込みなし */
type ParentFilter = string | null | undefined;

export default function EntriesScreen() {
  const [month, setMonth] = useState(new Date());
  const [type, setType] = useState<TypeFilter>('all');
  const [parentId, setParentId] = useState<ParentFilter>();
  const [view, setView] = useState<'day' | 'category'>('day');

  const { entries, categories, isLoading, isError, retry } = useMonthEntries(month);
  const ready = !isLoading && !isError;

  const resolve = categoryResolver(categories);

  const wide = useIsWide();
  const flash = useFlash();
  const roomForPanel = !useIsCompact(layout.editPanelBreakpoint);
  const hasPanel = Platform.OS === 'web' && roomForPanel;
  const panel = useEntryPanel(entries, resolve);

  const changeMonth = (next: Date) => {
    if (toMonthValue(next) === toMonthValue(month)) return;
    panel.leave(() => {
      panel.clear();
      setMonth(next);
    });
  };

  // ホームの「記録を見る」からは、見ていた月のまま開く
  const navigation = useNavigation<{ setParams: (params: { month?: string }) => void }>();
  const params = useLocalSearchParams<{ month?: string }>();
  useEffect(() => {
    if (!params.month) return;
    changeMonth(parseMonthValue(params.month));
    navigation.setParams({ month: undefined });
  }, [params.month, navigation]);

  const totals = moneyTotals(entries, resolve);
  // 投資は親カテゴリが1つだけなので、さらに絞り込むボタンは出さない
  const entryType = type === 'income' ? 'income' : 'expense';
  const hasParentChips = type === 'spending' || type === 'income';
  const parentGroups = hasParentChips
    ? groupByParent(entries, categories, entryType).filter((g) => groupKind(g) === type)
    : [];
  const visible = entries.filter(
    (e) =>
      (type === 'all' || moneyKind(e, resolve) === type) &&
      (parentId === undefined || (resolve(e).parent?.id ?? null) === parentId)
  );
  const categoryGroups = (['expense', 'income'] as const).flatMap((t) => groupByParent(visible, categories, t));

  const selectType = (next: TypeFilter) => {
    setType(next);
    setParentId(undefined);
  };
  const openTrend = (categoryId: string) =>
    panel.leave(() => router.navigate({ pathname: '/(tabs)/trend', params: trendParams(categoryId, month) }));
  const openEdit = (entry: EntryRow) => router.navigate({ pathname: '/(tabs)/edit', params: { id: entry.id } });

  const segments: { value: TypeFilter; label: string; amount: number }[] = [
    { value: 'all', label: '差額', amount: totals.rest },
    { value: 'spending', label: '支出', amount: totals.spending },
    { value: 'investment', label: '投資', amount: totals.investment },
    { value: 'income', label: '収入', amount: totals.income },
  ];

  // 絞り込んだまま月を変えると、その親カテゴリの記録がないことがある。選択中のボタンは残す
  const parentChips = !hasParentChips ? [] : [
    { id: undefined as ParentFilter, name: 'すべて', amount: totals[type] },
    ...sortParentCategories(categories.filter((c) => c.parent_id === null && groupKind(c) === type), entryType)
      .map((c) => ({ id: c.id as ParentFilter, name: c.name, amount: parentGroups.find((g) => g.id === c.id)?.total ?? 0 })),
    ...(parentId === null || parentGroups.some((g) => g.id === null)
      ? [{ id: null as ParentFilter, name: UNCATEGORIZED, amount: parentGroups.find((g) => g.id === null)?.total ?? 0 }]
      : []),
  ];

  const stepper = <MonthStepper value={month} onChange={changeMonth} />;
  const openSearch = () => panel.leave(() => router.navigate('/(tabs)/search'));
  const filters = (
    <>
      <Notice tone="success" message={flash} />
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
              <AppText variant="item" numberOfLines={1} style={[styles.segmentAmount, !wide && amount.length > 8 && styles.segmentAmountLong]}>
                {amount}
              </AppText>
            </Tap>
          );
        })}
      </View>

      {ready && hasParentChips ? (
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
    </>
  );
  const status = (
    <>
      {isLoading ? <LoadingState /> : null}
      {isError ? <ErrorState onRetry={retry} /> : null}
      {ready && visible.length === 0 ? (
        <EmptyState title="この条件の記録はありません" />
      ) : null}
    </>
  );

  const discardDialog = (
    <DiscardDialog visible={panel.confirming} onDiscard={panel.discard} onCancel={panel.keepEditing} />
  );

  if (!wide) {
    return (
      <Screen title={TITLE} right={
        <>
          <Tap label="記録を探す" onPress={openSearch} style={styles.search}>
            <Icon name="search" size={19} />
          </Tap>
          {stepper}
        </>
      }>
        {filters}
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
            <AppText color="body" aria-live="polite" style={{ marginLeft: 'auto' }}>
              {visible.length}件
            </AppText>
          </View>
        ) : null}
        {status}
        {ready && visible.length > 0 && view === 'day' ? (
          <DayList entries={visible} resolve={resolve} onEdit={openEdit} />
        ) : null}
        {ready && visible.length > 0 && view === 'category' ? (
          <CategoryList groups={categoryGroups} onOpenTrend={openTrend} />
        ) : null}
        {discardDialog}
      </Screen>
    );
  }

  return (
    <Screen
      title={TITLE}
      hideTitle
      left={
        <>
          <AppText variant="title" heading={1}>
            {TITLE}
          </AppText>
          {stepper}
        </>
      }
      right={
        <Tap label="記録を探す" onPress={openSearch} style={styles.searchWide}>
          <Icon name="search" size={16} />
          <AppText variant="label">探す</AppText>
        </Tap>
      }
      fluid>
      <View style={styles.columns}>
        <View style={styles.main}>
          {filters}
          {status}
          {ready && visible.length > 0 ? (
            <EntryTable
              entries={visible}
              resolve={resolve}
              selectedId={hasPanel ? (panel.entry?.id ?? null) : undefined}
              onSelect={hasPanel ? (entry) => panel.select(entry.id) : openEdit}
            />
          ) : null}
        </View>
        {ready ? (
          <View style={styles.side}>
            {hasPanel && (panel.entry || panel.message) ? (
              <View style={[styles.panel, STICKY]}>
                <EntryPanel panel={panel} categories={categories} onOpenTrend={openTrend} />
                <Notice tone="success" message={panel.message} />
              </View>
            ) : null}
            {visible.length > 0 ? <CategoryTotals groups={categoryGroups} onOpenTrend={openTrend} /> : null}
          </View>
        ) : null}
      </View>
      {discardDialog}
    </Screen>
  );
}

/** 表の下のほうの行を押しても編集欄が見えるように、画面の上に留める */
const STICKY = Platform.select<object>({ web: { position: 'sticky' }, default: {} }) as ViewStyle;

const styles = StyleSheet.create({
  search: { width: layout.touchTarget, height: layout.touchTarget, alignItems: 'center', justifyContent: 'center' },
  searchWide: {
    height: layout.smallControl,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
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
  segmentAmount: { fontSize: 15, letterSpacing: -0.3 },
  // 4つ並ぶので、100万円以上でも切れないように小さくする
  segmentAmountLong: { fontSize: 12, letterSpacing: -0.4 },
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
  views: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  view: {
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.segment,
    justifyContent: 'center',
  },
  columns: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  main: { flexGrow: 999, flexShrink: 1, flexBasis: 440, minWidth: 0, gap: spacing.sm },
  side: { flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0, gap: spacing.base },
  // 下を通るカテゴリ別合計が透けないように、上下の余白ごと塗る
  panel: {
    top: 0,
    zIndex: 1,
    marginTop: -20,
    paddingTop: 20,
    paddingBottom: spacing.xs,
    marginBottom: -spacing.xs,
    backgroundColor: colors.canvas,
    gap: spacing.base,
  },
});
