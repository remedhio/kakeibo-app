import { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import {
  AppText,
  BackButton,
  Button,
  CategoryDot,
  EmptyState,
  ErrorState,
  LoadingState,
  MonthStepper,
  Notice,
  OptionChip,
  Screen,
} from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { useCategories } from '@/hooks/useCategories';
import { showFlash } from '@/hooks/useFlash';
import { createFixedExpenseEntries, fetchEntry, fetchRepeatEntries } from '@/lib/api/entries';
import { invalidateEntryData, queryKeys } from '@/lib/api/keys';
import type { EntryRow, RepeatRow } from '@/lib/api/types';
import { parseAmountInput } from '@/lib/entryForm';
import { failureMessage } from '@/lib/errors';
import { addMonths, formatMonth, generateMonthlyDates, parseMonthValue } from '@/lib/format';
import { goBack } from '@/lib/navigation';
import { repeatRange } from '@/lib/repeat';
import { MAX_EXTEND_MONTHS } from '@/lib/repeatEnd';
import { UNCATEGORIZED, categoryResolver } from '@/lib/summary';
import { useAuth } from '@/providers/AuthProvider';

const TITLE = '続きを登録';
const SPANS = [
  { months: 3, label: '3か月' },
  { months: 6, label: '半年' },
  { months: 12, label: '1年' },
];

export default function ExtendScreen() {
  const { repeat } = useLocalSearchParams<{ repeat?: string }>();
  // タブの画面は離れても残るので、次に開いたときに前の入力が出ないよう、離れたら中身を片付ける
  if (!useIsFocused() || !repeat) return null;
  return <Extend key={repeat} repeatId={repeat} />;
}

function Extend({ repeatId }: { repeatId: string }) {
  const userId = useAuth().session?.user?.id;
  const categories = useCategories();
  const query = useQuery({
    queryKey: [...queryKeys.repeatEntries(userId, repeatId), 'last'],
    queryFn: async () => {
      const rows = await fetchRepeatEntries(userId!, repeatId);
      const last = rows.length ? await fetchEntry(userId!, rows[rows.length - 1].id) : null;
      return { rows, last };
    },
    enabled: !!userId,
    // 前に読んだ内容で開くと、登録済みの月を続きとして出してしまう
    staleTime: Infinity,
    gcTime: 0,
  });

  if (query.data?.last && categories.data) {
    const { category, parent } = categoryResolver(categories.data)(query.data.last);
    return (
      <ExtendForm
        rows={query.data.rows}
        last={query.data.last}
        categoryId={category?.id ?? null}
        name={category?.name ?? UNCATEGORIZED}
        parentName={parent?.name}
      />
    );
  }
  const failed = query.isError || categories.isError;
  return (
    <Screen title={TITLE} left={<BackButton />}>
      {failed ? (
        <ErrorState
          onRetry={() => {
            if (query.isError) query.refetch();
            if (categories.isError) categories.refetch();
          }}
        />
      ) : query.data && !query.data.last ? (
        <EmptyState title="この記録は見つかりません" actionLabel="収支を見る" actionHref="/(tabs)/entries" />
      ) : (
        <LoadingState />
      )}
    </Screen>
  );
}

type FormProps = {
  rows: RepeatRow[];
  last: EntryRow;
  categoryId: string | null;
  name: string;
  parentName?: string;
};

function ExtendForm({ rows, last, categoryId, name, parentName }: FormProps) {
  const userId = useAuth().session?.user?.id;
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState(String(Math.round(last.amount)));
  const [months, setMonths] = useState(12);
  const [inputError, setInputError] = useState<string | null>(null);
  // ボタンが無効になる前の素早い2回押しで、二重に登録しないため。成功したら画面を離れるので、失敗のときだけ戻す
  const busyRef = useRef(false);

  const start = addMonths(parseMonthValue(last.happened_on.slice(0, 7)), 1);
  const end = addMonths(start, months - 1);

  const mutation = useMutation({
    mutationFn: () =>
      createFixedExpenseEntries({
        userId: userId!,
        type: last.type,
        amount: Number(amount),
        categoryId,
        note: last.note ?? '',
        dates: generateMonthlyDates(start, end),
        repeatId: last.repeat_id!,
        after: last.happened_on,
      }),
    onSuccess: (count) => {
      invalidateEntryData(queryClient);
      showFlash(`${name}を${count}件登録しました`);
      goBack();
    },
    onError: () => {
      busyRef.current = false;
    },
  });

  const change = (update: () => void) => {
    update();
    setInputError(null);
    mutation.reset();
  };
  const changeEnd = (next: Date) => {
    const count = (next.getFullYear() - start.getFullYear()) * 12 + next.getMonth() - start.getMonth() + 1;
    change(() => setMonths(Math.min(MAX_EXTEND_MONTHS, Math.max(1, count))));
  };
  const onSave = () => {
    if (!userId || busyRef.current) return;
    if (!Number(amount)) return setInputError('金額を入力してください');
    busyRef.current = true;
    mutation.mutate();
  };

  return (
    <Screen
      title={TITLE}
      left={<BackButton />}
      footer={
        <>
          <Notice
            message={inputError ?? (mutation.isError ? failureMessage('登録に失敗しました', mutation.error) : null)}
            style={{ textAlign: 'center' }}
          />
          <Button title={`${months}件を登録`} onPress={onSave} loading={mutation.isPending} />
        </>
      }>
      <View style={[styles.card, styles.item]}>
        <CategoryDot name={parentName} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="body" numberOfLines={1} style={styles.label}>
            {name}
            {last.note ? (
              <AppText variant="caption" color="body">
                {`  ${last.note}`}
              </AppText>
            ) : null}
          </AppText>
          <AppText variant="caption" color="body">
            {repeatRange(rows)}を登録済み
          </AppText>
        </View>
        <AppText variant="caption" color="body">
          毎月1日
        </AppText>
      </View>
      <View style={styles.card}>
        <View style={styles.row}>
          <AppText variant="body" style={[styles.label, styles.grow]}>
            {start.getMonth() + 1}月からの金額
          </AppText>
          <View style={[styles.field, inputError && { borderColor: colors.danger }]}>
            <AppText variant="body">¥</AppText>
            <TextInput
              aria-label={`${start.getMonth() + 1}月からの金額（円）`}
              value={amount && Number(amount).toLocaleString('ja-JP')}
              onChangeText={(text) => change(() => setAmount(parseAmountInput(text)))}
              editable={!mutation.isPending}
              inputMode="numeric"
              autoComplete="off"
              style={styles.input}
            />
          </View>
        </View>
        <View style={[styles.block, styles.divider]}>
          <View style={styles.until}>
            <AppText variant="body" style={[styles.label, styles.grow]}>
              いつまで
            </AppText>
            <MonthStepper value={end} onChange={changeEnd} />
          </View>
          <View style={styles.spans}>
            {SPANS.map(({ months: span, label }) => (
              <OptionChip
                key={span}
                fill
                label={label}
                selected={months === span}
                onPress={() => change(() => setMonths(span))}
              />
            ))}
          </View>
        </View>
        <View style={[styles.row, styles.total]}>
          <AppText variant="body" style={[styles.label, styles.grow]}>
            {months === 1 ? `${formatMonth(start)}だけ` : `${formatMonth(start)}〜${formatMonth(end)}`}
          </AppText>
          <AppText variant="item" style={{ fontSize: 20, lineHeight: 28 }}>
            {months}件
          </AppText>
        </View>
      </View>
      <AppText color="body" style={{ fontSize: 13, lineHeight: 20 }}>
        今までの記録とつながるので、あとから「この月以降」をまとめて直せます。登録済みの記録は変わりません。
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, paddingHorizontal: spacing.base },
  item: { paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { fontWeight: '500' },
  grow: { flex: 1, minWidth: 0 },
  row: { paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  block: { paddingVertical: 14, gap: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  total: { borderTopWidth: 1, borderTopColor: colors.inputLine },
  until: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  spans: { flexDirection: 'row', gap: 6 },
  field: {
    width: 160,
    height: 48,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.inputLine,
    borderRadius: radius.control,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    padding: 0,
    textAlign: 'right',
    fontFamily: fonts.sans,
    fontSize: 18,
    fontWeight: '600',
    color: colors.ink,
  },
});
