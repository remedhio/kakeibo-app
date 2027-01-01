import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import { EntryForm, EntryFormValues } from '@/components/EntryForm';
import { RepeatScopeDialog, type RepeatAction } from '@/components/RepeatScopeDialog';
import { BackButton, ConfirmDialog, DiscardDialog, EmptyState, ErrorState, LoadingState, Screen } from '@/components/ui';
import { useCategories } from '@/hooks/useCategories';
import { showFlash } from '@/hooks/useFlash';
import { useRepeat } from '@/hooks/useRepeat';
import { deleteEntry, deleteRepeatEntries, fetchEntry, updateEntry, updateRepeatEntries } from '@/lib/api/entries';
import { invalidateEntryData, queryKeys } from '@/lib/api/keys';
import type { EntryRow } from '@/lib/api/types';
import {
  canApplyToRepeat,
  changedFields,
  isDraftChanged,
  toEntryDraft,
  toEntryFields,
  type EntryDraft,
} from '@/lib/entryForm';
import { failureMessage } from '@/lib/errors';
import { formatCurrency, formatDay, parseMonthValue, toISODate } from '@/lib/format';
import { goBack } from '@/lib/navigation';
import { repeatMessage, repeatSummary } from '@/lib/repeat';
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
    // 一覧から開いたときは、取得済みの記録をすぐに出す。まとめて直したあとの、古い一覧は使わない
    initialData: () =>
      queryClient
        .getQueriesData<EntryRow[]>({
          queryKey: ['entries', userId],
          predicate: (query) => !query.state.isInvalidated,
        })
        .flatMap(([, rows]) => rows ?? [])
        .find((e) => e.id === id),
    staleTime: Infinity,
    gcTime: 0,
  });
  const entry = entryQuery.data;
  const repeat = useRepeat(entry);
  const [scoping, setScoping] = useState<{ action: RepeatAction; draft: EntryDraft } | null>(null);

  const categoryId = (entry && categories.data && categoryResolver(categories.data)(entry).category?.id) ?? null;
  const saved = entry ? toEntryDraft(entry, categoryId) : null;

  // ボタンが無効になる前の素早い2回押しで、2回戻ってしまわないため。成功したら画面を離れるので、失敗のときだけ戻す
  const busyRef = useRef(false);
  const once = (run: () => void) => {
    if (busyRef.current) return;
    busyRef.current = true;
    run();
  };
  const onError = () => {
    busyRef.current = false;
  };
  const finish = (message?: string) => {
    invalidateEntryData(queryClient);
    if (message) showFlash(message);
    goBack();
  };
  const updateMutation = useMutation({
    mutationFn: (draft: EntryDraft) => updateEntry(userId!, id, toEntryFields(draft)),
    onSuccess: () => finish(),
    onError,
  });
  const deleteMutation = useMutation({
    mutationFn: () => deleteEntry(userId!, id),
    onSuccess: () => finish(),
    onError,
  });
  /** くり返しの記録で、範囲を選んだとき */
  const scopeMutation = useMutation({
    mutationFn: async ({ action, draft, all }: { action: RepeatAction; draft: EntryDraft; all: boolean }) => {
      if (all) {
        return action === 'update'
          ? updateRepeatEntries(id, changedFields(saved!, draft))
          : deleteRepeatEntries(userId!, entry!.repeat_id!, entry!.happened_on);
      }
      if (action === 'update') await updateEntry(userId!, id, toEntryFields(draft));
      else await deleteEntry(userId!, id);
      return 1;
    },
    onSuccess: (count, { action, all }) => finish(repeatMessage(repeat.scope!, action, all, count)),
    onError,
  });
  const openScope = (action: RepeatAction, draft: EntryDraft) => {
    scopeMutation.reset();
    setScoping({ action, draft });
  };
  const many = (repeat.scope?.count ?? 0) > 1;

  if (!entry || !saved || !categories.data || !repeat.ready) {
    const failed = entryQuery.isError || categories.isError || repeat.isError;
    return (
      <Screen title={TITLE} left={<BackButton />}>
        {failed ? (
          <ErrorState
            onRetry={() => {
              if (entryQuery.isError) entryQuery.refetch();
              if (categories.isError) categories.refetch();
              if (repeat.isError) repeat.refetch();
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
          const draft = toDraft(values);
          if (many && canApplyToRepeat(changedFields(saved, draft))) openScope('update', draft);
          else once(() => updateMutation.mutate(draft));
        }}
        onClose={goBack}
        repeatRange={repeat.range}
        onDelete={() => {
          if (many) return openScope('delete', saved);
          deleteMutation.reset();
          setConfirming(true);
        }}
        onOpenTrend={(categoryId, values) => {
          if (isDraftChanged(saved, toDraft(values))) setLeavingTo(categoryId);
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
        onConfirm={() => once(() => deleteMutation.mutate())}
        onCancel={() => setConfirming(false)}
      />
      <RepeatScopeDialog
        action={scoping?.action ?? null}
        scope={repeat.scope}
        summary={scoping ? repeatSummary(categories.data, saved, scoping.draft) : ''}
        dateChanged={scoping?.draft.happenedOn !== saved.happenedOn}
        pending={scopeMutation.isPending ? (scopeMutation.variables.all ? 'all' : 'one') : null}
        error={
          scopeMutation.isError
            ? failureMessage(
                scopeMutation.variables.action === 'update' ? '更新に失敗しました' : '削除に失敗しました',
                scopeMutation.error
              )
            : null
        }
        onSelect={(all) => {
          if (scoping) once(() => scopeMutation.mutate({ ...scoping, all }));
        }}
        onCancel={() => setScoping(null)}
      />
      <DiscardDialog
        visible={leavingTo !== null}
        onDiscard={() => leavingTo && openTrend(leavingTo)}
        onCancel={() => setLeavingTo(null)}
      />
    </>
  );
}
