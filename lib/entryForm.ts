import type { EntryRow, EntryType } from '@/lib/api/types';
import { createUuid } from '@/lib/uuid';

export type EntryFormError = {
  field: 'amount' | 'category' | 'period';
  message: string;
};

const MAX_AMOUNT_DIGITS = 8;

/** 入力された文字から金額の数字だけを取り出す（全角も受け付け、小数点から後ろは捨てる） */
export function parseAmountInput(text: string): string {
  const digits = text.normalize('NFKC').split('.')[0].replace(/[^0-9]/g, '');
  return digits.replace(/^0+(?=\d)/, '').slice(0, MAX_AMOUNT_DIGITS);
}

export function validateEntryForm(values: {
  amount: string;
  categoryId: string | null;
  /** 固定費をくり返して登録するときの期間 */
  isFixedExpense?: boolean;
  startDate?: Date;
  endDate?: Date;
}): EntryFormError | null {
  const amount = Number(values.amount);
  if (!values.amount || Number.isNaN(amount) || amount <= 0) {
    return { field: 'amount', message: '金額を入力してください' };
  }
  if (!values.categoryId) {
    return { field: 'category', message: 'カテゴリを選んでください' };
  }
  if (values.isFixedExpense && values.startDate! > values.endDate!) {
    return { field: 'period', message: '期間を確認してください' };
  }
  return null;
}

/** 1件の記録の、直せる項目 */
export type EntryDraft = {
  type: EntryType;
  amount: string;
  happenedOn: string;
  categoryId: string | null;
  note: string;
};

/** @param categoryId 画面に出すカテゴリ。重複や削除で、記録に入っているidと違うことがある */
export function toEntryDraft(entry: EntryRow, categoryId: string | null): EntryDraft {
  return {
    type: entry.type,
    amount: String(entry.amount),
    happenedOn: entry.happened_on,
    categoryId,
    note: entry.note ?? '',
  };
}

export function isDraftChanged(before: EntryDraft, after: EntryDraft): boolean {
  return (
    before.type !== after.type ||
    before.amount !== after.amount ||
    before.happenedOn !== after.happenedOn ||
    before.categoryId !== after.categoryId ||
    before.note.trim() !== after.note.trim()
  );
}

export type EntryFields = {
  type: EntryType;
  amount: number;
  happened_on: string;
  category_id: string | null;
  note: string | null;
};

/** データベースに入れる形にする */
export function toEntryFields(draft: EntryDraft): EntryFields {
  return {
    type: draft.type,
    amount: Number(draft.amount),
    happened_on: draft.happenedOn,
    category_id: draft.categoryId,
    note: draft.note.trim() || null,
  };
}

/** くり返しの記録にまとめて反映する、変えた項目だけを取り出す */
export function changedFields(before: EntryDraft, after: EntryDraft): Partial<EntryFields> {
  const was = toEntryFields(before);
  const now = toEntryFields(after);
  const changes: Partial<EntryFields> = {};
  if (was.amount !== now.amount) changes.amount = now.amount;
  if (was.note !== now.note) changes.note = now.note;
  if (was.happened_on !== now.happened_on) changes.happened_on = now.happened_on;
  // 先に1件だけ収支の種類を変えた記録があっても、カテゴリと食い違わないよう、いつも一緒に変える
  if (was.category_id !== now.category_id || was.type !== now.type) {
    changes.category_id = now.category_id;
    changes.type = now.type;
  }
  return changes;
}

/** 日付のほかに、くり返しの記録にまとめて反映できる変更があるか */
export function canApplyToRepeat(changes: Partial<EntryFields>): boolean {
  return Object.keys(changes).some((key) => key !== 'happened_on');
}

/** 保存の1回分。id は、作る記録のid、またはくり返しの印になる */
export type SaveAttempt = { id: string; key: string };

/**
 * 失敗した保存と同じ内容なら、同じidを使い続ける。
 * 登録できていて返事だけ届かなかったときに、押し直しで二重に登録しないため。
 * 内容を変えたら別の記録とみなす
 * @param failed 直前に失敗した保存。なければ null
 * @param content 登録する内容
 */
export function toSaveAttempt(failed: SaveAttempt | null, content: unknown): SaveAttempt {
  const key = JSON.stringify(content);
  return failed?.key === key ? failed : { id: createUuid(), key };
}
