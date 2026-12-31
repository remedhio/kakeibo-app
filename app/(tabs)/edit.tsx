import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import { useLocalSearchParams } from 'expo-router';
import { EntryForm, EntryFormValues } from '@/components/EntryForm';
import { BackButton, ConfirmDialog, EmptyState, ErrorState, LoadingState, Screen } from '@/components/ui';
import { useCategories } from '@/hooks/useCategories';
import { deleteEntry, fetchEntry, updateEntry } from '@/lib/api/entries';
import { invalidateEntryData, queryKeys } from '@/lib/api/keys';
import type { EntryRow } from '@/lib/api/types';
import { failureMessage } from '@/lib/errors';
import { formatCurrency, formatDay, toISODate } from '@/lib/format';
import { goBack } from '@/lib/navigation';
import { categoryResolver, UNCATEGORIZED } from '@/lib/summary';
import { useAuth } from '@/providers/AuthProvider';

const TITLE = '記録を編集';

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
      updateEntry(userId!, id, {
        type: values.type,
        amount: Number(values.amount),
        happened_on: toISODate(values.selectedDate),
        category_id: values.categoryId,
        note: values.note.trim() || null,
      }),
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
    </>
  );
}
