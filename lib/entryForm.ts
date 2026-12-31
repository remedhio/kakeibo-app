import type { EntryRow, EntryType } from '@/lib/api/types';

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

/** データベースに入れる形にする */
export function toEntryFields(draft: EntryDraft) {
  return {
    type: draft.type,
    amount: Number(draft.amount),
    happened_on: draft.happenedOn,
    category_id: draft.categoryId,
    note: draft.note.trim() || null,
  };
}
