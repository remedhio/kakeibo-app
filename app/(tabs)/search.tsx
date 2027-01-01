import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  AppText,
  BackButton,
  Button,
  CategoryDot,
  ErrorState,
  Icon,
  LoadingState,
  Notice,
  OptionChip,
  Screen,
  Tap,
} from '@/components/ui';
import { colors, fonts, layout, radius, spacing, typography } from '@/constants/theme';
import { useCategories } from '@/hooks/useCategories';
import { useFlash } from '@/hooks/useFlash';
import { useToday } from '@/hooks/useToday';
import { queryKeys } from '@/lib/api/keys';
import { fetchAllEntries } from '@/lib/api/recentEntries';
import { formatCurrency, formatDay, formatMonth, formatSigned, formatWeekday, parseMonthValue } from '@/lib/format';
import {
  filterRows,
  groupByMonth,
  kindTotals,
  matchRows,
  recentNotes,
  searchRows,
  searchWords,
  type RecentNote,
  type SearchMonth,
  type SearchPeriod,
  type SearchRow,
  type SearchTotals,
} from '@/lib/search';
import { categoryResolver, type MoneyKind } from '@/lib/summary';
import { useAuth } from '@/providers/AuthProvider';

const TITLE = '記録を探す';
const PERIODS: { value: SearchPeriod; label: string }[] = [
  { value: 'year', label: '過去1年' },
  { value: 'thisYear', label: '今年' },
  { value: 'all', label: '全部の期間' },
];
const KIND_LABELS: Record<MoneyKind, string> = { spending: '支出', investment: '投資', income: '収入' };
const KINDS: { value: MoneyKind | 'all'; label: string }[] = [
  { value: 'all', label: 'すべて' },
  ...(['spending', 'investment', 'income'] as const).map((value) => ({ value, label: KIND_LABELS[value] })),
];
/** 一度に並べる件数 */
const PAGE = 100;

const totalsText = (totals: SearchTotals) =>
  (Object.keys(KIND_LABELS) as MoneyKind[])
    .flatMap((kind) => (totals[kind] === undefined ? [] : [`${KIND_LABELS[kind]} ${formatCurrency(totals[kind])}`]))
    .join('　');

