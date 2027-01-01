import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRepeat } from '@/hooks/useRepeat';
import { deleteEntry, deleteRepeatEntries, updateEntry, updateRepeatEntries } from '@/lib/api/entries';
import { invalidateEntryData } from '@/lib/api/keys';
import type { EntryRow } from '@/lib/api/types';
import {
  canApplyToRepeat,
  changedFields,
  isDraftChanged,
  toEntryDraft,
  toEntryFields,
  validateEntryForm,
  type EntryDraft,
} from '@/lib/entryForm';
import { failureMessage } from '@/lib/errors';
import { repeatMessage, type RepeatScope } from '@/lib/repeat';
import type { CategoryLookup } from '@/lib/summary';
import { useAuth } from '@/providers/AuthProvider';

type OpenEntry = {
  id: string;
  /** 直した項目だけを持つ。ほかの項目は、取り直した記録の値になる */
  edits: Partial<EntryDraft>;
  /** 更新を押したあとは、入力ミスを出す */
  attempted: boolean;
  /** 削除の確認を出しているか */
  asking: boolean;
  /** くり返しの記録で、どこまで直すかを選んでいるか */
  scoping: 'update' | 'delete' | null;
};

/** くり返しの記録で範囲を選んだとき。選ばなければ、開いている1件だけ */
type Target = { all: boolean; scope: RepeatScope };

const opened = (id: string): OpenEntry => ({ id, edits: {}, attempted: false, asking: false, scoping: null });

type UpdateArgs = {
  id: string;
  before: EntryDraft;
  values: EntryDraft;
  edits: Partial<EntryDraft>;
  target?: Target;
};
type DeleteArgs = { entry: EntryRow; target?: Target };

