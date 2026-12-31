import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseAmountInput, validateEntryForm } from './entryForm';

const valid = {
  amount: '1200',
  categoryId: 'food',
  isFixedExpense: false,
  startDate: new Date(2026, 0, 1),
  endDate: new Date(2026, 11, 1),
};

describe('validateEntryForm', () => {
  it('accepts a complete entry', () => {
    assert.equal(validateEntryForm(valid), null);
  });

  it('rejects a missing, non-numeric or non-positive amount', () => {
    for (const amount of ['', 'abc', '0', '-5']) {
      assert.equal(validateEntryForm({ ...valid, amount })?.field, 'amount');
    }
  });

  it('requires a category', () => {
    assert.equal(validateEntryForm({ ...valid, categoryId: null })?.field, 'category');
  });

  it('checks the period only for fixed expenses', () => {
    const reversed = { ...valid, startDate: valid.endDate, endDate: valid.startDate };
    assert.equal(validateEntryForm(reversed), null);
    assert.equal(validateEntryForm({ ...reversed, isFixedExpense: true })?.field, 'period');
  });
});

describe('parseAmountInput', () => {
  it('keeps only the yen digits, including full-width ones', () => {
    assert.deepEqual(['1,200', '１２００', '¥0500', 'abc', '1,200.53'].map(parseAmountInput), ['1200', '1200', '500', '', '1200']);
  });
});
