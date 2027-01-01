import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AppText, BackButton, Button, ErrorState, LoadingState, Notice, Screen, Tap } from '@/components/ui';
import { colors, fonts, layout, radius, spacing } from '@/constants/theme';
import { useBudgets } from '@/hooks/useBudgets';
import { useCategories } from '@/hooks/useCategories';
import { useRecentRecords } from '@/hooks/useRecentRecords';
import { useToday } from '@/hooks/useToday';
import { saveBudget } from '@/lib/api/budgets';
import { queryKeys } from '@/lib/api/keys';
import { BUDGET_ITEMS, budgetFor, monthlyAverage, type BudgetKey, type BudgetRow } from '@/lib/budget';
import { parseAmountInput } from '@/lib/entryForm';
import { failureMessage } from '@/lib/errors';
import { formatCurrency, parseMonthValue } from '@/lib/format';
import { groupByParent } from '@/lib/summary';
import { useAuth } from '@/providers/AuthProvider';

const TITLE = '月の予算';

export default function BudgetScreen() {
  const { data, isError, refetch } = useBudgets();
  const month = useToday().slice(0, 7);
  if (!data) {
    return (
      <Screen title={TITLE} left={<BackButton />}>
        {isError ? <ErrorState message="予算を読み込めませんでした" onRetry={() => refetch()} /> : <LoadingState />}
      </Screen>
    );
  }
  // 月が変わったら、新しい月の予算として開き直す
  return <BudgetForm key={month} month={month} current={budgetFor(data, parseMonthValue(month))} />;
}

type Values = Record<BudgetKey, string>;

const toAmount = (text: string) => Number(text) || null;

function BudgetForm({ month, current }: { month: string; current: BudgetRow | null }) {
  const userId = useAuth().session?.user?.id;
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Values>({
    variable_amount: String(current?.variable_amount ?? ''),
    special_amount: String(current?.special_amount ?? ''),
  });
  const [inputError, setInputError] = useState<string | null>(null);
  const averages = useAverages(month);

  const mutation = useMutation({
    mutationFn: (budget: BudgetRow) => saveBudget(userId!, budget),
    // 保存できていても、返事が届かず失敗になることがあるので、失敗でも取り直す
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.budgets(userId) }),
  });

  const change = (key: BudgetKey, text: string) => {
    setValues((v) => ({ ...v, [key]: text }));
    setInputError(null);
    mutation.reset();
  };
  const total = BUDGET_ITEMS.reduce((sum, { key }) => sum + (toAmount(values[key]) ?? 0), 0);
  const [year, monthNumber] = month.split('-').map(Number);
  const perDay = Math.floor(total / new Date(year, monthNumber, 0).getDate() / 100) * 100;

  const onSave = () => {
    if (!userId || mutation.isPending) return;
    // 予算があるときは、すべて空欄にして保存すると、予算をやめられる
    if (!total && !current) return setInputError('予算を入力してください');
    mutation.mutate({
      start_month: `${month}-01`,
      variable_amount: toAmount(values.variable_amount),
      special_amount: toAmount(values.special_amount),
    });
  };

  return (
    <Screen
      title={TITLE}
      left={<BackButton />}
      footer={
        <>
          <Notice
            message={inputError ?? (mutation.isError ? failureMessage('保存に失敗しました', mutation.error) : null)}
            style={styles.center}
          />
          <Notice
            tone="success"
            message={mutation.isSuccess ? (total ? '予算を保存しました' : '予算をやめました') : null}
            style={styles.center}
          />
          <Button title="予算を保存" onPress={onSave} loading={mutation.isPending} />
        </>
      }>
      <AppText color="body">使い方を変えやすいお金だけ、月の上限を決めます。空欄の分は予算に入れません。</AppText>
      <View style={styles.card}>
        {BUDGET_ITEMS.map(({ key, name }, index) => {
          const average = averages?.[key];
          return (
            <View key={key} style={[styles.item, index > 0 && styles.divider]}>
              <View style={styles.row}>
                <AppText variant="body" style={styles.name}>
                  {name}
                </AppText>
                <View style={styles.field}>
                  <AppText variant="body">¥</AppText>
                  <TextInput
                    aria-label={`${name}の予算（円）`}
                    value={values[key] && Number(values[key]).toLocaleString('ja-JP')}
                    onChangeText={(text) => change(key, parseAmountInput(text))}
                    editable={!mutation.isPending}
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="なし"
                    placeholderTextColor={colors.muted}
                    style={styles.input}
                  />
                </View>
              </View>
              {average ? (
                <View style={styles.average}>
                  <AppText variant="caption" color="body" style={{ flexShrink: 1 }}>
                    直近3か月の平均 {formatCurrency(average)}
                  </AppText>
                  <Tap
                    label={`${name}に平均の${formatCurrency(average)}を入れる`}
                    disabled={mutation.isPending}
                    onPress={() => change(key, String(average))}
                    style={styles.useAverage}>
                    <AppText variant="label" style={{ textDecorationLine: 'underline' }}>
                      平均を入れる
                    </AppText>
                  </Tap>
                </View>
              ) : null}
            </View>
          );
        })}
        <View style={styles.total}>
          <AppText variant="body" style={{ fontWeight: '500' }}>
            合計
          </AppText>
          <AppText variant="caption" color="body" style={{ flex: 1, minWidth: 0 }}>
            {perDay ? `1日あたり約${perDay.toLocaleString('ja-JP')}円` : ''}
          </AppText>
          <AppText variant="subFigure">{formatCurrency(total)}</AppText>
        </View>
      </View>
      <AppText color="body" style={styles.note}>
        固定費は毎月ほぼ決まった額なので、予算に入れません。投資は支出と分けて数えます。
      </AppText>
      <AppText color="body" style={styles.note}>
        保存した予算は今月から使い、来月以降も続きます。過去の月は、そのときの予算のままです。
      </AppText>
    </Screen>
  );
}

/** 今月を除く、直近3か月の平均。読み込めなければ出さない */
function useAverages(month: string): Record<BudgetKey, number> | null {
  const { data: entries } = useRecentRecords();
  const { data: categories } = useCategories();
  if (!entries || !categories) return null;
  const before = entries.filter((e) => e.happened_on < `${month}-01`);
  const months = new Set(before.map((e) => e.happened_on.slice(0, 7))).size;
  const groups = groupByParent(before, categories, 'expense');
  const [variable, special] = BUDGET_ITEMS.map(({ name }) => monthlyAverage(groups, name, months));
  return { variable_amount: variable, special_amount: special };
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, paddingHorizontal: spacing.base },
  item: { paddingVertical: 14 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flex: 1, minWidth: 0, fontWeight: '500' },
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
  average: {
    minHeight: layout.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  useAverage: { minHeight: layout.touchTarget, justifyContent: 'center', flexShrink: 0 },
  total: {
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.inputLine,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  note: { fontSize: 13, lineHeight: 20 },
});
