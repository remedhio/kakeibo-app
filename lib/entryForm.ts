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
  isFixedExpense: boolean;
  startDate: Date;
  endDate: Date;
}): EntryFormError | null {
  const amount = Number(values.amount);
  if (!values.amount || Number.isNaN(amount) || amount <= 0) {
    return { field: 'amount', message: '金額を入力してください' };
  }
  if (!values.categoryId) {
    return { field: 'category', message: 'カテゴリを選んでください' };
  }
  if (values.isFixedExpense && values.startDate > values.endDate) {
    return { field: 'period', message: '期間を確認してください' };
  }
  return null;
}
