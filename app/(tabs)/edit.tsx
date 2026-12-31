import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import { EntryForm, EntryFormValues } from '@/components/EntryForm';
import { BackButton, ConfirmDialog, DiscardDialog, EmptyState, ErrorState, LoadingState, Screen } from '@/components/ui';
import { useCategories } from '@/hooks/useCategories';
import { deleteEntry, fetchEntry, updateEntry } from '@/lib/api/entries';
import { invalidateEntryData, queryKeys } from '@/lib/api/keys';
import type { EntryRow } from '@/lib/api/types';
import { isDraftChanged, toEntryDraft, toEntryFields, type EntryDraft } from '@/lib/entryForm';
import { failureMessage } from '@/lib/errors';
import { formatCurrency, formatDay, parseMonthValue, toISODate } from '@/lib/format';
import { goBack } from '@/lib/navigation';
import { categoryResolver, UNCATEGORIZED } from '@/lib/summary';
import { trendParams } from '@/lib/trend';
import { useAuth } from '@/providers/AuthProvider';

const TITLE = '記録を編集';

const toDraft = (values: EntryFormValues): EntryDraft => ({
  type: values.type,
  amount: values.amount,
  happenedOn: toISODate(values.selectedDate),
  categoryId: values.categoryId,
  note: values.note,
});

export default function EditEntryScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  // タブの画面は離れても残るので、次に開いたときに前の入力が出ないよう、離れたら中身を片付ける
  if (!useIsFocused() || !id) return null;
  return <EditEntry key={id} id={id} />;
}

function EditEntry({ id }: { id: string }) {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  // 未保存の変更を捨てて推移へ移るか、確かめている相手のカテゴリ
  const [leavingTo, setLeavingTo] = useState<string | null>(null);

  const categories = useCategories();
  const entryQuery = useQuery({
    queryKey: queryKeys.entry(userId, id),
    queryFn: () => fetchEntry(userId!, id),
    enabled: !!userId,
    // 一覧から開いたときは、取得済みの記録をすぐに出す
    initialData: () =>
      queryClient
        .getQueriesData<EntryRow[]>({ queryKey: ['entries', userId] })
        .flatMap(([, rows]) => rows ?? [])
        .find((e) => e.id === id),
    staleTime: Infinity,
    gcTime: 0,
  });
  const entry = entryQuery.data;

  const onSuccess = () => {
    invalidateEntryData(queryClient);
    goBack();
  };
  const updateMutation = useMutation({
    mutationFn: (values: EntryFormValues) =>
      updateEntry(userId!, id, toEntryFields(toDraft(values))),
    onSuccess,
  });
  const deleteMutation = useMutation({ mutationFn: () => deleteEntry(userId!, id), onSuccess });

  if (!entry || !categories.data) {
    const failed = entryQuery.isError || categories.isError;
    return (
      <Screen title={TITLE} left={<BackButton />}>
        {failed ? (
          <ErrorState
            onRetry={() => {
              if (entryQuery.isError) entryQuery.refetch();
              if (categories.isError) categories.refetch();
            }}
          />
        ) : entry === null ? (
          <EmptyState title="この記録は見つかりません" actionLabel="収支を見る" actionHref="/(tabs)/entries" />
        ) : (
          <LoadingState />
        )}
      </Screen>
    );
  }

  const { category, parent } = categoryResolver(categories.data)(entry);
  const openTrend = (categoryId: string) =>
    router.navigate({
      pathname: '/(tabs)/trend',
      params: trendParams(categoryId, parseMonthValue(entry.happened_on)),
    });
  return (
    <>
      <EntryForm
        title={TITLE}
        categories={categories.data}
        initial={{
          type: entry.type,
          amount: String(entry.amount),
          note: entry.note ?? '',
          categoryId: category?.id ?? null,
          selectedParentId: parent?.id ?? null,
          selectedDate: new Date(`${entry.happened_on}T00:00:00`),
        }}
        submitLabel="更新"
        loading={updateMutation.isPending}
        submitError={updateMutation.isError ? failureMessage('更新に失敗しました', updateMutation.error) : null}
        onSubmit={(values) => {
          if (!updateMutation.isPending) updateMutation.mutate(values);
        }}
        onClose={goBack}
        onDelete={() => {
          deleteMutation.reset();
          setConfirming(true);
        }}
        onOpenTrend={(categoryId, values) => {
          if (isDraftChanged(toEntryDraft(entry, category?.id ?? null), toDraft(values))) setLeavingTo(categoryId);
          else openTrend(categoryId);
        }}
      />
      <ConfirmDialog
        visible={confirming}
        title="この記録を削除しますか？"
        message={`${formatDay(entry.happened_on)}　${category?.name ?? UNCATEGORIZED}　${formatCurrency(entry.amount)}\n削除すると元に戻せません。`}
        confirmLabel="削除する"
        loading={deleteMutation.isPending}
        error={deleteMutation.isError ? failureMessage('削除に失敗しました', deleteMutation.error) : null}
        onConfirm={() => deleteMutation.mutate()}
        onCancel={() => setConfirming(false)}
      />
      <DiscardDialog
        visible={leavingTo !== null}
        onDiscard={() => leavingTo && openTrend(leavingTo)}
        onCancel={() => setLeavingTo(null)}
      />
    </>
  );
}
