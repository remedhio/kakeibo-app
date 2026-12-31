import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { deleteEntry, updateEntry } from '@/lib/api/entries';
import { invalidateEntryData } from '@/lib/api/keys';
import type { EntryRow } from '@/lib/api/types';
import { isDraftChanged, toEntryDraft, toEntryFields, validateEntryForm, type EntryDraft } from '@/lib/entryForm';
import { failureMessage } from '@/lib/errors';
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
};

const opened = (id: string): OpenEntry => ({ id, edits: {}, attempted: false, asking: false });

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

  /** 保存中に別の記録へ移っていたら、そちらには触らない */
  const patchOpen = (id: string, patch: (current: OpenEntry) => OpenEntry | null) =>
    setOpen((current) => (current?.id === id ? patch(current) : current));

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: EntryDraft; edits: Partial<EntryDraft> }) =>
      updateEntry(userId!, id, toEntryFields(values)),
    onSuccess: async (_data, { id, edits }) => {
      await invalidateEntryData(queryClient);
      // 保存中に続けて直した分は残す
      patchOpen(id, (current) => ({ ...current, attempted: false, edits: current.edits === edits ? {} : current.edits }));
      setMessage('更新しました');
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEntry(userId!, id),
    onSuccess: async (_data, id) => {
      await invalidateEntryData(queryClient);
      patchOpen(id, () => null);
      setMessage('削除しました');
    },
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

  const busy = updateMutation.isPending || deleteMutation.isPending;
  const error = updateMutation.isError
    ? failureMessage('更新に失敗しました', updateMutation.error)
    : deleteMutation.isError
      ? failureMessage('削除に失敗しました', deleteMutation.error)
      : null;

  return {
    /** 編集欄に出す記録。選んでいないか、一覧にない記録なら null */
    entry: entry ?? null,
    draft,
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
      if (!open || !draft || busy) return;
      setMessage(null);
      deleteMutation.reset();
      patchOpen(open.id, (current) => ({ ...current, attempted: true }));
      if (!inputError) updateMutation.mutate({ id: open.id, values: draft, edits: open.edits });
    },
    askDelete: (asking: boolean) => {
      setMessage(null);
      updateMutation.reset();
      deleteMutation.reset();
      if (open) patchOpen(open.id, (current) => ({ ...current, asking }));
    },
    remove: () => {
      if (open && !busy) deleteMutation.mutate(open.id);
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