export default function SearchScreen() {
  const userId = useAuth().session?.user?.id;
  const today = useToday();
  const flash = useFlash();
  const inputRef = useRef<TextInput>(null);
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState<SearchPeriod>('year');
  const [kind, setKind] = useState<MoneyKind | 'all'>('all');
  const [limit, setLimit] = useState(PAGE);

  const categories = useCategories();
  const entries = useQuery({
    queryKey: queryKeys.allEntries(userId),
    queryFn: () => fetchAllEntries(userId!),
    // 全部の記録を取るので、ほかの画面で保存するたびには取り直さない
    enabled: !!userId && useIsFocused(),
  });
  const rows = useMemo(
    () => (entries.data && categories.data ? searchRows(entries.data, categoryResolver(categories.data)) : null),
    [entries.data, categories.data],
  );

  const deferredQuery = useDeferredValue(query);
  const words = useMemo(() => searchWords(deferredQuery), [deferredQuery]);
  const matches = useMemo(() => (rows && words.length ? matchRows(rows, words) : []), [rows, words]);
  const found = useMemo(() => filterRows(matches, period, kind, today), [matches, period, kind, today]);

  /** 条件を変えたら、並べる件数も最初に戻す */
  const change = (update: () => void) => {
    update();
    setLimit(PAGE);
  };
  const search = (text: string) => change(() => setQuery(text));
  const widen = () =>
    change(() => {
      setPeriod('all');
      setKind('all');
    });

  return (
    <Screen title={TITLE} left={<BackButton />}>
      <Notice tone="success" message={flash} />
      <View style={styles.field}>
        <Icon name="search" size={17} color={colors.body} />
        <TextInput
          ref={inputRef}
          aria-label={TITLE}
          value={query}
          onChangeText={search}
          placeholder="メモ、カテゴリ、金額"
          placeholderTextColor={colors.muted}
          autoComplete="off"
          autoCorrect={false}
          enterKeyHint="search"
          style={styles.input}
        />
        {query ? (
          <Tap
            label="入力を消す"
            onPress={() => {
              search('');
              inputRef.current?.focus();
            }}
            style={styles.clear}>
            <Icon name="close" size={15} color={colors.body} />
          </Tap>
        ) : null}
      </View>

      {!rows ? (
        entries.isError || categories.isError ? (
          <ErrorState
            onRetry={() => {
              if (entries.isError) entries.refetch();
              if (categories.isError) categories.refetch();
            }}
          />
        ) : (
          <LoadingState />
        )
      ) : words.length === 0 ? (
        <Start notes={recentNotes(rows, today)} onPick={search} />
      ) : (
        <>
          <View style={styles.filters}>
            <View role="group" aria-label="期間" style={styles.options}>
              {PERIODS.map(({ value, label }) => (
                <OptionChip key={value} label={label} selected={period === value} onPress={() => change(() => setPeriod(value))} />
              ))}
            </View>
            <View role="group" aria-label="種類" style={styles.options}>
              {KINDS.map(({ value, label }) => (
                <OptionChip key={value} label={label} selected={kind === value} onPress={() => change(() => setKind(value))} />
              ))}
            </View>
          </View>
          {found.length > 0 ? (
            <View>
              <View role="status" style={styles.summary}>
                <AppText variant="title">{found.length.toLocaleString('ja-JP')}件</AppText>
                <AppText variant="item">{totalsText(kindTotals(found))}</AppText>
              </View>
              {groupByMonth(found, limit).map((group) => (
                <Month key={group.month} {...group} />
              ))}
              {found.length > limit ? (
                <Button
                  title={`続きを見る（あと${(found.length - limit).toLocaleString('ja-JP')}件）`}
                  variant="secondary"
                  onPress={() => setLimit(limit + PAGE)}
                  style={{ marginTop: spacing.sm }}
                />
              ) : null}
            </View>
          ) : (
            <View role="status" style={styles.none}>
              <AppText variant="item" style={styles.center}>
                「{deferredQuery.trim()}」の記録は見つかりません
              </AppText>
              <AppText color="body" style={styles.center}>
                {matches.length
                  ? `期間と種類を広げると${matches.length.toLocaleString('ja-JP')}件あります。`
                  : '短い言葉や、カテゴリの名前、ちょうどの金額でも探せます。'}
              </AppText>
              {matches.length ? (
                <Button title="全部の期間と種類で探す" variant="secondary" onPress={widen} style={{ marginTop: 10 }} />
              ) : null}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

function Start({ notes, onPick }: { notes: RecentNote[]; onPick: (note: string) => void }) {
  return (
    <View>
      {notes.length > 0 ? (
        <>
          <AppText variant="label" heading={2} style={{ marginBottom: spacing.xs }}>
            最近のメモ
          </AppText>
          <View style={[styles.options, { marginBottom: spacing.base }]}>
            {notes.map(({ note, parentName }) => (
              <Tap key={note} label={`${note}で探す`} onPress={() => onPick(note)} style={styles.note}>
                <CategoryDot name={parentName} />
                <AppText variant="label" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {note}
                </AppText>
              </Tap>
            ))}
          </View>
        </>
      ) : null}
      <AppText color="body" style={{ fontSize: 13, lineHeight: 20 }}>
        全部の月から探します。間を空けて「外食 忘年会」のように入れると、両方に合う記録だけが出ます。
      </AppText>
    </View>
  );
}

function Month({ month, rows, totals }: SearchMonth) {
  return (
    <View>
      <View style={styles.month}>
        <AppText variant="label" strong heading={2}>
          {formatMonth(parseMonthValue(month))}
        </AppText>
        <AppText variant="caption" color="body" numberOfLines={1} style={{ flexShrink: 1 }}>
          {totalsText(totals)}
        </AppText>
      </View>
      {rows.map((row, index) => (
        <Result key={row.entry.id} row={row} index={index} />
      ))}
    </View>
  );
}

function Result({ row: { entry, name, parentName }, index }: { row: SearchRow; index: number }) {
  const signed = formatSigned(entry.type === 'income' ? entry.amount : -entry.amount);
  return (
    <Tap
      label={`${formatDay(entry.happened_on)} ${name} ${entry.note ?? ''} ${signed} を編集`}
      onPress={() => router.navigate({ pathname: '/(tabs)/edit', params: { id: entry.id } })}
      style={[styles.row, index > 0 && styles.divider]}>
      <AppText variant="body" style={styles.day}>
        {Number(entry.happened_on.slice(8))}
        <AppText variant="caption" color="body">
          {` ${formatWeekday(entry.happened_on)}`}
        </AppText>
      </AppText>
      <CategoryDot name={parentName} />
      <AppText variant="body" numberOfLines={1} style={{ flexShrink: 1 }}>
        {name}
      </AppText>
      <AppText variant="caption" color="body" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>
        {entry.note}
      </AppText>
      <AppText variant="item" color={entry.type} style={{ fontSize: 16, flexShrink: 0 }}>
        {signed}
      </AppText>
    </Tap>
  );
}

const styles = StyleSheet.create({
  field: {
    height: 48,
    paddingLeft: spacing.sm,
    borderWidth: 1,
    borderColor: colors.inputLine,
    borderRadius: radius.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    padding: 0,
    fontFamily: fonts.sans,
    fontSize: typography.input.fontSize,
    color: colors.ink,
  },
  clear: { width: layout.touchTarget, height: layout.touchTarget, alignItems: 'center', justifyContent: 'center' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: spacing.xs },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  note: {
    minHeight: layout.touchTarget,
    maxWidth: '100%',
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.controlLine,
    borderRadius: radius.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  summary: {
    paddingTop: 4,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.ink,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: spacing.sm,
  },
  month: {
    minHeight: 36,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.control,
    backgroundColor: colors.group,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  row: {
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.rowLine },
  day: { width: 44, flexShrink: 0, fontWeight: '500' },
  none: { paddingVertical: 28, alignItems: 'center', gap: 6 },
  center: { textAlign: 'center' },
});
