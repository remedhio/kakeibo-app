import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { EntryForm, EntryFormValues, FormCategory } from '@/components/EntryForm';
import { Button, ErrorState, LoadingState, Notice, Screen } from '@/components/ui';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { loadUserCategories } from '@/lib/categories';
import { generateMonthlyDates, toISODate } from '@/lib/format';
import { createFixedExpenseEntries, insertEntry } from '@/lib/api/entries';
import { invalidateEntryData, queryKeys } from '@/lib/api/keys';
import { failureMessage } from '@/lib/errors';
import { useAuth } from '@/providers/AuthProvider';

const PASSWORD_UPDATED_MESSAGE = 'パスワードを更新しました。新しいパスワードでログインできます。';

export default function AddEntryScreen() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const scrollRef = useRef<ScrollView>(null);
  // ボタンが無効になる前の素早い2回押しで、二重に登録しないため
  const savingRef = useRef(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);

  // パスワード再設定のあとは、この画面へ移ってから結果を知らせる
  const navigation = useNavigation<{ setParams: (params: { notice?: string }) => void }>();
  const { notice } = useLocalSearchParams<{ notice?: string }>();
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  useEffect(() => {
    if (notice !== 'password-updated') return;
    setPasswordUpdated(true);
    navigation.setParams({ notice: undefined });
  }, [notice, navigation]);

  useEffect(() => {
    if (!successMessage) return;
    const timer = setTimeout(() => setSuccessMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [successMessage, formKey]);

  const userId = session?.user?.id;
  const { data: categories = [], isLoading, isError, refetch } = useQuery<FormCategory[]>({
    queryKey: queryKeys.categories(userId),
    queryFn: async () => (await loadUserCategories(userId!)) as FormCategory[],
    enabled: !!userId,
  });

  const createMutation = useMutation({
    /** @returns 画面に出す完了の文章 */
    mutationFn: async (values: EntryFormValues): Promise<string> => {
      const amount = Number(values.amount);
      if (values.isFixedExpense) {
        const note =
          values.note.trim() ||
          `${toISODate(values.startDate)}〜${toISODate(values.endDate)}の固定費`;
        const insertedCount = await createFixedExpenseEntries({
          userId: userId!,
          type: values.type,
          amount,
          categoryId: values.categoryId!,
          note,
          dates: generateMonthlyDates(values.startDate, values.endDate),
        });
        return `固定費を登録しました（${insertedCount}件）`;
      }
      await insertEntry({
        type: values.type,
        amount,
        happened_on: toISODate(values.selectedDate),
        category_id: values.categoryId,
        note: values.note.trim() || null,
        user_id: userId!,
      });
      return '記録を追加しました';
    },
    onSuccess: (message) => {
      setPasswordUpdated(false);
      setSuccessMessage(message);
      setFormKey((k) => k + 1);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    },
    // 固定費は途中まで登録されて失敗することがあるので、失敗でも取り直す
    onSettled: () => {
      savingRef.current = false;
      invalidateEntryData(queryClient);
    },
  });

  const onSubmit = (values: EntryFormValues) => {
    if (!userId || savingRef.current) return;
    savingRef.current = true;
    createMutation.mutate(values);
  };

  return (
    <Screen>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {passwordUpdated ? <Notice tone="success" message={PASSWORD_UPDATED_MESSAGE} /> : null}
        {successMessage ? (
          <View style={styles.success}>
            <Text accessibilityRole="alert" style={styles.successText}>✓ {successMessage}</Text>
            <View style={styles.successActions}>
              <Button title="ダッシュボードへ" variant="secondary" onPress={() => router.push('/(tabs)')} style={styles.successBtn} />
              <Button title="収支を見る" variant="secondary" onPress={() => router.push('/(tabs)/entries')} style={styles.successBtn} />
            </View>
          </View>
        ) : null}

        {isLoading ? <LoadingState /> : null}
        {isError ? <ErrorState onRetry={() => refetch()} /> : null}
        {!isLoading && !isError ? (
          <EntryForm
            key={formKey}
            title="新しい記録を追加"
            categories={categories}
            submitLabel="保存"
            loading={createMutation.isPending}
            submitError={
              createMutation.isError ? failureMessage('保存に失敗しました', createMutation.error) : null
            }
            onSubmit={onSubmit}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { gap: spacing.base, paddingBottom: spacing.xxl },
  success: {
    backgroundColor: colors.successBg,
    borderRadius: radius.lg,
    padding: spacing.base,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  successText: {
    fontFamily: fonts.sans,
    color: colors.success,
    fontWeight: '600',
    fontSize: typography.bodyMd.fontSize,
  },
  successActions: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  successBtn: { minWidth: 140 },
});
