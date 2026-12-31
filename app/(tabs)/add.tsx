import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { EntryForm, EntryFormValues } from '@/components/EntryForm';
import { ErrorState, LoadingState, Notice, Screen } from '@/components/ui';
import { useCategories } from '@/hooks/useCategories';
import { createFixedExpenseEntries, insertEntry } from '@/lib/api/entries';
import { invalidateEntryData } from '@/lib/api/keys';
import { failureMessage } from '@/lib/errors';
import { formatCurrency, generateMonthlyDates, toISODate } from '@/lib/format';
import { useAuth } from '@/providers/AuthProvider';

const TITLE = '記録を追加';
const PASSWORD_UPDATED_MESSAGE = 'パスワードを更新しました。新しいパスワードでログインできます。';

export default function AddEntryScreen() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  // ボタンが無効になる前の素早い2回押しで、二重に登録しないため
  const savingRef = useRef(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  // 続けて記録しやすいように、保存したあとも日付と、開いていた親カテゴリは残す
  const [initial, setInitial] = useState<Partial<EntryFormValues>>();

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
  const { data: categories = [], isLoading, isError, refetch } = useCategories();

  const createMutation = useMutation({
    /** @returns 画面に出す完了の文章 */
    mutationFn: async (values: EntryFormValues): Promise<string> => {
      const amount = Number(values.amount);
      const name = categories.find((c) => c.id === values.categoryId)?.name ?? '';
      const saved = `${name} ${formatCurrency(amount)} を`;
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
        return `${saved}${insertedCount}件保存しました`;
      }
      await insertEntry({
        type: values.type,
        amount,
        happened_on: toISODate(values.selectedDate),
        category_id: values.categoryId,
        note: values.note.trim() || null,
        user_id: userId!,
      });
      return `${saved}保存しました`;
    },
    onSuccess: (message, { type, selectedParentId, selectedDate }) => {
      setPasswordUpdated(false);
      setSuccessMessage(message);
      setInitial({ type, selectedParentId, selectedDate });
      setFormKey((k) => k + 1);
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

  if (isLoading || isError) {
    return (
      <Screen title={TITLE} hideAdd>
        {isLoading ? <LoadingState /> : <ErrorState onRetry={() => refetch()} />}
      </Screen>
    );
  }

  return (
    <EntryForm
      key={formKey}
      title={TITLE}
      categories={categories}
      initial={initial}
      allowRepeat
      submitLabel="保存"
      loading={createMutation.isPending}
      submitError={createMutation.isError ? failureMessage('保存に失敗しました', createMutation.error) : null}
      successMessage={successMessage}
      onSubmit={onSubmit}>
      {passwordUpdated ? <Notice tone="success" message={PASSWORD_UPDATED_MESSAGE} /> : null}
    </EntryForm>
  );
}
