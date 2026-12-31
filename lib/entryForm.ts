export type EntryFormError = {
  field: 'amount' | 'category' | 'period';
  message: string;
};

export function validateEntryForm(values: {
  amount: string;
  categoryId: string | null;
  isFixedExpense: boolean;
  startDate: Date;
  endDate: Date;
}): EntryFormError | null {
  const amount = Number(values.amount);
  if (!values.amount || Number.isNaN(amount) || amount <= 0) {
    return { field: 'amount', message: '金額を正しく入力してください' };
  }
  if (!values.categoryId) {
    return { field: 'category', message: 'カテゴリを選択してください' };
  }
  if (values.isFixedExpense && values.startDate > values.endDate) {
    return { field: 'period', message: '開始日は終了日以前にしてください' };
  }
  return null;
}
