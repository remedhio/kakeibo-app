import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { canApplyToRepeat, changedFields, isDraftChanged, parseAmountInput, toEntryDraft, toEntryFields, toSaveAttempt, validateEntryForm } from './entryForm';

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

describe('entry drafts', () => {
  const entry = {
    id: 'e1',
    type: 'expense' as const,
    amount: 12480,
    happened_on: '2026-12-30',
    category_id: 'food',
    note: null,
  };
  const draft = toEntryDraft(entry, 'food');

  it('is unchanged until a field differs', () => {
    assert.equal(isDraftChanged(draft, { ...draft }), false);
    assert.equal(isDraftChanged(draft, { ...draft, note: '  ' }), false);
    assert.equal(isDraftChanged(draft, { ...draft, amount: '' }), true);
    assert.equal(isDraftChanged(draft, { ...draft, happenedOn: '2026-12-29' }), true);
    assert.equal(isDraftChanged(draft, { ...draft, categoryId: 'pay', type: 'income' }), true);
    assert.equal(isDraftChanged(draft, { ...draft, note: 'おせち' }), true);
  });

  it('picks only the changed fields', () => {
    assert.deepEqual(changedFields(draft, { ...draft, note: ' ' }), {});
    assert.deepEqual(changedFields(draft, { ...draft, amount: '1' }), { amount: 1 });
    assert.deepEqual(changedFields({ ...draft, note: 'a' }, draft), { note: null });
    assert.deepEqual(changedFields(draft, { ...draft, categoryId: 'cafe' }), { category_id: 'cafe', type: 'expense' });
    assert.equal(canApplyToRepeat(changedFields(draft, { ...draft, happenedOn: '2026-12-31' })), false);
    assert.equal(canApplyToRepeat(changedFields(draft, { ...draft, happenedOn: '2026-12-31', amount: '1' })), true);
  });

  it('converts back to the stored fields', () => {
    assert.deepEqual(toEntryFields({ ...draft, amount: '500', note: ' メモ ' }), {
      type: 'expense',
      amount: 500,
      happened_on: '2026-12-30',
      category_id: 'food',
      note: 'メモ',
    });
    assert.equal(toEntryFields(draft).note, null);
  });
});

describe('toSaveAttempt', () => {
  const content = { amount: 1200, dates: ['2026-12-01'] };

  it('keeps the id when the same content is saved again after a failure', () => {
    const failed = toSaveAttempt(null, content);
    assert.equal(toSaveAttempt(failed, { ...content, dates: [...content.dates] }).id, failed.id);
  });

  it('uses a new id when the content changed or nothing failed', () => {
    const failed = toSaveAttempt(null, content);
    assert.notEqual(toSaveAttempt(failed, { ...content, amount: 1300 }).id, failed.id);
    assert.notEqual(toSaveAttempt(null, content).id, failed.id);
  });
});
