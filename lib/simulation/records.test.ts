import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { EntryRow } from '@/lib/api/types';
import { averagePeriod, averageRecords, cutRange } from './records';

const category = (id: string, name: string, type: 'income' | 'expense', parent_id: string | null = null) => ({
  id, name, type, parent_id, order: 0,
});
const CATEGORIES = [
  category('fixed', '固定費', 'expense'),
  category('variable', '変動費', 'expense'),
  category('invest', '投資', 'expense'),
  category('salary', '給料', 'income'),
  category('withdraw', '貯金', 'income'),
  category('rent', '家賃', 'expense', 'fixed'),
  category('food', '食費', 'expense', 'variable'),
  category('fund', '投資信託', 'expense', 'invest'),
  category('pay', '月給', 'income', 'salary'),
  category('bank', '引き出し', 'income', 'withdraw'),
];
let count = 0;
const entry = (happened_on: string, type: 'income' | 'expense', category_id: string | null, amount: number) =>
  ({ id: String(count++), happened_on, type, category_id, amount }) as EntryRow;

describe('averagePeriod', () => {
  it('covers the 12 months before the current one', () => {
    assert.deepEqual(averagePeriod(new Date(2027, 0, 1)), { start: '2026-01-01', end: '2026-12-31' });
    assert.deepEqual(averagePeriod(new Date(2028, 2, 31)), { start: '2027-03-01', end: '2028-02-29' });
  });
});

describe('averageRecords', () => {
  it('counts investments as spending, and withdrawals as neither income nor saving', () => {
    const averages = averageRecords(
      [
        entry('2026-11-25', 'income', 'pay', 3000),
        entry('2026-11-26', 'income', 'bank', 90000),
        entry('2026-11-27', 'expense', 'rent', 1000),
        entry('2026-11-28', 'expense', 'food', 500),
        entry('2026-11-29', 'expense', 'fund', 300),
      ],
      CATEGORIES,
    );
    assert.equal(averages.saving, 1200);
    assert.equal(averages.investment, 300);
    assert.equal(averages.spending, 1500);
    assert.deepEqual(averages.categories, [
      { id: 'food', name: '食費', average: 500 },
      { id: 'rent', name: '家賃', average: 1000 },
    ]);
  });

  it('averages only over months with records, and keeps a negative average', () => {
    const averages = averageRecords(
      [
        entry('2026-03-01', 'expense', 'food', 4000),
        entry('2026-03-31', 'expense', null, 2000),
        entry('2026-07-01', 'income', 'pay', 1000),
      ],
      CATEGORIES,
    );
    assert.equal(averages.months, 2);
    assert.equal(averages.saving, -2500);
    assert.deepEqual(averages.categories.map((c) => c.name), ['食費']);
  });

  it('returns zeros without records', () => {
    assert.deepEqual(averageRecords([], CATEGORIES), { months: 0, saving: 0, investment: 0, spending: 0, categories: [] });
  });
});

describe('cutRange', () => {
  it('uses finer steps for small amounts', () => {
    assert.deepEqual(cutRange(41277), { step: 1000, max: 41000, initial: 5000 });
    assert.deepEqual(cutRange(1980), { step: 100, max: 1900, initial: 1000 });
    assert.deepEqual(cutRange(150), { step: 100, max: 100, initial: 100 });
  });
});