/** PC版の収支で、表の横に出す編集欄の状態 */
export function useEntryPanel(entries: EntryRow[], resolve: CategoryLookup) {
  const userId = useAuth().session?.user?.id;
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<OpenEntry | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // 未保存の変更を捨ててよいか確かめている間、行おうとした操作を持つ
  const [waiting, setWaiting] = useState<{ action: () => void } | null>(null);

  const entry = open ? entries.find((e) => e.id === open.id) : undefined;
  const saved = entry ? toEntryDraft(entry, resolve(entry).category?.id ?? null) : null;
  const draft = open && saved ? { ...saved, ...open.edits } : null;
  const changed = !!saved && !!draft && isDraftChanged(saved, draft);
  const inputError = draft ? validateEntryForm(draft) : null;
  const repeat = useRepeat(entry);
  const many = (repeat.scope?.count ?? 0) > 1;

  /** 保存中に別の記録へ移っていたら、そちらには触らない */
  const patchOpen = (id: string, patch: (current: OpenEntry) => OpenEntry | null) =>
    setOpen((current) => (current?.id === id ? patch(current) : current));

  // ボタンが無効になる前の素早い2回押しで、2回処理しないため
  const busyRef = useRef(false);
  const once = (run: () => void) => {
    if (busyRef.current) return;
    busyRef.current = true;
    run();
  };
  const onSettled = () => {
    busyRef.current = false;
  };
  const updateMutation = useMutation({
    mutationFn: async ({ id, before, values, target }: UpdateArgs) => {
      if (target?.all) return updateRepeatEntries(id, changedFields(before, values));
      await updateEntry(userId!, id, toEntryFields(values));
      return 1;
    },
    onSuccess: async (count, { id, edits, target }) => {
      await invalidateEntryData(queryClient);
      // 保存中に続けて直した分は残す
      patchOpen(id, (current) => ({
        ...current,
        attempted: false,
        scoping: null,
        edits: current.edits === edits ? {} : current.edits,
      }));
      setMessage(target ? repeatMessage(target.scope, 'update', target.all, count) : '更新しました');
    },
    onSettled,
  });
  const deleteMutation = useMutation({
    mutationFn: async ({ entry, target }: DeleteArgs) => {
      if (target?.all) return deleteRepeatEntries(userId!, entry.repeat_id!, entry.happened_on);
      await deleteEntry(userId!, entry.id);
      return 1;
    },
    onSuccess: async (count, { entry: { id }, target }) => {
      await invalidateEntryData(queryClient);
      patchOpen(id, () => null);
      setMessage(target ? repeatMessage(target.scope, 'delete', target.all, count) : '削除しました');
    },
    onSettled,
  });

  const show = (next: OpenEntry | null) => {
    setOpen(next);
    setMessage(null);
    updateMutation.reset();
    deleteMutation.reset();
  };

  /** 未保存の変更があれば、捨ててよいか確かめてから行う */
  const leave = (action: () => void) => {
    if (changed) setWaiting({ action });
    else action();
  };

  const pendingTarget = updateMutation.isPending
    ? updateMutation.variables.target
    : deleteMutation.isPending
      ? deleteMutation.variables.target
      : undefined;
  const error = updateMutation.isError
    ? failureMessage('更新に失敗しました', updateMutation.error)
    : deleteMutation.isError
      ? failureMessage('削除に失敗しました', deleteMutation.error)
      : null;

  return {
    /** 編集欄に出す記録。選んでいないか、一覧にない記録なら null */
    entry: entry ?? null,
    saved,
    draft,
    repeat,
    scoping: open?.scoping ?? null,
    /** 範囲を選んだあとの、処理中の選択肢 */
    scopePending: pendingTarget ? (pendingTarget.all ? ('all' as const) : ('one' as const)) : null,
    message,
    error,
    inputError: open?.attempted ? inputError : null,
    asking: !!open?.asking,
    updating: updateMutation.isPending,
    deleting: deleteMutation.isPending,
    leave,
    select: (id: string) => {
      if (id !== entry?.id) leave(() => show(opened(id)));
    },
    close: () => leave(() => show(null)),
    clear: () => show(null),
    edit: (patch: Partial<EntryDraft>) => {
      setMessage(null);
      if (open) patchOpen(open.id, (current) => ({ ...current, edits: { ...current.edits, ...patch } }));
    },
    update: () => {
      if (!open || !saved || !draft || busyRef.current) return;
      setMessage(null);
      updateMutation.reset();
      deleteMutation.reset();
      const scoping = !inputError && many && canApplyToRepeat(changedFields(saved, draft)) ? 'update' : null;
      patchOpen(open.id, (current) => ({ ...current, attempted: true, scoping }));
      if (!inputError && !scoping) {
        once(() => updateMutation.mutate({ id: open.id, before: saved, values: draft, edits: open.edits }));
      }
    },
    askDelete: (asking: boolean) => {
      setMessage(null);
      updateMutation.reset();
      deleteMutation.reset();
      // 範囲を選ぶときは、選ぶことを確認とする
      if (open) {
        patchOpen(open.id, (current) => ({ ...current, asking: asking && !many, scoping: asking && many ? 'delete' : null }));
      }
    },
    remove: () => {
      if (entry) once(() => deleteMutation.mutate({ entry }));
    },
    selectScope: (all: boolean) => {
      if (!open || !entry || !saved || !draft || !repeat.scope) return;
      const target = { all, scope: repeat.scope };
      once(() => {
        if (open.scoping === 'delete') deleteMutation.mutate({ entry, target });
        else updateMutation.mutate({ id: open.id, before: saved, values: draft, edits: open.edits, target });
      });
    },
    cancelScope: () => {
      updateMutation.reset();
      deleteMutation.reset();
      if (open) patchOpen(open.id, (current) => ({ ...current, scoping: null }));
    },
    confirming: !!waiting,
    keepEditing: () => setWaiting(null),
    discard: () => {
      setWaiting(null);
      if (open) show(opened(open.id));
      waiting?.action();
    },
  };
}

export type EntryPanelState = ReturnType<typeof useEntryPanel>;
