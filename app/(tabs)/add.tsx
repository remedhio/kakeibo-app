import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import { EntryForm, EntryFormValues } from '@/components/EntryForm';
import { ErrorState, LoadingState, Notice, Screen } from '@/components/ui';
import { useCategories } from '@/hooks/useCategories';
import { createFixedExpenseEntries, deleteEntry, deleteRepeatEntries, insertEntry } from '@/lib/api/entries';
import { invalidateEntryData } from '@/lib/api/keys';
import { toSaveAttempt, type SaveAttempt } from '@/lib/entryForm';
import { failureMessage } from '@/lib/errors';
import { formatCurrency, formatMonthDay, generateMonthlyDates, toISODate } from '@/lib/format';
import { useAuth } from '@/providers/AuthProvider';

const TITLE = '記録を追加';
const PASSWORD_UPDATED_MESSAGE = 'パスワードを更新しました。新しいパスワードでログインできます。';

/** 保存したもの。くり返しでは、作った記録すべてに付いた印を持つ */
type Saved = { id: string } | { repeatId: string; count: number };
type Undo = { saved: Saved; values: EntryFormValues; seriesKey: number };
type SavedNotice = { message: string; undo?: Undo };

/** 同じ日付で続けて保存した件数と合計。日付を変えるたびに key を変えて、0から数え直す */
const NEW_SERIES = { key: 0, count: 0, total: 0 };

export default function AddEntryScreen() {
  const { session, passwordUpdated, dismissPasswordUpdated } = useAuth();
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  // ボタンが無効になる前の素早い2回押しで、二重に登録・取り消しをしないため
  const busyRef = useRef(false);
  const valuesRef = useRef<EntryFormValues>(null);
  // まだ成功していない保存
  const attemptRef = useRef<SaveAttempt>(null);
  const [notice, setNotice] = useState<SavedNotice | null>(null);
  const [series, setSeries] = useState(NEW_SERIES);
  const [formKey, setFormKey] = useState(0);
  const [initial, setInitial] = useState<Partial<EntryFormValues>>();

  // 取り消せる間は消さない
  useEffect(() => {
    if (!notice || notice.undo) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const userId = session?.user?.id;
  const { data: categories = [], isLoading, isError, refetch } = useCategories();

  const restart = (values: Partial<EntryFormValues>) => {
    setInitial(values);
    setFormKey((k) => k + 1);
  };

  const createMutation = useMutation({
    mutationFn: async (values: EntryFormValues): Promise<{ message: string; saved: Saved }> => {
      const amount = Number(values.amount);
      const name = categories.find((c) => c.id === values.categoryId)?.name ?? '';
      const what = `${name} ${formatCurrency(amount)} を`;
      const dates = values.isFixedExpense
        ? generateMonthlyDates(values.startDate, values.endDate)
        : [toISODate(values.selectedDate)];
      const note =
        values.note.trim() ||
        (values.isFixedExpense ? `${toISODate(values.startDate)}〜${toISODate(values.endDate)}の固定費` : null);
      const { type, categoryId } = values;
      const { id } = (attemptRef.current = toSaveAttempt(attemptRef.current, {
        userId,
        type,
        amount,
        categoryId,
        note,
        dates,
      }));
      if (dates.length > 1) {
        const count = await createFixedExpenseEntries({
          userId: userId!,
          type,
          amount,
          categoryId: categoryId!,
          note: note!,
          dates,
          repeatId: id,
        });
        return { message: `${what}${count}件保存しました`, saved: { repeatId: id, count } };
      }
      // 1か月だけのくり返しも、くり返しではなく1件の記録にする
      await insertEntry({
        id,
        type,
        amount,
        happened_on: dates[0],
        category_id: categoryId,
        note,
        user_id: userId!,
      });
      const when = values.isFixedExpense ? '1件' : `${formatMonthDay(dates[0])}に`;
      return { message: `${what}${when}保存しました`, saved: { id } };
    },
    onSuccess: ({ message, saved }, values) => {
      const { type, selectedParentId, selectedDate, amount, isFixedExpense } = values;
      attemptRef.current = null;
      dismissPasswordUpdated();
      // 保存中に画面を離れていたら、離れたときと同じく出さない
      if (focused) setNotice({ message, undo: { saved, values, seriesKey: series.key } });
      if (!isFixedExpense) setSeries((s) => ({ ...s, count: s.count + 1, total: s.total + Number(amount) }));
      // 続けて記録しやすいように、保存したあとも日付と、開いていた親カテゴリは残す
      restart({ type, selectedParentId, selectedDate });
    },
    // 登録できていても、返事が届かず失敗になることがあるので、失敗でも取り直す
    onSettled: () => {
      busyRef.current = false;
      invalidateEntryData(queryClient);
    },
  });

  const undoMutation = useMutation({
    mutationFn: async ({ saved }: Undo) => {
      if ('id' in saved) await deleteEntry(userId!, saved.id);
      else await deleteRepeatEntries(userId!, saved.repeatId);
    },
    onSuccess: (_data, { values, seriesKey }) => {
      const amount = Number(values.amount);
      if (!values.isFixedExpense) {
        setSeries((s) => (s.key === seriesKey ? { ...s, count: s.count - 1, total: s.total - amount } : s));
      }
      const now = valuesRef.current;
      if (now && (now.amount || now.note.trim() || now.categoryId)) {
        // 次の入力を始めていたら、その内容を残す
        setNotice({ message: '前の記録を取り消しました' });
      } else {
        setNotice({ message: '取り消しました。直して保存できます' });
        restart(values);
      }
    },
    onSettled: () => {
      busyRef.current = false;
      invalidateEntryData(queryClient);
    },
  });

  // 画面を離れたら消す。取り消しの途中なら、失敗したときにもう一度押せるように残す
  useEffect(() => {
    if (!focused && !busyRef.current) setNotice(null);
  }, [focused]);

  const onUndo = (undo: Undo) => {
    if (!userId || busyRef.current) return;
    busyRef.current = true;
    createMutation.reset();
    undoMutation.mutate(undo);
  };

  const onSubmit = (values: EntryFormValues) => {
    if (!userId || busyRef.current) return;
    busyRef.current = true;
    undoMutation.reset();
    createMutation.mutate(values);
  };

  if (isLoading || isError) {
    return (
      <Screen title={TITLE} hideAdd>
        {isLoading ? <LoadingState /> : <ErrorState onRetry={() => refetch()} />}
      </Screen>
    );
  }

  const undo = notice?.undo;
  return (
    <EntryForm
      key={formKey}
      title={TITLE}
      categories={categories}
      initial={initial}
      allowRepeat
      followToday
      submitLabel="保存"
      loading={createMutation.isPending}
      submitError={
        createMutation.isError
          ? failureMessage('保存に失敗しました', createMutation.error)
          : undoMutation.isError
            ? failureMessage('取り消しに失敗しました', undoMutation.error)
            : null
      }
      successMessage={notice?.message}
      onUndo={undo && (() => onUndo(undo))}
      undoLabel={undo && 'count' in undo.saved ? `${undo.saved.count}件を取り消す` : '取り消す'}
      undoing={undoMutation.isPending}
      valuesRef={valuesRef}
      series={series}
      onDateChange={() => setSeries((s) => ({ ...NEW_SERIES, key: s.key + 1 }))}
      onSubmit={onSubmit}>
      {passwordUpdated ? <Notice tone="success" message={PASSWORD_UPDATED_MESSAGE} /> : null}
    </EntryForm>
  );
}
